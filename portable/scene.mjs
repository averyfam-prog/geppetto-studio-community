// This module runs in the disposable inspector page or in node tests only.
import {Box3,Frustum,Matrix4,Vector3,Raycaster} from 'three';

const round=n=>Math.round(n*1000)/1000;
const valid=box=>!box.isEmpty()&&[...box.min,...box.max].every(Number.isFinite);
function bounds(node){
  if(node.isInstancedMesh||node.isSkinnedMesh)node.computeBoundingBox();
  else if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
  const box=node.boundingBox??node.geometry.boundingBox;
  return box?.clone().applyMatrix4(node.matrixWorld);
}
function materialList(node){
  return Array.isArray(node.material)?node.material:[node.material];
}

// Four-connected grid with exact segment tests against expanded XZ rectangles.
// The grid covers the endpoints plus padding. A miss is local to this search.
export function route(path,solids){
  const {from,to,radius,step,padding}=path;
  const size=from.map((x,i)=>Math.ceil((Math.abs(to[i]-x)+2*padding)/step)+1);
  const [w,h]=size;
  if(w*h>16384)return 'gridLimit';
  const origin=from.map((x,i)=>Math.min(x,to[i])-padding);
  const obstacles=solids.map(({box})=>[box.min.x-radius,box.max.x+radius,box.min.z-radius,box.max.z+radius]);
  function clear([x,z],[a,b]){
    return !obstacles.some(([left,right,near,far])=>
      Math.max(x,a)>=left&&Math.min(x,a)<=right&&Math.max(z,b)>=near&&Math.min(z,b)<=far);
  }
  if(!clear(from,from))return 'startBlocked';
  if(!clear(to,to))return 'endBlocked';
  const index=p=>Math.round((p[0]-origin[0])/step)+w*Math.round((p[1]-origin[1])/step);
  const point=i=>[origin[0]+(i%w)*step,origin[1]+Math.floor(i/w)*step];
  const start=index(from),end=index(to);
  if(!clear(from,point(start))||!clear(to,point(end)))return 'gridSnap';
  const queue=[start],seen=new Uint8Array(w*h);
  seen[start]=1;
  for(let k=0;k<queue.length;k++){
    const i=queue[k];
    if(i===end)return 'reachable';
    for(const j of [i-w,i+w,i-1,i+1]){
      if(j<0||j>=seen.length||seen[j]||Math.abs(i%w-j%w)>1||!clear(point(i),point(j)))continue;
      seen[j]=1;
      queue.push(j);
    }
  }
  return 'noGridRoute';
}

export function analyze(scene,camera,cfg,villages=[]){
  scene.updateMatrixWorld(true);
  camera.updateWorldMatrix(true,false);
  const frustum=new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
    camera.coordinateSystem,camera.reversedDepth);
  const eye=camera.getWorldPosition(new Vector3());
  const counts={meshes:0,inFrustum:0,instances:0,triangles:0,lights:0};
  const coverage={solids:0,grounded:0,focus:0,paths:0,doors:0,plots:0};
  const targets=new Map();
  const focal=[],issues=[],names=new Map(),boxes=new Map(),solids=[],grounds=[];
  const warn=(code,id,detail={})=>issues.push({code,id,...detail});
  let needsLight=false;
  function visit(n,parentVisible,path){
    const id=n.name||path;
    if(n.name)names.set(n.name,names.has(n.name)?null:n);
    const visible=parentVisible&&n.visible;
    if(!n.matrixWorld.elements.every(Number.isFinite))warn('invalidTransform',id);
    if(visible&&n.layers.test(camera.layers)){
      if(n.isLight&&n.intensity>0&&n.color.getHex()!==0)counts.lights++;
      if(typeof n.userData?.groundAt==='function')grounds.push([n,n.userData.groundAt]);
      if(n.isMesh){
        counts.meshes++;
        const materials=materialList(n);
        for(const m of materials){
          if(m&&(!Number.isFinite(m.opacity)||m.opacity<0||m.opacity>1))warn('invalidOpacity',id);
        }
        const box=bounds(n);
        if(!box||!valid(box)){
          if(!n.isInstancedMesh||n.count)warn('invalidBounds',id);
        }else if(!materials.some(m=>m?.visible&&m.opacity>0)){
          warn('checkMaterial',id);
        }else{
          boxes.set(n,box);
          // A camera inside the bounding cube can still see none of the sky sphere.
          if(n.geometry.type==='SphereGeometry'&&materials.some(m=>m.side===1)&&
             n.geometry.parameters.widthSegments>=3){
            const scale=n.getWorldScale(new Vector3());
            const radius=n.geometry.parameters.radius*Math.min(...scale.toArray().map(Math.abs));
            const center=n.getWorldPosition(new Vector3());
            if(radius-center.distanceTo(eye)>camera.far)warn('skyBeyondFar',id,{radius,far:camera.far});
          }
          if(frustum.intersectsBox(box)){
            counts.inFrustum++;
            const instances=n.isInstancedMesh?n.count:1;
            counts.instances+=instances;
            const g=n.geometry;
            const total=g.index?.count??g.attributes.position?.count??0;
            counts.triangles+=instances*Math.max(0,Math.floor(Math.min(total-g.drawRange.start,g.drawRange.count)/3));
            for(const m of materials){
              if(!m)continue;
              if((m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial)
                &&!m.envMap&&!m.emissive?.getHex()&&!m.emissiveMap)needsLight=true;
            }
          }
        }
      }
    }
    n.children.forEach((child,i)=>visit(child,visible,path+'.'+i));
  }
  visit(scene,true,'root');
  if(!counts.inFrustum)warn('emptyView','camera');
  if(needsLight&&!scene.environment&&!counts.lights)warn('noLighting','scene');
  for(const [i,v] of villages.entries()){
    if(!scene.getObjectById(v.group.id))continue;
    grounds.push([v.group,v.height]);
    // Plot dimensions are already aligned to the generator's local axes.
    // Test footprints separately from solids so a walkable interior stays walkable.
    const plots=[];
    for(const house of v.houses){
      const id='village'+i+'/'+house.kind+house.id;
      const {x,y,z}=house.group.position;
      const {w,d}=house.inside;
      const gap=y-v.height(x,z);
      if(Math.abs(gap)>cfg.groundTolerance)warn(gap>0?'floating':'buried',id,{gap:round(gap)});
      if(Math.hypot(x-house.inside.x,z-house.inside.z)>cfg.overlapTolerance)warn('plotMoved',id);
      for(const other of plots){
        const depth=Math.min((other.w+w)/2-Math.abs(x-other.x),(other.d+d)/2-Math.abs(z-other.z));
        if(depth>cfg.overlapTolerance)warn('boundsOverlap',id,{other:other.id,depth:round(depth)});
      }
      plots.push({x,z,w,d,id});
      coverage.plots++;
      coverage.doors++;
      const a=house.approach,b=house.door;
      const samples=Math.ceil((Math.hypot(b.x-a.x,b.z-a.z)+.5)/.08);
      for(let j=0;j<=samples;j++){
        const t=1.25*j/samples;
        if(v.blocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,cfg.doorRadius)){
          warn('doorBlocked',id);
          break;
        }
      }
    }
  }
  function groundAt(x,z){
    if(cfg.groundY!==undefined)return cfg.groundY;
    if(cfg.terrain){
      const terrain=names.get(cfg.terrain);
      if(!terrain)return;
      const top=new Box3().setFromObject(terrain).max.y;
      return new Raycaster(new Vector3(x,top+1,z),new Vector3(0,-1,0))
        .intersectObject(terrain,true)[0]?.point.y;
    }
    if(grounds.length!==1)return;
    const [node,height]=grounds[0];
    const m=node.matrixWorld.elements;
    if([m[1],m[4],m[6],m[9]].some(v=>Math.abs(v)>1e-6))return;
    const local=node.worldToLocal(new Vector3(x,0,z));
    local.y=height(local.x,local.z);
    return node.localToWorld(local).y;
  }
  // Opt in on a named group without requiring a separate inspection.json.
  const specs=[...cfg.objects];
  for(const [name,node] of names){
    if(specs.length>=128)break;
    if(node?.userData?.studioFocus===true&&!specs.some(o=>o.name===name))specs.push({name,focus:true});
  }
  const volumes=new Map();
  for(const link of cfg.links??[]){
    for(const name of [link.from,link.to])if(!specs.some(o=>o.name===name))specs.push({name});
  }
  for(const spec of specs){
    const id=spec.name,node=names.get(id);
    if(!node){warn(node===null?'ambiguousName':'missingObject',id);continue;}
    const box=new Box3();
    let single,meshCount=0;
    node.traverse(child=>{
      if(!boxes.has(child))return;
      box.union(boxes.get(child));
      single=child;
      meshCount++;
    });
    if(!valid(box)){warn('noVisibleBounds',id);continue;}
    const center=box.getCenter(new Vector3());
    const target={x:round(center.x),y:round(center.y),z:round(center.z)};
    volumes.set(id,box);
    if(spec.focus){
      target.meshCount=meshCount;
      if(meshCount===1&&!single.isInstancedMesh&&!single.isSkinnedMesh&&
        ['BoxGeometry','SphereGeometry','PlaneGeometry','CylinderGeometry','ConeGeometry'].includes(single.geometry.type)&&
        materialList(single).every(m=>!m?.map&&!m?.vertexColors))
        target.simpleShape=single.geometry.type;
    }
    targets.set(id,target);
    if(spec.focus){
      coverage.focus++;
      const screen=center.clone().project(camera),size=box.getSize(new Vector3());
      const top=center.clone();top.y+=size.y/2;
      const height=Math.abs(top.project(camera).y-screen.y);
      target.cameraDistance=round(center.distanceTo(eye));
      target.screen=[round((1+screen.x)/2),round((1-screen.y)/2)];
      target.heightFraction=round(height);
      const rect=[Infinity,Infinity,-Infinity,-Infinity];
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])
        for(const z of [box.min.z,box.max.z]){
          const p=new Vector3(x,y,z).project(camera),u=(1+p.x)/2,v=(1-p.y)/2;
          rect[0]=Math.min(rect[0],u); rect[1]=Math.min(rect[1],v);
          rect[2]=Math.max(rect[2],u); rect[3]=Math.max(rect[3],v);
        }
      if(rect.every(Number.isFinite))target.screenBounds=rect.map(round);
      focal.push({id,center,box});
      if(!frustum.intersectsBox(box))warn('outsideFrame',id);
      else if(frustum.planes.some(p=>p.distanceToPoint(new Vector3(
        p.normal.x>0?box.min.x:box.max.x,p.normal.y>0?box.min.y:box.max.y,p.normal.z>0?box.min.z:box.max.z))<0))
        warn('partiallyFramed',id);
      target.framed=!issues.some(i=>i.id===id&&['outsideFrame','partiallyFramed'].includes(i.code));
    }
    if(spec.solid){
      solids.push({id,box});
      if(box.containsPoint(eye))warn('cameraInsideBounds',id);
    }
    if(spec.grounded){
      const height=groundAt(center.x,center.z);
      if(!Number.isFinite(height))warn('noGroundSample',id);
      else{
        coverage.grounded++;
        const gap=box.min.y-height-(spec.offset??0);
        target.gap=round(gap);
        target.grounded=Math.abs(gap)<=cfg.groundTolerance;
        if(Math.abs(gap)>cfg.groundTolerance)warn(gap>0?'floating':'buried',id,{gap:round(gap)});
      }
    }
  }
  const relations=[];
  for(const {from,to,maxGap,forward,maxAngle} of cfg.links??[]){
    const a=volumes.get(from),b=volumes.get(to);
    if(!a||!b)continue;
    const link={from,to};
    if(maxGap!==undefined){
      const gap=Math.hypot(...['x','y','z'].map(k=>Math.max(0,a.min[k]-b.max[k],b.min[k]-a.max[k])));
      link.gap=round(gap);
      if(gap>maxGap)warn('separatedParts',from,{other:to,gap:link.gap,maxGap});
    }
    if(forward){
      const dir=new Vector3();
      dir[forward.at(-1)]=forward.startsWith('-')?-1:1;
      dir.transformDirection(names.get(from).matrixWorld);
      const delta=b.getCenter(new Vector3()).sub(a.getCenter(new Vector3()));
      if(!dir.lengthSq()||delta.lengthSq()<1e-12)warn('indeterminateFacing',from,{other:to});
      else{
        const angle=dir.angleTo(delta)*180/Math.PI;
        link.angle=round(angle);
        if(angle>maxAngle)warn('wrongFacing',from,{other:to,angle:link.angle,maxAngle,forward});
      }
    }
    relations.push(link);
  }
  const visibility=[];
  for(const {id,center,box} of focal){
    const target=targets.get(id);
    if(!target.framed)continue;
    if(target.heightFraction<.025)visibility.push({id,code:'tiny-focus',fraction:target.heightFraction});
    const ray=new Raycaster(eye,center.clone().sub(eye).normalize()).ray;
    const front=ray.intersectBox(box,new Vector3());
    for(const s of solids){
      if(s.id===id||s.box.containsPoint(eye))continue;
      const hit=ray.intersectBox(s.box,new Vector3());
      if(front&&hit&&hit.distanceTo(eye)<front.distanceTo(eye)){
        visibility.push({id,code:'possible-occlusion',by:s.id});break;
      }
    }
  }
  // Screen-space bounds are conservative. Ask for a screenshot before declaring occlusion.
  for(const [i,a] of focal.entries()){
    const A=targets.get(a.id),r=A.screenBounds;
    if(!A.framed||!r)continue;
    if(Math.min(r[0],r[1],1-r[2],1-r[3])<.025)visibility.push({id:a.id,code:'tight-frame'});
    for(const b of focal.slice(i+1)){
      const B=targets.get(b.id),s=B.screenBounds;
      if(!B.framed||!s)continue;
      const area=q=>(q[2]-q[0])*(q[3]-q[1]);
      const fraction=[0,1].map(k=>Math.max(0,Math.min(r[k+2],s[k+2])-Math.max(r[k],s[k])))
        .reduce((w,h)=>w*h)/Math.max(.000001,Math.min(area(r),area(s)));
      if(fraction>.5)visibility.push({id:a.id,code:'focus-overlap',other:b.id,fraction:round(fraction)});
    }
  }
  coverage.solids=solids.length;
  for(let i=0;i<solids.length;i++){
    const {id,box}=solids[i];
    for(const other of solids.slice(i+1)){
      const overlap=box.clone().intersect(other.box).getSize(new Vector3());
      const depth=Math.min(...overlap);
      if(depth>cfg.overlapTolerance)warn('boundsOverlap',id,{other:other.id,depth:round(depth)});
    }
  }
  for(const path of cfg.paths){
    if(!solids.length||solids.length!==cfg.objects.filter(o=>o.solid).length){warn('incompleteObstacles',path.id);continue;}
    coverage.paths++;
    const status=route(path,solids);
    if(status!=='reachable')warn(status,path.id);
  }
  for(const key of ['triangles','instances','inFrustum']){
    const max=cfg.budgets[key];
    if(max!==undefined&&counts[key]>max)warn('overBudget',key,{actual:counts[key],max});
  }
  return {counts,coverage,issues,visibility,...(relations.length?{relations}:{}),targets:Object.fromEntries(targets)};
}

// Named geometry samples for opt-in progression checks. Duplicate IDs are ambiguous.
export function observeTargets(scene,names,tick){
  const objects=Object.create(null),wanted=new Set(names);
  scene.updateMatrixWorld(true);
  scene.traverse(node=>{
    if(!wanted.has(node.name))return;
    if(Object.hasOwn(objects,node.name)){objects[node.name]=null;return;}
    const parents=[];
    for(let p=node.parent;p&&p!==scene;p=p.parent)if(wanted.has(p.name))parents.push(p.name);
    const position=new Vector3().setFromMatrixPosition(node.matrixWorld).toArray();
    const box=new Box3().setFromObject(node);
    objects[node.name]=position.every(Number.isFinite)?{position,parents,
      ...(valid(box)?{min:box.min.toArray(),max:box.max.toArray()}:{})}:null;
  });
  return {tick,objects};
}

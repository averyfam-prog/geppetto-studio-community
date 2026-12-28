import {Group,Raycaster,Vector3} from 'three/webgpu';
import {makeLand} from './land.js';
import {stream} from './tiles.js';
import {atmosphere} from './sky.js';
import {scatterTile,watchTiles} from './placement.js';

function prepare(id,seed,options){
  if(!options||typeof options!=='object'||Array.isArray(options)) throw Error('Expected world options');
  const bounds={radius:[3,7],horizon:[0,7],density:[0,2],clouds:[0,1],reflectionEvery:[1,6]};
  for(const [k,v] of Object.entries(options)){
    if(k==='mood'||k==='clearings'||['landmarks','tributaries'].includes(k)&&typeof v==='boolean') continue;
    if(!Object.hasOwn(bounds,k)||!Number.isFinite(v)||v<bounds[k][0]||v>bounds[k][1]||
      (['radius','reflectionEvery','horizon'].includes(k)&&!Number.isInteger(v))) throw Error('Invalid world option '+k);
  }
  if(options.mood!==undefined&&!['daylight','dawn','moonlight','overcast'].includes(options.mood))
    throw Error('Unknown world mood');
  const land=makeLand(id,seed,{...options});
  const route=land.routeAt(0);
  const start={...route,y:route.y+land.cfg.eye};
  function sites(first,count){
    if(!Number.isInteger(first)||!Number.isInteger(count)||count<0||count>256)
      throw Error('sites expects a first index and a count from 0 to 256');
    return Array.from({length:count},(_,i)=>land.landmark(first+i));
  }
  const {tile,riverAt,routeAt,groundAt,sample,landmark,bankDistance,profile,tributaryAt,landing}=land;
  return {land,plan:{id,seed,start,sites,tile,riverAt,routeAt,groundAt,sample,landmark,
    bankDistance,profile,tributaryAt,landing,treesNear:land.treesNear,structures:land.structures,
    nearestRoute:land.nearestRoute,advance:land.advance,sweepTrees:land.sweepTrees,
    scatterTile:(cx,cz,rules)=>scatterTile(land,cx,cz,rules)}};
}

export function worldPlan(id,seed,options={}){
  return prepare(id,seed,options).plan;
}

export function world(make,id,seed,options={}){
  const {plan,land}=prepare(id,seed,options),radius=options.radius??5;
  const extra=options.horizon??(id==='swiss-alps'?4:id==='river-country'?2:0);
  const air=atmosphere(land,options,radius+extra);
  const terrain=stream(land,air.materials,radius,options.landmarks??true,extra);
  const group=new Group();
  const water=make(land.cfg.water,seed,{resolution:0.5});
  const span=land.tile*2*(radius+extra+1);
  water.userData.fit({width:span,length:span,units:land.tile/10});
  water.userData.configure({...air.lighting,heading:-90,reflectionEvery:options.reflectionEvery??3});
  group.add(air.group,terrain.group,water);
  group.name=id;
  let disposed=false,owner,oldFog;
  let eyeX,eyeZ;
  const layers=new Set();
  function onTiles(range,enter){
    if(disposed||!Number.isInteger(range)||range<0||range>radius||typeof enter!=='function')
      throw Error('onTiles expects an active world, a radius within the detailed area and a callback');
    const layer=watchTiles(land.tile,range,enter);
    try{layer.update(eyeX,eyeZ);}
    catch(error){layer.stop();throw error;}
    layers.add(layer);
    return ()=>{layers.delete(layer);layer.stop();};
  }
  function update(tick,position){
    if(disposed) throw Error('World disposed');
    const {x,y,z}=position;
    if(![x,y,z,tick].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(z))>1e12) throw Error('Call update(tick, camera.position)');
    terrain.update(x,z);
    eyeX=x;eyeZ=z;
    for(const layer of layers) layer.update(x,z);
    air.update(tick,x,y,z);
    water.userData.follow(x,z);
    water.userData.update(tick);
  }
  function mount(scene,camera){
    if(disposed||!scene?.isScene||!(camera?.isPerspectiveCamera||camera?.isOrthographicCamera))
      throw Error('mount expects scene, camera');
    if(owner&&owner!==scene) throw Error('World already mounted');
    if(!owner) oldFog=scene.fog;
    owner=scene;
    scene.add(group);
    scene.fog=air.fog;
    camera.far=Math.max(camera.far,air.distance*2.5);
    camera.updateProjectionMatrix();
    return group;
  }
  function dispose(){
    if(disposed) return;
    disposed=true;
    for(const layer of layers) layer.stop();
    layers.clear();
    group.removeFromParent();
    if(owner?.fog===air.fog) owner.fog=oldFog;
    terrain.dispose();
    air.dispose();
    water.traverse(node=>{node.dispose();node.geometry?.dispose();node.material?.dispose();});
  }
  const {start}=plan;
  // Fixed scale independent of height. Keep the camera above the local
  // terrain and aim at a point on the visible surface, including water.
  function mapView(camera,x,z,width,bearing=45,elevation=35.26438968){
    if(!camera?.isOrthographicCamera||![x,z,width,bearing,elevation].every(Number.isFinite)
        ||width<=0||width>land.tile*radius||elevation<20||elevation>90)
      throw Error('Use orthographic:true, local x,z, a positive width within the detailed radius and elevation 20..90');
    const h=width*9/16;
    Object.assign(camera,{left:-width/2,right:width/2,top:h/2,bottom:-h/2,zoom:1});
    const a=bearing*Math.PI/180,b=elevation*Math.PI/180;
    const y=Math.max(0,land.groundAt(x,z));
    const d=air.distance*0.57;
    camera.position.set(x+d*Math.cos(b)*Math.sin(a),y+d*Math.sin(b),z+d*Math.cos(b)*Math.cos(a));
    camera.up.set(-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b));
    camera.lookAt(x,y,z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    air.fog.near=air.distance*0.76;
    air.fog.far=air.distance*1.23;
    return {x,y,z};
  }
  // Ignore decoration and units. Return the nearest ground hit or water
  // plane, using normalized fractions in the canvas's own client rectangle.
  const ray=new Raycaster(),hit=new Vector3();
  function pick(camera,u,v){
    if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||v<0||u>1||v>1||disposed) return null;
    camera.updateMatrixWorld();
    ray.setFromCamera({x:2*u-1,y:1-2*v},camera);
    const objects=terrain.group.children.filter(m=>m.name.startsWith('Ground '));
    const first=ray.intersectObjects(objects,false)[0];
    const {origin,direction}=ray.ray;
    if(direction.y<0&&origin.y>=0){
      const d=-origin.y/direction.y;
      if(!first||d<first.distance){
        ray.ray.at(d,hit);
        if(land.groundAt(hit.x,hit.z)<0&&objects.some(m=>m.name==='Ground '+Math.floor(hit.x/land.tile)+','+Math.floor(hit.z/land.tile)))
          return {x:hit.x,y:0,z:hit.z,water:true};
      }
    }
    if(!first) return null;
    const {x,y,z}=first.point;
    return {x,y,z,water:false};
  }
  function frame(camera,s=0){
    if(!Number.isFinite(s)||Math.abs(s)>1e12) throw Error('Expected local route progress');
    const eye=land.routeAt(s),target=land.routeAt(s+land.tile*(id==='old-forest'?0.39:0.8));
    camera.position.set(eye.x,eye.y+land.cfg.eye,eye.z);
    camera.lookAt(target.x,target.y+land.cfg.eye*0.69,target.z);
  }
  Object.assign(group.userData,plan,{frame,mapView,pick,mount,update,dispose,onTiles,
    water,sun:air.sun,fog:air.fog,stats:terrain.stats,viewDistance:air.distance});
  update(0,start);
  return group;
}

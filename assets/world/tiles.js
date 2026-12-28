import {BufferGeometry,Float32BufferAttribute,Color,Mesh,Group} from 'three/webgpu';
import {hash,smooth,noise} from './land.js';
import {vegetation,groundCover} from './vegetation.js';
import {hamlet,pier} from './settlement.js';
import {horizon} from './horizon.js';

const tint=hex=>new Color(hex);
const shore=tint('#dfc49a'),bed=tint('#477c73'),rock=tint('#766e68'),peak=tint('#f6fbff');
const grass=tint('#99bd53'),pine=tint('#3c7450'),path=tint('#ce995a'),wood=tint('#70452e');
const wall=tint('#ffddaa'),roof=tint('#b34c36'),stone=tint('#9d9ca4');
const green=[tint('#194b43'),tint('#2d6550'),tint('#4c834a'),tint('#93a940'),tint('#d68736')];
function geometry(pos,colors,indices){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  if(indices) g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
export function ground(land,cx,cz,mat,trees=[]){
  const {height,spacing,tile,cover,cfg,seed}=land;
  const forest=cfg.habitat==='woodland',alpine=cfg.habitat==='alpine';
  const positions=[],colors=[],triangles=[],normals=[];
  const heights=new Float64Array(23*23);
  for(let j=-1;j<=21;j++) for(let i=-1;i<=21;i++)
    heights[(j+1)*23+i+1]=height((cx*20+i)*spacing,(cz*20+j)*spacing);
  const c=new Color();
  for(let j=0;j<=20;j++) for(let i=0;i<=20;i++){
    const x=(cx*20+i)*spacing,z=(cz*20+j)*spacing;
    const index=(j+1)*23+i+1,h=heights[index];
    positions.push(x,h,z);
    const sx=(heights[index+1]-heights[index-1])/(2*spacing);
    const sz=(heights[index+23]-heights[index-23])/(2*spacing);
    const slope=Math.hypot(sx,sz),scale=1/Math.sqrt(1+slope*slope);
    normals.push(-sx*scale,scale,-sz*scale);
    const r=noise(seed,x/tile*6,z/tile*6,82);
    c.copy(grass).lerp(pine,smooth(0.27,0.82,cover(x,z))*0.93);
    c.lerp(rock,smooth(0.44,1.05,slope));
    if(alpine) c.lerp(peak,smooth(0.44,0.66,h/cfg.relief+r*0.14-slope*0.045));
    c.lerp(shore,1-smooth(0,0.042*tile,h));
    if(h<0) c.lerp(bed,smooth(0,-0.085*tile,h));
    if(forest) c.lerp(path,1-smooth(0.6,2.1,Math.abs(x-land.pathX(-z))));
    c.multiplyScalar(0.76+0.39*r);
    colors.push(c.r,c.g,c.b);
    const k=j*21+i;
    if(i<20&&j<20) triangles.push(k,k+21,k+1,k+21,k+22,k+1);
  }
  // The caller includes a halo of trees from neighbouring tiles. Use global
  // grid coordinates so both sides of a seam see identical crown coverage.
  const shade=new Float32Array(441);
  for(const t of trees){
    const r=Math.max(0.9,t.size*0.38/spacing);
    const x=t.x/spacing+0.23*r,z=t.z/spacing+0.45*r;
    const u=x-cx*20,v=z-cz*20;
    if(u<-r||v<-r||u>20+r||v>20+r) continue;
    for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(20,v+r);j++){
      for(let i=Math.max(0,Math.ceil(u-r));i<=Math.min(20,u+r);i++){
        const value=1-((cx*20+i-x)**2+(cz*20+j-z)**2)/(r*r);
        shade[j*21+i]=Math.max(shade[j*21+i],value);
      }
    }
  }
  const mesh=new Mesh(geometry(positions,colors,triangles),mat);
  mesh.geometry.setAttribute('canopy',new Float32BufferAttribute(shade,1));
  mesh.geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  mesh.name='Ground '+cx+','+cz;
  return mesh;
}

// Batch decorative solids into one mesh per cell. The same skeletons supply
// near detail and distant silhouettes so unloading cannot change placement.
function solids(){
  const points=[],colors=[];
  function face(a,b,c,col,gain){
    points.push(...a,...b,...c);
    for(let j=0;j<3;j++) colors.push(col.r*gain,col.g*gain,col.b*gain);
  }
  function ring(x,y,z,r,h,top,n,col,angle=0,gain=1){
    let u,v,f;
    for(let k=0;k<=n;k++){
      const a=k*2*Math.PI/n+angle,dx=Math.sin(a),dz=Math.cos(a);
      const p=[x+dx*r,y,z+dz*r],q=[x+dx*top,y+h,z+dz*top];
      if(k){
        face(u,p,v,col,gain);
        if(top>0){
          face(v,p,q,col,gain);
          if(k>=2&&k<n) face(f,v,q,col,gain);
        }
      }else f=q;
      u=p;v=q;
    }
  }
  return {ring,face,build:mat=>points.length?new Mesh(geometry(points,colors),mat):null};
}

export function populate(land,cell,near,mat,landmarks){
  const {cx,cz,trees}=cell,{cfg,tile,seed}=land,forest=cfg.habitat==='woodland';
  const {ring,face,build}=solids();
  if(!near) for(const {x,y,z,size:h,variant:r} of trees){
    const leafy=cfg.habitat!=='alpine'&&r>0.48;
    const col=green[leafy?(r>0.96?4:r>0.76?3:2):r>0.24?1:0];
    const width=h*(leafy?0.27:0.172);
    if(leafy){
      ring(x,y-h*0.10,z,h*0.042,h*0.7,h*0.022,3,wood,r);
      ring(x,y+h*0.32,z,width,h*0.68,width*0.61,5,col,r);
    }else ring(x,y-h*0.06,z,width,h*1.06,0,5,col,r);
  }
  if(near){
    for(let i=0;i<42;i++){
      const x=(cx+hash(seed,i+cx*64,cz,93))*tile,z=(cz+hash(seed,i+cx*64,cz,94))*tile;
      const d=land.bankDistance(x,z);
      if(d<0||d>tile*0.16||forest&&Math.abs(x-land.pathX(-z))<2.3||land.reserved(x,z)) continue;
      const r=tile*(0.003+0.024*hash(seed,i+cx*64,cz,95));
      ring(x,land.groundAt(x,z)-r*0.65,z,r,r*1.28,r*0.62,5,rock,i,0.86+r*0.04);
    }
  }
  if(landmarks){
    const step=tile*(forest?1.5:2.2);
    const j=Math.floor(-(cz+0.5)*tile/step-0.85);
    for(let i=j;i<=j+1;i++){
      const {x,y,z,kind,side}=land.landmark(i);
      if(Math.floor(x/tile)!==cx||Math.floor(z/tile)!==cz) continue;
      if(cfg.habitat==='valley') pier(land.landing(i),face,near);
      if(kind==='standing-stone'){
        ring(x,y-0.3,z,0.95,3.9,0.56,5,stone,0.4);
        ring(x,y+3.6,z,0.56,0.43,0,5,stone,0.4);
        ring(x,y+2.9,z,0.68,0.25,0.67,5,wall,0.4);
      }else if(kind==='hamlet'){
        hamlet(land,i,face,near);
      }else{
        const unit=tile/56;
        ring(x,y-2*unit,z,2.55*unit,12*unit,2.25*unit,8,stone,0.785);
        ring(x,y+10*unit,z,3.14*unit,1.8*unit,3.14*unit,8,wall,0.785);
        ring(x,y+11.8*unit,z,3.66*unit,5*unit,0,8,roof,0.785);
        ring(x,y+9.6*unit,z,3.32*unit,0.51*unit,3.32*unit,8,wood,0.785);
        ring(x,y-2.7*unit,z,3.15*unit,4*unit,2.95*unit,8,rock,0.785);
        ring(x,y+1.3*unit,z,3.0*unit,0.48*unit,2.52*unit,8,wall,0.785);
        ring(x,y+7.1*unit,z,2.66*unit,0.39*unit,2.66*unit,8,wood,0.785);
        ring(x,y+16.5*unit,z,0.1*unit,3.2*unit,0.07*unit,4,wood);
        const a=[x,y+19.7*unit,z],b=[x,y+18.1*unit,z],c=[x+3.6*unit,y+18.65*unit,z+unit];
        face(a,b,c,roof,1.3);face(c,b,a,roof,1.3);
        if(near) for(let j=0;j<8;j++){
          const a=j*Math.PI/4+0.785;
          ring(x+Math.sin(a)*3.14*unit,y+10*unit,z+Math.cos(a)*3.14*unit,
            unit*0.18,1.9*unit,unit*0.18,4,wood);
          const angle=a-Math.PI/8,dx=Math.sin(angle),dz=Math.cos(angle);
          for(const level of [3,7.8]){
            const px=x+dx*2.38*unit,pz=z+dz*2.38*unit;
            ring(px,y+level*unit,pz,0.34*unit,1.26*unit,0.31*unit,5,wood,angle);
            ring(px+dx*0.14*unit,y+(level+0.18)*unit,pz+dz*0.14*unit,
              0.24*unit,0.9*unit,0.21*unit,5,wall,angle,1.35);
          }
        }
      }
    }
  }
  const mesh=build(mat);
  if(mesh) mesh.name=(near?'Near':'Far')+' scenery '+cx+','+cz;
  return mesh;
}

export function stream(land,materials,radius,landmarks,extra=0){
  const group=new Group(),cells=new Map(),staged=new Map();
  const vista=horizon(land,materials.terrain,radius,extra);
  if(vista) group.add(vista.mesh);
  const plants=vegetation(land,materials.decor);
  const vegetationCache=new Map();
  function treesFor(cx,cz){
    const key=cx+','+cz;
    let list=vegetationCache.get(key);
    if(list) vegetationCache.delete(key);
    else list=cells.get(key)?.trees??land.trees(cx,cz);
    vegetationCache.set(key,list);
    if(vegetationCache.size>(2*radius+5)**2) vegetationCache.delete(vegetationCache.keys().next().value);
    return list;
  }
  group.name='World tiles';
  const stats={built:0,retired:0,active:0,trees:0,near:0,swaps:0,prepared:0,hits:0,pending:0};
  let prevX,prevZ,lastX,lastZ,plan='',work=[];
  function remove(mesh){
    if(!mesh) return;
    mesh.removeFromParent();
    // Three's WebGPU renderer retains a RenderObject per mesh. Releasing
    // geometry alone leaves the mesh registered with the shared material.
    mesh.dispose();
    mesh.geometry.dispose();
  }
  function clearProps(cell){
    remove(cell.decor);
    if(cell.canopy){
      cell.canopy.removeFromParent();
      cell.canopy.children.forEach(m=>m.dispose());
    }
    remove(cell.cover);
  }
  function release(cell){
    remove(cell.terrain);
    clearProps(cell);
    stats.trees-=cell.trees.length;
    stats.retired++;
  }
  function build(cx,cz,level,existing){
    const trees=existing?.trees??treesFor(cx,cz);
    const cell={cx,cz,level,trees};
    if(!existing){
      const shade=[];
      for(let j=cz-1;j<=cz+1;j++) for(let i=cx-1;i<=cx+1;i++) shade.push(...treesFor(i,j));
      cell.terrain=ground(land,cx,cz,materials.terrain,shade);
    }
    if(level<2) cell.canopy=plants.build(cell,level);
    if(level===0) cell.cover=groundCover(land,cell,materials.decor);
    cell.decor=populate(land,cell,level<2,materials.decor,landmarks);
    return cell;
  }
  function each(i,k,fn){
    for(let cz=k-radius;cz<=k+radius;cz++) for(let cx=i-radius;cx<=i+radius;cx++){
      const key=cx+','+cz;
      const ring=Math.max(Math.abs(cx-i),Math.abs(cz-k));
      const level=ring<=1?0:ring===2?1:2;
      const old=cells.get(key);
      if(old?.level!==level) fn({key,cx,cz,level,old,slot:key+':'+level});
    }
  }
  function discard(cell){
    remove(cell.terrain);
    clearProps(cell);
  }
  // Estimate the next crossing from camera velocity. Work is strictly bounded
  // by calls, never wall time. Only attach a prepared object once its cell is
  // active. A teleport and a continuous approach show the same geometry.
  function anticipate(i,k,x,z,dx,dz){
    const tx=dx===0?Infinity:((i+(dx>0?1:0))*land.tile-x)/dx;
    const tz=dz===0?Infinity:((k+(dz>0?1:0))*land.tile-z)/dz;
    if(Math.min(tx,tz)>100) return;
    const a=Math.sign(dx),b=Math.sign(dz);
    const signature=[a,b,tx<tz,tx<=100,tz<=100].join('/');
    if(signature!==plan){
      plan=signature;
      work=[];
      const slots=new Set();
      function schedule(u,v){
        each(u,v,job=>{
          if(!slots.has(job.slot)&&!staged.has(job.slot)) work.push(job);
          slots.add(job.slot);
        });
      }
      const east=()=>schedule(i+a,k),south=()=>schedule(i,k+b);
      if(tx<tz) east();else south();
      if(Math.max(tx,tz)<=100){
        if(tx<tz) south();else east();
        schedule(i+a,k+b);
      }
      // Preserve work through a brief change of direction. A hard cap keeps
      // even deliberate rocking at a corner from growing the cache.
      for(const [slot,cell] of staged){
        if(staged.size+work.length<=96) break;
        if(!slots.has(slot)){discard(cell);staged.delete(slot);}
      }
    }
    const job=work.shift();
    if(job){
      staged.set(job.slot,build(job.cx,job.cz,job.level,job.old));
      stats.prepared++;
      stats.pending=staged.size;
    }
  }
  function update(x,z){
    const i=Math.floor(x/land.tile),k=Math.floor(z/land.tile);
    const dx=x-lastX,dz=z-lastZ;
    lastX=x;lastZ=z;
    if(i===prevX&&k===prevZ){
      if(dx||dz) anticipate(i,k,x,z,dx,dz);
      else{
        // An idle start on a seam has no velocity to extrapolate. Prepare
        // the adjacent strip before the first input, one job per call.
        const edge=t=>t<0.05?-1:t>0.95?1:0;
        const ax=edge(x/land.tile-i),az=edge(z/land.tile-k);
        if(ax||az) anticipate(i,k,x,z,ax*land.tile/1000,az*land.tile/1000);
      }
      return;
    }
    prevX=i;prevZ=k;
    plan='';work=[];
    for(const [key,cell] of cells) if(Math.max(Math.abs(cell.cx-i),Math.abs(cell.cz-k))>radius){
      cells.delete(key);release(cell);
    }
    each(i,k,({key,cx,cz,level,old,slot})=>{
      let cell=staged.get(slot);
      if(cell){staged.delete(slot);stats.hits++;}
      else cell=build(cx,cz,level,old);
      if(old){
        stats.swaps++;
        clearProps(old);
        cell.terrain=old.terrain;
      }else{
        group.add(cell.terrain);
        stats.built++;
        stats.trees+=cell.trees.length;
      }
      for(const mesh of [cell.canopy,cell.cover,cell.decor]) if(mesh) group.add(mesh);
      cells.set(key,cell);
    });
    // A diagonal crossing may touch the other boundary on the next tick.
    // Keep compatible work for that second crossing, but never reuse a
    // decoration-only job after its underlying terrain has been retired.
    for(const [slot,cell] of staged){
      const active=cells.get(cell.cx+','+cell.cz);
      if(Math.max(Math.abs(cell.cx-i),Math.abs(cell.cz-k))>radius+1||
        !!active===!!cell.terrain||active?.level===cell.level){
        discard(cell);staged.delete(slot);
      }
    }
    stats.pending=staged.size;
    stats.near=0;
    for(const cell of cells.values()) if(cell.level===0) stats.near++;
    stats.active=cells.size;
    vista?.update(i,k,cells);
  }
  function dispose(){
    staged.forEach(discard);
    staged.clear();
    work=[];
    cells.forEach(release);
    cells.clear();
    vegetationCache.clear();
    plants.dispose();
    vista?.dispose();
    stats.active=stats.near=stats.pending=0;
    prevX=prevZ=undefined;
  }
  return {group,stats,update,dispose};
}

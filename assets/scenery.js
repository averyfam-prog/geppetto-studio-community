import * as T from 'three/webgpu';
import {random} from '../simulation.js';

// Unit parts share a single draw per shape. Positive Y is up. Collision and sockets use metres.
export const propKinds=('palm deciduous conifer shrub grass flowers cliff boulder cave reef island path fort tower wall battlement bridge ruin windmill lighthouse dock jetty rowboat buoy anchor stall cart fence well lantern chest door switch gate collectible cannon battery coastal-fort').split(' ');
export function scenery(items,{seed=42,wind=.35,materials,light:reduced=false}={}){
  if(!Array.isArray(items)||items.length>4096)throw Error('Expected up to 4096 props');
  if(!Number.isFinite(wind)||wind<0||wind>1)throw Error('Expected wind from zero to one');
  const group=new T.Group(),batches=new Map(),solids=[],sockets=new Map(),animated=[];
  const forms={box:()=>new T.BoxGeometry(),rock:()=>new T.DodecahedronGeometry(.6),
    tube:()=>new T.CylinderGeometry(.5,.5,1,9),cone:()=>new T.ConeGeometry(.5,1,8),
    ring:()=>new T.TorusGeometry(.4,.1,6,14)};
  const wood=0x78462b,light=0xdfad62,stone=0x8a8180,leaf=0x437849,iron=0x293139,red=0xae4d33;
  const finish=color=>color===stone?'masonry':color===iron?'iron':color===red?'painted-wood':
    color===wood||color===light?'oak':color===leaf||color===0x40633a||color===0x6d963c?'leaves':'';
  for(const [index,item] of items.entries()){
    const {kind,id=String(index),x=0,y=0,z=0,scale=1,yaw=0}=item;
    if(!propKinds.includes(kind)||sockets.has(id)||![x,y,z,scale,yaw].every(Number.isFinite)||scale<=0)throw Error('Invalid prop '+index);
    const rng=random(item.seed??(seed+index*977));
    const frame=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(scale,scale,scale)).setPosition(x,y,z);
    const bounds=new T.Box3();
    let top=0,radius=.45;
    function part(shape,color,u,v,w,a,b,c,rx=0,ry=0,rz=0,motion){
      const t=new T.Object3D();
      t.position.set(u,v,w);t.scale.set(a,b,c);t.rotation.set(rx,ry,rz);t.updateMatrix();
      const matrix=frame.clone().multiply(t.matrix);
      const surface=materials?(item.surface??finish(color)):'';
      const key=shape+'/'+surface;
      const batch=batches.get(key)??[];
      if(kind==='rowboat'&&shape!=='tube')motion='bob';
      batch.push({matrix,color:item.color??color,motion,x,z});
      batches.set(key,batch);
      const r=shape==='rock'?.6:.5;
      if(item.solid)bounds.union(new T.Box3(new T.Vector3(-r,-r,-r),new T.Vector3(r,r,r)).applyMatrix4(matrix));
      top=Math.max(top,v+b*.5);
    }
    const box=(...args)=>part('box',...args);
    const pole=(u,h,w=0)=>part('tube',wood,u,h/2,w,.16,h,.16);
    switch(kind){
    case 'palm': {
      const bend=.3+rng()*.8;
      for(let j=0;j<9;j++)part('tube',j%2?wood:0x926043,bend*(j/9)**2,.32+j*.6,0,.39-j*.015,.72,.39-j*.015,0,0,-bend*j/25);
      for(let j=0;j<(reduced?6:12);j++){
        const a=j*2.4,r=1+rng()*.3;
        part('rock',j%2?leaf:0x6d963c,bend+r*Math.sin(a),5.25+rng()*.5,r*Math.cos(a),.65,.14,2.8,.3+rng()*.45,a,0,'wind');
      }
      break;
    }
    case 'deciduous':case 'conifer':
      pole(0,3.4);
      for(let j=0;j<4;j++)part(kind==='conifer'?'cone':'rock',j%2?leaf:0x40633a,0,2+j*.7,0,3-j*.55,2.3,3-j*.55);
      break;
    case 'shrub':case 'grass':case 'flowers':
      for(let j=0;j<(reduced?4:9);j++)part(kind==='shrub'?'rock':'cone',kind==='flowers'&&j%2?0xffb24a:leaf,rng()-.5,.24,rng()-.5,.18,.35+rng()*.45,.18,.22,j,.15,'wind');
      break;
    case 'cliff':case 'boulder':case 'reef':case 'island':case 'path':case 'cave':
      radius=kind==='island'?9:kind==='cliff'?3:1;
      if(kind==='cave'){
        for(let j=0;j<=8;j++)part('rock',stone,2*Math.cos(j*Math.PI/8),2*Math.sin(j*Math.PI/8),0,1.4,1.5,3.5);
      }else if(kind==='island'){
        for(let j=0;j<5;j++)part('rock',j===4?leaf:j===0?0xe0bb81:stone,0,j*.76,0,21-j*3,3.4,20-j*3,0,j*.2);
        for(let j=0;j<19;j++)box(0xcfae84,2*Math.sin(j*.37),.35+j*.18,10-j*.41,1.4,.23,.7);
      }else if(kind==='path'){
        for(let j=0;j<12;j++)box(stone,.6*Math.sin(j*.55),.02,j*.6,.98,.1,.56,0,rng()*.3);
      }else for(let j=0;j<5;j++)part('rock',kind==='reef'?0xd27767:stone,(rng()-.5)*radius,.2,(rng()-.5)*radius,radius,kind==='cliff'?5+rng()*3:1,radius,0,rng());
      break;
    case 'fort':case 'wall':case 'tower':case 'battlement':case 'ruin':case 'lighthouse':case 'windmill':
      if(['tower','lighthouse','windmill'].includes(kind)){
        part('tube',0xcab997,0,3,0,2.5,6,2.5);part('cone',red,0,6.8,0,3,1.8,3);
        if(kind==='lighthouse'){part('tube',0xffde88,0,5.6,0,2.65,.65,2.65);part('tube',0xffecad,0,5.6,1.35,.55,.64,.55,0,0,0,'beacon');box(red,0,3,1.24,.9,.4,.1)}
        if(kind==='windmill')for(const a of [0,Math.PI/2])box(wood,0,4.5,1.45,.38,6,.14,0,0,a,'spin');
      }else{
        radius=3;
        for(let j=0;j<(kind==='ruin'?4:8);j++){
          const h=kind==='ruin'?1+rng()*2:3;
          box(stone,j*.75-2.6,h/2,0,.75,h,.8);
          box(stone,j*.75-2.6,h+.25,0,.45,.5,.8);
        }
        if(kind==='fort')for(const s of [-1,1]){
          part('tube',stone,s*3,2,0,2,4,2);part('cone',red,s*3,4.8,0,2.3,1.8,2.3);
        }
      }
      break;
    case 'dock':case 'jetty':case 'bridge':
      for(let j=0;j<16;j++)box(wood,0,kind==='bridge'?Math.sin(j*Math.PI/15)*.68:0,j*.4,kind==='dock'?4:2,.2,.38);
      for(const s of [-1,1])for(let j=0;j<4;j++)pole(s*(kind==='dock'?1.9:.94),1.3,j*2);
      break;
    case 'coastal-fort':
      for(let j=0;j<4;j++)part('rock',j===3?leaf:stone,0,j,0,21-j*3,3.4,20-j*3,0,j*.2);
      for(let j=0;j<19;j++)box(light,2*Math.sin(j*.37),.45+j*.22,10-j*.43,1.4,.23,.7);
      for(const side of [-1,1]){
        part('tube',stone,side*3,6,0,2,4,2);
        part('cone',red,side*3,8.8,0,2.4,1.8,2.4);
        box(stone,side*1.9,5.3,0,2.2,2.8,.8);
        for(let j=0;j<3;j++)box(stone,side*(.95+j*.74),6.95,0,.44,.55,.8);
      }
      break;
    case 'battery':
      for(let j=-1;j<=1;j++){
        box(wood,j*1.7,.4,0,1,.55,1.35);
        part('tube',iron,j*1.7,.9,-.25,.5,2.1,.5,1.4);
        for(const side of [-1,1])part('tube',wood,j*1.7+side*.55,.39,0,.78,.2,.78,0,0,Math.PI/2);
      }
      break;
    case 'rowboat':
      part('tube',wood,0,.34,-2.45,.18,1.55,.18);
      part('tube',light,0,.64,-1.95,.05,1.15,.05,-1.32);
      part('rock',wood,0,.2,0,1.6,.75,3.6);for(const s of [-1,1])box(light,s*.56,.46,0,.13,.3,2.6);
      for(const z of [-.6,.6])box(wood,0,.53,z,1.25,.1,.28);break;
    case 'buoy':part('cone',red,0,.25,0,.75,1,.75);pole(0,1.3);break;
    case 'anchor':box(iron,0,.65,0,.1,1.3,.14);box(iron,0,.25,0,1,.12,.15);part('ring',iron,0,1.3,0,.45,.45,.45);break;
    case 'stall':case 'cart':
      box(wood,0,.7,0,2,.65,1);
      for(const s of [-1,1])if(kind==='stall')pole(s*.9,2.2);else part('ring',iron,s, .45,0,1,1,1,0,Math.PI/2);
      if(kind==='stall')for(let j=0;j<8;j++)box(j%2?red:0xffe3a9,j*.3-1.05,2.2,0,.3,.14,1.65,.18);
      break;
    case 'fence':case 'gate':
      for(const s of [-1,1])pole(s,kind==='gate'?2.7:1.3);
      for(const h of (kind==='gate'?[2.5]:[.5,1]))box(wood,0,h,0,2.1,.16,.14);
      break;
    case 'well':part('tube',stone,0,.52,0,2,1,2);part('tube',0x19323d,0,1.04,0,1.6,.06,1.6);break;
    case 'lantern':pole(0,2.1);box(0xffcf73,0,2.2,0,.36,.56,.36);part('cone',iron,0,2.6,0,.58,.35,.58);break;
    case 'chest':box(wood,0,.36,0,1.2,.72,.68);for(const s of [-1,1])box(light,s*.42,.37,0,.08,.75,.72);box(light,0,.48,.36,.19,.21,.08);break;
    case 'door':box(wood,0,1.1,0,1.2,2.2,.12);part('rock',light,.42,1,.1,.12,.12,.12);break;
    case 'switch':box(stone,0,.12,0,.6,.24,.45);box(iron,0,.46,0,.1,.8,.1,0,0,.4);break;
    case 'collectible':part('rock',0xffc239,0,.85,0,.45,.64,.45,0,0,0,'spin');break;
    case 'cannon':box(wood,0,.35,0,.7,.48,1.2);part('tube',iron,0,.77,-.2,.48,1.85,.48,1.4);for(const s of [-1,1])part('tube',wood,s*.46,.35,0,.76,.19,.76,0,0,Math.PI/2);break;
    }
    if(item.solid){
      const {min,max}=bounds;
      solids.push({x:(min.x+max.x)/2,z:(min.z+max.z)/2,w:max.x-min.x,d:max.z-min.z,bottom:min.y,top:max.y});
    }
    sockets.set(id,{x,y:y+scale*top,z});
  }
  const material=new T.MeshStandardMaterial({roughness:.87});
  const finishes=new Map();
  for(const [key,batch] of batches){
    const [shape,surface]=key.split('/');
    if(surface&&!finishes.has(surface)){
      const mapped=materials.get(surface).clone();
      mapped.color.set(0xffffff);
      finishes.set(surface,mapped);
    }
    const mesh=new T.InstancedMesh(forms[shape](),finishes.get(surface)??material,batch.length);
    batch.forEach(({matrix,color,motion,x,z},i)=>{
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color));
      if(motion)animated.push({mesh,i,matrix,motion,x,z});
      if(motion==='beacon'||color===0xffcf73){
        mesh.userData.studioFlash=true;
        mesh.setColorAt(i,new T.Color(color).multiplyScalar(4));
      }
    });
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=2;group.add(mesh);
  }
  const a=new T.Matrix4(),m=new T.Matrix4();
  function update(tick,strength=wind){
    for(const {mesh,i,matrix,motion,x,z} of animated){
      if(motion==='bob'){
        m.copy(matrix);m.elements[13]+=(.035+strength*.065)*Math.sin(tick*.033+x+z);
      }else if(motion==='beacon'){
        m.makeTranslation(x,0,z).multiply(a.makeRotationY(tick*.024))
          .multiply(a.makeTranslation(-x,0,-z)).multiply(matrix);
      }else{
        a.makeRotationZ(motion==='spin'?tick*.018:Math.sin(tick*.045+matrix.elements[12])*.04*strength);
        m.copy(matrix).setPosition(0,0,0).premultiply(a).copyPosition(matrix);
      }
      mesh.setMatrixAt(i,m);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {group,solids,sockets,update,dispose(){group.removeFromParent();material.dispose();for(const m of finishes.values())m.dispose();for(const m of group.children){m.geometry.dispose();m.dispose()}}};
}

import {Mesh,Group,BoxGeometry,CylinderGeometry,MeshStandardMaterial,MeshBasicMaterial,InstancedMesh,Object3D,Color} from 'three/webgpu';
import {random} from '../../simulation.js';

// Solid footprints are shared by traffic, sight lines and both projectile systems.
export function dress(road,seed){
  const rng=random(seed+3181),root=new Group(),solids=[],rotors=[];
  road.group.add(root);
  function solid(x,z,radius,h){
    const item={x,z,radius,top:road.height(x,z)+h};
    road.obstacles.push(item);solids.push(item);
  }
  const box=new BoxGeometry(),stone=new CylinderGeometry(.43,.54,1,8);
  const batches=new Map(),dummy=new Object3D();
  function add(geo,c,x,y,z,w,h,d,yaw=0,lean=0){
    if(!batches.has(geo))batches.set(geo,[]);
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,lean);
    dummy.updateMatrix();batches.get(geo).push([dummy.matrix.clone(),new Color(c)]);
  }
  const strata=[0x9a4934,0xcb6942,0xc86137,0xe69554,0xaf5034,0xf1aa65];
  function mesa(x,z,r,h){
    const y=road.height(x,z);
    solid(x,z,r,h);
    for(let i=0;i<12;i++){
      const t=i/12,rad=r*(1-.27*t+.1*rng()+.16*Math.cos(t*7));
      add(stone,strata[i%6],x+Math.sin(i*.5)*r*.1,y+h*(t+.02),z,rad*2,h*.15,rad*1.87,rng()*.26);
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
      add(stone,strata[i%6],px,road.height(px,pz),pz,2,1+2*rng(),2,rng(),rng()-.5);
    }
  }
  for(let i=0;i<18;i++){
    const a=i*2.4,r=80+rng()*82,x=r*Math.sin(a),z=r*Math.cos(a);
    if(Math.abs(x)>25)mesa(x,z,4+5*rng(),7+18*rng());
  }
  mesa(-43,-35,8,18);mesa(-20,-35,5,14);
  for(let i=0;i<=10;i++){
    const t=i/10;
    add(stone,strata[i%6],-43+23*t,12.4+3.4*Math.sin(t*Math.PI)+rng()*.45,-35,6,4.5+rng(),6,rng(),.5-t);
  }
  const ivory=new MeshStandardMaterial({color:0xfff2cf});
  const signal=new MeshBasicMaterial({color:0xff5522});
  for(const [x,z,h] of [[22,-44,17],[38,-56,24],[56,-39,19],[95,60,24],[-72,58,20]]){
    const y=road.height(x,z);
    solid(x,z,1.3,h);
    add(stone,0xede9d2,x,y+h*.5,z,1.7,h,1.7);
    add(box,0x323b47,x,y+h,z,2,1.6,3);
    const rotor=new Group();
    rotor.position.set(x,y+h,z+1.7);root.add(rotor);rotors.push(rotor);
    for(let i=0;i<3;i++){
      const arm=new Group();arm.rotation.z=i*2*Math.PI/3;rotor.add(arm);
      const blade=new Mesh(box,ivory),tip=new Mesh(box,signal);
      blade.scale.set(.65,h*.38,.25);blade.position.y=h*.19;
      tip.scale.set(.55,h*.06,.28);tip.position.y=h*.41;
      arm.add(blade,tip);
    }
  }
  // Wind-scoured clumps and survey markers keep the driving corridor open.
  const tufts=new BoxGeometry(),cells=[];
  for(let i=0;i<590;i++){
    const x=(rng()-.5)*310,z=(rng()-.5)*310;
    if(Math.abs(x)<6||Math.hypot(x,z)>174)continue;
    const y=road.height(x,z);
    for(let j=-2;j<=2;j++)add(tufts,j%2?0x867442:0xd3ac51,x+j*.13,y+.2,z,.075,.35+rng()*.64,.13,rng(),-.42*j);
  }
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const x=side*(8+2*i),z=23-i*13,y=road.height(x,z);
    add(box,0x22252e,x,y+1,z,.11,2,.11);
    add(box,0xf36626,x+.6,y+1.84,z,1.2,.46,.06,.14,-.12);
    add(box,0xffdf9d,x+.34,y+1.88,z+.07,.14,.46,.08,.14,-.12);
  }
  const material=new MeshStandardMaterial({roughness:.92});
  function batch(geo,items){
    const mesh=new InstancedMesh(geo,material,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    root.add(mesh);
    return mesh;
  }
  for(const [geo,items] of batches){
    if(geo!==tufts){batch(geo,items);continue;}
    const bins=new Map();
    for(const item of items){
      const m=item[0].elements;
      const x=Math.floor(m[12]/64),z=Math.floor(m[14]/64),key=x+','+z;
      if(!bins.has(key))bins.set(key,{x:x*64+32,z:z*64+32,items:[]});
      bins.get(key).items.push(item);
    }
    for(const {x,z,items} of bins.values())cells.push({x,z,mesh:batch(geo,items)});
  }
  return {
    solids,
    height(x,z){
      let h=road.height(x,z);
      for(const o of solids)if((x-o.x)**2+(z-o.z)**2<o.radius**2)h=Math.max(h,o.top);
      return h;
    },
    update(tick,eye){
      for(const c of cells)c.mesh.visible=Math.hypot(c.x-eye.x,c.z-eye.z)<126;
      rotors.forEach((r,i)=>r.rotation.z=i*1.71+tick*(.011+i*.001));}
  };
}

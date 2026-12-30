import {InstancedMesh,Group,Mesh,MeshStandardMaterial,MeshBasicMaterial,BoxGeometry,CylinderGeometry,SphereGeometry,CircleGeometry,Vector3} from 'three/webgpu';

export function armor(){
  const group=new Group(),turret=new Group(),gun=new Group();
  const metal=c=>new MeshStandardMaterial({color:c,roughness:.6,metalness:.35});
  const glass=c=>new MeshBasicMaterial({color:c});
  const steel=metal(0x58636a),dark=metal(0x1d2430),sand=metal(0xc28148),black=metal(0x11141b);
  const red=glass(0xff3215),amber=glass(0xffac31);
  const box=new BoxGeometry(),disc=new CylinderGeometry(.5,.5,1,12);
  function part(parent,material,x,y,z,w,h,d,geo=box){
    const m=new Mesh(geo,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);
    return m;
  }
  const shade=part(group,new MeshBasicMaterial({color:0x1d0c02,transparent:true,opacity:.46}),0,.12,0,5,6.8,1,new CircleGeometry(1,20));
  shade.rotation.x=-Math.PI/2;
  part(group,dark,0,1.9,0,6.5,2,12);
  part(group,steel,0,2.8,0,7.8,1,11.8);
  part(group,sand,0,2.3,-5.98,5.7,1.55,.58).rotation.x=-.28;
  for(const side of [-1,1]){
    const x=side*3.95;
    part(group,black,x,1.35,0,2.05,2.45,12.8);
    part(group,steel,x,2.72,0,2.2,.46,13.1);
    for(let n=0;n<6;n++){
      const z=n*2-5;
      part(group,dark,side*4.94,1.2,z,1.92,.35,1.92,disc).rotation.z=Math.PI/2;
      part(group,sand,side*5.12,1.2,z,1,.15,1,disc).rotation.z=Math.PI/2;
      part(group,dark,x,.4+n*.4,-6.44,2.12,.16,.18);
    }
    part(group,red,x,2.8,-6.6,1.38,.2,.14);
    part(group,black,x,3.7,4.7,.7,3,.7,disc);
    part(group,steel,x,4.7,4.7,.87,.4,.87,disc);
    part(turret,dark,side*2.62,1,0,1.18,1.8,4.3);
    part(turret,red,side*2.62,1.35,-2.2,1.1,.3,.22).rotation.z=-side*.19;
    for(let j=0;j<3;j++)part(group,black,side*(.65+.8*j),2.45,-6.34,.4,1.05,.12).rotation.z=side*.4;
  }
  turret.position.y=3.35;group.add(turret);
  part(turret,steel,0,1,0,6,2.5,6,new CylinderGeometry(.4,.57,1,8));
  part(turret,dark,0,2.45,1,3,.6,3,disc);
  part(turret,amber,0,2.82,1,1.6,.18,1.6,disc);
  turret.add(gun);
  for(const [z,w,l,mat] of [[-4,1.5,4,dark],[-7,.92,4,steel],[-8.8,1.46,1.6,black],[-9.47,1.49,.15,sand],[-9.64,.9,.12,red]]){
    part(gun,mat,0,1.15,z,w,l,w,disc).rotation.x=Math.PI/2;
  }
  // Batch rigid pieces in their parent's space. Keep articulated joints independent.
  for(const parent of [group,turret,gun]){
    const batches=new Map();
    for(const child of parent.children){
      if(!child.isMesh||child.material.transparent)continue;
      const key=child.geometry.id+'-'+child.material.id;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(child);
    }
    for(const list of batches.values()){
      if(list.length<2)continue;
      const mesh=new InstancedMesh(list[0].geometry,list[0].material,list.length);
      list.forEach((item,i)=>{
        item.updateMatrix();mesh.setMatrixAt(i,item.matrix);
        parent.remove(item);
      });
      parent.add(mesh);
    }
  }
  return {group,turret,gun,red};
}

export function bursts(scene){
  const geo=new SphereGeometry(1,6,5);
  const pool=Array.from({length:56},()=>{
    const m=new Mesh(geo,new MeshBasicMaterial({transparent:true,depthWrite:false}));
    m.visible=false;scene.add(m);
    return {m,v:new Vector3(),age:0};
  });
  let cursor=0;
  return {
    reset(){for(const p of pool)p.m.visible=false;},
    emit(at,size){
      for(let i=0;i<(size>2?44:12);i++){
        const p=pool[cursor++%pool.length],a=i*2.4;
        p.age=0;p.size=size;p.smoke=i%3===2;
        p.v.set(Math.cos(a)*size,1.3+i%5,Math.sin(a)*size);
        p.m.position.copy(at);p.m.visible=true;
        p.m.material.color.setHex(p.smoke?0x302b2d:i%2?0xff6520:0xffd253);
      }
    },
    step(dt){
      for(const p of pool)if(p.m.visible){
        p.age+=dt;
        const t=p.age/(p.smoke?1.8:.72);
        p.m.position.addScaledVector(p.v,dt);
        p.m.scale.setScalar(p.size*(.16+t*.48));
        p.m.material.opacity=Math.max(0,1-t);
        p.m.visible=t<1;
      }
    }
  };
}

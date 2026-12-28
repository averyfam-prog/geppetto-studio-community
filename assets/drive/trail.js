import {InstancedMesh,Object3D,MeshBasicMaterial,BoxGeometry,IcosahedronGeometry} from 'three/webgpu';

// World-space rings. All cars can share one scene, each with its own bounded history.
export function trail(surface,{dust=0xdca876}={}){
  const scratch=new Object3D();
  const marks=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial({color:0x191827,transparent:true,opacity:.4,depthWrite:false}),160);
  const grit=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshBasicMaterial({color:dust,transparent:true,opacity:.44,depthWrite:false}),60);
  const particles=Array.from({length:60},()=>({life:0}));
  let prev=null,slot=0,index=0;
  for(const m of [marks,grit]){m.frustumCulled=false;m.count=0;}
  function reset(){
    prev=null;slot=index=0;
    for(const p of particles)p.life=0;
    marks.count=grit.count=0;
  }
  function update(v){
    const a=Math.sin(v.yaw),b=Math.cos(v.yaw);
    const dirt=!surface.track||v.offRoad;
    const sliding=Math.abs(v.side)>3.5||v.brake;
    const speed=Math.abs(v.speed);
    const next=[];
    for(const side of [-1,1]){
      const x=v.x-1.36*a+side*.92*b,z=v.z+1.36*b+side*.92*a;
      const old=prev?.[next.length];
      next.push({x,z});
      if(speed<3)continue;
      if(dirt){
        const p=particles[index++%particles.length];
        Object.assign(p,{x,z,y:surface.height(x,z)+.2,life:1,
          dx:.021*Math.sin(index*31)+side*b*.012,dz:.019*Math.cos(index*44)+side*a*.012});
      }else if(sliding&&old){
        const d=Math.hypot(x-old.x,z-old.z);
        if(d<.01||d>2)continue;
        const X=(x+old.x)/2,Z=(z+old.z)/2;
        scratch.position.set(X,surface.height(X,Z)+.092,Z);
        scratch.scale.set(.23,.01,d+.02);
        scratch.rotation.set(-Math.atan2(surface.height(x,z)-surface.height(old.x,old.z),d),
          Math.atan2(x-old.x,z-old.z),0,'YXZ');
        scratch.updateMatrix();
        marks.setMatrixAt(slot++%160,scratch.matrix);
        marks.count=Math.min(slot,160);marks.instanceMatrix.needsUpdate=true;
      }
    }
    prev=next;
    grit.count=0;
    for(const p of particles)if(p.life>0){
      p.x+=p.dx;p.z+=p.dz;p.y+=.019;p.life-=1/30;
      scratch.position.set(p.x,p.y,p.z);
      scratch.rotation.set(p.life,4*p.life,0);
      scratch.scale.setScalar(Math.max(0,.24*Math.sin(Math.PI*p.life)));
      scratch.updateMatrix();
      grit.setMatrixAt(grit.count++,scratch.matrix);
    }
    grit.instanceMatrix.needsUpdate=true;
  }
  function dispose(){
    for(const m of [marks,grit]){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose();}
  }
  return {marks,grit,update,reset,dispose};
}

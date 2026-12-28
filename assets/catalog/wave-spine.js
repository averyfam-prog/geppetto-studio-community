export default function waveSpine(T, random, p) {
  const group=new T.Group(), phase=random()*Math.PI*2;
  const chain=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial(),p.joints);
  const pose=new T.Object3D(), tip=new T.Vector3(), len=5/p.joints;
  const a=new T.Color(p.root), b=new T.Color(p.end);
  for(let i=0;i<p.joints;i++) chain.setColorAt(i,new T.Color().lerpColors(a,b,i/(p.joints-1)));
  group.add(chain);
  chain.frustumCulled=false;
  group.userData.tip=tip;
  group.userData.update=tick=>{
    tip.set(-2.5,0,0);
    for(let i=0;i<p.joints;i++){
      const f=i/p.joints, r=0.21*(1-p.taper*f);
      const angle=p.amplitude*Math.sin(phase+2*Math.PI*(p.cycles*f-p.speed*tick/60));
      const dx=len*Math.cos(angle),dy=len*Math.sin(angle);
      pose.position.set(tip.x+dx/2,tip.y+dy/2,0);
      pose.rotation.z=angle;
      pose.scale.set(len*0.64+r*0.4,r,r);
      pose.updateMatrix();
      chain.setMatrixAt(i,pose.matrix);
      tip.x+=dx;
      tip.y+=dy;
    }
    chain.instanceMatrix.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

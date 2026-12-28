export default function vortexField(T, random, p) {
  const group=new T.Group(), pose=new T.Object3D();
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),p.count);
  const starts=Array.from({length:p.count},()=>[random(),random()*2*Math.PI,Math.sqrt(random()),random()]);
  const base=new T.Color(p.base), tip=new T.Color(p.tip), color=new T.Color();
  dust.frustumCulled=false;
  group.add(dust);
  group.userData.velocityAt=(x,y,z,out=new T.Vector3())=>{
    const rate=p.flare*p.rise/Math.max(0.001,4*(1-p.flare)+p.flare*(y+2));
    return out.set(x*rate-z*p.swirl,p.rise,z*rate+x*p.swirl);
  };
  group.userData.update=tick=>{
    for(let i=0;i<p.count;i++){
      const [offset,angle,rad,size]=starts[i], t=tick/60;
      const h=(offset+t*p.rise/4)%1, a=angle+t*p.swirl;
      const r=p.radius*rad*(1-p.flare+h*p.flare);
      pose.position.set(r*Math.cos(a),4*h-2,r*Math.sin(a));
      const s=(0.014+size*0.027)*Math.min(1,h*15,(1-h)*15);
      pose.scale.set(s,s,3*s);
      pose.rotation.y=-a;
      pose.updateMatrix();
      dust.setMatrixAt(i,pose.matrix);
      dust.setColorAt(i,color.lerpColors(base,tip,h));
    }
    dust.instanceMatrix.needsUpdate=dust.instanceColor.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

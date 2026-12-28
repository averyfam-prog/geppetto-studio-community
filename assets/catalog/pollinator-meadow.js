export default function pollinatorMeadow(T, random, p) {
  const group=new T.Group(), pose=new T.Object3D(), flowers=[];
  function batch(geometry,color,count){
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({color}),count);
    group.add(mesh);
    return mesh;
  }
  const stems=batch(new T.CylinderGeometry(0.012,0.019,1,5),p.leaf,p.flowers);
  const petals=batch(new T.SphereGeometry(1,8,5),p.petal,p.flowers*5);
  const cores=batch(new T.SphereGeometry(0.065,8,6),p.center,p.flowers);
  const bees=batch(new T.OctahedronGeometry(1),'#ffcb38',p.insects);
  const wings=batch(new T.OctahedronGeometry(1),'#e1faff',p.insects*2);
  bees.frustumCulled=wings.frustumCulled=false;
  function place(mesh,i,x,y,z,a,b,c,angle=0){
    pose.position.set(x,y,z);
    pose.rotation.set(0,angle,0);
    pose.scale.set(a,b,c);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  for(let i=0;i<p.flowers;i++){
    const r=2.45*Math.sqrt((i+0.5)/p.flowers), theta=i*2.4+random()*0.15;
    const x=r*Math.cos(theta),z=0.73*r*Math.sin(theta),y=p.height*(0.38+0.62*random());
    flowers.push(new T.Vector3(x,y,z));
    place(stems,i,x,y/2,z,1,y,1);
    place(cores,i,x,y+0.026,z,1,1,1);
    for(let j=0;j<5;j++){
      const a=j*2*Math.PI/5+theta;
      place(petals,5*i+j,x+0.098*Math.cos(a),y,z+0.098*Math.sin(a),0.097,0.037,0.054,-a);
    }
  }
  const v=new T.Vector3();
  group.userData.update=tick=>{
    for(let i=0;i<p.insects;i++){
      const q=tick/(60*p.period)+i*1.618, f=T.MathUtils.smoothstep(q%1,0.25,1);
      const j=(Math.floor(q)+i*7)%flowers.length;
      v.lerpVectors(flowers[j],flowers[(j+1)%flowers.length],f);
      v.y+=0.17+1.7*f*(1-f);
      place(bees,i,v.x,v.y,v.z,0.085,0.054,0.05);
      for(let k=0;k<2;k++) place(wings,i*2+k,v.x,v.y+0.05+0.03*Math.cos(tick+i),v.z+(k-0.5)*0.09,0.045,0.023,0.056);
    }
    bees.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

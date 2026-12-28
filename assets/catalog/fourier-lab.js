export default function fourierLab(T, random, p) {
  const group=new T.Group(), phase=random()*Math.PI*2;
  const rings=[], rods=[], radii=[];
  function line(points,color){
    const shape=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color}));
    shape.frustumCulled=false;
    group.add(shape);
    return shape.geometry.attributes.position;
  }
  for(let i=0;i<p.terms;i++){
    const r=0.82/(2*i+1)**p.falloff;
    radii.push(r);
    const ring=new T.Mesh(new T.RingGeometry(Math.max(0,r-0.007),r,64),
      new T.MeshBasicMaterial({color:'#526982',side:T.DoubleSide}));
    rings.push(ring);
    group.add(ring);
    rods.push(new T.Vector3());
  }
  const chain=line([...rods,new T.Vector3(),new T.Vector3()],p.vector);
  const plot=line(Array.from({length:321},()=>new T.Vector3()),p.wave);
  const valueAt=angle=>radii.reduce((sum,r,i)=>sum+r*Math.sin((2*i+1)*angle),0);
  group.userData.valueAt=valueAt;
  group.userData.update=tick=>{
    const theta=phase+2*Math.PI*tick/(60*p.period);
    let x=-2,y=0;
    for(let i=0;i<rings.length;i++){
      rings[i].position.set(x,y,0);
      chain.setXYZ(i,x,y,0.01);
      x+=radii[i]*Math.cos((2*i+1)*theta);
      y+=radii[i]*Math.sin((2*i+1)*theta);
    }
    chain.setXYZ(p.terms,x,y,0.01);
    chain.setXYZ(p.terms+1,0,y,0.01);
    for(let i=0;i<plot.count;i++) plot.setXYZ(i,i/80,valueAt(theta-i*Math.PI/160),0);
    chain.needsUpdate=plot.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

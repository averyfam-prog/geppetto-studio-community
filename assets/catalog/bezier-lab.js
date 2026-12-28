export default function bezierLab(T, random, p) {
  const group=new T.Group(), V=T.Vector3;
  const a=new V(-2.6,random()-1,0), b=new V(p.bias,p.lift,0), c=new V(2.6,random()-1,0);
  const at=(u,out=new V())=>out.copy(a).multiplyScalar((1-u)**2)
    .addScaledVector(b,2*(1-u)*u).addScaledVector(c,u*u);
  group.userData.pointAt=at;
  function line(points,color){
    const geo=new T.BufferGeometry().setFromPoints(points);
    const obj=new T.Line(geo,new T.LineBasicMaterial({color}));
    group.add(obj);
    return obj;
  }
  line([a,b,c],'#678596');
  line(Array.from({length:p.samples+1},(_,i)=>at(i/p.samples)),p.curve);
  const chord=line([a,b],p.guide);
  chord.frustumCulled=false;
  function dot(point,color,r){
    const m=new T.Mesh(new T.SphereGeometry(r,16,10),new T.MeshBasicMaterial({color}));
    m.position.copy(point);
    group.add(m);
    return m.position;
  }
  for(const v of [a,b,c]) dot(v,p.curve,0.06);
  const left=dot(a,p.guide,0.085),right=dot(b,p.guide,0.085), marker=dot(a,'#ffffff',0.11);
  group.userData.update=tick=>{
    const t=(tick/(60*p.duration))%1;
    left.lerpVectors(a,b,t);
    right.lerpVectors(b,c,t);
    marker.lerpVectors(left,right,t);
    const pos=chord.geometry.attributes.position;
    pos.setXYZ(0,...left.toArray());
    pos.setXYZ(1,...right.toArray());
    pos.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

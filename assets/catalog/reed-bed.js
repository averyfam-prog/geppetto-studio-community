export default function reeds(T, random, p) {
  const g=new T.BufferGeometry(), pos=[], colors=[], idx=[];
  const base=new T.Color(p.base), tip=new T.Color(p.tip);
  for(let i=0;i<=7;i++) {
    const t=i/7, width=0.043*(1-t**2), x=p.bend*t*t, z=0.09*Math.sin(t*4);
    pos.push(x-width,t,z,x+width,t,z+width*0.4);
    const c=base.clone().lerp(tip,t*t);
    colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
    const a=i*2;
    if(i<7) idx.push(a,a+1,a+2);
    if(i<6) idx.push(a+2,a+1,a+3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const blades=new T.InstancedMesh(g,mat,p.count), transform=new T.Object3D();
  for(let i=0;i<p.count;i++) {
    const a=random()*Math.PI*2, r=Math.sqrt(random());
    transform.position.set(Math.cos(a)*p.spread*r,0,Math.sin(a)*p.spread*r*0.65);
    transform.rotation.y=a+random()*1.1;
    transform.scale.set(0.7+random()*0.9,p.height*(1-r*0.44)*(0.7+random()*0.5),1);
    transform.updateMatrix();
    blades.setMatrixAt(i,transform.matrix);
  }
  blades.instanceMatrix.needsUpdate=true;
  const group=new T.Group();
  group.add(blades);
  return group;
}

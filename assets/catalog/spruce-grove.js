export default function spruce(T, random, p) {
  const group=new T.Group();
  const pos=[],colors=[], g=new T.BufferGeometry();
  const bottom=new T.Color(p.needles), top=new T.Color(p.tips);
  function layer(y,r,h,c){
    for(let j=0;j<7;j++){
      const a=j*2*Math.PI/7,b=(j+1)*2*Math.PI/7;
      pos.push(r*Math.cos(a),y,r*Math.sin(a),0,y+h,0,r*Math.cos(b),y,r*Math.sin(b));
      for(let k=0;k<3;k++) colors.push(c.r,c.g,c.b);
    }
  }
  layer(0,0.052,0.65,new T.Color('#674735'));
  for(let i=0;i<4;i++) layer(0.18+i*0.17,0.23-i*0.038,0.43-i*0.04,bottom.clone().lerp(top,i*0.22));
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const strips=Array.from({length:p.patches},()=>[]);
  const tree=new T.Object3D();
  for(let i=0;i<p.density*8;i++) {
    const u=random(), x=(u-0.5)*p.width,z=(random()-0.5)*3.6;
    const h=p.height*(0.48+0.54*random())*(1-0.17*z);
    tree.position.set(x,0,z);
    tree.rotation.set(0,random()*6.283,(random()-0.5)*0.13);
    tree.scale.set(h*(0.65+random()*0.4),h,h);
    tree.updateMatrix();
    strips[Math.floor(u*p.patches)].push(tree.matrix.clone());
  }
  for(const matrices of strips) {
    if(!matrices.length) continue;
    const batch=new T.InstancedMesh(g,m,matrices.length);
    matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
    batch.instanceMatrix.needsUpdate=true;
    batch.computeBoundingSphere();
    group.add(batch);
  }
  return group;
}

export default function basalt(T, random, p) {
  const group = new T.Group(), xyz = [], rgb = [];
  const stone = new T.Color(p.stone), cap = new T.Color(p.cap);
  function face(a,b,c,tint) {
    xyz.push(...a,...b,...c);
    for (let j=0;j<3;j++) rgb.push(tint.r,tint.g,tint.b);
  }
  for (let i=0;i<p.columns;i++) {
    const a=i*2.39996323, d=Math.sqrt(i)*0.46;
    const x=d*Math.cos(a), z=d*Math.sin(a);
    const h=p.height*(1-p.fracture*random())/(1+0.24*d);
    const radius=0.41+random()*0.13, dx=(random()-0.5)*p.fracture*h*0.4;
    const tint=stone.clone().multiplyScalar(0.75+random()*0.55);
    const rings=[[],[],[]];
    for(let j=0;j<6;j++){
      const cos=Math.cos(j*Math.PI/3), sin=Math.sin(j*Math.PI/3);
      const y=h+dx*cos;
      for(let k=0;k<3;k++){
        const r=radius*[1,0.95,0.84][k];
        rings[k].push([x+r*cos,[0,y*0.95,y][k],z+r*sin]);
      }
    }
    for(let j=0;j<6;j++){
      const n=(j+1)%6;
      for(let k=0;k<2;k++){
        const lo=rings[k], hi=rings[k+1];
        const color=k ? tint.clone().lerp(cap,0.46) : tint;
        face(lo[j],hi[j],hi[n],color);
        face(lo[j],hi[n],lo[n],color);
      }
      face([x,h,z],rings[2][n],rings[2][j],cap);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  group.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:0.93})));
  return group;
}

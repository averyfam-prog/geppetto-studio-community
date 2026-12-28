export default function current(T, random, p) {
  const group=new T.Group(), g=new T.BufferGeometry(), segments=16;
  const attr=new T.Float32BufferAttribute(new Float32Array(6*(segments+1)*p.bands),3);
  const data=[],idx=[],colors=[], tint=new T.Color(p.tint);
  for(let j=0;j<p.bands;j++){
    data.push([random()*9,random()*3-1.5,random()*1.8-0.9,0.7+random()*0.6]);
    for(let i=0;i<=segments;i++){
      const k=(j*(segments+1)+i)*2;
      if(i<segments) idx.push(k,k+2,k+1,k+1,k+2,k+3);
      const c=tint.clone().multiplyScalar(0.05+0.95*i/segments);
      colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
    }
  }
  g.setAttribute('position',attr);
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(idx);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
    transparent:true,opacity:0.87,blending:T.AdditiveBlending,depthWrite:false}));
  mesh.frustumCulled=false;
  group.add(mesh);
  group.userData.update=tick=>{
    const time=tick/60*p.speed;
    let k=0;
    for (const [offset,base,z,v] of data) {
      const head=(offset+time*v)%(7+p.length)-3.5;
      for(let i=0;i<=segments;i++){
        const t=i/segments,x=head-p.length*(1-t);
        const w=(0.008+0.027*Math.sin(t*Math.PI))*Math.max(0,Math.min(1,(3.5-Math.abs(x))*2));
        const y=base+p.amplitude*(Math.sin(x*1.4+z-time*0.4)+0.33*Math.cos(x*2.7+base+time*0.6));
        attr.setXYZ(k++,x,y-w,z);
        attr.setXYZ(k++,x,y+w,z);
      }
    }
    attr.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

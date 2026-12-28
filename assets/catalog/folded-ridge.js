export default function ridge(T, random, p) {
  const group=new T.Group(), g=new T.BufferGeometry();
  const pos=[], colors=[], indices=[], n=p.resolution, rows=n/2;
  const rock=new T.Color(p.rock), snow=new T.Color(p.snow);
  const table=Array.from({length:33*33},()=>random()*2-1);
  const ease=x=>x*x*(3-2*x);
  const mix=(a,b,f)=>a+(b-a)*ease(f);
  function noise(x,y) {
    const i=Math.floor(x)+33*Math.floor(y);
    return mix(mix(table[i],table[i+1],x%1),mix(table[i+33],table[i+34],x%1),y%1);
  }
  for (let j=0;j<=rows;j++) for (let i=0;i<=n;i++) {
    const u=i/n,v=j/rows;
    const crest=0.46+0.16*noise(u*4,1);
    const ridge=Math.max(0,1-Math.abs(v-crest)/(v<crest?crest:1-crest));
    const detail=0.45*noise(6*u,4*v)+0.21*noise(14*u,10*v)+0.1*noise(28*u,20*v);
    const h=Math.sin(u*Math.PI)**0.45*ridge*(1+p.roughness*detail);
    pos.push((u-0.5)*p.width,h*p.height,(v-0.5)*3.5);
    const tint=rock.clone().multiplyScalar(0.55+v*0.55).lerp(snow,ease(Math.min(1,Math.max(0,(h-0.68)*3.5))));
    colors.push(tint.r,tint.g,tint.b);
    if (i<n && j<rows) {
      const a=j*(n+1)+i,b=a+n+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  group.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1})));
  return group;
}

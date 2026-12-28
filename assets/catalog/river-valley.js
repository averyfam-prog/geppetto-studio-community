export default function riverValley(T, random, p) {
  const group=new T.Group(), n=p.resolution, phase=random()*6.283;
  const geo=new T.PlaneGeometry(6,4,n,n).rotateX(-Math.PI/2);
  const pos=geo.attributes.position, colors=[];
  const low=new T.Color(p.low),bank=new T.Color(p.bank),high=new T.Color(p.high);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const d=Math.abs(x-p.bend*Math.sin(z*1.6+phase));
    const slope=T.MathUtils.smoothstep(d,p.channel,p.channel+1.9);
    const ridges=0.65+0.19*Math.sin(x*4+phase)*Math.cos(z*3)+0.1*Math.sin(x*8-z*5)+0.06*Math.sin(z*16+x*11);
    const shore=T.MathUtils.smoothstep(d,0.6*p.channel,p.channel);
    pos.setY(i,shore*0.08+p.relief*slope*ridges);
    const c=low.clone().lerp(bank,shore).lerp(high,Math.min(1,slope*5));
    colors.push(...c.multiplyScalar(0.76+0.35*ridges).toArray());
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  group.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  group.userData.heightAt=(x,z)=>{
    const u=T.MathUtils.clamp((x+3)*n/6,0,n), v=T.MathUtils.clamp((z+2)*n/4,0,n);
    const i=Math.min(n-1,Math.floor(u)), j=Math.min(n-1,Math.floor(v));
    const a=j*(n+1)+i, s=u-i, t=v-j;
    const b=pos.getY(a+1), c=pos.getY(a+n+1);
    return s+t<=1 ? pos.getY(a)*(1-s-t)+s*b+t*c :
      pos.getY(a+n+2)*(s+t-1)+(1-t)*b+(1-s)*c;
  };
  return group;
}

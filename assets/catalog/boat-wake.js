export default function boatWake(T, random, p) {
  const group=new T.Group(), clock=T.uniform(0), phase=T.uniform(6.283*random());
  const energy=T.uniform(1);
  const mat=new T.MeshBasicNodeMaterial();
  mat.color.set(p.color);
  mat.opacityNode=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn wakeFoam(uv: vec2f,t: f32,seed: f32,churn: f32,energy: f32) -> f32 {
      let s=uv.y;
      let y=s*60.0-t*9.0;
      let noise=sin(y+8.0*uv.x+seed)+cos(y*3.2-31.0*uv.x)+sin(77.0*uv.x+y*2.3);
      let x=abs(2.0*uv.x-1.0+0.14*noise);
      let edge=(1.0-smoothstep(0.12,0.9,x))*smoothstep(0.0,0.08,min(uv.x,1.0-uv.x));
      return edge*energy*(1.0-smoothstep(0.2,1.0,s))*(0.41+0.55*churn*smoothstep(-0.65,0.87,noise));
    }`,`
    float wakeFoam(vec2 uv,float t,float seed,float churn,float energy) {
      float s=uv.y;
      float y=s*60.0-t*9.0;
      float noise=sin(y+8.0*uv.x+seed)+cos(y*3.2-31.0*uv.x)+sin(77.0*uv.x+y*2.3);
      float x=abs(2.0*uv.x-1.0+0.14*noise);
      float edge=(1.0-smoothstep(0.12,0.9,x))*smoothstep(0.0,0.08,min(uv.x,1.0-uv.x));
      return edge*energy*(1.0-smoothstep(0.2,1.0,s))*(0.41+0.55*churn*smoothstep(-0.65,0.87,noise));
    }`)(T.uv(),clock,phase,T.uniform(p.churn),energy);
  mat.transparent=true;
  mat.depthWrite=false;
  mat.side=T.DoubleSide;
  mat.forceSinglePass=true;
  const n=54, vertices=[], coords=[], indices=[];
  for(let side=0;side<2;side++){
    for(let i=0;i<=n;i++){
      const k=vertices.length/3;
      coords.push(0,i/n,1,i/n);
      vertices.push(0,0,0,0,0,0);
      if(i<n) indices.push(k,k+1,k+2,k+1,k+3,k+2);
    }
  }
  const geo=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(vertices,3);
  geo.setAttribute('position',pos);
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  mesh.userData.skipReflection=true;
  group.add(mesh);

  const trail=[];
  const spacing=p.length/n;
  const data=group.userData;
  data.reset=()=>{trail.length=0;energy.value=0;mesh.visible=false;};
  data.update=tick=>{clock.value=tick*p.speed/60;};
  function draw(tick,water){
    const count=trail.length;
    mesh.visible=count>1 && energy.value>0.002;
    if(count<2) return;
    const height=water?.userData.surfaceAt??water?.userData.heightAt;
    for(let i=0;i<=n;i++){
      // Use a longer baseline further down the widening wake. This damps
      // large lateral jumps from small steering corrections at low speeds.
      const j=Math.min(i,count-1),span=2+Math.floor(j*0.15);
      const a=trail[j],b=trail[Math.max(0,j-span)],c=trail[Math.min(count-1,j+span)];
      const dx=c.x-b.x,dz=c.z-b.z,len=Math.max(1e-8,Math.hypot(dx,dz));
      const f=j/n;
      for(let side=0;side<2;side++){
        for(let k=0;k<2;k++){
          const r=(side?1:-1)*(p.spread*f+(k-0.5)*p.width*(0.65+1.2*f));
          const x=a.x+dz*r/len,z=a.z-dx*r/len;
          pos.setXYZ(2*(side*(n+1)+i)+k,x,(height?height(x,z,tick):0)+0.018,z);
        }
      }
    }
    pos.needsUpdate=true;
  }
  data.follow=(x,z,tick,water)=>{
    if(![x,z,tick].every(Number.isFinite)) throw Error('wake.follow expects x, z and tick');
    data.update(tick);
    const prev=trail[0],distance=prev?Math.hypot(x-prev.x,z-prev.z):0;
    if(distance>p.length) data.reset();
    if(!trail.length) trail.push({x,z});
    else if(distance>=spacing){
      const steps=Math.floor(distance/spacing);
      for(let j=1;j<=steps;j++){
        const f=j/steps;
        trail.unshift({x:prev.x+(x-prev.x)*f,z:prev.z+(z-prev.z)*f});
      }
      trail.length=Math.min(trail.length,n+1);
      energy.value=Math.min(1,energy.value+0.24);
    }else energy.value*=0.965;
    draw(tick,water);
  };
  for(let i=0;i<=n;i++) trail.push({x:Math.sin(phase.value+i/n*2)*0.26,z:p.length*(i/n-0.5)});
  draw(0);
  trail.length=0;
  data.update(0);
  return group;
}

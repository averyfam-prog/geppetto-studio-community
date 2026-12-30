export default function waterfall(T, random, p) {
  const group=new T.Group(), clock=T.uniform(0), phase=T.uniform(random()*6.283);
  const water=new T.MeshBasicNodeMaterial();
  water.transparent=true;
  water.depthWrite=false;
  water.side=T.DoubleSide;
  water.forceSinglePass=true;
  const fall=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn fallingWater(uv: vec2f, time: f32, offset: f32, base: vec3f, splash: vec3f, surge: f32) -> vec4f {
      let f=sqrt(max(0.0,1.0-uv.y));
      let x=uv.x+0.009*f*sin(22.0*f+offset+time+uv.x*7.0);
      let y=f*8.0-time*6.0;
      let streak=sin(56.0*x+offset+sin(y*0.7))*0.34+cos(137.0*x+y*0.83)*0.24+
                 sin(312.0*x+0.74*y+sin(51.0*x))*0.16+0.17*sin(y+cos(26.0*x));
      let aeration=smoothstep(0.48,1.0,f);
      let lace=smoothstep(0.0,0.7,streak+0.43*aeration+0.13*cos(y*2.0+x*8.0));
      let foam=clamp(0.11+0.27*aeration+0.63*lace,0.0,1.0);
      let edge=smoothstep(0.0,0.048,min(x,1.0-x));
      let mass=0.76+0.18*sin(17.0*x+offset)+surge*streak*0.47;
      return vec4f(mix(base,splash,foam),clamp(mass+0.17*lace,0.15,1.0)*edge);
    }`,`
    vec4 fallingWater(vec2 uv, float time, float offset, vec3 base, vec3 splash, float surge) {
      float f=sqrt(max(0.0,1.0-uv.y));
      float x=uv.x+0.009*f*sin(22.0*f+offset+time+uv.x*7.0);
      float y=f*8.0-time*6.0;
      float streak=sin(56.0*x+offset+sin(y*0.7))*0.34+cos(137.0*x+y*0.83)*0.24+
                 sin(312.0*x+0.74*y+sin(51.0*x))*0.16+0.17*sin(y+cos(26.0*x));
      float aeration=smoothstep(0.48,1.0,f);
      float lace=smoothstep(0.0,0.7,streak+0.43*aeration+0.13*cos(y*2.0+x*8.0));
      float foam=clamp(0.11+0.27*aeration+0.63*lace,0.0,1.0);
      float edge=smoothstep(0.0,0.048,min(x,1.0-x));
      float mass=0.76+0.18*sin(17.0*x+offset)+surge*streak*0.47;
      return vec4(mix(base,splash,foam),clamp(mass+0.17*lace,0.15,1.0)*edge);
    }`)(T.uv(),clock,phase,T.uniform(new T.Color(p.tint)),T.uniform(new T.Color(p.froth)),T.uniform(p.surge));
  water.colorNode=fall.rgb;
  water.opacityNode=fall.a;
  const sheet=new T.PlaneGeometry(p.width,p.height,48,64);
  const pos=sheet.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=sheet.attributes.uv.getX(i),f=1-sheet.attributes.uv.getY(i);
    const ripple=Math.sin(28*u+phase.value)+0.5*Math.cos(67*u);
    pos.setXYZ(i,(u-0.5)*p.width*(1+0.12*f),p.height*(1-f),p.reach*f+0.038*ripple*f);
  }
  group.add(new T.Mesh(sheet,water));
  const bubbles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:p.froth,transparent:true,opacity:0.62,depthWrite:false}),p.spray);
  const drops=Array.from({length:p.spray},()=>[random(),random(),random(),random(),random()]);
  const pose=new T.Object3D();
  bubbles.frustumCulled=false;
  if(p.spray) group.add(bubbles);
  group.userData.update=tick=>{
    const t=tick/60*p.speed;
    clock.value=t;
    for(let i=0;i<drops.length;i++){
      const [start,x,v,angle,size]=drops[i], f=(start+t*(1.2+v*0.4))%1;
      const radius=(0.03+size*0.14)*(1-f*f);
      pose.position.set((x-0.5)*p.width*1.1+Math.cos(angle*6.28)*f*0.5,
        0.02+(0.24+v*v*1.6)*4*f*(1-f)*p.surge*(1-size),
        p.reach+f*(0.3+0.64*Math.sin(angle*6.28)));
      pose.scale.set(radius*1.35,radius,radius);
      pose.updateMatrix();
      bubbles.setMatrixAt(i,pose.matrix);
    }
    bubbles.instanceMatrix.needsUpdate=true;
  };
  group.userData.update(0);
  return group;
}

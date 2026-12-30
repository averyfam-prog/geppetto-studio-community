export default function waterSplash(T, random, p){
  const group=new T.Group(),data=group.userData;
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshBasicMaterial({color:p.tint,transparent:true,opacity:0.84,depthWrite:false}),p.drops);
  const foam=new T.MeshBasicNodeMaterial();
  foam.transparent=true;
  foam.depthWrite=false;
  foam.side=T.DoubleSide;
  foam.forceSinglePass=true;
  const ageNode=T.uniform(0), phase=T.uniform(random()*6.283);
  const crown=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn studioSplash(st: vec2f, age: f32, phase: f32, tint: vec3f) -> vec4f {
      let q=st*2.0-1.0;
      let a=atan2(q.y,q.x);
      let m=sin(13.0*a+phase+age*4.0)+0.35*cos(a*43.0+phase);
      let r=length(q)+m*0.048;
      let cells=sin(a*51.0+r*6.0+phase)*cos(r*45.0+m);
      let foam=1.0-smoothstep(0.01,0.11,abs(r-0.79)+cells*0.065);
      return vec4f(tint,foam*(1.0-age)*(1.0-age));
    }`,`
    vec4 studioSplash(vec2 st, float age, float phase, vec3 tint) {
      vec2 q=st*2.0-1.0;
      float a=atan(q.y,q.x);
      float m=sin(13.0*a+phase+age*4.0)+0.35*cos(a*43.0+phase);
      float r=length(q)+m*0.048;
      float cells=sin(a*51.0+r*6.0+phase)*cos(r*45.0+m);
      float foam=1.0-smoothstep(0.01,0.11,abs(r-0.79)+cells*0.065);
      return vec4(tint,foam*(1.0-age)*(1.0-age));
    }`)(T.uv(),ageNode,phase,T.uniform(new T.Color(p.foam)));
  foam.colorNode=crown.rgb;
  foam.opacityNode=crown.a;
  const ring=new T.Mesh(new T.RingGeometry(0.46,1,80),foam);
  ring.rotation.x=-Math.PI/2;
  ring.renderOrder=3;
  spray.renderOrder=4;
  spray.frustumCulled=false;
  group.add(spray,ring);
  const pose=new T.Object3D();
  const drops=Array.from({length:p.drops},(_,i)=>{
    const theta=6.283185*(i+random())/p.drops;
    const lift=0.4+random()*0.6, reach=0.22+random()*0.86;
    return {dx:Math.cos(theta)*reach,dz:Math.sin(theta)*reach,lift,
      delay:0.1*random(),size:0.42+random()};
  });
  let start=null;
  data.update=tick=>{
    const age=start===null?(tick/60/p.duration+0.33)%1.25:(tick-start)/60/p.duration;
    spray.visible=ring.visible=age>=0&&age<=1;
    if(!spray.visible) return;
    for(let i=0;i<drops.length;i++){
      const {dx,dz,lift,delay,size}=drops[i];
      const f=T.MathUtils.clamp((age-delay)/(lift*0.9),0,1);
      const r=p.size*size*Math.pow(4*f*(1-f),0.35);
      pose.position.set(p.radius*dx*f,p.height*lift*lift*4*f*(1-f),p.radius*dz*f);
      pose.scale.set(r,r*(1+Math.abs(f-0.5)*2.7),r);
      pose.updateMatrix();
      spray.setMatrixAt(i,pose.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
    ring.position.y=0.018;
    ring.scale.setScalar(p.radius*(0.09+1.17*Math.sqrt(age)));
    ageNode.value=age;
  };
  data.reset=()=>{
    start=Infinity;
    spray.visible=ring.visible=false;
  };
  data.burst=(x,z,tick,water)=>{
    if(![x,z,tick].every(Number.isFinite)) throw Error('burst expects finite x, z and tick');
    group.position.set(x,water?water.userData.heightAt(x,z,tick):0,z);
    if(water) water.userData.impact(x,z,tick);
    start=tick;
    data.update(tick);
  };
  data.update(0);
  return group;
}

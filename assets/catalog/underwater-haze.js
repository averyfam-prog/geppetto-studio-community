export default function underwaterHaze(T,random,p){
  const g=new T.Group();
  const material=new T.MeshBasicNodeMaterial();
  material.transparent=true;
  material.fog=false;
  material.depthTest=false;
  material.depthWrite=false;
  const clock=T.uniform(0),phase=T.uniform(random()*Math.PI*2);
  const optics=T.uniform(new T.Vector3(1,0,p.clarity*2));
  const view=T.uniform(new T.Vector3(0,0,1));
  const plane=T.uniform(new T.Vector3(1000,0,0));
  const shade=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn studioHaze(st: vec2f, depth: f32, optics: vec3f, view: vec3f, clock: f32, phase: f32,
                  clarity: f32, strength: f32, abyss: vec3f, surface: vec3f, light: vec3f,
                  plane: vec3f) -> vec4f {
      let vertical=view.y+dot(st-vec2f(0.5),plane.yz);
      let distanceToSurface=plane.x/max(0.00001,vertical);
      let range=min(optics.y+depth*optics.z,distanceToSurface);
      let density=1.0-exp(-range/clarity);
      let y=clamp(st.y+view.y*0.55,0.0,1.0);
      let glow=pow(y,2.6)*view.z;
      let x=st.x+0.28*st.y+view.x*0.45;
      let a=x*24.0+sin(2.0*x+clock*0.43)+phase;
      let bands=sin(a+clock)+0.51*sin(a*2.31-clock)+0.38*sin(a*4.6+clock*1.9);
      let shafts=glow*strength*smoothstep(0.33,1.8,bands);
      let tint=mix(abyss,surface,0.09+glow*0.84)+light*shafts*0.48;
      return vec4f(tint,optics.x*clamp(density+shafts*0.13,0.0,1.0));
    }`,`
    vec4 studioHaze(vec2 st, float depth, vec3 optics, vec3 view, float clock, float phase,
                  float clarity, float strength, vec3 abyss, vec3 surface, vec3 light,
                  vec3 plane) {
      float vertical=view.y+dot(st-vec2(0.5),plane.yz);
      float distanceToSurface=plane.x/max(0.00001,vertical);
      float range=min(optics.y+depth*optics.z,distanceToSurface);
      float density=1.0-exp(-range/clarity);
      float y=clamp(st.y+view.y*0.55,0.0,1.0);
      float glow=pow(y,2.6)*view.z;
      float x=st.x+0.28*st.y+view.x*0.45;
      float a=x*24.0+sin(2.0*x+clock*0.43)+phase;
      float bands=sin(a+clock)+0.51*sin(a*2.31-clock)+0.38*sin(a*4.6+clock*1.9);
      float shafts=glow*strength*smoothstep(0.33,1.8,bands);
      vec3 tint=mix(abyss,surface,0.09+glow*0.84)+light*shafts*0.48;
      return vec4(tint,optics.x*clamp(density+shafts*0.13,0.0,1.0));
    }`)(T.uv(),T.viewportLinearDepth,optics,view,clock,phase,
      T.uniform(p.clarity),T.uniform(p.shafts),T.uniform(new T.Color(p.abyss)),
      T.uniform(new T.Color(p.surface)),T.uniform(new T.Color(p.light)),plane);
  material.colorNode=shade.rgb;
  material.opacityNode=shade.a;
  const sheet=new T.Mesh(new T.PlaneGeometry(4,2.25),material);
  sheet.userData.skipReflection=true;
  sheet.frustumCulled=false;
  sheet.renderOrder=1000;
  g.add(sheet);
  const dir=new T.Vector3();
  g.userData.follow=(camera,level=0)=>{
    if(!camera?.isPerspectiveCamera)
      throw Error('follow expects a perspective camera and finite level');
    camera.getWorldPosition(g.position);
    if(level?.userData?.heightAt) level=level.userData.heightAt(g.position.x,g.position.z,currentTick);
    if(!Number.isFinite(level)) throw Error('Expected water group or finite level');
    const below=level-g.position.y;
    g.visible=below>0;
    if(!g.visible) return;
    const distance=camera.near*1.1;
    const h=distance*2*Math.tan(camera.getEffectiveFOV()*Math.PI/360);
    camera.getWorldQuaternion(g.quaternion);
    camera.getWorldDirection(dir);
    const basis=camera.matrixWorld.elements;
    plane.value.set(below,basis[1]*camera.aspect*h/distance,basis[5]*h/distance);
    g.position.addScaledVector(dir,distance);
    g.scale.set(h*camera.aspect/4,h/2.25,1);
    optics.value.set(T.MathUtils.smoothstep(below,0,p.transition),camera.near,camera.far-camera.near);
    view.value.set(dir.x,dir.y,Math.exp(-below/p.clarity));
  };
  let currentTick=0;
  g.userData.update=tick=>{currentTick=tick;clock.value=p.speed*tick/60;};
  return g;
}

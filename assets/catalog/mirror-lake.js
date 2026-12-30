export default function mirrorLake(T, random, p) {
  const group=new T.Group(), material=new T.MeshBasicNodeMaterial();
  const time=T.uniform(0), phase=T.uniform(random()*6.283185);
  const shade=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn mirrorLakePixel(uv: vec2f, t: f32, seed: f32, waves: f32, frequency: f32, reflection: f32, water: vec3f, sky: vec3f, light: vec3f) -> vec3f {
      let h = uv.y-0.47;
      let depth = max(-h,0.0);
      let x = uv.x*1.778;
      let v = frequency*log(1.0+8.0*depth);
      let chop = sin(v+x*8.0+t*2.3)+0.48*sin(v*1.73-x*19.0-t*3.0)+0.23*cos(x*78.0+v+t);
      let y = abs(h)+depth*waves*chop;
      let u = x+depth*waves*sin(v+t);
      let d = length(vec2f(u-0.88-0.32*sin(seed),y-0.25));
      var col = mix(light,sky,smoothstep(0.0,0.46,y))+light*exp(-9.0*d);
      col = mix(col,light*1.6,1.0-smoothstep(0.061,0.064,d));
      for (var i=0;i<3;i++) {
        let a = seed+f32(i)*2.7;
        let ridge = (0.17-0.05*f32(i))*(0.83+0.34*sin(u*7.0+a)+0.19*cos(u*19.0-a)+0.08*sin(u*53.0+a)+0.04*sin(u*124.0));
        col = mix(water*0.36+sky*(0.32-0.15*f32(i)),col,smoothstep(ridge-0.002,ridge+0.002,y));
      }
      if (h<0.0) {
        col = mix(water,col,reflection*(1.0-depth))+light*waves*max(chop-0.9,0.0);
      }
      return col;
    }`,`
    vec3 mirrorLakePixel(vec2 uv, float t, float seed, float waves, float frequency, float reflection, vec3 water, vec3 sky, vec3 light) {
      float h = uv.y-0.47;
      float depth = max(-h,0.0);
      float x = uv.x*1.778;
      float v = frequency*log(1.0+8.0*depth);
      float chop = sin(v+x*8.0+t*2.3)+0.48*sin(v*1.73-x*19.0-t*3.0)+0.23*cos(x*78.0+v+t);
      float y = abs(h)+depth*waves*chop;
      float u = x+depth*waves*sin(v+t);
      float d = length(vec2(u-0.88-0.32*sin(seed),y-0.25));
      vec3 col = mix(light,sky,smoothstep(0.0,0.46,y))+light*exp(-9.0*d);
      col = mix(col,light*1.6,1.0-smoothstep(0.061,0.064,d));
      for (int i=0;i<3;i++) {
        float a = seed+float(i)*2.7;
        float ridge = (0.17-0.05*float(i))*(0.83+0.34*sin(u*7.0+a)+0.19*cos(u*19.0-a)+0.08*sin(u*53.0+a)+0.04*sin(u*124.0));
        col = mix(water*0.36+sky*(0.32-0.15*float(i)),col,smoothstep(ridge-0.002,ridge+0.002,y));
      }
      if (h<0.0) {
        col = mix(water,col,reflection*(1.0-depth))+light*waves*max(chop-0.9,0.0);
      }
      return col;
    }`);
  const result=shade(T.uv(),time,phase,
    T.uniform(p.waves),
    T.uniform(p.frequency),
    T.uniform(p.reflection),
    T.uniform(new T.Color(p.water)),
    T.uniform(new T.Color(p.sky)),
    T.uniform(new T.Color(p.light)));
  material.colorNode=result;
  material.side=T.DoubleSide;
  group.add(new T.Mesh(new T.PlaneGeometry(6.4,3.6),material));
  group.userData.update=tick=>{ time.value=tick*p.speed/60; };
  group.userData.update(0);
  return group;
}

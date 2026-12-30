export default function valleyFog(T, random, p) {
  const group=new T.Group(), material=new T.MeshBasicNodeMaterial();
  const time=T.uniform(0), phase=T.uniform(random()*6.283185);
  const shade=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn valleyFogPixel(uv: vec2f, t: f32, seed: f32, density: f32, samples: f32, height: f32, mist: vec3f, sun: vec3f) -> vec4f {
      var trans = 1.0;
      var radiance = vec3f(0.0);
      for (var i=0; i<i32(samples); i++) {
        let z = (f32(i)+0.5)/samples;
        let x = (uv.x-0.5)*(7.0+5.0*z)+seed+t;
        let ridge = 0.12*sin(1.6*x+z*9.0)+0.07*sin(3.2*x-z*17.0+t)+0.03*cos(8.0*x+z*25.0);
        let y = (uv.y-height-ridge+0.22*z)*6.0;
        let d = exp(-y*y)*(1.0+0.45*cos(x*5.0+z*11.0));
        let absorb = 1.0-exp(-density*d*3.0/samples);
        let beam = exp(-12.0*pow(abs(uv.x-0.72+0.3*z),2.0));
        radiance += trans*absorb*mix(mist*(0.38+0.6*z),sun,beam*0.82);
        trans *= 1.0-absorb;
      }
      let edge = smoothstep(0.0,0.12,min(uv.x,1.0-uv.x))*smoothstep(0.0,0.1,min(uv.y,1.0-uv.y));
      return vec4f(radiance/max(0.0001,1.0-trans),edge*(1.0-trans));
    }`,`
    vec4 valleyFogPixel(vec2 uv, float t, float seed, float density, float samples, float height, vec3 mist, vec3 sun) {
      float trans = 1.0;
      vec3 radiance = vec3(0.0);
      for (int i=0; i<int(samples); i++) {
        float z = (float(i)+0.5)/samples;
        float x = (uv.x-0.5)*(7.0+5.0*z)+seed+t;
        float ridge = 0.12*sin(1.6*x+z*9.0)+0.07*sin(3.2*x-z*17.0+t)+0.03*cos(8.0*x+z*25.0);
        float y = (uv.y-height-ridge+0.22*z)*6.0;
        float d = exp(-y*y)*(1.0+0.45*cos(x*5.0+z*11.0));
        float absorb = 1.0-exp(-density*d*3.0/samples);
        float beam = exp(-12.0*pow(abs(uv.x-0.72+0.3*z),2.0));
        radiance += trans*absorb*mix(mist*(0.38+0.6*z),sun,beam*0.82);
        trans *= 1.0-absorb;
      }
      float edge = smoothstep(0.0,0.12,min(uv.x,1.0-uv.x))*smoothstep(0.0,0.1,min(uv.y,1.0-uv.y));
      return vec4(radiance/max(0.0001,1.0-trans),edge*(1.0-trans));
    }`);
  const result=shade(T.uv(),time,phase,
    T.uniform(p.density),
    T.uniform(p.samples),
    T.uniform(p.height),
    T.uniform(new T.Color(p.mist)),
    T.uniform(new T.Color(p.sun)));
  material.colorNode=result.rgb;
  material.opacityNode=result.a;
  material.transparent=true;
  material.depthWrite=false;
  material.side=T.DoubleSide;
  group.add(new T.Mesh(new T.PlaneGeometry(6.4,3.6),material));
  group.userData.update=tick=>{ time.value=tick*p.speed/60; };
  group.userData.update(0);
  return group;
}

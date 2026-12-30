export default function solarSky(T, random, p) {
  const group=new T.Group(), material=new T.MeshBasicNodeMaterial();
  const time=T.uniform(0), phase=T.uniform(random()*6.283185);
  const shade=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn solarSkyPixel(uv: vec2f, t: f32, seed: f32, altitude: f32, radius: f32, haze: f32, sky: vec3f, horizon: vec3f, disc: vec3f) -> vec3f {
      let dx = (uv.x-0.5)*1.778;
      let d = length(vec2f(dx-0.26*sin(seed),uv.y-altitude));
      let halo = exp(-4.5*d);
      let base = mix(sky,horizon,exp(-haze*uv.y));
      let u = dx*6.0+t+seed;
      let y = uv.y*42.0+1.7*sin(u)+0.8*sin(2.8*u-0.3*t);
      let wisp = smoothstep(0.58,1.0,sin(y)*0.55+0.45*cos(y*0.45+u));
      let disk = 1.0-smoothstep(radius-0.002,radius+0.002,d);
      return mix(base+disc*halo*0.6+horizon*wisp*0.32,disc,disk);
    }`,`
    vec3 solarSkyPixel(vec2 uv, float t, float seed, float altitude, float radius, float haze, vec3 sky, vec3 horizon, vec3 disc) {
      float dx = (uv.x-0.5)*1.778;
      float d = length(vec2(dx-0.26*sin(seed),uv.y-altitude));
      float halo = exp(-4.5*d);
      vec3 base = mix(sky,horizon,exp(-haze*uv.y));
      float u = dx*6.0+t+seed;
      float y = uv.y*42.0+1.7*sin(u)+0.8*sin(2.8*u-0.3*t);
      float wisp = smoothstep(0.58,1.0,sin(y)*0.55+0.45*cos(y*0.45+u));
      float disk = 1.0-smoothstep(radius-0.002,radius+0.002,d);
      return mix(base+disc*halo*0.6+horizon*wisp*0.32,disc,disk);
    }`);
  const result=shade(T.uv(),time,phase,
    T.uniform(p.altitude),
    T.uniform(p.radius),
    T.uniform(p.haze),
    T.uniform(new T.Color(p.sky)),
    T.uniform(new T.Color(p.horizon)),
    T.uniform(new T.Color(p.disc)));
  material.colorNode=result;
  material.side=T.DoubleSide;
  group.add(new T.Mesh(new T.PlaneGeometry(6.4,3.6),material));
  group.userData.update=tick=>{ time.value=tick*p.speed/60; };
  group.userData.update(0);
  return group;
}

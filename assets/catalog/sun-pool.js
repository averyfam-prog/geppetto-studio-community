export default function sunPool(T, random, p) {
  const group = new T.Group(), material = new T.MeshBasicNodeMaterial();
  const time = T.uniform(0), phase = T.uniform(random()*6.28);
  const light = (T.dualShader??(code=>T.wgslFn(code)))(`
    fn waterSeams(coord: vec2f, seconds: f32, angle: f32, scale: f32, sharp: f32, deep: vec3f, glow: vec3f) -> vec3f {
      let tau = seconds + angle;
      let pos = coord * vec2f(1.65, 1.0) * scale;
      let v = pos + 0.23*sin(pos.yx*2.2+tau) + 0.06*sin(pos*4.2-tau);
      let cell = floor(v);
      var first = 9.0;
      var second = 9.0;
      for(var j:i32 = -1; j<=1; j++) {
        for(var i:i32 = -1; i<=1; i++) {
          let key = cell + vec2f(f32(i),f32(j));
          let wave = vec2f(dot(key,vec2f(3.7,5.3)),dot(key,vec2f(7.9,1.7)));
          let center = key + 0.5 + 0.35*sin(wave+tau+sin(0.6*wave+tau*0.3));
          let dist = length(v-center);
          second = min(second,max(first,dist));
          first = min(first,dist);
        }
      }
      let seam = exp(-sharp*(second-first));
      let hue = 0.09 + 0.07*cos(pos.x*0.8+pos.y+tau) + 0.2*first;
      let sun = smoothstep(0.0, 1.0, coord.y);
      return deep*(0.63+sun) + glow*(hue*hue + seam*(0.35+sun*0.65));
    }`,`
    vec3 waterSeams(vec2 coord, float seconds, float angle, float scale, float sharp, vec3 deep, vec3 glow) {
      float tau = seconds + angle;
      vec2 pos = coord * vec2(1.65, 1.0) * scale;
      vec2 v = pos + 0.23*sin(pos.yx*2.2+tau) + 0.06*sin(pos*4.2-tau);
      vec2 cell = floor(v);
      float first = 9.0;
      float second = 9.0;
      for(int j = -1; j<=1; j++) {
        for(int i = -1; i<=1; i++) {
          vec2 key = cell + vec2(float(i),float(j));
          vec2 wave = vec2(dot(key,vec2(3.7,5.3)),dot(key,vec2(7.9,1.7)));
          vec2 center = key + 0.5 + 0.35*sin(wave+tau+sin(0.6*wave+tau*0.3));
          float dist = length(v-center);
          second = min(second,max(first,dist));
          first = min(first,dist);
        }
      }
      float seam = exp(-sharp*(second-first));
      float hue = 0.09 + 0.07*cos(pos.x*0.8+pos.y+tau) + 0.2*first;
      float sun = smoothstep(0.0, 1.0, coord.y);
      return deep*(0.63+sun) + glow*(hue*hue + seam*(0.35+sun*0.65));
    }`);
  material.colorNode = light(T.uv(), time, phase, T.uniform(p.scale), T.uniform(p.focus),
    T.uniform(new T.Color(p.deep)), T.uniform(new T.Color(p.glow)));
  material.side=T.DoubleSide;
  if(p.feather>0){
    material.transparent=true;
    material.depthWrite=false;
    material.opacityNode=(T.dualShader??(code=>T.wgslFn(code)))(`
      fn poolEdge(coord: vec2f, fade: f32) -> f32 {
        return 1.0 - smoothstep(1.0-fade, 1.0, length(2.0*coord-vec2f(1.0)));
      }`,`
      float poolEdge(vec2 coord, float fade) {
        return 1.0 - smoothstep(1.0-fade, 1.0, length(2.0*coord-vec2(1.0)));
      }`)(T.uv(),T.uniform(p.feather));
  }
  group.add(new T.Mesh(new T.PlaneGeometry(6.6,4),material));
  group.userData.update=tick=>{time.value=tick/60*p.speed;};
  group.userData.update(0);
  return group;
}

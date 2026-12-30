export default function lightShafts(T, random, p) {
  const group = new T.Group();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(
    [-0.15, 0.5, 0, 0.15, 0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 0], 3));
  g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const time = T.uniform(0);
  const glow = (T.dualShader??(code=>T.wgslFn(code)))(`
    fn shaftGlow(coord: vec2f, seconds: f32, phase: f32, samples: f32, tint: vec3f) -> vec3f {
      // Approximate an oblique slice through a lit column. Integrate a
      // smooth radial profile and travelling ripples at segment midpoints.
      let x = coord.x * 2.0 - 1.0;
      let y = coord.y;
      let drift = phase + seconds * 0.85;
      var light = 0.0;
      for (var i = 0; i < i32(samples); i++) {
        let z = 2.0 * (f32(i) + 0.5) / samples - 1.0;
        let u = x + 0.14 * sin(3.0*y + drift + z);
        let v = z + 0.42 * (y-0.5);
        let density = exp(-3.8*u*u - 9.0*v*v);
        let ripple = sin(14.0*v + 6.0*y + drift + 2.0*u);
        let streak = sin(18.0*u + 1.4*v + drift);
        light += density * (0.85 + 0.55*ripple + 0.28*streak);
      }
      return tint * (light / samples) * (1.25 - 0.8*y);
    }`,`
    vec3 shaftGlow(vec2 coord, float seconds, float phase, float samples, vec3 tint) {
      // Approximate an oblique slice through a lit column. Integrate a
      // st_smooth radial profile and travelling ripples at segment midpoints.
      float x = coord.x * 2.0 - 1.0;
      float y = coord.y;
      float drift = phase + seconds * 0.85;
      float light = 0.0;
      for (int i = 0; i < int(samples); i++) {
        float z = 2.0 * (float(i) + 0.5) / samples - 1.0;
        float u = x + 0.14 * sin(3.0*y + drift + z);
        float v = z + 0.42 * (y-0.5);
        float density = exp(-3.8*u*u - 9.0*v*v);
        float ripple = sin(14.0*v + 6.0*y + drift + 2.0*u);
        float streak = sin(18.0*u + 1.4*v + drift);
        light += density * (0.85 + 0.55*ripple + 0.28*streak);
      }
      return tint * (light / samples) * (1.25 - 0.8*y);
    }`);
  const edge = (T.dualShader??(code=>T.wgslFn(code)))(`
    fn shaftEdge(coord: vec2f, feather: f32) -> f32 {
      let d = abs(coord.x - 0.5) * 2.0;
      let side = 1.0 - smoothstep(1.0 - feather, 1.0, d);
      let ends = smoothstep(0.0, 0.22, coord.y) * (1.0 - smoothstep(0.78, 1.0, coord.y));
      return side * ends;
    }`,`
    float shaftEdge(vec2 coord, float feather) {
      float d = abs(coord.x - 0.5) * 2.0;
      float side = 1.0 - smoothstep(1.0 - feather, 1.0, d);
      float ends = smoothstep(0.0, 0.22, coord.y) * (1.0 - smoothstep(0.78, 1.0, coord.y));
      return side * ends;
    }`);
  const tilt = p.tilt * Math.PI / 180;
  for (let i = 0; i < p.shafts; i++) {
    const material = new T.MeshBasicNodeMaterial();
    material.colorNode = glow(T.uv(), time, T.uniform(random() * 6.283),
      T.uniform(p.samples), T.uniform(new T.Color(p.tint)));
    material.opacityNode = edge(T.uv(), T.uniform(p.feather));
    material.transparent = true;
    material.depthWrite = false;
    material.side = T.DoubleSide;
    material.blending = T.AdditiveBlending;
    const mesh = new T.Mesh(g, material);
    const f = p.shafts > 1 ? i / (p.shafts - 1) : 0.5;
    mesh.position.set((f - 0.5) * 2.6 + (random() - 0.5) * 0.4, 0, (random() - 0.5) * 1.4);
    mesh.rotation.z = -tilt + (random() - 0.5) * 0.14;
    mesh.rotation.y = (random() - 0.5) * 0.16;
    mesh.scale.set(0.55 + random() * 0.45, 4.2 + random() * 0.6, 1);
    group.add(mesh);
  }
  group.userData.update = tick => { time.value = tick / 60 * p.speed; };
  group.userData.update(0);
  return group;
}

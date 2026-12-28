export default function bubbles(T, random, p) {
  const TAU = Math.PI * 2;
  const group = new T.Group();
  // One instanced sphere mesh carries the whole column. Each bubble wraps
  // up a shared height fraction: height drives radius, wobble and a smooth
  // fade at both ends so wrapping never pops. Instance color carries the
  // per-bubble tint and the fade; additive blending makes overlaps glow.
  const geo = new T.IcosahedronGeometry(1, 1);
  const mat = new T.MeshBasicMaterial({
    transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false});
  const mesh = new T.InstancedMesh(geo, mat, p.count);
  mesh.frustumCulled = false;
  const data = [];
  const glow = new T.Color(p.glow);
  for (let i = 0; i < p.count; i++) {
    data.push({
      a: random() * TAU,
      rr: Math.sqrt(random()),
      y0: random(),
      v: 0.55 + random() * 0.90,
      r: 0.05 + 0.13 * random() * random(),
      wph: random() * TAU,
      wfr: 0.7 + random() * 0.8,
      c: glow.clone().offsetHSL(
        (random() - 0.5) * 0.06, (random() - 0.5) * 0.18, (random() - 0.5) * 0.16),
    });
    mesh.setColorAt(i, data[i].c);
  }
  // Faint pulsing vent glow marks where the stream starts. A multi-ring
  // disc with a radial vertex-color falloff reads as light, not a plate.
  const ventGeo = new T.RingGeometry(0.02, 1, 28, 3);
  const vpos = ventGeo.attributes.position;
  const vcol = new Float32Array(vpos.count * 3);
  for (let i = 0; i < vpos.count; i++) {
    const r = Math.hypot(vpos.getX(i), vpos.getY(i));
    const b = 1.9 * Math.pow(Math.max(0, 1 - r), 1.6);
    vcol[i * 3] = b;
    vcol[i * 3 + 1] = b;
    vcol[i * 3 + 2] = b;
  }
  ventGeo.setAttribute('color', new T.Float32BufferAttribute(vcol, 3));
  const vent = new T.Mesh(ventGeo, new T.MeshBasicMaterial({
    color: p.foam, vertexColors: true, transparent: true, opacity: 0.2,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}));
  vent.rotation.x = -Math.PI / 2;
  vent.position.y = -p.height / 2 + 0.02;
  vent.frustumCulled = false;
  group.add(mesh, vent);
  const m = new T.Matrix4(), q = new T.Quaternion();
  const v = new T.Vector3(), s = new T.Vector3(), c = new T.Color();
  group.userData.update = tick => {
    const u = tick / 60;
    const H = p.height;
    for (let i = 0; i < p.count; i++) {
      const d = data[i];
      const yf = (d.y0 + u * 0.75 * p.speed * d.v / H) % 1;
      const y = -H / 2 + yf * H;
      const rad = p.spread * d.rr * (0.45 + 0.55 * yf);
      const wob = p.wobble * (0.04 + 0.16 * yf);
      const swirl = 0.25 * Math.sin(0.5 * u + d.wph);
      const x = Math.cos(d.a + swirl) * rad + wob * Math.sin(1.8 * d.wfr * u + d.wph);
      const z = Math.sin(d.a + swirl) * rad * 0.82 + wob * Math.cos(1.6 * d.wfr * u + d.wph * 1.3);
      let e = Math.min(Math.min(1, yf / 0.10), Math.min(1, (1 - yf) / 0.14));
      e = e * e;
      // Shrink with the fade so bubbles vanish cleanly at both wrap ends.
      const sc = d.r * p.size * (1 + 0.4 * yf) * (0.12 + 0.88 * e);
      v.set(x, y, z);
      s.set(sc, sc, sc);
      m.compose(v, q, s);
      mesh.setMatrixAt(i, m);
      c.copy(d.c).multiplyScalar(e);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    vent.scale.setScalar(p.spread * 1.2 * (1 + 0.07 * Math.sin(1.1 * u)));
    vent.material.opacity = 0.16 + 0.11 * (0.5 + 0.5 * Math.sin(1.1 * u + 1.0));
  };
  group.userData.update(0);
  return group;
}
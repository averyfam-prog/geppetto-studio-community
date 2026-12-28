export default function shoal(T, random, p) {
  const TAU = Math.PI * 2;
  const group = new T.Group();
  // Fish body: rings along +X (nose forward), custom low-poly hull with
  // swept dorsal, anal and pectoral fins merged in. Vertex colors shade
  // belly light and back dark; per-fish tint arrives as instance color.
  const rings = [
    [0.52, 0.045, 0.040],
    [0.30, 0.150, 0.085],
    [0.02, 0.185, 0.095],
    [-0.22, 0.120, 0.060],
    [-0.45, 0.035, 0.022],
  ];
  const SEG = 8;
  const pos = [], col = [], idx = [];
  for (const [x, hy, hz] of rings) {
    for (let k = 0; k < SEG; k++) {
      const a = TAU * k / SEG;
      const s = Math.sin(a);
      pos.push(x, hy * s, hz * Math.cos(a));
      const shade = 1.45 - 0.95 * ((s + 1) / 2);
      col.push(shade, shade, shade);
    }
  }
  const nose = pos.length / 3;
  pos.push(0.58, 0, 0);
  col.push(1.1, 1.1, 1.1);
  for (let j = 0; j < rings.length - 1; j++) {
    for (let k = 0; k < SEG; k++) {
      const k2 = (k + 1) % SEG;
      const a = j * SEG + k, b = j * SEG + k2, c = (j + 1) * SEG + k, d = (j + 1) * SEG + k2;
      idx.push(a, c, b, b, c, d);
    }
  }
  for (let k = 0; k < SEG; k++) idx.push(nose, k, (k + 1) % SEG);
  const fin = (pts, shade) => {
    const base = pos.length / 3;
    for (const [x, y, z] of pts) {
      pos.push(x, y, z);
      col.push(shade, shade, shade);
    }
    idx.push(base, base + 1, base + 2);
  };
  fin([[0.02, 0.170, 0], [-0.28, 0.095, 0], [-0.18, 0.360, 0]], 0.85);
  fin([[0.18, 0.125, 0], [0.02, 0.170, 0], [0.04, 0.270, 0]], 0.85);
  fin([[-0.14, -0.105, 0], [-0.30, -0.055, 0], [-0.26, -0.240, 0]], 0.90);
  fin([[0.26, -0.020, 0.075], [0.10, -0.050, 0.085], [0.14, -0.130, 0.210]], 1.00);
  fin([[0.26, -0.020, -0.075], [0.10, -0.050, -0.085], [0.14, -0.130, -0.210]], 1.00);
  const bodyGeo = new T.BufferGeometry();
  bodyGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  bodyGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  bodyGeo.setIndex(idx);
  // Forked tail, joint at its own origin, hinged at the body peduncle.
  const tailGeo = new T.BufferGeometry();
  tailGeo.setAttribute('position', new T.Float32BufferAttribute(
    [0, 0, 0, -0.20, 0.13, 0, -0.31, 0.21, 0, -0.17, 0, 0, -0.31, -0.21, 0, -0.20, -0.13, 0], 3));
  tailGeo.setAttribute('color', new T.Float32BufferAttribute(
    [1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15,
     1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15], 3));
  tailGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  const skin = new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide});
  const body = new T.InstancedMesh(bodyGeo, skin, p.count);
  const tail = new T.InstancedMesh(tailGeo, skin, p.count);
  body.frustumCulled = false;
  tail.frustumCulled = false;
  const fish = [];
  const tint = new T.Color(p.tint);
  for (let i = 0; i < p.count; i++) {
    fish.push({
      // Compressed stratified phase: the school travels as one evenly
      // spaced mass covering ~40% of the loop, like a real shoal.
      ph: TAU * 0.42 * (i + 0.5 * random()) / p.count,
      ox: random() * 2 - 1, oy: random() * 2 - 1, oz: random() * 2 - 1,
      rj: 0.75 + random() * 0.55,
      sj: 0.88 + random() * 0.24,
      sz: 0.72 + random() * 0.60,
      wp: random() * TAU,
      wf: 0.85 + random() * 0.30,
      or0: random() * TAU, or1: random() * TAU, or2: random() * TAU,
    });
    const c = tint.clone().offsetHSL(
      (random() - 0.5) * 0.09, (random() - 0.5) * 0.24, (random() - 0.5) * 0.20);
    body.setColorAt(i, c);
    tail.setColorAt(i, c);
  }
  // Plankton motes: a fixed ambient box the school swims through. Drawn as
  // tiny additive octahedra in one instanced mesh: point sprites did not
  // scale reliably at small sizes in this pipeline, instances do.
  const moteGeo = new T.OctahedronGeometry(1, 0);
  const motes = new T.InstancedMesh(moteGeo, new T.MeshBasicMaterial({
    transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false}),
    p.plankton);
  motes.frustumCulled = false;
  const motesData = [];
  const moteTint = new T.Color(p.mote);
  for (let i = 0; i < p.plankton; i++) {
    motesData.push([random() * 5.2 - 2.6, random() * 3.4 - 1.7, random() * 5.2 - 2.6,
      random() * TAU, 0.5 + random(), 0.085 * (0.7 + random() * 0.6)]);
    const c = moteTint.clone().offsetHSL((random() - 0.5) * 0.05, 0, (random() - 0.5) * 0.30);
    motes.setColorAt(i, c.multiplyScalar(0.9 + random() * 0.4));
  }
  group.add(body, tail, motes);
  // One shared looping route. Each fish samples it at its own time offset
  // and speed, holds a lane slot, and adds a slow personal drift. Heading
  // comes from the route derivative; roll banks into the turn.
  const route = (u, out) => {
    const s = p.spread;
    out.set(
      s * (0.95 * Math.sin(0.55 * u) + 0.22 * Math.sin(1.31 * u + 1.2)),
      s * 0.62 * (0.75 * Math.sin(0.42 * u + 2.1) + 0.25 * Math.sin(1.13 * u)) + 0.12,
      s * (0.72 * Math.sin(0.63 * u + 4.0) + 0.28 * Math.sin(1.47 * u + 0.7)));
    return out;
  };
  const mFish = new T.Matrix4(), mTail = new T.Matrix4(), mRot = new T.Matrix4();
  const mMote = new T.Matrix4(), vMote = new T.Vector3(), sMote = new T.Vector3();
  const q0 = new T.Quaternion();
  const q = new T.Quaternion(), qYaw = new T.Quaternion(), qRoll = new T.Quaternion();
  const head = new T.Vector3(), ahead = new T.Vector3(), tmpA = new T.Vector3(), tmpB = new T.Vector3(), tmpC = new T.Vector3();
  const XA = new T.Vector3(), YA = new T.Vector3(), ZA = new T.Vector3();
  const UP = new T.Vector3(0, 1, 0), AX = new T.Vector3(1, 0, 0);
  const scl = new T.Vector3();
  group.userData.update = tick => {
    const t = tick / 60;
    for (let i = 0; i < p.count; i++) {
      const f = fish[i];
      const u = t * p.speed * f.sj + f.ph;
      route(u, tmpA);
      tmpA.x += f.ox * 0.68 * p.spread * f.rj + 0.12 * p.spread * Math.sin(1.9 * u + f.or0);
      tmpA.y += f.oy * 0.55 * p.spread * f.rj + 0.10 * p.spread * Math.sin(1.6 * u + f.or1);
      tmpA.z += f.oz * 0.68 * p.spread * f.rj + 0.12 * p.spread * Math.cos(1.7 * u + f.or2);
      const e = 0.03;
      head.copy(route(u + e, tmpC)).sub(route(u - e, tmpB)).normalize();
      ahead.copy(route(u + 0.40, tmpC)).sub(route(u + 0.36, tmpB)).normalize();
      const turn = Math.atan2(head.z * ahead.x - head.x * ahead.z,
        head.x * ahead.x + head.y * ahead.y + head.z * ahead.z);
      const roll = Math.max(-0.55, Math.min(0.55, turn * 2.5))
        + 0.08 * p.wag * Math.sin(2.3 * u + f.wp);
      XA.copy(head);
      ZA.crossVectors(UP, XA);
      if (ZA.lengthSq() < 1e-6) ZA.set(0, 0, 1); else ZA.normalize();
      YA.crossVectors(XA, ZA);
      mFish.makeBasis(XA, YA, ZA);
      q.setFromRotationMatrix(mFish);
      qYaw.setFromAxisAngle(UP, 0.10 * p.wag * Math.sin(2.6 * u * f.wf + f.wp));
      q.multiply(qYaw);
      qRoll.setFromAxisAngle(AX, roll);
      q.multiply(qRoll);
      const s = 0.6 * p.size * f.sz;
      scl.set(s, s, s);
      mFish.compose(tmpA, q, scl);
      body.setMatrixAt(i, mFish);
      const beat = p.wag * (0.85 * Math.sin(3.1 * u * f.wf + f.wp)
        + 0.20 * Math.sin(5.3 * u * f.wf + 2 * f.wp));
      mRot.makeRotationY(beat);
      mTail.makeTranslation(-0.45, 0, 0).multiply(mRot);
      mTail.premultiply(mFish);
      tail.setMatrixAt(i, mTail);
    }
    body.instanceMatrix.needsUpdate = true;
    tail.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < p.plankton; i++) {
      const d = motesData[i];
      vMote.set(
        d[0] + 0.18 * Math.sin(0.6 * t * p.speed * d[4] + d[3]),
        ((d[1] + 1.7 + 0.10 * d[4] * t * p.speed) % 3.4) - 1.7,
        d[2] + 0.18 * Math.cos(0.5 * t * p.speed * d[4] + d[3] * 1.7));
      sMote.setScalar(d[5]);
      mMote.compose(vMote, q0, sMote);
      motes.setMatrixAt(i, mMote);
    }
    motes.instanceMatrix.needsUpdate = true;
  };
  group.userData.update(0);
  return group;
}
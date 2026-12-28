export default function chalet(T, random, p) {
  const group = new T.Group();

  // ---- parameters ----
  const W = p.width, D = p.depth, rise = p.roof, ov = p.overhang, snow = p.snow;
  const foundH = 0.22;                       // stone base, sits on y=0
  const wallH = Math.min(2.2, Math.max(1.95, W * 0.45));
  const yTop = foundH + wallH;               // eave line / wall top
  const slope = rise / (W / 2);
  const halfS = W / 2 + ov / Math.hypot(1, slope);
  const ovZ = ov * 0.62;                     // front-back roof overhang
  const depthRoof = D + 2 * ovZ;
  const roofThick = 0.16;
  const railH = 0.42;

  // ---- shared resources (owned by this group) ----
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const unitIco = new T.IcosahedronGeometry(0.5, 0);

  const matWall  = new T.MeshLambertMaterial({ color: p.walls });
  const matTrim  = new T.MeshLambertMaterial({ color: '#efe6d4' });
  const matRoof  = new T.MeshLambertMaterial({ color: p.roofCol });
  const matSnow  = new T.MeshLambertMaterial({ color: '#f4f8fb' });
  const matDark  = new T.MeshLambertMaterial({ color: '#3a2718' });
  const matStone = new T.MeshLambertMaterial({ color: '#6d675f' });
  const matGlow  = new T.MeshBasicMaterial({ color: p.glow });

  const add = (m) => { group.add(m); return m; };
  const box = (mat, sx, sy, sz, x, y, z) => {
    const m = new T.Mesh(unitBox, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    return add(m);
  };
  // slab whose long axis runs along segment (x0,y0)->(x1,y1) in XY, extruded
  // `depth` along Z at z=zc, pushed `off` along the upward in-plane normal.
  const slab = (mat, x0, y0, x1, y1, thick, depth, off, zc = 0) => {
    const dx = x1 - x0, dy = y1 - y0;
    const m = new T.Mesh(unitBox, mat);
    m.scale.set(Math.hypot(dx, dy), thick, depth);
    m.rotation.z = Math.atan2(dy, dx);
    let nx = -dy, ny = dx;
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    if (ny < 0) { nx = -nx; ny = -ny; }
    m.position.set((x0 + x1) / 2 + nx * off, (y0 + y1) / 2 + ny * off, zc);
    return add(m);
  };
  // instanced mesh: one geometry, many positions (axis-aligned)
  const inst = (geo, mat, list) => {
    const im = new T.InstancedMesh(geo, mat, list.length);
    const d = new T.Object3D();
    list.forEach((it, i) => { d.position.set(it.x, it.y, it.z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    return add(im);
  };

  // ---- base + walls ----
  box(matStone, W + 0.24, foundH, D + 0.24, 0, foundH / 2, 0);
  box(matWall, W, wallH, D, 0, foundH + wallH / 2, 0);

  // ---- timber gable ends (triangular prisms) ----
  const gableGeo = (() => {
    const s = W / 2, h = rise, d = 0.16, z1 = -d / 2, z2 = d / 2;
    const A1 = [-s, 0, z1], B1 = [s, 0, z1], C1 = [0, h, z1];
    const A2 = [-s, 0, z2], B2 = [s, 0, z2], C2 = [0, h, z2];
    const tri = [A2, B2, C2,  A1, C1, B1,  B1, C2, B2,  B1, C1, C2,  A1, C2, C1,  A1, A2, C2];
    const pos = new Float32Array(tri.length * 3);
    tri.forEach((v, i) => { pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  })();
  const gableF = new T.Mesh(gableGeo, matWall); gableF.position.set(0, yTop, D / 2 + 0.02); add(gableF);
  const gableB = new T.Mesh(gableGeo, matWall); gableB.position.set(0, yTop, -D / 2 - 0.02); add(gableB);

  // A single folded box per layer. The center vertices close the ridge.
  // Continue the gable slope past the wall so overhang cannot open a gap.
  const surface = x => yTop + rise - Math.abs(x) * slope;
  function layer(name, mat, bottom, thickness) {
    const geo = new T.BoxGeometry(2 * halfS, thickness, depthRoof, 2, 1, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, surface(pos.getX(i)) + bottom + thickness / 2 + pos.getY(i));
    }
    geo.computeVertexNormals();
    add(new T.Mesh(geo, mat)).name = name;
  }
  layer('roof', matRoof, 0, roofThick);
  const snowT = 0.08 + snow * 0.22;
  if (snow > 0) layer('snow', matSnow, roofThick, snowT);
  const chimX = W * (0.19 + 0.12 * random()), chimZ = D * (0.36 * random() - 0.22);
  if (snow > 0.15) {
    const nL = 1 + Math.round(snow * 2);
    for (let i = 0; i < nL; i++) {
      const s = 0.14 + random() * 0.18 * (0.5 + snow);
      const m = new T.Mesh(unitIco, matSnow);
      m.scale.set(s * 1.7, s * 0.6, s * 1.15);
      const side = random() < 0.5 ? 1 : -1;
      const t = 0.25 + random() * 0.62;        // fraction from ridge toward eave
      const px = side * halfS * t;
      m.position.set(px, surface(px) + roofThick + snowT,
        (random() - 0.5) * depthRoof * 0.78);
      m.rotation.y = random() * Math.PI;
      add(m);
    }
  }

  // ---- chimney with cap and snow ----
  const chimTop = yTop + rise + 0.55, chimH = chimTop - (yTop - 0.3);
  box(matStone, 0.42, chimH, 0.42, chimX, (yTop - 0.3 + chimTop) / 2, chimZ);
  box(matDark, 0.56, 0.09, 0.56, chimX, chimTop + 0.045, chimZ);
  if (snow > 0.05) box(matSnow, 0.5, 0.05 + snow * 0.09, 0.5, chimX, chimTop + 0.09 + (0.05 + snow * 0.09) / 2, chimZ);

  // ---- bargeboard trim along the front gable edges ----
  const bargeZ = D / 2 + 0.13;
  slab(matTrim, 0, yTop + rise, W / 2, yTop, 0.1, 0.06, 0, bargeZ);
  slab(matTrim, 0, yTop + rise, -W / 2, yTop, 0.1, 0.06, 0, bargeZ);

  // ---- door (dark leaf in a light frame) ----
  const doorW = Math.min(0.62, W * 0.16 + 0.3), doorH = 1.12;
  box(matTrim, doorW + 0.12, doorH + 0.1, 0.05, 0, foundH + doorH / 2 + 0.03, D / 2 + 0.02);
  box(matDark, doorW, doorH, 0.07, 0, foundH + doorH / 2, D / 2 + 0.04);

  // ---- warm windows: instanced glass + frames ----
  const winW = 0.42, winH = 0.5;
  const spots = [
    { x: -W * 0.31, y: foundH + wallH * 0.42, z: D / 2 },
    { x: W * 0.31, y: foundH + wallH * 0.42, z: D / 2 },
    { x: 0, y: yTop + rise * 0.42, z: D / 2 + 0.1 },  // lit attic gable window
  ];
  inst(new T.BoxGeometry(winW, winH, 0.05), matGlow, spots.map(s => ({ x: s.x, y: s.y, z: s.z + 0.045 })));
  inst(new T.BoxGeometry(winW + 0.1, winH + 0.1, 0.05), matDark, spots.map(s => ({ x: s.x, y: s.y, z: s.z + 0.02 })));

  // ---- balcony above the door ----
  const balconyY = foundH + wallH * 0.68;
  const balcW = Math.min(W * 0.6, 1.8), balcD = 0.55;
  box(matDark, balcW, 0.09, balcD, 0, balconyY, D / 2 + balcD / 2);
  // diagonal braces under the platform
  for (const bx of [-balcW * 0.36, balcW * 0.36]) {
    const y0 = balconyY - 0.05, z0 = D / 2 + 0.02, y1 = balconyY - 0.48, z1 = D / 2 + balcD - 0.06;
    const m = new T.Mesh(unitBox, matDark);
    m.scale.set(0.06, Math.hypot(y0 - y1, z1 - z0), 0.06);
    m.rotation.x = Math.atan2(z1 - z0, y0 - y1);
    m.position.set(bx, (y0 + y1) / 2, (z0 + z1) / 2);
    add(m);
  }
  // handrails (front + two sides)
  box(matDark, balcW, 0.05, 0.06, 0, balconyY + railH, D / 2 + balcD - 0.03);
  box(matDark, 0.06, 0.05, balcD, -balcW / 2, balconyY + railH, D / 2 + balcD / 2);
  box(matDark, 0.06, 0.05, balcD, balcW / 2, balconyY + railH, D / 2 + balcD / 2);
  // balusters (instanced)
  const bh = railH - 0.06, bY = balconyY + 0.045 + bh / 2;
  const bal = [];
  const nFront = Math.max(4, Math.round(balcW / 0.22));
  for (let i = 0; i < nFront; i++) {
    const x = -balcW / 2 + 0.05 + (balcW - 0.1) * (nFront === 1 ? 0.5 : i / (nFront - 1));
    bal.push({ x, y: bY, z: D / 2 + balcD - 0.03 });
  }
  for (const sx of [-balcW / 2, balcW / 2]) {
    for (let i = 1; i <= 2; i++) bal.push({ x: sx, y: bY, z: D / 2 + 0.05 + (balcD - 0.1) * (i / 3) });
  }
  inst(new T.BoxGeometry(0.045, bh, 0.045), matDark, bal);

  // ---- corner posts (instanced) ----
  inst(new T.BoxGeometry(0.14, wallH, 0.14), matDark, [
    { x: -W / 2, y: foundH + wallH / 2, z: -D / 2 },
    { x: W / 2, y: foundH + wallH / 2, z: -D / 2 },
    { x: -W / 2, y: foundH + wallH / 2, z: D / 2 },
    { x: W / 2, y: foundH + wallH / 2, z: D / 2 },
  ]);

  return group;
}

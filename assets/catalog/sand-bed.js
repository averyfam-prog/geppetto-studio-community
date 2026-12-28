export default function sandBed(T, random, p) {
  const group = new T.Group();
  const width = p.width, depth = 10;
  const nx = Math.round(width * 8), nz = 48;
  const g = new T.PlaneGeometry(width, depth, nx, nz);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const bearing = random() * Math.PI;
  const cx = Math.cos(bearing), cz = Math.sin(bearing);
  const freq = 5.5 + random() * 2.5;
  const phase = random() * 6.283;
  const skew = (random() - 0.5) * 1.6;
  const wobble = 0.7 + random() * 0.9;
  const dunes = [];
  const count = 3 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    dunes.push({
      x: (random() - 0.5) * width * 0.7,
      z: (random() - 0.5) * depth * 0.7,
      r: 1.6 + random() * 2.6,
      h: (0.25 + random() * 0.55) * p.ripple * 2.2,
    });
  }
  const sand = new T.Color(p.sand);
  const shade = sand.clone().multiplyScalar(0.6);
  const heights = new Float32Array(pos.count);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const along = x * cx + z * cz;
    const across = -x * cz + z * cx;
    let h = p.ripple * (0.62 * Math.sin(along * freq + phase + skew * Math.sin(across * 0.55 + phase))
      + 0.38 * Math.sin(along * freq * 1.9 - phase * 1.7 + across * wobble));
    for (const d of dunes) {
      const q = ((x - d.x) * (x - d.x) + (z - d.z) * (z - d.z)) / (d.r * d.r);
      h += d.h * Math.exp(-2.2 * q);
    }
    heights[i] = h;
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heights[i]);
    const t = 0.25 + 0.75 * (hi > lo ? (heights[i] - lo) / (hi - lo) : 0.5);
    colors.push(shade.r + (sand.r - shade.r) * t,
      shade.g + (sand.g - shade.g) * t,
      shade.b + (sand.b - shade.b) * t);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  group.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })));
  return group;
}
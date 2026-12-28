// Independent authoring tests for assets/catalog/shoal and assets/catalog/bubbles.
// Covers: movement determinism, finite geometry, negative/out-of-range parameter
// errors, and analytic spatial bounds. Run from the repo root:
//   node --test assets/marine.test.js
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as ALL from 'three/webgpu';
import {random} from '../simulation.js';
import {installAssets} from './runtime.js';
import {publishedTypes} from './inspect.js';
import shoalFactory from './catalog/shoal.js';
import bubblesFactory from './catalog/bubbles.js';
import shoalMeta from './catalog/shoal.json' with {type: 'json'};
import bubblesMeta from './catalog/bubbles.json' with {type: 'json'};

// Build T from exactly the names engine.js publishes, so a factory that leans
// on a Node-only Three export fails here even though the wide test bundle passes.
const T = Object.fromEntries(publishedTypes().map(key => [key, ALL[key]]));
const make = (factory, meta) => installAssets({THREE: T, random},
  {[meta.id]: [meta.params, factory]}).make.bind(null, meta.id);
const makeShoal = make(shoalFactory, shoalMeta);
const makeBubbles = make(bubblesFactory, bubblesMeta);

const meshes = group => {
  const out = [];
  group.traverse(o => { if (o.isInstancedMesh) out.push(o); });
  return out;
};
// Snapshot every mutable buffer that the harness hashes, as plain arrays.
function snapshot(group) {
  const parts = [];
  group.traverse(o => {
    if (!o.geometry) return;
    const g = o.geometry;
    parts.push(Array.from(g.attributes.position.array));
    if (g.attributes.color) parts.push(Array.from(g.attributes.color.array));
    if (g.index) parts.push(Array.from(g.index.array));
    if (o.instanceMatrix) parts.push(Array.from(o.instanceMatrix.array));
    if (o.instanceColor) parts.push(Array.from(o.instanceColor.array));
    parts.push(Array.from(o.matrixWorld.elements));
    parts.push(o.material.opacity ?? -1);
    parts.push(Array.from(o.scale.toArray()));
  });
  return JSON.stringify(parts);
}
const translations = im => {
  const a = im.instanceMatrix.array, out = [];
  for (let i = 0; i < a.length; i += 16) out.push([a[i + 12], a[i + 13], a[i + 14]]);
  return out;
};
const scales = im => {
  const a = im.instanceMatrix.array, out = [];
  for (let i = 0; i < a.length; i += 16) {
    out.push(Math.hypot(a[i], a[i + 1], a[i + 2]));
  }
  return out;
};

test('shoal: identical seed and params give identical state across ticks', () => {
  for (const tick of [0, 37, 120, 5000]) {
    const a = makeShoal(42), b = makeShoal(42);
    a.userData.update(tick); b.userData.update(tick);
    assert.equal(snapshot(a), snapshot(b), 'tick ' + tick);
  }
});

test('shoal: animation is seekable and pure', () => {
  const fresh = makeShoal(42);
  const seeked = makeShoal(42);
  seeked.userData.update(60);
  seeked.userData.update(0);
  assert.equal(snapshot(seeked), snapshot(fresh), 'update(60) then update(0) must restore');
  const far = makeShoal(42);
  far.userData.update(5000);
  const again = makeShoal(42);
  again.userData.update(5000);
  again.userData.update(5000);
  assert.equal(snapshot(far), snapshot(again), 'repeated tick is pure');
  assert.notEqual(snapshot(far), snapshot(fresh), 'tick 5000 must differ from tick 0');
});

test('shoal: seed changes the school', () => {
  const a = makeShoal(42), b = makeShoal(43);
  a.userData.update(37); b.userData.update(37);
  assert.notEqual(snapshot(a), snapshot(b));
});

test('shoal: motion is non-trivial between nearby ticks', () => {
  const a = makeShoal(42), b = makeShoal(42);
  b.userData.update(30);
  const ta = translations(meshes(a)[0]), tb = translations(meshes(b)[0]);
  let moved = 0;
  for (let i = 0; i < ta.length; i++) {
    const d = Math.hypot(ta[i][0] - tb[i][0], ta[i][1] - tb[i][1], ta[i][2] - tb[i][2]);
    if (d > 1e-4) moved++;
  }
  assert.ok(moved > ta.length * 0.5, 'most fish must move over half a second');
});

test('shoal: tail stays attached to the peduncle at every tick', () => {
  const g = makeShoal(42);
  const [body, tail] = meshes(g);
  for (const tick of [0, 13, 60, 211, 999]) {
    g.userData.update(tick);
    const bm = body.instanceMatrix.array, tm = tail.instanceMatrix.array;
    for (let i = 0; i < shoalMeta.params.count[0]; i++) {
      // Tail origin must equal body matrix applied to (-0.45, 0, 0).
      const b = i * 16, t = i * 16;
      const ex = bm[b] * -0.45 + bm[b + 12];
      const ey = bm[b + 1] * -0.45 + bm[b + 13];
      const ez = bm[b + 2] * -0.45 + bm[b + 14];
      const got = [tm[t + 12], tm[t + 13], tm[t + 14]];
      for (let k = 0; k < 3; k++) {
        assert.ok(Math.abs(got[k] - [ex, ey, ez][k]) < 1e-5,
          'tail detached at tick ' + tick + ' fish ' + i);
      }
    }
  }
});

test('bubbles: identical seed and params give identical state across ticks', () => {
  for (const tick of [0, 41, 300, 7777]) {
    const a = makeBubbles(7), b = makeBubbles(7);
    a.userData.update(tick); b.userData.update(tick);
    assert.equal(snapshot(a), snapshot(b), 'tick ' + tick);
  }
});

test('bubbles: animation is seekable, pure and seed-dependent', () => {
  const fresh = makeBubbles(7);
  const seeked = makeBubbles(7);
  seeked.userData.update(123);
  seeked.userData.update(0);
  assert.equal(snapshot(seeked), snapshot(fresh));
  assert.notEqual(snapshot(makeBubbles(7, {count: 40})), snapshot(makeBubbles(8, {count: 40})));
});

test('bubbles: fade envelope keeps wrap ends dark and mid column bright', () => {
  const g = makeBubbles(42);
  g.userData.update(200);
  const mesh = meshes(g)[0];
  const col = mesh.instanceColor.array;
  const pos = mesh.instanceMatrix.array;
  const H = bubblesMeta.params.height[0];
  let darkEnds = 0, brightMiddle = 0;
  for (let i = 0; i < col.length / 3; i++) {
    const y = pos[i * 16 + 13];
    const yf = (y + H / 2) / H;
    const lum = Math.max(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
    if (yf < 0.04 || yf > 0.975) { if (lum < 0.25) darkEnds++; }
    else if (yf > 0.2 && yf < 0.8) { if (lum > 0.55) brightMiddle++; }
  }
  assert.ok(darkEnds > 2, 'bubbles near the wrap ends must fade out');
  assert.ok(brightMiddle > 10, 'mid-column bubbles must be lit');
});

test('both: geometry stays finite at defaults, extremes and odd parameters', () => {
  const cases = [
    [{}, 42],
    [{count: 6, speed: 0.2, spread: 0.5, size: 0.5, wag: 0, plankton: 4}, 0],
    [{count: 90, speed: 3, spread: 2.5, size: 1.8, wag: 1.2, plankton: 120}, 4294967295],
    [{count: 32, speed: 1.7, spread: 1.3, size: 1.15, wag: 0.35, plankton: 56}, 123456789],
  ];
  for (const [params, seed] of cases) {
    const g = makeShoal(seed, params);
    for (const tick of [0, 55, 400]) {
      g.userData.update(tick);
      g.traverse(o => {
        if (!o.geometry) return;
        for (const attr of Object.values(o.geometry.attributes)) {
          for (const v of attr.array) assert.ok(Number.isFinite(v), 'shoal nonfinite');
        }
        if (o.instanceMatrix) for (const v of o.instanceMatrix.array) assert.ok(Number.isFinite(v));
        if (o.instanceColor) for (const v of o.instanceColor.array) assert.ok(Number.isFinite(v));
      });
    }
  }
  const bcases = [
    [{}, 42],
    [{count: 10, height: 1.6, spread: 0.15, speed: 0.2, size: 0.5, wobble: 0}, 1],
    [{count: 240, height: 5, spread: 1.3, speed: 3, size: 2, wobble: 1}, 4294967295],
  ];
  for (const [params, seed] of bcases) {
    const g = makeBubbles(seed, params);
    for (const tick of [0, 88, 900]) {
      g.userData.update(tick);
      g.traverse(o => {
        if (!o.geometry) return;
        for (const attr of Object.values(o.geometry.attributes)) {
          for (const v of attr.array) assert.ok(Number.isFinite(v), 'bubbles nonfinite');
        }
        if (o.instanceMatrix) for (const v of o.instanceMatrix.array) assert.ok(Number.isFinite(v));
        if (o.instanceColor) for (const v of o.instanceColor.array) assert.ok(Number.isFinite(v));
      });
    }
  }
});

test('both: negative, out-of-range and malformed parameters throw with the key name', () => {
  for (const [meta, makeFn] of [[shoalMeta, makeShoal], [bubblesMeta, makeBubbles]]) {
    for (const [key, rule] of Object.entries(meta.params)) {
      if (typeof rule === 'string') {
        for (const bad of ['#abc', 'not a color', '', 42, null, '#gggggg']) {
          assert.throws(() => makeFn(42, {[key]: bad}), new RegExp(key),
            meta.id + '.' + key + ' must reject ' + String(bad));
        }
        continue;
      }
      const [def, min, max, step] = rule;
      const bads = [min - 1, min - step, -1, -0.0001, max + 1, max + step,
        min + step / 2, NaN, Infinity, '3', null, {}];
      for (const bad of bads) {
        assert.throws(() => makeFn(42, {[key]: bad}), new RegExp(key),
          meta.id + '.' + key + ' must reject ' + String(bad));
      }
      // The default itself must always be accepted.
      assert.doesNotThrow(() => makeFn(42, {[key]: def}));
    }
    assert.throws(() => makeFn(42, {bogus: 3}), /unknown/);
    assert.throws(() => makeFn(-1), /seed/i);
    assert.throws(() => makeFn(1.5), /seed/i);
  }
});

test('shoal: every fish stays inside the analytic bound at worst-case settings', () => {
  const spread = 2.5, size = 1.8;
  const g = makeShoal(42, {spread, size, speed: 3, wag: 1.2, count: 90});
  // route <= spread*(0.95+0.22) x, spread*1.0 z, spread*0.62+0.12 y;
  // lane <= 0.68*spread*1.3 (0.88*spread, 0.72*spread y); drift <= 0.12*spread;
  // fish half length 0.58 * 0.6 * size * 1.32 (max per-fish scale).
  const halfLen = 0.58 * 0.6 * size * 1.32;
  const boundX = spread * (1.17 + 0.88 + 0.12) + halfLen;
  const boundZ = spread * (1.0 + 0.88 + 0.12) + halfLen;
  const boundY = spread * (0.62 + 0.72 + 0.10) + 0.12 + halfLen;
  for (const tick of [0, 61, 240, 1500]) {
    g.userData.update(tick);
    for (const [x, y, z] of translations(meshes(g)[0])) {
      assert.ok(Math.abs(x) <= boundX, 'x bound at ' + tick + ': ' + x);
      assert.ok(Math.abs(y) <= boundY, 'y bound at ' + tick + ': ' + y);
      assert.ok(Math.abs(z) <= boundZ, 'z bound at ' + tick + ': ' + z);
    }
    const motes = g.children[2];
    assert.ok(motes.isInstancedMesh && motes.count === shoalMeta.params.plankton[0]);
    for (const [x, y, z] of translations(motes)) {
      assert.ok(Math.abs(x) <= 2.8 && y >= -1.71 && y <= 1.71
        && Math.abs(z) <= 2.8, 'mote escaped the ambient box at tick ' + tick);
    }
    for (const s of scales(motes)) {
      assert.ok(s > 0.03 && s < 0.15, 'mote scale outside the intended range: ' + s);
    }
  }
});

test('bubbles: column height and radius hold at worst-case settings', () => {
  const H = 5, spread = 1.3, wobble = 1, size = 2;
  const g = makeBubbles(42, {height: H, spread, wobble, size, speed: 3, count: 240});
  const maxR = 0.18 * size * 1.4; // largest bubble radius incl. height stretch
  for (const tick of [0, 97, 800, 4000]) {
    g.userData.update(tick);
    const mesh = meshes(g)[0];
    const a = mesh.instanceMatrix.array;
    for (let i = 0; i < a.length / 16; i++) {
      const x = a[i * 16 + 12], y = a[i * 16 + 13], z = a[i * 16 + 14];
      assert.ok(y >= -H / 2 - maxR && y <= H / 2 + maxR, 'y outside column at ' + tick);
      assert.ok(Math.abs(x) <= spread + 0.2 * wobble + maxR, 'x outside column at ' + tick);
      assert.ok(Math.abs(z) <= spread * 0.82 + 0.2 * wobble + maxR, 'z outside column at ' + tick);
    }
    // Vent stays at the base of the column.
    let vent = null;
    g.traverse(o => { if (o.isMesh && !o.isInstancedMesh) vent = o; });
    assert.ok(vent.position.y < 0 && vent.scale.x > 0);
  }
});

test('both: factories return an unparented group and touch no scene objects', () => {
  const s = makeShoal(42);
  assert.ok(s.isGroup && s.parent === null);
  const kinds = s.children.map(c => c.isInstancedMesh ? 'InstancedMesh' : c.type).sort();
  assert.deepEqual(kinds, ['InstancedMesh', 'InstancedMesh', 'InstancedMesh'].sort());
  const b = makeBubbles(42);
  assert.ok(b.isGroup && b.parent === null);
  assert.deepEqual(b.children.map(c => c.isInstancedMesh ? 'InstancedMesh' : c.type).sort(),
    ['InstancedMesh', 'Mesh'].sort());
});

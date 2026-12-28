// Independent authoring tests for assets/catalog/sand-bed and assets/catalog/light-shafts.
// Covers: seed variance, determinism, param semantics (footprint, relief, shaft count,
// tilt spread), seekable animation and parameter rejection. Run from the repo root:
//   node --test assets/shelf.test.js
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as ALL from 'three/webgpu';
import {wgslFn, uv, uniform, reflector} from 'three/tsl';
import {random} from '../simulation.js';
import {installAssets} from '../assets/runtime.js';
import {publishedTypes} from '../assets/inspect.js';
import sandFactory from '../assets/catalog/sand-bed.js';
import shaftsFactory from '../assets/catalog/light-shafts.js';
import sandMeta from '../assets/catalog/sand-bed.json' with {type: 'json'};
import shaftsMeta from '../assets/catalog/light-shafts.json' with {type: 'json'};

// Build T from exactly the names engine.js publishes so a Node-only export fails here.
// Shader-category assets additionally receive the node exports that shader-engine.js
// adds in the browser, mirroring inspect.js sample().
const T = Object.fromEntries(publishedTypes().map(key => [key, ALL[key]]));
const TS = {...T, MeshBasicNodeMaterial: ALL.MeshBasicNodeMaterial, wgslFn, uv, uniform, reflector};
const make = (factory, meta, surface = T) => installAssets({THREE: surface, random},
  {[meta.id]: [meta.params, factory]}).make.bind(null, meta.id);
const makeSand = make(sandFactory, sandMeta);
const makeShafts = make(shaftsFactory, shaftsMeta, TS);

function snapshot(group) {
  const parts = [];
  group.traverse(o => {
    if (!o.geometry) return;
    const g = o.geometry;
    parts.push(Array.from(g.attributes.position.array));
    if (g.attributes.uv) parts.push(Array.from(g.attributes.uv.array));
    if (g.index) parts.push(Array.from(g.index.array));
    parts.push(Array.from(o.matrixWorld.elements));
    parts.push(o.scale.toArray());
    for (const m of [].concat(o.material)) {
      const values = [];
      m.colorNode?.traverse?.(n => {
        if (n.isUniformNode && typeof n.value === 'number') values.push(n.value);
      });
      parts.push(values);
    }
  });
  return JSON.stringify(parts);
}
const size = group => {
  group.updateMatrixWorld(true);
  return new ALL.Box3().setFromObject(group).getSize(new ALL.Vector3());
};

test('sand-bed: width sets the footprint and ripple deepens the relief', () => {
  assert.ok(Math.abs(size(makeSand(42, {width: 24})).x - 24) < 0.01);
  assert.ok(Math.abs(size(makeSand(42, {width: 8})).x - 8) < 0.01);
  const flat = size(makeSand(42, {ripple: 0.04})).y;
  const deep = size(makeSand(42, {ripple: 0.4})).y;
  assert.ok(deep > flat * 3, 'ripple must deepen the relief');
});

test('sand-bed: deterministic and seed-variable', () => {
  assert.equal(snapshot(makeSand(7)), snapshot(makeSand(7)));
  assert.notEqual(snapshot(makeSand(7)), snapshot(makeSand(8)));
});

test('light-shafts: shafts count meshes and tilt widens the spread', () => {
  const three = makeShafts(42, {shafts: 3, tilt: 0});
  let n3 = 0;
  three.traverse(o => { if (o.isMesh) n3++; });
  assert.equal(n3, 3);
  const flat = makeShafts(42, {shafts: 5, tilt: 0});
  const lean = makeShafts(42, {shafts: 5, tilt: 36});
  assert.ok(size(lean).x > size(flat).x * 1.4, 'tilted beams must spread wider');
});

test('light-shafts: animation is seekable, pure and tick-dependent', () => {
  const fresh = makeShafts(42);
  const seeked = makeShafts(42);
  seeked.userData.update(60);
  seeked.userData.update(0);
  assert.equal(snapshot(seeked), snapshot(fresh));
  const far = makeShafts(42);
  far.userData.update(240);
  assert.notEqual(snapshot(far), snapshot(fresh));
  assert.equal(snapshot(makeShafts(42)), snapshot(makeShafts(42)));
  assert.notEqual(snapshot(makeShafts(42)), snapshot(makeShafts(43)));
});

test('both: geometry stays finite at defaults and extremes', () => {
  const sandCases = [[{}, 42], [{width: 8, ripple: 0.04}, 0], [{width: 24, ripple: 0.4}, 4294967295]];
  const shaftCases = [[{}, 42],
    [{shafts: 3, tilt: 0, samples: 3, feather: 0.05, speed: 0.1}, 1],
    [{shafts: 8, tilt: 36, samples: 48, feather: 0.85, speed: 1.6}, 4294967295]];
  for (const [makeFn, cases] of [[makeSand, sandCases], [makeShafts, shaftCases]]) {
    for (const [params, seed] of cases) {
      makeFn(seed, params).traverse(o => {
        if (!o.geometry) return;
        for (const attr of Object.values(o.geometry.attributes))
          for (const v of attr.array) assert.ok(Number.isFinite(v));
      });
    }
  }
});

test('both: malformed parameters throw with the key name', () => {
  for (const [meta, makeFn] of [[sandMeta, makeSand], [shaftsMeta, makeShafts]]) {
    for (const [key, rule] of Object.entries(meta.params)) {
      if (typeof rule === 'string') {
        for (const bad of ['#abc', 'not a color', 42, null])
          assert.throws(() => makeFn(42, {[key]: bad}), new RegExp(key));
        continue;
      }
      const [def, min, max, step] = rule;
      for (const bad of [min - step, max + step, min + step / 2, NaN, Infinity, '3'])
        assert.throws(() => makeFn(42, {[key]: bad}), new RegExp(key));
      assert.doesNotThrow(() => makeFn(42, {[key]: def}));
    }
    assert.throws(() => makeFn(42, {bogus: 3}), /unknown/);
  }
});

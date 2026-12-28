import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {random} from '../simulation.js';
import {createHash} from 'node:crypto';
import chalet from '../assets/catalog/chalet.js';

const defaults = {width:4, depth:3.4, roof:1.6, snow:0.6, overhang:0.5,
  walls:'#8a5a33', roofCol:'#463026', glow:'#ffb45e'};
const mk = (over={}) => Object.freeze({...defaults, ...over});
const build = (seed, over) => chalet(THREE, random(seed), mk(over));

// world-space bounding box handling both Mesh and InstancedMesh (per-instance)
function objBounds(o) {
  const gm = o.geometry; gm.computeBoundingBox();
  if (!o.isInstancedMesh) return gm.boundingBox.clone().applyMatrix4(o.matrixWorld);
  const box = new THREE.Box3(), m = new THREE.Matrix4();
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, m);
    box.union(gm.boundingBox.clone().applyMatrix4(m).applyMatrix4(o.matrixWorld));
  }
  return box;
}
function bounds(group) {
  group.updateWorldMatrix(true, true);
  const box = new THREE.Box3(); let any = false;
  group.traverseVisible(o => { if (!o.geometry) return; const b = objBounds(o); if (!b.isEmpty()) { box.union(b); any = true; } });
  return any ? box : null;
}
function finite(group) {
  let ok = true;
  group.traverse(o => {
    for (const n of o.matrixWorld.elements) if (!Number.isFinite(n)) ok = false;
    const a = o.geometry?.attributes?.position?.array;
    if (a) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) ok = false;
    if (o.isInstancedMesh) for (const n of o.instanceMatrix.array) if (!Number.isFinite(n)) ok = false;
  });
  return ok;
}
function digest(group) {
  const parts = [];
  group.updateWorldMatrix(true, true);
  group.traverse(o => {
    parts.push(...o.matrixWorld.elements.map(n => n.toFixed(6)));
    const a = o.geometry?.attributes?.position?.array;
    if (a) for (let i = 0; i < a.length; i++) parts.push(a[i].toFixed(6));
    if (o.isInstancedMesh) for (const n of o.instanceMatrix.array) parts.push(n.toFixed(6));
  });
  return createHash('sha256').update(parts.join(',')).digest('hex');
}
function counts(group) {
  const geos = new Set(); let draws = 0;
  group.traverse(o => { if (o.geometry) { geos.add(o.geometry); draws++; } });
  return {uniqueGeos: geos.size, draws};
}

test('ridge is joined and snow rests on roof across all extreme combinations', () => {
  for(const width of [2.5,7]) for(const roof of [0.8,2.8])
    for(const overhang of [0.2,0.9]) for(const snow of [0,1]){
      const g=build(42,{width,roof,overhang,snow});
      const layer=g.getObjectByName('roof').geometry.attributes.position;
      const top=g.getObjectByName('snow')?.geometry.attributes.position;
      assert.equal(Boolean(top),Boolean(snow));
      const xs=[...new Set(Array.from({length:layer.count},(_,i)=>layer.getX(i)))].sort((a,b)=>a-b);
      assert.equal(xs.length,3);
      assert.equal(xs[1],0);
      const heights=(p,x)=>Array.from({length:p.count},(_,i)=>i)
        .filter(i=>p.getX(i)===x).map(i=>p.getY(i));
      const peak=Math.min(...heights(layer,0));
      for(const x of xs){
        const ys=heights(layer,x);
        assert.ok(Math.abs(peak-Math.min(...ys)-Math.abs(x)*2*roof/width)<1e-5);
        if(top) assert.ok(Math.abs(Math.min(...heights(top,x))-Math.max(...ys))<1e-5);
      }
    }
});

test('geometry is valid and grounded at the parameter limits', () => {
  const cases = [{}, {width:2.5}, {width:7}, {depth:2.5}, {depth:6}, {roof:0.8}, {roof:2.8},
    {snow:0}, {snow:1}, {overhang:0.2}, {overhang:0.9},
    {width:2.5, depth:2.5, roof:0.8, snow:0, overhang:0.2},
    {width:7, depth:6, roof:2.8, snow:1, overhang:0.9}];
  for (const over of cases) {
    const g = build(42, over);
    assert.equal(g.isGroup, true, 'returns a Group for ' + JSON.stringify(over));
    assert.equal(g.parent, null, 'group is not attached to a scene');
    assert.equal(finite(g), true, 'all transforms/vertices finite for ' + JSON.stringify(over));
    const b = bounds(g);
    assert.ok(b, 'has visible geometry for ' + JSON.stringify(over));
    assert.ok(Math.abs(b.min.y) < 1e-6, 'base sits on Y=0 (min.y=' + b.min.y.toFixed(4) + ') for ' + JSON.stringify(over));
    assert.ok(b.max.y > 1, 'has height for ' + JSON.stringify(over));
    assert.ok(b.max.x > b.min.x && b.max.z > b.min.z, 'positive extents for ' + JSON.stringify(over));
  }
});

test('is deterministic per seed and varies with seed', () => {
  assert.equal(digest(build(42)), digest(build(42)), 'same seed+params reproduce exactly');
  assert.equal(digest(build(7, {snow:0.9})), digest(build(7, {snow:0.9})), 'repeat with snow');
  assert.notEqual(digest(build(42)), digest(build(43)), 'different seed changes the seeded snow detail');
  assert.notEqual(digest(build(42)), digest(build(42, {width:6})), 'different params change the result');
});

test('default dimensions: grounded, sized, front faces +Z', () => {
  const g = build(42);
  const b = bounds(g);
  assert.ok(Math.abs(b.min.y) < 1e-6, 'grounded at Y=0');
  const width = b.max.x - b.min.x;
  assert.ok(width > 4 && width < 6, 'width spans walls+overhang (~5), got ' + width.toFixed(2));
  assert.ok(Math.abs((b.max.x + b.min.x) / 2) < 0.2, 'centered on X');
  assert.ok(b.max.y > 3.5 && b.max.y < 4.8, 'ridge+chimney height, got ' + b.max.y.toFixed(2));
  // front (+Z) carries the door/window/balcony detail: several parts project past the front wall
  let front = 0;
  g.traverseVisible(o => { if (!o.geometry) return; const c = objBounds(o).getCenter(new THREE.Vector3()); if (c.z > defaults.depth/2 + 0.05) front++; });
  assert.ok(front >= 3, 'front (+Z) detail present, found ' + front + ' projecting parts');
  assert.ok(b.max.z > -b.min.z, 'front projects deeper than the back (faces +Z)');
});

test('width control visibly changes the silhouette', () => {
  const narrow = bounds(build(42, {width:2.5})), wide = bounds(build(42, {width:7}));
  assert.ok((wide.max.x - wide.min.x) > (narrow.max.x - narrow.min.x) + 2, 'wider width => wider building');
});

test('efficient geometry: shared resources and limited draw calls', () => {
  const {uniqueGeos, draws} = counts(build(42));
  assert.ok(uniqueGeos <= 10, 'shared unit geometries keep the unique count low, got ' + uniqueGeos);
  assert.ok(draws <= 36, 'limited draw calls, got ' + draws);
  const a = build(1), c = build(1);
  assert.notEqual(a, c, 'each call returns a fresh group');
});

import assert from 'node:assert/strict';
import { clock, scatter } from './simulation.js';
const points = seed => scatter(seed, 100, [-2,0,1], [1,3,4]);
assert.deepEqual(points(42), points(42));
assert.notDeepEqual(points(42), points(43));
assert(points(42).every(p => p.every((n,i) => n >= [-2,0,1][i] && n < [1,3,4][i])));
const run = (hz, replay) => {
  let x = 0;
  const sim = clock((dt, keys) => x += (keys.has('KeyA') ? 2 : -1) * dt, replay);
  for (let i = 0; i < hz * 3; i++) sim.advance(1 / hz, !replay && i < hz * 2 ? ['KeyA'] : []);
  assert.equal(sim.trace.length, 180);
  return {x, trace:sim.trace};
};
const recorded = run(60);
for (const hz of [24,30,59,120,144]) assert.deepEqual(run(hz, recorded.trace), recorded);

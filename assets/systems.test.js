import test from 'node:test';
import assert from 'node:assert/strict';
import {systems} from './systems.js';
import {sail} from './voyage.js';

test('systems preserve event order, seed streams, saves and reset without duplicate listeners',()=>{
  const parts=systems(19),events=[];
  const a=parts.use('pickup',{initial:{keys:0},validate:s=>Number.isInteger(s?.keys),
    step(api){api.emit('key',++api.state.keys)},dispose(){events.push('end')}});
  parts.use('objective',{event(api,e){events.push(e.type);if(e.type==='key')api.emit('changed',true)}});
  const n=a.random();
  parts.step(1/60,{},0);
  const save=parts.snapshot(),next=a.random();
  parts.step(1/60,{},1);
  assert.deepEqual(events,['key','changed','key']);
  assert.throws(()=>parts.restore({...save,parts:{...save.parts,objective:{}}}));
  assert.equal(a.state.keys,2);
  parts.restore(JSON.parse(JSON.stringify(save)));
  assert.equal(a.state.keys,1);assert.equal(a.random(),next);
  parts.reset();assert.equal(a.random(),n);
  assert.equal(a.state.keys,0);
  parts.dispose();parts.dispose();
  assert.equal(events.filter(e=>e==='end').length,1);
});
test('sail integrates a free ship outside the starter boundaries',()=>{
  const pose={yaw:0,x:0,z:0,speed:0};
  assert.ok(sail(pose,{forward:1,steer:0,right:0},1/60).z<0);
  assert.equal(pose.z,0);
});

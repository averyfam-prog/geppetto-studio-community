import test from 'node:test';
import assert from 'node:assert/strict';
import {particles} from './particles.js';

test('seed repeats after reset and volume follows a teleport',()=>{
  const p=particles('rain',{count:10,width:6,seed:2});
  p.step(.1);
  const a=p.mesh.instanceMatrix.array.slice();
  p.step(.1,{x:-100},3);
  for(let i=12;i<a.length;i+=16)assert.ok(Math.abs(p.mesh.instanceMatrix.array[i]+100)<=3);
  p.reset();p.step(.1);assert.deepEqual(p.mesh.instanceMatrix.array,a);
  p.intensity(.5);assert.equal(p.step(0),5);
  p.intensity(0);assert.equal(p.step(.1),0);
  p.dispose();
});
test('pooled bursts retire and clear',()=>{
  const p=particles('spray',{count:4,life:.2});
  p.emit({x:1,y:0,z:2},9);
  assert.equal(p.step(.1),4);
  assert.equal(p.step(.1),0);
  p.dispose();
  assert.throws(()=>particles('dust',{count:1e8}),/count/);
});

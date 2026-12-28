import test from 'node:test';
import assert from 'node:assert/strict';
import {npc} from './npc.js';
const tick=(agent,n,input)=>{for(let i=0;i<n;i++)agent.step(1/60,input);return agent.snapshot();};

test('a finite patrol finishes, reset reproduces it, looping patrol continues',()=>{
  const route=[{x:4,z:0},{x:4,z:-4}],a=npc({route,loop:false});
  const end=tick(a,600);
  assert.equal(end.mode,'idle');assert.equal(end.index,2);
  assert.ok(Math.hypot(end.x-4,end.z+4)<.4);
  a.reset();assert.deepEqual(tick(a,600),end);
  assert.equal(tick(npc({route}),600).mode,'patrol');
});
test('visibility, FOV, range and last seen memory gate target tracking',()=>{
  const a=npc({memory:.5,fov:Math.PI/2,sense:6}),target={x:0,z:-4};
  for(const input of [{target,visible:()=>false},{target:{x:5,z:0}},{target:{x:0,z:-7}}])
    assert.equal(tick(a,1,input).mode,'idle');
  assert.equal(tick(a,3,{target}).mode,'follow');
  const saved=a.snapshot(),end=tick(a,20);
  assert.equal(end.mode,'follow');assert.ok(end.z<0);
  a.restore(JSON.parse(JSON.stringify(saved)));assert.deepEqual(tick(a,20),end);
  assert.equal(tick(a,20).mode,'idle');
  assert.throws(()=>a.restore({...end,index:-1}),/index/);
  assert.throws(()=>a.step(.5),/dt/);
});
test('flee, ignore and separation are independent of controls',()=>{
  const target={x:0,z:2};
  assert.ok(tick(npc({reaction:'flee'}),40,{target}).z<0);
  assert.equal(tick(npc({reaction:'ignore'}),40,{target}).z,0);
  assert.ok(tick(npc(),20,{neighbors:[{x:0,z:.2}]}).z<0);
  assert.throws(()=>npc({route:[{}]}),/finite/);
});

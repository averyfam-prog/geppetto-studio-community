import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaces,relief} from './environment.js';
import {motor} from './drive/motion.js';

test('road preserves original dynamics, ice coasts and slides, sand resists',()=>{
  function trial(id){
    const m=motor('buggy',{height:()=>0,materialAt:id&&surfaces({select:()=>id})});
    Object.assign(m.state,{speed:12,side:2});
    for(let i=0;i<12;i++)m.step({gas:-1});
    const {speed,side}=m.state;
    return [speed,side];
  }
  assert.deepEqual(trial(),trial('road'));
  assert.ok(trial('ice')[0]>trial('road')[0]);
  assert.ok(trial('ice')[1]>trial('sand')[1]);
  const at=surfaces({materials:{mud:{drag:3}},select:x=>x>0?'mud':'bad'});
  assert.equal(at(1,0).drag,3);
  assert.throws(()=>at(0,0),/Unknown/);
  assert.throws(()=>surfaces({materials:{ice:{traction:-1}}}),/traction/);
});
test('offset relief is clipped, idempotent and synchronized with triangles',()=>{
  const p=relief({x:10,size:8,cells:8,height:(x,z)=>x+z,limit:.5});
  assert.equal(p.stamp(0,0),0);
  assert.equal(p.stamp(10,0,{amount:1,length:2}),3);
  assert.equal(p.stamp(10,0),0);
  assert.equal(p.sample(10,0).height,9.5);
  assert.equal(p.sample(10.25,.25).depth,.375);
  assert.equal(p.sample(14,4).height,18);
  assert.equal(p.sample(15,4),null);
  assert.ok(p.sync());assert.ok(!p.sync());
  assert.equal(p.mesh.geometry.attributes.position.getY(40),9.5);
  p.reset();assert.equal(p.sample(10,0).depth,0);
  p.dispose();
  assert.throws(()=>relief({cells:1024}),/cells/);
});

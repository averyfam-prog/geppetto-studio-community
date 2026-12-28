import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three/webgpu';
import {player} from './character.js';
import {physics} from './physics.js';

test('biped reaches down, walks holding overhead, winds up and releases forward',()=>{
  const p=player({character:{meshMode:'adventure',style:'explorer',height:2,reach:1.12}});
  const hand=()=>p.joints.leftHand.getWorldPosition(new Vector3()).sub(p.group.position);
  const pose=(name,progress,extra={})=>p.step(1/60,{action:{name,progress},...extra});
  const start=hand();
  for(let i=0;i<=16;i++)pose('pickup',i/46,{crouch:true});
  assert.ok(hand().y<start.y&&hand().z<start.z);
  for(let i=17;i<=46;i++)pose('pickup',i/46);
  assert.ok(hand().y>2);
  for(let i=0;i<45;i++)pose('carry',0,{forward:1});
  assert.ok(p.group.position.z<-.9&&hand().y>1.9);
  const carry=hand();
  pose('throw',.4);
  assert.ok(hand().z>carry.z);
  pose('throw',24/38);
  assert.ok(hand().z<carry.z);
  assert.throws(()=>pose('throw',1.1));
  assert.throws(()=>pose('missing',0));
  p.dispose();
});

test('player can pass through a removed obstruction',()=>{
  const p=player();
  p.setSolids([{x:0,z:-1,w:3,d:.5,top:2}]);
  const walk=()=>{for(let i=0;i<60;i++)p.step(1/60,{forward:1});};
  walk();
  assert.ok(p.group.position.z>-.5);
  p.setSolids([]);
  walk();
  assert.ok(p.group.position.z< -1);
  p.dispose();
});

test('held object bypasses contact until released and keeps its identity',()=>{
  const sim=physics();
  const b=sim.add({id:'box',y:2,material:'iron'});
  b.carried=true;
  sim.step();
  assert.equal(b.y,2);
  b.carried=false;
  b.velocity=[0,0,-4];
  sim.step();
  assert.equal(sim.bodies.get(b.id),b);
  assert.ok(b.z<0&&b.y<2);
});

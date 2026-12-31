import test from 'node:test';
import assert from 'node:assert/strict';
import {encounter,intercept,turnToward} from './encounter.js';

test('held attack, wrong direction and retreat cannot bypass a guarded duel',()=>{
  const d=encounter({hits:2,health:2,windup:.1,recovery:.2});
  const run=(input,n=7)=>{while(n--)d.step(1/60,input);return d.state;};
  assert.equal(run({contact:true},60).phase,'lost');
  d.reset();assert.equal(run({guard:true,facing:false}).health,1);
  d.reset();assert.equal(run({guard:true}).blocks,1);
  assert.equal(run({contact:true},10).hp,1);
  run({near:false});assert.equal(d.state.phase,'ready');
  run({guard:true});assert.equal(run({contact:true},1).phase,'won');
  d.reset();assert.equal(d.state.health,2);
});
test('lead resolves moving targets and turret turns across seam',()=>{
  const r=intercept({x:0,z:0},{x:0,z:40,vz:10},30);
  assert.equal(r.time,2);assert.equal(r.z,60);
  assert.ok(Math.abs(turnToward(3.13,-3.13,.05)+3.13)<1e-6);
});

test('timely parries eliminate chip damage and sustained guard only reduces it',()=>{
  const fight=encounter({health:2,windup:.1,guardReduction:.75,parryWindow:.04});
  fight.step(.08);fight.step(.03,{guard:true});
  assert.equal(fight.state.event,'parry');assert.equal(fight.state.health,2);
  fight.reset();fight.step(.11,{guard:true});assert.equal(fight.state.health,1.75);
  fight.reset();fight.step(.08);fight.step(.03,{guard:true,facing:false});
  assert.equal(fight.state.health,1);assert.equal(fight.state.event,'hurt');
  assert.throws(()=>encounter({guardReduction:2}));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {clock} from '../simulation.js';
import {actionSet} from './actions.js';

test('actions merge sources once, respect disabled and blocked controls and replay',()=>{
  const actions=actionSet(),calls=[];
  let available=true;
  actions.define('fire',{label:'Fire',keyboard:'Space',controller:0,execute:t=>calls.push(t),available:()=>available});
  const run=trace=>clock((_,keys,tick)=>actions.dispatch(keys,tick),trace);
  const sim=run();
  const step=(codes=[],pressed=false,paused=false)=>sim.step(actions.sample(new Set(codes),[{buttons:[{pressed}]}],paused));
  actions.queue('fire');
  step(['Space'],true);step(['Space']);step();step([],true);step();
  available=false;step(['Space']);available=true;step();
  actions.remap('fire',{keyboard:'KeyF'});
  step(['Space']);step(['KeyF']);step();step(['KeyF'],false,true);
  assert.deepEqual(calls,[0,3,8]);
  calls.length=0;
  const replay=run(sim.trace);
  while(replay.step()){}
  assert.deepEqual(calls,[0,3,8]);
});

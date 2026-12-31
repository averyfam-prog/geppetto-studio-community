import test from 'node:test';
import assert from 'node:assert/strict';
import {clock} from '../simulation.js';
import {actionSet,keymap} from './actions.js';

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

test('project key aliases and swaps preserve logical actions, replay and touch',()=>{
  const layout=keymap({KeyF:['KeyG','KeyH'],KeyG:['KeyF'],Space:['Enter']});
  assert.deepEqual([...layout.read(new Set(['KeyG','KeyH','KeyF','Space','ArrowLeft']))],['KeyF','KeyG','ArrowLeft']);
  assert.equal(layout.hint('KeyF'),'G / H');
  assert.equal(layout.hint('KeyJ'),'J');
  const actions=actionSet(layout);
  actions.define('use',{label:'Use',keyboard:'Space',execute(){}});
  assert.equal(actions.list()[0].shortcut,'Enter');
  assert.deepEqual([...actions.sample(layout.read(new Set(['Enter'])))],['Space','action:use']);
  actions.queue('use');
  assert.deepEqual([...actions.sample(new Set())],['action:use']);
  for(const bad of [null,[],{KeyA:[]},{KeyA:['action:use']},{KeyA:['KeyB'],KeyC:['KeyB']}])
    assert.throws(()=>keymap(bad));
});

test('project action overrides update help, touch, button and keyboard together',()=>{
  const a=actionSet(keymap(),{use:{keyboard:'KeyX',controller:3,touch:false,label:'Open'}});
  a.define('use',{label:'Use',keyboard:'Space',controller:0,execute(){}});
  assert.equal(a.list()[0].shortcut,'X');assert.equal(a.list()[0].label,'Open');
  assert.equal(a.list()[0].touch,false);
  assert.ok(!a.sample(new Set(['Space'])).has('action:use'));
  assert.ok(a.sample(new Set(),[{buttons:[null,null,null,{pressed:true}]}]).has('action:use'));
  assert.throws(()=>a.remap('use',{controller:-1}));
  assert.throws(()=>actionSet(keymap(),{use:{touch:1}}));
});

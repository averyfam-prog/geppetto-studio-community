import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScenario} from './scenario.mjs';
import {checkMatch,runFolder} from './visual.mjs';

test('visual comparisons enforce project run IDs, a usable baseline and viewport limits',()=>{
  for(const id of ['../run-ABC123','run-ABC123/.','run-ABC123.png'])
    assert.throws(()=>runFolder('unused',id),/run ID/);
  const runId='run-ABC123';
  for(const pixels of [{runId:'../../other'},{runId,region:[0,0,0,3]},
    {runId,region:[380,0,11,1]},{runId,tolerance:256}]){
    assert.throws(()=>parseScenario({mobile:true,steps:[{pixels}]}));
  }
  assert.throws(()=>parseScenario({steps:[{inspect:true,expect:[{field:'pixels.changed',op:'eq',value:0}]}]}),/reference/);
  parseScenario({mobile:true,steps:[{inspect:true,pixels:{runId,region:[0,0,390,844]}}]});
});

test('visual references require the same trajectory and measured clock',()=>{
  const viewport={width:1100,height:640},observed={seed:42,tick:1,zone:'a'};
  const spec={steps:[{keys:['KeyA'],ticks:1}]};
  const prior={spec,report:{viewport,steps:[{observed}]}};
  checkMatch(prior,{steps:[{...spec.steps[0],inspect:true}]},0,viewport,observed);
  for(const diff of [{tick:2},{seed:0},{zone:'b'}])
    assert.throws(()=>checkMatch(prior,spec,0,viewport,{...observed,...diff}),/same viewport/);
  assert.throws(()=>checkMatch(prior,spec,0,{width:390,height:844},observed));
  assert.throws(()=>checkMatch(prior,{steps:[{ticks:1}]},0,viewport,observed));
});

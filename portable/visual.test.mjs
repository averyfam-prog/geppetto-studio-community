import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScenario} from './scenario.mjs';
import {checkMatch,runFolder,scenarioViewport} from './visual.mjs';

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

test('desktop captures preserve legacy taps and replay coordinates',()=>{
  const normal={steps:[{capture:true}]};
  assert.deepEqual(scenarioViewport(normal),{width:1536,height:864});
  assert.deepEqual(scenarioViewport({...normal,mobile:true}),{width:390,height:844});
  const legacy={width:1100,height:640};
  assert.deepEqual(scenarioViewport(normal,legacy),legacy);
  assert.deepEqual(scenarioViewport({steps:[{tap:[50,50]}]}),legacy);
  parseScenario({resolution:'review',steps:[{tap:[1535,863]}]});
  assert.throws(()=>parseScenario({resolution:'review',steps:[{tap:[1536,864]}]}));
  assert.throws(()=>parseScenario({resolution:'legacy',steps:[{pixels:{runId:'run-ABC123',region:[0,0,1200,720]}}]}));
});

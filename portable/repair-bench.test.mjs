import test from 'node:test';
import assert from 'node:assert/strict';
import {matchReplay} from './repair-bench.mjs';
import {parseScenario,replayScenario} from './scenario.mjs';

test('repair requires the original assertion failure and identical later passing run on final build',()=>{
  const before={build:'a'},after={build:'b'};
  const spec={steps:[{expect:[{field:'state.won',op:'eq',value:true}]}]};
  const red={dir:'first',time:1,spec,report:{...before,failure:{failures:[{}]}}};
  const green={dir:'second',time:2,spec:structuredClone(spec),report:{...after,ok:true,checks:1}};
  const score=(a,b)=>matchReplay([b,a],before,after);
  assert.deepEqual(score(red,green),{reproduced:true,replay:['first','second']});
  assert.equal(score({...red,report:{...before,failure:{error:'timeout'}}},green).reproduced,false);
  for(const change of [{time:0},{spec:{steps:[]}},{report:{...green.report,build:'intermediate'}},
    {report:{...green.report,ok:false}},{report:{...green.report,checks:0}}]){
    assert.deepEqual(score(red,{...green,...change}),{reproduced:true});
  }
});

test('replay stays within one project and empty inputs are waits',()=>{
  for(const id of ['../run-ABC123','run-ABC123/..','run-123','run-..\\abc']){
    assert.throws(()=>replayScenario('.',id),/run ID/);
  }
  for(const step of [{press:'Space',ticks:1},{press:'Space',keys:['Enter'],ticks:1},
    {press:'Space',navigate:true},{press:'Invalid'}]){
    assert.throws(()=>parseScenario({steps:[step]}));
  }
  const large={expect:Array(20).fill({field:'text',op:'contains',value:'w'.repeat(256)})};
  assert.throws(()=>parseScenario({steps:Array(25).fill(large)}),/128 KiB/);
  assert.deepEqual(parseScenario({steps:[{keys:[],ticks:5}]}),{steps:[{ticks:5}]});
  assert.throws(()=>parseScenario({steps:[{keys:[],navigate:true}]}),/needs an action/);
});

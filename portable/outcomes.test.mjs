import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptance} from './acceptance.mjs';
test('external outcome rejects false completion and missing readings',async()=>{
 for(const value of [undefined,1,0]){
 const r=await acceptance('.', [{key:'KeyE',field:'state.done',effect:'activate',ticks:4,outcome:{field:'distance',value:0}}],async(_,spec)=>{
  const active=!!spec.steps[0].keys;
  return {ok:true,runId:active?'active':'idle',last:{state:{done:active},observed:{distance:active?value:1}}};
 });
 assert.equal(r.ok,value===0);
 }
});
import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,response} from '../assets/diagnostics.js';
import {fixtures,spans} from './verify_api_baseline.mjs';
test('map seeded calls to exact response spans, reject multiple drafts and permit local code',()=>{
  for(const [id,text,want,reject] of fixtures){
    const r=response(text);
    if(reject){assert(r.reject);continue}
    assert.deepEqual(r.findings.map(({start,end,line,column})=>({start,end,line,column})),spans(text,want).map(({kind,...span})=>span),id);
  }
});
test('track static imports, returned members, scopes, action and rig constraints',()=>{
 const files={'kit.js':'export const animals=Studio.wildlife;',
   'entry.js':"import {animals as herd} from './kit.js';herd({kind:'swan'});const w=herd();w.sing(); function f(herd){herd({kind:'goat'})} Studio.character({skeleton:'biped',style:'wolf',reach:9});Studio.start(({actions})=>{actions.define('a',{});});"};
 const r=analyze(files);
 assert.deepEqual(r.findings.map(x=>x.id),['GS203','GS132','GS210','GS211','GS131']);
 assert(r.findings.every(x=>x.file==='entry.js'&&x.revision===r.revision));
 assert.equal(analyze({'entry.js':"const Studio={};Studio.foo();throw Error('never run')"}).findings.length,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeRoute} from './player-route.mjs';
import {routeWarnings} from './route-warnings.mjs';
const stages=['launch','input','interaction','failure','recovery','final','restart'];
const steps=stages.map((name,i)=>({ticks:1,...(i?{keys:['KeyE']}:{}),expect:[{field:'state.phase',op:'eq',value:i}]}));
const report={build:'one',delivery:'zip',ok:true,steps:steps.map((s,i)=>({observed:{inputs:i?['KeyE']:[]},failures:[]}))};
const plan={scope:'player',requirements:['rescue'],scenario:{steps},evidence:stages.map((milestone,i)=>({step:i+1,milestone,requirement:'rescue'}))};
test('only demonstrated, ordered and accessible routes can verify',()=>{
 const run=(kind,extra={})=>gradeRoute({...plan,controls:[{code:'KeyE',kind}],...extra},report);
 for(const kind of ['normal','accessible','fast-travel','ability'])assert.equal(run(kind).status,'verified');
 for(const kind of ['instant-solve','preset','debug','chapter'])assert.equal(run(kind).status,'partial');
 for(const extra of [{scope:'fixture'},{flags:['direct-write']},{evidence:plan.evidence.slice(5)},{requirements:['other']}])
   assert.equal(run('normal',extra).status,'partial');
 assert.deepEqual(run('normal').gaps,['alternate','touch']);
 assert.ok(routeWarnings('if(debugSolve)win()').length);
 assert.deepEqual(routeWarnings('fastTravel();'),[]);
});
test('revision changes when a tested source changes',async t=>{
 const fs=await import('node:fs');
 const {join}=await import('node:path');
 const {tmpdir}=await import('node:os');
 const {routeRevision}=await import('./player-route.mjs');
 const dir=fs.mkdtempSync(join(tmpdir(),'route-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.writeFileSync(join(dir,'studio.json'),'{}');
 fs.writeFileSync(join(dir,'entry.js'),'// initial');
 const first=routeRevision(dir);
 fs.writeFileSync(join(dir,'entry.js'),'// changed');
 assert.notEqual(first,routeRevision(dir));
});

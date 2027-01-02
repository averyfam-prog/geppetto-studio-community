import test from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,readFileSync,linkSync} from 'node:fs';
import {version} from './config.mjs';
import {manage,resume,restore} from './stages.mjs';
import {coordinate,budget,recentImages,sessionBrief} from './stage-coordinator.mjs';

const task={name:'Drive',objective:'Turn',acceptance:['Left input changes heading'],sections:[1]};
const plan={vision:'Intro\n### Handling\nTest the steering\n### Flood\n'+'z'.repeat(24000),goal:'Port',stages:[task]};
function fixture(t){
  const f=mkdtempSync(join(tmpdir(),'staged-'));
  t.after(()=>rmSync(f,{recursive:true,force:true}));
  writeFileSync(join(f,'studio.json'),JSON.stringify({version,mode:'world'}));
  writeFileSync(join(f,'entry.js'),'// car');
  return f;
}
test('bounded session, serial splits, stale writers, recovery and original vision',async t=>{
  const f=fixture(t);
  assert.equal(resume(f).status,'unplanned');
  const first=await manage(f,'create',plan);
  assert.match(first.brief,/steering/);
  assert.ok(JSON.stringify(first).length<2000);
  await assert.rejects(manage(f,'create',plan),/exists/);
  writeFileSync(join(f,'entry.js'),'// improved car');
  assert.equal(resume(f).changed,true);
  const update={digest:first.digest,next:'Test brake'};
  const next=await manage(f,'checkpoint',update);
  assert.equal(next.handoff.next,update.next);
  await assert.rejects(manage(f,'checkpoint',update),/changed/);
  const split=await manage(f,'split',{digest:next.digest,parts:[{...task,name:'A'},{...task,name:'B'}]});
  assert.equal(split.total,3);
  assert.equal(split.task.name,'A');
  assert.deepEqual(resume(f,true).stages.map(x=>x.name),['A','B','Drive']);
  assert.equal(JSON.parse(readFileSync(join(f,'.studio','roadmap.json'))).vision,plan.vision);
  const dst=join(f,'restored');
  restore(f,'latest',dst);
  assert.equal(readFileSync(join(dst,'entry.js'),'utf8'),'// improved car');
  assert.throws(()=>restore(f,'latest',dst));
});
test('no verification on unchanged starter or zero assertions',async t=>{
  const f=fixture(t);
  const {digest}=await manage(f,'create',plan);
  const complete=()=>manage(f,'complete',{digest,runId:'run-abcdef',review:'looked good'});
  await assert.rejects(complete(),/No change/);
  writeFileSync(join(f,'entry.js'),'// new');
  const dir=join(f,'builds','run-abcdef');
  mkdirSync(dir,{recursive:true});
  for(const name of ['scenario','report'])writeFileSync(join(dir,name+'.json'),'{"steps":[{"ticks":5}]}');
  await assert.rejects(complete(),/assertions/);
  assert.equal(resume(f).completed,0);
});
test('refuse linked ledger',async t=>{
  const f=fixture(t);
  mkdirSync(join(f,'.studio'));
  linkSync(join(f,'entry.js'),join(f,'.studio','roadmap.json'));
  assert.throws(()=>resume(f),/regular/);
});
test('fresh sessions receive short handoffs and stop at repeated failure',async t=>{
  const f=fixture(t);
  await manage(f,'create',plan);
  let calls=0;
  const result=await coordinate(f,async(packet,host)=>{
    assert.equal(packet.attempts,calls++);
    assert.equal(host.budget(57000).action,'restart');
    return {action:'checkpoint',input:{next:'Fix braking'}};
  },{maxAttempts:2});
  assert.equal(calls,2);
  assert.match(result.blocked,/Split/);
});
test('context thresholds and image retention leave history intact',()=>{
  assert.deepEqual([0,40000,50000,56000].map(n=>budget(n).action),['continue','compact','checkpoint','restart']);
  const messages=[{content:Array.from({length:5},(_,id)=>({type:'image_url',id}))}];
  assert.deepEqual(recentImages(messages)[0].content.filter(x=>x.type==='image_url').map(x=>x.id),[2,3,4]);
  assert.equal(messages[0].content[0].type,'image_url');
});

test('paged vision and missing module recovery keep the current assignment visible',async t=>{
  const {brief}=await import('./stages.mjs');
  const f=fixture(t);
  await manage(f,'create',plan);
  assert.equal(brief(f,2).next,2000);
  assert.equal(brief(f,2,2000).text,'z'.repeat(2000));
  assert.throws(()=>brief(f,-1));
  writeFileSync(join(f,'studio.json'),JSON.stringify({version,mode:'world',modules:['new.js']}));
  assert.match(resume(f).sourceError,/new\.js/);
  assert.equal(resume(f).task.name,task.name);
  writeFileSync(join(f,'new.js'),'// module');
  assert.equal(resume(f).changed,true);
});
test('staged connection permissions stay independent from focus and inspection',async t=>{
  const {connection}=await import('./mcp.mjs');
  const f=fixture(t);
  const flags=(...a)=>connection(f,...a).mcpServers.geppetto.args.slice(3);
  assert.deepEqual(flags(false,true),['--plan']);
  assert.deepEqual(flags(false,false,false,true),['--stages']);
  assert.deepEqual(flags(true,false,false,true),['--inspect','--stages']);
});
test('controller refuses concurrent handoff and honours cancellation',async t=>{
  const f=fixture(t);
  const {digest}=await manage(f,'create',plan);
  await assert.rejects(coordinate(f,async()=>{
    await manage(f,'checkpoint',{digest,next:'Updated by a second client'});
    return {action:'checkpoint',input:{next:'Stale response'}};
  }),/changed/);
  assert.equal(resume(f).handoff.next,'Updated by a second client');
  await assert.rejects(coordinate(f,()=>assert.fail(),{signal:AbortSignal.abort()}),{name:'AbortError'});
});
test('review reopens dependent work and rejects substituted evidence',async t=>{
  const f=fixture(t);
  await manage(f,'create',{...plan,stages:[task,task]});
  const file=join(f,'.studio','roadmap.json'),state=JSON.parse(readFileSync(file));
  const proof={runId:'run-abcdef',checks:1,revision:state.revision,review:'Initial'};
  state.done=[proof,proof];
  writeFileSync(file,JSON.stringify(state));
  for(const id of ['run-abcdef','run-123456']){
    const dir=join(f,'builds',id);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'report.json'),'{}');
    writeFileSync(join(dir,'scenario.json'),JSON.stringify({steps:[{ticks:1,expect:[{field:'state.lap',op:'eq',value:id==='run-abcdef'?0:1}]}]}));
  }
  const next=await manage(f,'reopen',{digest:resume(f).digest,number:1,reason:'Early lap',runId:'run-abcdef'});
  assert.equal(next.completed,0);
  assert.equal(next.task.required,'run-abcdef');
  writeFileSync(join(f,'entry.js'),'// updated');
  await assert.rejects(manage(f,'complete',{digest:next.digest,runId:'run-123456',review:'Changed assertion'}),/original required/);
});
test('bounded edit scope survives splits, checkpoints and editor mistakes',async t=>{
  const f=fixture(t);
  const {digest}=await manage(f,'create',{...plan,stages:[{...task,modules:['entry.js']}]});
  await assert.rejects(manage(f,'split',{digest,parts:[task,{...task,modules:['other.js']}]}),/expand/);
  const first=await manage(f,'split',{digest,parts:[task,task]});
  assert.deepEqual(first.task.modules,['entry.js']);
  const packet=await coordinate(f,async(p,host)=>{
    assert.equal(host.canEdit('entry.js'),true);
    assert.equal(host.canEdit('studio.json'),false);
    assert.equal(host.canEdit('../entry.js'),false);
    writeFileSync(join(f,'studio.json'),JSON.stringify({version,mode:'world',music:'action'}));
    return {rollover:true,issue:'Test failed on step 3',next:'Fix movement'};
  });
  assert.deepEqual(packet.protectedChanges,['studio.json']);
  assert.equal(packet.handoff.issue,'Test failed on step 3');
  await assert.rejects(manage(f,'complete',{digest:packet.digest,runId:'run-abcdef',review:'Done'}),/Outside stage scope/);
});
test('save an original failure before edits and carry its evidence into a fresh chat',async t=>{
  const f=fixture(t);
  const {digest}=await manage(f,'create',plan);
  for(const id of ['run-abcdef','run-123456']){
    const dir=join(f,'builds',id);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'report.json'),JSON.stringify({ok:false,failure:{step:3,actual:8}}));
    writeFileSync(join(dir,'scenario.json'),JSON.stringify({steps:[{ticks:1,expect:[{field:'state.value',op:'eq',value:id==='run-abcdef'?0:1}]}]}));
  }
  const packet=await manage(f,'require',{digest,runId:'run-abcdef'});
  assert.match(packet.handoff.next,/run-abcdef/);
  assert.match(packet.handoff.issue,/"actual":8/);
  await assert.rejects(manage(f,'require',{digest:packet.digest,runId:'run-123456'}),/already/);
  writeFileSync(join(f,'entry.js'),'// change');
  await assert.rejects(manage(f,'complete',{digest:packet.digest,runId:'run-123456',review:'Changed expected result'}),/original required/);
});

test('short campaigns retain player words and only a bounded visible handoff',()=>{
  const brief='Travel through three valleys.',request='Add a route back.';
  const s=sessionBrief({brief,request,part:2,files:['valley/zone-dawn.js'],previous:'old'.repeat(2000)+'turn left'});
  assert.equal(s.context.previous.length,2400);
  assert.equal(s.context.brief,brief);
  assert.equal(s.context.request,request);
  assert.ok(s.context.previous.endsWith('turn left'));
  assert.match(s.prompt,/STUDIO_NEXT/);
  assert.equal(s.turns,16);
  for(const extra of [{files:['../other']},{files:['a/b/c.js']},{part:0},{limit:0},{previous:7},{brief:''}])
    assert.throws(()=>sessionBrief({brief,...extra}));
});

const rescue={id:'rescue',text:'Carry the load home',field:'state.rescued',positive:true,negative:false};
test('structured requirements survive interruptions, feedback and stale writers',async t=>{
  const f=fixture(t),vision='  Open the gate.\nRescue the crew.\n';
  const increments=Array.from({length:5},(_,i)=>({...rescue,id:'part-'+i,field:'state.part'+i,
    text:'Complete part '+i,prerequisites:i?['part-'+(i-1)]:[]}));
  let r=await manage(f,'increments',{goal:'Rescue',vision,requirements:increments,questions:['Which pier?']});
  assert.equal(r.total,5);
  assert.equal(r.task.requirement.id,'part-0');
  const stale=r.digest;
  r=await manage(f,'checkpoint',{digest:r.digest,next:'Repair gate',issue:'Gate remains closed'});
  await assert.rejects(manage(f,'feedback',{digest:stale,requirement:rescue}),/changed/);
  r=await manage(f,'feedback',{digest:r.digest,requirement:rescue});
  assert.equal(r.total,6);
  assert.equal(r.handoff.issue,'Gate remains closed');
  assert.deepEqual(resume(f).questions,['Which pier?']);
  assert.equal(resume(f,true).stages.at(-1).origin,'feedback');
  assert.equal(JSON.parse(readFileSync(join(f,'.studio','roadmap.json'))).vision,vision);
  await assert.rejects(manage(f,'feedback',{digest:r.digest,requirement:rescue}),/Duplicate/);
  await assert.rejects(manage(f,'feedback',{digest:r.digest,requirement:{...rescue,id:'late',prerequisites:['unknown']}}),/prerequisite/);
  const dir=join(f,'builds','run-abcdef');mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'report.json'),'{"ok":true}');
  writeFileSync(join(dir,'scenario.json'),JSON.stringify({steps:[{ticks:1,expect:[{field:'state.switch',op:'eq',value:true}]}]}));
  await assert.rejects(manage(f,'require',{digest:r.digest,runId:'run-abcdef'}),/outcomes/);
  const dest=join(f,'rollback');restore(f,'latest',dest);
  assert.equal(readFileSync(join(dest,'entry.js'),'utf8'),'// car');
});
test('deferred items stay visible and cannot complete a brief',async t=>{
  const f=fixture(t);
  const r=await manage(f,'increments',{goal:'Safety',vision:'Rescue',requirements:[{...rescue,defer:'Awaiting pier decision'}]});
  assert.equal(r.status,'partial');
  assert.equal(resume(f,true).stages[0].status,'deferred');
});

test('metered preflight, fallback, unmetered overages and bounded handoff',async()=>{
  const {requestBudget,sessionBrief}=await import('./stage-coordinator.mjs');
  assert.equal(requestBudget({input:40000}).action,'compact');
  assert.equal(requestBudget({input:50000}).action,'checkpoint');
  assert.equal(requestBudget({input:47000,toolBytes:600000}).action,'restart');
  assert.equal(requestBudget({input:70000,fallback:'Review large integration'}).limit,100000);
  assert.equal(requestBudget({estimated:102000}).overage,37000);
  assert.throws(()=>requestBudget({input:70000,fallback:' '}));
  const plan=sessionBrief({brief:'Test',usage:{input:63000},handoff:{next:'Check the bridge',assertion:'x must increase',ranges:[{file:'entry.js',from:2,to:6,text:'a'.repeat(40000)}]}});
  assert.equal(plan.budget.action,'restart');
  assert.ok(plan.prompt.length<6500);
  assert.equal(plan.context.handoff.next,'Check the bridge');
});
test('thirty different chats, crash after write, stale results and bounded retries',async()=>{
  const {advance,requestBudget}=await import('./stage-coordinator.mjs');
  let state,applies=0;
  const seen=new Set();
  for(let i=0;i<30;i++){
    const usage=requestBudget({input:30000+i*1000});
    assert.ok(usage.action==='restart'||usage.predicted<=usage.limit);
    const packet={session:'session-'+i,exit:i===3?1:0,reply:'Check the next signal\nSTUDIO_NEXT',before:String(i),after:String(i+1)};
    if(i===3)Object.assign(packet,{reply:'',pending:{before:'3',expected:'4'}});
    const result=advance({state,packet});
    if(result.action==='resume')applies++;
    assert.equal(result.action,'resume');
    assert.equal(result.retryWrite,false);
    state=result.state;
    assert.ok(!seen.has(state.session));seen.add(state.session);
    assert.throws(()=>advance({state,packet}),/stale/i);
  }
  assert.equal(applies,30);
  const end=(changes={})=>advance({state,packet:{session:'last',before:'30',after:'30',reply:'',exit:0,...changes}});
  assert.equal(end().action,'inspect');
  assert.equal(end({exit:1,boundary:true}).action,'resume');
  assert.equal(end({approval:true}).action,'blocked');
  assert.equal(end({unavailable:true}).action,'blocked');
  assert.equal(end({compression:true}).action,'resume');
  assert.equal(end({reply:'STUDIO_READY'}).action,'inspect');
  assert.equal(end({reply:'STUDIO_READY',verified:'30'}).action,'ready');
  assert.equal(end({pending:{before:'30',expected:'31'}}).action,'inspect');
  assert.equal(end({before:'wrong'}).action,'blocked');
  for(let i=0;i<3;i++){
    const r=end({session:'same'+i,reply:'STUDIO_NEXT'});
    state=r.state;
    if(i===2)assert.equal(r.action,'blocked');
  }
});

test('metered host archives large replies and reconciles a crash against actual files',async t=>{
  const {manualSession,advance,requestBudget}=await import('./stage-coordinator.mjs');
  const f=fixture(t);
  await manage(f,'create',plan);
  const source=join(f,'entry.js');
  let state;
  for(let i=0;i<30;i++){
    const packet=manualSession(f,{part:i+1,usage:{input:12500+i*1000},handoff:{api:'Studio.start',diagnosis:'test signal'}});
    assert.equal(packet.goal,plan.goal);
    assert.equal(packet.context.brief,resume(f).brief);
    assert.ok(packet.budget.metered&&packet.budget.predicted<=65000);
    const tool='data'.repeat(i===9?200000:100);
    writeFileSync(join(f,'session-'+i+'.txt'),tool);
    const meter=requestBudget({input:packet.budget.used,toolBytes:Buffer.byteLength(tool)});
    if(i===9){
      assert.equal(meter.action,'restart');
      assert.ok(!packet.prompt.includes(tool));
    }
    const revision=packet.revision;
    writeFileSync(source,readFileSync(source,'utf8')+'\n// step '+i);
    const after=resume(f).revision;
    const result=advance({state,packet:{session:'chat-'+i,before:revision,after,
      reply:i===12?'':'STUDIO_NEXT',exit:i===12?1:0,
      pending:i===12?{before:revision,expected:after}:undefined}});
    assert.equal(result.action,'resume');
    assert.equal(result.retryWrite,false);
    state=result.state;
  }
  assert.equal(readFileSync(source,'utf8').split('// step ').length,31);
});

test('explicit host original overrides model transcription only at creation',async t=>{
  const f=fixture(t),key='STUDIO_PLAYER_BRIEF',original=process.env[key];
  try{
    process.env[key]='  Ring a bell on the pier.\n';
    const r=await manage(f,'increments',{goal:'Ring',vision:'Ring a bell on the pier',requirements:[rescue]});
    assert.equal(r.briefSource,'host');
    assert.equal(r.brief,process.env[key]);
    process.env[key]='Different input';
    assert.equal(resume(f).brief,'  Ring a bell on the pier.\n');
  }finally{
    if(original===undefined)delete process.env[key];else process.env[key]=original;
  }
});

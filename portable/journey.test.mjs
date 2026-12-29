import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {init,build} from './project.mjs';
import {checkBrief,readJourney,validateJourney,saveJourney,digest,revise} from './journey.mjs';
import {encounter} from './journey-runtime.mjs';
import {traceZone} from './journey-test.mjs';

const sample=()=>({title:'Study',cloak:'#ab3040',start:'a',zones:[
  {id:'a',title:'A',seed:13,mode:'walk',biome:'grove',next:'b',hazards:[],
    goals:[{kind:'strike',label:'Tag',x:1,d:8,hits:2,gives:'token'}]},
  {id:'b',title:'B',seed:7,mode:'sail',biome:'coast',next:null,hazards:[{x:0,d:9}],
    goals:[{kind:'gate',x:0,d:24,label:'Cross',needs:'token'}]}]});
function setup(){
  const folder=join(mkdtempSync(join(tmpdir(),'journey-')),'project');
  init(folder,'journey');saveJourney(folder,sample());return folder;
}

test('diagnose missing item, destination, overlap, cycle and unreachable area',()=>{
  for(const [mutate,re] of [
    ([a])=>a.goals[0].needs='token',
    ([a])=>a.next='unbuilt',
    ([a])=>a.goals.push(a.goals[0]),
    ([a,b])=>b.next='a',
    ([a])=>a.next=null
  ].map((fn,i)=>[fn,[/unavailable/,/Missing destination/,/separate/,/Cycle/,/Unreachable/][i]])){
    const doc=sample();mutate(doc.zones);assert.throws(()=>validateJourney(doc),re);
  }
});

test('hazards route around blocked lane and missing item fails at gate',()=>{
  const [a,b]=sample().zones;
  assert.throws(()=>traceZone(b),/Missing token/);
  const trace=traceZone(b,traceZone(a).items);
  assert.ok(trace.actions.some(x=>x.keys.includes('ArrowLeft')||x.keys.includes('ArrowRight')));
});

test('restoring a defeated encounter preserves reward and position',()=>{
  const c={local:{},player:{},checkpoint(){}};
  const zone=sample().zones[0],game=encounter(zone,c);
  for(let i=0;i<150;i++)game.step(new Set(['ArrowUp','Space']));
  assert.equal(game.state.cleared,true);
  const restored=encounter(zone,structuredClone({...c,checkpoint:null}));
  assert.deepEqual(restored.state.bag,['token']);
  assert.equal(restored.state.d,game.state.d);
  assert.equal(restored.target(),null);
});

test('course rejects absent height and detects missed plane only at crossing',()=>{
  const doc=sample(),b=doc.zones[1];b.mode='glide';b.hazards=[];
  assert.throws(()=>validateJourney(doc),/h required/);
  b.goals[0].h=12;validateJourney(doc);
  const game=encounter(b,{player:{},local:{}});
  game.step(new Set(['ArrowUp']));
  assert.equal(game.state.failed,'');
  for(let i=0;i<200;i++)game.step(new Set());
  assert.match(game.state.failed,/Missed/);
  assert.ok(traceZone(b,['token']).actions.length);
});

test('course trace relaunches after every checkpoint including a descent',()=>{
  const zone={mode:'glide',hazards:[],goals:[
    {kind:'ring',x:0,d:20,h:10},{kind:'ring',x:-4,d:50,h:4}]};
  const {actions}=traceZone(zone);
  const c={player:{},local:{},checkpoint(){}};
  for(let i=0;i<2;i++){
    const {state,step}=encounter(zone,c);
    for(const a of actions.filter(a=>a.goal===i)){
      for(let t=0;t<a.ticks;t++)step(new Set(a.keys));
    }
    assert.equal(state.index,i+1);
    assert.equal(state.failed,'');
  }
});

test('snapshot recovery, stale writer and separate compiled scripts',()=>{
  const f=setup(),data=readJourney(f);
  const rev=saveJourney(f,data,'journey.verified.json');
  const next=revise(f,rev,{...data.zones[0],title:'Edited'});
  assert.throws(()=>revise(f,rev),/Stale/);
  assert.equal(revise(f,next),rev);
  const out=build(f).directory;
  assert.ok(readFileSync(join(out,'zone-a.js'),'utf8').includes('strike'));
  assert.ok(!readFileSync(join(out,'zone-b.js'),'utf8').includes('strike'));
});

test('brief checks follow route order, count matching goals and reject extra mechanics',()=>{
  const data=validateJourney(sample());data.zones.reverse();
  checkBrief(data,{zones:2,rules:[{zone:1,goal:{kind:'strike'},min:1,max:1},{zone:2,hazards:1}]});
  assert.throws(()=>checkBrief(data,{rules:[{goal:{kind:'strike'},min:0,max:0}]}),/found 1/);
  assert.throws(()=>checkBrief(data,{rules:[{goal:{timed:true,consume:true}}]}),/found 0/);
});

test('delivery waits for input, expires after its last tick and consumes only on success',()=>{
  const spec={mode:'walk',hazards:[],goals:[{kind:'use',x:0,d:3,seconds:1,needs:'box',consume:true,gives:'seal'}]};
  const c={player:{items:['box']},local:{},checkpoint(){}};
  const game=encounter(spec,c);
  for(let i=0;i<100;i++)game.step(new Set());
  assert.equal(game.state.elapsed,0);
  game.step(new Set(['ArrowUp']));
  for(let i=1;i<60;i++)game.step(new Set());
  assert.equal(game.state.failed,'');
  game.step(new Set());
  assert.equal(game.state.failed,'Time expired');
  assert.deepEqual(c.player.items,['box']);
  const retry=encounter(spec,c);
  for(let i=0;i<40;i++)retry.step(new Set(['ArrowUp','Space']));
  assert.deepEqual(c.player.items,['seal']);
  assert.equal(encounter(spec,c).state.cleared,true);
});

test('static inventory rejects double spending and unsupported consumption',()=>{
  const data=sample(),b=data.zones[1];
  b.goals[0].consume=true;
  b.goals.push({...b.goals[0],d:48});
  assert.throws(()=>validateJourney(data),/unavailable token/);
  delete b.goals[0].needs;
  assert.throws(()=>validateJourney(data),/consume requires/);
});

test('brief mismatch allows a focused repair with revision checking',()=>{
  const f=setup(),data=readJourney(f);
  writeFileSync(join(f,'brief.json'),JSON.stringify({rules:[{goal:{timed:true}}]}));
  assert.throws(()=>build(f),/Brief mismatch/);
  data.zones[0].goals[0].seconds=12;
  revise(f,digest(readJourney(f,{review:false})),data.zones[0]);
  assert.equal(readJourney(f).zones[0].goals[0].seconds,12);
});

test('straight line control detects avoidable steering even when counts and deadlines look right',()=>{
  const data=validateJourney(sample()),brief={requireSteering:[2],rules:[]};
  checkBrief(data,brief);
  data.zones[1].hazards[0].x=4;
  data.zones[1].goals[0].seconds=1;
  assert.throws(()=>checkBrief(data,brief),/going straight/);
  data.zones[1].goals[0].x=5;
  checkBrief(data,brief);
  assert.throws(()=>checkBrief(data,{...brief,requireSteering:[1]}),/sailing/);
});

test('bad author method reported in the zone',()=>{
  const f=join(mkdtempSync(join(tmpdir(),'journey-')),'game');
  init(f,'campaign');
  writeFileSync(join(f,'zone-forest.js'),"Studio.travel('next')");
  assert.throws(()=>build(f),/zone-forest.js uses a campaign/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScenario,compare} from './scenario.mjs';
import {encounter} from './journey-runtime.mjs';
import {lampKeys,traceZone} from './journey-test.mjs';
import {validateJourney} from './journey.mjs';
import {guide} from '../assets/context-guide.js';

test('scenario rejects arbitrary expressions, unbounded input and conflicting actions',()=>{
  for(const a of [{eval:'1'},{keys:['ArrowUp']},{ticks:4000},{navigate:true},
    {reload:true,button:'x'},{keys:['Meta'],ticks:1},{tap:[1100,0]}])
    assert.throws(()=>parseScenario({steps:[a]}));
  assert.throws(()=>parseScenario({steps:Array(11).fill({ticks:3600})}));
  assert.equal(parseScenario({steps:[{keys:['ShiftLeft','ArrowUp'],ticks:6}]}).steps.length,1);
});

test('scenario compares nested observations without coercion or inherited fields',()=>{
  const state={state:{bag:['key'],hp:2},text:'Ready'};
  const match=(field,op,value)=>compare(state,[{field,op,value}]);
  assert.deepEqual(match('state.bag','contains','key'),[]);
  assert.deepEqual(match('state.bag.0','eq','key'),[]);
  assert.deepEqual(match('text','excludes','Locked'),[]);
  assert.deepEqual(match('state.hp','gte',2),[]);
  assert.equal(match('state.hp','lte',1)[0].actual,2);
  assert.equal(match('state.hp','eq','2').length,1);
  assert.equal(match('state.constructor','excludes','x')[0].actual.missing,true);
});

const scene=goals=>({id:'study',title:'Study',mode:'walk',biome:'cavern',seed:8,goals,next:null,hazards:[]});
const context=()=>({local:{},player:{},checkpoint(){}});
test('all unsolved lamp patterns solve with discrete presses and held switches cannot repeat',()=>{
  for(let start=0;start<15;start++){
    const s=scene([{kind:'lanterns',x:0,d:1,lights:start.toString(2).padStart(4,'0')}]);
    const game=encounter(s,context());
    const solution=lampKeys(start);
    for(const key of solution){
      game.step(new Set([key]));
      const after=game.state.lights;
      game.step(new Set([key]));
      assert.equal(game.state.lights,after);
      game.step(new Set());
    }
    assert.ok(game.state.cleared);
  }
});
test('duel rejects attack spam, rewards a timed counter and restores unlocked doorway',()=>{
  const zone=scene([{x:0,d:2,label:'Guard',kind:'duel',gives:'key'},
    {x:0,d:9,label:'Unlock',kind:'house',building:'mill',needs:'key',consume:true}]);
  const fail=encounter(zone,context());
  for(let i=0;i<90;i++)fail.step(new Set(['Space']));
  assert.equal(fail.state.failed,'Guard with Shift');
  const c=context();
  const game=encounter(zone,c);
  for(const {keys,ticks,goal} of traceZone(zone).actions){
    if(goal!==0)break;
    if(keys.includes('Space'))assert.equal(game.state.phase,'stunned');
    for(let i=0;i<ticks;i++)game.step(new Set(keys));
  }
  assert.deepEqual(c.player.items,['key']);
  const next=encounter(zone,c);
  for(let i=0;i<120;i++)next.step(new Set(['ArrowUp','Space']));
  assert.deepEqual(c.player.items,[]);
  assert.ok(encounter(zone,c).state.cleared);
});
test('journey validation and agent lookup cover extended objectives',()=>{
  const doc={start:'study',title:'Study',cloak:'#008899',hero:'fox',zones:[scene([{kind:'lanterns',label:'Lights',x:0,d:8,lights:'1111'}])]};
  assert.throws(()=>validateJourney(doc),/lights/);
  doc.zones[0].goals[0].lights='0010';
  assert.equal(validateJourney(doc).hero,'fox');
  assert.match(guide(['journey','lanterns']),/JOURNEY.md/);
  assert.match(guide(['scenario','harness']),/TESTING.md/);
});

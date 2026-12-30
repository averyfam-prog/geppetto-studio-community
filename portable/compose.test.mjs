import {storyVillage} from '../assets/story.js';
import {compile,brief} from './compose.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('compile short briefs, reject broken steps and keep text inert',()=>{
  for(const template of ['race','skirmish']){
    const {source}=compile({template,title:'</script>'});
    assert.ok(!source.includes('<'));
  }
  const make=steps=>compile({template:'story',title:'Road',steps});
  const item={kind:'find',name:'Key',gives:'brass'};
  assert.throws(()=>make([{kind:'duel',name:'Guard',needs:'brass'}]),/steps\[0\]/);
  assert.throws(()=>make([item,{kind:'lights',name:'Bay',pattern:'01'}]),/steps\[1\]/);
  assert.throws(()=>compile({template:'race',title:'Trial',laps:-1}),/laps/);
  assert.match(make([item,{kind:'talk',name:'Pia',needs:'brass'}]).source,/Studio.story/);
});

test('each authoring example compiles and weather synonyms normalize',()=>{
  for(const template of ['story','race','skirmish']){
    const sample=JSON.parse(brief(template).split('\n')[1]);
    assert.equal(compile(sample).template,template);
    if(template==='story'){
      sample.village.weather='snowy';
      assert.match(compile(sample).source,/"weather": "snow"/);
    }
  }
});

test('season aliases use village foliage palettes and preserve explicit weather',()=>{
  assert.deepEqual(storyVillage({season:'winter'}),{season:'summer',weather:'snow'});
  assert.deepEqual(storyVillage({season:'spring',weather:'rain'}),{season:'summer',weather:'rain'});
});

test('voyage uses compact JSON, bounded names and distinct markets',()=>{
  const spec=JSON.parse(brief('voyage').split('\n')[1]);
  assert.match(compile(spec).source,/Studio.voyage/);
  assert.throws(()=>compile({...spec,ports:['A','A']}));
  assert.throws(()=>compile({...spec,flag:'red'}));
});

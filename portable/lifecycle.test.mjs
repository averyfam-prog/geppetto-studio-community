import test from 'node:test';
import assert from 'node:assert/strict';
import {systems} from '../assets/systems.js';
import {registry} from '../assets/extensions.js';
import {characterFile} from '../assets/character-file.js';

test('portable character round trips preserve old rigs, packages and reject malformed poses',()=>{
  const old={skeleton:'biped',style:'explorer'};
  assert.deepEqual(characterFile(old).definition,old);
  const p=characterFile({format:'studio-character',version:1,kind:'creature',name:'Skye',definition:{species:'kite'},clips:[{name:'Lift',frames:[{tick:42,pose:{head:[0,0,1]}}]}]});
  p.projectData={'sample.kite':{habitat:'cliffs',lift:2}};
  const restored=characterFile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(restored,p);
  restored.projectData['sample.kite'].lift=3;
  assert.equal(p.projectData['sample.kite'].lift,2);
  assert.throws(()=>characterFile({...p,version:4}),/version/);
  p.clips[0].frames[0].pose.head=[9];
  assert.throws(()=>characterFile(p),/angle/);
});
test('isolated state, cleanup, optional saves and explicit migration',()=>{
  const r=registry([{id:'test.counter',kind:'behavior',version:2}]);
  const target=new EventTarget();
  let hits=0,closed=0;
  r.register('test.counter',(_,ctx)=>{
    ctx.listen(target,'tick',()=>hits++);
    return {initial:{n:0},validate:s=>Number.isInteger(s.n),step(s){s.n++},dispose(){closed++}};
  });
  for(let i=0;i<200;i++){
    const parts=systems(42),empty=parts.snapshot();
    const c=r.mount(parts,'counter','test.counter',{}, {optional:true});
    parts.step(1/60,{},1);
    const saved=parts.snapshot();
    parts.restore(empty);assert.equal(c.state.n,0);
    parts.restore(saved);assert.equal(c.state.n,1);
    const previous=structuredClone(saved);
    previous.parts.counter.version=1;
    previous.parts.counter.state.version=1;
    assert.throws(()=>parts.restore(previous));
    parts.restore(c.migrate(previous,data=>({n:data.n+2})));
    assert.equal(c.state.n,3);
    parts.reset();assert.equal(c.state.n,0);
    target.dispatchEvent(new Event('tick'));c.dispose();parts.dispose();
    target.dispatchEvent(new Event('tick'));
  }
  assert.equal(hits,200);assert.equal(closed,200);
});

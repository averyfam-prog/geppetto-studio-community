import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {focus,methodHints} from './focus.mjs';
import {version} from './config.mjs';

function project(t){
  const dir=mkdtempSync(join(tmpdir(),'studio-focus-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const put=(name,data)=>writeFileSync(join(dir,name),typeof data==='string'?data:JSON.stringify(data));
  put('studio.json',{version,mode:'world',assets:[]});
  put('entry.js','throw Error("must never run");\nconst sim=Studio.physics();\nsim.step();');
  return {dir,put};
}
test('focus reads one part without executing project code and marks stale notes',t=>{
  const {dir,put}=project(t);
  const revision=focus(dir).split('revision ')[1];
  put('focus.json',{goal:'Save the lighthouse',verified:'Plate passed',revision});
  const result=focus(dir,'--lines=2-2');
  assert.match(result,/Save the lighthouse/);
  assert.match(result,/const sim/);
  assert.doesNotMatch(result,/unverified|must never run|sim\.step/);
  put('entry.js','throw Error("must never run");\r\nconst sim=Studio.physics();\r\nsim.step();');
  assert.doesNotMatch(focus(dir),/unverified/);
  put('entry.js','const sim=Studio.physics();sim.explode();');
  assert.match(focus(dir),/unverified/);
  assert.match(focus(dir),/sim.explode/);
  put('studio.json',{version:'old'});
  assert.throws(()=>focus(dir),/pinned/);
});
test('focus keeps passages whole and omits previous results on request',t=>{
  const {dir}=project(t);
  const result=focus(dir,'fire rescue','--limit=800');
  assert.match(result,/fire.extinguished/);
  assert.doesNotMatch(result,/turret/);
  const seen=result.split('\n').at(-1);
  assert.match(seen,/^--seen=/);
  const second=focus(dir,'fire rescue',seen);
  for(const id of seen.slice(7).split(','))assert.ok(!second.includes(id));
});
test('focus rejects malformed or oversized requests',t=>{
  const {dir,put}=project(t);
  for(const arg of ['--lines=0-1','--lines=2-1','--lines=1-9','--lines=x','--limit=99999'])
    assert.throws(()=>focus(dir,arg));
  assert.throws(()=>focus(dir,'--lines=1-2','--lines=2-3'));
  put('entry.js','x'.repeat(2401));
  assert.throws(()=>focus(dir,'--lines=1-1'),/fewer/);
  for(const data of [{goal:'x'.repeat(1201)},{verified:1},{extra:'ignored?'}]){
    put('focus.json',data);
    assert.throws(()=>focus(dir),/focus.json/);
  }
});
test('method checks use actual physics and combustion exports and skip ambiguous aliases',()=>{
  const src='const sim=Studio.physics();const heat=Studio.combustion(sim);';
  assert.deepEqual(methodHints(src+'sim.step();heat.ignite(b); // heat.start()\n"sim.fake()";'),[]);
  const hints=methodHints(src+'sim.bodies();heat.levelUp();');
  assert.equal(hints.length,2);
  assert.match(hints[0],/strike/);
  assert.match(hints[1],/igniteAt/);
  assert.deepEqual(methodHints(src+'{const sim=Studio.combustion(other);sim.wet(b)}'),[]);
});

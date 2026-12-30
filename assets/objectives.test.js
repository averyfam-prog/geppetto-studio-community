import test from 'node:test';
import assert from 'node:assert/strict';
import {worldWarnings} from './entry-check.js';
import {lamps,sequence} from './objectives.js';

test('multi-declarator Studio aliases report the missing constructor',()=>{
  for(const name of ['THREE','T']){
    const hints=worldWarnings('const D=Assets.drive, '+name+'=Studio.THREE;new '+name+'.DodecahedronGeometry()');
    assert.equal(hints.length,1);
    assert.match(hints[0],/DodecahedronGeometry.*SphereGeometry/);
  }
});
test('ordered and linked switches support mistakes, wrap and reset',()=>{
  const s=sequence(['a','b']);
  s.press('a');assert.equal(s.press('x'),false);assert.equal(s.progress,0);
  s.press('a');s.press('b');assert.ok(s.done);s.reset();assert.ok(!s.done);
  const p=lamps('00000',{wrap:true});
  p.press(0);assert.deepEqual(p.lights,[true,true,false,false,true]);
  for(let i=1;i<5;i++)p.press(i);
  assert.ok(p.done);p.reset();assert.ok(!p.done);
  assert.throws(()=>lamps('01'),/Unsolvable/);
  assert.throws(()=>p.press(5));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three/webgpu';
import {battle} from './drive/battle.js';

test('battle survives mid-flight restart and rewards changing direction',()=>{
  const step=battle({scene:new Scene(),camera:new PerspectiveCamera(),seed:42});
  function run(n,...keys){
    const held=new Set(keys);
    let state;
    for(let i=0;i<n;i++)state=step(1/60,held,i);
    return state;
  }
  const idle=run(150);
  assert.equal(idle.started,false);
  assert.ok(run(105,'Space').incoming);
  assert.deepEqual(run(1,'KeyR'),idle);
  assert.equal(run(600,'Space').outcome,'defeat');
  run(1,'KeyR');
  assert.equal(run(600,'Space','KeyS').outcome,'defeat');
  run(1,'KeyR');
  run(100,'Space','KeyS');run(120,'Space','KeyW');
  const end=run(360,'Space','KeyS');
  assert.equal(end.outcome,'victory');assert.equal(end.hits,20);
  assert.deepEqual(run(1,'KeyR'),idle);
});

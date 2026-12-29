import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three/webgpu';
import {controls} from './controls.js';
import {player} from './character.js';
import {clock} from '../simulation.js';

test('partial left turns rotate player and camera without displacement and replay exactly',()=>{
  const p=player({turn:Math.PI}), camera=new PerspectiveCamera();
  function run(replay){
    p.reset();
    const sim=clock((dt,keys)=>{
      p.step(dt,p.input(keys));
      p.follow(camera,dt);
    },replay);
    sim.advance(1,new Set(['KeyQ','Turn50']));
    assert(Math.abs(p.heading.dx+1)<1e-8);
    assert(camera.getWorldDirection(new Vector3()).x<-.9);
    assert.equal(p.group.position.length(),0);
    sim.advance(.5,new Set(['KeyE']));
    assert(Math.abs(p.heading.dx)<1e-8);
    return sim.trace;
  }
  const trace=run();
  assert.deepEqual(run(JSON.parse(JSON.stringify(trace))),trace);
  assert.equal(p.input(new Set(['KeyA'])).right,-1);
  assert.equal(p.input(new Set(['KeyQ','KeyE'])).steer,0);
  assert.throws(()=>controls({preset:'player',stick:'bad'}),/stick/);
  p.dispose();
});

test('desktop arrows walk and steer without stacking equivalent keys',()=>{
  const p=player();
  for(const [arrow,code] of [['Up','KeyW'],['Down','KeyS'],['Left','KeyQ'],['Right','KeyE']]){
    const a='Arrow'+arrow;
    assert.deepEqual(p.input(new Set([a])),p.input(new Set([code])));
    assert.deepEqual(p.input(new Set([a,code])),p.input(new Set([code])));
  }
  assert.equal(p.input(new Set(['ArrowLeft','KeyE'])).steer,0);
  p.dispose();
});

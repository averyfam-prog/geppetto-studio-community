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

test('player defaults, overrides and single-press actions work together',()=>{
  const commands=[];
  const p=player({onActivate:()=>commands.push('use'),onGrab:()=>commands.push('take'),onDrop:()=>commands.push('release')});
  const defaults=controls({preset:'player'});
  const read=(c,...keys)=>p.input(c.read(new Set(keys)));
  const input=read(defaults,'ArrowUp','KeyD','ShiftRight','KeyC','Space','KeyF');
  assert.equal(read(defaults,'ControlLeft','KeyW').crouch,false);
  assert(input.sprint&&input.crouch&&input.jump&&input.activate);
  assert.equal(input.forward,1);
  assert.equal(input.right,1);
  for(const key of ['KeyF','KeyF','KeyG','KeyG','KeyX','KeyX'])p.step(1/60,read(defaults,key));
  assert.deepEqual(commands,['use','take','release']);
  const c=controls({preset:'player',bindings:{activate:['KeyE'],jump:['KeyJ'],grab:[],drop:['KeyD'],left:['ArrowLeft']}});
  const mapped=read(c,'KeyE','KeyD','ArrowLeft','KeyJ');
  assert(mapped.jump&&mapped.activate&&mapped.drop);
  assert.equal(mapped.steer,0);
  assert.equal(mapped.right,-1);
  assert.deepEqual(read(c,'KeyF','KeyX','KeyA','Space','KeyG'),read(c));
  assert.throws(()=>controls({preset:'player',bindings:{grab:['KeyT'],drop:['KeyT']}}),/Duplicate/);
  assert.throws(()=>controls({preset:'player',bindings:{fly:[]}}),/Invalid/);
  p.dispose();
});

test('relative look is sampled once per motion, preserved on replay and clamped in both views',()=>{
  const camera=new PerspectiveCamera(),p=player({view:'first'});
  function run(replay){
    p.reset();
    let samples=0;
    const sim=clock((dt,keys)=>{p.step(dt,p.input(keys));p.follow(camera,dt);},replay);
    const sample=()=>new Set(samples++?['KeyW']:['Look157080,-70000','KeyW']);
    sim.advance(.001,sample);
    assert.equal(samples,0);
    sim.advance(.099,sample);
    assert.equal(sim.trace.length,6);
    assert.equal(sim.trace.filter(row=>row.includes('Look157080,-70000')).length,1);
    const facing=camera.getWorldDirection(new Vector3());
    assert(facing.x>.7&&facing.y>.6&&p.group.position.x>.1);
    assert.equal(p.group.visible,false);
    return sim.trace;
  }
  const trace=run();
  assert.deepEqual(run(trace),trace);
  p.step(1/60,{lookY:10});
  p.follow(camera,1/60,{view:'third'});
  assert(p.group.visible&&camera.getWorldDirection(new Vector3()).y<-.99);
  p.step(1/60,{lookY:-10});
  p.follow(camera,1/60,{view:'third'});
  assert(camera.getWorldDirection(new Vector3()).y>.9&&camera.position.y>=.14);
  p.reset();p.follow(camera,0);
  assert(camera.getWorldDirection(new Vector3()).z<-.99);
  p.dispose();
});

test('first person eye height follows crouch under a low ceiling',()=>{
  const p=player({view:'first',solids:[{x:0,z:-1,w:2,d:.6,bottom:1.6,top:2}]});
  const camera=new PerspectiveCamera();
  p.follow(camera,0);
  assert(camera.position.y>1.6);
  for(let i=0;i<85;i++)p.step(1/60,{forward:1,crouch:true});
  p.step(1/60,{});
  p.follow(camera,1/60);
  assert(p.state.crouched&&camera.position.y<1.6);
  p.dispose();
});

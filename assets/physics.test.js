import {test} from 'node:test';
import assert from 'node:assert/strict';
import {physics} from './physics.js';
import {relief} from './environment.js';
import {controls} from './controls.js';
import {clock} from '../simulation.js';

test('two supports, cascading collapse and reset by reconstruction',()=>{
  const w=physics();
  for(const id of ['a','b'])w.add({id,fixed:true,x:id==='a'?1:-1});
  const span=w.add({id:'span',y:3,supports:['a','b']});
  const top=w.add({id:'top',y:4,supports:['span']});
  w.damage('a',12);
  assert.ok(span.fixed&&top.fixed);
  w.damage('b',12);
  assert.ok(!span.fixed&&!top.fixed);
  w.step();
  assert.ok(top.y<4&&span.y<3);
});

test('rubber rebounds but iron breaks the same support',()=>{
  for(const material of ['iron','rubber']){
    const w=physics();
    w.add({id:'wall',fixed:true,y:1,material:'brick'});
    const b=w.add({id:'ball',material,radius:.32,y:1,z:1,velocity:[0,0,-9]});
    const events=Array.from({length:3},()=>w.step()).flat();
    assert.ok(b.velocity[2]>0);
    assert.equal(events.some(e=>e.type==='break'),material==='iron');
    assert.equal(w.bodies.has('wall'),material==='rubber');
  }
});

test('terrain depth immediately changes the resting height of a dynamic box',()=>{
  const field=relief({size:8,cells:16});
  const w=physics({ground:(x,z)=>field.sample(x,z).height});
  const b=w.add({id:'box',y:.5,material:'iron'});
  w.step();
  assert.equal(b.y,.5);
  field.stamp(0,0,{radius:2,amount:.75});
  for(let i=0;i<90;i++)w.step();
  assert.ok(Math.abs(b.y+.25)<1e-6);
  field.dispose();
});

test('body momentum transfers and recorded actions repeat across frame rates',()=>{
  function run(fps,replay){
    const w=physics({gravity:0});
    w.add({id:'a',material:'rubber',radius:.5,x:-2});
    const b=w.add({id:'b',material:'rubber',radius:.5});
    const input=controls({touch:false,actions:()=>['throw:5']});
    const sim=clock((dt,keys,tick)=>{
      if(!tick&&keys.has('throw:5'))w.bodies.get('a').velocity[0]=5;
      w.step();
    },replay);
    for(let i=0;i<fps;i++)sim.advance(1/fps,input.read(new Set()));
    assert.ok(b.x>1);
    return [sim.trace,[...w.bodies.values()]];
  }
  const first=run(30);
  assert.deepEqual(run(120,first[0]),first);
});

test('reject invalid bodies and missing supports',()=>{
  const w=physics();
  w.add({id:'one'});
  for(const options of [{id:'one'},{mass:-1},{velocity:[Infinity,0,0]},
    {bounce:2},{supports:['missing']},{supports:['one']},{material:'unknown'}]){
    assert.throws(()=>w.add({id:'next',...options}));
  }
});

test('gravity pulls a resting sphere down a deformed slope and keeps it in the bowl',()=>{
  const field=relief({size:14,cells:96});
  const w=physics({ground:(x,z)=>field.sample(x,z)?.height??0});
  const ball=w.add({id:'ball',material:'iron',radius:.32,x:.68,y:.32,z:.36});
  w.step();
  field.stamp(0,0,{radius:1.25,amount:1});
  for(let i=0;i<8;i++)w.step();
  assert.ok(ball.y<.2&&ball.velocity[1]<-2);
  for(let i=0;i<180;i++)w.step();
  assert.ok(Math.hypot(ball.x,ball.z)<.04);
  assert.ok(Math.abs(ball.y+.68)<.015);
  assert.ok(Math.hypot(...ball.velocity)<.05);
  field.dispose();
});

test('detachable joints fail once and their pieces survive landing and reuse',()=>{
  const w=physics();
  const left=w.add({id:'left',x:-2,y:2,fixed:true,detach:true});
  const right=w.add({id:'right',x:2,y:2,fixed:true,detach:true});
  const deck=w.add({id:'deck',y:4,detach:true,supports:['left','right']});
  w.damage(left.id,20);
  assert.equal(left.fixed,false);
  assert.equal(deck.fixed,true);
  w.damage(right.id,20);
  assert.equal(deck.fixed,false);
  const events=Array.from({length:240},()=>w.step()).flat();
  assert.deepEqual(events.filter(e=>e.type==='fall').map(e=>e.id),['left','right','deck']);
  assert.equal(w.bodies.size,3);
  assert.equal(deck.y,.5);
  assert.deepEqual(deck.supports,[]);
  deck.velocity=[4,6,0];
  for(let i=0;i<120;i++)w.step();
  assert.ok(deck.x>1);
  assert.equal(w.bodies.get('deck'),deck);
});

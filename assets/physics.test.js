import {test} from 'node:test';
import assert from 'node:assert/strict';
import {physics,combustion} from './physics.js';
import {relief} from './environment.js';
import {controls} from './controls.js';
import {clock} from '../simulation.js';

test('water lowers each fire independently and only counts the final hit',()=>{
  const w=physics(),fire=combustion(w,{growthTicks:3,spreadTicks:90,wetTicks:4});
  const a=w.add({id:'crate',y:.5,fixed:true}),b=w.add({id:'post',x:2,y:.5,fixed:true});
  const run=n=>{for(let i=0;i<n;i++){fire.step();w.step();}};
  assert.equal(fire.level(a),0);
  fire.ignite(a);run(6);
  assert.equal(fire.level(a),3);
  fire.ignite(b);
  fire.wetAt(a,2,a);
  assert.equal(fire.level(a),2);
  assert.equal(fire.level(b),0);
  assert.equal(fire.extinguished,1);
  run(5);assert.equal(fire.level(a),2);
  run(1);assert.equal(fire.level(a),3);
  fire.wet(a);fire.wet(a);
  assert.equal(fire.level(a),1);
  assert.equal(fire.extinguished,1);
  fire.wet(a);
  assert.equal(fire.extinguished,2);
  assert.equal(fire.ignite(a),false);
  run(4);assert.ok(fire.ignite(a));
  assert.equal(fire.level(a),1);
  assert.throws(()=>combustion(w,{maxLevel:1.5}),RangeError);
  assert.throws(()=>combustion(w,{growthTicks:0}),RangeError);
});

test('cooling slows damage and suppresses spread until regrowth',()=>{
  const w=physics(),fire=combustion(w,{growthTicks:3,spreadTicks:4,burnTicks:12,maxLevel:2});
  const a=w.add({id:'a',y:.5,fixed:true});
  const b=w.add({id:'b',x:1,y:.5,fixed:true});
  function tick(){fire.step();w.step();}
  fire.ignite(a);
  tick();tick();tick();
  assert.equal(fire.level(a),2);
  fire.wet(a);
  tick();tick();tick();tick();
  assert.equal(a.hp,7);
  assert.equal(fire.level(b),0);
});

test('impact radii include nearby wood by surface distance, wetting prevents ignition',()=>{
  const w=physics(),fire=combustion(w);
  const wood=x=>w.add({id:'post'+x,x,fixed:true});
  const a=wood(0),b=wood(2.5),c=wood(3.5);
  w.add({id:'stone',material:'brick',x:1.2,fixed:true});
  const hit={x:0,y:0,z:0};
  fire.igniteAt(hit,1);
  assert.deepEqual([...fire.burning],[a]);
  fire.igniteAt(hit,2);
  assert.deepEqual([...fire.burning],[a,b]);
  fire.wetAt(hit,1);
  assert.deepEqual([...fire.burning],[b]);
  fire.wetAt(hit,2.75);
  assert.equal(fire.extinguished,2);
  fire.igniteAt(hit,4);
  assert.deepEqual([...fire.burning],[c]);
  fire.wetAt(hit,.1,c);
  assert.equal(fire.burning.size,0);
  assert.throws(()=>fire.igniteAt(hit,NaN),RangeError);
  assert.throws(()=>fire.wetAt(hit,-1),RangeError);
});

test('fire spreads one hop at a time and stops at masonry or open space',()=>{
  const w=physics(),fire=combustion(w,{burnTicks:10,spreadTicks:2});
  const parts=['wood','wood','wood','brick','wood'].map((material,i)=>
    w.add({id:'part'+i,x:i,y:.5,material,fixed:true}));
  assert.equal(fire.ignite(parts[3]),false);
  assert.ok(fire.ignite(parts[0]));
  const tick=()=>{fire.step();w.step();};
  tick();tick();
  assert.deepEqual([...fire.burning],parts.slice(0,2));
  tick();tick();tick();tick();
  assert.deepEqual([...fire.burning],parts.slice(0,3));
  const old=parts[1];
  w.remove(old.id);
  const replacement=w.add({id:old.id,y:.5,x:10,fixed:true});
  tick();
  assert.ok(!fire.burning.has(old)&&!fire.burning.has(replacement));
  assert.equal(fire.ignite(old),false);
  assert.throws(()=>combustion(w,{spreadTicks:0}),RangeError);
});

test('wet wood keeps earlier damage and a burnt joint leaves reusable debris',()=>{
  const w=physics(),fire=combustion(w,{burnTicks:6,wetTicks:3});
  const pier=w.add({id:'post',y:.5,fixed:true,detach:true});
  const deck=w.add({id:'deck',y:1.5,supports:['post'],detach:true});
  function tick(){fire.step();return w.step();}
  fire.ignite(pier);
  tick();tick();
  fire.wet(pier);fire.wet(pier);
  assert.equal(fire.extinguished,1);
  assert.equal(fire.ignite(pier),false);
  tick();tick();tick();
  assert.equal(pier.hp,8);
  assert.ok(fire.ignite(pier));
  tick();tick();tick();
  assert.ok(deck.fixed);
  assert.deepEqual(tick().filter(e=>e.type==='fall').map(e=>e.id),['post','deck']);
  assert.equal(fire.ignite(pier),false);
  assert.equal(w.bodies.get('post'),pier);
  assert.equal(fire.burning.size,0);
});

test('loose hit limits start after release, survive settling and break once',()=>{
  const w=physics();
  const slab=w.add({id:'slab',fixed:true,y:3,detach:true,spin:[0,0,0],looseHits:3});
  w.strike('slab');
  w.damage('slab',30);
  for(let i=0;i<160;i++)w.step();
  assert.equal(slab.hitsLeft,3);
  assert.equal(w.strike('slab'),2);
  slab.carried=true;
  w.strike('slab');
  slab.carried=false;
  assert.equal(w.strike('slab'),1);
  assert.equal(w.strike('slab'),0);
  assert.equal(w.bodies.has('slab'),false);
  w.strike('slab');
  assert.deepEqual(w.step(),[{type:'break',id:'slab',worn:true}]);
  assert.throws(()=>w.add({id:'bad',looseHits:0}),RangeError);
});

test('one hard throw counts once for both loose bodies even through bounces',()=>{
  const w=physics();
  const ball=w.add({id:'ball',x:-2,y:1,radius:.45,material:'rubber',looseHits:3});
  const box=w.add({id:'box',y:.5,looseHits:3});
  w.launch('ball',[12,0,0]);
  for(let i=0;i<180;i++)w.step();
  assert.equal(box.hitsLeft,2);
  assert.equal(ball.hitsLeft,2);
  w.launch('ball',[0,9,0]);
  for(let i=0;i<200;i++)w.step();
  assert.equal(ball.hitsLeft,1);
  assert.throws(()=>w.launch('ball',[1,NaN,0]),RangeError);
});

test('pitched roof retains its slope and collision bounds when the wall gives way',()=>{
  const sim=physics();
  sim.add({id:'wall',fixed:true,detach:true,y:.5});
  const angle=Math.PI/6;
  const roof=sim.add({id:'roof',size:[2,.2,1],y:2,tilt:angle,detach:true,supports:['wall']});
  const halfHeight=Math.sin(angle)+.1*Math.cos(angle);
  assert.ok(Math.abs(roof.extent[1]-halfHeight)<1e-8);
  const initial=roof.orientation.slice();
  sim.damage('wall',50);
  assert.equal(roof.fixed,false);
  assert.deepEqual(roof.orientation,initial);
  sim.step();
  assert.ok(roof.y<2);
  assert.throws(()=>sim.add({id:'invalid',tilt:NaN}),RangeError);
});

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

test('a tumbling slab settles on a face and stays still on level ground',()=>{
  const w=physics();
  const slab=w.add({id:'slab',size:[2,.4,1],y:4,material:'iron',spin:[4,1,-6]});
  for(let i=0;i<360;i++)w.step();
  assert.ok(Math.abs(Math.hypot(...slab.orientation)-1)<1e-9);
  assert.ok(Math.abs(slab.orientation[3])<.99);
  assert.ok(Math.abs(slab.y-slab.extent[1])<.002);
  assert.ok(Math.hypot(...slab.spin)<.001);
  const q=slab.orientation.slice();
  for(let i=0;i<120;i++)w.step();
  assert.deepEqual(slab.orientation,q);
  assert.throws(()=>w.add({id:'invalid',spin:[NaN,0,0]}));
});

test('a glancing ball generates torque, opposite offsets reverse the spin',()=>{
  function strike(x){
    const w=physics({gravity:0});
    const board=w.add({id:'board',y:5,size:[3,1,.5],material:'iron',spin:[0,0,0]});
    w.add({id:'ball',y:5,x,z:1,radius:.25,material:'iron',velocity:[0,0,-8]});
    for(let i=0;i<8;i++)w.step();
    return board.spin[1];
  }
  assert.equal(strike(0),0);
  assert.ok(strike(1)>.5);
  assert.ok(Math.abs(strike(1)+strike(-1))<1e-7);
});

test('an upright rotating plank contacts a ball above its original box',()=>{
  const w=physics({gravity:0});
  const plank=w.add({id:'p',y:5,size:[4,.2,.5],material:'iron',spin:[0,0,Math.PI]});
  for(let i=0;i<31;i++)w.step();
  assert.ok(plank.extent[1]>1.99&&plank.extent[0]<.12);
  plank.spin.fill(0);
  w.add({id:'ball',radius:.2,y:6.5,z:1,velocity:[0,0,-8],material:'rubber'});
  assert.ok(Array.from({length:8},()=>w.step()).flat().some(e=>e.type==='hit'));
});

test('settled rotating box falls again when its support is removed',()=>{
  const w=physics();
  w.add({id:'base',fixed:true,y:.5,size:[4,1,4]});
  const top=w.add({id:'top',y:1.5,spin:[0,0,0],material:'iron'});
  for(let i=0;i<120;i++)w.step();
  assert.ok(Math.abs(top.y-1.5)<.01);
  w.remove('base');
  for(let i=0;i<30;i++)w.step();
  assert.ok(top.y<.6);
});

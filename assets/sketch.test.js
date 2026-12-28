import test from 'node:test';
import assert from 'node:assert/strict';
import {sketchTools} from './sketch.js';
import {player} from './character.js';
const {describe,preset,styles,read}=sketchTools();

test('shape, color and unit parsing gives a reusable definition',()=>{
  const {body}=describe('A 135 cm stocky blue robot with gold trim, a big head and short legs');
  assert.equal(body.style,'robot');
  assert.equal(body.skeleton,'biped');
  assert.equal(body.height,1.35);
  assert.ok(body.headSize>1&&body.width>1&&body.legs<1);
  assert.equal(body.color,'#336ed0');
  assert.equal(body.accent,'#f1b83b');
  const wolf=describe('A silver long-legged wolf with a bushy tail').body;
  assert.ok(wolf.legs>1&&wolf.reach>1);
  assert.equal(describe('dark blue',wolf).body.reach,wolf.reach);
  assert.equal(describe('a cat with a tiny head').body.height,preset('cat').height);
  assert.equal(describe('some unimplemented traits').traits.length,0);
});

test('all supported looks animate on their own skeleton and preserve replay',()=>{
  for(const style of Object.keys(styles)){
    const spec=describe(style+' long legs, oversized head, long arms, long tail, long back').body;
    const p=player({character:spec});
    function run(){
      for(let i=0;i<80;i++)p.step(1/60,{forward:1,sprint:true,jump:i===14});
      p.group.updateMatrixWorld(true);
      const values=[];
      p.group.traverse(n=>values.push(...n.matrixWorld.elements));
      assert.ok(values.every(Number.isFinite));
      return values;
    }
    const first=run();p.reset();
    assert.deepEqual(run(),first);p.dispose();
  }
  assert.throws(()=>player({character:{style:'dog',skeleton:'biped'}}));
  assert.throws(()=>player({character:{headSize:NaN}}));
});

function raster(lines){
  const width=160,height=120;
  const data=new Uint8ClampedArray(width*height*4).fill(255);
  for(const [x,y,u,v] of lines){
    for(let n=0;n<=150;n++){
      const i=Math.round(x+(u-x)*n/150),j=Math.round(y+(v-y)*n/150);
      for(const a of [0,1,width,width+1])data.fill(22,4*(j*width+i+a),4*(j*width+i+a)+3);
    }
  }
  return {data,width,height};
}
test('leg fit depends on pixel geometry and supports an explicit correction',()=>{
  const human=y=>raster([[70,12,90,12],[90,12,90,30],[90,30,70,30],[70,12,70,30],
    [80,30,80,y],[45,42,115,42],[80,y,65,111],[80,y,95,111]]);
  const long=read(human(48)),short=read(human(77));
  assert.equal(long.detected,'biped');
  assert.ok(long.body.legs>short.body.legs);
  const animal=raster([[14,20,40,45],[40,45,123,45],[123,45,145,19],
    ...[40,56,100,120].map(x=>[x,45,x,103])]);
  assert.equal(read(animal).detected,'quadruped');
  const override=read(animal,'biped');
  assert.equal(override.detected,'quadruped');
  assert.equal(override.body.skeleton,'biped');
  assert.ok(read(raster([])).error);
  assert.ok(read(raster([[10,30,133,30]])).error);
  assert.throws(()=>read({width:40,height:30,data:[]}));
});

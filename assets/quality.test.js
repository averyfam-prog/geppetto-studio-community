import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitPlayerView,qualityPlan} from './quality.js';

test('quality handles sustained pressure and recovery without reacting to one stall',()=>{
  const q=qualityPlan();
  const frames=(n,ms)=>{for(let i=0;i<n;i++)q.sample(ms);};
  frames(100,16);frames(1,130);frames(90,16);
  assert.deepEqual(q.size,[1920,1080]);
  frames(750,32);
  assert.deepEqual(q.size,[960,540]);
  frames(1700,16);
  assert.deepEqual(q.size,[1920,1080]);
});
test('inspection and explicit presets remain stable',()=>{
  for(const config of [{fixed:true},{mode:'mobile'},{mode:'ultra'},{mode:'high'}]){
    const q=qualityPlan(config),size=q.size;
    for(let i=0;i<600;i++)assert.equal(q.sample(45),false);
    assert.deepEqual(q.size,size);
  }
  assert.equal(qualityPlan({fallback:true}).tier,'mobile');
  const phone=qualityPlan({mobile:true});
  assert.equal(phone.tier,'high');
  for(let i=0;i<1300;i++)phone.sample(16);
  assert.deepEqual(phone.size,[1920,1080]);
  assert.deepEqual(qualityPlan({mobile:true}).size,[1280,720]);
  assert.throws(()=>qualityPlan({mode:'unsupported'}));
});

test('phone rotation keeps perspective proportions within the pixel budget',()=>{
  for(const [w,h] of [[390,844],[844,390],[768,1024],[600,600],[360,800]]){
    const [x,y]=fitPlayerView([1280,720],w,h);
    assert(x*y<=1280*720&&Math.max(x,y)<=1280);
    assert(Math.abs(x/y-w/h)<.005);
  }
  assert.deepEqual(fitPlayerView([960,540],0,0),[960,540]);
});

test('decoration range falls only after pixels and recovers first',()=>{
  const q=qualityPlan({mobile:true,adaptiveDetail:true});
  for(let i=0;i<180;i++)q.sample(165);
  assert.deepEqual(q.size,[960,540]);
  assert.equal(q.detail,1);
  for(let i=0;i<550;i++)q.sample(33);
  assert.equal(q.detail,.5);
  for(let i=0;i<500;i++)q.sample(16);
  assert.equal(q.detail,.75);
  assert.deepEqual(q.size,[960,540]);
  for(let i=0;i<1100;i++)q.sample(16);
  assert.equal(q.detail,1);
  assert.deepEqual(q.size,[1280,720]);
});

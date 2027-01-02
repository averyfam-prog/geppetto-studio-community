import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three/webgpu';
import {climate,environment} from './climate.js';
import {particles} from './particles.js';
import {bursts} from './combat.js';
import {analyze} from './diagnostics.js';
import {contract} from '../portable/contracts.mjs';

const issues=code=>analyze({'entry.js':code}).findings;
test('weather sizes and coverage are independent at runtime and in diagnostics',()=>{
  const presets=contract('Studio.particles').presets;
  for(const [kind,{max}] of Object.entries(presets)){
    for(const radius of [.0001,max]){
      const fx=particles(kind,{radius,width:88,height:40,count:1});
      fx.dispose();
    }
    for(const radius of [0,max+.001,kind==='dust'?30:44,Infinity,NaN]){
      assert.throws(()=>particles(kind,{radius}),/width and height/);
      if(Number.isFinite(radius)){
        const [finding]=issues("Studio.particles('"+kind+"',{radius:"+radius+"})");
        assert.equal(finding.id,'GS212');
        assert.match(finding.repair,/width and height/);
      }
    }
  }
  assert.throws(()=>particles('snow',{radius:.25,stretch:9}),/stretch/);
  assert.equal(issues("Studio.particles('snow',{radius:.25,stretch:9})")[0].id,'GS212');
  assert.throws(()=>particles('dust',{burst:'false'}),/boolean/);
  const sky=particles('rain',{count:900,width:88,height:40});
  assert.equal(sky.step(.01),900);
  assert.throws(()=>sky.step(.01,{},501),/wind/);
  sky.dispose();
});
test('argument checks preserve unknown expressions and local shadowing',()=>{
  assert.deepEqual(issues("Studio.particles(kind,{radius:r});Studio.particles('rain',{radius:44,...opts});function custom(Studio){Studio.fog(1,-1)}"),[]);
  assert.deepEqual(issues("Studio.particles('rain',{count:1.5});Studio.bursts({wind:999});Studio.environment(ctx,{fogDistance:0});Studio.fog(1,.01)").map(f=>f.id),Array(4).fill('GS212'));
  assert.throws(()=>bursts({wind:NaN}),/wind/);
  assert.throws(()=>bursts({seed:-1}),/seed/);
  assert.throws(()=>bursts({capacity:4097}),/capacity/);
  assert.equal(issues('const T=Studio.THREE;new T.FogExp2(1,.0125)')[0].confidence,'advisory');
  assert.deepEqual(issues('Studio.fog(0xffffff,400);Studio.climate({fog:0});'),[]);
});
test('visibility in metres is explicit and stable across humidity and presets',()=>{
  for(const preset of ['alpine-dawn','forest-clearing','rainy-city','twilight-harbor','tropical-noon','storm-squall']){
    assert.ok(climate({preset}).fog<=.0045);
    for(const fogDistance of [1,400,100000]){
      const {fog}=climate({preset,fogDistance,humidity:1});
      assert.ok(Math.abs(Math.exp(-((fog*fogDistance)**2))-.5)<1e-10);
    }
  }
  const scene=new Scene();
  const env=environment({scene,camera:new PerspectiveCamera(),seed:42},{fogDistance:400});
  assert.equal(scene.fog.density,Math.sqrt(Math.LN2)/400);
  env.dispose();
  assert.equal(climate({fog:0}).fog,0);
  assert.equal(climate({fog:.005}).fog,.005);
  for(const fogDistance of [-1,0,100001,NaN,Infinity,'400'])assert.throws(()=>climate({fogDistance}),/fogDistance/);
  assert.throws(()=>climate({fog:0,fogDistance:400}),/Choose/);
});

import {isolateMirror} from './reflection.js';
import {waterPrompt,readWaterPrompt} from './water-prompt.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as three from 'three/webgpu';
import {wgslFn,uv,uniform,viewportLinearDepth,reflector} from 'three/tsl';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {bundle,catalog,select,search} from './library.js';
import {makeWaterStudy,waterscape} from './water-stage.js';
import {waterSurface} from './water.js';
import {random} from '../simulation.js';

const all=catalog();
const presets=all.filter(x=>x.category==='water');
const THREE={...three,wgslFn,uv,uniform,viewportLinearDepth,reflector,isolateMirror,waterSurface,waterscape};
const load=chosen=>Function('Studio',bundle(chosen)+'return Assets;')({THREE,random});
const assets=load(presets);

test('look turns a water sentence into a runnable entry with fixed art direction',()=>{
  const text=waterPrompt('glacial-lake',17,'dawn',{foam:0.8,deep:'#123abc'});
  const cli=fileURLToPath(new URL('./cli.js',import.meta.url));
  const entry=execFileSync(process.execPath,[cli,'look',text],{encoding:'utf8'});
  const scene=new three.Scene(),camera=new three.PerspectiveCamera();
  let step;
  Function('Studio','Assets',entry)({start(fn){step=fn({scene,camera});}},assets);
  step(1/60,new Set(),30);
  assert.equal(scene.children.length,1);
  assert.ok(camera.position.z>0);
  assert.match(entry,/glacial-lake",17,\{"foam":0.8,"deep":"#123abc"\},\{mood:"dawn"/);
});

test('portable prompts round trip every waterscape and mood with exact slider values',()=>{
  for(const {id} of presets){
    for(const mood of ['natural','dawn','noon','overcast','moonlight']){
      for(const [seed,params] of [[0,{}],[4294967295,{deep:'#142afe',foam:0.55,swell:0.005,reflection:0}]]){
        const text=waterPrompt(id,seed,mood,params);
        assert.deepEqual(readWaterPrompt(text,all,assets),{id,seed,mood,params});
      }
    }
  }
});

test('restore rejects off-step controls, unrelated assets and executable or malformed text',()=>{
  const valid=waterPrompt('alpine-lake',42,'dawn',{foam:0.5});
  for(const bad of ['foam=0.51','foam=4','foam=0.5, foam=0.3','deep=#bad','unknown=0',
    'constructor=2','__proto__=0','foam=NaN','foam=1; alert(1)']){
    assert.throws(()=>readWaterPrompt(valid.replace('foam=0.5',bad),all,assets));
  }
  for(const bad of [valid.replace('42','4294967296'),valid.replace('dawn','twilight'),
    valid.replace('alpine-lake','sun-pool'),valid.repeat(120),valid+' more']){
    assert.throws(()=>readWaterPrompt(bad,all,assets));
  }
});

test('physical water discovery resolves the reported misses',()=>{
  for(const [query,id] of Object.entries({
    'water reflections':'alpine-lake','waves swells':'open-ocean',
    'shoreline foam':'coastal-beach','river flow':'river-ribbon','mountain stream':'mountain-stream',
    'glacial lake':'glacial-lake','quiet forest pond':'forest-pond',
    'tropical lagoon':'tropical-lagoon','waterfall':'waterfall',
    'storm sea':'storm-sea','swamp':'swamp','flat mirror':'planar-mirror',
    'underwater dappled light':'sun-pool'
  })) assert.equal(search(all,query)[0]?.id,id,query);
});

test('river geometry, sampled current and signed bank distance agree through a bend',()=>{
  const river=assets.make('river-ribbon',42);
  const data=river.userData;
  data.setCourse([[0,-5,2],[0,0,4],[3,5,3]]);
  const center=data.sampleCourse(0,-5);
  assert.ok(center.inside && Math.abs(center.bankDistance-1)<1e-6);
  const bend=data.sampleCourse(3,5);
  assert.ok(bend.dx>0.4 && bend.dz>0.65);
  assert.ok(!data.sampleCourse(12,12).inside);
  assert.ok(!data.sampleCourse(0,-6).inside);
  assert.equal(data.flowAt(12,12).length(),0);
  data.setCourse([[0,0,2],[0,8,2]]).userData.configure({flow:2});
  assert.ok(Math.abs(data.sampleCourse(0.75,4).bankDistance-0.25)<0.00001);
  assert.equal(data.flowAt(0,4).z,2);
  assert.equal(data.flowAt(0,4).x,0);
  assert.ok(river.children[0].geometry.attributes.normal.getY(15)>0.9);
  assert.throws(()=>data.setCourse([[0,0,2],[0,0,3]]));
  assert.throws(()=>data.setCourse([[0,0,2],[0,1,-3]]));
  assert.throws(()=>data.fit({width:8}));
  assert.throws(()=>data.follow(0,0));
});

test('course placement round trips in world coordinates and optional banks retire safely',()=>{
  const g=assets.make('river-ribbon',42);
  g.position.set(8,4,27);
  const w=g.userData;
  w.setCourse([[0,0,4],[0,12,5],[4,24,6]]);
  const scratch={};
  for(let i=1;i<50;i++){
    const along=w.courseLength()*i/50;
    const p=w.courseAt(along,-0.75,scratch);
    assert.equal(p,scratch);
    const s=w.sampleCourse(p.x,p.z);
    assert.ok(s.inside && Math.abs(s.along-along)<0.02);
    assert.ok(Math.abs(s.across+0.75)<0.01);
  }
  assert.equal(w.courseAt(-1).inside,false);
  assert.equal(w.courseAt(3,8).inside,false);
  assert.throws(()=>w.courseAt(NaN));
  const banks=w.banks();
  assert.equal(banks.parent,g);
  const pos=banks.geometry.attributes.position;
  const s=w.constrain(20,27,0.5);
  assert.ok(s.clamped && Math.abs(s.across+1.22)<0.001);
  assert.ok(w.sampleCourse(8,26).pastStart);
  assert.ok(w.sampleCourse(30,60).pastEnd);
  assert.equal(w.constrain(8,27).clamped,false);
  assert.throws(()=>w.constrain(8,27,-1));
  assert.throws(()=>w.sampleCourse(undefined,0));
  assert.ok(pos.getY(0)>0 && pos.getY(7)<0 && pos.getY(14)>0);
  assert.ok(banks.geometry.attributes.normal.getY(7)>0.9);
  for(const side of [-1,1]) for(const t of [0,0.01,0.18,0.75,0.92,1]){
    const p=w.bankAt(8.6,side,t);
    const sample=w.sampleCourse(p.x,p.z);
    assert.equal(Math.sign(sample.across),side);
    if(t===0) assert.equal(p.y,4);
    if(t>0) assert.ok(p.y>4);
    // Confirm the point lies on the actual rendered mesh after translation.
    g.updateMatrixWorld();
    const cast=new three.Raycaster(new three.Vector3(p.x,10,p.z),new three.Vector3(0,-1,0));
    if(t<1) assert.ok(Math.abs(cast.intersectObject(banks)[0].point.y-p.y)<1e-5);
  }
  assert.throws(()=>w.bankAt(0,0));
  assert.throws(()=>w.bankAt(0,1,1.01));
  assert.throws(()=>w.banks({height:-1}));
  assert.equal(banks.parent,g);
  let disposed=0;
  for(const obj of [banks.material,banks.geometry]) obj.addEventListener('dispose',()=>disposed++);
  w.banks({margin:3});
  assert.equal(disposed,2);
  w.setCourse([[0,0,3],[1,0,3]]);
  assert.throws(()=>w.bankAt(0,1));
  assert.equal(g.children.length,1);
});

test('floating transforms are absolute and agree with the surface normal',()=>{
  const water=assets.make('open-ocean',42).userData;
  const obj=new three.Group();
  obj.position.set(3,7,-1);
  const up=new three.Vector3(0,1,0);
  for(const tick of [18,37,77,18]){
    const n=water.normalAt(3,-1,tick,0.3);
    water.float(obj,tick,0.5,0.18,0.3);
    assert.equal(obj.position.y,water.heightAt(3,-1,tick)+0.18);
    assert.ok(up.clone().applyQuaternion(obj.quaternion).distanceTo(n)<1e-6);
    assert.ok(n.y>0.7);
  }
  assert.throws(()=>water.normalAt(0,0,10,0));
  water.floatAt(obj,-42,8,66,{yaw:1.25,lift:0.1,radius:0.6});
  assert.deepEqual(obj.position.toArray(),[-42,water.heightAt(-42,8,66)+0.1,8]);
  assert.throws(()=>water.floatAt(obj,0,0,66,{radius:-1}));
  assert.equal(obj.position.x,-42);
});

test('a wake keeps bounded geometry, decays and resets when the boat teleports',()=>{
  const g=load([select(all,'boat-wake')]).make('boat-wake',42);
  const water=assets.make('forest-pond',42);
  const pos=g.children[0].geometry.attributes.position;
  const vertexCount=pos.count;
  for(let tick=0;tick<100;tick++) g.userData.follow(tick*0.17,Math.sin(tick/10),tick,water);
  assert.equal(g.children[0].visible,true);
  assert.equal(pos.count,vertexCount);
  assert.ok([...pos.array].every(Number.isFinite));
  for(let tick=100;tick<320;tick++) g.userData.follow(17,0,tick,water);
  assert.equal(g.children[0].visible,false);
  g.userData.follow(80,80,320,water);
  assert.equal(g.children[0].visible,false);
  g.userData.follow(81,81,321,water);
  assert.equal(g.children[0].visible,true);
  g.userData.reset();
  assert.equal(g.children[0].visible,false);
});

test('fit derives a wave scale independently from patch size and snaps only on mesh cells',()=>{
  const g=assets.make('alpine-lake',42);
  const w=g.userData;
  w.fit({width:1000,length:750,level:8});
  assert.deepEqual(g.scale.toArray(),[125,1,125]);
  for(let tick=0;tick<120;tick+=5){
    const x=tick*4.1-130, z=tick*2.3;
    const before=w.heightAt(x,z,tick);
    w.follow(x,z);
    assert.ok(Math.abs(before-8)<=0.025*1000/76+1e-8);
    assert.equal(w.heightAt(x,z,tick),before);
    assert.ok(Math.abs(g.position.x-x)<=1000/256);
    assert.ok(Math.abs(g.position.z-z)<=750/192);
    assert.equal(g.position.y,8);
  }
  const reference=w.heightAt(-82,235,60);
  w.fit({width:2000,length:2000,level:8,units:1000/76});
  assert.equal(w.heightAt(-82,235,60),reference);
});

test('a disabled reflection has no reflector or extra render target',()=>{
  const g=assets.make('alpine-lake',23,{reflection:0,swell:0});
  assert.equal(g.children[0].children.length,0);
  assert.equal(g.userData.heightAt(3,4,60),0);
  assert.throws(()=>g.userData.tune({reflection:0.7}));
  const w=assets.make('alpine-lake',23);
  assert.equal(w.children[0].children.length,1);
  w.children[0].material.dispose();
});

test('continuous weather changes preserve meshes, materials and buoyancy',()=>{
  const lake=assets.make('open-ocean',22);
  const w=lake.userData;
  const {geometry,material}=lake.children[0];
  const origin=w.heightAt(0.3,2.8,128);
  for(let i=0;i<=100;i++){
    const t=i/100;
    w.tune({swell:0.235*t,reflection:t,ripples:t*1.6,clarity:1+t,foam:t*2});
    assert.equal(lake.children[0].geometry,geometry);
    assert.equal(lake.children[0].material,material);
    assert.ok(Math.abs(w.heightAt(0.3,2.8,128)-origin*t)<1e-7);
  }
  assert.throws(()=>w.tune({swell:0,typo:1}));
  assert.equal(w.heightAt(0.3,2.8,128),origin);
  assert.throws(()=>w.tune({ripples:3}));
  assert.throws(()=>w.tune({deep:'#def'}));
});

test('reject invalid inputs at the boundary instead of propagating NaNs',()=>{
  const w=assets.make('open-ocean',7).userData;
  for(const value of [{width:0},{width:Infinity},{width:2,length:-1},{width:3,units:0}])
    assert.throws(()=>w.fit(value),/fit/);
  for(const opts of [{units:-2},{wavelength:0},{heading:NaN},{sun:[0,0,0]},
    {foamWidth:-1},{sunlight:'oops'},{glint:-1},{reflectionEvery:1.5},{reflectionEvery:0},
    {reflectionEvery:7},{refraction:-0.05},{refraction:0.16},{typo:3}])
    assert.throws(()=>w.configure(opts));
  assert.throws(()=>w.follow(undefined,1));
  assert.throws(()=>w.inspect('mirror'));
  for(const mode of ['reflection','depth','normal','foam','beauty']) w.inspect(mode);
});

test('each preset loads separately and the reference buoy follows its water',()=>{
  assert.ok(presets.length>=9);
  const heights=new Set();
  for(const item of presets){
    const api=load([item]);
    const g=api.make(item.id,42);
    const {sun,marker,group}=makeWaterStudy(THREE,random(42),item.id);
    assert.equal(marker.parent,group);
    g.userData.configure({sun:sun.toArray()});
    const y=g.userData.heightAt(marker.position.x,marker.position.z,99);
    assert.ok(Number.isFinite(y));
    heights.add(y);
    assert.equal(y,g.userData.heightAt(marker.position.x,marker.position.z,99));
  }
  assert.ok(heights.size>=8);
});

test('water fixtures fit the public API and simulation clock',()=>{
  for(const [file,ids] of [
    ['inlet',['alpine-lake','river-valley','solar-sky','folded-ridge']],
    ['water-check',['alpine-lake']],
    ['immersion',['underwater-haze','forest-pond','water-splash']]
  ]){
    const api=load(ids.map(id=>select(all,id)));
    const start=init=>{
      const update=init({scene:new three.Scene(),camera:new three.PerspectiveCamera(),seed:42});
      for(const tick of [0,30,195,315]) update(1/60,{},tick);
    };
    const entry=readFileSync(new URL('examples/'+file+'.js',import.meta.url),'utf8');
    Function('Studio','Assets','location',entry)({THREE,start},api,{search:''});
  }
});

test('one call adds a playable basin, optional dressing, lights and water',()=>{
  for(const id of ['forest-pond','river-ribbon','open-ocean']){
    const scene=assets.waterscape(id,42,{}, {buoy:true});
    const camera=new three.PerspectiveCamera();
    scene.userData.frame(camera);
    assert.ok(camera.position.y>0);
    const {surface,groundAt}=scene.userData;
    assert.ok(surface.parent===scene && groundAt(0,0)<0);
    assert.equal(scene.children.filter(x=>x.isLight).length,3);
    scene.userData.update(95);
  }
  const dark=assets.waterscape('swamp',42,{}, {lights:false,sky:false});
  assert.equal(dark.children.filter(x=>x.isLight).length,0);
  assert.throws(()=>assets.waterscape('swamp',42,{}, {lites:false}));
});

test('submerged camera effect and splash pool reset on surface crossing',()=>{
  const api=load(['alpine-lake','underwater-haze','water-splash'].map(id=>select(all,id)));
  const lake=api.make('alpine-lake',42);
  const fog=api.make('underwater-haze',42);
  const splash=api.make('water-splash',42);
  const camera=new three.PerspectiveCamera(55,16/9,0.05,100);
  for(const y of [3,0,-1,-2,2]){
    camera.position.y=y;
    fog.userData.follow(camera);
    assert.equal(fog.visible,y<0);
  }
  splash.userData.reset();
  splash.userData.burst(1,3,5,lake);
  assert.equal(splash.position.y,lake.userData.heightAt(1,3,5));
  splash.userData.update(24);
  assert.ok(splash.children.every(x=>x.visible));
  splash.userData.update(200);
  assert.ok(splash.children.every(x=>!x.visible));
});

test('mirrors isolate other depth readers and restore visibility on failed draw',()=>{
  const scene=new three.Scene();
  const ordinary=new three.Group(),skip=new three.Group(),disabled=new three.Group();
  skip.userData.skipReflection=disabled.userData.skipReflection=true;
  disabled.visible=false;
  scene.add(ordinary,skip,disabled);
  const node={updateBefore(){
    assert.ok(ordinary.visible && !skip.visible && !disabled.visible);
    throw Error('failed draw');
  }};
  isolateMirror(node);
  assert.throws(()=>node.updateBefore({scene}),/failed draw/);
  assert.ok(skip.visible && !disabled.visible);
});

test('footstep ripples respect water boundaries, distance and reset',()=>{
  const w=assets.make('alpine-lake',23,{reflection:0,swell:0}).userData;
  assert.equal(w.footsteps({x:9,y:0,z:0},1),false);
  assert.equal(w.footsteps({x:0,y:0,z:0},2),true);
  assert.equal(w.footsteps({x:.2,y:0,z:0},3),false);
  assert.equal(w.footsteps({x:.62,y:0,z:0},4),true);
  w.clearImpacts();
  assert.equal(w.footsteps({x:.62,y:0,z:0},5),true);
  assert.equal(w.footsteps({x:.62,y:2,z:0},6),false);
});

test('open ocean samples rendered triangles and follows on whole cells',()=>{
  const w=assets.make('open-ocean',42,{}).userData;
  w.fit({width:1200,length:1200,units:20});
  w.configure({wavelength:1.4,heading:250});
  const {columns,rows,cellWidth:x,cellLength:z}=w.surfaceInfo();
  assert(columns>128&&rows>96);
  for(const t of [0,150,480]){
    const expected=.5*w.heightAt(0,0,t)+.25*(w.heightAt(x,0,t)+w.heightAt(0,z,t));
    assert(Math.abs(w.surfaceAt(.25*x,.25*z,t)-expected)<1e-8);
    w.follow(104,206);
    assert(Math.abs(w.surfaceAt(.25*x,.25*z,t)-expected)<1e-8);
    w.follow(0,0);
  }
});

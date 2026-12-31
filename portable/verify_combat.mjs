import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {init,build} from './project.mjs';
import {pathToFileURL} from 'node:url';

const folder=join(mkdtempSync('evidence/combat-'),'game');
init(folder,'world');
const config=join(folder,'studio.json');
writeFileSync(config,JSON.stringify({...JSON.parse(readFileSync(config)),music:'ambient'}));
writeFileSync(join(folder,'entry.js'),`Studio.start(({scene,camera,seed})=>{
  const params=new URLSearchParams(location.search);
  const pool=Studio.navalCombat({capacity:64}),view=Studio.shotView({capacity:64});
  const fx=params.has('particles')?Studio.bursts({capacity:64,seed}):null;
  const cues=Studio.feedback({particles:fx,sound:Assets.sound,listener:()=>({x:0,z:0,yaw:0})});
  const ships=[{id:'left',x:-10,z:0,hp:8,yaw:0},{id:'right',x:10,z:0,hp:8,yaw:0}];
  const events=[];
  scene.add(view.group);if(fx)scene.add(fx.group);
  camera.position.set(0,12,20);camera.lookAt(0,0,0);
  return (dt,keys,tick)=>{
    if(!tick){
      for(const [i,s] of ships.entries()){
        if(!pool.salvo(s,ships,i?-1:1,8))throw Error('Failed volley');
        cues.emit({type:'cannon',x:s.x,z:0},tick);
      }
    }
    for(const e of pool.step(dt,ships)){events.push([tick,e.type,e.id]);cues.emit(e,tick)}
    fx?.step(dt);view.update(pool.shots);
    window.gameState={events,shots:pool.shots.length,particles:fx?.group.count??0,wrecks:pool.wrecks.size};
  };
},{controls:false})`);
const {directory}=build(folder);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
let reference;
try{
  for(const gl of [false,true])for(const particles of [false,true])for(const muted of [true,false]){
    const p=await app.newPage({offline:true});
    if(gl)await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42'+(particles?'&particles':''));
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    await p.mouse.click(80,80);
    await p.waitForFunction(()=>Assets.sound.status().state==='running');
    const state=await p.evaluate(m=>{
      Assets.sound.mute(m);studioStep(10);
      const peak=gameState.particles;
      for(let i=0;i<12;i++)studioStep(30);
      return {...gameState,peak,backend:report.backend,errors:report.errors,muted:Assets.sound.status().muted};
    },muted);
    assert.equal(state.backend,gl?'webgl2':'webgpu');
    assert.equal(state.muted,muted);assert.equal(!!state.peak,particles);
    assert.deepEqual(state.errors,[]);assert.equal(state.shots+state.particles,0);
    assert.equal(state.wrecks,2);assert.equal(state.events.filter(e=>e[1]==='loot').length,2);
    reference??=state.events;
    assert.deepEqual(state.events,reference);
    console.log(state.backend,{particles,muted},state.events.length,'PASS');
    await p.close();
  }
}finally{await app.close()}

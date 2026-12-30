// Replays six synthetic briefs after manual review of the model's data.
// No model-supplied JavaScript is executed. Only schema-checked JSON reaches compose.
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,archive} from './project.mjs';
import {compose} from './compose.mjs';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {Scene} from 'three/webgpu';
import {venue} from '../assets/drive/venue.js';
import {vehicle} from '../assets/drive/vehicle.js';

function raceRoute(spec){
  const road=venue(new Scene(),42,{layout:spec.layout,theme:spec.theme});
  const car=vehicle('coupe',road);
  car.reset(road.track.at(0,-2));
  const g=road.track.progress(12),route=[];
  for(let i=0;i<6200&&g.laps<spec.laps;i++){
    const {turn,gas}=road.track.pace(car.state,{speed:26});
    const input={gas:Math.round(gas),turn:Math.round(turn)};
    g.update(car.step(input,1/60));
    const held=[input.gas>0?'ArrowUp':input.gas<0?'ArrowDown':'',input.turn>0?'ArrowRight':input.turn<0?'ArrowLeft':''].filter(Boolean);
    if(route.at(-1)?.[1].join()===held.join())route.at(-1)[0]++;
    else route.push([1,held]);
  }
  assert.equal(g.laps,spec.laps);
  return route;
}
const input=process.argv[2];
if(!input)throw Error('Expected a directory with 0.json to 5.json');
const out=mkdtempSync('evidence/six-');
console.log(out);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
let failed=0;
try{
  for(let i=0;i<6;i++){
    const p=await app.newPage({offline:true,viewport:{width:1280,height:720}});
    try{
      const folder=join(out,String(i)),file=join(input,i+'.json');
      const spec=JSON.parse(readFileSync(file,'utf8'));
      assert.equal(spec.template,['story','race','skirmish'][Math.floor(i/2)]);
      compose(folder,file);
      const {directory}=build(folder);
      archive(directory,folder+'.zip');
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
      await p.waitForFunction(()=>window.report?.ready||window.report?.errors?.length);
      assert.deepEqual(await p.evaluate(()=>report.errors),[]);
      const step=n=>p.evaluate(n=>{studioStep(n);if(report.errors.length)throw Error(JSON.stringify(report.errors));return window.gameState},n);
      const press=async(k,n=1)=>{await p.keyboard.down(k);const s=await step(n);await p.keyboard.up(k);await step(1);return s;};
      const shot=async tag=>{await step(0);await p.waitForTimeout(550);await p.screenshot({path:join(out,i+'-'+tag+'.png')});};
      const initial=await step(3);
      if(i===5)assert.equal(await p.evaluate(()=>report.style),'dark-fantasy');
      await shot('start');
      if(i<2){
        const approach=async distance=>{
          const a=await step(1);
          await press('ArrowUp',Math.round((a.z-a.story.targets[0].z-distance)*20));
        };
        await approach(1.7);
        let s=await press('Space');
        assert.equal(s.story.index,1);
        for(let j=0;j<6&&s.dialog;j++)s=await press('Space');
        assert.ok(!s.dialog&&s.story.inventory.length);
        await approach(1);
        if(i===0){
          assert.equal((await press('Space')).story.index,2);
          await approach(1.9);
          await shot('duel');
          for(let j=0;j<2;j++){
            await p.keyboard.down('KeyG');
            for(let a=0;a<45;a++){s=await step(4);if(s.story.fight?.open)break;}
            await p.keyboard.up('KeyG');
            assert.ok(s.story.fight?.open);
            s=await press('KeyF',16);
          }
          assert.equal(s.story.index,3);
        }else{
          assert.equal((await press('Space')).story.progress,0);
          for(const [key,ticks] of [['KeyD',35],['KeyA',70],['KeyD',35]]){
            await press(key,ticks);s=await press('Space');
          }
          assert.equal(s.story.index,2);
        }
        await approach(1.6);
        assert.ok((await press('Space')).story.complete);
      }else if(i<4){
        const route=raceRoute(spec);
        writeFileSync(join(out,i+'-drive.json'),JSON.stringify(route));
        const s=await p.evaluate(route=>{
          let held=[];
          for(const [ticks,keys] of route){
            for(const k of held)if(!keys.includes(k))window.dispatchEvent(new KeyboardEvent('keyup',{code:k}));
            for(const k of keys)if(!held.includes(k))window.dispatchEvent(new KeyboardEvent('keydown',{code:k}));
            held=keys;studioStep(ticks);
            if(gameState.outcome)break;
          }
          for(const k of held)window.dispatchEvent(new KeyboardEvent('keyup',{code:k}));
          return gameState;
        },route);
        console.log('race',s.laps,s.gates,s.rival,s.outcome);
        assert.equal(s.outcome,'victory');
      }else{
        assert.equal((await press('Space',600)).outcome,'defeat');
        await press('KeyR');await p.keyboard.down('Space');
        await press('ArrowDown',i===4?100:80);
        await press('ArrowUp',120);
        const result=await press('ArrowDown',390);
        await p.keyboard.up('Space');
        assert.equal(result.outcome,'victory');
      }
      await shot('finish');
      const r=await press('KeyR');
      assert.ok(Math.abs(initial.z-r.z)<.01&&!r.outcome&&!r.story?.complete);
      assert.deepEqual(errors,[]);assert.deepEqual(await p.evaluate(()=>report.errors),[]);
      console.log(i,spec.title,'PASS');
    }catch(e){failed++;console.error(i,e.message);}
    finally{await p.close();}
  }
}finally{await app.close()}
if(failed)process.exitCode=1;

import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {init,build} from './project.mjs';
import {browser} from './config.mjs';
import {chromium} from 'playwright-core';
const dir=mkdtempSync('evidence/islands-'),folder=join(dir,'game');
console.log(dir);
init(folder,'voyage');
writeFileSync(join(folder,'entry.js'),"Studio.voyage({layout:true,environment:{preset:'tropical-noon'},setup({town,towns}){window.towns=towns;window.house=town.houses[0].inside;}})");
const {directory}=build(folder);
const app=await chromium.launch({executablePath:browser()});
try{
  for(const gl of [false,true]){
    const p=await app.newPage({offline:true,viewport:{width:1280,height:720}});
    if(gl)await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    const step=n=>p.evaluate(n=>{studioStep(n);return gameState},n);
    const press=async key=>{await p.keyboard.down(key);const v=await step(1);await p.keyboard.up(key);await step(1);return v};
    const shot=name=>p.screenshot({path:join(dir,(gl?'gl':'gpu')+name+'.jpg')});
    const initial=await press('Space');
    console.log(initial.port,await p.evaluate(()=>window.house));
    for(let i=0;i<2;i++){
      const start=await press('Space');
      assert.equal(start.mode,'sea');
      assert.equal((await press('KeyM')).fullMap,true);await press('KeyM');
      await p.keyboard.down('KeyW');
      const mid=await step(315);await shot('sailing'+i);
      assert(Math.abs(mid.worldZ-start.worldZ)>70);
      const end=await step(430);await p.keyboard.up('KeyW');
      console.log(mid.worldZ,end.worldZ,end.nearest,end.land);
      assert(end.land&&end.nearest!==start.port);
      const arrived=await press('Space');assert.equal(arrived.visited,i+1);
      assert(Math.hypot(arrived.worldX-end.worldX,arrived.worldZ-end.worldZ)<18);
      const move=async(key,n)=>{await p.keyboard.down(key);const s=await step(n);await p.keyboard.up(key);return s};
      await move('KeyW',320);await shot('walk'+i);
      const inside=await move('KeyA',124);
      console.log('interior',inside.x,inside.z,inside.inside);
      assert(inside.inside);
      await shot('interior'+i);
      await move('KeyD',124);
      const back=await move('KeyS',320);
      assert(back.board);
    }
    assert.equal((await step(2)).port,initial.port);
    assert.equal(await p.evaluate(()=>new Set([...window.towns.values()].map(t=>t.group)).size),2);
    assert.equal(await p.evaluate(()=>new Set([...window.towns.values()].map(t=>t.people[0])).size),2);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);await p.close();
  }
}finally{await app.close()}

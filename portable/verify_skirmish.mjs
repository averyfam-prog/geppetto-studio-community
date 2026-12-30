import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=mkdtempSync('evidence/skirmish-');
console.log(out);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  for(const name of ['drive','skirmish']){
    const folder=join(out,name);
    init(folder,name);
    const {directory}=build(folder);
    const p=await app.newPage({offline:true,viewport:{width:1280,height:720}});
    p.on('pageerror',e=>console.error(e.message));
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42&layout=field&vehicle=buggy');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors?.length);
    const step=n=>p.evaluate(n=>{studioStep(n);if(report.errors.length)throw Error(JSON.stringify(report.errors));return window.gameState},n);
    await step(3);
    const shot=async tag=>{await step(0);await p.waitForTimeout(600);await p.screenshot({path:join(out,tag+'.png')});};
    await shot(name);
    if(name==='skirmish'){
      for(const key of [null,'ArrowDown']){
        if(key)await p.keyboard.down(key);
        await p.keyboard.down('Space');
        const first=await step(65);
        assert.ok(first.warning&&first.locked&&first.hits>0);
        if(!key)await shot('warning');
        const s=await step(540);
        console.log(key,s.outcome,s.hp,s.hits,s.range);
        assert.notEqual(s.outcome,'victory');
        if(!key)assert.equal(s.outcome,'defeat');
        if(key)await p.keyboard.up(key);
        await p.keyboard.up('Space');
        await p.keyboard.down('KeyR');const r=await step(1);await p.keyboard.up('KeyR');
        assert.ok(!r.started&&!r.shots&&!r.incoming&&r.hp===100&&r.tankHP===100);
      }
      await p.keyboard.down('Space');
      await p.keyboard.down('ArrowDown');await step(100);await p.keyboard.up('ArrowDown');
      await p.keyboard.down('ArrowUp');await step(120);await p.keyboard.up('ArrowUp');
      await p.keyboard.down('ArrowDown');
      assert.equal((await step(360)).outcome,'victory');
      await shot('win');
    }
    await p.close();
  }
}finally{await app.close()}

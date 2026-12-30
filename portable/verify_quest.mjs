import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const out=mkdtempSync('evidence/quest-');
console.log(out);
const folder=join(out,'starter');
init(folder,'quest');
const {directory}=build(folder);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  for(const mobile of [false,true]){
    const page=await app.newPage({offline:true,hasTouch:mobile,
      viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors?.length);
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    const step=n=>page.evaluate(n=>{studioStep(n);return gameState;},n);
    async function press(k,n=1){
      await page.keyboard.down(k);
      const snapshot=await step(n);
      await page.keyboard.up(k);
      await step(1);
      return snapshot;
    }
    const start=await step(1);
    let s=start;
    for(let i=0;i<15&&!s.prompt;i++)s=await press('ArrowUp',6);
    s=await press('ArrowUp',10);
    assert.match(s.prompt,/Edith/);
    if(mobile){
      await page.locator('[data-player-key=Space]').tap();
      s=await step(1);
      await step(1);
    }else s=await press('Space');
    assert.ok(s.dialog&&s.story.met);
    assert.equal((await press('ArrowUp',20)).z,s.z);
    await page.screenshot({path:join(out,mobile?'touch.png':'desktop.png')});
    assert.equal((await press('Space')).dialog,'');
    const book=await press('KeyJ');
    assert.ok(book.journal&&book.notes.length===1);
    assert.equal((await press('ArrowUp',20)).z,book.z);
    await press('KeyJ');
    assert.ok((await press('KeyG')).guard);
    assert.ok((await press('KeyF',13)).contact);
    const again=await press('KeyR');
    assert.equal(again.story.met,false);assert.deepEqual(again.notes,[]);
    assert.equal(again.z,start.z);
    assert.deepEqual(errors,[]);
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    await page.close();
    console.log(mobile?'touch':'desktop','PASS');
  }
}finally{await app.close()}

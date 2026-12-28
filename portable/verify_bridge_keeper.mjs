import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build} from './project.mjs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {cpSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';

const root=mkdtempSync(join(tmpdir(),'bridge-keeper-'));
const project=join(root,'project');
cpSync('games/bridge-keeper',project,{recursive:true,filter:p=>!p.endsWith('builds')});
const {directory,warnings}=build(project);
assert.deepEqual(warnings??[],[]);
const app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
try{
  for(const [width,height] of [[960,620],[390,844]]){
    const page=await app.newPage({viewport:{width,height},hasTouch:true,offline:true});
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const step=async n=>page.evaluate(n=>{
      window.studioStep(n);
      const o=document.querySelector('output');
      return {quest:window.quest?.stage,errors:window.report.errors,text:o?.textContent,...o?.dataset};
    },n);
    async function press(name){
      await page.getByRole('button',{name,exact:true}).tap();
      return step(1);
    }
    const aim=async (x,y,ticks)=>{
      if(width===960)await page.mouse.click(x,y);
      else await page.touchscreen.tap(x,y);
      return step(ticks);
    };
    const walk=async(key,n)=>{
      await page.keyboard.down(key);await step(n);await page.keyboard.up(key);return step(1);
    };
    await step(2);

    const tap=(x,y,a,b,t=40)=>width===960?aim(x,y,t):aim(a,b,t);
    const stage=async n=>assert.equal((await step(1)).quest,n);
    await stage(1);
    await press('Gravity');
    assert.equal((await tap(300,373,71,430,50)).lifted,'looseL');
    await tap(480,384,195,425,55);
    await stage(2);
    await step(510);
    await press('Retry');
    assert.ok(+(await step(5)).burning);
    await press('Water');
    await tap(362,289,114,380,35);
    await stage(3);

    await press('Demolition');
    const tree=await tap(210,385,9,437,100);
    await step(1);
    const log=JSON.parse(tree.wear).find(a=>a[0].startsWith('looseLog'));
    assert.ok(log);
    await press('Gravity');
    await aim(log[2],log[3],40);
    await stage(3);
    await tap(480,384,195,425,60);
    await stage(4);
    await press('Demolition');
    await tap(598,289,276,380,90);
    await stage(4);
    await press('Gravity');
    assert.match((await tap(597,362,270,425,25)).lifted,/^workshop-/);
    await walk('KeyD',48);
    await walk('KeyW',66);
    await stage(5);

    // Restart at the bridge, then deliberately shoot the wrong pier first.
    await press('Retry');
    await walk('KeyD',46);
    await step(50);
    await stage(5);
    await press('Paintball');
    await tap(244,148,47,318);
    assert.equal(await page.evaluate(()=>window.quest.progress),0);
    await tap(480,148,195,318);
    await tap(244,148,47,318);
    await tap(716,148,343,318);
    await stage(6);
    await walk('KeyW',28);
    await step(50);
    await stage(6);
    await press('Flame');
    await tap(499,221,207,366,90);
    await stage(7);
    await press('Replay');
    await stage(1);
    await press('Hint');
    assert.match(await page.locator('body').innerText(),/Select Gravity/);
    console.log('Passed',width,height);
    assert.deepEqual(errors,[]);
    assert.deepEqual((await step(1)).errors,[]);
    await page.close();
  }
}finally{await app.close()}

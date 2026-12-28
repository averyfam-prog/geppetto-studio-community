import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';

const root=mkdtempSync(join(tmpdir(),'playground-'));
const project=join(root,'study');
init(project,'playground');
const {directory,warnings}=build(project);
assert.deepEqual(warnings??[],[]);
const app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
try{
  for(const [width,height] of [[960,620],[390,844]]){
    const page=await app.newPage({viewport:{width,height},hasTouch:true,offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const step=async n=>page.evaluate(n=>{
      window.studioStep(n);
      const o=document.querySelector('output');
      return {errors:window.report.errors,text:o.textContent,...o.dataset};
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
    const target=ticks=>width===960?aim(484,280,ticks):aim(197,405,ticks);
    await step(2);
    await page.screenshot({path:join(root,width+'-start.png')});
    assert.match((await target(75)).text,/1 thrown.*0 fallen/);
    await press('Reset');
    await press('Iron');
    assert.match((await target(110)).text,/1 thrown.*3 fallen/);
    await press('Crater');
    const crater=width===960?await aim(557,353,80):await aim(226,481,80);
    assert.match(crater.text,/1 crater/);
    await page.screenshot({path:join(root,width+'-impact.png')});
    const paused=await press('Pause');
    assert.equal((await step(80)).tick,paused.tick);
    const fresh=await press('Reset');
    assert.equal(fresh.bodies,'17');
    assert.equal(fresh.broken,'0');
    assert.match(fresh.text,/0 thrown.*0 fallen.*0 craters/);
    await press('Lift');
    if(width===960)await aim(310,351,1);
    else await aim(100,446,1);
    assert.match(await page.locator('#lab p').innerText(),/anywhere/);
    const end=await target(100);
    assert.match(end.text,/1 thrown/);
    assert.deepEqual([...errors,...end.errors],[]);
    await page.close();
    console.log('Passed',width,height,root);
  }
}finally{await app.close()}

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
    for(const id of ['span1','span1L','span1R','pier11','pier12','crate1']){
      await press('Reset');
      await press('Iron');
      const fall=await target(52);
      const mid=JSON.parse(fall.pieces).find(p=>p[0]===id);
      assert.ok(mid[7]>0);
      assert.equal(fall.debris,'6');
      if(id==='span1')await page.screenshot({path:join(root,width+'-fall.png')});
      const collapse=await step(270);
      assert.equal(collapse.debris,'6');
      const rest=JSON.parse(collapse.pieces).find(p=>p[0]===id);
      assert.equal(rest[7],0);
      assert.equal((await step(120)).pieces,collapse.pieces);
      if(id==='span1')await page.screenshot({path:join(root,width+'-rest.png')});
      await press('Lift');
      const pickup=await aim(rest[1],rest[2],1);
      assert.equal(pickup.held,id);
      const toss=width===960?await aim(340,265,12):await aim(117,394,12);
      const flying=JSON.parse(toss.pieces).find(p=>p[0]===id);
      const thrown=await step(380);
      const end=JSON.parse(thrown.pieces).find(p=>p[0]===id);
      assert.equal(end[7],0,'thrown piece settles');
      assert.ok(+thrown.debris>=6);
      if(id==='span1')assert.ok(+thrown.debris>=12,'a square hit releases the adjacent span');
      assert.equal(thrown.held,'');
      assert.match(thrown.text,/2 thrown/);
      assert.ok(flying[7]>1);
      assert.notDeepEqual(flying.slice(3,7),rest.slice(3,7));
      assert.deepEqual(thrown.errors,[]);
    }
    await press('Reset');
    await press('Crater');
    const crater=width===960?await aim(557,353,80):await aim(226,481,80);
    assert.match(crater.text,/1 crater/);
    await page.screenshot({path:join(root,width+'-impact.png')});
    await press('Iron');
    const settled=width===960?await aim(557,360,320):await aim(226,486,320);
    assert.deepEqual(settled.errors,[]);
    await page.screenshot({path:join(root,width+'-gravity.png')});
    assert.ok(+settled.ballHeight<-.55);
    const paused=await press('Pause');
    assert.equal((await step(80)).tick,paused.tick);
    const fresh=await press('Reset');
    assert.equal(fresh.trees,'8');
    assert.equal(fresh.broken,'0');
    assert.match(fresh.text,/0 thrown.*0 fallen.*0 craters/);
    await press('Lift');
    if(width===960)await aim(310,351,1);
    else await aim(100,446,1);
    assert.match(await page.locator('#lab p').innerText(),/anywhere/);
    const end=await target(100);
    assert.match(end.text,/1 thrown/);
    assert.deepEqual([...errors,...end.errors],[]);
    const tap=(x,y,mx,my,n=105)=>width===960?aim(x,y,n):aim(mx,my,n);
    const iron=async (...xy)=>{
      await press('Reset');
      await press('Iron');
      const result=await tap(...xy);
      assert.deepEqual(result.errors,[]);
      return result;
    };
    const tree=await iron(222,367,51,455,135);
    assert.equal(tree.trees,'7');
    assert.equal(tree.logs,'1');
    assert.match(tree.text,/1 fallen/);
    await press('Lift');
    await tap(252,395,68,469,1);
    assert.match(await page.locator('#lab p').innerText(),/anywhere/);
    assert.match((await target(110)).text,/2 thrown/);
    assert.ok(+(await iron(728,192,337,355)).trees<8);
    assert.ok(+(await iron(267,331,77,434)).rocks<+fresh.rocks);
    assert.equal((await iron(440,430,171,491)).pad,'false');
    const water=await iron(840,350,380,450,122);

    assert.equal(water.splashes,'1');
    await press('Reset');
    await press('Crater');
    assert.match((await tap(380,480,140,524)).text,/1 crater/);
    assert.equal((await press('Reset')).bodies,fresh.bodies);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Passed',width,height,root);
  }
}finally{await app.close()}

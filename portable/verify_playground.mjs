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
    const pickups=[
      ['span1',437,434,171,494],['span1L',460,232,183,374],['span1R',516,365,218,453],
      ['pier11',510,237,213,383],['pier12',453,373,179,459],['crate1',523,168,219,339]
    ];
    for(const [id,x,y,mx,my] of pickups){
      await press('Reset');
      await press('Iron');
      const collapse=await target(480);
      assert.equal(collapse.debris,'6');
      await press('Lift');
      if(id==='span1')await page.screenshot({path:join(root,width+'-bridge.png')});
      const pickup=width===960?await aim(x,y,1):await aim(mx,my,1);
      assert.equal(pickup.held,id);
      const thrown=width===960?await aim(340,265,160):await aim(117,394,160);
      assert.equal(thrown.held,'');
      assert.match(thrown.text,/2 thrown/);
      assert.ok(+thrown.debris>=12,'throw should release the neighbouring span');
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

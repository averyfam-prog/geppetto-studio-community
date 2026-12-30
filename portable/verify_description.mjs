import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root=mkdtempSync('evidence/overrides-');
console.log(root);
const dir=join(root,'fixture');
init(dir,'voyage',{description:true});
const game={schemaVersion:1,template:'voyage',title:'Copper Wind',ports:['Bay','Cape','Quay'],
  goods:['Spices','Tea'],captain:'Rose',economy:{startingGold:149,capacity:1},goal:150};
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  const frames=[];
  for(const [label,options] of Object.entries({base:{},flag:{flag:'#00ff00'},day:{mood:'daylight'},foam:{ocean:{foam:0}},swell:{ocean:{swell:.01}}})){
    writeFileSync(join(dir,'game.json'),JSON.stringify({...game,...options}));
    const {directory}=build(dir);
    const p=await app.newPage({offline:true,viewport:{width:1200,height:675}});
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const step=n=>p.evaluate(n=>{studioStep(n);return gameState;},n);
    const click=async name=>{await p.getByRole('button',{name,exact:true}).first().click();return step(1);};
    await step(15);
    assert.match(await p.locator('body').innerText(),/Copper Wind/i);
    const start=await click('Begin voyage');
    assert.equal(start.gold,149);
    assert.equal(start.won,false);
    assert.match(await p.locator('body').innerText(),/Captain Rose/);
    await click('Trade');
    assert.match(await p.locator('body').innerText(),/Spices/);
    await click('Buy');
    assert(await p.getByRole('button',{name:'Buy'}).first().isDisabled());
    await click('Leave market');await click('Board ship');
    await p.keyboard.down('ArrowUp');
    await step(250);await p.waitForTimeout(300);
    const image=await p.screenshot({path:join(root,label+'.png')});
    for(const frame of frames)assert(!frame.equals(image),label+' has no visible effect');
    frames.push(image);
    assert((await step(480)).land);
    await p.keyboard.up('ArrowUp');
    const arrived=await click('Disembark');
    assert.equal(arrived.port,'Cape');
    assert.equal(arrived.destination,'Quay');
    await click('Trade');
    const sale=await click('Sell');
    assert(sale.won&&sale.gold===159);
    await click('Leave market');
    const reset=await click('Restart');
    assert(!reset.won&&reset.gold===149);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    await p.close();
    console.log(label,'PASS');
  }
}finally{await app.close();}

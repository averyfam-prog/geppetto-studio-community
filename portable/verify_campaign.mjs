// Run against a newly initialized campaign study in a disposable browser profile.
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build} from './project.mjs';
import {listen,readGame} from './server.mjs';
import assert from 'node:assert/strict';

const {directory}=build(process.argv[2]);
const routes=new Map(Object.entries(readGame(directory)).map(([name,data])=>['/'+name,{data,type:name.split('.').pop()}]));
const {server,url}=await listen(routes);
let app;
try{
  app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
  const context=await app.newContext();
  let page=await context.newPage();
  const address=url+'index.html';
  async function verify(id){
    await page.waitForFunction(id=>window.report?.errors?.length||
      (window.report?.ready&&window.Studio?.campaign?.id===id),id,{timeout:20000});
    const result=await page.evaluate(()=>({
      errors:report.errors,zone:Studio.campaign.id,player:Studio.campaign.player,
      local:Studio.campaign.local,entrance:Studio.campaign.entrance,
      scripts:[...document.scripts].map(s=>s.src.split('/').pop()).filter(s=>s.startsWith('zone-')),
      canvases:document.querySelectorAll('canvas').length
    }));
    assert.deepEqual(result.errors,[]);
    assert.equal(result.zone,id);
    assert.equal(result.canvases,1);
    assert.deepEqual(result.scripts,['zone-'+id+'.js']);
    console.log(id,result.local,result.entrance);
    return result;
  }
  await page.goto(address);
  await verify('forest');
  await page.keyboard.press('Enter',{delay:100});
  assert.equal((await verify('flight')).player.compass,true);
  await page.close();
  page=await context.newPage();
  await page.goto(address);
  assert.equal((await verify('flight')).entrance,'forest');
  for(const id of ['river','forest','flight','river','forest']){
    await page.getByText('Enter or tap',{exact:false}).click();
    const result=await verify(id);
    assert.equal(result.player.compass,true);
    if(id==='forest')assert.equal(result.local.solved,true);
  }
  const cdp=await context.newCDPSession(page);
  for(let circuit=0;circuit<6;circuit++){
    for(const id of ['flight','river','forest']){
      await page.getByText('Enter or tap',{exact:false}).click();
      await verify(id);
    }
    await cdp.send('HeapProfiler.collectGarbage');
    console.log('JS heap after collection', (await cdp.send('Runtime.getHeapUsage')).usedSize);
  }
  routes.delete('/zone-flight.js');
  await page.getByText('Enter or tap',{exact:false}).click();
  await page.waitForFunction(()=>window.report?.errors?.length);
  await page.reload();
  assert.equal((await verify('forest')).local.visits,10);
  await page.goto(address+'?zone=river');
  assert.deepEqual((await verify('river')).player,{});
  await page.goto(address);
  assert.equal((await verify('forest')).player.compass,true);
  await page.goto(pathToFileURL(join(directory,'index.html')).href);
  await verify('forest');
  await page.getByText('Enter or tap',{exact:false}).click();
  assert.equal((await verify('flight')).player.compass,true);
}finally{
  server.close();
  await app?.close();
}

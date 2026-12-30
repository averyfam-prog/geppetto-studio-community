import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,archive,payloadDigest} from './project.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {unzipSync} from 'fflate';
import assert from 'node:assert/strict';

const [folder,dir,gold='100']=process.argv.slice(2);
const {directory,warnings}=build(folder);
console.log({directory,warnings});
const dest=join(dir,'offline.zip');
mkdirSync(dir,{recursive:true});
archive(directory,dest);
for(const [name,data] of Object.entries(unzipSync(readFileSync(dest))))writeFileSync(join(dir,name),data);
const digest=payloadDigest(directory);
assert.equal(payloadDigest(dir),digest);
console.log({digest});
const app=await chromium.launch({executablePath:browser(),headless:true});
try{
 for(const [source,touch] of [[directory,false],[dir,false],[dir,true]]){
  const page=await app.newPage({offline:true,viewport:touch?{width:800,height:440}:{width:1200,height:675},hasTouch:touch});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(pathToFileURL(join(source,'index.html')).href+'?inspect&seed=42');
  await page.waitForFunction(()=>report.ready||report.errors.length);
  const step=async(n=1)=>page.evaluate(n=>{studioStep(n);return window.gameState;},n);
  const click=async(label)=>{
    const button=page.getByRole('button',{name:label,exact:true}).first();
    if(touch)await button.tap();else await button.click();
    return step();
  };
  const capture=async name=>{
    await page.waitForTimeout(200);
    await page.screenshot({path:join(dir,(touch?'touch-':source===directory?'build-':'')+name+'.png')});
  };
  const check=async()=>{assert.deepEqual(await page.evaluate(()=>report.errors),[]);assert.deepEqual(errors,[]);};
  await check();await step(15);await capture('intro');
  const first=await click('Begin voyage');assert(first.board);assert.equal(first.gold,Number(gold));
  await step(12);await capture('port');
  await click('Trade');await capture('market');
  assert.equal((await click('Buy')).cargo[0],1);
  await click('Leave market');assert.equal((await click('Board ship')).mode,'sea');
  const session=touch?await page.context().newCDPSession(page):null;
  if(touch){
    const box=await page.locator('.studio-player-stick').boundingBox();
    const point={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:box.y+1}]});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }else await page.keyboard.down('ArrowUp');
  await step(250);await capture('sea');
  const end=await step(480);
  if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  else await page.keyboard.up('ArrowUp');
  console.log({source,touch,end});assert(end.land);
  const arrival=await click('Disembark');assert(arrival.board&&arrival.heading===0&&arrival.port!==first.port);
  await click('Trade');assert((await click('Sell')).gold>Number(gold));await click('Leave market');
  await page.keyboard.down('KeyW');const walked=await step(220);await page.keyboard.up('KeyW');
  assert(walked.z<26);await capture('street');
  await page.keyboard.down('KeyS');const back=await step(220);await page.keyboard.up('KeyS');
  assert(back.board);await click('Board ship');await page.keyboard.down('KeyW');
  const reentry=await step(740);await page.keyboard.up('KeyW');assert(reentry.land);
  const landed=await click('Disembark');assert.equal(landed.visited,2);assert(landed.board);
  const reset=await click('Restart');assert.equal(reset.gold,Number(gold));assert.equal(reset.port,first.port);
  console.log({initial:first.gold,restart:reset.gold,visited:landed.visited});
  await check();await page.close();
 }
}finally{await app.close()}

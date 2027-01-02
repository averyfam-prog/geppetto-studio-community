import {init,build,archive} from './project.mjs';
import {browser} from './config.mjs';
import {chromium} from 'playwright-core';
import {unzipSync} from 'fflate';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const out=mkdtempSync('evidence/quality-');
console.log(out);
const dir=join(out,'village');
init(dir,'wrenlow');
const {directory}=build(dir);
const zip=join(out,'wrenlow.zip');
archive(directory,zip);
const player=join(out,'offline');
mkdirSync(player);
for(const [file,bytes] of Object.entries(unzipSync(readFileSync(zip)))){
  assert.equal(file,basename(file));
  writeFileSync(join(player,file),bytes);
}
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
let reference;
try{
  for(const mode of ['high','touch','mobile','ultra']){
    const phone=mode==='touch'||mode==='mobile';
    const page=await app.newPage({offline:true,hasTouch:phone,isMobile:phone,
      viewport:phone?{width:844,height:390}:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Touch alone lowers the starting resolution. Check explicit tiers separately.
    if(mode==='ultra'||mode==='mobile')await page.addInitScript(tier=>{
      let api;
      Object.defineProperty(window,'Studio',{get:()=>api,set:value=>{
        api=value;
        const original=api.start;
        api.start=(game,options)=>original(game,{...options,quality:tier});
      }});
    },mode);
    await page.goto(pathToFileURL(join(player,'index.html')).href+'?inspect&seed=42');
    await page.waitForFunction(()=>report.ready||report.errors.length);
    await page.keyboard.down('KeyW');
    await page.evaluate(()=>studioStep(90));
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(300);
    const state=await page.evaluate(()=>gameState);
    if(reference)assert.deepEqual(state,reference);
    reference=state;
    const info=await page.evaluate(()=>report);
    assert.deepEqual(errors,[]);
    assert.deepEqual(info.errors,[]);
    assert.equal(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches),phone);
    assert.equal(info.quality,mode==='touch'?'high':mode);
    assert.deepEqual(info.resolution,phone?[1280,720]:[1920,1080]);
    console.log(mode,info.resolution,info.firstPictureMs);
    await page.screenshot({path:join(out,mode+'.png')});
    await page.close();
  }
}finally{await app.close();}

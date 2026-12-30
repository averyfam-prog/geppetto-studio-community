import {looks} from '../assets/looks.js';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const dir=process.argv[2]||'evidence/storybook';
mkdirSync(dir,{recursive:true});
const bundle=await build({entryPoints:['assets/world-engine.js'],write:false,bundle:true});
const app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
let reference;
try{
  const named=process.argv.includes('--styles')?Object.keys(looks):[];
  for(const style of ['classic','storybook',...named]){
    const page=await app.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,750));});
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100%;display:block}</style><body></body>'}));
    await page.goto('http://localhost/?inspect&seed=42');
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.evaluate(style=>{Studio.defaults=style==='classic'||style==='storybook'?{village:{style}}:{style};},style);
    await page.addScriptTag({path:'games/wrenlow-in-the-vale/entry.js'});
    await page.waitForFunction(()=>report.ready||report.errors.length);
    const info=await page.evaluate(()=>report);
    console.log(style,info.vendor,info.architecture,info.firstPictureMs);
    assert.deepEqual(info.errors,[]);
    assert.equal(info.storybook,style==='storybook');
    assert.equal(info.style,named.includes(style)?style:null);
    const states=[];
    for(const [label,keys,ticks] of [['start',[],1],['walk',['KeyW'],126],['turn',['KeyA'],21]]){
      for(const k of keys)await page.keyboard.down(k);
      await page.evaluate(n=>studioStep(n),ticks);
      for(const k of keys)await page.keyboard.up(k);
      await page.waitForTimeout(250);
      states.push(await page.evaluate(()=>gameState));
      await page.screenshot({path:join(dir,style+'-'+label+'.png')});
    }
    assert.deepEqual(errors,[]);
    const result={states,trace:await page.evaluate(()=>studioTrace())};
    if(reference)assert.deepEqual(result,reference);
    reference=result;
    const reportData=await page.evaluate(()=>report);
    assert.deepEqual(reportData.errors,[]);
    writeFileSync(join(dir,style+'.json'),JSON.stringify({info:reportData,result}));
    await page.close();
  }
  console.log('All states and input traces matched');
}finally{await app.close();}

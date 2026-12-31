import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {mkdtempSync,writeFileSync,copyFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const folder=mkdtempSync('evidence/harbor-');
console.log(folder);
const game=join(folder,'project');
init(game,'harborlab');
const {directory}=build(game);
const base=pathToFileURL(join(directory,'index.html')).href;
const app=await chromium.launch({executablePath:browser()});
try{
  for(const gl of [false,true]){
    const page=await app.newPage({offline:true,viewport:{width:1280,height:720}});
    if(gl)await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    page.on('pageerror',e=>console.error(e.message));
    for(const pose of ['breakwater','deck','market','island'])for(const finish of ['original','rich','light']){
      const name=(gl?'gl-':'gpu-')+finish+'-'+pose;
      await page.goto(base+'?inspect&profile&seed=42&pose='+pose+'&finish='+finish);
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      assert.deepEqual(await page.evaluate(()=>report.errors),[]);
      for(let i=0;i<12;i++)await page.evaluate(()=>studioStep(5));
      await page.screenshot({path:join(folder,name+'.jpg')});
      const result=await page.evaluate(()=>report);
      console.log(name,result.backend,result.firstPictureMs,result.errors);
      writeFileSync(join(folder,name+'.json'),JSON.stringify(result));
      assert(result.frames.at(-1).draws>0&&result.frames.at(-1).triangles>0);
      assert(result.sceneBuildMs>=0&&result.compileMs>=0);
      assert.equal(result.backend,gl?'webgl2':'webgpu');
      assert.deepEqual(result.errors,[]);
    }
    for(const preset of ['alpine-dawn','forest-clearing','rainy-city']){
      await page.goto(base+'?inspect&seed=42&hour=8&scatter=.8&grade=.7&preset='+preset);
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      assert.deepEqual(await page.evaluate(()=>report.errors),[]);
      await page.evaluate(()=>studioStep(60));
      await page.screenshot({path:join(folder,(gl?'gl-':'gpu-')+preset+'.jpg')});
      assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    }
    await page.close();
  }
  const review=join(folder,'review.html');
  copyFileSync(new URL('./harbor-review.html',import.meta.url),review);
  const page=await app.newPage({offline:true});
  await page.goto(pathToFileURL(review).href);
  await page.selectOption('#view','deck');await page.selectOption('#right','light');
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  assert.equal(await page.locator('img').last().getAttribute('src'),'gpu-light-deck.jpg');
}finally{await app.close()}

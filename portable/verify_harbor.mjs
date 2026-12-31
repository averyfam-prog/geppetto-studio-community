import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {mkdtempSync,writeFileSync} from 'node:fs';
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
    for(const finish of ['original','rich','light']){
      const name=(gl?'gl-':'gpu-')+finish;
      await page.goto(base+'?inspect&seed=42&finish='+finish);
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      assert.deepEqual(await page.evaluate(()=>report.errors),[]);
      for(let i=0;i<12;i++)await page.evaluate(()=>studioStep(5));
      await page.screenshot({path:join(folder,name+'.jpg')});
      const result=await page.evaluate(()=>report);
      console.log(name,result.backend,result.firstPictureMs,result.errors);
      writeFileSync(join(folder,name+'.json'),JSON.stringify(result));
      assert.equal(result.backend,gl?'webgl2':'webgpu');
      assert.deepEqual(result.errors,[]);
    }
    await page.close();
  }
}finally{await app.close()}

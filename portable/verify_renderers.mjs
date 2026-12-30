// Build each starter from source and exercise the actual offline renderer.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init,templates} from './project.mjs';

const output=process.argv[2]??'evidence/renderers';
mkdirSync(output,{recursive:true});
const dir=mkdtempSync(join(output,'starters-'));
console.log(dir);
const app=await chromium.launch({executablePath:browser()});
const results=[];
try{
  for(const name of Object.keys(templates)){
    const folder=join(dir,name);
    init(folder,name);
    const {directory}=build(folder);
    const page=await app.newPage({offline:true,viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      const result=await page.evaluate(()=>{
        if(report.ready)studioStep(2);
        return {renderer:report.renderer,quality:report.quality};
      });
      await page.screenshot({path:join(dir,name+'.png')});
      errors.push(...await page.evaluate(()=>report.errors));
      assert.ok(['cinematic','storybook','dark-fantasy','cel','sci-fi','retro'].includes(result.renderer),name);
      results.push({name,...result,errors});
    }catch(error){results.push({name,errors:[...errors,error.message]});}
    finally{await page.close();}
    console.log(results.at(-1));
    writeFileSync(join(dir,'results.json'),JSON.stringify(results,null,2));
  }
  assert.deepEqual(results.filter(r=>r.errors.length),[]);
}finally{await app.close();}

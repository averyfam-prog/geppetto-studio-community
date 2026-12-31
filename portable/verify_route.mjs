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
// A one-minute path at 60 simulation ticks per second. Record actual wall time too.
try{
  const summary=[],matched=process.argv.includes('--matched');
  const quick=process.argv.includes('--quick');
  for(const gl of [false,true])for(const finish of ['rich','light'])for(let run=1;run<=(quick?1:3);run++){
    const page=await app.newPage({offline:true,viewport:{width:1920,height:1080}});
    try{
      if(gl)await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
      await page.goto(base+'?profile&seed=42&pose=route&finish='+finish+(matched?'&pixels=1080p':''));
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      const result=await page.evaluate(async duration=>{
        if(report.errors.length)throw Error(report.errors.join(' '));
        await new Promise(resolve=>setTimeout(resolve,3000));
        const first=report.frames.length,start=performance.now();
        await new Promise(resolve=>setTimeout(resolve,duration));
        return {...report,frames:report.frames.slice(first),duration:performance.now()-start,userAgent:navigator.userAgent};
      },quick?5000:60000);
      if(matched)assert.deepEqual(result.resolution,[1920,1080]);
      assert.deepEqual(result.errors,[]);
      assert.equal(result.backend,gl?'webgl2':'webgpu');
      assert.ok(result.frames.length>60);
      const name=result.backend+'-'+finish+'-'+run;
      writeFileSync(join(folder,name+'.json'),JSON.stringify(result));
      const row={name,frames:result.frames.length,first:result.firstPictureMs,control:result.controlMs,resolution:result.resolution};
      for(const key of ['cpu','gpu','interval','draws','triangles','estimatedBytes']){
        const sorted=result.frames.map(frame=>frame[key]).filter(Number.isFinite).sort((a,b)=>a-b);
        row[key]=sorted.length?[.5,.95].map(q=>sorted[Math.floor(q*sorted.length)]):null;
      }
      summary.push(row);
      writeFileSync(join(folder,'route-summary.json'),JSON.stringify(summary,null,2));
      console.log(JSON.stringify(row));
    }finally{await page.close()}
  }
}finally{await app.close()}

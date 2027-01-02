// Build each starter from source and exercise the actual offline renderer.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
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
const webgl=process.argv.includes('--webgl2');
try{
  // Compile the optional native shaders that aren't visible at game startup.
  const shaders=['boat-wake','light-shafts','mirror-lake','solar-sky','sun-pool',
    'underwater-haze','valley-fog','water-splash','waterfall'];
  for(const name of [...Object.keys(templates),'shaders']){
    const folder=join(dir,name);
    if(name==='shaders'){
      init(folder,'world');
      const file=join(folder,'studio.json');
      writeFileSync(file,JSON.stringify({...JSON.parse(readFileSync(file)),assets:shaders}));
      writeFileSync(join(folder,'entry.js'),`Studio.start(({scene,camera,seed})=>{
        for(const id of ${JSON.stringify(shaders)}){
          const group=Assets.make(id,seed);
          group.traverse(m=>{m.visible=true;m.frustumCulled=false});
          scene.add(group);
        }
        return ()=>{};
      });`);
    }else init(folder,name);
    const {directory}=build(folder);
    if(webgl&&name==='voyage'){
      const url=pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42';
      for(const blocked of [false,true]){
        const check=await app.newPage({offline:true,hasTouch:true,viewport:{width:390,height:844}});
        await check.addInitScript(blocked=>{
          Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>null}});
          if(blocked){
            const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(type,...args){
              return type==='webgl2'?null:get.call(this,type,...args);
            };
          }
        },blocked);
        await check.goto(url);
        if(blocked){
          await check.getByRole('alert').waitFor({timeout:8000});
          assert.match(await check.getByRole('alert').innerText(),/WebGPU or WebGL 2/);
          assert.equal(await check.evaluate(()=>report.ready),false);
        }else{
          await check.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
          assert.equal(await check.evaluate(()=>report.backend),'webgl2');
          assert.deepEqual(await check.evaluate(()=>report.errors),[]);
          await check.getByRole('button',{name:'Begin voyage',exact:true}).tap();
          await check.evaluate(()=>studioStep(30));
          await check.getByRole('button',{name:'Board ship',exact:true}).tap();
          await check.evaluate(()=>studioStep(60));
          assert.deepEqual(await check.evaluate(()=>report.errors),[]);
          await check.screenshot({path:join(dir,'voyage-touch.png')});
        }
        await check.close();
      }
    }
    const page=await app.newPage({offline:true,viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
      if(webgl)await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
      await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      const result=await page.evaluate(()=>{
        if(report.ready)studioStep(2);
        return {renderer:report.renderer,quality:report.quality,backend:report.backend,ready:report.ready};
      });
      await page.screenshot({path:join(dir,name+'.png')});
      errors.push(...await page.evaluate(()=>report.errors));
      assert.equal(result.ready,true,name);
      assert.equal(result.backend,webgl?'webgl2':'webgpu',name);
      if(name==='props'){
        // The material study explicitly requests unprocessed Classic lighting.
        assert.equal(result.renderer,'classic');
        assert.match(await page.locator('section').innerText(),/[1-9]\d* props \/ [1-9]\d* batches/);
      }else assert.ok(['cinematic','storybook','dark-fantasy','cel','sci-fi','retro'].includes(result.renderer),name);
      results.push({name,...result,errors});
    }catch(error){results.push({name,errors:[...errors,error.message]});}
    finally{await page.close();}
    console.log(name,JSON.stringify(results.at(-1)).slice(0,400));
    writeFileSync(join(dir,'results.json'),JSON.stringify(results,null,2));
  }
  assert.deepEqual(results.filter(r=>r.errors.length),[]);
}finally{await app.close();}

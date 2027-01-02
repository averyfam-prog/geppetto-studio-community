import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const folder=join(mkdtempSync('evidence/lifecycle-'),'project');
init(folder,'world');
writeFileSync(join(folder,'entry.js'),`Studio.start(({scene})=>{
 const ext=Studio.registry([{id:'test.region',kind:'behavior',version:1}]);
 let calls=0,dead=0;
 ext.register('test.region',(_,ctx)=>{
   const fish=Studio.creature({body:'fish',species:'trout'});
   ctx.own(()=>fish.dispose());scene.add(fish.group);
   ctx.listen(window,'harbor',()=>calls++);
   return {initial:{x:0,claimed:false,gold:0},step(s,dt,input,tick){
     s.x+=input;
     if(s.x===100&&!s.claimed){s.gold++;s.claimed=true}
     fish.update(tick);fish.group.position.x=s.x;
   },dispose(){dead++}};
 });
 window.travel=()=>{
   const parts=Studio.systems(42),before=scene.children.length;
   const unit=ext.mount(parts,'region','test.region');
   for(let t=0;t<100;t++)parts.step(1/60,1,t);
   const save=parts.snapshot();
   parts.reset();parts.restore(save);
   for(let t=0;t<100;t++)parts.step(1/60,-1,t);
   dispatchEvent(new Event('harbor'));
   const result={...unit.state};
   parts.dispose();
   dispatchEvent(new Event('harbor'));
   return {...result,calls,dead,delta:scene.children.length-before};
 };
 return ()=>{}
})`);
const {directory}=build(folder);
const app=await chromium.launch({executablePath:browser()});
try{
 for(const backend of ['webgpu','webgl2']){
   const page=await app.newPage({offline:true});
   if(backend==='webgl2')await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
   await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&renderer='+backend);
   await page.waitForFunction(()=>window.report?.ready);
   assert.equal(await page.evaluate(()=>report.backend),backend);
   const session=await page.context().newCDPSession(page);
   for(let i=1;i<=5;i++){
     const result=await page.evaluate(()=>Array.from({length:40},()=>travel()).at(-1));
     assert.deepEqual(result,{x:0,claimed:true,gold:1,calls:i*40,dead:i*40,delta:0});
     await session.send('HeapProfiler.collectGarbage');
     console.log(backend,i,(await session.send('Runtime.getHeapUsage')).usedSize);
   }
   assert.deepEqual(await page.evaluate(()=>report.errors),[]);
   await page.close();
 }
}finally{await app.close()}

import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const dir=process.argv[2]||'evidence/weather';
mkdirSync(dir,{recursive:true});
const bundle=await build({entryPoints:['assets/world-engine.js'],write:false,bundle:true});
const app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});

try{
  for(const [weather,quality,label] of [['clear','high','interior'],['rain','high','rain'],
    ['snow','high','snow'],['rain','mobile','mobile-rain'],['rain','ultra','ultra-rain']]){
    const page=await app.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,750));});
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100%;display:block}</style><body></body>'}));
    await page.goto('http://localhost/?inspect&seed=42');
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.evaluate(({weather,quality})=>{
      Studio.start(({scene,camera})=>{
        const v=Studio.village({weather,seed:42,rows:2,residents:0});
        scene.add(v.group);scene.fog=v.fog;
        const h=v.houses.at(-1),inside=weather==='clear';
        const pos=inside?{x:0,y:1.55,z:h.door.z-.36}:{x:.3,y:1.38,z:11};
        camera.position.copy(pos);
        camera.lookAt(inside?-.45:2,inside?1.24:1,pos.z-5);
        return dt=>v.step(dt,pos);
      },{shadows:true,quality});
    },{weather,quality});
    await page.waitForFunction(()=>report.ready||report.errors.length);
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    await page.evaluate(()=>studioStep(95));
    await page.waitForTimeout(200);
    assert.deepEqual(errors,[]);
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    const frame=await page.screenshot({path:join(dir,'storybook-'+label+'.png')});
    assert.equal(await page.evaluate(()=>report.quality),quality);
    if(label==='interior'){
      await page.evaluate(()=>studioStep(22));
      await page.waitForTimeout(180);
      assert(!frame.equals(await page.screenshot()),'Expected the hearth to animate');
    }
    console.log(label,await page.evaluate(()=>report.firstPictureMs));
    await page.close();
  }
}finally{await app.close()}

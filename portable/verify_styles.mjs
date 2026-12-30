import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {looks} from '../assets/looks.js';

const dir=process.argv[2]||'evidence/style-check';
mkdirSync(dir,{recursive:true});
const entry=`
import './assets/drive-engine.js';
import {installAssets} from './assets/runtime.js';
import pond from './assets/catalog/forest-pond.js';
import pondCard from './assets/catalog/forest-pond.json';
import sea from './assets/catalog/tropical-lagoon.js';
import seaCard from './assets/catalog/tropical-lagoon.json';
window.Assets=installAssets(Studio,{'forest-pond':[pondCard.params,pond],'tropical-lagoon':[seaCard.params,sea]});
`;
await build({stdin:{resolveDir:process.cwd(),contents:entry},bundle:true,minify:true,outfile:join(dir,'styles.js')});
writeFileSync(join(dir,'test.html'),'<style>body{margin:0}canvas{width:100%}</style><body><script src="styles.js"></script>');
const app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
try{
  for(const mode of ['water','drive','forest','village']){
    let reference;
    for(const style of [undefined,...Object.keys(looks)]){
      const phone=mode==='forest',quality=phone?'mobile':mode==='drive'?'ultra':'high';
      const page=await app.newPage({offline:true,hasTouch:phone,viewport:{width:960,height:540}});
      if(process.argv.includes('--webgl2'))await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL(join(dir,'test.html')).href+'?inspect&seed=42');
      await page.evaluate(({style,mode,quality})=>Studio.start(({scene,camera,seed})=>{
        if(mode==='drive'){
          const D=Assets.drive,road=D.venue(scene,seed,{theme:'mesa'});
          const car=D.vehicle('coupe',road),follow=D.chase(camera,road);
          scene.add(car.group);follow(car.state,true);
          return (dt,keys,tick)=>{
            follow(car.step(D.controls(keys),dt));road.update(tick,camera);
          };
        }
        if(mode==='village'){
          const v=Studio.village({seed,weather:'rain',rows:2});
          scene.add(v.group);scene.fog=v.fog;
          camera.position.set(0,1.45,12);camera.lookAt(0,1.93,-7);
          return dt=>v.step(dt,camera.position);
        }
        const forest=mode==='forest';
        const group=forest?Assets.world('old-forest',seed,{radius:3}):
          Assets.waterscape('tropical-lagoon',seed);
        const w=group.userData;
        if(forest)w.mount(scene,camera);else scene.add(group);
        w.frame(camera);
        return (dt,keys,tick)=>forest?w.update(tick,camera.position):w.update(tick);
      },{style,quality,shadows:mode==='village'}),{style,mode,quality});
      await page.keyboard.down('KeyW');
      await page.evaluate(()=>studioStep(60));
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(180);
      const result=await page.evaluate(()=>({trace:studioTrace(),errors:report.errors,
        style:report.style,quality:report.quality,ms:report.firstPictureMs}));
      assert.deepEqual(result.errors,[]);assert.deepEqual(errors,[]);
      assert.equal(result.style,style??(mode==='village'?null:'cinematic'));assert.equal(result.quality,quality);
      if(reference)assert.deepEqual(result.trace,reference);
      reference=result.trace;
      await page.screenshot({path:join(dir,(style??'automatic')+'-'+mode+'.png')});
      console.log(mode,style??'default',quality,Math.round(result.ms));
      await page.close();
    }
  }
}finally{await app.close()}

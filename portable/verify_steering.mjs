// Run from the source checkout. Real Chromium touch events, no network.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {browser} from './config.mjs';

const bundle=await build({entryPoints:['assets/player-controls.js'],bundle:true,
  globalName:'pad',format:'iife',write:false});
const app=await chromium.launch({executablePath:browser()});
try{
  for(const [width,height] of [[390,844],[844,390]]){
    const page=await app.newPage({viewport:{width,height},hasTouch:true});
    await page.setContent('<canvas></canvas><button data-player-key="KeyF">Attack</button>');
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    const client=await page.context().newCDPSession(page);
    async function touch(type,...touchPoints){
      await client.send('Input.dispatchTouchEvent',{type,touchPoints});
      // Chromium can coalesce pointermove until its next animation frame.
      const keys=await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return [...window.control.read(new Set())].sort();
      });
      console.log(type,keys);
      return keys;
    }
    for(const stick of ['turn','strafe']){
      await page.evaluate(stick=>{
        window.control=pad.playerControls(stick==='turn'?{}:{stick});
        window.detach=control.attach(document.querySelector('canvas'));
      },stick);
      const box=await page.locator('.studio-player-stick').boundingBox();
      const point=(x,y)=>({x:box.x+box.width*(1+x)/2,y:box.y+box.height*(1+y)/2,id:1});
      assert.deepEqual(await touch('touchStart',point(.1,0)),[]);
      const left=await touch('touchMove',point(-.96,0));
      if(stick==='turn'){
        assert(left.includes('KeyQ')&&!left.includes('KeyA')&&!left.includes('ShiftLeft'));
        const right=await touch('touchMove',point(.6,-.94));
        assert(right.includes('KeyE')&&right.includes('KeyW')&&right.includes('ShiftLeft'));
        assert(right.some(k=>/^Turn(49|50|51)$/.test(k)));
        const button=await page.locator('button').boundingBox();
        const both=await touch('touchStart',point(.6,-.94),{x:button.x+5,y:button.y+5,id:2});
        assert(both.includes('KeyF')&&both.includes('KeyE')&&both.includes('KeyW'));
        await page.evaluate(()=>control.consume());
      }else assert.deepEqual(left,['KeyA','ShiftLeft']);
      assert.deepEqual(await touch('touchEnd'),[]);
      await page.evaluate(()=>detach());
    }
    console.log(width,height,'passed');
    await page.close();
  }
}finally{await app.close();}

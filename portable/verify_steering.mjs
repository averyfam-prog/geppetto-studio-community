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
        const button=await page.getByRole('button',{name:'Attack'}).boundingBox();
        const both=await touch('touchStart',point(.6,-.94),{x:button.x+5,y:button.y+5,id:2});
        assert(both.includes('KeyF')&&both.includes('KeyE')&&both.includes('KeyW'));
        await page.evaluate(()=>control.consume());
      }else assert.deepEqual(left,['KeyA','ShiftLeft']);
      assert.deepEqual(await touch('touchEnd'),[]);
      await page.evaluate(()=>detach());
    }
    await page.evaluate(()=>{
      const canvas=document.querySelector('canvas');
      canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%';
      window.control=pad.playerControls({bindings:{jump:['KeyJ']}});
      window.detach=control.attach(canvas);
    });
    const stickBox=await page.locator('.studio-player-stick').boundingBox();
    const walk={x:stickBox.x+stickBox.width/2,y:stickBox.y+5,id:1};
    const swipe={x:width*.6,y:height*.38,id:2};
    const jump=await page.locator('.studio-player-actions [data-player-key="Space"]').boundingBox();
    const press={x:jump.x+10,y:jump.y+10,id:3};
    await touch('touchStart',walk,swipe,press);
    const combo=await touch('touchMove',walk,{...swipe,x:swipe.x+40,y:swipe.y-25},press);
    assert(combo.includes('Space')&&combo.includes('KeyW')&&combo.includes('ShiftLeft'));
    assert(combo.some(k=>/^Look\d+,-\d+$/.test(k)));
    await page.evaluate(()=>control.consume());
    assert.deepEqual(await touch('touchEnd'),[]);
    await page.mouse.move(100,80);
    await page.mouse.down();
    await page.mouse.move(140,100);
    await page.mouse.up();
    assert.deepEqual(await page.evaluate(()=>[...control.read(new Set())]),['Look12000,6000']);
    await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));});
    assert.deepEqual(await page.evaluate(()=>[...control.read(new Set())]),[]);
    await page.evaluate(()=>detach());
    assert.equal(await page.locator('.studio-player-actions').count(),0);
    console.log(width,height,'passed');
    await page.close();
  }
  const desktop=await app.newPage();
  const errors=[];
  desktop.on('pageerror',e=>errors.push(e.message));
  await desktop.setContent('<canvas width="800" height="450"></canvas>');
  await desktop.addScriptTag({content:bundle.outputFiles[0].text});
  await desktop.evaluate(()=>{
    window.control=pad.playerControls({touch:false,pointerLock:true,invertY:true});
    window.detach=control.attach(document.querySelector('canvas'));
  });
  await desktop.mouse.click(200,175);
  await desktop.waitForFunction(()=>!!document.pointerLockElement);
  await desktop.mouse.move(240,210);
  assert.deepEqual(await desktop.evaluate(()=>[...control.read(new Set())]),['Look12000,-10500']);
  await desktop.evaluate(()=>detach());
  await desktop.waitForFunction(()=>!document.pointerLockElement);
  assert.deepEqual(errors,[]);
  console.log('Desktop pointer lock and inverted look passed');
}finally{await app.close();}

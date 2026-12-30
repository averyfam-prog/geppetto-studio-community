import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=mkdtempSync('evidence/short-');
console.log(out);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  for(const name of ['story','race','skirmish']){
    const folder=join(out,name);
    const description=process.argv.includes('--description');
    init(folder,name,{description});
    if(description){
      const file=join(folder,'game.json');
      const game=JSON.parse(readFileSync(file,'utf8'));
      if(name==='race')Object.assign(game,{laps:2,theme:'mesa'});
      if(name==='story')game.steps=[
        {kind:'talk',name:'Orla',text:['Take the ember.','Light the path.'],gives:'Ember'},
        {kind:'lights',name:'Lanterns',pattern:'000',needs:'Ember'},
        {kind:'duel',name:'Sentinel',hits:2},
        {kind:'find',name:'Bell'}
      ];
      writeFileSync(file,JSON.stringify(game,null,2));
    }
    const {directory}=build(folder);
    const mobile=name==='skirmish';
    const p=await app.newPage({offline:true,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
    p.on('pageerror',e=>console.error(e.message));
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors?.length);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    const step=n=>p.evaluate(n=>{studioStep(n);if(report.errors.length)throw Error(JSON.stringify(report.errors));return window.gameState},n);
    const press=async(k,n=1)=>{await p.keyboard.down(k);const s=await step(n);await p.keyboard.up(k);await step(1);return s;};
    const shot=async tag=>{await step(0);await p.waitForTimeout(600);await p.screenshot({path:join(out,tag+'.png')});};
    let s=await step(3);
    await shot(name);
    if(name==='race'){
      if(description)assert.match(await p.locator('body').innerText(),/Lap 1\/2/);
      await p.keyboard.down('ArrowUp');await press('ArrowRight',22);s=await step(180);await p.keyboard.up('ArrowUp');
      assert.ok(s.gates>0&&s.speed>0);
      assert.equal((await press('KeyR')).gates,0);
    }else if(name==='story'){
      const approach=async distance=>{
        const a=await step(1);
        return press('ArrowUp',Math.round((a.z-a.story.targets[0].z-distance)*20));
      };
      await approach(1.6);
      assert.equal((await press('Space')).story.index,1);
      await press('Space');await press('Space');
      await approach(1);
      assert.equal((await press('Space')).story.index,2);
      await approach(1.9);
      await shot('duel');
      for(let i=0;i<2;i++){
        await p.keyboard.down('KeyG');
        for(let j=0;j<160;j++){s=await step(1);if(s.story.fight?.open)break;}
        await p.keyboard.up('KeyG');
        assert.ok(s.story.fight?.open);
        s=await press('KeyF',15);
      }
      assert.equal(s.story.index,3);
      await approach(1.6);
      assert.ok((await press('Space')).story.complete);
      assert.equal((await press('KeyR')).story.index,0);
    }else{
      const fire=p.getByRole('button',{name:'Fire'});
      const box=await fire.boundingBox();assert.ok(box&&box.x+box.width<=390);
      await p.mouse.move(box.x+10,box.y+10);await p.mouse.down();
      assert.ok((await step(4)).shots);
      await p.mouse.up();
    }
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    console.log(name,'PASS');
    await p.close();
  }
}finally{await app.close()}

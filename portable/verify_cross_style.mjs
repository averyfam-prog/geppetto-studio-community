import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {init,build} from './project.mjs';
import {browser} from './config.mjs';
import {auditUI} from './ui-audit.mjs';

const folder=mkdtempSync('evidence/transfer-');
console.log(folder);
const app=await chromium.launch({executablePath:browser()});
try{
  for(const template of ['race','skirmish','story','journey','props']){
    const dir=join(folder,template);
    init(dir,template);
    const file=join(dir,'studio.json'),config=JSON.parse(readFileSync(file,'utf8'));
    config.defaults={keys:{KeyR:['KeyP']}};
    writeFileSync(file,JSON.stringify(config));
    if(template==='race')writeFileSync(join(dir,'entry.js'),[
      'Studio.race({setup({parts}){',
      "parts.use('test',{initial:{steps:0},step(api){api.state.steps++}})",
      '}})'
    ].join('\n'));
    const {directory}=build(dir);
    for(const gl of [false,true]){
      const p=await app.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
      if(gl)await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
      await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
      await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
      const step=n=>p.evaluate(n=>{studioStep(n);return window.gameState},n);
      await step(5);
      if(template==='race'){
        await p.keyboard.down('KeyW');
        const moving=await step(110);
        await p.keyboard.up('KeyW');
        assert(moving.started&&moving.speed>0);
        assert.equal(moving.systems.parts.test.state.steps,115);
        await p.keyboard.down('KeyP');const reset=await step(1);await p.keyboard.up('KeyP');
        assert.equal(reset.speed,0);
        assert.equal(reset.systems.parts.test.state.steps,1);
      }
      if(template==='props'){
        for(const finish of ['rich','light']){
          await p.locator('select').last().selectOption(finish);
          for(const kind of ['palm','conifer','windmill','dock','island']){
            await p.locator('select').first().selectOption(kind);await step(3);
          }
        }
      }
      const audit=await p.evaluate(auditUI);
      // Reach is a human review item. Preserve control labels and measured bounds.
      const reach=audit.notes.filter(n=>n.code==='touch-reach');
      console.log(template,gl,JSON.stringify({reach,problems:audit.problems}));
      assert.deepEqual(audit.notes.filter(n=>n.code!=='touch-reach'),[]);
      assert.deepEqual(audit.problems.filter(n=>['overlap','obscured','offscreen'].includes(n.code)),[]);
      for(const {control} of reach)assert(control.bounds.length===4&&control.bounds.every(Number.isFinite));
      if(template==='journey'){
        const stick=await p.locator('.studio-player-stick').boundingBox();
        const client=await p.context().newCDPSession(p);
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:stick.x+stick.width/2,y:stick.y+stick.height*.12}]});
        await step(55);
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        const d=await p.evaluate(()=>statusGame().d);
        assert(d>3);
        await step(5);assert.equal(await p.evaluate(()=>statusGame().d),d);
      }
      const {backend,errors}=await p.evaluate(()=>report);
      assert.equal(backend,gl?'webgl2':'webgpu');
      assert.deepEqual(errors,[]);
      console.log(template,backend,audit.notes.map(n=>n.code));
      await p.screenshot({path:join(folder,template+'-'+backend+'.jpg')});
      await p.close();
    }
  }
}finally{await app.close()}

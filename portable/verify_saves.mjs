import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init,editable} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=mkdtempSync('evidence/slots-');
console.log(root);
const folder=join(root,'project');
init(folder,'voyage',{description:true});
const custom=process.argv.includes('--systems');
const target=custom?join(root,'composed'):folder;
if(custom){
  editable(folder,target);
  const path=join(target,'entry.js');
  const src=readFileSync(path,'utf8');
  assert.match(src,/Studio\.voyage\(\{/);
  writeFileSync(path,src.replace('Studio.voyage({',`Studio.voyage({
    setup({parts}){
      const fight=Studio.encounter();
      parts.track('fight',fight);
      parts.use('pickup',{initial:{key:false,goal:'collect'},validate:s=>typeof s?.key==='boolean',
        step({state},dt,{keys}){
          if(keys.has('KeyE')){state.key=true;state.goal='duel'}
          if(state.key)fight.step(dt,{guard:true});
        },reset(){fight.reset()}});
    },`));
}
const {directory}=build(target);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  for(const mobile of [false,true]){
    const p=await app.newPage({offline:true,acceptDownloads:true,hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1280,height:720}});
    p.setDefaultTimeout(7000);
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const step=()=>p.evaluate(()=>{studioStep(1);return gameState;});
    const button=name=>p.getByRole('button',{name,exact:true}).first();
    const click=async name=>{if(mobile)await button(name).tap();else await button(name).click();return step();};
    await step();await click('Begin voyage');
    if(!mobile){
      if(custom){
        await p.keyboard.down('KeyE');
        assert.equal((await step()).systems.parts.pickup.state.goal,'duel');
        await p.keyboard.up('KeyE');
      }
      await click('Trade');
      assert.equal((await click('Buy')).gold,88);
      await click('Leave market');
      await click('Saves');await click('Save');
      const download=p.waitForEvent('download');
      await click('Export');
      await (await download).saveAs(join(root,'test.gppsave'));
      await click('Close');
      assert.equal((await click('Restart')).gold,100);
      if(custom)assert.equal((await step()).systems.parts.pickup.state.key,false);
      await click('Saves');
    }else{
      await click('Saves');
      assert.equal(await p.locator('dialog [role=status]').innerText(),'Empty slot');
      await p.locator('dialog input').setInputFiles(join(root,'test.gppsave'));
      await button('Import into slot').waitFor();
      await p.screenshot({path:join(root,'transfer.png')});
      await click('Import into slot');
    }
    await p.screenshot({path:join(root,mobile?'mobile.png':'desktop.png')});
    const state=await click('Load');
    if(custom){
      assert.equal(state.systems.parts.pickup.state.goal,'duel');
      assert.equal(state.systems.parts.fight.state.phase,'windup');
    }
    assert.equal(state.gold,88);
    assert.deepEqual(state.cargo,[1,0]);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    console.log(mobile?'touch':'desktop',state.gold,state.cargo);
    await p.close();
  }
}finally{await app.close();}

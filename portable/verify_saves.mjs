import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=mkdtempSync('evidence/slots-');
console.log(root);
const folder=join(root,'project');
init(folder,'voyage',{description:true});
const {directory}=build(folder);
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
      await click('Trade');
      assert.equal((await click('Buy')).gold,88);
      await click('Leave market');
      await click('Saves');await click('Save');
      const download=p.waitForEvent('download');
      await click('Export');
      await (await download).saveAs(join(root,'test.gppsave'));
      await click('Close');
      assert.equal((await click('Restart')).gold,100);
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
    assert.equal(state.gold,88);
    assert.deepEqual(state.cargo,[1,0]);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    console.log(mobile?'touch':'desktop',state.gold,state.cargo);
    await p.close();
  }
}finally{await app.close();}

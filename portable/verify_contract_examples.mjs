// Execute trusted contract examples in freshly generated offline Voyage exports.
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {contract} from './contracts.mjs';
import {build,init} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const dir=mkdtempSync('evidence/contracts-');
const call=path=>contract(path).call;
const cases={
  start:call('Studio.start'),
  voyage:call('Studio.voyage'),
  mounted:`Studio.start(ctx=>{
    window.fields=Object.keys(ctx);
    const remove=${call('ctx.actions.define')};
    remove();
    const water=${call('Assets.make')};
    if(!water.isGroup) throw Error('Missing asset group');
    const update=${call('Studio.mountVoyage')};
    const parts=update.parts;
    ${call('parts.use')};
    window.mounted=typeof update.dispose==='function';
    return update;
  })`,
  setup:"Studio.voyage({setup({parts,actions,ledger}){window.setupOK=!!(parts.use && actions.define && ledger)}})"
};
const app=await chromium.launch({executablePath:browser()});
try{
  for(const [name,source] of Object.entries(cases)){
    const folder=join(dir,name);
    init(folder,'voyage');
    writeFileSync(join(folder,'entry.js'),source);
    const {directory}=build(folder);
    const page=await app.newPage({offline:true});
    await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    await page.evaluate(()=>studioStep(2));
    if(name==='mounted'){
      assert.equal(await page.evaluate(()=>window.mounted),true);
      assert.deepEqual((await page.evaluate(()=>window.fields)).sort(),contract('Studio.start').provides.sort());
    }
    if(name==='setup')assert.equal(await page.evaluate(()=>window.setupOK),true);
    await page.close();
    console.log(name,'passed',folder);
  }
}finally{await app.close()}

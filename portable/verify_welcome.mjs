/** Run the whole browser flow against temporary profiles and a copy of the sample shelf. */
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {mkdtempSync,cpSync,readFileSync,readdirSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const base=mkdtempSync(join(tmpdir(),'Studio UI '));
const kit=resolve(process.argv[2]||'.');
const load=name=>import(pathToFileURL(join(kit,'portable',name+'.mjs')));
const {start}=await load('desktop');
const {browser}=await load('config');
const {profiles}=await load('agents');
const agents=profiles(base,join(base,'test-user'),{});
cpSync(resolve(process.argv[3]||join(kit,'library')),join(base,'library'),{recursive:true});
const original=JSON.parse(readFileSync(join(base,'library/catalog.json'))).games;
const app=await start({open:false,base,agents});
let chrome;
try{
  const origin=new URL(app.url).origin;
  assert.equal((await fetch(origin+'/api',{method:'POST'})).status,403);
  chrome=await chromium.launch({executablePath:browser(),headless:false,chromiumSandbox:true});
  const page=await chrome.newPage({viewport:{width:1320,height:890}});
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>console.log('ERROR',e.message));
  const click=label=>page.getByRole('button',{name:label,exact:true}).click();
  const action=id=>page.locator('[data-action="'+id+'"]').first().click();
  const shot=async name=>page.screenshot({path:join(process.argv[4]||'evidence/v22',name+'.png'),fullPage:true});
  await page.goto(app.url);
  await page.waitForSelector('.hero');
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await page.waitForLoadState('networkidle');
  await shot('home');
  await page.setViewportSize({width:390,height:844});
  await shot('phone');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1320,height:890});
  await action('check');await action('close');
  await action('agents');
  await page.waitForSelector('#settings');
  await shot('agents');
  for(const p of agents){
    await page.locator('[data-id="'+p.id+'"]').click();
    await action('configure');
    await page.waitForSelector('.success');
    assert(existsSync(p.file));
    console.log('Saved',p.label);
  }
  await action('home');await action('design');await shot('tutorial');
  await page.fill('[name=name]','A walk in the woods');
  await page.click('#project button');
  await page.waitForSelector('#publish:enabled',{timeout:40000});
  const frame=page.frames().find(f=>f!==page.mainFrame());
  assert.equal(await frame.evaluate(()=>window.report.seed),126);
  assert.equal(await frame.evaluate(()=>window.Studio.defaults.village.season),'autumn');
  await shot('play');
  await page.click('iframe');
  await page.keyboard.down('ArrowUp');await page.waitForTimeout(500);await page.keyboard.up('ArrowUp');
  assert.deepEqual(await frame.evaluate(()=>window.report.errors),[]);
  await action('publish');
  await page.waitForSelector('[download]');
  await shot('done');
  const zip=await page.getAttribute('[download]','href');
  assert.equal((await fetch(zip)).status,200);
  const catalog=JSON.parse(readFileSync(join(base,'library/catalog.json')));
  assert.equal(catalog.games[0].name,'A walk in the woods');
  const id=catalog.games[0].id;
  const folder=join(base,'projects',id);
  const built=join(folder,'builds',readdirSync(join(folder,'builds'))[0],'game');
  for(const file of ['engine.js','scene.js','index.html','THREE-LICENSE.txt']){
    assert(readFileSync(join(built,file)).equals(readFileSync(join(base,'library/games',id,file))));
  }
  assert.deepEqual(catalog.games.slice(1),original);
  await action('home');
  await page.waitForSelector('.hero');
  await page.reload();
  await page.waitForSelector('.hero');
  console.log('PASS',base);
}finally{await chrome?.close();app.close();}

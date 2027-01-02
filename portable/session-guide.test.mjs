import test from 'node:test';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {existsSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,linkSync} from 'node:fs';
import {sessionGuide,sessionSetup} from './onboarding.mjs';

function profile(t){
  const home=mkdtempSync(join(tmpdir(),'Studio profile '));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  return home;
}
const text=p=>readFileSync(p,'utf8');
for(const [client,context,skill] of [
  ['hermes','SOUL.md','skills/game-dev'],
  ['codex','.codex/AGENTS.md','.agents/skills'],
  ['claude','CLAUDE.md','skills']
]){
  test(client+' setup previews, preserves profile, survives a new session and removes cleanly',t=>{
    const home=profile(t);
    const plan=sessionGuide(client,home);
    assert.equal(plan.context,join(home,context));
    assert.equal(plan.skill,join(home,skill,'geppetto-studio','SKILL.md'));
    assert(!existsSync(plan.context)&&!existsSync(plan.skill));
    mkdirSync(join(home,context,'..'),{recursive:true});
    const original='Keep my unrelated settings.\r\nPersonal preferences';
    writeFileSync(plan.context,original);
    const result=sessionGuide(client,home,'--apply');
    assert.equal(text(join(result.backup,'0.txt')),original);
    assert(text(plan.context).startsWith(original));
    for(const name of ['studio_start','studio_info','studio_vision_check','abrain_search','studio_assets','studio_contract','studio_scenario']){
      assert(text(plan.context).includes(name));
      assert(text(plan.skill).includes(name));
    }
    assert.deepEqual(sessionGuide(client,home,'--apply').changes,[]);
    assert.equal(result.status,'fresh-session-unverified');
    sessionGuide(client,home,'--remove');
    assert.equal(text(plan.context),original);
    assert(!existsSync(plan.skill));
    assert.deepEqual(sessionGuide(client,home,'--remove').changes,[]);
  });
}
test('reports workspace and legacy conflicts and refuses edited blocks',t=>{
  const home=profile(t), legacy=join(home,'skills/game-dev/geppetto-toolkit');
  mkdirSync(legacy,{recursive:true});
  writeFileSync(join(legacy,'SKILL.md'),'custom');
  writeFileSync(join(home,'HERMES.md'),'Read the OPERATING-CARD.md');
  const setup=sessionGuide('hermes',home,'--workspace',home);
  assert.equal(setup.review.length,2);
  assert.equal(text(join(legacy,'SKILL.md')),'custom');
  assert.throws(()=>sessionGuide('hermes',home,'--apply'),/Conflicting/);
  assert(!existsSync(setup.skill)&&!existsSync(setup.context));
  sessionGuide('hermes',home,'--retire-legacy','--apply');
  writeFileSync(setup.context,text(setup.context).replace('studio_info','modified'));
  assert.throws(()=>sessionGuide('hermes',home,'--remove'),/edited/);
  assert(existsSync(setup.skill));
});
test('no overwrites of shared files, custom skills or unknown profiles',t=>{
  const home=profile(t);
  assert.throws(()=>sessionGuide('other',home));
  assert.throws(()=>sessionGuide('hermes','.'));
  assert.throws(()=>sessionGuide('hermes',home,'--apply','--remove'));
  const {skill,context}=sessionGuide('hermes',home);
  mkdirSync(join(skill,'..'),{recursive:true});
  writeFileSync(skill,'existing user skill');
  assert.throws(()=>sessionGuide('hermes',home,'--apply'),/custom/);
  assert(!existsSync(context));
  linkSync(skill,context);
  assert.throws(()=>sessionGuide('hermes',home,'--apply'),/Unsafe/);
});
test('approved retirement backs up both entries and clears stale cache even on reinstall',t=>{
  const home=profile(t);
  const initial=sessionGuide('hermes',home,'--apply');
  const cache=join(home,'.skills_prompt_snapshot.json');
  writeFileSync(cache,'old prompt');
  for(const id of ['geppetto-toolkit','geppetto-game-building']){
    const path=join(home,'skills/game-dev',id);
    mkdirSync(path);
    writeFileSync(join(path,'SKILL.md'),'---\nname: '+id+'\n---\n');
    writeFileSync(join(path,'notes.txt'),'keep');
  }
  const plan=sessionGuide('hermes',home,'--retire-legacy');
  assert.equal(plan.conflicts.length,2);
  assert.equal(text(cache),'old prompt');
  const result=sessionGuide('hermes',home,'--apply','--retire-legacy');
  assert(!existsSync(cache));
  assert(existsSync(initial.skill));
  const manifest=JSON.parse(text(join(result.backup,'manifest.json')));
  for(const {path} of plan.conflicts){
    assert(!existsSync(path));
    assert.equal(text(join(path,'../notes.txt')),'keep');
    assert.match(text(join(result.backup,manifest.find(m=>m.file===path).saved)),/name: geppetto-/);
  }
  assert.deepEqual(sessionGuide('hermes',home,'--apply').changes,[]);
});
test('declared aliases in profile, project and additional roots block approved retirement',t=>{
  const home=profile(t),work=profile(t),extra=profile(t);
  const options=['--workspace',work,'--skill-root',extra,'--retire-legacy'];
  for(const root of [join(home,'skills'),join(work,'.agents/skills'),extra,join(home,'skills/.archive')]){
    mkdirSync(join(root,'alias'),{recursive:true});
    writeFileSync(join(root,'alias/SKILL.md'),'---\r\nname: "geppetto-studio"\r\n---\r\n');
  }
  const plan=sessionGuide('hermes',home,...options);
  assert.equal(plan.conflicts.length,3);
  assert(plan.blocked);
  assert.throws(()=>sessionGuide('hermes',home,...options,'--apply'),/Conflicting/);
  assert(!existsSync(plan.context)&&!existsSync(plan.skill));
});
test('fresh-chat check is a player request without technical hints',()=>{
  const {brief,status,acceptance}=sessionSetup();
  assert.doesNotMatch(brief,/studio|abrain|mcp|skill|tool_search/i);
  assert.equal(status,'fresh-session-unverified');
  assert.match(acceptance.join(' '),/before editing/);
});
import {execFileSync} from 'node:child_process';
import {root} from './config.mjs';
test('start help exits without opening a server or writing a welcome marker',t=>{
  const cwd=profile(t);
  for(const flag of ['--help','-h']){
    const result=execFileSync(process.execPath,[join(root,'portable/studio.mjs'),'start',flag],{cwd,encoding:'utf8',timeout:5000});
    assert.match(result,/persistent local server/);
  }
});
test('init help and prose after the description flag never create a project',t=>{
  const cwd=profile(t);
  const init=(...args)=>execFileSync(process.execPath,[join(root,'portable/studio.mjs'),'init',...args],{cwd,encoding:'utf8',stdio:'pipe'});
  assert.match(init('--help'),/takes no value/);
  assert.throws(()=>init('boats','race','--description','go boating'),/takes no value/);
  assert(!existsSync(join(cwd,'--help'))&&!existsSync(join(cwd,'boats')));
  assert.equal(JSON.parse(init('boats','race','--description')).template,'race');
});

test('an interrupted skill write restores prior profile bytes',t=>{
  const home=profile(t),context=join(home,'SOUL.md');
  writeFileSync(context,'unrelated');
  const write=fs.writeFileSync;
  let interrupted=false;
  t.mock.method(fs,'writeFileSync',(file,...args)=>{
    if(String(file).endsWith('SKILL.md')){
      interrupted=text(context).includes('Geppetto Studio games');
      throw Error('simulated interruption');
    }
    return write(file,...args);
  });
  syncBuiltinESMExports();
  try{
    assert.throws(()=>sessionGuide('hermes',home,'--apply'),/simulated interruption/);
    assert.equal(interrupted,true);
    assert.equal(text(context),'unrelated');
  }finally{
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});
test('registered launcher uses the actual folder with or without v',async t=>{
  const {registeredKit}=await import('./agents.mjs');
  const home=profile(t),config=join(home,'client.json');
  for(const name of ['Studio v0.85.2','Studio 0.85.2']){
    const kit=join(home,name);
    for(const part of ['runtime','portable'])mkdirSync(join(kit,part),{recursive:true});
    const command=join(kit,'runtime',process.platform==='win32'?'node.exe':'node');
    const launcher=join(kit,'portable','studio.mjs');
    for(const path of [launcher,command])writeFileSync(path,'');
    writeFileSync(join(kit,'STUDIO_VERSION'),'v0.85.2');
    writeFileSync(join(kit,'runtime','target.json'),JSON.stringify({target:process.platform+'-'+process.arch}));
    writeFileSync(config,JSON.stringify({mcpServers:{geppetto:{command,args:[launcher,'mcp']}}}));
    assert.equal((await registeredKit(config)).launcher,launcher);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {upgradePlan} from './upgrade.mjs';

test('plan a safe switch, reuse a matching install and protect previous games',t=>{
  const base=mkdtempSync(join(tmpdir(),'Studio upgrades '));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  function stub(name,version,target=process.platform+'-'+process.arch){
    const path=join(base,name);
    for(const part of ['runtime','portable'])mkdirSync(join(path,part),{recursive:true});
    writeFileSync(join(path,'STUDIO_VERSION'),version);
    writeFileSync(join(path,'runtime','target.json'),JSON.stringify({target}));
    writeFileSync(join(path,'runtime',process.platform==='win32'?'node.exe':'node'),'never run');
    writeFileSync(join(path,'portable','studio.mjs'),'never run');
    return path;
  }
  const old=stub('old kit','v0.9.9'),next=stub('new kit','v0.10.0');
  writeFileSync(join(old,'studio.json'),'pinned');
  const plan=upgradePlan(old,next);
  assert.equal(plan.action,'switch');
  assert.equal(plan.previous.version,'v0.9.9');
  assert.equal(plan.previous.server.args.at(-1),'mcp');
  assert.equal(upgradePlan(next,next).action,'reuse');
  assert.equal(upgradePlan(next,stub('duplicate','v0.10.0')).action,'reuse');
  assert.throws(()=>upgradePlan(next,old),/downgrade/);
  assert.throws(()=>upgradePlan(old,stub('broken','v0.10.0-rc1')),/stable/);
  assert.throws(()=>upgradePlan(old,stub('foreign','v0.10.0','other')),/platform/);
  assert.throws(()=>upgradePlan(old,stub('old kit/nested','v0.10.0')),/separate/);
  assert.throws(()=>upgradePlan(base,next),/ENOENT/);
  assert.equal(readFileSync(join(old,'studio.json'),'utf8'),'pinned');
});

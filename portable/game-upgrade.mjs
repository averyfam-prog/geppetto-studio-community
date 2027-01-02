import {createHash,randomUUID} from 'node:crypto';
import {basename,dirname,join,resolve} from 'node:path';
import {copyFileSync,constants,lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,renameSync,writeFileSync} from 'node:fs';
import {compareVersions} from './upgrade.mjs';
import {version} from './config.mjs';
import {validate} from './author.mjs';
import {build,testGame,testedFiles} from './project.mjs';
import {scenarioCommand} from './scenario.mjs';
import {playtest} from './playtest.mjs';

const stat=p=>lstatSync(p,{throwIfNoEntry:false});
function directory(p){
  if(!stat(p)?.isDirectory()||stat(p).isSymbolicLink())throw Error('Expected a real directory: '+p);
  return realpathSync(p);
}
function bytes(p){
  const s=stat(p);
  if(!s?.isFile()||s.nlink!==1)throw Error('Expected an unlinked regular file: '+p);
  return readFileSync(p);
}
const json=p=>JSON.parse(bytes(p));
const create=(p,data)=>writeFileSync(p,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
function save(p,data){
  const temp=p+'.'+randomUUID();
  create(temp,data);
  renameSync(temp,p);
}
// Hash source and user data, never the generated build history. Reject links before copying.
function snapshot(folder,destination){
  const hash=createHash('sha256');
  function visit(rel){
    for(const name of readdirSync(join(folder,rel)).sort()){
      const key=join(rel,name),file=join(folder,key),s=stat(file);
      if(s.isSymbolicLink())throw Error('Linked project path: '+file);
      if(!rel&&name==='builds'&&s.isDirectory())continue;
      if(name==='.git')throw Error('Use a standalone project directory outside the repository root.');
      hash.update(JSON.stringify([key,s.isDirectory()?null:s.size]));
      const target=destination&&join(destination,key);
      if(s.isDirectory()){
        if(target)mkdirSync(target,{mode:0o700});
        visit(key);
      }else{
        hash.update(bytes(file));
        if(target)copyFileSync(file,target,constants.COPYFILE_EXCL);
      }
    }
  }
  visit('');
  return hash.digest('hex');
}
function preserve(source,work,old){
  const current=json(join(work,'studio.json'));
  if(current.version!==version)throw Error('Candidate must use '+version);
  for(const key of ['gameId','gameVersion','saveSchemaVersion','template','source']){
    if(current[key]!==old[key])throw Error('Preserve '+key+' during upgrade.');
  }
  for(const file of ['scenario.json','playtest.json']){
    if(stat(join(source,file))&&!bytes(join(source,file)).equals(bytes(join(work,file))))
      throw Error('Keep original regression checks unchanged: '+file);
  }
}
function references(source,work){
  const file=join(source,'scenario.json');
  if(!stat(file))return;
  let spec;
  try{spec=json(file);}catch{return;} // The scenario runner reports invalid input.
  if(!Array.isArray(spec?.steps))return;
  const ids=new Set(spec.steps.map(s=>s?.pixels?.runId).filter(Boolean));
  for(const id of ids){
    if(typeof id!=='string'||!/^run-[a-zA-Z0-9_-]{6}$/.test(id))throw Error('Invalid pixel reference');
    const src=directory(join(source,'builds',id)),dest=join(work,'builds',id);
    if(stat(dest))directory(dest);
    else mkdirSync(dest,{recursive:true});
    for(const name of readdirSync(src))if(/^(report\.json|scenario\.json|step-\d+\.png)$/.test(name))
      if(!stat(join(dest,name)))writeFileSync(join(dest,name),bytes(join(src,name)),{flag:'wx'});
      else if(!bytes(join(dest,name)).equals(bytes(join(src,name))))throw Error('Pixel baseline changed: '+id);
  }
}
function swap(source,incoming,outgoing){
  if(stat(outgoing))throw Error('Backup already exists: '+outgoing);
  renameSync(source,outgoing);
  try{renameSync(incoming,source);}
  catch(e){if(!stat(source))renameSync(outgoing,source);throw e;}
}
export async function upgrade(folder,...options){
  const action=options[0]??'';
  if(!folder||folder.startsWith('--')||options.length>1||!['','--adopt','--rollback'].includes(action))
    throw Error('Use upgrade PROJECT [--adopt|--rollback]');
  const source=directory(resolve(folder));
  if(!basename(source))throw Error('Choose a game folder.');
  const old=json(join(source,'studio.json'));
  if(!old?.template||!old?.version)throw Error('Choose a Studio source project.');
  const area=join(dirname(source),'.'+basename(source)+'.upgrade-'+version);
  const work=join(area,'candidate'),backup=join(area,'original');
  const manifest=join(area,'manifest.json'),receipt=join(area,'report.json');
  const state={source,from:old.version,to:version};
  if(stat(area))directory(area);
  if(action==='--rollback'){
    const m=json(manifest);
    if(m.source!==source||m.to!==version||old.version!==version||stat(work)||
       snapshot(directory(backup))!==m.digest||old.gameId!==json(join(backup,'studio.json')).gameId)
      throw Error('No matching unchanged backup. Keep both folders and review manually.');
    const retained=join(area,'reverted-'+randomUUID());
    swap(source,backup,retained);
    const archive=area+'-history-'+randomUUID();
    renameSync(area,archive);
    return {status:'rolled-back',source,version:m.from,retained:join(archive,basename(retained))};
  }
  if(compareVersions(old.version,version)>0)throw Error('Refusing a downgrade. Use a newer toolkit.');
  if(old.version===version&&!action)return {...state,status:'current'};
  if(!stat(area)){
    if(action)throw Error('Run upgrade first.');
    const digest=snapshot(source);
    mkdirSync(area,{mode:0o700});
    mkdirSync(work,{mode:0o700});
    if(snapshot(source,work)!==digest||snapshot(work)!==digest)throw Error('Project changed during copy.');
    save(join(work,'studio.json'),{...old,version});
    create(manifest,{...state,digest});
  }
  const m=json(manifest);
  directory(work);
  if(m.source!==source||m.from!==old.version||m.to!==version||snapshot(source)!==m.digest||stat(backup))
    throw Error('Original changed or backup exists. Keep both copies and review before retrying.');
  const digest=snapshot(work);
  preserve(source,work,old);
  if(action){
    const r=json(receipt);
    if(r.passed!==true||r.digest!==digest||r.to!==version||r.from!==old.version)
      throw Error('No passing verification for these files. Rerun upgrade.');
    if(!/^run-[a-zA-Z0-9_-]{6}$/.test(r.run))throw Error('Invalid test run');
    const game=directory(join(directory(join(work,'builds',r.run)),'game'));
    if(testedFiles(game).receipt.payloadSHA256!==r.payload)throw Error('Build changed. Rerun upgrade.');
    swap(source,work,backup);
    return {...state,status:'adopted',backup,game:join(source,'builds',r.run,'game'),rollback:'upgrade PROJECT --rollback'};
  }
  const changes=JSON.parse(readFileSync(new URL('./compatibility.json',import.meta.url),'utf8')).filter(c=>compareVersions(c.version,old.version)>0&&compareVersions(c.version,version)<=0);
  const result={...state,candidate:work,changes,passed:false,gameplay:'unverified',saves:'Preserved identity and schema. Existing player progress has not been tested.',digest};
  try{
    references(source,work);
    const check=validate(work);
    result.warnings=check.warnings;
    result.assets=json(join(work,'studio.json')).assets;
    result.omitted=check.omitted;
    if(!check.valid)throw Error(check.errors.join('; '));
    if(check.findings.some(f=>f.id==='GS212'))throw Error('Resolve invalid API arguments. Run diagnostics on the candidate for exact locations.');
    const built=build(work);
    result.assetCheck='built';
    result.run=basename(dirname(built.directory));
    const test=await testGame(built.directory,{headless:true});
    result.payload=test.payloadSHA256;
    result.screenshot=test.screenshot;
    if(stat(join(work,'scenario.json'))){
      const s=await scenarioCommand(work);
      result.scenario={checks:s.checks,completed:s.completed,report:s.report,images:s.images};
      if(!s.ok)throw Error('Scenario failed: '+JSON.stringify(s.failure).slice(0,500));
      if(s.checks)result.gameplay='assertions-passed';
    }
    if(stat(join(work,'playtest.json'))){
      result.playtest=(await playtest(work)).runs;
      result.gameplay='assertions-passed';
    }
    if(snapshot(work)!==digest||snapshot(source)!==m.digest)throw Error('Project changed during verification.');
    result.passed=true;
    result.status=result.gameplay==='unverified'?'review-required':'tested';
    result.next='Review the screenshot and gameplay. After review use upgrade PROJECT --adopt. Recheck after any edit.';
  }catch(e){
    result.status='needs-repair';
    result.error=e.message.slice(0,1200);
    result.next='Fix only the candidate and rerun upgrade on the original path.';
  }
  save(receipt,result);
  return result;
}

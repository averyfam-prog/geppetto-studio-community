import {readdirSync,lstatSync,realpathSync,mkdirSync,unlinkSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {basename,join,isAbsolute,dirname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {gameTemplates} from './description.mjs';
import {version,root,bundled} from './config.mjs';

export function compatibility(live,choices){
  const expected=[...gameTemplates].sort().join(',');
  const stale=live!==version||typeof choices!=='string'||choices.split(',').sort().join(',')!==expected;
  return {stale,version,templates:gameTemplates,...(stale?{
    recovery:live===version?'Check the actual studio_brief enum against studio_info.welcomeTemplates. Pass only those description templates to --templates, not all starters. If they differ, reconnect Studio.':'Reconnect Studio and refresh tool definitions. Meanwhile use the installed launcher with schema voyage or brief voyage.'
  }:{})};
}

export function welcomeResult(base,agent,status,{live,choices,replay=false,skip=false}={}){
  if(!/^[a-z0-9_-]{1,40}$/.test(agent))throw Error('Choose a short lowercase agent ID');
  if(!status.report.ready||!status.report.browser||status.report.localEmbeddings===false||
    status.version!==version||status.report.version!==version||!status.count)
    return {ready:false,why:'Check doctor, browser, sample library and launcher version.',problems:status.report.problems};
  if(live!==undefined||choices!==undefined){
    const check=compatibility(live,choices);
    if(check.stale)return {ready:false,...check};
  }
  const path=join(base,'.studio-welcome-'+agent+'.json');
  const previous=existsSync(path)?JSON.parse(readFileSync(path,'utf8')).version:null;
  const kind=skip?'skip':replay?'replay':!previous?'first':previous===version?'quiet':'upgrade';
  if(!previous){
    try{writeFileSync(path,JSON.stringify({version}),{flag:'wx'});}
    catch(e){if(e.code==='EEXIST')return {ready:true,kind:'quiet'};throw e;}
  }else if(previous!==version){
    const temp=path+'.'+randomUUID();
    writeFileSync(temp,JSON.stringify({version}),{flag:'wx'});
    renameSync(temp,path);
  }
  const message=kind==='first'||kind==='replay'?
    'Welcome to Geppetto Studio! Play a sample, build from an idea or reference image, explore home sharing, or skip.' :
    kind==='upgrade'?'Studio upgraded from '+previous+' to '+version+'. Try a game.json description.':'';
  return {ready:true,kind,version,message};
}

// Query only the launcher started in this process. Never accept a user URL.
export async function agentStart(agent,options){
  const {start}=await import('./desktop.mjs');
  const {root}=await import('./config.mjs');
  const server=await start({open:options.open,quiet:options.once});
  try{
    const endpoint=new URL(server.url);
    const response=await fetch(endpoint.origin+'/api',{method:'POST',redirect:'error',
      headers:{origin:endpoint.origin,'content-type':'application/json','x-studio-key':endpoint.hash.slice(1)},
      body:JSON.stringify({action:'state'}),signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw Error('Launcher check failed');
    const result=welcomeResult(root,agent,await response.json(),options);
    console.log(JSON.stringify({...result,persistent:result.ready&&!options.once}));
    if(!result.ready||options.once)server.close();
    if(!result.ready)process.exitCode=1;
  }catch(e){server.close();throw e;}
}

// Explicit profile roots only. No environment guessing or MCP writes.
const profiles={
  hermes:['SOUL.md','skills/game-dev/geppetto-studio/SKILL.md'],
  codex:['.codex/AGENTS.md','.agents/skills/geppetto-studio/SKILL.md'],
  claude:['CLAUDE.md','skills/geppetto-studio/SKILL.md']
};
export const gameStartup='For Geppetto Studio game requests, start every new chat with the geppetto MCP server. Discover deferred tools via tool_search if needed. Call studio_start and studio_info first. Verify the image challenge with studio_vision_check. Before creating or editing a game call BOTH abrain_search and studio_assets for the player’s idea. Use studio_contract to check exact APIs. All three take a query string under the key query. Use the installed guides instead of reading compiled engine.js. Report missing tools or documentation.';
export function localWorkflow(){
  const path=join(root,bundled?(process.platform==='win32'?'studio.cmd':'studio'):'portable/studio.mjs').replaceAll('\\','/');
  if(/[\r\n]/.test(path))throw Error('Unsupported launcher path');
  return {
    launcher:path, runtime:bundled?'desktop':'node',
    stages:'For an ambitious game, work in small playable steps. Keep one area or mechanic in focus. Checkpoint before context fills. A host can use stage session to rotate chats without a project MCP connection. Follow STUDIO_NEXT only in staged sessions.',
    proof:'Use player-accessible inputs in scenario.json. Keep shortcuts out of the game. Teleports, test fixtures and instant solutions only check isolated states. Test a route from the opening.',
    starterChoice:'Match the player, movement and setting before choosing a starter. race and drive are road cars only. voyage is sea trading. For custom water sports use world with an ocean, a boat and Studio.boat controls. Look up the actual assets and mechanics first.',
    commands:['init NEW_DIR TEMPLATE','build DIR','test DIR','scenario DIR FILE.json'],
    usage:'Run the local launcher directly. Never use npx or install a package. A JavaScript starter uses init DIR TEMPLATE with no flags. For game.json add only the flag --description. Check the exact CLI syntax with --help.',
    examples:{studio_contract:{query:'Studio.boat'},studio_recipe:{query:'rescue'}}
  };
}
const guidance=gameStartup+' Match the player and environment first. Use studio_testing, build and playtest with real input and an expect assertion. Verify the actual subject and setting in captured images. Report missing evidence. Never claim success from zero checks. Use studio_scenario on a separately approved project inspection connection, or the bundled CLI scenario command. Never broaden the default read-only connection.';
export function sessionSetup(){
  return {status:'fresh-session-unverified',clients:Object.keys(profiles),roots:{hermes:'Active HERMES_HOME',codex:'User home containing .codex and .agents',claude:'Active .claude directory'},manual:guidance,
    preview:'session-guide CLIENT ABSOLUTE_PROFILE [--workspace DIR]',
    install:'Preview first. With approval repeat with --apply. For Hermes pass --workspace and repeat --skill-root DIR for configured create_dir and external_dirs. Resolve duplicates first. Only with explicit approval add --retire-legacy for known legacy skills. Restart and verify only geppetto-studio is active. Preserve unrelated settings.',
    verify:'Start a fresh chat in the actual games workspace. Give only the player brief. Check the tool transcript against the acceptance steps.',
    brief:'Build a small boat race through a harbor. Give me a finish line and let me steer around a buoy. Try it and tell me how to play.',
    acceptance:['Fresh session without prior chat or technical hints','studio_start and matching studio_info','studio_vision_check verified or explicitly report missing image support','abrain_search and studio_assets before editing','studio_contract for the selected API','Confirm the player and environment in an actual screenshot. Exercise an input with an assertion about its effect in a project or CLI scenario. A build, observation or boot check alone is insufficient.']};
}
const begin='<!-- geppetto-studio:begin ',end='<!-- geppetto-studio:end -->';
const digest=s=>createHash('sha256').update(s).digest('hex');
function managed(text){
  return begin+digest(text)+' -->\n'+text+'\n'+end;
}
function previous(text){
  const pos=text.indexOf(begin);
  if(pos===-1&&!text.includes(end))return null;
  const stop=text.indexOf(end);
  const block=text.slice(pos,stop+end.length);
  const body=block.slice(block.indexOf('\n')+1,-end.length-1);
  if(pos<0||stop<pos||pos!==text.lastIndexOf(begin)||stop!==text.lastIndexOf(end)||managed(body)!==block)
    throw Error('Studio instructions were edited or duplicated. Review them manually.');
  return block;
}
function localFile(base,rel){
  let p=base;
  for(const part of rel.split('/')){
    p=join(p,part);
    const stat=lstatSync(p,{throwIfNoEntry:false});
    if(stat&&(stat.isSymbolicLink()||(!stat.isDirectory()&&(!stat.isFile()||stat.nlink!==1))))throw Error('Unsafe path: '+p);
  }
  return p;
}
function read(path){
  if(!lstatSync(path,{throwIfNoEntry:false}))return null;
  const bytes=readFileSync(path),text=bytes.toString('utf8');
  if(!Buffer.from(text).equals(bytes)||text.includes('\0'))throw Error('Expected UTF-8 text: '+path);
  return text;
}
function folder(p){
  if(!p||!isAbsolute(p)||!lstatSync(p).isDirectory())throw Error('Choose an existing absolute profile or workspace directory.');
  return realpathSync(p);
}
function replace(path,old,data){
  if(read(path)!==old)throw Error('Concurrent change at '+path);
  if(data===null)return unlinkSync(path);
  mkdirSync(dirname(path),{recursive:true});
  if(old===null)return writeFileSync(path,data,{flag:'wx',mode:0o600});
  const temp=path+'.'+randomUUID();
  writeFileSync(temp,data,{flag:'wx',mode:lstatSync(path).mode&0o777});
  try{renameSync(temp,path);}catch(e){unlinkSync(temp);throw e;}
}
const legacySkills=['geppetto-game-building','geppetto-toolkit'];
const studioNames=new Set(['geppetto-studio',...legacySkills]);
const excluded=new Set('.git .github .hub .archive .curator_backups .locks .hermes-dist .venv venv node_modules site-packages __pycache__ .tox .nox .pytest_cache .mypy_cache .ruff_cache'.split(' '));
function hermesConflicts(base,workspace,roots,skill){
  const found=new Map(),seen=new Set();
  const legacy=new Set(legacySkills.map(id=>join(base,'skills','game-dev',id,'SKILL.md')));
  function scan(dir,top=true){
    if(seen.has(dir)||!existsSync(dir))return;
    seen.add(dir);
    const entries=readdirSync(dir,{withFileTypes:true});
    const packaged=entries.some(e=>e.name==='SKILL.md');
    for(const e of entries){
      if(excluded.has(e.name)||packaged&&['scripts','templates','assets','references'].includes(e.name))continue;
      const path=join(dir,e.name);
      if(e.isSymbolicLink())throw Error('Review linked Hermes skill path before setup: '+path);
      if(e.isDirectory()){scan(path,false);continue;}
      if(path===skill||!e.isFile()||!(e.name==='SKILL.md'||top&&e.name.endsWith('.md')))continue;
      const id=e.name==='SKILL.md'?basename(dir):e.name.slice(0,-3);
      const source=read(path);
      const front=source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
      const name=front?.match(/^name:[ \t]*['"]?([^'"\s#]+)/mi)?.[1]?.toLowerCase();
      if(studioNames.has(id.toLowerCase())||studioNames.has(name)||source.includes(begin))
        found.set(path,{path,retirable:legacy.has(path)&&(!name||name===id),source});
    }
  }
  scan(localFile(base,'skills'));
  if(workspace){
    let project=workspace;
    while(!existsSync(join(project,'.git'))&&project!==dirname(project))project=dirname(project);
    for(const root of new Set([workspace,project]))if(root===workspace||existsSync(join(root,'.git')))
      for(const rel of ['.hermes/skills','.agents/skills'])scan(localFile(root,rel));
  }
  for(const root of roots)scan(root);
  return [...found.values()];
}
export function sessionGuide(client,home,...options){
  if(!Object.hasOwn(profiles,client))throw Error('Choose hermes, codex or claude.');
  const base=folder(home);
  let mode='preview',workspace,retire=false;
  const roots=[];
  while(options.length){
    const opt=options.shift();
    if(opt==='--workspace'&&!workspace)workspace=folder(options.shift());
    else if(client==='hermes'&&opt==='--skill-root')roots.push(folder(options.shift()));
    else if(client==='hermes'&&opt==='--retire-legacy'&&!retire)retire=true;
    else if(mode==='preview'&&['--apply','--remove'].includes(opt))mode=opt.slice(2);
    else throw Error('Expected session-guide CLIENT PROFILE [--workspace DIR] [--apply|--remove]');
  }
  const [context,skill]=profiles[client].map(rel=>localFile(base,rel));
  const existing=read(context),before=existing??'',oldSkill=read(skill);
  const oldBlock=previous(before);
  const header='---\nname: geppetto-studio\ndescription: Build, edit or test a game in Geppetto Studio using MCP and local ABrain.\n---\n';
  if(oldSkill!==null&&(!previous(oldSkill)||oldSkill!==header+previous(oldSkill)+'\n'))
    throw Error('Existing custom skill at '+skill+'. Preserve it and resolve the conflict before continuing.');
  const remove=mode==='remove';
  if(remove&&retire)throw Error('Cannot retire skills during removal.');
  const conflicts=client==='hermes'&&!remove?hermesConflicts(base,workspace,roots,skill):[];
  const blocked=conflicts.filter(c=>!retire||!c.retirable);
  if(mode==='apply'&&blocked.length)throw Error('Conflicting Hermes Studio skills: '+blocked.map(c=>c.path).join(', ')+'. Preview and resolve before applying. Use --retire-legacy only with approval for known legacy entries.');
  const prefix=client==='hermes'?'In Hermes discover mcp__geppetto__abrain_search and mcp__geppetto__studio_assets with tool_search if deferred. ':'';
  const addedLine=oldBlock?oldBlock.includes('<!-- preceding newline added -->'):!!before&&!before.endsWith('\n');
  const block=managed((addedLine?'<!-- preceding newline added -->\n':'')+'## Geppetto Studio games\n'+guidance+' '+prefix+'Use the geppetto-studio skill for the workflow.');
  const workflow=localWorkflow();
  const launcher='Local launcher ('+workflow.runtime+'): '+JSON.stringify(workflow.launcher)+'. '+workflow.usage;
  const skillBody=managed(guidance+'\n\n'+launcher+'\n\n'+prefix+
    'Read the matching kit’s skills/geppetto-studio/SKILL.md. Use studio_info to match the project version. Preserve project pins. On an explicit game upgrade request follow the target skill and run upgrade PROJECT with the target launcher. If tools are missing, reconnect and retry before implementing. If vision fails, label visual checks unverified.\n\n'+
    'Choose a starter and save a baseline. Test a small change early. Inspect actual screenshots and compare idle versus input. For a trusted project use the inspection.server returned by init with user permission. Example studio_scenario arguments: {"scenario":{"steps":[{"keys":["KeyW"],"ticks":60,"capture":true}]},"image":true}. For CLI scenario.json put steps at the top level. Observe first, then add an expect on a real state field. Compare the observed result to the original request. If screenshots cannot be opened, report this instead of inferring what they show.');
  const changes=[];
  function change(file,prior,next){if(prior!==next)changes.push({file,prior,next});}
  const without=oldBlock?before.replace(oldBlock,''):before;
  const wrapped=(addedLine?'\n':'')+oldBlock+'\n';
  const contextAfter=oldBlock?before.replace(oldBlock,block):before+(addedLine?'\n':'')+block+'\n';
  const restored=oldBlock&&before.includes(wrapped)?before.replace(wrapped,''):without;
  if(retire)for(const c of conflicts)if(c.retirable)change(c.path,c.source,null);
  change(context,existing,remove?(oldBlock?restored||null:existing):contextAfter);
  change(skill,oldSkill,remove?null:header+skillBody+'\n');
  if(client==='hermes'&&changes.length){
    const cache=localFile(base,'.skills_prompt_snapshot.json');
    const snapshot=read(cache);
    if(snapshot!==null)change(cache,snapshot,null);
  }
  const review=blocked.map(c=>c.path);
  function flag(path,text){
    if(/geppetto|studio\.cmd|OPERATING-CARD\.md|studio_start/i.test(text??''))review.push(path);
  }
  flag(context,without);
  if(client!=='hermes')for(const id of legacySkills){
    const p=localFile(base,(client==='hermes'?'skills/game-dev/':client==='codex'?'.agents/skills/':'skills/')+id+'/SKILL.md');
    if(lstatSync(p,{throwIfNoEntry:false}))review.push(p);
  }
  if(workspace)for(const file of client==='hermes'?['HERMES.md','.hermes.md','AGENTS.md']:client==='codex'?['AGENTS.md','AGENTS.override.md']:['CLAUDE.md']){
    const p=localFile(workspace,file);
    if(p!==context)flag(p,read(p));
  }
  const result={client,mode,context,skill,review,
    ...(client==='hermes'?{conflicts:conflicts.map(({path,retirable})=>({path,retirable})),blocked:!!blocked.length}:{}),changes:changes.map(x=>x.file),status:'fresh-session-unverified',
    next:blocked.length?'Resolve duplicates before setup. With approval use --retire-legacy for retirable entries only.':review.length?'Offer to retire conflicting Studio instructions after backup and explicit approval. No legacy files are automatically retired.':'Reload and check a fresh game chat.'};
  if(mode==='preview'||!changes.length)return result;
  const backup=join(base,'.geppetto-backup-'+randomUUID());
  mkdirSync(backup,{mode:0o700});
  const done=[];
  try{
    for(const [i,item] of changes.entries()){
      if(item.prior!==null)writeFileSync(join(backup,i+'.txt'),item.prior,{mode:0o600,flag:'wx'});
    }
    writeFileSync(join(backup,'manifest.json'),JSON.stringify(changes.map(({file,prior,next},i)=>({file,saved:prior===null?null:i+'.txt',installed:next===null?null:digest(next)})),null,2),{flag:'wx',mode:0o600});
    for(const item of changes){
      replace(item.file,item.prior,item.next);
      done.push(item);
    }
    if(client==='hermes'&&!remove&&(read(skill)!==header+skillBody+'\n'||hermesConflicts(base,workspace,roots,skill).length))
      throw Error('Hermes Studio skills changed during setup. Review and retry.');
  }catch(error){
    for(const {file,prior,next} of done.reverse())replace(file,next,prior);
    throw error;
  }
  return {...result,backup};
}

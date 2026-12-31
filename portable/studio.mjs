#!/usr/bin/env node
import {doctor,version,root,python,bundled} from './config.mjs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
if(bundled)delete process.env.ESBUILD_BINARY_PATH;
const [command,...args]=process.argv.slice(2);
try{
  if(command==='character'){
    const {characterTool}=await import('./character-tools.mjs');
    const input=args.length>1?args.slice(1).join(' '):(await import('node:fs')).readFileSync(0,'utf8').replace(/^\uFEFF/,'');
    const data=JSON.parse(input.trim()||'{}');
    console.log(JSON.stringify(args[0]==='preview'?await (await import('./character-preview.mjs')).characterPreview(data):characterTool(args[0],data),null,2));
  }else if(command==='response'){
    const text=(await import('node:fs')).readFileSync(0,'utf8').replace(/^\uFEFF/,'');
    console.log(JSON.stringify((await import('../assets/diagnostics.js')).response(text),null,2));
  }else if(command==='diagnostics'){
    console.log(JSON.stringify((await import('./source-report.mjs')).sourceReport(args[0]),null,2));
  }else if(command==='contract'){
    console.log(JSON.stringify((await import('./contracts.mjs')).contract(args.join(' ')),null,2));
  }else if(command==='capabilities'){
    console.log(JSON.stringify((await import('./capabilities.mjs')).capabilities(args.join(' ')),null,2));
  }else if(command==='assets'||command==='abrain'){
    const host=command==='abrain';
    const result=spawnSync(host?python:process.execPath,
      [...(host?['-I','-B',join(root,'portable/brain.py'),'--host']:[join(root,'assets/cli.js')]),...args],{stdio:'inherit'});
    if(result.error)throw result.error;
    process.exitCode=result.status??1;
  }else if(['recipe','api','plan','validate','review','playtest'].includes(command)){
    const kit=await import('./author.mjs');
    if(command==='recipe'||command==='api')console.log(JSON.stringify(kit.lookup(command==='recipe'?'recipes':'api',args.join(' ')),null,2));
    else{
      if(args.length!==1)throw Error('Expected one project directory');
      const output=command==='playtest'?await (await import('./playtest.mjs')).playtest(args[0]):kit[command](args[0]);
      console.log(JSON.stringify(output,null,2));
      if(output.valid===false)process.exitCode=1;
    }
  }else if(command==='private-ca'){
    console.log(JSON.stringify((await import('./pair.mjs')).issue(...args)));
  }else if(command==='pair'||command==='certificate'){
    const {pair,certificate}=await import('./pair.mjs');
    if(command==='pair')console.log(JSON.stringify(pair(...args)));
    else{
      const {readFileSync}=await import('node:fs');
      console.log(JSON.stringify(certificate(JSON.parse(readFileSync(args[0],'utf8')))));
    }
  }else if(command==='host'||command==='package'){
    const result=spawnSync(python,['-I','-B',join(root,command==='host'?'portable/game_host.py':'portable/package_game.py'),...args],{stdio:'inherit',windowsHide:true});
    if(result.error)throw result.error;
    process.exitCode=result.status??1;
  }else if(['get','set','patch','undo','redo'].includes(command)){
    console.log(JSON.stringify((await import('./edit.mjs')).editCommand(command,args)));
  }else if(command==='editable'||command==='export-tested'){
    if(args.length!==2)throw Error('Use editable DIR NEW_DIR or export-tested BUILD_GAME_DIR FILE.zip');
    const {editable,exportTested}=await import('./project.mjs');
    console.log(JSON.stringify((command==='editable'?editable:exportTested)(...args)));
  }else if(command==='schema'||command==='describe'){
    if(!args[0]||args.length>2||(command==='describe'&&args[1]&&args[1]!=='--expanded'))
      throw Error('Use schema TEMPLATE [FIELD] or describe DIR [--expanded]');
    const {gameSchema,describe}=await import('./description.mjs');
    console.log(JSON.stringify(command==='schema'?gameSchema(...args):describe(args[0],args[1]==='--expanded'),null,2));
  }else if(command==='init'&&args[2]==='--description'&&args.length===3){
    const {init}=await import('./project.mjs');
    console.log(JSON.stringify(init(args[0],args[1],{description:true})));
  }else if(command==='brief'){
    const {brief}=await import('./compose.mjs');
    console.log(brief(args[0]));
  }else if(command==='compose'){
    if(args.length!==2)throw Error('Expected compose NEW_DIR FILE.json');
    const {compose}=await import('./compose.mjs');
    console.log(JSON.stringify(compose(...args)));
  }else if(command==='balance'){
    if(!args.length)throw Error('Expected balance DIR [SEED ...]');
    const {balance}=await import('./balance.mjs');
    const result=await balance(args[0],args.length>1?args.slice(1).map(Number):undefined);
    console.log(JSON.stringify(result,null,2));
    if(!result.valid)process.exitCode=1;
  }else if(command==='scenario'){
    if(args.length<1||args.length>2)throw Error('Expected scenario DIR [FILE.json|RUN_ID]');
    const {scenarioCommand}=await import('./scenario.mjs');
    const result=await scenarioCommand(...args);
    console.log(JSON.stringify(result,null,2));
    if(!result.ok)process.exitCode=1;
  }else if(command==='journey'){
    const {journeyCommand}=await import('./journey-test.mjs');
    console.log(JSON.stringify(await journeyCommand(...args),null,2));
  }else if(['specialists','specialist','team-setup'].includes(command)){
    const result=(await import('./specialists.mjs')).specialistCommand(command,args);
    console.log(typeof result==='string'?result:JSON.stringify(result,null,2));
  }else if(command==='focus'){
    console.log((await import('./focus.mjs')).focus(...args));
  }else if(command==='install-agent'){
    if(args.length&&(args.length!==2||args[0]!=='--from'||!args[1]))
      throw Error('Run install-agent without arguments or with --from OLD_KIT');
    const plan=args.length?(await import('./upgrade.mjs')).upgradePlan(args[1]):null;
    if(plan?.action==='reuse'){
      console.log(JSON.stringify({state:'verify-existing',plan,next:'Run doctor and install-agent in the existing kit. Leave the connection unchanged.'}));
    }else{
      if(plan){
        const report=doctor();
        if(!report.ready||!report.localEmbeddings||!report.browser)throw Error('New kit failed doctor. Keep the current kit.');
      }
      const {verifyServer}=await import('./agents.mjs');
      const {connection}=await import('./mcp.mjs');
      const tools=await verifyServer();
      console.log(JSON.stringify({state:plan?'switch-pending':'registration-required',transport:'stdio',...connection(),
        ...(plan?{plan}:{}),localKnowledgeVerified:true,tools,
        next:'Register geppetto in your client. Confirm live access with studio_info and abrain_search.'}));
    }
  }else if(command==='start'){
    const option=name=>args.find(arg=>arg.startsWith('--'+name+'='))?.slice(name.length+3);
    const agent=option('agent'),open=!args.includes('--no-open');
    if(agent!==undefined)await (await import('./onboarding.mjs')).agentStart(agent,{
      open,live:option('live-version'),choices:option('templates'),replay:args.includes('--replay'),skip:args.includes('--skip')
    });
    else await (await import('./desktop.mjs')).start({open});
  }else if(command==='menu'){
    await (await import('./welcome.mjs')).welcome();
  }else if(command==='library'){
    const {library}=await import('./library.mjs');
    console.log(JSON.stringify(await library(args)));
  }else if(['connect','mcp'].includes(command)){
    const inspect=args.includes('--inspect'),canPlan=args.includes('--plan'),canEdit=args.includes('--edit');
    if(args.length&&(!args[0]||args[0].startsWith('--')||args.length!==1+Number(inspect)+Number(canPlan)+Number(canEdit)))throw Error('Expected [DIR [--inspect] [--plan] [--edit]]');
    const {connection,serve}=await import('./mcp.mjs');
    if(command==='connect')console.log(JSON.stringify(connection(args[0],inspect,canPlan,canEdit),null,2));
    else await serve(args[0],inspect,canPlan,canEdit);
  }else if(command==='verify-lan'){
    if(!args.length||args.length>2)throw Error('Use verify-lan LIBRARY [ID]');
    const {verifyLan}=await import('./preview.mjs');
    console.log(JSON.stringify(await verifyLan(...args)));
  }else if(command==='publish-lan'){
    if(args.length!==2)throw Error('Use publish-lan PROJECT LIBRARY');
    const {publishLan}=await import('./preview.mjs');
    console.log(JSON.stringify(publishLan(...args)));
  }else if(command==='editor'){
    if(args.length!==1)throw Error('Use editor DIR');
    const {url}=await (await import('./editor.mjs')).editor(args[0]);
    console.log('Open this private editor link in Chrome or Edge: '+url);
    console.log('Ctrl+C stops the editor.');
  }else if(command==='preview'){
    const {preview,previewArgs}=await import('./preview.mjs');
    const {url}=await preview(previewArgs(args));
    console.log('Preview '+url);
    console.log('Keep this session open. Ctrl+C stops preview. Closes after 3 minutes without a dashboard.');
  }else if(command==='inspect'){
    if(!args[0])throw Error('Expected inspect DIR');
    const {inspectProject,argumentsFor}=await import('./inspect.mjs');
    console.log(JSON.stringify(await inspectProject(args[0],argumentsFor(args.slice(1)))));
  }else if(command==='brain'){
    const {knowledge}=await import('./knowledge.mjs');
    const search=args[0]==='search';
    const result=knowledge(search?'explain':args[0],args.slice(1).join(' '));
    if(search&&result.degraded)console.error('ABrain fallback to '+result.engine+' from '+result.requested);
    console.log(JSON.stringify(search?result.hits:result,null,2));
  }else if(['init','build','test','export'].includes(command)){
    if(!args[0]||args.length>(command==='init'||command==='export'?2:1)||command==='export'&&!args[1])throw Error('Check arguments with --help');
    const kit=await import('./project.mjs');
    if(command==='init')console.log(JSON.stringify(kit.init(...args)));
    else if(command==='export'){
      const directory=kit.lastTested(args[0]);
      console.log(JSON.stringify({directory,source:'Last successful test. Later edits excluded.',...kit.exportTested(directory,args[1])}));
    }
    else{
      const result=kit.build(args[0]);
      console.log(JSON.stringify(result));
      if(command==='test')console.log(JSON.stringify(await kit.testGame(result.directory)));
    }
  }else if(command==='doctor'){
    const report=doctor();
    console.log(JSON.stringify(report,null,2));
    if(!report.ready)process.exitCode=1;
  }else if(command==='--version')console.log(version);
  else if(!command||['help','--help'].includes(command))console.log('geppetto-studio start [--no-open] [--agent=ID [--skip|--replay] [--live-version=VERSION --templates=CSV]] | install-agent [--from OLD_KIT] | menu | doctor | response | diagnostics PROJECT | character OP JSON | contract PATH | assets ... | abrain ... | library add SHELF PROJECT ID [--cover] | library serve SHELF [PORT] | connect [DIR [--inspect] [--plan] [--edit]] | mcp [DIR [--inspect] [--plan] [--edit]] | publish-lan PROJECT LIBRARY | verify-lan LIBRARY [ID] | editor DIR | preview DIR [DIR ...] [--port 8787] | inspect DIR [--ticks N] [--seed N] [--limit N] [--timing] | brain status | brain explain TERMS | brain search TERMS | brain read ID | --version | init DIR [props|harborlab|voyage|story|race|skirmish|quest|village|drive|world|wrenlow|characters|workshop|playground|adventure|campaign|journey] | journey check|test|zone|replace|restore DIR [ARGS] | capabilities [terms] | recipe [topic] | character OP JSON | diagnostics DIR | contract [exact.path] | api [method] | plan DIR | validate DIR | review DIR | playtest DIR | init DIR TEMPLATE --description | schema TEMPLATE [FIELD] | describe DIR [--expanded] | brief story|race|skirmish|voyage | compose NEW_DIR FILE.json | balance DIR [SEED ...] | scenario DIR [FILE.json|RUN_ID] | specialists | specialist ID | team-setup [automatic|solo|small|full] [--scope=fix|feature|game] [--budget=lean|balanced|expanded] [--delegation=unknown|available|unavailable] [--signals=repeated-failure,regression,independent-check,visual,playability,complex] | focus DIR [topic] [--file=module.js] [--lines=N-M] [--seen=ids] [--limit=N] | build DIR | test DIR | private-ca NEW_PRIVATE_DIR HOST | certificate CONFIG | pair STORE CONFIG NEW_FILE.html | host setup NEW_DIR | host serve|start|status|stop|diagnose|repair STORE [PORT] | host serve-lan|start-lan STORE PORT CONFIG | package create BUILD_GAME_DIR FILE.gppgame [playable|editable|recipe] | package inspect|verify FILE | package unpack FILE NEW_DIR | package install FILE STORE | package rollback STORE ID | package migrate STORE NEW_STORE | get DIR [PATH] | set DIR PATH JSON REV [--preview] | patch DIR FILE REV [--preview] | undo DIR REV | redo DIR REV | editable DIR NEW_DIR | export-tested BUILD_GAME_DIR FILE.zip | export DIR FILE.zip');
  else throw Error('Unknown command. Try --help.');
}catch(error){console.error(error.message);process.exitCode=1;}

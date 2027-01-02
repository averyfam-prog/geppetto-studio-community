import {randomInt,randomUUID} from 'node:crypto';
import {deflateSync,crc32} from 'node:zlib';
import {characterTool,operations} from './character-tools.mjs';
import {sourceReport} from './source-report.mjs';
import {contract} from './contracts.mjs';
import {lookupDiscovery} from './discover.mjs';
import {capabilities} from './capabilities.mjs';
import {gameSchema,describe,gameTemplates} from './description.mjs';
import {brief,compile} from './compose.mjs';
import {start,lookup,plan,changes,validate,review} from './author.mjs';
import {specialists,specialist,teamSetup,roleSchema,teamSchema} from './specialists.mjs';
import {projectSources} from './local-js.mjs';
import {focus} from './focus.mjs';
import {gameStartup,localWorkflow} from './onboarding.mjs';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {join,resolve} from 'node:path';
import {existsSync,lstatSync,realpathSync,readFileSync} from 'node:fs';
import {root,version,bundled} from './config.mjs';
import {knowledge} from './knowledge.mjs';
import {guide} from '../assets/context-guide.js';
import {search,catalog,card} from '../assets/library.js';
import {build,templates} from './project.mjs';

export function checkVersion(project){
  const installed=readFileSync(join(root,'STUDIO_VERSION'),'utf8').trim();
  const file=project&&join(project,'studio.json');
  const pin=file&&existsSync(file)?JSON.parse(readFileSync(file,'utf8')).version:null;
  return {installed,pin,restart:installed!==version,needsMatchingKit:!!pin&&pin!==installed};
}
export function connection(project,inspect=false,canPlan=false,canEdit=false,canStage=false){
  const args=[join(root,'portable','studio.mjs'),'mcp'];
  if(project)args.push(realpathSync(project));
  if(project&&inspect)args.push('--inspect');
  if(project&&canEdit)args.push('--edit');
  if(project&&canStage)args.push('--stages');
  if(project&&canPlan)args.push('--plan');
  const env=!bundled&&process.env.GEPPETTO_PYTHON?{GEPPETTO_PYTHON:process.env.GEPPETTO_PYTHON}:{};
  return {mcpServers:{geppetto:{command:process.execPath,args,env}}};
}
// Each MCP transport gets its own single-use, image-only challenge.
// No browser, project access, model API or external service is needed.
export function visionCheck(){
  const colors={red:[235,20,20],blue:[20,50,240],green:[10,190,35],yellow:[255,225,0]};
  let expected,id,verified=false,state='unrequested';
  const status=()=>({state,verified,challengeId:id,transport:'stdio',
    visionModel:verified?'verified':'unverified'});
  function chunk(kind,bytes){
    const body=Buffer.concat([Buffer.from(kind),bytes]);
    const out=Buffer.alloc(body.length+8);
    out.writeUInt32BE(bytes.length);body.copy(out,4);
    out.writeUInt32BE(crc32(body),body.length+4);
    return out;
  }
  return {
    status:()=>verified,
    details:status,
    call({answer,challengeId,imageAvailable}={}){
      if(imageAvailable===false){
        expected=id=undefined;verified=false;state='image-unavailable';
        return {...status(),message:'Use scene checks. Visual review remains unverified.'};
      }
      if(challengeId!==undefined&&(!expected||challengeId!==id))
        return {state:'stale',verified:false,message:'Request a new challenge.'};
      if(answer!==undefined&&expected){
        verified=!!expected&&answer.trim().toLowerCase().split(/[,\s]+/).join(' ')===expected;
        expected=undefined;
        state=verified?'verified':'invalid';
        return {...status(),message:verified?'Image challenge passed. Verify each screenshot separately.':
          'Unverified. Request a fresh image. A MEDIA path alone is not a picture. Check native image input and model vision support in the client.',verified};
      }
      verified=false;
      const keys=Object.keys(colors),row=Array.from({length:5},()=>keys[randomInt(keys.length)]);
      expected=row.join(' ');id=randomUUID();state='challenge';
      const header=Buffer.alloc(13);
      header.writeUInt32BE(500);header.writeUInt32BE(100,4);header[8]=8;header[9]=2;
      const data=Buffer.alloc(1501*100);
      for(let y=0;y<100;y++)for(let x=0;x<500;x++){
        const rgb=y<8||y>=92||x%100<8||x%100>=92?[255,255,255]:colors[row[Math.floor(x/100)]];
        data.set(rgb,1501*y+1+x*3);
      }
      const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
        chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]);
      return {...status(),width:500,height:100,message:'Call studio_vision_check again with answer set to the five tile colors from left to right, separated by spaces. Use red, blue, yellow or green. If only a path is visible, report missing image input. Never guess.',png:png.toString('base64')};
    }
  };
}
export async function serve(project,inspect=false,canPlan=false,canEdit=false,canStage=false){
  const server=new McpServer({name:'geppetto-studio',version:version.slice(1)},{instructions:gameStartup});
  const query={query:z.string().trim().min(1).max(300)};
  function tool(name,description,inputSchema,fn,readOnlyHint=true){
    server.registerTool(name,{description,inputSchema,annotations:{readOnlyHint,destructiveHint:false,openWorldHint:name==='abrain_search'}},async input=>{
      try{
        const value=await fn(input);
        if(['studio_discover','studio_frame'].includes(name)&&value.png){
          const {png,...meta}=value;
          return {content:[{type:'text',text:JSON.stringify(meta)},{type:'image',mimeType:'image/png',data:png}]};
        }
        if(name==='studio_start'&&!vision.status()){
          const check=vision.call();
          return {content:[{type:'text',text:JSON.stringify({...value,visionCheck:check.message,challenge:vision.details()})},
            {type:'image',mimeType:'image/png',data:check.png}]};
        }
        if(name==='studio_vision_check'&&value.png)return {content:[
          {type:'text',text:JSON.stringify({...vision.details(),message:value.message})},{type:'image',mimeType:'image/png',data:value.png}]};
        if(name==='studio_character_preview')return {content:[
          {type:'text',text:JSON.stringify({revision:value.revision,tick:value.tick})},
          {type:'image',mimeType:'image/png',data:value.png}]};
        if(name==='studio_scenario'){
          const content=[{type:'text',text:JSON.stringify({...value,visionVerified:vision.status(),imageAttached:!!(input.image&&(value.failure?.image??value.images.at(-1)))})}];
          const image=value.failure?.image??value.images.at(-1);
          if(input.image&&image)content.push({type:'image',mimeType:'image/png',data:readFileSync(image).toString('base64')});
          // An assertion failure is a successful observation. Some clients suspend
          // the entire server after repeated protocol errors.
          return {content,isError:false};
        }
        if(name==='abrain_search'){
          const {hits,...status}=value;
          const content=[{type:'text',text:JSON.stringify(hits)}];
          if(status.degraded)content.push({type:'text',text:'ABrain fallback to '+status.engine+' from '+status.requested});
          return {content,structuredContent:value};
        }
        return {content:[{type:'text',text:typeof value==='string'?value:JSON.stringify(value)}]};
      }catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}
    });
  }
  const help={limit:z.number().int().min(800).max(4000).optional(),seen:z.array(z.string().regex(/^[a-f0-9]{10}$/)).max(100).optional()};
  const options=a=>[...(a.query?[a.query]:[]),...(a.limit?['--limit='+a.limit]:[]),...(a.seen?.length?['--seen='+a.seen.join(',')]:[])];
  tool('studio_specialists','List game specialist roles and IDs. Read only the prompt you need.',{},specialists);
  tool('studio_specialist','Read one portable Markdown role prompt by ID. Starts no agent.',roleSchema,specialist);
  tool('studio_team_setup','Automatic is the default. Start solo. Replan with current signals to request targeted reviews. Full automatic teams require complex game scope and expanded budget. Delegation means isolated workers are supported. Confirm limits with the user. Starts no agents.',teamSchema,teamSetup);
  const vision=visionCheck();
  // Fresh chats can reuse a long-lived MCP connection. Keep the reminder per game.
  const discovery='For a new game, call both abrain_search (guide evidence) and studio_assets (asset cards) with {"query":"keywords from the player brief"} before init or editing. Then check studio_contract with the exact API name.';
  const interfaceStatus=()=>({
    releaseNotes:'abrain_read release-0 for topics',
    newGame:discovery,
    mode:project?(inspect?'inspect':'build'):'read-only',visionVerified:vision.status(),vision:vision.details(),
    next:!vision.status()?'Run studio_vision_check before visual review.':
      inspect?'Use studio_scenario with image:true.':'For a trusted game run connect DIR --inspect and register the result separately for that project, then reload.'
  });
  tool('studio_vision_check','Check whether this client actually delivers image pixels. Call without arguments, then answer from the image.',{
    answer:z.string().max(100).optional(),challengeId:z.string().max(64).optional(),imageAvailable:z.boolean().optional()
  },a=>{
    const result=vision.call(a);
    return result.verified?{...result,newGame:discovery}:result;
  });
  tool('studio_start','Start here for a concise game design, discovery and verification workflow.',{},()=>({...start,localWorkflow:localWorkflow(),interface:interfaceStatus()}));
  tool('studio_testing','Read the agent test guide. Learn how to observe state, reproduce input and verify repairs.',{},()=>
    readFileSync(join(root,'assets','TESTING.md'),'utf8'));
  tool('studio_schema','Read the editable game.json schema or a single field such as ocean.',{
    template:z.enum(gameTemplates),field:z.string().max(128).optional()
  },a=>gameSchema(a.template,a.field));
  tool('studio_brief','Get a short JSON example for one game type.',{template:z.enum(gameTemplates)},a=>brief(a.template));
  tool('studio_compile','Validate a short JSON string and return the generated entry.js without writing files.',{json:z.string().max(65536)},a=>compile(JSON.parse(a.json)));
  tool('studio_capabilities','Find available, partial and custom world features with public names and limits.',{query:query.query.optional()},a=>capabilities(a.query));
  tool('studio_recipe','Get a tested gameplay function, dependencies and examples. Omit query for the list.',{query:query.query.optional(),topic:query.query.optional()},a=>lookup('recipes',a.query??a.topic));
  for(const operation of operations)tool('studio_character_'+operation,
    'Character '+operation+' on supplied JSON only. Use input.file for a character package, input.definition for create, input.items for library. Returns data without writing.',
    {input:z.record(z.string(),z.unknown()).optional()},a=>characterTool(operation,a.input));
  tool('studio_response','Check a single unsaved JavaScript entry as text. No writes or execution. Preserve original line numbers.',{text:z.string().max(500000)},async a=>
    (await import('../assets/diagnostics.js')).response(a.text));
  tool('studio_contract','Exact case-sensitive stock API path for this kit, e.g. Studio.wildlife, ctx.actions.define or Assets.make/open-ocean. Omit for inventory. Unknown project APIs stay unverified.',{query:query.query.optional(),exact_path:query.query.optional()},a=>contract(a.query??a.exact_path));
  tool('studio_api','Search cards and guides. Confirm support with studio_contract.',query,a=>lookup('api',a.query));
  tool('studio_info','Show toolkit release, starter names and CLI commands.',{},()=>({
    version,interface:interfaceStatus(),welcomeTemplates:gameTemplates.join(','),compatibility:checkVersion(project),first:'Call studio_start',templates:Object.keys(templates),descriptionTemplates:gameTemplates,commands:['editable DIR NEW_DIR','export-tested BUILD_GAME_DIR FILE.zip','schema TEMPLATE [FIELD]','describe DIR [--expanded]','init DIR TEMPLATE --description','brief TEMPLATE','compose NEW_DIR FILE.json','balance DIR [SEED ...]','init DIR TEMPLATE','focus DIR','recipe [topic]','api [method]','contract [exact.path]','validate DIR','review DIR','playtest DIR','scenario DIR [FILE.json|RUN_ID]','journey test DIR','build DIR','test DIR','inspect DIR [--ticks N] [--seed N] [--limit N] [--timing]','export DIR FILE.zip','library add SHELF DIR ID [--cover]','library serve SHELF [PORT]']
  }));
  tool('studio_context','Look up toolkit usage by method or topic. Pass prior seen IDs to omit duplicates.',{...query,...help},a=>guide(options(a)));
  tool('studio_discover','Find local assets, settings, contracts, guides, recipes, templates and specialists. Missing needs require custom work.',{
    ...query,example:z.boolean().optional(),thumbnail:z.boolean().optional()
  },a=>lookupDiscovery(a.query,a));
  tool('studio_assets','Find up to five matching parametric asset cards.',query,({query})=>search(catalog(),query,5).map(item=>card(item)));
  tool('abrain_search','Search Studio guides using the host-configured embedding mode and BM25. External mode sends queries and guide passages to the configured service.',{...query,count:z.number().int().min(1).max(5).optional(),exclude:z.array(z.string().regex(/^[a-z]+-\d+$/)).max(50).optional(),
    known:z.array(z.string().max(180)).max(100).optional()},({query,count=5,exclude=[],known=[]})=>{
    const result=knowledge('explain',query);
    result.hits=result.hits.filter(h=>!exclude.includes(h.citation.record_id)).slice(0,count);
    if(known.length)result.hits=result.hits.map(h=>known.includes(h.citation.record_id+'@'+h.citation.digest)?
      {citation:h.citation}:h);
    return result;
  });
  tool('abrain_read','Read a cited Studio section by record ID.',{id:z.string().regex(/^[a-z]+-\d+$/)},({id})=>knowledge('read',id));
  if(project){
    const folder=realpathSync(resolve(project));
    function checkProject(){
      if(realpathSync(folder)!==folder)throw Error('Project moved');
      for(const name of ['studio.json','entry.js','game.json','builds']){
        const path=join(folder,name);
        if(name!=='studio.json'&&!lstatSync(path,{throwIfNoEntry:false}))continue;
        const stat=lstatSync(path);
        if(name==='builds'?!stat.isDirectory():!stat.isFile())throw Error('Use regular project files and directories.');
      }
    }
    const {getGame,editGame,editSchema}=await import('./edit.mjs');
    tool('studio_get','Read a game.json field and the current revision.',{path:z.string().optional()},
      a=>{checkProject();return getGame(folder,a.path);});
    if(canEdit){
      const {register,selection}=await import('./register.mjs');
      tool('studio_register','Preview asset and sibling module registration. Repeat with apply set to the preview revision to save.',
        {request:selection},a=>{checkProject();return register(folder,a.request);},false);
    }
    if(canEdit)tool('studio_edit','Set fields in one batch, undo or redo. Preview first if needed.',
      {request:editSchema},a=>{checkProject();return editGame(folder,a.request);},false);
    tool('studio_describe','Read validated game.json with optional defaults.',{
      expanded:z.boolean().optional()
    },a=>{checkProject();return describe(folder,a.expanded);});
    const isJourney=()=>{
      checkProject();
      const config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'));
      if(config.template!=='journey')throw Error('Expected a Journey project. Use studio_scenario for other games.');
      if(!lstatSync(join(folder,'campaign.json')).isFile())throw Error('Expected regular campaign.json');
    };
    tool('studio_journey_check','Check connected Journey objectives, item dependencies and reviewer rules. Supply a zone ID to read its definition.',{
      zone:z.string().regex(/^[a-z][a-z0-9-]{0,39}$/).optional()
    },async({zone})=>{
      isJourney();
      const {journeyCommand}=await import('./journey-test.mjs');
      return journeyCommand(zone?'zone':'check',folder,zone);
    });
    tool('studio_focus','Read a project handoff and optionally one source range plus a short guide excerpt.',{
      ...help,query:query.query.optional(),file:z.string().max(66).optional(),lines:z.string().regex(/^\d+-\d+$/).optional()
    },a=>{
      checkProject();
      plan(folder);
      const args=a.query?options(a):[];
      if(a.file)args.push('--file='+a.file);
      if(!a.lines)return focus(folder,...args);
      const [from,to]=a.lines.split('-').map(Number);
      const config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'));
      const source=a.file||(config.source==='game.json'?'game.json':'entry.js');
      const files=config.modules===undefined?null:projectSources(folder,config);
      if(a.file&&(!files||!Object.hasOwn(files,source)))throw Error('Unknown project module');
      const lines=(files?files[source]:readFileSync(join(folder,source),'utf8')).replace(/^\uFEFF/,'').split(/\r?\n/);
      if(from<1||from>lines.length||to<from)throw Error(source+' has '+lines.length+' lines. Request a range starting within 1-'+lines.length);
      let end=from-1,size=0;
      while(end<Math.min(to,lines.length)&&size+lines[end].length<=2400){
        size+=lines[end++].length+1;
      }
      if(end<from)return source+' line '+from+' exceeds 2400 characters. First 2300 characters:\n'+lines[from-1].slice(0,2300);
      return focus(folder,...args,'--lines='+from+'-'+end)+(end<to&&end<lines.length?'\nContinue at line '+(end+1):'');
    });
    const stages=await import('./stages.mjs');
    const stageAction=action=>input=>{checkProject();return stages.manage(folder,action,input)};
    tool('studio_handoff','Read a compact prompt for a manual fresh chat. Only the host can reset a chat.',{},async()=>{
      checkProject();
      return (await import('./stage-coordinator.mjs')).manualSession(folder);
    });
    tool('studio_resume','Resume a staged game. Read the current objective, selected brief, last proof and handoff.',{},stageAction('resume'));
    tool('studio_progress','List stage names and progress without loading the whole brief.',{},stageAction('progress'));
    tool('studio_stage_brief','Read part of the original player brief and a section index.',{
      section:z.number().int().min(0).optional(),offset:z.number().int().min(0).optional()
    },a=>{checkProject();return stages.brief(folder,a.section,a.offset)});
    if(inspect)tool('studio_acceptance','Check planner-defined behaviors using separate idle and action runs. No test code or scenario supplied by the implementer.',{},()=>{checkProject();return stages.checkBehaviors(folder)},false);
    if(inspect)tool('studio_verify_stage','Replay a completed stage regression against current code.',{
      number:z.number().int().positive()
    },a=>{checkProject();return stages.verifyStage(folder,a.number)},false);
    if(canStage){
      tool('studio_increments','Copy the player brief verbatim into vision. Use goal for the summary. Create stable requirement IDs with ordered prerequisites and two distinct outcomes.',stages.increments.shape,stageAction('increments'),false);
      tool('studio_feedback','Append a requirement without replacing the original brief. Supply the latest digest.',stages.feedback.shape,stageAction('feedback'),false);
      tool('studio_create_roadmap','Save the original vision and ordered playable increments in a JS project. Before edits, set behaviors using key, ticks, state field and effect. Repeated failures split distinct acceptance items. Use sections 1 onward for ### headings, 0 for the introduction.',stages.roadmap.shape,stageAction('create'),false);
      tool('studio_require_test','Keep a scenario as the current acceptance test before editing. Use digest and runId. Its assertions must pass unchanged. Failed evidence is included on resume.',stages.requireRun.shape,stageAction('require'),false);
      tool('studio_checkpoint','Save a short handoff and snapshot before context rollover. Use digest from studio_resume.',stages.update.shape,stageAction('checkpoint'),false);
      tool('studio_split_stage','Insert smaller milestones before the current integration check.',stages.split.shape,stageAction('split'),false);
      if(inspect)tool('studio_complete_stage','Replay the required scenario and earlier regression checks. Confirm completed increased. A failure returns the active stage and repair details.',stages.finish.shape,stageAction('complete'),false);
    }
    tool('studio_plan','Read local project notes and digest. Writes require --plan.',{},()=>{checkProject();return plan(folder);});
    if(canPlan)tool('studio_save_plan','Update author notes only. Supply digest from studio_plan and changed fields.',{
      digest:z.string().regex(/^[a-f0-9]{64}$/),update:changes
    },a=>{checkProject();return plan(folder,a.update,a.digest);},false);
    tool('studio_diagnostics','Fast saved-source check. Optional revision rejects stale edits. Full findings, no project execution.',{revision:z.string().optional()},a=>{
      checkProject();
      const result=sourceReport(folder);
      if(a.revision&&result.revision!==a.revision)throw Error('Stale diagnostics. Read the latest revision.');
      return result;
    });
    tool('studio_validate','Check saved source syntax, toolkit pin and common method mistakes without running the game. Use one unfenced draft per file. Warnings are advisory. Check local bindings before editing.',{},()=>{checkProject();return validate(folder);});
    tool('studio_review','Review static warnings, revision and design checks. No browser execution.',{},()=>{checkProject();plan(folder);return review(folder);});
    tool('studio_build','Write a fresh build in the configured project.',{},()=>{
      checkProject();
      return build(folder);
    },false);
    if(inspect){
      tool('studio_character_preview','Render one supplied character package offline. PNG plus revision.',{input:z.record(z.string(),z.unknown())},async a=>(await import('./character-preview.mjs')).characterPreview(a.input));
      const {scenarioSchema,scenario,replayScenario}=await import('./scenario.mjs');
      tool('studio_frame','Retrieve a saved scenario PNG by run and step. Optional crop x,y,width,height in source pixels.',{
        runId:z.string(),step:z.number().int(),crop:z.array(z.number().int()).length(4).optional()
      },async a=>{checkProject();return {...await (await import('./visual.mjs')).frameEvidence(folder,a.runId,a.step,a.crop),vision:vision.details()};});
      const {routeSchema:navSchema,navigate}=await import('./navigation.mjs');
      tool('studio_navigate','Record named waypoints from statusGame x,z using normal controls with matched idle.',{plan:navSchema},a=>{checkProject();return navigate(folder,a.plan);},false);
      const {replayPair}=await import('./replay.mjs');
      tool('studio_replay_pair','Compare two seeded runs of the same trusted scenario. Checks state and tracked poses. Repeatability alone does not verify a win.',
        {scenario:scenarioSchema,tolerance:z.number().min(0).max(.01).optional()},a=>{checkProject();return replayPair(folder,a.scenario,a.tolerance);},false);
      const {playerRoute,routeRequest}=await import('./player-route.mjs');
      tool('studio_route_check','Replay trusted development and exported routes. Report missing milestones and shortcuts.',{request:routeRequest},a=>{checkProject();return playerRoute(folder,a.request);},false);
      const {progression,objective}=await import('./acceptance.mjs');
      tool('studio_progression','Compare named transforms or narrative events against an idle run. Use a trusted inspection connection.',
        {objective,scenario:scenarioSchema},a=>{checkProject();return progression(folder,a);},false);
      tool('studio_scenario','Run an isolated, fixed-tick browser scenario in this trusted project. Read ok, failure and last. For visual checks set inspect:true on a step. Assert scene.total eq 0 plus required motion via scene.targets.NAME.x (world bounds center). Check scene.coverage. Replay reports pixels.changed, bounds and scene.changes. Require replayCheck.verified for a repair. See studio_testing for regions. Use {"press":"Space"} for a discrete press with release. Consecutive keys holds have no release tick. Wait with {"ticks":1}. Example step {"keys":["ArrowRight"],"ticks":60,"expect":[{"field":"state.x","op":"gte","value":1}]}. After editing, pass replayId with the earlier runId alone to repeat the exact test. Assert only stated rules. Preserve unspecified behavior. See studio_testing. Omit both for scenario.json. image:true returns the last screenshot. Example: {"scenario":{"steps":[{"ticks":60,"capture":true}]},"image":true}.',{
        scenario:scenarioSchema.optional(),replayId:z.string().regex(/^run-[a-zA-Z0-9_-]{6}$/).optional(),image:z.boolean().optional()
      },({scenario:spec,replayId})=>{
        checkProject();
        if(spec&&replayId)throw Error('Choose either scenario or replayId');
        return replayId?replayScenario(folder,replayId):scenario(folder,spec);
      },false);
      tool('studio_journey_test','Exercise all objectives, retry, checkpoints and replay of a trusted Journey. Save a build and player ZIP without replacing the source snapshot.',{},async()=>{
        isJourney();
        const {verify}=await import('./journey-test.mjs');
        return verify(folder,{snapshot:false});
      },false);
      const {playtest,routeSchema}=await import('./playtest.mjs');
      tool('studio_playtest','Run trusted browser input checks at desktop and mobile sizes. Defaults to project playtest.json.',{steps:routeSchema.optional()},a=>{checkProject();return playtest(folder,a.steps);},false);
      const {flags,inspectProject}=await import('./inspect.mjs');
      tool('studio_inspect','Build and run this trusted project in headless Chrome or Edge. Return scene checks, coverage and suggested fixes.',flags,async options=>{
        checkProject();
        return inspectProject(folder,options);
      },false);
    }
  }
  await server.connect(new StdioServerTransport());
}

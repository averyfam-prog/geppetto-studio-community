import {captureFrame,reviewViewport} from './visual.mjs';
import {readdirSync,statSync,existsSync,readFileSync,mkdirSync,writeFileSync,copyFileSync,mkdtempSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {join,resolve,dirname} from 'node:path';
import {sketchTools} from '../assets/sketch.js';
import {listen,readGame} from './server.mjs';
import {routeWarnings} from './route-warnings.mjs';
import {zipSync} from 'fflate';
import {root,version,browser} from './config.mjs';
import {pack,catalog,select} from '../assets/library.js';

import {starter,projectEntry,describe} from './description.mjs';
import {campaignFiles,initCampaign} from './campaign.mjs';

export const templates={props:'assets/examples/props.js',harborlab:'assets/examples/harborlab.js',voyage:'assets/examples/voyage.js',story:'assets/examples/story.js',race:'assets/examples/race.js',skirmish:'assets/examples/skirmish.js',quest:'assets/examples/quest.js',journey:'journey.json',campaign:'campaign.json',adventure:'games/bridge-keeper/entry.js',playground:'assets/examples/playground.js',characters:'assets/examples/characters.js',workshop:'assets/examples/workshop.js',village:'assets/examples/village.js',drive:'assets/examples/drive.js',
  world:'assets/examples/world.js',wrenlow:'games/wrenlow-in-the-vale/entry.js'};
export function init(folder,template='village',{description=false}={}){
  if(!Object.hasOwn(templates,template))throw Error('Choose '+Object.keys(templates).join(', '));
  const game=description?starter(template):null;
  mkdirSync(folder);
  if(game)writeFileSync(join(folder,'game.json'),JSON.stringify(game,null,2)+'\n',{flag:'wx'});
  else if(template==='journey'){
    writeFileSync(join(folder,'entry.js'),'// Optional shared JavaScript\n');
    writeFileSync(join(folder,'campaign.json'),JSON.stringify({id:'game-'+randomUUID(),start:'study',zones:[{id:'study',chapter:'study',seed:1}]}));
    writeFileSync(join(folder,'journey.json'),JSON.stringify({title:'Study',cloak:'#dd9944',start:'study',zones:[
      {id:'study',title:'Clearing',seed:1,mode:'walk',biome:'grove',goals:[{kind:'touch',x:0,d:8,label:'Reach the marker'}],next:null}
    ]},null,2)+'\n');
  }else if(template==='campaign')initCampaign(folder);
  else if(template==='workshop'){
    const sources=['assets/examples/sketchpad.js','assets/examples/creatures.js',templates.workshop,templates.characters];
    writeFileSync(join(folder,'entry.js'),sketchTools.toString()+'\n'+sources.map(file=>readFileSync(join(root,file),'utf8')).join('\n'),{flag:'wx'});
  }else copyFileSync(join(root,templates[template]),join(folder,'entry.js'));
  if(template==='adventure')for(const file of ['focus.json','playtest.json'])copyFileSync(join(root,'games/bridge-keeper',file),join(folder,file));
  const project=template==='adventure'?JSON.parse(readFileSync(join(root,'games/bridge-keeper/studio.json'),'utf8')):{version,template,...(template==='playground'?{name:'Physics Playground',description:'Test structural collapse, fire, water and throwable debris.',controls:'WASD or stick to walk. Select equipment and tap a target.'}:{}),...(template==='wrenlow'?{name:'Wrenlow-in-the-Vale',description:'Explore a mountain village.',controls:'W/S to walk, A/D to turn, Q/E to sidestep. Drag to look.'}:{}),mode:template==='drive'?'drive':'world',assets:[],music:template==='wrenlow'?'ambient':null};
  Object.assign(project,{gameId:randomUUID(),gameVersion:'1.0.0',saveSchemaVersion:1});
  if(game)project.source='game.json';
  // The example manifest is a pinned source. Only the newly created copy
  // uses the running toolkit, just like the other templates.
  if(template==='adventure')project.version=version;
  if(template==='harborlab')Object.assign(project,{assets:['open-ocean','boat-wake'],music:'ambient'});
  if(template==='voyage')Object.assign(project,{assets:['open-ocean','boat-wake'],music:'ambient',controls:'WASD or arrows. Space to board or land. Trade on the quay. R restarts.'});
  if(template==='race')Object.assign(project,{mode:'drive',music:'action',controls:'Drive with arrows, drift with Shift. R resets.'});
  if(template==='story')Object.assign(project,{music:'ambient',controls:'Arrows move. Space interacts. F strikes, G guards, J opens journal, R resets.'});
  if(template==='skirmish')Object.assign(project,{mode:'drive',music:'action',controls:'Arrows or WASD to drive. Shift drifts, Space fires with lock and R restarts.'});
  if(template==='quest')Object.assign(project,{music:'ambient',controls:'Move with arrows or the stick. Space interacts, F swings, G guards and R restarts.'});
  writeFileSync(join(folder,'studio.json'),JSON.stringify(project,null,2)+'\n',{flag:'wx'});
  writeFileSync(join(folder,'README.md'),[
    '# Studio '+version+' / '+template,'',
    game?'Edit game.json. Run describe PROJECT --expanded to see defaults.':
    ['skirmish','race','story'].includes(template)?'Edit the options in entry.js. See assets/DRIVE.md or assets/VILLAGE.md.':['wrenlow','adventure'].includes(template)?'Playable example by Geppetto.':'Component study. Add your own rules and controls in entry.js.',
    template==='journey'?'Edit journey.json. See assets/JOURNEY.md.':'Edit studio.json for music and extra asset IDs. Preserve the toolkit version.',
    'From the extracted kit run ./studio test PROJECT (Windows .\\studio.cmd test PROJECT) with this directory as PROJECT.',
    'Keep the starter rendering. Capture test.png before editing. Extend its scene, lighting and camera in small steps.',
    'For a trusted project, connect DIR --inspect gives a separate project connection. Confirm studio_info and studio_vision_check before comparing screenshots.',
    'Each successful build has a fresh builds/run-*/game directory and a build.json report.',''
  ].join('\n'),{flag:'wx'});
  return {folder:resolve(folder),...project,
    inspection:{command:'connect '+JSON.stringify(resolve(folder).replaceAll('\\','/'))+' --inspect',
      scope:'Only after reviewing this project. Register the returned entry separately and reload. This grants browser execution for this project alone. The default connection stays read-only.',
      check:'Confirm studio_info interface.mode is inspect. Run studio_vision_check, then studio_scenario with image:true.'}};
}
// Advisory for a substituted starter. Never rewrite a custom project.
export function starterAdvice(template,source){
  const expected={world:'Assets.world',voyage:'Studio.voyage',race:'Studio.race',story:'Studio.story',skirmish:'Studio.vehicleCombat'};
  if(!Object.hasOwn(expected,template))return [];
  const method=expected[template];
  const pattern=new RegExp('\\b'+method.replace('.','\\s*\\.\\s*')+'\\s*\\(');
  if(pattern.test(source)||!/\bStudio\s*\.\s*start\s*\(/.test(source))return [];
  return ['Starter rendering check: no direct '+method+' call found. Compare with the original screenshot before accepting custom rendering. '+
    (template==='world'?'Keep Assets.world, mount and update. Add actors inside the same scene.':
      template==='story'?'Keep the village, player and story controls while adding encounters.':
      template==='voyage'?'For custom scenes reuse Studio.harbor, Studio.sailingShip and ocean assets.':'Check the drive guide for track and vehicle components.')];
}
export function build(folder){
  const config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'));
  if(config.version!==version)throw Error('Project needs '+config.version+'. Use its matching launcher or, when requested, upgrade PROJECT with the newer kit.');
  if(!['world','drive'].includes(config.mode)||!Array.isArray(config.assets)||!config.assets.every(x=>typeof x==='string'))throw Error('Check mode and assets in studio.json');
  const items=catalog();
  const ids=new Set(['alpine-lake','forest-pond','mountain-stream',...config.assets]);
  const campaign=['campaign','journey'].includes(config.template)?campaignFiles(folder,config.template==='journey'):null;
  const entry=projectEntry(folder,config)+(campaign?.bootstrap??'');
  const builds=resolve(folder,'builds');
  mkdirSync(builds,{recursive:true});
  const out=mkdtempSync(join(builds,'run-'));
  const directory=join(out,'game');
  const report=pack([...ids].map(id=>select(items,id)),entry,directory,{world:true,drive:config.mode==='drive',music:config.music,defaults:config.defaults,zoneSources:Object.values(campaign?.scripts??{})});
  if(campaign)for(const [name,data] of Object.entries(campaign.scripts))writeFileSync(join(directory,name),data);
  report.starterAdvice=starterAdvice(config.template,entry);
  report.payloadSHA256=payloadDigest(directory);
  report.graphics=['webgpu','webgl2'];
  const recipe=config.source==='game.json'?describe(folder,true,config):null;
  if(recipe&&projectEntry(folder,config)!==entry)throw Error('Project changed while building');
  const metadata={gameId:config.gameId,gameVersion:config.gameVersion??'1.0.0',
    saveSchemaVersion:config.saveSchemaVersion??1,title:recipe?.title??config.name??config.template,
    toolkit:version,controls:config.controls??'',template:config.template};
  report.metadata=metadata;
  writeFileSync(join(out,'build.json'),JSON.stringify(report,null,2));
  return {...report,directory};
}
// Hash sorted relative names and exact bytes, independent of ZIP metadata.
export function payloadDigest(directory){
  return digestFiles(readGame(directory));
}
function digestFiles(files){
  const hash=createHash('sha256');
  for(const name of Object.keys(files).sort()){
    const bytes=files[name];
    hash.update(JSON.stringify([name,bytes.length])+'\n').update(bytes);
  }
  return hash.digest('hex');
}

export function editable(folder,destination){
  const config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'));
  if(config.version!==version||config.source!=='game.json')throw Error('Use a matching pinned description project');
  const source=projectEntry(folder,config);
  delete config.source;
  init(destination,config.template);
  writeFileSync(join(destination,'studio.json'),JSON.stringify(config,null,2)+'\n');
  writeFileSync(join(destination,'entry.js'),source);
  return {folder:resolve(destination),gameId:config.gameId};
}

// Select a completed browser test. Never silently rebuild on delivery.
export function lastTested(project){
  const builds=join(project,'builds');
  const runs=existsSync(builds)?readdirSync(builds,{withFileTypes:true})
    .filter(d=>d.isDirectory()&&d.name.startsWith('run-'))
    .map(d=>join(builds,d.name))
    .filter(dir=>existsSync(join(dir,'tested.json')))
    .map(dir=>({dir,time:statSync(join(dir,'tested.json')).mtimeMs}))
    .sort((a,b)=>b.time-a.time):[];
  if(!runs.length)throw Error('No tested build. Run test DIR first.');
  if(runs[0].time===runs[1]?.time)throw Error('Multiple tests at the same time. Use export-tested with a specific build.');
  return join(runs[0].dir,'game');
}

export function testedFiles(directory){
  const receipt=JSON.parse(readFileSync(join(dirname(resolve(directory)),'tested.json'),'utf8'));
  const files=readGame(directory);
  if(receipt.ready!==true||receipt.payloadSHA256!==digestFiles(files))
    throw Error('Build differs from the tested files. Test a fresh build.');
  return {files,receipt};
}

// Keep metadata in the extracted tree so re-zipping preserves library updates.
// Only public game fields are copied. Save files never enter an export automatically.
export function playerZip(files,metadata={},options={}){
  const {gameId,gameVersion='1.0.0',saveSchemaVersion=1,title,controls='',toolkit=version}=metadata;
  const info={gameId,gameVersion,saveSchemaVersion,title:title||'Game',
    controls,toolkit,payloadSHA256:digestFiles(files)};
  return zipSync({...files,'game-info.json':Buffer.from(JSON.stringify(info,null,2)+'\n')},options);
}
function zipPath(destination){
  if(typeof destination!=='string'||!/[.]zip$/i.test(destination))throw Error('Choose a .zip destination');
}
function buildMetadata(directory,receipt){
  const path=join(dirname(resolve(directory)),'build.json');
  if(!existsSync(path)&&!receipt?.reportSHA256)return {};
  const raw=readFileSync(path);
  if(receipt?.reportSHA256&&createHash('sha256').update(raw).digest('hex')!==receipt.reportSHA256)
    throw Error('Changed build report. Test a fresh build.');
  return JSON.parse(raw).metadata;
}

// Archive the same snapshot we check, even if the directory changes later.
export function exportTested(directory,destination){
  const {files,receipt}=testedFiles(directory);
  const routeReview=routeWarnings(files['scene.js'].toString());
  for(const note of routeReview)console.warn(note);
  zipPath(destination);
  writeFileSync(destination,playerZip(files,buildMetadata(directory,receipt)),{flag:'wx'});
  return {destination:resolve(destination),payloadSHA256:receipt.payloadSHA256,routeReview};
}

export function archive(directory,destination,metadata){
  zipPath(destination);
  writeFileSync(destination,playerZip(readGame(directory),metadata??buildMetadata(directory)),{flag:'wx'});
  return {destination:resolve(destination)};
}
export async function testGame(directory,{headless=false}={}){
  const executablePath=browser();
  if(!executablePath)throw Error('Set GEPPETTO_BROWSER to Chrome or Edge.');
  const {chromium}=await import('playwright-core');
  const files=readGame(directory);
  const routes=new Map(Object.entries(files).map(([name,data])=>['/'+name,{data,type:name.split('.').pop()}]));
  const {server,url}=await listen(routes);
  let app;
  try{
    app=await chromium.launch({executablePath,headless,chromiumSandbox:true});
    const page=await app.newPage({viewport:reviewViewport,deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.goto(url+'index.html?inspect');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors?.length,null,{timeout:60000});
    const report=await page.evaluate(()=>{
      if(window.report.ready)window.studioStep(60);
      return window.report;
    });
    const screenshot=resolve(directory,'..','test.png');
    const {frame}=await captureFrame(page,{path:screenshot});
    errors.push(...report.errors, ...await page.evaluate(()=>window.report.errors));
    if(!report.ready||errors.length)throw Error(JSON.stringify([...new Set(errors)]));
    const receipt={ready:true,frame,steps:60,payloadSHA256:digestFiles(files)};
    const reportFile=resolve(directory,'..','build.json');
    if(existsSync(reportFile))receipt.reportSHA256=createHash('sha256').update(readFileSync(reportFile)).digest('hex');
    receipt.coverSHA256=createHash('sha256').update(readFileSync(screenshot)).digest('hex');
    writeFileSync(resolve(directory,'..','tested.json'),JSON.stringify(receipt,null,2),{flag:'wx'});
    return {...receipt,screenshot};
  }finally{server.close();await app?.close();}
}

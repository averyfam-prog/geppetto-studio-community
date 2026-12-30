import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {existsSync,lstatSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {root,bundled,doctor,browser,version} from './config.mjs';
import {build,init} from './project.mjs';
import {listen,readGame,routes} from './server.mjs';
import {publish} from './library.mjs';
import {choices,configure,profiles} from './agents.mjs';
import {connection} from './mcp.mjs';

const ui=join(root,'portable','ui');
const files=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],
  ['/style.css',['style.css','text/css']],['/vale.png',['vale.png','image/png']]]);
const secret=()=>randomBytes(24).toString('hex');

function launch(url){
  const exe=browser();
  const command=exe||(process.platform==='darwin'?'open':process.platform==='win32'?'rundll32.exe':'xdg-open');
  const args=exe?['--new-window',url]:process.platform==='win32'?['url.dll,FileProtocolHandler',url]:[url];
  const child=spawn(command,args,{stdio:'ignore',detached:true,windowsHide:false});
  child.on('error',()=>console.warn('Open the printed address in Chrome or Edge.'));
  child.unref();
}

function createProject(input,base){
  const {name,season,music,seed}=input;
  if(typeof name!=='string'||!name.trim()||name.length>52||!['summer','autumn'].includes(season)||
     !['ambient','adventure','silent'].includes(music)||!Number.isInteger(seed)||seed<0||seed>4294967295)
    throw Error('Check the title, season, music and seed.');
  const id=(name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,42).replace(/^-|-$/g,'')||'valley')+'-'+secret().slice(0,6);
  const projects=join(base,'projects');
  if(!existsSync(projects))mkdirSync(projects);
  if(!lstatSync(projects).isDirectory())throw Error('Use a regular projects directory.');
  const path=join(projects,id);
  const {folder,...info}=init(path,'wrenlow');
  Object.assign(info,{name:name.trim(),defaults:{seed,village:{season}},music:music==='silent'?null:music,
    description:'A '+season+' walk through Wrenlow. Discover seven interiors and six flags.'});
  writeFileSync(join(folder,'studio.json'),JSON.stringify(info,null,2)+'\n');
  const {directory}=build(folder);
  return {id,folder,directory,info};
}

export async function start({open=true,base=root,agents=profiles(base)}={}){
  const shelf=join(base,'library');
  const token=secret();
  let current=null,busy=false;
  const report=doctor();
  if(!bundled&&base===root&&!existsSync(shelf)){
    const scratch=join(root,'evidence');
    mkdirSync(scratch,{recursive:true});
    const {folder,...info}=init(join(mkdtempSync(join(scratch,'starter-')),'sample'),'wrenlow');
    publish(shelf,'wrenlow',info,build(folder).directory,join(ui,'vale.png'));
  }
  const gallery=routes(shelf);
  // Games never share the origin that can configure a profile or write a project.
  const games=await listen(gallery);
  const previews=new Map();
  const preview=await listen(previews);
  const summary=()=>current&&{id:current.id,name:current.info.name,folder:current.folder,
    published:current.published,preview:preview.url+current.id+'/index.html'};
  function refresh(){
    const updated=routes(shelf);
    gallery.clear();
    for(const [key,item] of updated)gallery.set(key,item);
  }
  async function action(input){
    switch(input.action){
      case 'state':
        refresh();
        return {version,root:base,report,library:games.url,current:summary(),
          count:JSON.parse(readFileSync(join(shelf,'catalog.json'),'utf8')).games.length};
      case 'agents':return {agents:choices(agents),manual:connection()};
      case 'configure':return configure(input.id,agents);
      case 'create':{
        if(!report.ready)throw Error('Run doctor to check this installation first.');
        const candidate=createProject(input,base);
        const data=readGame(candidate.directory);
        const prefix='/'+candidate.id+'/';
        previews.clear();
        for(const [name,bytes] of Object.entries(data)){
          const html=name==='index.html';
          previews.set(prefix+name,{type:name.split('.').at(-1),data:html?
            bytes.toString()+'<script src="preview.js"></script>':bytes});
        }
        previews.set(prefix+'preview.js',{type:'js',data:readFileSync(join(ui,'preview.js'))});
        current={...candidate,files:data};
        return summary();
      }
      case 'publish':{
        if(!current||current.id!==input.id)throw Error('This preview changed. Reload Studio.');
        if(!current.published){
          publish(shelf,current.id,current.info,current.directory,undefined,current.files);
          current.published=true;
        }
        refresh();
        return summary();
      }
      default:throw Error('Unknown action.');
    }
  }
  const server=createServer(async(req,res)=>{
    const origin='http://127.0.0.1:'+server.address().port;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; frame-src "+preview.url);
    if(req.headers.host!==origin.slice(7))return res.writeHead(403).end();
    if(req.method==='GET'&&files.has(req.url)){
      const [file,mime]=files.get(req.url);
      return res.writeHead(200,{'Content-Type':mime}).end(readFileSync(join(ui,file)));
    }
    if(req.url!=='/api'||req.method!=='POST'||req.headers.origin!==origin||
       req.headers['x-studio-key']!==token||req.headers['content-type']!=='application/json')
      return res.writeHead(403).end();
    const json=(code,obj)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(obj));
    if(busy)return json(409,{error:'Another task is running. Try again in a moment.'});
    busy=true;
    try{
      const data=[];
      let bytes=0;
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>4096)throw Error('Input too large.');
        data.push(chunk);
      }
      const input=JSON.parse(Buffer.concat(data));
      json(200,await action(input));
    }catch(err){json(400,{error:err.message.slice(0,300)});}
    finally{busy=false;}
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+server.address().port+'/#'+token;
  console.log(url);
  console.log('Geppetto Studio '+version+' is running locally. Keep this private link and window open. Ctrl+C stops Studio.');
  if(open)launch(url);
  return {url,close:()=>{for(const s of [server,preview.server,games.server]){s.close();s.closeAllConnections();}}};
}

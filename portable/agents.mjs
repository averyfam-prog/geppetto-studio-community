import {existsSync,lstatSync,readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {homedir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {parse as toml} from 'smol-toml';
import {parseDocument} from 'yaml';
import {parse,modify,applyEdits} from 'jsonc-parser';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {root,version} from './config.mjs';

export function profiles(folder=root,home=homedir(),env=process.env){
  const hermes=env.HERMES_HOME||[join(home,'.hermes'),env.LOCALAPPDATA&&join(env.LOCALAPPDATA,'hermes')]
    .find(path=>path&&existsSync(join(path,'config.yaml')))||join(home,'.hermes');
  return [
    ['codex','Codex','User',join(env.CODEX_HOME||join(home,'.codex'),'config.toml'),'mcp_servers'],
    ['claude','Claude Code','Folder',join(folder,'.mcp.json'),'mcpServers'],
    ['hermes','Hermes','User',join(hermes,'config.yaml'),'mcp_servers'],
    ['vscode','VS Code','Folder',join(folder,'.vscode','mcp.json'),'servers'],
    ['cursor','Cursor','Folder',join(folder,'.cursor','mcp.json'),'mcpServers']
  ].map(([id,label,scope,file,key])=>({id,label,scope,file:resolve(file),key}));
}

function update(profile,original,server){
  const {id,key}=profile;
  const path=[key,'geppetto'];
  const text=original.replace(/^\uFEFF/,'');
  let read,encode;
  if(id==='codex'){
    read=s=>toml(s);
    encode=()=>text+'\n[mcp_servers.geppetto]\ncommand = '+JSON.stringify(server.command)+
      '\nargs = '+JSON.stringify(server.args)+'\n';
  }else if(id==='hermes'){
    function doc(s){
      const d=parseDocument(s,{strict:true});
      if(d.errors.length||d.warnings.length)throw Error();
      return d;
    }
    read=s=>doc(s).toJS({maxAliasCount:40})??{};
    encode=()=>{const d=doc(text);d.setIn(path,server);return d.toString({lineWidth:0});};
  }else{
    read=s=>{
      const errors=[];
      const result=parse(s.trim()?s:'{}',errors,{allowTrailingComma:id==='vscode',disallowComments:id!=='vscode'});
      if(errors.length)throw Error();
      return result;
    };
    encode=()=>applyEdits(text,modify(text,path,server,{formattingOptions:{insertSpaces:true,tabSize:2}}))+'\n';
  }
  const data=read(text);
  const map=o=>o&&typeof o==='object'&&!Array.isArray(o);
  if(!map(data)||(Object.hasOwn(data,key)&&!map(data[key])))throw Error();
  if(Object.hasOwn(data[key]??{},'geppetto')){
    const old=data[key].geppetto;
    return {state:old?.command===server.command&&isDeepStrictEqual(old.args,server.args)?'configured':'conflict'};
  }
  const next=encode();
  data[key]??=id==='codex'?Object.create(null):{};
  data[key].geppetto=id==='codex'?Object.assign(Object.create(null),server):server;
  if(!isDeepStrictEqual(read(next),data))throw Error();
  return {state:'available',next};
}

function inspect(profile){
  const {file,id}=profile;
  const server=connection().mcpServers.geppetto;
  const spec={command:server.command,args:server.args};
  if(id==='vscode')spec.type='stdio';
  try{
    if(existsSync(dirname(file))&&!lstatSync(dirname(file)).isDirectory())throw Error();
    const stat=lstatSync(file,{throwIfNoEntry:false});
    if(stat&&(!stat.isFile()||stat.size>4_000_000))throw Error();
    const original=stat?new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(file)):'';
    return {...update(profile,original,spec),original,exists:!!stat};
  }catch{return {state:'invalid'};}
}

export function choices(list=profiles()){
  return list.map(p=>({...p,state:inspect(p).state}));
}

export async function verifyServer(){
  const client=new Client({name:'geppetto-welcome',version:'1.0.0'});
  const transport=new StdioClientTransport(connection().mcpServers.geppetto);
  try{
    await client.connect(transport,{timeout:10000});
    const tools=(await client.listTools()).tools.map(t=>t.name);
    const result=await client.callTool({name:'studio_info',arguments:{}});
    if(!tools.includes('abrain_search')||JSON.parse(result.content[0].text).version!==version)throw Error('MCP verification failed');
    return tools.length;
  }finally{await client.close();}
}

export async function configure(id,list=profiles()){
  const profile=list.find(p=>p.id===id);
  if(!profile)throw Error('Choose an agent.');
  const tools=await verifyServer();
  const {file}=profile;
  const {next,original,state,exists}=inspect(profile);
  if(state==='configured')return {state,tools};
  if(state!=='available')throw Error('Existing configuration needs manual review. Nothing was changed.');
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const options={flag:'wx',mode:0o600};
  if(!exists){
    writeFileSync(file,next,options);
    return {state:'configured',tools};
  }
  const backup=file+'.before-geppetto-'+randomUUID();
  const tmp=backup+'.tmp';
  writeFileSync(backup,original,options);
  writeFileSync(tmp,next,options);
  try{
    if(!lstatSync(file).isFile()||readFileSync(file,'utf8')!==original)throw Error('Settings changed. Reload and try again.');
    renameSync(tmp,file);
  }finally{if(existsSync(tmp))unlinkSync(tmp);}
  return {state:'configured',tools,backup};
}

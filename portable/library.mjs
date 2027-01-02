import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {version} from './config.mjs';
import {build,archive,testGame,lastTested,testedFiles} from './project.mjs';

import {valid,listen,routes,gameFiles} from './server.mjs';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
export async function add(shelf,project,id,cover){
  if(!valid(id)||cover!==undefined&&cover!=='--cover')throw Error('Use a lowercase game ID and optional --cover');
  const path=join(shelf,'catalog.json');
  const config=existsSync(path)?read(path):{games:[]};
  if(config.ip||config.games.some(g=>g.id===id))throw Error('Use a local shelf and a fresh ID');
  const info=read(join(project,'studio.json'));
  const directory=cover?build(project).directory:lastTested(project);
  const shot=cover?await testGame(directory):null;
  return publish(shelf,id,info,directory,shot?.screenshot,testedFiles(directory).files);
}
export function publish(shelf,id,info,directory,cover,verified){
  if(!valid(id))throw Error('Invalid game ID');
  const path=join(shelf,'catalog.json');
  const config=existsSync(path)?read(path):{games:[]};
  if(config.ip||config.games.some(g=>g.id===id))throw Error('Choose a new name for this game.');
  const games=join(shelf,'games');
  mkdirSync(games,{recursive:true});
  const dest=join(games,id);
  mkdirSync(dest);
  const files=verified?Object.keys(verified):gameFiles(directory);
  if(verified){
    for(const [name,data] of Object.entries(verified))writeFileSync(join(dest,name),data,{flag:'wx'});
  }else for(const name of files)copyFileSync(join(directory,name),join(dest,name));
  archive(dest,join(dest,'offline.zip'),{...info,gameId:info.gameId||id,title:info.name||id});
  if(cover)copyFileSync(cover,join(dest,'cover.png'));
  const game={id,name:info.name||id,description:info.description||'',controls:info.controls||'',
    stage:version,files:[...files,'offline.zip',...(cover?['cover.png']:[])]};
  config.games.unshift(game);
  const tmp=path+'.'+randomUUID();
  writeFileSync(tmp,JSON.stringify(config,null,2)+'\n',{flag:'wx'});
  renameSync(tmp,path);
  return game;
}
export async function library([command,shelf,...args]){
  if(command==='add'&&shelf&&args.length>=2&&args.length<=3)return add(shelf,...args);
  if(command==='serve'&&shelf&&args.length<=1){
    const port=Number(args[0]??8090);
    if(!Number.isInteger(port)||port<0||port>65535)throw Error('Invalid port');
    const {url}=await listen(routes(shelf),port);
    return {url};
  }
  throw Error('Use library add SHELF PROJECT ID [--cover] or library serve SHELF [PORT]');
}

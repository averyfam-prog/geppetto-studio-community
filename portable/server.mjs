import {readdirSync,readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {files,root} from './config.mjs';

export const valid=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9-]{0,62}$/.test(id);
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const regular=path=>{
  if(!lstatSync(path).isFile())throw Error('Expected regular file');
  return readFileSync(path);
};
export function zoneFiles(directory){
  return readdirSync(directory).filter(name=>/^zone-[a-z][a-z0-9-]{0,47}\.js$/.test(name)).sort();
}
export function gameFiles(directory){
  return [...files,...zoneFiles(directory)];
}
export function readGame(directory){
  return Object.fromEntries(gameFiles(directory).map(name=>{
    const file=join(directory,name);
    if(!lstatSync(file).isFile())throw Error('Expected regular file '+name);
    return [name,readFileSync(file)];
  }));
}
export const types={html:'text/html; charset=utf-8',js:'text/javascript',txt:'text/plain',zip:'application/zip',png:'image/png'};
export async function listen(routes,port=0){
  const server=createServer((req,res)=>{
    const [path]=req.url.split('?');
    const item=routes.get(path);
    if(req.headers.host!=='127.0.0.1:'+server.address().port||!item||!['HEAD','GET'].includes(req.method)){
      res.writeHead(404).end();return;
    }
    res.writeHead(200,{'Content-Type':types[item.type],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
    res.end(item.data);
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  return {server,url:'http://127.0.0.1:'+server.address().port+'/'};
}
export function routes(shelf){
  const catalog=JSON.parse(regular(join(shelf,'catalog.json')));
  const map=new Map();
  if(!lstatSync(join(shelf,'games')).isDirectory())throw Error('Invalid games directory');
  const cards=catalog.games.map(g=>{
    if(!valid(g.id))throw Error('Bad game ID');
    const path=join(shelf,'games',g.id);
    if(!lstatSync(path).isDirectory())throw Error('Invalid game directory');
    const base='/games/'+g.id+'/';
    const data=readGame(path);
    data['offline.zip']=regular(join(path,'offline.zip'));
    const cover=g.files.includes('cover.png');
    if(cover)data['cover.png']=regular(join(path,'cover.png'));
    for(const [name,value] of Object.entries(data))map.set(base+name,{type:name.split('.').pop(),data:value});
    map.set(base,map.get(base+'index.html'));
    return '<article>'+(cover?'<img src="'+base+'cover.png" alt="">':'')+
      '<section'+(cover?'':' style="grid-column:1/-1"')+'><small>'+escape(g.stage)+'</small><h2>'+escape(g.name)+
      '</h2><p>'+escape(g.description)+'</p><p>'+escape(g.controls)+'</p><nav><a class="play" href="'+base+
      '">Play &#8599;</a><a download="'+g.id+'.zip" href="'+base+'offline.zip">Download ZIP</a></nav></section></article>';
  });
  const html=readFileSync(join(root,'hosting/library.html'),'utf8').replace(/<details>.*?<\/details>/s,'')
    .replace('<!--connection-->','Open a game in a browser with WebGPU or WebGL 2. Use Back to return.')
    .replace('<!--games-->',()=>cards.join(''));
  map.set('/',{type:'html',data:html});
  return map;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const {url}=await listen(routes(process.argv[2]||join(root,'library')),Number(process.argv[3]??8090));
  console.log(url);
}

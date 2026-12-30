import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {root} from './config.mjs';
import {readData} from './modules.mjs';
import {gameSchema,describe} from './description.mjs';
import {getGame,editGame} from './edit.mjs';
import {build,testGame,exportTested} from './project.mjs';
import {listen,readGame} from './server.mjs';

// Run the same short boarding sequence in both preview frames. This script
// exists only in memory on the preview origin and never enters an export.
const sail=String.raw`
;(()=>{
  const params=new URLSearchParams(location.search);
  if(!params.has('atSea')&&!params.has('street'))return;
  let attempts=0;
  const timer=setInterval(()=>{
    if(++attempts>600||window.report?.errors?.length){clearInterval(timer);return;}
    if(!window.report?.ready)return;
    clearInterval(timer);
    const click=name=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent===name).click();
    studioStep(15);click('Begin voyage');studioStep(12);
    if(params.has('atSea')){click('Board ship');studioStep(1);}
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp',key:'ArrowUp'}));
    studioStep(params.has('street')?260:250);
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowUp',key:'ArrowUp'}));
    // Give the compositor a fresh swap-chain frame after the scripted inputs.
    requestAnimationFrame(()=>requestAnimationFrame(()=>studioStep(0)));
  },50);
})();
`;

export async function editor(path){
  const folder=resolve(path);
  getGame(folder);
  const secret=randomBytes(24).toString('hex');
  const routes=new Map(),frames=await listen(routes);
  const files=new Map([['/',['editor.html','text/html']],['/editor.js',['editor.js','text/javascript']],
    ['/editor.css',['editor.css','text/css']]]);
  let serial=0,busy=false;
  const cache=[];
  function render(game){
    const scratch=mkdtempSync(join(tmpdir(),'studio-preview-'));
    try{
      const config=readData(folder,'studio.json').value;
      writeFileSync(join(scratch,'studio.json'),JSON.stringify(config));
      writeFileSync(join(scratch,'game.json'),JSON.stringify(game));
      const {directory}=build(scratch);
      const player=readGame(directory);
      const prefix='/'+(++serial)+'/';
      const keys=[];
      for(const [name,data] of Object.entries(player)){
        keys.push(prefix+name);
        routes.set(prefix+name,{data:name==='scene.js'&&game.template==='voyage'?Buffer.concat([data,Buffer.from(sail)]):data,type:name.split('.').pop()});
      }
      cache.push(keys);
      if(cache.length>6)for(const key of cache.splice(1,1)[0])routes.delete(key);
      return frames.url+serial+'/index.html';
    }finally{rmSync(scratch,{recursive:true,force:true});}
  }
  function state(){
    const {revision,value}=getGame(folder),game=describe(folder,true);
    const url=render(game);
    if(getGame(folder).revision!==revision)throw Error('Project changed. Reload the editor.');
    while(cache.length>1)for(const key of cache.shift())routes.delete(key);
    return {revision,value,game,url,seed:game.seed??(Number(readData(folder,'studio.json').value.defaults?.seed??42)>>>0),schema:gameSchema(game.template)};
  }
  async function action(input){
    if(input.action==='read')return state();
    const current=getGame(folder);
    if(input.action==='check')return {revision:current.revision};
    if(current.revision!==input.revision)throw Error('Changed outside this editor. Reload before saving.');
    if(input.action==='test'){
      const {directory,payloadSHA256}=build(folder);
      const result=await testGame(directory);
      if(result.payloadSHA256!==payloadSHA256||getGame(folder).revision!==current.revision)
        throw Error('Changed during test. Test again.');
      return exportTested(directory,resolve(directory,'..','tested.zip'));
    }
    const {revision,changes}=input;
    if(input.action==='preview'){
      const {game}=editGame(folder,{revision,changes,preview:true},true);
      return {url:render(game)};
    }
    if(input.action==='save')editGame(folder,{revision,changes});
    else if(['undo','redo'].includes(input.action))editGame(folder,{revision,history:input.action});
    else throw Error('Unknown editor action');
    return state();
  }
  const server=createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port;
    if(req.headers.host!==host)return res.writeHead(403).end();
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; frame-src "+frames.url);
    if(req.method==='GET'&&files.has(req.url)){
      const [name,type]=files.get(req.url);
      return res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(readFileSync(join(root,'portable/ui',name)));
    }
    if(req.method!=='POST'||req.url!=='/edit'||req.headers.origin!=='http://'+host||
       req.headers['x-editor']!==secret||req.headers['content-type']!=='application/json')return res.writeHead(403).end();
    const reply=(status,data)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(data));
    if(busy)return reply(409,{error:'Editor busy. Try again.'});
    busy=true;
    try{
      const chunks=[];let size=0;
      for await(const chunk of req){
        if((size+=chunk.length)>131072)throw Error('Edit too large');
        chunks.push(chunk);
      }
      reply(200,await action(JSON.parse(Buffer.concat(chunks))));
    }catch(e){reply(400,{error:e.message.slice(0,500)});}
    finally{busy=false;}
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  return {url:'http://127.0.0.1:'+server.address().port+'/#'+secret,close(){
    for(const s of [server,frames.server]){s.close();s.closeAllConnections();}
  }};
}

import {existsSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

export const root=fileURLToPath(new URL('../',import.meta.url));
export const version=readFileSync(join(root,'STUDIO_VERSION'),'utf8').trim();
export const files=['index.html','engine.js','scene.js','THREE-LICENSE.txt'];
export const bundled=existsSync(join(root,'runtime','target.json'));
export const python=bundled?join(root,'runtime','python',process.platform==='win32'?'python.exe':'bin/python3.14'):
  process.env.GEPPETTO_PYTHON || (process.platform==='win32'?'python':'python3');
export function browser(){
  if(process.env.GEPPETTO_BROWSER) return resolve(process.env.GEPPETTO_BROWSER);
  const paths=process.platform==='win32'?
    [process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(p=>['Google/Chrome','Microsoft/Edge'].map((b,i)=>join(p,b,'Application',i?'msedge.exe':'chrome.exe'))):
    ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'];
  return paths.find(p=>existsSync(p));
}
export function doctor(){
  const require=createRequire(import.meta.url);
  const missing=Object.keys(require('../package.json').dependencies).filter(name=>{
    try{require.resolve(name==='@modelcontextprotocol/sdk'?name+'/server/mcp.js':name);return false;}catch{return true;}
  });
  const executable=browser();
  const problems=[];
  let localEmbeddings=null,preindexed=null;
  if(bundled){
    const target=require('../runtime/target.json').target;
    if(target!==process.platform+'-'+process.arch)problems.push('Expected '+target);
    try{require('esbuild').transformSync('const test=1');}catch(e){problems.push('Native builder failed: '+e.message);}
    try{
      const check=require('node:child_process').execFileSync(python,['-I','-B',join(root,'portable/brain.py'),'probe','village'],
        {timeout:15000,encoding:'utf8',windowsHide:true});
      const status=JSON.parse(check);
      if(!status.hits.length)throw Error('Empty guide index');
      localEmbeddings=status.engine==='local';
      preindexed=localEmbeddings&&status.index==='preindexed';
    }catch(e){problems.push('ABrain check failed: '+e.message);}
  }
  const ready=!problems.length&&Number(process.versions.node.split('.')[0])>=22&&!missing.length;
  return {version,bundled,localEmbeddings,preindexed,problems,node:process.version,ready,missing,browser:executable&&existsSync(executable)?executable:null,
    python,advice:!ready?(bundled?'Extract the complete ZIP for this computer into a fresh folder.':'Use Node 22+ and run npm ci in the toolkit.'):'Run test on a project to verify graphics support. Set GEPPETTO_BROWSER if needed.'};
}

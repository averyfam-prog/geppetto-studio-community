import {readFileSync,writeFileSync,lstatSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {analyze} from '../assets/diagnostics.js';
import {parse} from 'acorn';
import {z} from 'zod';
import {version} from './config.mjs';
import {projectSources,moduleNames} from './local-js.mjs';
import {catalog,source} from '../assets/library.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
const names=z.array(z.string().min(1).max(66)).max(64).default([]);
export const selection=z.strictObject({assets:names.describe('Catalog IDs such as harbor-bell'),modules:names.describe('Existing sibling .js filenames only'),apply:z.string().regex(/^[a-f0-9]{64}$/).optional()});
function unique(list){
  if(new Set(list).size!==list.length)throw Error('Duplicate ID in selection or manifest');
  return list;
}
function regular(path){
  const stat=lstatSync(path);
  if(!stat.isFile()||stat.nlink!==1||stat.size>2**20)throw Error('Expected a regular manifest');
  return readFileSync(path,'utf8');
}
export function register(folder,input){
  const {assets,modules,apply}=selection.parse(input);
  const path=join(folder,'studio.json'),before=regular(path),cfg=JSON.parse(before);
  if(cfg.version!==version||cfg.mode!=='world'||cfg.source!==undefined||['campaign','journey'].includes(cfg.template))
    throw Error('Use a matching JavaScript world starter');
  const chosen=new Set(unique(cfg.assets)),listed=new Set(moduleNames(cfg));
  const items=new Map(catalog().map(i=>[i.id,i]));
  const add=id=>{
    if(!items.has(id))throw Error('Unknown catalog ID '+id);
    source(items.get(id)); // check the actual shipped module, too
    chosen.add(id);
  };
  for(const id of [...chosen,...unique(assets)])add(id);
  const visited=new Set(),visiting=new Set(),files={};
  function visit(file){
    if(visiting.has(file))throw Error('Cyclic module import at '+file);
    if(visited.has(file))return;
    visiting.add(file);
    if(file!=='entry.js')listed.add(file);
    const config={...cfg};
    if(listed.size)config.modules=[...listed];
    const code=projectSources(folder,config)[file];
    files[file]=code;
    const tree=parse(code,{ecmaVersion:'latest',sourceType:'module'});
    for(const node of tree.body){
      if(!['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)||!node.source)continue;
      const ref=node.source.value;
      if(!ref.startsWith('./')||ref==='./entry.js')throw Error('Invalid or cyclic sibling import');
      visit(ref.slice(2));
    }
    visiting.delete(file);visited.add(file);
  }
  for(const file of ['entry.js',...listed,...unique(modules)]){
    if(file==='entry.js'&&modules.includes(file))throw Error('entry.js is not a module dependency');
    visit(file);
  }
  const references=new Set();
  analyze(files,{references});
  for(const id of references)if(!['alpine-lake','forest-pond','mountain-stream'].includes(id))add(id);
  const next={...cfg,assets:[...chosen]};
  if(listed.size)next.modules=[...listed];
  const changed=JSON.stringify(next)!==JSON.stringify(cfg);
  const after=changed?JSON.stringify(next,null,2)+'\n':before;
  const revision=sha(JSON.stringify([before,files,after]));
  const result={changed,revision,assets:next.assets,modules:next.modules??[],applied:false};
  if(apply&&apply!==revision)throw Error('Stale selection. Preview again.');
  if(!apply||!changed)return result;
  const backup=join(folder,'.studio-registration-'+randomUUID()+'.json');
  const temp=path+'.'+randomUUID();
  writeFileSync(backup,JSON.stringify({before,installed:sha(after)}),{flag:'wx',mode:0o600});
  writeFileSync(temp,after,{flag:'wx',mode:lstatSync(path).mode&0o777});
  try{
    if(regular(path)!==before)throw Error('Concurrent project change');
    renameSync(temp,path);
  }catch(e){unlinkSync(temp);throw e;}
  return {...result,applied:true,backup};
}

import {readFileSync, readdirSync, mkdirSync, writeFileSync, copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {Script} from 'node:vm';
import {installAssets} from './runtime.js';
import {gameAudio} from './audio.js';
import {keymap,actionSet} from './actions.js';
import {checkEntry,worldWarnings} from './entry-check.js';

export const here = fileURLToPath(new URL('.', import.meta.url));
const read = path => readFileSync(path,'utf8').replaceAll('\r\n','\n');
const idPattern = /^[a-z][a-z0-9-]{1,31}$/;
const tokens = line => line.toLowerCase().match(/[a-z0-9]+/g) || [];
export function validate(record) {
  const {id, category, description, tags, params, lesson, limit} = record;
  const short = (s,n) => typeof s === 'string' && s.trim() && s.length <= n && !/[\x00-\x1f]/.test(s);
  if (Object.keys(record).length!==7 || !short(id,32) || !idPattern.test(id) || !short(category,30) || !short(description,100) ||
      !short(tags,250) || !short(lesson,340) || !short(limit,160) ||
      !params || params.constructor !== Object || !Object.keys(params).length || Object.keys(params).length>8)
    throw Error('Invalid metadata for ' + id);
  for(const [key,rule] of Object.entries(params)) {
    if (!/^[a-z][a-zA-Z0-9]{0,21}$/.test(key) || key in Object.prototype) throw Error('Invalid parameter ' + key);
    if (typeof rule === 'string' && /^#[a-f0-9]{6}$/i.test(rule)) continue;
    if (Array.isArray(rule) && rule.length===4 && rule.every(Number.isFinite)) {
      const [x,a,b,s]=rule;
      const aligned = v => Math.abs((v-a)/s - Math.round((v-a)/s)) < 1e-7;
      if (a<b && a<=x && x<=b && s>0 && aligned(x) && aligned(b)) continue;
    }
    throw Error('Bad range: '+id+'.'+key);
  }
  if (card(record).length>900) throw Error(id+' card exceeds 900 characters');
  return record;
}
export function catalog(dir=join(here,'catalog')) {
  return readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(file=>{
    const item=validate(JSON.parse(read(join(dir,file)).replace(/^\uFEFF/,'')));
    if(file!==item.id+'.json') throw Error('Filename mismatch: '+file);
    return item;
  });
}
export function select(items,id) {
  const hit=items.find(item=>item.id===id);
  if (!hit) throw Error('Unknown asset. Try find with a material, object or effect.');
  return hit;
}
const stop = new Set(tokens('a an on in is of my or by at to it be as if do me us we has are you your with and from the for into some use like this have want small large that can make create using scene group centered origin asset around over under show need looks looking'));
function terms(phrase) {
  return new Set(tokens(phrase).filter(x=>x.length>1 && !stop.has(x))
    .map(x=>x.length>3 ? x.replace(/ies$/,'y').replace(/(sh|ch|ss)es$/,'$1').replace(/([^s])s$/,'$1') : x));
}
// Warn about partial matches. "Underwater submarine" can match a habitat
// tag on a plant even when no submarine exists in the catalog.
export function coverage(item,phrase) {
  const words=terms(phrase);
  const known=terms([item.id,item.category,item.tags,item.description].join(' '));
  const matched=[...words].filter(w=>known.has(w));
  return matched.length===words.size?'':' | matched only '+matched.slice(0,3).join(' ').slice(0,48);
}
export function search(items,query,limit=3) {
  if(!Number.isInteger(limit)||limit<1||limit>5) throw Error('Use a limit of 1 to 5');
  const words=terms(query);
  return items.map(item=>{
    const fields=[item.id,item.category,item.tags,item.description].map(terms);
    let score=0;
    for(const word of words) {
      const i=fields.findIndex(field=>field.has(word));
      if(i>=0) score += [10,5,7,4][i];
    }
    // Prefer an actual water surface to a decorative pattern or terrain when coverage is equal.
    if(item.category==='water' && words.size && [...words].every(word=>fields.some(f=>f.has(word)))) score+=4;
    if(query.trim().toLowerCase()===item.id) score+=100;
    return {item,score};
  }).filter(x=>x.score>0).sort((a,b)=> b.score-a.score || a.item.id.localeCompare(b.item.id))
    .slice(0,limit).map(x=>x.item);
}
export function summary(item) {
  return item.id+' ['+item.category+'] '+item.description;
}
// Embed the same retrieval logic only in the authoring gallery.
export function gallerySearch() {
  return ['const tokens = '+tokens.toString()+';', 'const stop = new Set('+JSON.stringify([...stop])+');',
    terms.toString(),search.toString(),coverage.toString()].join('\n');
}
export function optionLine(k,v) {
  return typeof v==='string' ? k+'='+v : k+'='+v[0]+' ('+v[1]+'..'+v[2]+' step '+v[3]+')';
}
export function card(item) {
  const lines=Object.entries(item.params).map(([k,v])=>optionLine(k,v));
  const [key,v]=Object.entries(item.params)[0];
  const example=JSON.stringify({[key]:Array.isArray(v)?v[0]:v});
  const call='Assets.make("'+item.id+'", 42, '+example+')';
  const exampleCall=item.description.includes('userData.') ? 'const group = '+call+'; scene.add(group);' : 'scene.add('+call+');';
  return [summary(item),exampleCall,
    'Y up. Seed uint32. Options (hex as "#rrggbb", invalid throws): '+lines.join(', '),
    'Limit: '+item.limit].join('\n');
}
export function source(item) {
  const text=read(join(here,'catalog',item.id+'.js')).trim();
  if(!text.startsWith('export default function ') || !text.endsWith('}'))
    throw Error(item.id+' needs a single exported function');
  return text.slice('export default '.length);
}
export function bundle(items,audio=false,music=null) {
  if(music!==null){
    if(!gameAudio().styles.some(s=>s.id===music))throw Error('Unknown music style '+music);
    audio=true;
  }
  if ((!items.length&&!audio) || new Set(items.map(i=>i.id)).size!==items.length)
    throw Error('Select distinct assets');
  const defs=items.map(i=>JSON.stringify(i.id)+':['+JSON.stringify(i.params)+','+source(i)+']');
  return '"use strict";\nconst Assets = ('+installAssets.toString()+')(Studio,{\n'+defs.join(',\n')+'\n}'+
    (audio?','+gameAudio.toString()+','+JSON.stringify(music):'')+');\n'+
    'if(typeof window!=="undefined" && !("Assets" in window)) Object.defineProperty(window,"Assets",{value:Assets,configurable:true});\n';
}
export function pack(items,entry,destination,{drive=false,world=drive,music=null,defaults=null,zoneSources=[]}={}) {
  const dir=resolve(destination);
  const header=bundle(items,/\bAssets\s*\.\s*audio\b/.test(entry)||zoneSources.some(s=>/\bAssets\s*\.\s*audio\b/.test(s)),music);
  const entrySHA256=createHash('sha256').update(entry).digest('hex');
  actionSet(keymap(defaults?.keys),defaults?.actions);
  const settings=defaults?'Studio.defaults='+JSON.stringify(defaults)+';\n':'';
  const combined=header+settings+'\n// Studio entry SHA256 '+entrySHA256+'\n'+entry+'\n';
  new Script(combined,{filename:'scene.js'});
  const warnings=checkEntry(items,entry);
  if(world){
    warnings.push(...worldWarnings(entry));
    for(const [i,text] of zoneSources.entries()){
      for(const warning of worldWarnings(text))warnings.push('Zone '+(i+1)+' '+warning);
    }
  }
  const sha256=createHash('sha256').update(combined).digest('hex');
  // The tagged player lacks shader-node exports. Only a shader selection needs
  // a fresh bundle. Import the original engine so there is one Three instance.
  let engine,threeBytes;
  const water=items.some(item=>item.category==='water');
  if(world || water || items.some(item=>item.category==='shader')) {
    const {buildSync}=createRequire(import.meta.url)('esbuild');
    const build=buildSync({
      entryPoints:[join(here,drive?'drive-engine.js':world?'world-engine.js':water?'water-engine.js':'shader-engine.js')],write:false,logLevel:'silent',
      bundle:true,minify:true,format:'iife',platform:'browser',metafile:true
    });
    engine=build.outputFiles[0].contents;
    const {inputs}=Object.values(build.metafile.outputs)[0];
    threeBytes=Object.entries(inputs).filter(([key])=>key.replaceAll('\\','/').includes('node_modules/three/'))
      .reduce((sum,[,contribution])=>sum+contribution.bytesInOutput,0);
  }
  // Create a new leaf only. Never overwrite an existing player or the template.
  mkdirSync(dir);
  for(const file of ['index.html','THREE-LICENSE.txt'])
    copyFileSync(join(here,'../player',file),join(dir,file));
  if(engine) writeFileSync(join(dir,'engine.js'),engine);
  else copyFileSync(join(here,'../player/engine.js'),join(dir,'engine.js'));
  writeFileSync(join(dir,'scene.js'),combined,{flag:'wx'});
  return {ids:items.map(i=>i.id),assetBytes:Buffer.byteLength(header),sceneSHA256:sha256,entrySHA256,
    ...(world?{kit:read(join(here,'..','STUDIO_VERSION')).trim(),engineSHA256:createHash('sha256').update(engine).digest('hex')}:{}),
    ...(engine?{engineBytes:engine.byteLength,threeBytes}:{}),
    ...(warnings.length?{warnings}:{})};
}

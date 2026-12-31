import {projectSources} from './local-js.mjs';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {guide} from '../assets/context-guide.js';
import {sourceReport,summarize} from './source-report.mjs';
import {physics,combustion} from '../assets/physics.js';
import {getGame} from './edit.mjs';
import {version} from './config.mjs';

// Inspect the kit's public members, never import or evaluate the project's entry.
const sim=physics();
const methods=new Map([['physics',sim],['combustion',combustion(sim)]]);
export function methodHints(source){
  const code=source.replace(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\[\s\S]|[^\x60\\])*\x60/g,
    s=>s.replace(/[^\n]/g,' '));
  const bindings=new Map(),out=new Set();
  for(const [,name,api] of code.matchAll(/\bconst\s+(\w+)\s*=\s*Studio\.(physics|combustion)\s*\(/g))
    bindings.set(name,bindings.has(name)?null:api);
  for(const match of code.matchAll(/(?<![\w$.])(\w+)\s*\.\s*(\w+)\s*\(/g)){
    const [,name,key]=match,api=bindings.get(name),obj=methods.get(api);
    if(!obj||typeof obj[key]==='function')continue;
    const line=code.slice(0,match.index).split('\n').length;
    out.add('Line '+line+' check '+name+'.'+key+'() against Studio.'+api+' methods '+Object.keys(obj).filter(k=>typeof obj[k]==='function').join(', '));
    if(out.size===3)break;
  }
  return [...out];
}

const fields=['goal','part','contracts','verified','next'];
export function focus(folder,...args){
  if(!folder)throw Error('Expected focus DIR [topic] [--lines=N-M] [--seen=ids] [--limit=N]');
  const read=file=>readFileSync(join(folder,file),'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const config=JSON.parse(read('studio.json'));
  if(config.version!==version)throw Error('Use the pinned toolkit '+config.version);
  const files=config.modules===undefined?null:projectSources(folder,config);
  const selectedFile=args.find(a=>a.startsWith('--file='))?.slice(7);
  args=args.filter(a=>!a.startsWith('--file='));
  if(selectedFile&&(!files||!Object.hasOwn(files,selectedFile)))throw Error('Unknown project module');
  const source=selectedFile||(config.source==='game.json'?'game.json':'entry.js');
  const entry=files?files[source]:read(source),lines=entry.split('\n');
  const revision=source==='game.json'?getGame(folder).revision.slice(0,16):createHash('sha256').update(JSON.stringify(config)).update('\0').update(files?JSON.stringify(files):entry).digest('hex').slice(0,16);
  const parts=['Project '+version+' | '+lines.length+' lines | revision '+revision];
  if(files)parts.push('Modules: '+Object.keys(files).join(', ')+' | viewing '+source);
  if(existsSync(join(folder,'focus.json'))){
    const notes=JSON.parse(read('focus.json'));
    if(!notes||Array.isArray(notes)||typeof notes!=='object'||Object.keys(notes).some(k=>![...fields,'revision'].includes(k)||typeof notes[k]!=='string'))
      throw Error('Use strings for focus.json fields '+[...fields,'revision'].join(', '));
    const summary=fields.filter(k=>notes[k]).map(k=>k+': '+notes[k].trim()).join('\n');
    if(summary.length>1200)throw Error('Condense focus.json notes to 1200 characters');
    parts.push('Author notes'+(notes.revision===revision?'':' (unverified for this revision, recheck before relying on them)')+'\n'+summary);
  }
  const diagnostics=config.source==='game.json'?null:sourceReport(folder,config);
  if(diagnostics?.findings.length)parts.push('API digest '+diagnostics.revision);
  const hints=diagnostics?[...summarize(diagnostics.findings.filter(f=>f.file===source)),...methodHints(entry)]:[];
  if(hints.length)parts.push('Advisory checks\n'+hints.slice(0,4).map(h=>h.slice(0,250)).join('\n')+(hints.length>4?'\nMore warnings omitted.':''));
  const topics=[];
  let selected=false;
  for(const arg of args){
    if(!arg.startsWith('--lines=')){topics.push(arg);continue;}
    const m=/^--lines=(\d+)-(\d+)$/.exec(arg);
    const a=Number(m?.[1]),b=Number(m?.[2]);
    if(selected||!m||a<1||b<a||b>lines.length)throw Error('Select one valid '+source+' range with --lines=N-M');
    const excerpt=lines.slice(a-1,b).join('\n');
    if(excerpt.length>2400)throw Error('Select fewer lines (2400 character maximum)');
    parts.push(source+' '+a+'-'+b+'\n'+excerpt);
    selected=true;
  }
  if(topics.length)parts.push(guide(topics));
  return parts.join('\n\n');
}

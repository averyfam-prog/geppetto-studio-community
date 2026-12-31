// Source-only benchmark. Load trusted toolkit code, never import a response.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

const fence = '```';
const retry = 'Request one coherent JavaScript entry. Do not combine drafts.';
export function extract(text){
  const marks = [...text.matchAll(/^[ \t]*```([^\r\n]*)\r?$/gm)];
  if(!marks.length)return {code:text,offset:0};
  if(marks.length!==2 || !/^(?:js|javascript)?$/i.test(marks[0][1].trim()) ||
     marks[1][1].trim() || text.slice(0,marks[0].index).trim() ||
     text.slice(marks[1].index+marks[1][0].length).trim())return {reject:retry};
  const offset=marks[0].index+marks[0][0].length+1;
  return {code:text.slice(offset,marks[1].index),offset};
}

const bird="flock({kind:'bird'})";
const binding="input.define('jump',opts)";
const voyage="Studio.voyage({})";
const group="const {wildlife:flock,controls:input}=Studio;";
const ridge=[group,'  '+bird,'  '+binding,'  '+binding].join(';\r\n');
const targets=[[bird,'Unknown wildlife'],[binding,'ctx.actions.define'],[binding,'ctx.actions.define']];
const nested='Studio.start(ctx=>{\n  '+voyage+';\n  '+voyage+';\n})';
const double=fence+'js\n'+nested+'\n'+fence;
export const fixtures=[
  ['raw',ridge,targets],
  ['fenced',fence+'javascript\r\n'+ridge+'\r\n'+fence,targets],
  ['nested',nested,[[voyage,'owns its loop'],[voyage,'owns its loop']]],
  ['two drafts',double+'\n'+double,[],true],
  ['mixed drafts',nested+'\n'+fence+'\nRevised\n'+double,[],true],
  ['independent loops','if(mode) Studio.start(setup); else Studio.voyage(opts);'],
  ['local factory',"function wildlife(x){return x} wildlife({kind:'eagle'})"],
  ['imported',"import {controls} from './custom.js'; controls.define('fly',opts)"],
  ['shadowed',group+'\nfunction plugin(input){'+binding+'}'],
  ['dynamic',"const custom={}; custom[key]?.(opts)"],
  ['comments','// '+voyage+'\n/* '+group+binding+' */'],
  ['template','const example=`'+group+binding+'`'],
  ['supported',group+"\nflock({kind:'fish'}); Studio.start(ctx=>ctx.actions.define('jump',opts))"]
];

export function spans(text,expected=[]){
  let next=0;
  return expected.map(([token,kind])=>{
    const start=text.indexOf(token,next);
    if(start<0)throw Error('Missing expected expression '+token);
    next=start+token.length;
    return {kind,start,end:next,line:text.slice(0,start).split('\n').length,column:start-text.lastIndexOf('\n',start-1)};
  });
}

export function score(check,rows=fixtures){
  return rows.map(([id,text,expected,reject=false])=>{
    const wanted=spans(text,expected);
    const entry=extract(text);
    if(entry.reject)return {id,rejected:true,correct:reject,reason:entry.reject};
    const offset=text.slice(0,entry.offset).split('\n').length-1;
    function measure(code,shift){
      const warnings=check(code).map(message=>({message,line:Number(/^Line (\d+)/.exec(message)?.[1])+shift}));
      const unused=new Set(warnings);
      let hits=0,lines=0;
      for(const w of wanted){
        const matches=[...unused].filter(x=>x.message.includes(w.kind));
        const match=matches.find(x=>x.line===w.line)??matches[0];
        if(match){hits++;lines+=Number(match.line===w.line);unused.delete(match)}
      }
      return {hits,lines,extra:unused.size,warnings};
    }
    return {id,rejected:false,correct:!reject,wanted,raw:measure(text,0),extracted:measure(entry.code,offset)};
  });
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const kit=resolve(process.argv[2]??'.');
  const version=readFileSync(join(kit,'STUDIO_VERSION'),'utf8').trim();
  const start=performance.now();
  const {worldWarnings}=await import(pathToFileURL(join(kit,'assets/entry-check.js')));
  const results=score(worldWarnings);
  const coldMs=performance.now()-start;
  const warm=Array.from({length:30},()=>{
    const t=performance.now();score(worldWarnings);return performance.now()-t;
  }).sort((a,b)=>a-b);
  const totals={};
  for(const phase of ['raw','extracted']){
    const samples=results.filter(r=>!r.rejected);
    const sum=k=>samples.reduce((n,r)=>n+r[phase][k],0);
    totals[phase]={expected:samples.reduce((n,r)=>n+r.wanted.length,0),hits:sum('hits'),correctLines:sum('lines'),extra:sum('extra')};
  }
  console.log(JSON.stringify({version,node:process.version,coldMs,warmMedianMs:warm[14],warmP95Ms:warm[28],totals,results},null,2));
  if(results.some(r=>!r.correct))process.exitCode=1;
}

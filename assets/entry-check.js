import {wildlifeKinds} from './api-enums.js';
import {installAssets} from './runtime.js';

// Advisory only. Recognize direct calls with a literal ID and flat literal
// options, skipping expressions, comments and strings. Never execute an entry.
// The runtime remains the authority for conditionals, variables and computed keys.
export function checkEntry(items,source){
  const defs=Object.fromEntries(items.map(item=>[item.id,[item.params]]));
  const api=installAssets({THREE:{}},defs);
  const findings=[];
  const scan=/\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\bAssets\s*\.\s*(make|waterscape)\s*\(/g;
  const start=/^\s*['"]([a-z][a-z0-9-]+)['"]\s*,\s*([^,;{}\n]+)\s*,\s*\{([^{}]*)\}\s*[,)]/;
  const scalar=/^\s*['"]?([a-zA-Z][a-zA-Z0-9]*)['"]?\s*:\s*(?:["'](#[a-fA-F0-9]+)["']|([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?))\s*$/i;
  for(const match of source.matchAll(scan)){
    if(!match[1]) continue;
    const call=start.exec(source.slice(match.index+match[0].length,match.index+4096));
    if(!call) continue;
    const [,id,,body]=call;
    if(!Object.hasOwn(defs,id)) continue;
    const values=body.split(',').filter(x=>x.trim()).map(x=>scalar.exec(x));
    if(!values.length||values.some(x=>!x)) continue;
    const overrides=Object.fromEntries(values.map(([,k,color,num])=>[k,color??Number(num)]));
    const line=source.slice(0,match.index).split('\n').length;
    try{
      const snapped=api.snap(id,overrides);
      for(const [key,value] of Object.entries(snapped)){
        if(typeof value==='number' && Math.abs(overrides[key]-value)>1e-9)
          findings.push('Line '+line+' '+id+'.'+key+'='+overrides[key]+' is off step. Try '+value);
      }
    }catch(error){
      findings.push('Line '+line+' '+error.message);
    }
  }
  return findings;
}

import {publishedTypes} from './api-types.js';

// Advisory checks for common construction failures observed in game trials.
// Only recognize direct Studio calls and simple const aliases.
export function worldWarnings(source){
  const code=source.replace(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\[\s\S]|[^\x60\\])*\x60/g,
    s=>s.replace(/[^\n]/g,' '));
  const known=new Set([...publishedTypes(),'Raycaster','MeshBasicNodeMaterial']);
  const names=['Studio.THREE'];
  for(const alias of code.matchAll(/(?:\b(?:const|let|var)\s+|,\s*)(\w+)\s*=\s*Studio\.THREE\b(?!\s*\.)/g)) names.push(alias[1]);
  const imports=new Map();
  for(const match of code.matchAll(/\b(?:const|let|var)\s*\{([^{}]+)\}\s*=\s*Studio\b(?!\s*\.)/g)){
    for(const field of match[1].split(',')){
      const pair=/^\s*(\w+)(?:\s*:\s*(\w+))?\s*$/.exec(field);
      if(!pair)continue;
      imports.set(pair[2]??pair[1],pair[1]);
      if(pair[1]==='THREE')names.push(pair[2]??pair[1]);
    }
  }
  const hints=[];
  const line=m=>'Line '+code.slice(0,m.index).split('\n').length+' ';
  for(const m of code.matchAll(/\b(Studio\.\w+|\w+)\s*\.\s*define\s*\(/g)){
    if(m[1]==='Studio.controls'||imports.get(m[1])==='controls')
      hints.push(line(m)+'Use ctx.actions.define(id,{label,keyboard,execute}) inside Studio.start. Studio.controls creates an input preset.');
  }
  for(const m of code.matchAll(/\b(Studio\.\w+|\w+)\s*\(\s*\{\s*kind\s*:/g)){
    if(m[1]!=='Studio.wildlife'&&imports.get(m[1])!=='wildlife')continue;
    const value=/^\s*(['"])([\w-]+)\1/.exec(source.slice(m.index+m[0].length));
    if(value&&!wildlifeKinds.includes(value[2]))
      hints.push(line(m)+'Unknown wildlife '+value[2]+'. Choose '+wildlifeKinds.slice(0,-1).join(', ')+' or '+wildlifeKinds.at(-1)+'.');
  }
  const checks=[
    [/\bnew\s+Studio\.([A-Z]\w+)\s*\(/,'Three constructors live under Studio.THREE.'],
    [/\bMath\.random\s*\(/,'Use the seeded random function from Studio.start or api.random() inside a system.'],
    [/\b(?:setTimeout|setInterval)\s*\(/,'Use fixed ticks for gameplay timing. Reserve timers for presentation.']
  ];
  if(/\bStudio\.(?:voyage|mountVoyage)\s*\(/.test(code)){
    checks.push([/\bparts\.(?:add|get|actions|find)\b/,'Use parts.use(id,definition) and retain its return value. Get actions directly from setup.'],
      [/\bledger\.gold\s*[-+*/]?=(?!=)/,'ledger.gold is read-only. Use ledger.trade or keep rewards in system state.'],
      [/\bStudio\.start\s*\([^]*?\bStudio\.voyage\s*\(/,'Studio.voyage owns its loop. Use Studio.mountVoyage(ctx,options) inside Studio.start.']);
  }
  for(const [pattern,hint] of checks){
    const match=pattern.exec(code);
    if(match)hints.push(line(match)+hint);
  }
  const globalThree=/\bnew\s+THREE\.[A-Z]\w*\s*\(/.exec(code);
  if(globalThree&&!names.includes('THREE')&&!/\b(?:const|let|var)\s+THREE\b|[{(,]\s*THREE\s*[,})]/.test(code))
    hints.push(line(globalThree)+'THREE is not a global. Use const THREE=Studio.THREE before creating meshes.');
  for(const m of code.matchAll(/\bnew\s+((?:Studio\.)?\w+)\.([A-Z]\w*)\s*\(/g)){
    if(!names.includes(m[1])||known.has(m[2])) continue;
    known.add(m[2]);
    hints.push(line(m)+m[2]+' is missing from Studio.THREE. '+
      (/^(Dodecahedron|Tetrahedron)Geometry$/.test(m[2])?'Try SphereGeometry(radius,6,4).':m[2]==='BufferAttribute'?'Try Float32BufferAttribute.':
        ['Scene','PerspectiveCamera'].includes(m[2])?'Use the scene and camera supplied to Studio.start.':'Run node assets/cli.js api.'));
  }
  if(/\bStudio\.start\s*\(\s*\(\s*\{[^}]*\brandom\b/.test(code)){
    const misuse=/(?<![\w.])random\s*\(\s*seed\s*\)/.exec(code);
    if(misuse) hints.push(line(misuse)+'random is already seeded. Use random() for a value or Studio.random(seed) for a function.');
  }
  return hints;
}

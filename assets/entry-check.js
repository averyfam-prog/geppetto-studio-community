import {analyze} from './diagnostics.js';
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

export function worldWarnings(source){
  return analyze({'entry.js':source}).findings.map(f=>'Line '+f.line+' '+f.reason+' '+f.repair);
}

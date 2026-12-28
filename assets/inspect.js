import {isolateMirror} from './reflection.js';
import {publishedTypes} from './api-types.js';
import {search,coverage} from './library.js';

export {publishedTypes};

export function apiHelp(){
  return ['Studio.start(({scene,camera,seed,random,scatter}) => (dt,keys,tick) => {})',
    'random() returns a number. Studio.random(seed) returns a new generator.',
    'Pack with world for Assets.world and Assets.worldPlan. See assets/WORLDS.md.',
    '60 Hz. Camera at (0,0,8) looking -Z, FOV 55 degrees vertical, 16:9. At distance d visible width ~1.85d and height ~1.04d.',
    'Studio.THREE: '+publishedTypes().join(' '),
    'Pack a shader or water asset for MeshBasicNodeMaterial wgslFn uv uniform reflector. For a complete scenic basin use Assets.waterscape("alpine-lake",seed) and group.userData.update(tick). See assets/WATER.md.'].join('\n');
}

export async function sample(item,params,seed=42) {
  const {installAssets}=await import('./runtime.js');
  const {random}=await import('../simulation.js');
  const all=await import('three/webgpu');
  const T=Object.fromEntries(publishedTypes().map(key=>[key,all[key]]));
  if(['water','shader'].includes(item.category)){
    const {wgslFn,uv,uniform,viewportLinearDepth,reflector}=await import('three/tsl');
    Object.assign(T,{MeshBasicNodeMaterial:all.MeshBasicNodeMaterial,wgslFn,uv,uniform,viewportLinearDepth,reflector,isolateMirror});
  }
  if(item.category==='water') T.waterSurface=(await import('./water.js')).waterSurface;
  const create=(await import('./catalog/'+item.id+'.js')).default;
  const api=installAssets({THREE:T,random},{[item.id]:[item.params,create]});
  const group=api.make(item.id,seed,params);
  const bounds=new all.Box3().setFromObject(group);
  const round=vector=>vector.toArray().map(x=>Number(x.toFixed(2)));
  let objects=0,triangles=0,points=0;
  group.traverse(o=>{
    if(!o.geometry) return;
    objects++;
    const n=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1);
    if(o.isMesh) triangles+=n/3;
    if(o.isPoints) points+=n;
  });
  return {id:item.id,seed,min:round(bounds.min),max:round(bounds.max),size:round(bounds.getSize(new all.Vector3())),
    objects,triangles,points,animated:Boolean(group.userData.update)};
}

// Discovery doesn't need geometry, renderer imports or parameter tables.
export function pick(items,phrases) {
  if(!phrases.length || phrases.length>5 || phrases.some(p=>!p.trim() || p.length>160))
    throw Error('Supply 1 to 5 phrases of up to 160 characters');
  return phrases.map((phrase,i)=>{
    const [hit]=search(items,phrase,1);
    return (i+1)+'. '+(hit ? hit.id+' ['+hit.category+']'+coverage(hit,phrase) : 'No match');
  }).join('\n');
}

export async function brief(items,phrases,tune=false) {
  if(!phrases.length || phrases.length>5 || phrases.some(p=>!p.trim()))
    throw Error('Supply 1 to 5 quoted phrases, one object or effect per phrase');
  const lines=['Assets.make(id,seed,options) returns Group. Y up. Size XYZ at seed 42, tick 0. '+
    (tune?'Defaults[min..max/step] and hex colors.':'Defaults. Use card ID parameter for a range.')];
  const seen=new Set();
  for (const [index,phrase] of phrases.entries()){
    const [hit,alt]=search(items,phrase,2);
    const prefix=(index+1)+'. ';
    if(!hit) {
      lines.push(prefix+'No match. Try another noun.');
      continue;
    }
    const other=coverage(hit,phrase)+(alt && phrase!==hit.id?' | alt '+alt.id:'');
    if(seen.has(hit.id)){
      lines.push(prefix+hit.id+' (above)'+other);
      continue;
    }
    seen.add(hit.id);
    const {size}=await sample(hit,{});
    const controls=Object.entries(hit.params).map(([k,v])=>{
      if(!Array.isArray(v)) return k+'='+v;
      const [value,min,max,step]=v;
      return k+'='+value+(tune?'['+min+'..'+max+'/'+step+']':step>1?'(step '+step+')':'');
    });
    lines.push(prefix+hit.id+' | '+hit.description+' | '+size.join('×')+' | '+controls.join(' ')+other);
  }
  return lines.join('\n');
}

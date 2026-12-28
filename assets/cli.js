import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gameAudio} from './audio.js';
import {guide} from './context-guide.js';
import {join} from 'node:path';
import {apiHelp,sample,brief,pick} from './inspect.js';
import {installAssets} from './runtime.js';
import {catalog,select,search,summary,coverage,card,pack,source,here,gallerySearch,optionLine} from './library.js';
import {waterPrompt,readWaterPrompt} from './water-prompt.js';
import {worldPrompt,readWorldPrompt,worldEntry} from './world-prompt.js';

const help = [
  'node assets/cli.js context "task or method" [--seen=id,id] [--limit=1800]',
  'node assets/cli.js pick "object" ["effect" ...] (max 5)',
  'node assets/cli.js find <plain words> [--limit=1..5]',
  'node assets/cli.js brief [--tune] "object" ["effect" ...] (max 5)',
  'node assets/cli.js card <id> [parameter]',
  'node assets/cli.js snap <id> key=value [key=value...]',
  'node assets/cli.js api | size <id> [json] [seed]',
  'node assets/cli.js audio <new-dir>  (offline listening room)',
  'pack, world, drive accept --music=racing|arcade|adventure|strategy|ambient|action',
  'node assets/cli.js pack <entry.js> <new-dir> [id...]',
  'node assets/cli.js world <entry.js> <new-dir> [extra-id...] [--next]',
  'node assets/cli.js drive <entry.js> <new-dir> [extra-id...] [--next]',
  'node assets/cli.js atlas <new-dir>  (interactive worlds and route map)',
  'node assets/cli.js landscape "sentence from World Atlas"',
  'node assets/cli.js gallery <new-dir> [id...]',
  'node assets/cli.js water <new-dir>  (interactive water studies)',
  'node assets/cli.js look "water sentence from Copy prompt"',
  'node assets/cli.js check'
].join('\n');

async function main([cmd,...args]) {
  if(!cmd || cmd==='help' || cmd==='--help') return help;
  if(cmd==='api') return apiHelp();
  if(cmd==='context') return guide(args);
  let music=null;
  if(['drive','world','pack'].includes(cmd)){
    args=args.filter((arg,i)=>{
      if(i<2||!arg.startsWith('--music='))return true;
      if(music!==null)throw Error('Choose one music style');
      music=arg.slice(8);
      return false;
    });
  }
  const items=catalog();
  const ids=xs=>xs.map(id=>select(items,id));
  switch(cmd) {
    case 'audio': {
      if(args.length!==1)break;
      const html=readFileSync(join(here,'audio-room.html'),'utf8').replace('/* audio engine */',()=>gameAudio.toString());
      mkdirSync(args[0]);
      const file=join(args[0],'index.html');
      writeFileSync(file,html,{flag:'wx'});
      return file;
    }
    case 'landscape': return worldEntry(args.join(' '));
    case 'atlas': {
      if(args.length!==1) break;
      const chosen=ids(['alpine-lake','forest-pond','mountain-stream']);
      const entry=[readWorldPrompt.toString(),worldPrompt.toString(),
        'const atlasCSS='+JSON.stringify(readFileSync(join(here,'atlas.css'),'utf8'))+';',
        readFileSync(join(here,'atlas.js'),'utf8')].join('\n');
      return JSON.stringify(pack(chosen,entry,args[0],{world:true}));
    }
    case 'look': {
      const defs=Object.fromEntries(items.map(item=>[item.id,[item.params]]));
      const {id,seed,mood,params}=readWaterPrompt(args.join(' '),items,installAssets({THREE:{}},defs));
      return [
        '// Pack with '+id,
        'Studio.start(({scene,camera})=>{',
        '  const setting=Assets.waterscape("'+id+'",'+seed+','+JSON.stringify(params)+',{mood:"'+mood+'"});',
        '  scene.add(setting);',
        '  setting.userData.frame(camera);',
        '  return (dt,keys,tick)=>setting.userData.update(tick);',
        '});'
      ].join('\n');
    }
    case 'snap': {
      if(args.length<2) break;
      const {id,params}=select(items,args.shift());
      const entries=args.map(arg=>{
        const parts=arg.split('=');
        if(parts.length!==2 || !parts[1].trim()) throw Error('Use key=value');
        const [k,v]=parts;
        return [k,v.startsWith('#')?v:Number(v)];
      });
      const api=installAssets({THREE:{}},{[id]:[params]});
      return JSON.stringify(api.snap(id,Object.fromEntries(entries)));
    }
    case 'pick': return pick(items,args);
    case 'brief': {
      const tune=args[0]==='--tune';
      return brief(items,tune?args.slice(1):args,tune);
    }
    case 'size':
      if(args.length>0 && args.length<=3)
        return JSON.stringify(await sample(select(items,args[0]),JSON.parse(args[1]??'{}'),Number(args[2]??42)));
      break;
    case 'find': {
      const flag=args.find(a=>a.startsWith('--limit='));
      const phrase=args.filter(a=>a!==flag).join(' ');
      if (!phrase.trim()) throw Error('Supply search terms');
      return search(items,phrase,flag?Number(flag.slice(8)):3).map(item=>summary(item)+coverage(item,phrase)).join('\n') ||
        'No match. Try one object, material, motion or setting.';
    }
    case 'card':
      if(args.length===1) return card(select(items,args[0]));
      if(args.length===2){
        const {params}=select(items,args[0]);
        if(!Object.hasOwn(params,args[1])) throw Error('Choose '+Object.keys(params).join(', '));
        return optionLine(args[1],params[args[1]]);
      }
      break;
    case 'drive':
    case 'world': {
      if(args.length<2) break;
      const extras=args.slice(2);
      const chosen=ids([...new Set(['alpine-lake','forest-pond','mountain-stream',...extras.filter(x=>x!=='--next')])]);
      let directory=args[1];
      if(extras.includes('--next')){
        const base=directory.replace(/[\\/]+$/,'');
        if(!base) throw Error('Expected a folder name');
        for(let i=2;existsSync(directory);i++) directory=base+'-'+i;
      }
      return JSON.stringify({...pack(chosen,readFileSync(args[0],'utf8'),directory,{world:true,drive:cmd==='drive',music}),directory});
    }
    case 'pack':
      if(args.length>=2) return JSON.stringify(pack(ids(args.slice(2)),readFileSync(args[0],'utf8'),args[1],{music}));
      break;
    case 'water':
    case 'gallery': {
      if(!args.length) break;
      const chosen=cmd==='water'?items.filter(item=>item.category==='water'||
        ['waterfall','boat-wake','sun-pool','underwater-haze','water-splash','coral-garden'].includes(item.id)):
        args.length>1?ids(args.slice(1)):items;
      const records=chosen.map(item=>({...item,source:source(item)}));
      const theme=cmd==='water'?readFileSync(join(here,'water-guide.css'),'utf8'):'';
      const entry=[gallerySearch(),waterPrompt.toString(),readWaterPrompt.toString(),
        'const waterTheme = '+JSON.stringify(theme)+';', 'const records = '+JSON.stringify(records)+';',
        readFileSync(join(here,'gallery.js'),'utf8')].join('\n');
      return JSON.stringify(pack(chosen,entry,args[0]));
    }
    case 'check':
      for (const item of items) source(item);
      return items.length+' asset definitions present. Run node --test assets/library.test.js for geometry checks.';
  }
  throw Error(help);
}
try { console.log(await main(process.argv.slice(2))); }
catch(err) { console.error(String(err.message).slice(0,520)); process.exitCode=1; }

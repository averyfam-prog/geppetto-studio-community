// Source-only generator. Import only this checkout's engines, never a project.
// Each entry imports the preceding layer. Record where a member first appears.
import {readFileSync,writeFileSync} from 'node:fs';
import {actionSet} from '../assets/actions.js';
import {animals} from '../assets/quadruped.js';
import {wildlifeKinds,controlPresets} from '../assets/api-enums.js';

globalThis.window={};
globalThis.location={search:''};
globalThis.addEventListener=()=>{};
const original=console.error;
const surface={};
for(const [layer,path] of Object.entries({base:'../engine.js',shader:'../assets/shader-engine.js',
    water:'../assets/water-engine.js',world:'../assets/world-engine.js',drive:'../assets/drive-engine.js'})){
  await import(path);
  console.error=original;
  const {Studio}=window;
  for(const [prefix,obj] of [['Studio',Studio],['Studio.THREE',Studio.THREE],['Studio.THREE.drive',Studio.THREE.drive??{}]]){
    for(const key of Object.keys(obj).sort()){
      const member=prefix+'.'+key;
      if(!Object.hasOwn(surface,member))surface[member]={layer,type:typeof obj[key]};
    }
  }
}

const {Studio}=window;
const parts=Studio.systems(42);
const keys=o=>Object.keys(o).sort();
const data={
  schema:1,surface,
  members:{
    'ctx.actions':keys(actionSet()),parts:keys(parts),
    system:keys(parts.use('beacon',{})),
    'Studio.controls()':keys(Studio.controls()),
    'Studio.wildlife()':keys(Studio.wildlife()),
    'Studio.character()':keys(Studio.character()),
    'Studio.creature()':keys(Studio.creature()),
    'Studio.creatureSpec()':keys(Studio.creatureSpec()),
    'Studio.characterFile()':keys(Studio.characterFile({format:'studio-character',version:1,kind:'creature',definition:{}})),
    'Studio.behaviorAt()':keys(Studio.behaviorAt(0)),
  },
  contracts:{
    'Studio.wildlife':{
      signature:'(options?)',call:"Studio.wildlife({kind:'seabirds',count:3})",
      options:{kind:{enum:wildlifeKinds,default:'seabirds'},count:{integer:true,min:1,max:1024,default:12},
        seed:{default:42},height:{default:9},radius:{default:18}},
      returns:'Studio.wildlife()',use:'Decorative group. Add group to the scene, call update(tick), then dispose on removal.',
      alternatives:{substitute:'Use seabirds only when generic birds meet the brief.',
        extend:'Compose a project module around the group and its update function.',
        custom:'Build a distinct mesh and motion in a project module. Preserve the requested species.'}
    },
    'Studio.creature':{
      signature:'(definition?)',call:"Studio.creature({body:'bird',species:'penguin',moves:['walk','swim']})",
      options:{body:{presets:keys(Studio.creaturePlans)},legs:{integer:true,min:0,max:16},wings:{integer:true,min:0,max:16},
        accessory:{enum:['none','crest','horns','collar']}},
      returns:'Studio.creature()',use:'Attach group to scene. Call update(tick,move), then dispose on removal. Species and movement labels are open.',
      alternatives:{extend:'For a custom body define moves, legs and wings. Supply project geometry and behavior for distinctive features.'}
    },
    'Studio.creature().update':{signature:'(tick, move?)',call:"rig.update(12,'swim')",context:'Use the returned creature rig. This updates its pose only.'},
    'Studio.creatureSpec':{signature:'(definition?)',call:"Studio.creatureSpec({body:'quadruped',species:'cow',roles:['livestock']})",
      returns:'Studio.creatureSpec()',use:'Normalize the anatomy and movement defaults.'},
    'Studio.characterFile':{signature:'(data)',call:"Studio.characterFile({format:'studio-character',version:1,kind:'creature',definition:{body:'fish'}})",
      returns:'Studio.characterFile()',use:'Normalize a data package or legacy skeleton. Optional extension pins require their project.'},
    'Studio.behaviorAt':{signature:'(tick, settings?, distance?)',call:"Studio.behaviorAt(20,{mode:'guard'},1)",
      returns:'Studio.behaviorAt()',use:'Preview a reaction at a distance. Supply game navigation separately.'},
    'Studio.character':{
      signature:'(options?)',call:"Studio.character({skeleton:'quadruped',style:'fox'})",
      options:{skeleton:{enum:['biped','quadruped'],default:'biped'},
        style:{bySkeleton:{biped:['explorer','robot'],quadruped:keys(animals)}},
        meshMode:{enum:['classic','sculpted','adventure']}},
      returns:'Studio.character()',use:'Articulated rig. A skeleton does not imply speech, AI or movement abilities.'
    },
    'Studio.wildlife().update':{signature:'(tick)',call:'flock.update(0)',
      context:'Use the object returned by Studio.wildlife. Supply simulation ticks.'},
    'Studio.controls':{
      signature:'(options? | false)',call:"Studio.controls({preset:'flight'})",
      options:{preset:{enum:controlPresets,default:'standard'}},
      returns:'Studio.controls()',use:'Input preset. Use ctx.actions.define for gameplay actions. Player controls also expose consume.'
    },
    'Studio.start':{
      signature:'(build, options?)',call:'Studio.start(ctx => (dt,keys,tick) => {})',
      required:['build'],provides:['scene','camera','seed','actions','keyHint','random','scatter'],
      returns:'Promise',use:'Owns the loop. Return a fixed-step function from build.'
    },
    'ctx.actions.define':{
      signature:'(id, binding)',call:"ctx.actions.define('jump',{label:'Jump',keyboard:'Space',execute(tick){}})",
      context:'Inside Studio.start build or Voyage setup. Use the supplied actions object.',
      required:['id','binding.label','binding.execute'],options:{controller:{integer:true,min:0,max:63},keyboard:{type:'KeyboardEvent.code'},touch:{type:'boolean'},available:{type:'function'}},
      returns:'unsubscribe function',use:'Choose a unique action ID.'
    },
    'Studio.systems':{signature:'(seed, context?)',call:'Studio.systems(42)',returns:'parts'},
    'parts.use':{signature:'(id, definition)',call:"parts.use('lamp',{initial:{lit:false}})",
      required:['id','definition'],context:'Use parts supplied by Voyage setup or Studio.systems.',returns:'system'},
    'parts.entity':{signature:'(id, initial, options?)',call:"parts.entity('lamp',{lit:false})",
      context:'Use parts supplied by Voyage setup or Studio.systems.',returns:'system'},
    'Studio.voyage':{signature:'(options?)',call:'Studio.voyage({layout:true})',
      returns:'Promise',use:'Starts its own loop. Never call inside Studio.start. setup receives parts, actions and ledger.'},
    'Studio.mountVoyage':{signature:'(ctx, options?)',call:'Studio.mountVoyage(ctx,{layout:true})',
      context:'Return from the Studio.start build callback.',returns:'update(dt,keys,tick) with parts and dispose'},
    'Assets.make':{signature:'(id, seed, overrides?)',call:"Assets.make('open-ocean',42,{})",
      context:'Include the asset in the project first. Look up Assets.make/open-ocean for its parameters.',
      required:['id','seed'],returns:'THREE.Group'}
  },
  unsupported:{
    'Studio.controls.define':'ctx.actions.define',
    'Studio.controls().define':'ctx.actions.define',
    'parts.add':'parts.use'
  }
};
const dest=new URL('../assets/contracts.json',import.meta.url);
const json=JSON.stringify(data,null,2)+'\n';
if(process.argv.includes('--write'))writeFileSync(dest,json);
else if(readFileSync(dest,'utf8').replaceAll('\r\n','\n')!==json)throw Error('Contract drift. Inspect engine changes before regenerating.');
console.log(keys(surface).length,'exports,',keys(data.contracts).length,'detailed contracts');

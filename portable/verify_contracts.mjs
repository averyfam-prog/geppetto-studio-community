// Source-only generator. Import only this checkout's engines, never a project.
// Each entry imports the preceding layer. Record where a member first appears.
import {readFileSync,writeFileSync} from 'node:fs';
import {particleLimits,particleSizes,burstLimits,climateLimits,fogDistance,sizeHint} from '../assets/effect-limits.js';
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
const vertex=new Studio.THREE.BufferAttribute(new Float32Array([1,2,3]),3);
if(vertex.getZ(0)!==3)throw Error('Expected typed geometry attributes');
const fog=Studio.fog(0xffffff,400);
if(!fog.isFogExp2||Math.abs(Math.exp(-((fog.density*400)**2))-.5)>1e-10)throw Error('Incorrect fog distance');
const parts=Studio.systems(42);
const keys=o=>Object.keys(o).sort();
const data={
  schema:1,surface,
  members:{
    'ctx.actions':keys(actionSet()),parts:keys(parts),
    system:keys(parts.use('beacon',{})),
    'Studio.particles()':keys(Studio.particles('rain',{count:1})),
    'Studio.bursts()':keys(Studio.bursts({capacity:1})),
    'Studio.controls()':keys(Studio.controls()),
    'Studio.wildlife()':keys(Studio.wildlife()),
    'Studio.character()':keys(Studio.character()),
    'Studio.creature()':keys(Studio.creature()),
    'Studio.creatureSpec()':keys(Studio.creatureSpec()),
    'Studio.characterFile()':keys(Studio.characterFile({format:'studio-character',version:1,kind:'creature',definition:{}})),
    'Studio.behaviorAt()':keys(Studio.behaviorAt(0)),
  },
  contracts:{
    'Studio.particles':{signature:'(kind?, options?)',call:"Studio.particles('rain',{width:88,height:40,count:900})",
      returns:'Studio.particles()',options:particleLimits,presets:particleSizes,
      use:sizeHint+' Preset max is the radius limit. Keep radius x stretch at most 2 m. Add mesh and call step(dt,camera.position) each tick.'},
    'Studio.bursts':{signature:'(options?)',call:'Studio.bursts({capacity:128})',returns:'Studio.bursts()',options:burstLimits},
    'Studio.distanceXZ':{signature:'(a,b)',call:'Studio.distanceXZ({x:0,z:0},{x:3,z:4})',returns:'number',use:'Finite ground positions in metres.'},
    'Studio.distanceXYZ':{signature:'(a,b)',call:'Studio.distanceXYZ({x:0,y:0,z:0},{x:1,y:2,z:2})',returns:'number',use:'Finite space positions in metres.'},
    'Studio.fog':{signature:'(color, distance=400)',call:'scene.fog=Studio.fog(0xaaccee,400)',returns:'THREE.FogExp2',
      distance:fogDistance,use:'Distance in metres at 50% fog. Increase for clearer views. Set scene.fog=null to disable.'},
    'Studio.climate':{signature:'(options?)',call:"Studio.climate({preset:'rainy-city',fogDistance:400})",
      options:climateLimits,use:'Use fogDistance in metres at 50% fog or legacy fog density. Zero density disables haze.'},
    'Studio.environment':{signature:'(ctx, options?)',call:'Studio.environment(ctx,{fogDistance:400})',
      options:climateLimits,use:'Climate options. Choose either fogDistance in metres at 50% fog or fog density.'},
    'Studio.wildlife':{
      signature:'(options?)',call:"Studio.wildlife({kind:'seabirds',count:3})",
      options:{kind:{enum:wildlifeKinds,default:'seabirds'},count:{integer:true,min:1,max:1024,default:12},
        seed:{default:42},height:{default:9},radius:{default:18}},
      returns:'Studio.wildlife()',use:'Decorative group. Add group to the scene, call update(tick), then dispose on removal.',
      alternatives:{substitute:'Use seabirds only when generic birds meet the brief.',
        extend:'Compose a project module around the group and its update function.',
        custom:'Build a distinct mesh and motion in a project module. Preserve the requested species.'}
    },
    'Studio.sockets':{signature:'(options?)',call:"Studio.sockets({rig:Studio.character()})",use:"Use named sockets to follow animated joints and change mounts without editing the skeleton."},
    'Studio.transitions':{signature:'(options?)',call:"Studio.transitions({actor:rig})",use:"Play timed approach, reach, grasp, carry, mount, dismount, walk, run, bank, turn, crouch, jump, react and release with one active transition per rig."},
    'Studio.company':{signature:'(options?)',call:"Studio.company({members:[{id:'cart',x:0,z:1}]})",use:"Command escort, recall, regroup, flank, follow, hold or patrol groups with stable IDs."},
    'Studio.assembly':{signature:'(options?)',call:"Studio.assembly({design:{bodies:[],links:[]}})",use:"Use assembly for a tow, joint, counterweight pulley or rotating winch on the 60 Hz physics solver."},
    'Studio.session':{signature:'(options?)',call:"Studio.session({gameId:'investigation',record:120})",use:"Coordinate player saves, dialogue, objectives and input through session, separate from author roadmaps."},
    'Studio.setting':{signature:'(options?)',call:"Studio.setting({scene,camera,id:'alpine-pass'})",use:"Choose a seeded setting with a safe central walk, pose, climate, prop family and landmark."},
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

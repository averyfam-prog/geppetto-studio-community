import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// Keep the guide as the single source of signatures, examples and limitations.
// A fenced example is indivisible, even if it contains blank lines.
export function passages(file,text){
  const lines=text.replace(/\r\n?/g,'\n').split('\n');
  const out=[];
  let heading='';
  for(let i=0;i<lines.length;){
    const start=i, line=lines[i++];
    if(!line.trim())continue;
    if(/^#/.test(line)){heading=line.replace(/^#+ /,'');continue;}
    if(line.startsWith('~~~')||line.startsWith('\x60\x60\x60')){
      while(i<lines.length&&lines[i++].trim()!==line.slice(0,3)){}
      if(lines[i-1].trim()!==line.slice(0,3))throw Error('Unclosed example in '+file);
    }else if(/^[-*] /.test(line)){
      // Keep indented instructions with their list item.
      while(i<lines.length&&/^\s+\S/.test(lines[i]))i++;
    }else{
      while(i<lines.length&&lines[i].trim()&&!/^(?:#|[-*] |\x60\x60\x60|~~~)/.test(lines[i]))i++;
    }
    const body=lines.slice(start,i).join('\n');
    const id=createHash('sha256').update([file,heading,body].join('\n')).digest('hex').slice(0,10);
    out.push({file,heading,body,id,line:start+1});
  }
  return out;
}

const topics=[
  ['salvo wreck wrecks','Use battle.salvo'],
  ['swordtrail ribbon','Studio.swordTrail('],
  ['harborcrew fisher','Studio.harborCrew('],
  ['landmarks nautical','Chart landmarks and routes'],
  ['persistence hydrate','Use parts.entity('],
  ['overrides','Project action overrides'],
  ['soundscape ducking','Call Assets.sound.mood('],
  ['remap shortcut aliases keyhint','The left side is the existing code'],
  ['feedback cues shotview','Studio.feedback({','Studio.shotView('],
  ['climate scattering twilight alpine-dawn','Inland presets include'],
  ['duelist parry','Studio.duelist({'],
  ['broadside naval navalcombat','Studio.navalCombat({'],
  ['scenery props palm','Run init DIR props'],
  ['journal dialogue inventory','Studio.journal(parts','Select the first matching line'],
  ['resident wildlife flock','Studio.resident(parts'],
    ['scenario harness assertions assert replayable','Use studio_scenario','A step can'],
    ['journey lanterns duel blossom cavern','Journey supports','Each switch','Choose a hero'],
  ['puzzle puzzles quest adventure checkpoint checkpoints retry','The Bridge Keeper','const onPlate =','For a pressure plate','For a fire rescue','For ordered seals'],
  ['seals questimpact','For ordered seals','Test the entire quest'],
  ['rescue','For a fire rescue','Test the entire quest'],
  ['salvage timber','Trial 3 starts separately','Test the entire quest'],
  ['pressure plate onplate','const onPlate =','For a pressure plate'],
  ['combustion flame burning fire extinguish radius','Flame (6)','const fire=Studio.combustion','Create one fire simulation'],
  ['equipment demolition gravity washing hammer melee','Select a tool in Player mode','Studio.equipment({player','Hammer uses presets.hammer','Ranged equipment presets override','The rig handles firing'],
  ['paintball marker splat splats','Select Paintball','Studio.paintball({player','Use a biped with a world-space'],
  ['pickup carry carrying throw throwing playground','Use the playground template to see',"action:{name:'pickup'",'Read leftHand','player.setSolids(boxes)'],
  ['story compact compose rpg','Use compose NEW_DIR FILE.json','Studio.story({title'],
  ['skirmish tank boss vehiclecombat','Use init DIR skirmish','Use balance DIR'],
  ['racing laps','Use init DIR race'],
  ['quest starter small incremental','Start with `init DIR quest','Studio.quest(setup','The setup callback receives town'],
  ['styles cinematic realism cel ink sci fiction retro arcade fantasy','Choose one optional look'],
  ['storybook cinematic graphics quality','A landscaped village now','Studio.start defaults to automatic resolution','player.follow(camera,dt) eases'],
  ['sword blade slash grip','For a biped supply',"action:{name:'sword'",'bladeTip is a Three'],
  ['doorway doorways doors','For third-person village exploration','playerOptions(),character','v.move(p,dx,dz'],
  ['joystick steering arrows', "stick:'strafe'", 'const player = Studio.player('],
  ['first mouse bindings','Use the player preset for first-person','Pass onActivate','const options = {controls:{preset:\'player\',pointerLock:true'],
  ['player third','const player = Studio.player(', 'Player axes range', "preset:'player'"],
  ['mount dismount grasp sockets reach carry','Play timed approach'],
  ['formation escort patrol recall flank herd','Command escort'],
  ['lever winch pulley tow crane rope','Use assembly for a tow'],
  ['ghost rewind objective epilogue verdict','Coordinate player saves'],
  ['creature creatures species penguin anatomy characterfile','const rig=Studio.creature(','Creature packages store','Use the Creatures tab'],
  ['character characters rig rigs animation biped bipeds','Studio.character({skeleton','local velocities in metres',"skeleton:'biped'"],
  ['quadruped quadrupeds animal animals gallop trot fox wolf dog cat horse',"skeleton:'quadruped', style:",'Pick Body','local velocities in metres'],
  ['workshop sketch sketches drawing drawings literal','Create a fresh workshop','**Concept ↔ Literal**','**Ask Geppetto**','**Save** opens Library'],
  ['village settlement explorer villages','Studio.village(', 'v.move(p,','v.step(dt,p)'],
  ['cottage buildings building house doorway','Studio.building(','v.move(p,'],
  ['villager villagers townsfolk','Studio.villager(','v.step(dt,p)'],
  ['countryside valley meadow','Studio.countryside('],
  ['npc npcs agents follow patrol flee perception avoidance','Studio.npc('],
  ['room rooms shadows roof lighting interior cutaway','Studio.room('],
  ['spatial occlusion distance footsteps positional','audio.spatial('],
  ['fog haze visibility fogdistance climate atmosphere','Studio.fog('],
  ['weather particles rain dust spray snowfall wind','Studio.particles('],
  ['durability lifetime loosehits strike debris','Loose objects can opt','Add fixed supports'],
  ['destructible buildings roof tilt debris','The playground opens in Village','For a pitched roof',"sim.add({id:'wall'",'Add fixed supports'],
  ['physics playground collapse destruction craters bounce','Studio.physics({gravity','Physics bodies use','Add fixed supports'],
  ['surface surfaces snow tracks grip relief terrain','Studio.surfaces(', 'Studio.relief('],
  ['controls bindings touch keyboard', 'Studio.start options', 'Flight preset', 'Boat preset'],
  ['audio music soundtrack score', 'Add --music=racing', 'Assets.sound.intensity(', 'Assets.sound.mix('],
  ['sfx sound effects sounds', 'Call Assets.sound.fx(', 'Effect IDs are', "Use Assets.sound.loop(", "Use `Assets.sound?.fx("],
  ['mixer volume mute unlock', 'Assets.sound.mix(', 'const audio=Assets.audio(', 'For effects only'],
  ['drive driving car vehicle vehicles', 'const D=Assets.drive', 'D.vehicle(kind', 'D.controls(keys) returns'],
  ['race racing circuit lap checkpoints', 'road.track.at(', 'track.progress(', 'Pick a layout'],
  ['turret weapon shoot shooting pulse projectile', 'car.aim(target)', 'D.pulses(', 'shots.step(targets'],
  ['aim lock acquire targeting', 'D.acquire(v,targets', 'car.aim(target)', 'shots.step(targets'],
  ['playtest play.py', 'from play import run', 'Provide your own gameState', 'The test helper opens'],
  ['opponent pace rival', 'track.pace(v', 'road.track.at(', 'D.controls(keys) returns'],
  ['start setup bootstrap mount', 'const world=Assets.world(', 'Y up.', 'In Studio.start'],
  ['update streaming focus mapview', 'orthographic:true', 'Y up.'],
  ['water waterscape lake', 'const setting=Assets.waterscape', 'For a ready-made environment'],
  ['splash splashes impacts', '**Interaction.**', 'Ripples affect'],
  ['flight flying plane clearance mountains alps', 'Flight preset', 'w.profile(', 'swiss-alps has', 'w.routeAt(s,offset'],
  ['walk walking forest trunks collision trees', 'w.sweepTrees(', 'w.treesNear(', 'old-forest has'],
  ['dock docks docking pier piers landing', 'w.landing(', 'w.structures(', 'w.riverAt(s,offset'],
  ['isometric rts strategy mouse picking click pointer', 'w.pick(', 'orthographic:true', 'For a dry playable'],
  ['scatter placement procedural collectibles resources', 'Use \x60plan.scatterTile', 'salt (integer', 'attempts (1..', 'biomes is'],
  ['stream streaming retire disposal tiles', 'const stop=w.onTiles', 'Register a tile', 'For long-run memory'],
  ['route path trail navigation bends', 'w.nearestRoute(', 'w.riverAt(s,offset', 'w.profile('],
  ['boat boating wake buoyancy float', 'Boat preset', 'Moving craft', 'Pack boat-wake', 'river-country has'],
  ['reflect reflections mirror reflection', 'refreshReflection', 'skipReflection', 'Full motion is'],
  ['seed random rng', 'In Studio.start the destructured'],
  ['test inputs keys inspect', 'For interaction tests','For playthrough evidence'],
  ['pack build output warnings', 'node assets/cli.js world evidence/', 'The optional last argument'],
  ['atlas prompt view', 'Run \x60node assets/cli.js atlas', 'Run \x60node assets/cli.js landscape']
];
const terms=s=>new Set(s.toLowerCase().match(/[a-z0-9]+/g)??[]);
const ignores=new Set('the a an of i on to from and or in is for do how what with use w at it my can make game world assets studio'.split(' '));
export function guide(args){
  const seen=new Set(),question=[];
  let limit=1800;
  for(const arg of args){
    if(/^--seen=[a-f0-9]{10}(,[a-f0-9]{10})*$/.test(arg)){
      for(const id of arg.slice(7).split(','))seen.add(id);
    }else if(/^--limit=\d+$/.test(arg)){
      limit=Number(arg.slice(8));
      if(limit<800||limit>4000)throw Error('Use --limit=800..4000 characters');
    }else if(arg.startsWith('--'))throw Error('Use --seen=id,id or --limit=800..4000');
    else question.push(arg);
  }
  const words=[...terms(question.join(' '))].filter(x=>!ignores.has(x));
  const help='context "topic or method" [--seen=id,id] [--limit=1800]\n'+topics.map(([s])=>s.split(' ')[0]).join(' | ')+'\nAlso try a method name, e.g. tributaryAt. For individual assets use pick or card.';
  if(!words.length)return help;
  // In a rescue question "fire" is a hazard. Keep the method bonus for shots.fire.
  const hazard=words.includes('fire')&&words.some(w=>['rescue','water','extinguish','burning','flame','combustion'].includes(w));
  const anchors=new Map();
  for(const [aliases,...refs] of topics){
    if(aliases.split(' ').some(a=>words.includes(a)))
      refs.forEach((ref,i)=>anchors.set(ref,30-i*6));
  }
  const all=['VILLAGE.md','ENVIRONMENT.md','WORLDS.md','WATER.md','DRIVE.md','AUDIO.md','CHARACTERS.md','JOURNEY.md','TESTING.md',...(words.some(w=>['remap','aliases','keyhint','shortcut','action','actions','meter','tutorial','bindings','controls','ui'].includes(w))?['CONTROLS.md']:[])].flatMap(file=>
    passages(file,readFileSync(new URL(file,import.meta.url),'utf8')));
  for(const p of all){
    const body=terms(p.body), heading=terms(p.heading);
    const methods=new Set(Array.from(p.body.matchAll(/\.(\w+)\(/g),m=>m[1].toLowerCase()));
    p.score=words.reduce((n,w)=>n+(methods.has(w)&&!(hazard&&w==='fire')&&!['start','update','make','remap'].includes(w)?60:body.has(w)?4:heading.has(w)?1:0),0);
    for(const [fragment,weight] of anchors)if(p.body.includes(fragment))p.score+=weight;
  }
  const threshold=Math.max(1,Math.max(...all.map(p=>p.score))*0.2);
  const ranked=all.filter(p=>p.score>=threshold).sort((a,b)=>b.score-a.score);
  if(!ranked.length)return 'No matching passage. '+help;
  const selected=[],ids=[];
  for(const p of ranked){
    if(seen.has(p.id)||ids.includes(p.id))continue;
    const item=p.file+':'+p.line+' ['+p.id+']\n'+p.body;
    if([...selected,item].join('\n\n').length>limit-70){
      if(!selected.length)return 'Best match '+p.file+':'+p.line+' needs --limit='+Math.min(item.length+70,4000)+'. Read the section if longer.';
      continue;
    }
    selected.push(item);
    ids.push(p.id);
    if(ids.length===5)break;
  }
  if(!ids.length)return 'Already supplied. Omit --seen to recall.';
  return selected.join('\n\n')+'\n--seen='+ids.join(',');
}

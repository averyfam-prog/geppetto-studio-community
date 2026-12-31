// Every row points to an exported world API or an explicit gap.
const rows=[
 ['driving racing race car circuit','available','mountRace','Studio.mountRace(ctx,{laps:1})','Requires drive mode. Return this from Studio.start with the drive preset, or use Studio.race with setup.'],
 ['voyage boarding docking pirate extend','available','mountVoyage','Studio.mountVoyage(ctx,{layout:true})','Return this from Studio.start with player controls. Select open-ocean and boat-wake. Standalone Studio.voyage owns its loop.'],
 ['keyboard remap controller touch hud ui controls','available','ui','Studio.ui(actions)','Define actions first. Set defaults.keys in studio.json. Use refresh, meter, card, help, tutorial, result and dispose.'],
 ['weather rain climate atmosphere twilight mountain forest','available','environment',"Studio.environment(ctx,{preset:'alpine-dawn'})",'Use cinematic and a sky dome. Call step(tick,Assets.sound). Enable coastal:true for surf.'],
 ['texture material surfaces procedural pbr','available','materialLibrary',"Studio.materialLibrary({seed:42}).get('oak')",'For UV geometry. Share a library and dispose after use. Run init DIR harborlab.'],
 ['trees flowers scenery props terrain palms buildings','available','scenery',"Studio.scenery([{kind:'conifer'}],{seed:42})",'Add group to scene. Call update(tick). Coarse collision bounds are optional. Run init DIR props.'],
 ['animals birds wildlife flock','available','wildlife',"Studio.wildlife({kind:'seabirds'})",'Add group to scene and call update(tick). Ambient animation only.'],
 ['duel swords combat duelist','available','duelist','Studio.duelist({hits:3})','Call step(dt,{player,guard,facing,contact}). Supply player position and rig.melee.contact. Add your own character.'],
 ['particle vfx impact sound effects splash','available','feedback','Studio.feedback({particles:Studio.bursts(),sound:Assets.sound})','Add the particle group to the scene and step it. Pass events to emit(event,tick).'],
 ['projectile ballistic cannon','available','shotView','Studio.shotView()','Add group to scene and call update(pool.shots). Rendering only.'],
 ['systems components composition','available','systems','Studio.systems(seed)','Register with parts.use. Supply step(api,dt,input,tick) and plain initial data.'],
 ['flight glide plane','available','flight','Studio.flight()','Use the flight control preset and terrain clearance. See assets/CONTROLS.md.'],
 ['trading market cargo merchant economy','available','exchange',"Studio.exchange(['Bay','Cape'],['Tea','Silk'])",'trade(portIndex, goodIndex, signedCount), cargo, gold. Supply the market UI.'],
 ['pirate sailing ship boat','available','sailingShip','scene.add(Studio.sailingShip())','Geometry with userData.sails(boolean). Supply motion and combat.'],
 ['pirate port dock harbor','available','harbor','scene.add(Studio.harbor({seed}))','Geometry only. Supply docking and collision.'],
 ['duel sword melee block guard combat','partial','encounter','Studio.encounter({hits:3})','Step per tick with near, facing, guard and player.melee.contact as contact. Read state.phase and state.event. Supply movement and effects.'],
 ['hud status bars health','available','hud',"Studio.hud({title:'Voyage',labels:['Hull']}).update({values:[80]})",'Text and percentage bars. Call dispose on removal.'],
 ['naval broadside cannon projectiles','available','navalCombat','Studio.navalCombat({reload:2})','Call fire(ship,targets,side), then step(dt,targets). Use stable IDs and hp. Render the shots and handle loot events.'],
 ['branching quests quest journal dialogue inventory story','available','journal','Studio.journal(parts,{nodes:{}})','Supply Studio.systems or Voyage setup parts. Define choices, rules and persistent flags.'],
 ['wander patrol guards npc merchant','available','resident',"Studio.resident(parts,'guard',{routine:'guard'})",'Supply watch and hostile callbacks for threat reactions. Attach visible geometry separately.'],
 ['island archipelago navigation ports','available','archipelago',"Studio.archipelago(['Bay','Cape'])",'Use layout:true for automatic Voyage travel.'],
 ['quests quest journal dialogue story','partial','quest','Studio.quest(({goal})=>{goal("Find the pier");return {}})','Owns a village and starts the loop. Do not nest in Studio.start.'],
 ['save saves persistence','available','saveSlots',null,'Check assets/WATER.md for identity and schema. Supply custom state validation.'],
 ['pirate ocean sea water waves','available','open-ocean',null,'Select open-ocean in studio.json assets. See assets/examples/voyage.js.'],
 ['treasure chest','partial','scenery',"Studio.scenery([{kind:'chest'}])",'Add group to scene. Supply collection rules.'],
 ['landmarks routes nautical chart','available','archipelago',"Studio.archipelago(['Bay','Cape'],{ports:[{x:0,z:0},{x:0,z:240}],landmarks:[{id:'Light',x:60,z:90}],routes:[['Bay','Light','Cape']]})",'Use the same layout object in Voyage. Coordinates are world metres.'],
 ['save reload encounter persistence duel','available','systems',"parts.track('fight',Studio.duelist())",'Use the parts object from Voyage setup. Register once. Use parts.entity for target hull and NPC data.'],
 ['salvo wreck salvage battery','available','navalCombat',"Studio.navalCombat({capacity:64})",'Call salvo(ship,targets,side,count,spacing). Check the Boolean result. Step each tick and save targets separately.'],
 ['beacon mooring battery fort rowboat lighthouse','available','scenery',"Studio.scenery([{kind:'coastal-fort'},{kind:'lighthouse',x:12}])",'Add group to scene. Call update(tick,wind) for beacon and rowboat motion.'],
 ['workers fishermen shift alarm','available','harborCrew',"Studio.harborCrew(parts,{id:'bay',port:'Bay'})",'Use parts in Voyage setup. Provide bind for meshes and alarm for guard aggression.'],
 ['swordtrail ribbon','available','swordTrail',"Studio.swordTrail({samples:10})",'Add group to scene and update(player) after player.step.'],
 ['multiplayer','custom',null,null,'Supply networking and synchronization separately.'],
 ['fire flame combustion','available','combustion','Studio.combustion(Studio.physics())','Step the simulation independently of rendering.']
];
export function capabilities(query=''){
  const terms=new Set(query.toLowerCase().match(/[a-z0-9-]+/g));
  const hits=rows.filter(([tags,,name])=>!terms.size||[...tags.split(' '),name?.toLowerCase()].some(t=>terms.has(t)));
  const setup={
    mountRace:['race',[],['checkpoint','skid','impact','victory','defeat']],
    mountVoyage:['voyage',['open-ocean','boat-wake'],['mode','buy','sell','dock']],
    duelist:['world',[],['warning','hurt','block','hit','loot']],
    navalCombat:['world',[],['splash','blocked','hit','defeated','loot']],
    environment:['world',[],[]],openOcean:['voyage',['open-ocean'],[]]
  };
  return {project:'JavaScript world',preview:'preview DIR',cost:'Unmeasured. Benchmark the target scene.',
    matches:hits.map(([,status,name,example,limits])=>{
      const [template,assets,events]=setup[name==='open-ocean'?'openOcean':name]??['world',[],[]];
      return {status,name,example,limits,template,assets,events};
    }),
    guidance:'Use Studio.voyage(options) alone OR return Studio.mountVoyage(ctx,options) from Studio.start. Define controls on ctx.actions. Create components once. An empty match means unknown coverage.'};
}

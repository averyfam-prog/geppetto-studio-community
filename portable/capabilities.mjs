// Every row points to an exported world API or an explicit gap.
const rows=[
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
 ['multiplayer','custom',null,null,'Supply networking and synchronization separately.'],
 ['fire flame combustion','available','combustion','Studio.combustion(Studio.physics())','Step the simulation independently of rendering.']
];
export function capabilities(query=''){
  const terms=new Set(query.toLowerCase().match(/[a-z0-9-]+/g));
  const hits=rows.filter(([tags,,name])=>!terms.size||[...tags.split(' '),name?.toLowerCase()].some(t=>terms.has(t)));
  return {project:'JavaScript world',preview:'preview DIR',cost:'Unmeasured. Benchmark the target scene.',
    matches:hits.map(([,status,name,example,limits])=>({status,name,example,limits})),
    guidance:'Create components once in Studio.start unless they own the loop. An empty match means unknown coverage.'};
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {guide,passages} from './context-guide.js';
const pairs=[
  ['fog visibility','Studio.fog('],
  ['salvo wreck','battle.poseWreck'],
  ['swordtrail','trail.update(player)'],
  ['harborcrew','Studio.harborCrew('],
  ['nautical landmarks','Chart landmarks'],
  ['persistence hydrate','parts.entity('],
  ['action overrides','Project action overrides'],
  ['soundscape','Assets.sound.mood('],
  ['broadside cannon','Studio.navalCombat('],
  ['remap shortcut','defaults'],
  ['alpine-dawn','Studio.environment('],
  ['duelist parry','Studio.duelist('],
  ['feedback cues','Studio.feedback('],
  ['props palm','Studio.scenery('],
  ['journal dialogue','Studio.journal('],
  ['physics puzzle',"The Bridge Keeper's Debt",'games/bridge-keeper/entry.js','!b.carried'],
  ['pressure plate','looseR','Math.hypot(b.x'],
  ['fire rescue','fire.extinguished','fire.burning.size'],
  ['salvage','recovered workshop fragment'],
  ['shots.fire','car.muzzle'],
  ['ordered seals','questImpact(spec,hit)','pier21','verify_bridge_keeper.mjs'],
  ['first person mouse','pointerLock:true','onGrab'],
  ['third person player','player.step(dt','player.follow(camera'],
  ['storybook quality','automatic resolution',"style:'classic'"],
  ['sword slash',"name:'sword'",'melee.contact'],
  ['village doorways','v.playerOptions()'],
  ['joystick steering','player.input(keys)',"stick:'strafe'"],
  ['Studio.character','local velocities in metres'],
  ['quadruped gallop',"skeleton:'quadruped'",'trotting'],
  ['workshop sketch','init my-rigs workshop','Concept ↔ Literal','320'],
  ['character workshop export JSON','Studio.player({character:spec})'],
  ['mouse click in isometric strategy','w.pick(', 'w.mapView('],
  ['flying over high ridges','w.profile(', 'minClearance'],
  ['docking at piers','w.landing('],
  ['walking among trees','w.sweepTrees(', 'w.treesNear('],
  ['scatter','scatterTile(', 'biomes is'],
  ['how to stream tiles','w.onTiles(','mesh.dispose()'],
  ['start','w.mount(','random()'],
  ['floatAt','floatAt('],
  ['boat wake','Moving craft','Pack boat-wake'],
  ['tributaryAt','w.tributaryAt('],
  ['route','w.nearestRoute('],
  ['reflection','skipReflection'],
  ['atlas','cli.js landscape'],
  ['test','studioStep('],
  ['what should drive streaming terrain chunk loading','w.mapView(', 'focus'],
  ['water splashes','water-splash'],
  ['water','Assets.waterscape('],
  ['pack','--next']
];
test('retrieve relevant whole passages inside the context budget',()=>{
  for(const [question,...needles] of pairs){
    const answer=guide([question]);
    assert.ok(answer.length<=1800);
    for(const s of needles)assert.ok(answer.includes(s),question+' missing '+s);
    assert.equal(answer,guide([question]));
    assert.equal(answer.split('\x60\x60\x60').length%2,1);
  }
});
test('seen passages are suppressed and a changed example gets a new ID',()=>{
  const out=guide(['dock']);
  const seen=out.split('\n').at(-1);
  const next=guide(['dock',seen]);
  for(const id of seen.slice(7).split(','))assert.ok(!next.includes(id));
  const id=text=>passages('a',text)[0].id;
  assert.equal(id('Hello\n'),id('\r\nHello\r\n'));
  assert.notEqual(id('Hello'),id('Hello!'));
  assert.throws(()=>guide(['--limit=99999']));
  assert.throws(()=>guide(['--seen=bad']));
  assert.match(guide(['xyzzy']),/No matching/);
  assert.ok(guide(['dock','--limit=800']).length<=800);
});

import './water-engine.js';
import {applyPose,samplePose,behaviorAt} from './pose.js';
import {characterFile} from './character-file.js';
import {registry} from './extensions.js';
import {creature,creaturePlans,creatureSpec} from './creature.js';
Object.assign(window.Studio,{registry,creature,creaturePlans,creatureSpec,characterFile,applyPose,samplePose,behaviorAt});
import {journal,interactions} from './journal.js';
import {harborCrew,resident,wildlife} from './living.js';
Object.assign(window.Studio,{journal,interactions,harborCrew,resident,wildlife});
import * as combat from './combat.js';
Object.assign(window.Studio,combat);
import {scenery,propKinds} from './scenery.js';
Object.assign(window.Studio,{scenery,propKinds});
import {archipelago,regions} from './archipelago.js';
Object.assign(window.Studio,{archipelago,regions});
import {environment,climate} from './climate.js';
Object.assign(window.Studio,{environment,climate});
import {materialLibrary,surfaces as materialFamilies} from './materials.js';
Object.assign(window.Studio,{materialLibrary,materialFamilies});
import {ui} from './ui.js';
window.Studio.ui=ui;
import {harbor,sailingShip} from './maritime.js';
import {saveSlots} from './saves.js';
import {systems} from './systems.js';
import * as voyageKit from './voyage.js';
Object.assign(window.Studio,{saveSlots,harbor,sailingShip,systems},voyageKit);
import {sequence,lamps} from './objectives.js';
Object.assign(window.Studio,{sequence,lamps});
import {hud} from './hud.js';
window.Studio.hud=hud;
import {encounter} from './encounter.js';
window.Studio.encounter=encounter;
import {story} from './story.js';
window.Studio.story=story;
import {quest} from './quest.js';
window.Studio.quest=quest;
import {createPipeline} from './storybook.js';
window.Studio.createPipeline=createPipeline;
import {physics,combustion} from './physics.js';
import {Raycaster} from 'three/webgpu';
import {paintball,equipment} from './paintball.js';
window.Studio.paintball=paintball;
window.Studio.equipment=equipment;
window.Studio.physics=physics;
window.Studio.combustion=combustion;
window.Studio.THREE.Raycaster=Raycaster;
import * as villageKit from './village/index.js';
Object.assign(window.Studio,villageKit);
window.Studio.village=options=>villageKit.village({...window.Studio.defaults?.village,...options});
import {world,worldPlan} from './world/index.js';
Object.assign(window.Studio.THREE,{world,worldPlan});
// A rejected build callback can be silent under file:// script isolation.
// Record it on the existing Studio error surface even when a caller never
// awaits start. Preserve the original promise for callers that do await it.
const start=window.Studio.start;
window.Studio.start=(...args)=>{
  const pending=start(...args);
  pending.catch(error=>console.error('World startup failed. '+String(error?.stack??error).slice(0,550)));
  return pending;
};

import {sockets} from './sockets.js';
window.Studio.sockets=sockets;

import {transitions} from './transitions.js';
window.Studio.transitions=transitions;

import {company} from './company.js';
window.Studio.company=company;

import {assembly} from './assembly.js';
window.Studio.assembly=assembly;

import {session} from './session.js';
window.Studio.session=session;

import {setting} from './setting.js';
window.Studio.setting=setting;

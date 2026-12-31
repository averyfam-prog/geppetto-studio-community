import './world-engine.js';
import {race,mountRace} from './drive/race.js';
window.Studio.race=race;
window.Studio.mountRace=mountRace;
import {vehicleCombat} from './drive/battle.js';
window.Studio.vehicleCombat=vehicleCombat;
import {circuit} from './drive/circuit.js';
import {motor,controls,chase} from './drive/motion.js';
import {vehicle} from './drive/vehicle.js';
import {venue} from './drive/venue.js';
import {pulses,acquire} from './drive/pulses.js';

window.Studio.THREE.drive=Object.freeze({circuit,motor,controls,chase,vehicle,venue,pulses,acquire});

# Controls and handling

Choose one action, bind it on each supported device and check the result in a [scenario](TESTING.md). Test a released button as well as a held one.

For first- and third-person games use the [player preset](CHARACTERS.md#keyboard-mouse-and-touch).
The vehicle and general presets below have separate bindings.

Studio.start accepts a second argument. Omit it for standard input, choose a preset, or set `{controls:false}` for the original keyboard codes and your own pointer handlers. The toolkit supplies inputs. Your game decides what they do.

| Action | Standard, drive and boat | Flight | Code to read |
| --- | --- | --- | --- |
| Start or accelerate | W or ↑ | W | KeyW |
| Brake | S or ↓ | S | KeyS |
| Steer | A/D or ←/→ | A/D or ←/→ | KeyA / KeyD |
| Climb and dive | Game-defined | ↑/↓ or E/Q | KeyE / KeyQ |
| Restart | R | R | KeyR |

Hold the canvas to accelerate. Drag from the point of contact to steer, and in flight drag up or down to climb or dive. Release to coast. Touch reveals Brake and Restart. Keep overlays that do not take input transparent to pointers. Input is recorded after mapping, before each simulation tick. Replays use recorded codes directly.

```js
// Pass as the second argument to Studio.start(build, options).
const options = {controls: {
  preset: 'flight', touch: true, deadZone: 14,
  bindings: {climb: ['ArrowUp','KeyI'], dive: ['ArrowDown','KeyK']}
}};
```

Each supplied array replaces that action's keyboard bindings. An empty array disables the keyboard action. Other actions retain their defaults. Keys are go, brake, left, right, reset, climb and dive. With remaps, read the canonical codes above. Without remaps physical codes remain available too. Set touch:false to replace just touch. For a custom input pipeline use Studio.controls(options).read(rawSet) once per sample outside the normal mapping.

## Flight

To fly an airplane, jetliner or glider through clouds, start with the flight preset. Give the pilot space to climb and turn. Keep the horizon visible and check terrain clearance during a dive.

Create one pilot per aircraft. Use a -Z nose, +Y up, YXZ rotation and positive Three.js yaw to turn left. Provide x, y, z, yaw and forward speed in metres per second. The game chooses acceleration and scoring. The pilot integrates position, bank, pitch and vertical speed at fixed dt. With the v0.7.2 defaults, releasing input eases out the turn and vertical speed. It never steers toward an objective.

```js
const pilot = Studio.flight({turn:0.55,response:3,climb:10,bank:0.58});
// In update, after updating speed
pilot.step(state, keys, dt, {
  floor:(x,z)=>Math.max(0,w.groundAt(x,z))+9});
plane.position.set(state.x,state.y,state.z);
plane.rotation.set(state.pitch,state.yaw,state.bank,'YXZ');
```

Turn is the maximum heading change in radians per second, bank is radians, climb is metres per second and response controls how quickly steering builds. Lower response for gentler input. Restore spawn state and call pilot.reset() on restart.

## Boat

Use the boat preset to steer a boat with the keyboard or touch stick. The boat controller supplies inputs. The boat simulation owns speed and heading.

To navigate a boat, ship or other vessel, match steering to speed. Check turns close to shore and reverse away from a dock.

Use a navigation heading measured rightward from -Z. Keep the model bow pointing along local -Z. A Three.js mesh turns in the opposite angular convention, so use meshYaw only when orienting it. For a +Z bow add π to meshYaw. Use the same direction for motion, the wake and the camera.

```js
const helm = Studio.boat({turn:1,response:6});
const follow = Studio.chase(camera,{distance:8,height:3,lead:8,lookHeight:1,response:6});
// In update, supply steer in [-1,1]
s.yaw = helm.step(s.yaw,steer,dt,{power:1});
const p = helm.pose(s.yaw);
s.x += p.dx*s.speed*dt;
s.z += p.dz*s.speed*dt;
w.water.userData.floatAt(hull,s.x,s.z,tick,{yaw:p.meshYaw});
follow(s,p,dt);
```

Power scales the manual turn rate. The helm eases into turns and holds heading after the turn rate settles. Call helm.reset() and follow(s,helm.pose(s.yaw),dt,true) when restoring the spawn point. The camera accepts a position and any unit horizontal direction.

## NPCs and pre-game demos

For independent walking actors see [Studio.npc](ENVIRONMENT.md). For an NPC or intro, create a separate Studio.flight({assist:1}) and supply yaw and height targets to step. For a boat use Studio.boat({assist:2,manualAssist:0.35}) with a target heading in the fourth argument. For racing use track.pace. Switch to a fresh manual controller at handoff. Never center the player on the channel, steer toward gates, cap speed for upcoming bends or use a guided demo to prove player control.

## Verify

Run `node --test assets/controls.test.js`. Then test the packed game with real inputs. Compare a short tap, a held turn and a reversal. Check the nose, wake and camera relative to travel. Check manual altitude above a terrain floor, restart, independent brake, a complete route and touch release. Repeat with each supported binding. Record custom choices in the handoff.

## Semantic actions and modal choices

In a JavaScript world, register once at setup. Triggered action IDs are recorded in the existing tick trace. Keyboard and standard gamepad buttons trigger on a rising edge. Remap with actions.remap('fire',{keyboard:'KeyF'}). Buttons can also queue an intent with actions.queue('fire').

    Studio.start(({actions})=>{
      let ammo=3
      actions.define('fire',{label:'Fire',keyboard:'Space',controller:7,
        available:()=>ammo>0,execute:()=>ammo--})
      const ui=Studio.ui(actions,{accent:'#ffeeaa'})
      ui.card('Controls','Fire when ready')
      return ()=>{ui.refresh()}
    },{controls:false})

Use ui.show('Market',['One item'],[{label:'Buy',action:'buy'}]) for native modal choices, ui.help() for bindings, ui.notify(text) for a message or an empty string to clear it. Use ui.paused to suspend game-specific timers as desired. Dispose the overlay at teardown. Reuse Assets.sound when the project has an active music mixer.

## One keyboard map per project

Merge `"defaults":{"keys":{"KeyF":["KeyH"],"KeyR":["KeyP","Digit1"]}}` into studio.json. Preserve other defaults. The left side is the existing code. Each array replaces its physical shortcuts. Assign a free key or swap two bindings explicitly. Repeated physical keys in this map fail the build. The engine translates physical codes before preset controls and recording. Read the original logical codes in the game. Touch, standard gamepad actions and recorded inputs are unaffected. Direct DOM listeners and custom text need separate review. Use the callback's keyHint('KeyF') for dynamic labels. Rebuild and verify both press and release.

## Reusable views

Use ui.meter('Health',hp,10) in an update and pass null for hp to remove it. The view clamps the display only. ui.tutorial([{title:'Steer',text:'Drag the stick.'}]) provides page navigation. ui.map('Trail to camp',canvas=>drawMap(canvas)) provides a square map and accessible caption. Supply an array of directions as the third argument for a text alternative.

Use ui.market(lines,choices), ui.settings(choices) or ui.result('Try again',lines,'retry') with registered action IDs. The first two use choices such as [{label:'Buy rope',action:'buy'}]. Make each label distinct within the dialog and reserve Close for dismissal. Keep prices, settings and retry state in the project or the system that owns them. Page navigation does not alter the simulation.

Project action overrides in studio.json let an agent edit the label, keyboard code, gamepad button index and touch visibility of an existing action together. These apply to ctx.actions.define registrations. Keep defaults.keys for preset key aliases. Keyboard null or controller null unbinds that input. Keyboard aliases apply after choosing the logical action key. Refresh the UI after runtime remaps.

~~~json
{"defaults":{"actions":{"strike":{"keyboard":"KeyF","controller":2,"touch":true,"label":"Strike"}}}}
~~~

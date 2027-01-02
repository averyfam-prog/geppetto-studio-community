# Driving tools

Begin with the drive starter. Check acceleration, braking and one turn on the same surface before tuning grip. See [controls](CONTROLS.md).

Pack with `node assets/cli.js drive evidence/entry.js evidence/build --next`. Use an existing parent directory. The drive command includes the World API. Query context drive, context race or context shooting in this kit. These helpers supply motion and scenery. Game code owns scoring, object placement, HUD and rules.

## Minimal driving setup

For a motorcar, start with the drive template and use its vehicle simulation. Keep steering under player control. To add track gates and lap timing, start with the race template.

```js
Studio.start(({scene,camera,seed})=>{
  const D=Assets.drive;
  const THREE=Studio.THREE; // for extra objects. No global THREE.
  const road=D.venue(scene,seed,{layout:'ridge'});
  const car=D.vehicle('coupe',road);
  scene.add(car.group);
  const follow=D.chase(camera,road);
  follow(car.state,true);
  road.update(0,camera);
  return (dt,keys,tick)=>{
    const v=car.step(D.controls(keys),dt);
    follow(v);
    road.update(tick,camera);
  };
});
```

D.controls(keys) returns {gas,turn,slide,fire}. W/S or up/down give gas +1/-1, brake then reverse. A/D or left/right turn -1/+1. Shift slides. Space fires. Supply your own input object for AI or remapping. Call step once per 60 Hz tick. Y up, yaw zero faces -Z, positive turns right. Forward = (sin(yaw),0,-cos(yaw)).

D.vehicle(kind,road,options) presets coupe, buggy and truck. Options include color, trim, armed (default true for buggy), speed (m/s), accel, grip and lock (radians). car.state is live {x,y,z,yaw,speed,side,offRoad,impact,...}. car.reset() or car.reset({x,z,yaw}) then follow(car.state,true). A custom surface needs height(x,z), optional start, track, circular boundary {x,z,radius} and obstacles [{x,z,radius,active}]. D.motor is the same motion without a mesh.

## Race

At spawn, race.next is 1. Gate 0 is the start and finish. Use race.crossings for cumulative progress. It resets to zero on restart and includes the finish gate. For tint use numeric RGB such as color:0xffbc24. Use car.state for coordinates, not car.group.position.

Pick a layout for D.venue(scene,seed,{layout,theme,mood,width}). Layout ridge, sprint (easy oval), switchback or field (no road, radius 180, starts at x=0 z=32). Theme pine or mesa. Mood daylight, dawn, overcast or moonlight. Width defaults to 13 m. Venue adds scenery, fog and lights. Place props at road.height(x,z). Keep road.update(tick,camera) after follow each tick.

road.track.at(s,offset=0) returns {x,z,dx,dz,yaw,s} at wrapped distance s in metres, right offset positive. track.length is lap length. track.nearest(x,z) adds distance, offset and onRoad. Use nearest.s + 10 to 20 m to steer toward a point ahead. D.circuit(layout,width) accepts custom closed [x,z] control points without a duplicate endpoint. Keep custom venues inside the driving circle centered at (52,0) with radius 190.

const race=road.track.progress(8) gives {next,laps,gates,crossings}. Starts at gate 0 heading toward 1. Call race.update(car.state) after each car.step. Returns true on ordered forward crossings within the width. race.next is the next index and race.laps increments after returning through gate 0. race.reset() for restart. race.rebase(car.state) after teleport. Each gate has x,z,yaw,s. Draw your own gate markers and HUD.

## Shooting

car.aim(target) points an armed turret at a world {x,y,z} after car.step. Omit target to return to forward aim. const {origin,direction}=car.muzzle() returns world vectors. For easy targeting rank nearby objects by distance and forward dot product. Call shots.fire(origin,direction) while held. It returns true when a pulse launches.

const shots=D.pulses({height:road.height}) creates a pool of 32 pulses. scene.add(shots.group) once. Options include speed (86 m/s), range (150 m), radius (.18 m), cooldown (.22 seconds) and capacity. Cooldown advances on step. shots.reset() clears all effects.

shots.step(targets,dt) returns an array of {target,point} hits, nearest sphere per pulse. Call every tick even when idle. targets is an array of {x,y,z,radius,active} in world metres. active=false skips a target. Maintain mesh visibility, health and score in game code. Avoid double rewards on simultaneous hits. The pool animates bursts and stops at terrain. Only listed spheres and the supplied height field block shots.

## Lifecycle

Remove owned resources via car.dispose(), shots.dispose(), road.dispose() when retiring a scene. Reuse them on restart. The current vehicle uses arcade tyre slip and four sampled contacts with damped body motion. It follows terrain without jumps or rollover. Obstacles approximate circles. Collision with other cars is up to the game.

## Optional assists

track.pace(v,{speed:20,offset:0}) returns {turn,gas} for an NPC or pre-game demo only, using lookahead and bend speed. Keep the player in control. Use car.frame to attach accessories. car.group stays at the world origin so skid marks and dust stay behind. Set trail:false to disable them.

D.acquire(v,targets,{height:road.height,angle:.55,range:100}) returns an active sphere in the forward cone or null. Angle is the half angle in radians. After moving, use car.aim(lock) and car.muzzle() for the actual shot. This is approximate aim assistance. Only pulse hits indicate contact.

## Test helper

The test helper opens index.html?inspect&seed=42 by default. After window.report.ready, studioStep(n) advances n fixed simulation ticks and draws once. window.studioTrace() returns {seed,inputs}. Check window.report.errors before accepting a run. Keep each key down across at least one tick.

Run the Studio interpreter from the checkout root. With assets on the Python search path import run from play. The helper opens the packed index in inspect mode. The callback owns gameplay checks. It uses browser key codes and reports the new evidence directory.

```py
from play import run
def test(step,js,shot,check):
    step(1)
    shot('start')
    step(90,'KeyW','KeyD')
    check('moving',js('window.gameState.speed > 0'))
    step(1,'KeyR')
    shot('restart')
run('evidence/build',test)
```

Provide your own gameState and assertions. Each step takes 0 to 600 ticks and the full desired key set. Omitted keys release. The helper records checks, file hashes, seed, step inputs and pictures. Use it once per Python process. For an exact short screen use `run('evidence/build',test,width=844,height=390)`. Width alone gives 16:9. Check visible HUD text against game state at the finish and after restart.

## Vehicle encounter

Use init DIR skirmish. The entire entry can be Studio.vehicleCombat({difficulty:'standard'}). Difficulty supports easy, standard and challenging. Optional mood, range (30 to 160 metres) and angle (half-angle in radians) adjust the defaults. Steer and change speed after a warning. Hold Space with a clear lock. R restores both vehicles. gameState exposes hp, tankHP, range, locked, incoming, shots, hits, enemyShots and outcome (null, victory or defeat).

Use init DIR race for one AI rival, gates and a finish. Studio.race({title:'Run',layout:'sprint',theme:'pine',laps:1}) accepts ridge, sprint or switchback, pine or mesa and 1 to 10 laps. Race cars can pass through each other. Use compose NEW_DIR FILE.json with template race or skirmish and title plus optional settings.

Use balance DIR 42 to test held inputs, recovery, damage and HUD on a trusted skirmish project.

## Race extensions

The race starter uses track.progress(12) for each car. Use Studio.race({setup({parts,road,cars,track}){...}}) in a drive project to keep the existing track, rival and HUD. Register with parts.use and handle checkpoint, skid, impact, victory or defeat in event(api,event,tick). The event data includes position, speed and offRoad. On restart the systems reset. Supply cues:false to disable the automatic engine, skid, impact and outcome sounds when supplying your own. The project needs music enabled for the automatic mixer. Older silent builds keep working.

Inside an existing Studio.start callback, return Studio.mountRace(ctx,options) and supply the drive control preset with fit:true. The standalone race helper starts its own loop. Avoid nesting it.

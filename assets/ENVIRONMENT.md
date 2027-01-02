# Environment toolkit

Pick a seed, camera and landmark. Compare the same view before and after changing weather or fog. Use [scene inspection](../portable/INSPECTION.md) for visibility measurements.

Experimental components. Use metres, seconds and radians. Heading zero faces negative Z, positive turns right. Call simulation methods at a fixed tick and dispose owned resources on retirement. These examples run inside Studio.start with scene, camera and seed available.

Build the offline comparison bench with `node assets/cli.js pack assets/examples/environment.js evidence/bench` from a prepared checkout. Open its index.html, hide the roof, then toggle the shadow. Compare weather and track detail independently. Enable audio and try the surface cues. Run `python -B assets/environment_probe.py evidence/bench` with the Studio Python runtime for a frame comparison.

### Measurement limits

In a short 1920x1080 Chromium run on the RTX 3080 Laptop GPU with everything enabled, 70 frames measured 0.8 ms median CPU and 2.36 ms median GPU, 4.59 ms GPU p95. The probe saves [count, median, p95] in milliseconds for each timing field. Each successive row turns off another effect. GPU timings varied even when work decreased. Treat these as smoke checks only. They exclude ongoing relief edits and audio synthesis. Compare longer matched traces before setting a game budget.

## Surfaces and deformation

Studio.surfaces({materials,select}) returns materialAt(x,z). Select a string ID from road, ice, sand, snow or your definitions. Override grip (side damping), traction (acceleration and brakes) and drag (rolling resistance), each 0..4 with road at 1. Extra fields like sound or tint pass through. Unknown IDs throw. Supply materialAt on the surface passed to Assets.drive.motor in a drive pack. Without it handling is unchanged.

Studio.relief({x,z,size:32,cells:128,height:(x,z)=>0,limit:1,color}) creates a square mesh centered at x,z. Size .01..100000, cells 2..512, depth limit 0..100. stamp(x,z,{radius,length,yaw,amount}) uses ellipse half axes .0001..100000 and positive depth up to 100. Deepest imprint wins. sample(x,z) returns {height,depth} immediately or null outside. Batch stamps then sync() once to upload and recompute normals. reset() clears marks. dispose() releases the mesh. Use small patches and keep the brush wider than one cell. For streaming, retain patches or replay stamps on return.

~~~js
const materialAt=Studio.surfaces({materials:{clay:{grip:.8,drag:2}},
  select:(x,z)=>x<0?'ice':'clay'});
const patch=Studio.relief({size:20,cells:96});
scene.add(patch.mesh);
patch.stamp(2,0,{radius:.45,length:2,yaw:.4});
patch.sync();
const surface={materialAt,height:(x,z)=>patch.sample(x,z)?.height??0};
~~~

## Outdoor visibility

Studio.fog(color,distance=400) creates exponential fog. Set scene.fog=Studio.fog(0xaaccee,400) for 50% fog at 400 metres of camera depth. Choose 1..100000 metres. Larger distances give clearer views. Set scene.fog=null to disable. With Studio.environment(ctx,{fogDistance:400}) or Studio.climate({fogDistance:400}), the distance overrides preset humidity scaling. Omit the legacy fog density when using fogDistance. Raw THREE.FogExp2 uses inverse metres. A density of .01 obscures 63% at 100 m. Check distant targets in a gameplay screenshot.

## Weather and bursts

Use a weather emitter for precipitation such as rain or snow. Move the emitter with the camera so distant precipitation does not consume the near-field particle budget.

Studio.particles(kind,options) offers snow, rain, dust and spray. Radius sizes ONE particle in metres. Use width and height for coverage. Prefer preset sizes. Rain defaults to .018 (max .1), snow .055 (max .25), dust .035 (max .25), spray .05 (max .5). Minimum .0001. Keep radius x stretch at most 2 m. Rain stretch defaults to 10, others 1. Add mesh once. step(dt,center,windX,windZ) wraps a volume around any position and returns the draw count. Width and height .01..100000, count 1..32768, seed uint32, fall -500..500 m/s, stretch .01..100, color as Three color. intensity(0..1) caps visible count. Zero clears and pauses. reset() restores the seed. dispose() releases resources. Budget by count for CPU and memory. Each emitter uses one instanced mesh.

~~~js
const sky=Studio.particles('rain',{seed,count:800,fall:12});
const puff=Studio.particles('spray',{seed,count:64,life:.6});
scene.add(sky.mesh,puff.mesh);
puff.emit({x:0,y:1,z:0,vy:4},16);
// Each tick
sky.step(1/60,camera.position,1,0);
puff.step(1/60);
~~~

Set burst:true on any preset for pooled emit({x,y,z,vx,vy,vz},number). Oldest slots recycle. Life .01..120 seconds, gravity -500..500, spread 0..500. Always use a separate seed from gameplay.

## Spatial audio

audio.spatial(listener,source,{near:2,far:50,occlusion:0,level:1,pitch:1}) returns options for fx and loop. Use const audio=Assets.audio({seed}) and audio.bind() once during setup in v0.11+. Positions require x,z and optional y. Listener yaw follows Studio heading. Smooth distance attenuation from full level at near to silence at far (0 <= near < far). Occlusion 0..1 reduces gain and low-pass filters the sound. Supply a number or (listener,source)=>fraction from your visibility system. Level 0..1, pitch .25..4. Stereo panning uses horizontal direction. Layers share the same placement. For surface cues attach pitch and effect ID to your material. Recompute for moving loops each tick. Pass a stable key to distinguish sources, up to 32 active loops. Stop each with zero intensity and the same key.

~~~js
const audio=Assets.audio({seed});
audio.bind(); // v0.11+. On v0.10 use await audio.unlock() in a real gesture.
// After unlock, in response to contact
const listener={x:0,z:0,yaw:0}, source={x:4,z:-3};
const where=audio.spatial(listener,source,{occlusion:.35,pitch:.85});
audio.fx('step',where);
audio.loop('engine',.6,{...where,key:'motor-1'});
audio.loop('engine',0,{key:'motor-1'});
~~~

## Interior light and cutaway roofs

Studio.room({x,y,z,width,height,depth,roof,color,power:16,outside:.15,response:8,wall:.75}) uses the floor center and axis-aligned dimensions .01..100000. Supply a dedicated roof mesh or group. step(dt,focus) returns whether the focus is inside, hides the roof there and eases light intensity. Power 0..1e6, outside fraction 0..1, response .01..100 per second, wall absorption 0..1. contains(point) and occlusion(a,b) use full xyz coordinates. The box ignores openings. dispose() restores roof flags and releases the light.

~~~js
// Pass {shadows:true} as the second Studio.start argument.
const sun=Studio.room.sun({span:40,resolution:1024,direction:[.2,1,.3]});
const room=Studio.room({roof,width:8,depth:6,height:4});
floor.receiveShadow=true;
scene.add(sun,sun.target,room.light);
room.step(1/60,{x:0,y:1,z:0});
~~~

Use one sun per active area. Pass {shadows:true} as Studio.start options and add both Studio.room.sun() and its target to the scene. Set receiveShadow=true on lit floors. Shadow span .1..100000 around x,y,z, resolution 256..4096 in powers of two. Layer 30 is reserved for hidden casters. Use shadow-receiving lit materials. During teardown remove sun and sun.target and call sun.dispose(). Shadow maps cost an extra render pass and default off.

## NPC movement and perception

Give pedestrians, villagers or patrolling guards a route with room to pass. Use a small group first and test nearby obstacles before scaling up to crowds.

Studio.npc({x,z,yaw,route,loop:true,speed:4,accel:8,turn:4,arrive:.35,spacing:1,sense:20,fov:Math.PI*2,memory:1,reaction:'follow'}) steers independent actors in the XZ plane. Use only for NPCs and pre-game demos. No player input or route assistance is attached. route accepts up to 65536 {x,z} points. Omit it for idle behavior. reaction is follow, flee or ignore. Perception uses distance, field of view and optional visible(observer,target). After losing sight it uses the last seen position until memory expires. Supply nearby positions with optional radius for soft separation. Use last tick snapshots for order-independent groups. Supply your own collision and path planning for solid obstacles.

~~~js
const agent=Studio.npc({route:[{x:6,z:-2},{x:-6,z:2}],reaction:'flee'});
const saved=agent.snapshot();
// Each tick
const s=agent.step(1/60,{target:{x:0,z:-5},neighbors:[]});
mesh.position.set(s.x,0,s.z);
mesh.rotation.y=-s.yaw; // -Z model nose
// To resume with the same configuration and inputs
agent.restore(saved);
~~~

step accepts up to 1/30 second and returns live state, including mode, waypoint index, speed and yaw. reset() restores spawn. Save snapshots with configuration and replay inputs. Speed .01..500 m/s, accel .01..1000 m/s², turn .01..100 rad/s, arrive .001..10000 m, spacing 0..10000 m, sense 0..1e6 m, fov 0..2π, memory 0..3600 s. Choose arrival tolerance and turn rate for your speed. Large crowds need a spatial query for neighbors.
## Arcade physics and support loss

Use the playground template for a small throw and collapse study. Start in Player mode. Walk with the stick, WASD, arrows or by tapping sand. Tap a loose item to approach it or press Pick up for the nearest one. Carry it with movement controls. Tap a target to aim or use Throw to send it forward. Space or E performs the button action. Choose Sandbox for the original overview. Click or tap the island to throw. Keys 1–4 choose Rubber, Iron, Crater or Lift. Lift a fallen bridge section, pier block, crate or log on the sand and tap again to throw it. Space aims at the centre target. P pauses and R resets. Reset restores the starting terrain and bodies. Use Iron on trees, rocks and the launch pad. Throw into the sea for a splash. Crater cuts into the shoreline too. Aim Iron inside a crater to lob toward its floor. The newest twelve projectiles remain until broken, submerged or replaced.

~~~js
const sim = Studio.physics({gravity:18, ground:(x,z)=>0});
sim.add({id:'post',material:'brick',fixed:true,x:0,y:1,z:0,size:[1,2,1]});
sim.add({id:'beam',y:2.25,size:[3,.5,1],supports:['post']});
sim.add({id:'ball',radius:.32,material:'iron',y:1,z:3,velocity:[0,2,-10]});
// Call once per Studio update. Copy positions from sim.bodies to your meshes.
const events = sim.step();
~~~

The playground opens in Village. Switching between Village and Bridge resets the layout. Player and Sandbox share the current scene. Try Demolition on a window, Gravity on the loose roof, or Flame on the timber cottage. The workshop has brick walls and a wooden roof. Windows shatter when hit hard enough or when their sills fall. Decorative trim travels with its parent piece. See building() in the playground template for the support order and independent roof halves.

For a pitched roof, give a physics box an initial tilt in radians about Z (−π to π). Nonzero tilt enables a rotating box, even with no initial spin. Apply the resulting body.orientation quaternion to the visual group each tick. Support and damage rules are the same as for a level panel.

~~~js
sim.add({id:'wall',fixed:true,detach:true,size:[.3,2,3],y:1});
sim.add({id:'roof',supports:['wall'],detach:true,size:[2,.2,3],tilt:.4,x:.8,y:2.5});
~~~

Physics bodies use string IDs, Y-up centre positions, full box size or a positive sphere radius, and XYZ velocity per second. Choose wood, brick, rubber or iron. Override mass (>0), bounce (0..1) or strength (>0, Infinity for unbreakable) on a body or via materials in Studio.physics. Start with rubber for rebound and iron for breaking supports. For craters, pass a ground function sampling the same Studio.relief patch you stamp and sync.

Loose objects can opt into a hit limit with looseHits:3 in sim.add. Call sim.strike(id) for one damaging hit or sim.launch(id,[vx,vy,vz]) for a throw. The first hard collision of a throw counts once against each participating loose object. Further bounces and ordinary falls do not count. Read body.hitsLeft for remaining hits. At zero the body disappears and emits a break event with worn:true. Omit looseHits for ordinary impulse damage. Joint strength still controls initial collapse. The playground sets looseHits near the top of its template. Its appearance() helper uses hitsLeft to show a split after the first hit and branching cracks and chips on the last remaining hit. These surface textures move with the object and leave its collider unchanged. Structural damage can leave smaller cracks before release.

Add fixed supports first. Set detach:true on fixed members to treat strength as joint strength. When the joint breaks or the last support fails, the original body becomes mobile and emits fall once. After release its joint takes no more damage. Optional looseHits still apply. In the playground, Lift highlights loose pieces and the shoreline keeps bridge debris available until reset. Losing the last listed support releases a body and its dependents. Call sim.damage(id, amount) to reduce strength or sim.remove(id) to remove a body. Each sim.step() advances 1/60 second and returns hit, break and fall events since the previous step. A hit has id, other (null for terrain), speed, impulse and the first body's centre. Above 3 units/s both bodies take impulse damage. Axis-aligned boxes use a vertical contact at the centre of the footprint. Spheres estimate the local slope with four height samples, project out along the normal and retain downhill motion under gravity. This approximates rolling without angular momentum. Four substeps reduce tunnelling but do not guarantee fast or thin collisions. Use small groups of boxes and spheres. There is no structural load distribution or automatic conversion of existing assets.

For rotating boxes pass spin:[0,0,0] at creation. Set body.spin in world radians per second to impart a tumble. A zero vector still permits off-centre impacts to generate spin. Copy body.orientation (quaternion x,y,z,w) with mesh.quaternion.fromArray(body.orientation) each tick. Use body.extent for world axis-aligned half sizes. Keep body.half for the local dimensions. The solver uses box inertia, contact impulses and friction. Terrain uses corner contacts and edge contacts are approximate. Small residual motion is damped while supported. In the playground, each detached bridge piece can tumble, settle, be lifted at its resting angle and spin again when thrown.

For pointer replay, return string commands from controls.actions in the standard preset. Include a sequence number and resolved world coordinates. Retain a command until the update reads it and ignore duplicates across batched ticks. See assets/examples/playground.js.

## Physics puzzles and quest checkpoints

The Bridge Keeper's Debt is a six-trial physics adventure. In the source checkout, read games/bridge-keeper/entry.js and portable/verify_bridge_keeper.mjs. For a new puzzle start with `init DIR playground`. Keep quest rules in entry.js. The example's enter, checkQuestStage, questImpact and retryQuest are game functions, not Studio APIs.

For a pressure plate, test the object each unpaused tick. A carried crate above the mark or a player standing on it must not count. The first trial checks both crates in world.bodies. Use the body's centre and adjust height and radius for your terrain.

```js
const onPlate = ['looseL', 'looseR'].some(id => {
  const b = world.bodies.get(id);
  return b && !b.carried && b.y < 1.4 && Math.hypot(b.x, b.z - 2) < 1.25;
});
```

For a fire rescue (trial 2), ignite the fixed door on entry and save fire.extinguished as a baseline. Require the door to remain fixed, fire.extinguished to increase and fire.burning.size to reach zero. Offer Retry if the door falls. Reset the baseline on retry. The rescue ends here.

Trial 3 starts separately. Require a lifted log to be released onto the plate. For salvage in trial 4, require a breach, a recovered workshop fragment and a player near the ruins.

For ordered seals (trial 5), call questImpact(spec,hit) from the actual impact handler. Compare spec.name and hitBody(hit)?.id against the next expected target. Count paint hits in order pier11, pier01, pier21. In trial 6, for the final flame hit on pier11, also require Math.hypot(pos.x,pos.z-2) < 1.25 at impact. These IDs and variables belong to the example.

Test the entire quest with real controls. Check wrong targets, lost objectives, retry, victory and replay on desktop and touch layouts. Run `node portable/verify_bridge_keeper.mjs` from a source checkout to see a full route. A successful startup alone cannot verify puzzle rules.

## Shared atmosphere and land surfaces

Inland presets include alpine-dawn, forest-clearing and rainy-city. Use Studio.environment(ctx,{preset:'alpine-dawn',hour:8,scatter:.6,grade:.8}) with a cinematic scene. Advance the returned object with step(tick,Assets.sound). Dispose it on exit. Existing sky domes, directional lights and hemisphere lights use the climate when the renderer starts. Hour is an optional 0 to 24 daylight approximation. It adjusts color and height, with a manual sun value taking priority. Scattering controls the horizon transition. Grade mixes the WebGPU color pass between the ungraded scene and the selected look. WebGL2 uses its own simpler path.

Pass a shared material library in Studio.scenery(items,{materials,seed}) to texture wood, stone, metal and foliage. The optional surface on each item overrides the inferred family. Call update(tick,wind) for changing wind. Use light:true for fewer fronds and ground plants and choose a light material library independently. Dispose the batches before retiring the library. Rich batches group by shape and finish, so check draw counts as well as instance counts.

### Traversable settings

Use Studio.setting in a world project. Request discover ID --example --thumbnail for the seeded route. Hold W toward the first landmark. Set hour or weather to vary the view. Existing scene creation remains unchanged.

alpine-pass, moonlit-forest, flooded-wetlands, medieval-market, coastal-harbor, snowy-village, desert-canyon, ancient-ruins, industrial-foundry, mechanical-workshop

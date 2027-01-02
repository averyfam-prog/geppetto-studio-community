# Pack water into a Studio game

Decide where the player can sail, dock and walk. Keep the water height, hull draft and collision rules consistent and compare the same route at each water level. See [worlds](WORLDS.md).

## Start with a short brief

In Water studies choose a scene, light and sliders. **Copy prompt** gives one sentence. Add a game idea before it, for example

> Make a game where I steer a tiny boat between lanterns. Use the river-ribbon waterscape with moonlight lighting, seed 42, foam=0.6.

To revisit that look, paste just the second sentence into **Restore from prompt**. It restores the preset, lighting, seed and changed parameters. Debug layers, test buoy, view controls and transient splashes stay in the editor. For a quick comparison in the same scene use **Save settings** and **Compare**.

On a toolkit that includes this preview, Geppetto can turn the sentence into a working entry. Run the following command and pack the resulting JavaScript with the ID on line one.

```sh
node assets/cli.js look "Use the river-ribbon waterscape with moonlight lighting, seed 42, foam=0.6."
```

This fixes the art seed so the scene matches the editor. Keep gameplay randomness separate. If the game needs its own terrain or an endless world, use the single surface below and match the lighting in the game.

To verify visual matching, use the Studio test interpreter with `-B assets/prompt_probe.py evidence/water-guide` after building that folder with `node assets/cli.js water evidence/water-guide`. Add `--all` to compare every combination. The test changes slider values and the art seed, hides the test buoy, reads the sentence and builds an independent player. It compares two 960 by 540 captures at tick 42. At most 0.1% of pixels may differ by more than eight levels in any channel. The test writes a player and two images per case in a fresh evidence folder.

## Complete setting

For a ready-made environment, start with **Assets.waterscape**. It recreates a Water studies preset including the light rig, sky, terrain and shoreline. For custom terrain or large worlds use **Assets.make** for just the water. Both take a surface ID, seed and card parameters. Choose the same ID in the pack command.

```js
const setting=Assets.waterscape('tropical-lagoon',seed);
scene.add(setting);
setting.userData.frame(camera); // optional starting view
const lake=setting.userData.surface;
// In your fixed update
setting.userData.update(tick);
```

Use the fourth argument to set {lights:false,sky:false,buoy:true} independently. Defaults include the sky and lights, with no buoy. The setting is a fixed scenic basin at world origin. Keep the camera inside the set. Its central playable terrain spans x from -13 to 13 and z from -12 to 12, water at y=0. setting.userData.groundAt(x,z) gives analytic bed height without decorative rocks or trees. Check the river width before placing objects. The surface has the sampling and impact methods below. Do not call update twice. See assets/examples/setting.js. Copy a tuned look from the Water studies gallery with **Include landscape and sky** checked.

## Art direction

The fourth argument of Assets.waterscape accepts a mood. Choose natural, dawn, noon, overcast or moonlight. It coordinates the sky, light sources, sun direction, water illumination and highlights. For example, use `Assets.waterscape('open-ocean',seed,{}, {mood:'moonlight'})`. Choose the Light menu in Water studies and use Save settings to compare two lighting conditions. A bare surface accepts configure({ambient:'#405889',sunlight:'#b1dafb',glint:0.37}) to match an existing moonlit scene.

For a gradual weather change use `lake.userData.tune({swell:0.125,ripples:0.8,foam:0.55})`. Supply any of the eight card parameters. Values can vary continuously within their ranges, without rounding to slider steps. Create with reflection above zero if you intend to animate reflection. Constructing with zero omits the mirror entirely.

## Single surfaces

Use the **pack** command with the selected water ID. The stock player cannot render this material. Never paste bundled engine code. Author only your own entry.

```js
const lake=Assets.make('alpine-lake',seed,{swell:0.025,ripples:0.35});
lake.userData.fit({width,length,level});
lake.userData.configure({sun:[-1,0.4,-1],heading:25});
scene.add(lake);
// Inside the fixed update
lake.userData.update(tick);
// Optional for an endless sheet. Also call at initial placement.
lake.userData.follow(camera.position.x,camera.position.z);
```

```sh
node assets/cli.js pack evidence/entry.js evidence/B alpine-lake
```

The default horizontal footprint is 8 by 6. For large worlds call fit with the desired coverage. This separates patch size from texture scale. Start with default units. A 1000 by 1000 patch uses about 18 world coordinates per water unit. Using 125 would make a 20-unit foam band and 225-unit clarity, washing out a shallow lake. Keep Y scale 1. No parent rotation. Use one sheet per elevation. No CPU displacement, manual reflection pass or terrain callback. Opaque terrain writes depth. Its intersection drives animated contact foam and colour absorption. Use the directional light vector pointing toward the sun. Heading is degrees from +X toward +Z.

Call configure with units equal to the number of world coordinates per water unit. This scales wave height, wavelength, clarity and foam width together. Choose a wavelength of at least four mesh cells for visible swells on a 128 by 96 grid. Wavelength defaults to 2.8 water units for alpine-lake. Smaller ripples use the fragment shader. Additional configure keys include wavelength, foamWidth, flow (water units/sec), glint (gain), sunlight (#rrggbb). Update from absolute 60 Hz ticks. Reflection 0 skips the extra pass. Resolution sets its linear fraction. See card for exact override ranges. Dispose both mesh geometry and material when retired.

### Reflection budget

For clear shallows, try lake.userData.configure({refraction:0.035}). Range 0 to 0.15. The optional screen-space effect bends the opaque view under a ripple, with a depth check to limit bleeding near foreground objects. It can miss objects outside the viewport. Zero (default) avoids the extra colour copy. Set at creation. Toggling across zero requires a material rebuild.

Set object.userData.skipReflection=true to omit a whole subtree, such as small grass or a screen effect. Other water surfaces are automatically omitted from each mirror. Banks still reflect.

Full motion is the default. When rendering the mirrored scene takes too much CPU, try lake.userData.configure({reflectionEvery:3}) once. The range is 1 to 6 simulation ticks between captures. The water, normals, highlights, and foam still move every frame. A saved view-projection matrix anchors the last reflection to the moving surface. A moving object can lag, distant reflections can slide and a sharp camera turn can stretch an edge. Call lake.userData.refreshReflection() on cuts, teleports or paused scene changes. Rewinding the simulation clock and changing the reflection mask force a refresh. Budget for peak frames as well as median cost. Measure with the intended camera motion. Use 1 for exact comparison frames.

Diagnose before retuning. Call lake.userData.inspect('reflection') to show the raw reflected scene. Other modes are 'depth' (absorption), 'foam', 'normal', and 'beauty' (default). A distant fogged skyline can be faint. Fly near a bank with tall trees. An object directly under a high camera may have its reflected image outside the view. Use a small low-angle test with a bright marker close above the surface. Restore beauty for the final result. For floating props, heightAt(x,z,tick) on userData returns the analytic world height, independent of camera snapping.

For dense scenes, leave tiny details out of the reflection pass. Enable layer 1 on the main camera with camera.layers.enable(1), place detail meshes on that layer with detail.layers.set(1), then call lake.userData.reflectionLayers(camera,1) once. The last argument is a bit mask. 1 includes layer 0 only. 3 includes both. Keep lights and large silhouettes on layer 0. Reflection resolution changes GPU pixel cost, while fewer reflected objects reduce CPU draw setup. Set configure({reflectionTint:'#96bbda'}) to colour-filter a bright sky reflection. White is neutral.

### Rivers and boats

The river-ribbon preset follows a curved centerline. Instead of fit/follow, call river.userData.setCourse([[x,z,fullWidth], ...]) once. Use 2 to 128 nonrepeating points in downstream order. Set river.position.y to the desired level. Keep scale at 1. Use gentle bends with a radius larger than the width. The mesh is a level strip. Its sampled flow follows the local tangent. Call river.userData.banks() after setCourse for a sloped bed and rising shores. Supply any of {bed,wet,sand,grass} as hex colours and {height,depth,margin,roughness} as numbers. Defaults are 0.65 above surface, 0.8 deep, 2.5 beyond the edge, 0.22 terrain variation. The still water line is 43% of full width from center. Leave room for the outer margin on bends. Calling setCourse again removes generated banks. To use your own terrain instead call banks(false). Keep other ground below the bed.

* river.userData.sampleCourse(x,z) returns inside, along, across, width, bankDistance, dx, dz. Distances are in world units. Bank distance is positive toward the middle and negative beyond either side. inside requires BOTH lateral containment in the full strip AND containment between end caps. pastStart and pastEnd separately test end caps. The downstream tangent is [dx,dz]. Positive across points along [-dz,dx]. Zero is the center. along runs from 0 to courseLength() in world units.
* river.userData.courseAt(along,across=0) returns world x,z and the same fields. Use to place props, gates and start points directly. Both samplers accept a reusable output object last.
* river.userData.constrain(x,z,radius=0) returns corrected world x,z and clamped (boolean) for any proposed position, even outside. Use the returned position directly. No need to infer the bank normal. Reserves radius from the nominal waterline with banks or the strip edge otherwise. Clamps at ends. Caller owns velocity, scoring and restart.
* water.userData.flowAt(x,z) returns a Three Vector3 velocity in world units per second. On river-ribbon it is zero outside. Set configure({flow:0.5}) for a gentle downstream current. Heading applies only on flat sheets.
* water.userData.heightAt(x,z,tick) works on both rivers and lakes. Use it for decorative buoyancy. The gameplay clock retains control of motion.
* **Moving craft** use water.userData.floatAt(object,x,z,tick,{yaw,lift,radius}) every tick after movement. Pass current world coordinates. Use a root object, yaw in radians, positive lift above the surface, and an optional positive sampling radius for averaging the slope.
* **Stationary props** use water.userData.float(object,tick,yaw,lift,radius). This keeps the existing x,z untouched. To do your own rotation, use normalAt(x,z,tick,radius) for a unit up vector.
* river.userData.bankAt(along,side,fraction) returns a world point on the generated bank triangles. Call banks() first. Use side -1 or 1 along the across axis. Fraction 0 is the waterline, 1 the far edge. Plant reeds around 0.05, trees around 0.6. Placement stays on the triangles around bends. **Place any floodplain below the deepest part of the riverbed** or the entire river can look like contact foam.
* Pack boat-wake alongside the water. Add it as a separate group at world origin, no parent motion. Call wake.userData.follow(x,z,tick,water) each tick at the stern position after water.userData.update(tick). follow calls wake.userData.update(tick) itself. It samples the surface and remembers a bounded trail. Use wake.userData.reset() when restarting. Controls and dimensions are in the asset card. The optional wake follows movement in any direction.

## Impacts and diving

For an underwater collision or a diving character, compare the previous and current positions with the animated surface. Trigger a splash once on the crossing. Test submerged obstacles separately from the visual effect.

**Interaction.** Pack water-splash alongside the surface. Create a small pool with Assets.make('water-splash',seed), add each instance directly to the scene and call splash.userData.reset() to hide the looping example. On contact call splash.userData.burst(x,z,tick,lake) once. This samples the current height and fires the surface impact for you. On every tick call splash.userData.update(tick). To release all splashes call reset on each and lake.userData.clearImpacts(). For just a small ring use lake.userData.impact(x,z,tick,strength) with strength from 0 to 3. A surface retains the four newest impulses for three seconds.

Ripples affect the surface normal. They leave heightAt unchanged. To repeat a sequence, call clearImpacts() and replay its events.

**Diving.** Add underwater-haze at the scene root. Call lake.userData.underside() once for the view up through ripples. Call haze.userData.follow(camera,lake) before the first draw. Each tick after moving the camera, call haze.userData.update(tick) then haze.userData.follow(camera,lake). You may pass a numeric level instead of the water group. It fades in below the waterline, with stronger absorption for distant opaque objects. The underside is an approximation of the bright cone seen looking upward, with no second reflection pass. See assets/examples/immersion.js for a two-pool example. For a dappled floor, rotate a sun-pool about X by -Math.PI/2.

**Reefs.** Pack coral-garden to add a patch of branching corals, seagrass and sponges. Make it with Assets.make('coral-garden',seed), set its x,z, add to the scene, then call reef.userData.plant(setting.userData.groundAt). The setting provides groundAt. Its surface provides heightAt for waves. Options include width, depth, colonies and growth. Use Assets.snap('coral-garden',options) for random numeric controls before make, since pack warnings cover literals only. Daylit ocean and beach settings include animated light on the bed. Place patches along the edges of a swim route so the centers stay clear.

**Interaction proof.** Hidden effects only appear in the probe when in use. Pass --inputs with a JSON file of keyboard or mouse actions, --tick for the active moment and --visible --require underwater-haze or water-splash. See USE.md. Test the return above water separately.

A waterscape accepts update(tick,player.group.position) to add shallow
footstep ripples. For a raw surface use surface.userData.footsteps(position,tick)
after update(tick). This uses the existing impact pool and leaves buoyancy
unchanged. Use clearImpacts() on restart.

## Trading and port scenes

Start with studio init DIR voyage. Studio.voyage({title:'Copper Coast',ports:['Vale','Cape'],goods:['Spices','Linen']}) runs a route in listed order. Use the voyage template so open-ocean and boat-wake are included. Select Trade to load goods with a higher price at the next stop. Space boards along the pier, arrows steer and Space lands near the destination. R resets the voyage. A delivered profit counts toward the gold target.

For custom world games Studio.sailingShip({flag:'#952830',seed:7}) returns a group facing -Z with its waterline at local y=0. Use group.userData.sails(true) at sea. Studio.harbor({seed:7}) returns a quay, breakwater and distant buildings. Place a landscape:false village at the origin and water at -1.35. The pier runs along x=0 from z=26 to 46. Studio.inReach(point,a,b,radius) checks a whole segment in XZ, useful for platforms, ladders or boarding.

Studio.exchange(ports,goods,capacity=8) supplies price(portIndex,itemIndex), gold, cargo, used(), reset() and trade(portIndex,itemIndex,signedAmount). Positive buys and negative sells. Failed trades return false without changing state.

Open ocean refines the grid when fitting short waves. Call water.userData.surfaceAt(x,z,tick) for actual triangle height, heightAt for continuous height and surfaceInfo() for grid spacing and crestLimit. Keep dry areas above crestLimit. Use inspect('depth'), inspect('normal'), inspect('foam') or inspect('reflection') to isolate artifacts and inspect('beauty') to return.

## Compose a voyage with custom rules

Use editable SOURCE NEW_DIR to copy a matching game.json project to JavaScript. Keep the original description for the editor and undo. Add setup to the existing options. Keep the original saveIdentity for compatible slots and choose a new schema when adding required state.

    Studio.voyage({setup({parts,ledger,ship}){
      parts.use('goal',{initial:{arrived:false},validate:s=>typeof s?.arrived==='boolean',
        event({state},{type,data}){
          if(type==='mode' && data.from==='sea' && data.to==='port')state.arrived=true
        }})
    }})

Use Studio.mountVoyage(ctx,options) inside Studio.start for a custom wrapper. Supply open-ocean and boat-wake and player controls. Replace hud, marketView, steer, follow, route, canBoard, canLand, createShip or createPort selectively. Defaults are Studio.voyageHUD, voyageMarket, sail, voyageCamera, cyclic port order, quay and destination checks, sailingShip and harbor. The default shop and HUD work together. Use Studio.exchange for independent markets.

Studio.systems(seed,context) runs components in registration order. A step receives (api,dt,input,tick). Read api.state afresh after reset or restore. Use api.random() and api.emit(type,data). Events emitted during event handlers are delivered next tick. Store JSON data and validate each state shape. snapshot and restore retain stream position and pending events. Call dispose on removal. Coordinates are metres, Y up, forward along negative Z at heading zero.

## Harbor laboratory and material families

Use init DIR harborlab, then preview DIR. Select original, rich or light. Apply restarts the same seeded camera. Compare the same view and backend. WebGL 2 omits the WebGPU postprocessing passes. Rich uses 256 pixel maps with normal and roughness detail. Light uses 128 pixel color maps and a smaller render target. GPU timing needs timestamp queries. An unmeasured result is not zero.

Studio.materialLibrary({seed:42,age:.6,salt:.3,moisture:.2,damage:.1}) caches shared materials. Values are 0 to 1. Use library.get('oak') on a UV mesh or pass materials:library to Studio.sailingShip or Studio.harbor. Studio.materialFamilies lists names. Dispose the library only after retiring all consumers. The normal comes from wrapped height differences. Dominant face projection avoids stretching on flat walls but changes direction across corners. Check a close view for seams. Use environment:{preset:'twilight-harbor'} with Studio.voyage. Other presets are tropical-noon and storm-squall. For independent scenes use Studio.environment(ctx,options) before the cinematic pass, then step(tick,Assets.sound). Keep one climate per scene.

## Continuous archipelagos

Use Studio.voyage({layout:true}) with open-ocean and boat-wake. Sail forward from the first of the two default ports, dock, explore, then board and sail back. M enlarges the chart. Custom layout entries use {x,z,angle,radius} in metres and radians. Local +Z points out to sea. Space operates the nearest dock. Keep port footprints separate and navigable. The chart and berth checks use Studio.archipelago(ports,layout). Docking is a short transition within the ring. The finite ocean and rectangular shore collision are approximate. Each region keeps both detail levels in memory. Studio.regions uses projected radius and hysteresis to switch visibility.

Run init DIR props and preview DIR for adjustable seeded prop families and batch counts. Studio.scenery([{kind:'palm',id:'tree',x:4,z:2,solid:true}],{seed:42,wind:.6}) returns group, sockets, coarse solids, update(tick) and dispose(). Use Studio.propKinds for names. Solids are simple proxies and do not conform to hollow props. Supply exact bounds for gameplay. Large distributed batches can defeat frustum culling. Group nearby props by region.

## Broadside combat, duels and cosmetic effects

Studio.navalCombat({range:120,reload:2}) exposes fire(ship,targets,side), shots, step(dt,targets), pose(mesh,target,level) and reset(). Give vessels distinct id, x, y, z, yaw in radians, hp and radius. Heading zero faces negative Z. Side 1 fires to starboard and -1 to port. Call step with all vessels and cover spheres before moving them. Optional vx and vz describe velocity in metres per second. The first impact consumes a projectile. Sinking emits loot once. Reset vessel state separately. For arbitrary launchers use Studio.projectiles({water:0}) and fire({origin,target,speed,owner}). Handle splash by calling a pooled water-splash burst with the event x and z and current tick.

Studio.duelist({patrol:[{x:0,z:4}]}) accepts step(dt,{player,guard,facing,contact}) where player is the position and contact is playerRig.melee.contact. State exposes hp, health, event, phase and flash. Studio.combatMarker({max:3}) supplies group and update(state,camera). Studio.bursts({seed:42}) supplies group, emit(kind,position,count), step(dt) and dispose(). Use flash, smoke, splinters, sparks, dust, fire, magic, splash, slash or debris. Author scoring in simulation code. Pooled effects can drop particles at capacity.

Studio.shotView({capacity:128,radius:.14}) creates one instanced mesh. Add its group to the scene once, then call update(pool.shots) after stepping the projectile simulation. Pass each impact to Studio.feedback and supply the desired burst and caption handlers. Dispose the view at teardown. A visual capacity limit never removes simulated projectiles.

Voyage blends between the projected region levels over 24 ticks. Custom Studio.regions calls accept blendTicks from 0 to 600, defaulting to an immediate switch. The blend draws both levels briefly. Budget for that peak and keep important collision and state separate from detail meshes.

Optional duelist settings guardReduction and parryWindow control defense. The defaults are full guard reduction and no timed parry. With guardReduction .75 and parryWindow .12, a held facing guard takes a quarter point of damage while a guard raised in the last .12 seconds negates the hit and emits parry. Use fractional health displays when enabling chip damage.

## Continuing a voyage

Use Studio.voyage(options) by itself. Inside Studio.start return Studio.mountVoyage(ctx,options) instead. Use setup({parts,order,ledger,story,settlement}) to extend the running template. Supply createExchange, docking, transitionCamera, steer, follow, marketView or hud to replace a single behavior. The defaults are Studio.exchange, Studio.voyageDock, Studio.voyageTransition, Studio.sail, Studio.voyageCamera, Studio.voyageMarket and Studio.voyageHUD. onMode receives from, mode, port, ship, hero and ui. The mode, buy, sell and dock events reach parts. Save at sea or in town. Legacy port saves resume at the pier.

Chart landmarks and routes use one layout in both game.json and JavaScript. For ports named Bay and Cape use the following object as layout. The ports array follows project order. Each route references existing ports or landmarks. The map draws the current walker or ship. Settlements retain their own villagers. Use settlement(index) for the corresponding village. Keep state independent of render visibility.

~~~json
{"ports":[{"x":0,"z":0},{"x":0,"z":260,"angle":3.14159265}],"landmarks":[{"id":"Beacon","x":55,"z":145}],"routes":[["Bay","Beacon","Cape"]]}
~~~

Use battle.salvo(ship,targets,side,count,spacing) on a Studio.navalCombat instance. Count defaults to four. The whole salvo must fit and intercept at the given speed. A refused shot consumes no reload. Call battle.poseWreck(mesh,id,level) to place a separate wreck, then battle.salvage(id) when collected. Register parts.track('battle',battle) and save each ship separately with parts.entity. Use stable vessel IDs. Advance all shots before moving targets. Register a duel the same way.

Studio.swordTrail({samples:10}) follows player.bladeTip. Add trail.group to the scene root, call trail.update(player) immediately after player.step and dispose it at shutdown. The ribbon brightens on melee.contact. Use the same climate settings.wind for scenery.update(tick,wind), ship.userData.wind(tick,wind) and Studio.bursts({wind}). Harborlab accepts pixels=1080p for fixed internal resolution and pose=route for a moving camera.

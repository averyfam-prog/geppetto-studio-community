# Procedural Worlds

For a first scene, try `discover alpine-pass --example --thumbnail`. Place one actor and check its route to a landmark. Use [environment tools](ENVIRONMENT.md) for weather and [sockets](CHARACTERS.md) for attachments.

## Controls and handling

Studio.start options default to WASD, arrows, R and touch. Keep the player in manual control without route assistance or centering. Read KeyW/KeyS for go/brake, KeyA/KeyD for left/right, KeyR for reset. Hold the canvas to go and drag to steer. Touch reveals Brake and Restart. Override with a second argument such as `{controls:{preset:'boat',bindings:{go:['Space']},touch:false}}`. Use controls:false for raw codes. See [controls](CONTROLS.md).

Flight preset — pass `{controls:{preset:'flight'}}` to Studio.start. Up/down or E/Q become KeyE/KeyQ for climb/dive. W/S keep throttle/brake. Create `const pilot=Studio.flight()` once. After setting speed, call `pilot.step(state,keys,dt,{floor:(x,z)=>w.groundAt(x,z)+9})`. Mutates x,y,z,yaw and supplies bank,pitch,vy,steer,yawRate. Three.js -Z nose, YXZ rotation. Call pilot.reset() on restart.

Flight camera example inside Studio.start after mounting the world. Keep one controller and camera per scene. The state object holds vertical speed. The second camera argument is a heading vector.

```js
const ship={x:0,y:120,z:0,yaw:0,speed:0};
const pilot=Studio.flight(),follow=Studio.chase(camera,{distance:32,height:12,lead:4});
return (dt,keys,tick)=>{
  ship.speed=keys.has('KeyW')?20:0;
  pilot.step(ship,keys,dt,{floor:(x,z)=>w.groundAt(x,z)+9});
  follow(ship,{dx:-Math.sin(ship.yaw),dz:-Math.cos(ship.yaw)},dt);
  w.update(tick,camera.position);
};
```

Boat preset — create `const helm=Studio.boat()` and `const follow=Studio.chase(camera)` once. Use `s.yaw=helm.step(s.yaw,steer,dt)` with right positive from -Z. `const p=helm.pose(s.yaw)` gives dx,dz for motion and wake, meshYaw for floatAt on a -Z bow. Call follow(s,p,dt) each tick. On restart use helm.reset() and follow(s,p,dt,true).

Use the **world** command in this kit, not pack. Pass your entry file, a fresh folder and any extra asset IDs, for example

```sh
node assets/cli.js world evidence/entry.js evidence/first boat-wake
```

The optional last argument `--next` chooses a fresh numbered sibling if that folder exists. Read the returned directory, kit, engineSHA256 and warnings. For a list of available constructors run `node assets/cli.js api` in the kit. For custom geometry use new Studio.THREE.BufferAttribute(new Float32Array(vertices),3) or new Studio.THREE.Float32BufferAttribute(vertices,3). The full Three.js module is unavailable. A failed startup reports its stack in report.errors and on screen. If the page stalls, use a bounded timeout on each browser call.

```js
Studio.start(({scene,camera,seed})=>{
  const world=Assets.world("swiss-alps",seed,{mood:"daylight"});
  const w=world.userData;
  w.mount(scene,camera); // adds the world, fog, sky, lights, water and streaming scenery
  w.frame(camera); // optional inspection view, replace with your camera
  return (dt,keys,tick)=>{
    // update gameplay and camera first
    w.update(tick,camera.position);
  };
});
```

Y up. World coordinates in metres. Start near w.start, an {x,y,z,dx,dz,s} pose looking downstream in the -Z direction. This pose describes the viewer. Choose the player height yourself. Ticks are absolute 60 Hz. Call w.update(0,camera.position) after your initial placement too. Avoid adding another fog, terrain, sky, water or lights. Keep w at the origin. Call w.dispose() on retirement. The same world works after reset.

- swiss-alps has broad lakes, snowy ridges and towers. Tile size 112. Start altitude 70. Terrain can rise above 260. Keep the camera near the terrain, below about two tile heights above the local ground. Use w.groundAt for collision and water level 0.
- old-forest has an amber footpath, boughs, a stream and standing stones. Tile size 32. w.routeAt(s) follows the walkable path. Trees are decorative. Plan your own collision if required.
- river-country has a winding river, groves and riverside hamlets. Tile size 56. Downstream is negative Z. Water surface group w.water has userData.floatAt, heightAt and impact. Use WATER.md for optional boat-wake and water-splash. Wave heights are cosmetic.

## Queries on w

- w.groundAt(x,z) samples the visible triangles even outside loaded tiles. Negative underwater. w.sample(x,z) returns height, bankDistance, slope, trail and biome. w.bankDistance(x,z) is negative within the channel and positive on land.
- w.riverAt(s,offset=0) gives {x,y:0,z:-s,dx,dz,s,halfWidth}. s is downstream progress in metres along -Z, not arc length. dx,dz is the unit downstream vector. offset shifts world X directly. Use a buffer of several metres from banks. w.routeAt(s,offset=0) is identical except in old-forest, where it follows the path at ground height.
- w.landmark(i) for integer i returns {x,y,z,s,index,kind,side} at a tower, hamlet or standing stone. Index 0 is ahead of the start. The marker point is on land at the structure centre. Place interactive objects beside it. Scenery has no collision. w.tile is tile width. w.stats has active, built, retired, near, swaps, trees.
- Options are mood (daylight, dawn, overcast, moonlight), clouds 0..1, density 0..2 for trees, radius 3..7 tiles (default 5), horizon 0..7 tiles, reflectionEvery 1..6 ticks (default 3), landmarks and tributaries booleans and clearings. Mood and seed are fixed at construction. Use w.water.userData.refreshReflection() on camera cuts.
- w.viewDistance is (radius + horizon) times tile size, with fog near the limit. The outer horizon uses coarse scenery without props. Defaults are 4 extra tiles for mountains, 2 for rivers and 0 for forest. Ground queries describe the detailed grid at all distances. Use small local game coordinates. Tiles stream without a designed edge. This version does not rebase at extreme distances. Keep game code and HUD yours.
- w.treesNear(x,z,radius) returns nearby tree centres nearest first within up to two tiles, including distance, x,y,z, size (height) and approximate trunkRadius. For walking try a 2 m query around the proposed step and check distance against trunkRadius plus player radius. This also works on a plan outside the current view. The library imposes no collision response.
- In Studio.start the destructured random is already seeded. Call random() to get a number. To create an independent function use const next=Studio.random(seed) then next().

## Route planning

Follow a winding path in an NPC or pre-game demo only by aiming a few metres ahead, then leave the path near your goal. For example, use `const p=w.nearestRoute(x,z), aim=w.advance(p.s,5)`. The nearest local route pose includes distance and signed perpendicular offset (positive on the right). It searches within one tile upstream and downstream. Advance returns a new route pose after approximately the given horizontal travel in metres, accounting for bends. Negative metres go upstream. Use up to 64 tiles per call. Both work in a worldPlan.

For structures use w.structures(i). Each entry gives kind, x,y,z and horizontal half extents rx,rz for a cottage, pier, watchtower or standing stone. The boxes are conservative for cylindrical walls and exclude roofs. They describe the layout even if you disable built-in landmarks.

For walking, w.sweepTrees(a,b,radius=0.35) tests a circle moving between two {x,z} points against trunks, including trees near tile boundaries. Returns null or the first {t,x,z,nx,nz,tree} contact with fractional travel t and an outward unit normal. A player inside a tree can move away. This is a 2D query up to two tiles long. Try a shorter step along the tangent or let the player back out. Avoid trapping the player between an invisible path boundary and a solid trunk.

Plan before rendering with `const plan=Assets.worldPlan(id,seed,options)`. This is CPU-only and allocates no tiles, lights or render passes. All terrain and route queries, start pose and `plan.sites(firstIndex,count)` are available immediately. Calculate your own site coordinates and pass clearings to `Assets.world` with the same preset, seed and terrain options. Use sites for a finite selection, rather than looping until null. A navigation beacon can use a MeshBasicMaterial with fog:false. Keep real terrain occlusion unless intentionally showing a HUD indicator.

- w.profile(a,b) takes two {x,y,z} points up to 1024 tiles apart and returns {max,minClearance,at,peak}. It checks **all** triangle crossings and the water plane. max is highest ground or water along the line. minClearance is the smallest vertical gap from the slanted segment to ground or water. Negative means blocked. at and peak are fractions along the segment. Test each segment, not just its endpoints. Leave extra room for scenery, steering, camera and wings. To follow a valley, start from closely spaced routeAt(s) points. The tangent at spawn does not predict a winding river hundreds of metres ahead.
- Built-in landmarks reserve their sites. To keep vegetation and decorative stones out of extra areas pass clearings as an array of up to 64 [x,z,radius] circles in the options object. Clearings do not change terrain. Set landmarks:false to supply your own.
- Landmark indices extend indefinitely in both directions. Choose a finite subset, e.g. indices 0,1,2. They are 48 m apart in the forest and 2.2 tiles apart elsewhere. The forest has standing-stone sites. Every third non-forest site, starting with 0, is a watchtower. The others are hamlets.
- In river-country each landmark has a pier. **w.landing(i)** returns {x,y:0,z,s,side,edge,bankX,deckY,index}. Target x,z for a boat waiting just off the pier. edge is the X coordinate of the tip, bankX the shore. The pier extends from the bank to edge. Avoid sailing through the posts. Side is +1 on the right when facing downstream, -1 on the left. Use a generous interaction radius.
- w.tributaryAt(i,fraction) samples the left feeder at integer index i. Fraction 0 is the mouth, 1 the headwater pool. Returns {x,y:0,z,s,index,fraction,halfWidth}. These are level inlet channels, no simulated downhill flow. Set tributaries:false to disable, in which case this returns null.

For interaction tests in inspect mode call studioStep(1) before reading state assigned inside update. Keep a key down across a step, then release it. A press and release with no step between will cancel out. Test the actual controls. Four-file packs run directly by opening index.html in the pinned Chromium. A file URL ending in index.html?inspect&seed=42 works. Record both sceneSHA256 and engineSHA256 from the pack result to identify the game and toolkit.

## Place your own objects

Use `plan.scatterTile(cx,cz,rules)` or the same method on w. cx and cz are signed integers obtained with Math.floor(coordinate / w.tile). Every point has id, x, y, z, biome and slope. y is ground height. Use y=0 for a floating object. Points are candidates, so a tile may be empty. Use sites and routeAt for guaranteed goals.

- salt (integer 0..65535) separates populations. Save collected IDs with the preset, seed, salt and rules. Placement is independent of discovery order.
- attempts (1..128, default 16) sets the number of candidates per tile. spacing (0..tile) applies between accepted points across tile boundaries. Use identical rules on every tile. High spacing and restrictive filters may leave very few points.
- biomes is a list from water, shore, trail, meadow, forest, rock and snow. Use minHeight, maxHeight and maxSlope for grade and altitude. trunkGap is the minimum gap from approximate trunk edges in metres, disabled by default. Landmark reserves and custom clearings are excluded unless includeSites is true.

Register a tile callback after setting your initial camera. It runs immediately for the current square and then for new tiles after crossings. The radius may be 0 through the detailed world radius. Keep the callback cheap. Return a function to release the tile's objects. Dispose shared geometry and materials only after all users have retired. Call the returned unsubscribe function when ending a layer. World disposal also invokes it.

```js
const stop=w.onTiles(1,(cx,cz)=>{
  const group=new Studio.THREE.Group();
  const rules={salt:7, attempts:24, spacing:3, minHeight:0.5, trunkGap:1};
  for(const p of w.scatterTile(cx,cz,rules)){
    const marker=new Studio.THREE.Mesh(sharedGeometry,sharedMaterial);
    marker.position.set(p.x,p.y+1,p.z);
    marker.userData.id=p.id;
    group.add(marker);
  }
  scene.add(group);
  return ()=>{
    group.removeFromParent();
    group.children.forEach(mesh=>mesh.dispose());
  };
});
```

## Choose and share a view

Run `node assets/cli.js atlas fresh-folder`. Open index.html. Choose the landscape, light and seed, then tune clouds, tree density and the distant horizon. Click the map at the desired downstream distance, jump between sites or follow the route. Copy prompt pauses at the nearest whole metre. View or restore prompt accepts that sentence again. The prompt captures the initial view, not motion, elapsed time or game state.

Run `node assets/cli.js landscape "Use Old Forest, dawn, seed 42, 48% clouds, 100% trees, horizon 0, start 27 m."` to print the corresponding entry. Pack it with the world command. A game can keep the seed and options and use `w.routeAt(27)` for placement. `w.frame(camera,27)` matches the inspection camera. Start is signed downstream progress in metres. The Atlas limits this to ±100000.

For playthrough evidence, inspect player state through a read-only getter. Drive keys across studioStep calls and save studioTrace().inputs if helpful. Label tests using warps or modified state separately. Test a complete run from spawn before claiming a game is winnable.

## Isometric maps and picking

Select Isometric in the World Atlas camera menu to survey terrain. Switching mode reopens the view at the nearest whole metre. Copied prompts preserve the projection. The landscape command understands the optional ending `, isometric.` after the distance.

See assets/examples/map.js. Use `Studio.start(({scene,camera,seed})=>{ /* build, return update */ },{orthographic:true})`. After w.mount(scene,camera) use `const focus=w.mapView(camera,x,z,width)` instead of w.frame. Call `w.update(0,focus)` immediately and then `w.update(tick,focus)` every step. **Use the focus** for streaming, not the distant camera position. Width is horizontal span in metres up to radius*tile. Optional last two arguments are bearing (default 45 degrees from +Z toward +X) and elevation above horizontal (default 35.264 degrees for true isometric, range 20 to 90). Call again when panning or zooming, replacing focus.

To choose a target use the actual canvas rectangle including letterboxing. `const r=document.querySelector('canvas').getBoundingClientRect(); const p=w.pick(camera,(event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height);` Returns null outside, or {x,y,z,water} for ground or level water. It ignores units, buildings and trees. Unit selection can use screen coordinates via new Studio.THREE.Vector3(x,y,z).project(camera). Queue orders for processing on a tick. Test with real mouse events. Studio's keyboard trace doesn't record pointer input.

For a dry playable area beside the river inspect w.riverAt(s) before choosing a bank. Try density 0.2 and clearings, landmarks:false for custom buildings, w.sample for slope and wet ground, w.groundAt for height at each step. Avoid routing units through water or off the map. An orthographic width of 1.3 tiles and a focus about half a tile inland makes a compact survey view.

## Browser test notes

For a fresh browser load of a packed player use `python -B assets/route.py <folder> --seconds 5 --localhost`. It serves the player on a temporary loopback port with caching disabled. Inspect pictureMs, controlMs and the navigation diagnostics in the evidence report. Operating system and driver caches can still be warm. Omit --localhost to measure the offline player directly. Use a full minute for route timing.

The Studio test interpreter includes websockets and Pillow. Use preflight.browser and its connection arguments. For a page connection pass max_size=16000000 to websockets.sync.client.connect because a PNG capture can exceed 1 MiB. Use a receive timeout on every call. If opening the control websocket yourself, DevToolsActivePort gives the port on the first line and the browser path on the second. Avoid persistent HTTP servers.

For long-run memory checks, pack assets/examples/traverse.js with the world command and run `python -B assets/stream_probe.py <folder> --tiles 360`. Use the Studio Python interpreter. This accelerated test runs separate from `assets/route.py` real-time timing. Dispose every retired mesh even when sharing its material. Geometry disposal alone can retain the object in the WebGPU renderer.

## Combining JavaScript world components

Run `capabilities pirate trading duel HUD naval` or ask studio_capabilities before rebuilding a feature. Studio.exchange supplies prices, cargo and gold. Studio.encounter supplies the duel state machine. Studio.hud displays status bars. These work inside Studio.start. Studio.quest and Studio.voyage start their own loops. A missing search result means coverage is unknown.

For a JavaScript world, list sibling files in studio.json with `"modules":["world.js","ui.js"]`. Use static relative imports with extensions, for example `import {mount} from './world.js'` in entry.js. Use 1 to 64 lowercase filenames starting with a letter, with digits, underscores or hyphens. The combined limit including entry.js is 2 MiB. Linked files, npm packages and outside imports are unsupported. Use `focus DIR --file=world.js --lines=1-4` or studio_focus with file and lines. Preview watches listed files. Keep the original sources alongside the playable export.

## Journal, conditions, factions and residents

Use the parts supplied by Voyage setup, or create Studio.systems(seed) and call parts.step(dt,input,tick). Register one journal per distinct id. Plain data in parts.snapshot() travels with a compatible save. Use a distinct save schema for changed requirements.

    const book=Studio.journal(parts,{nodes:{inn:[
      {when:{needs:{key:1}},text:'The vault is east.'},
      {text:'Take the chart?',choices:[{label:'Accept',items:{key:1},once:'chart',note:'Found the key'}]}
    ]},rules:{rescued:{once:'rescue',standing:{crew:1},flags:{safe:true},objectives:{rescue:'done'}}}})
    const panel=book.bind(actions,Studio.ui(actions))
    panel.talk('inn')

Select the first matching line with book.read(name). Use book.choose(name,index) or the bound UI. Named actions must be registered in the same order for replay. Positive and negative item changes are atomic. Use book.apply({ending:'Home'}) for an ending or parts.emit('rescued') to trigger the rule. Studio.interactions() registers labelled sites with add(id,{x,z,radius,activate}) and activates the nearest enabled site.

Studio.resident(parts,'worker',{routine:'patrol',route:[{x:3,z:8},{x:4,z:2}]}) returns a handle. Use state.x, state.z and state.yaw for the visible rig. Use move for collision and watch for player coordinates. Pass hostile to switch between pursuit and attack. Routines include idle, wander, follow, flee, guard, investigate (set state.goal), trade and return. Use interval up to 30 for distant residents. Studio.wildlife({kind:'seabirds',count:12,height:8}) provides group, update(tick) and dispose. Fish, insects and rabbits use lowercase names and explicit heights.

## Persistent gameplay

Use parts.entity('hull',{hp:8},{bind:state=>bar.value=state.hp}) to reserve a stable ID and refresh a view after restore. Supply validate for project-specific limits. Put only JSON values in state. For a component implementing snapshot, restore, validate and reset use parts.track('guard',guard). All tracked components hydrate before restored callbacks run. An incompatible component version is rejected. Keep IDs and versions stable for compatible saves and bump saveSchemaVersion for incompatible changes.

Add quest to a Voyage game.json to enable Talk, Journal and Inventory. Each node holds ordered variants. The first matching condition wins. Give each choice a distinct label. Conditions accept needs, standing, flags and objectives. Effects update items, standing, flags, objectives, note and ending. The once field is a unique reward identifier. Use next to continue at another node. A buy, sell or dock event can trigger a rule. JavaScript projects can also call story.apply or parts.emit from setup and systems.

~~~json
{"start":"inn","nodes":{"inn":[{"when":{"flags":{"found":true}},"text":"Follow the beacon."},{"text":"Search the quay?","choices":[{"label":"Search","items":{"key":1},"once":"key","flags":{"found":true},"objectives":{"chart":"open"}}]}]},"rules":{"dock":{"when":{"needs":{"key":1}},"once":"arrival","note":"Reached the next quay"}}}
~~~

Studio.harborCrew(parts,{id:'bay',port:'Bay',alarm:input=>false,bind:(role,state)=>{}}) coordinates a fisher, worker, merchant and guard. Supply a unique lowercase id per crew. Use bind to move each local mesh to state.x and state.z with rotation.y equal to negative state.yaw. Roles exchange catch and delivery events. An alarm pauses deliveries and calls the guard. Off-screen port shifts pause. Movement uses local metres with Y up.

Scenery additions include battery, coastal-fort, lighthouse and rowboat. The latter two animate on update. Add the batch to a local parent. Its sockets map stores named attachment positions in that parent space. The props starter previews every Studio.propKinds entry with variation, material and cost controls.

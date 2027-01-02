# Procedural characters

Choose a rig first. Test its forward direction on a short [walk](CONTROLS.md), then attach one item and watch it through a turn. See [world placement](WORLDS.md).

Use `Studio.player` for first- or third-person movement over terrain. Use
`Studio.character` directly for a pose preview or an NPC driven by existing logic.
Both use three.js joints. Organic limbs share a continuous surface across each
elbow or knee with blended rotations near the bend. Both rigs
generate their own joints from proportions. The workshop can estimate these
proportions from sketches and short descriptions. Mesh import is unsupported.

## Adventure and Sculpted humanoids

New Workshop explorers use Adventure. Pick a person under Create →
Examples, open Body → Compare side by side, then try Motion → Run or Duck.
Pause and drag the frame slider to inspect both at the same time. The button
above the preview switches the active mesh between Adventure and Sculpted.
The highlighted label identifies which body will be saved or taken on trail.
Use Body to change shoulders, waist and hips independently. Under Create →
Edit try “broader shoulders and a slimmer waist”. These edits keep Adventure active or upgrade Classic to Sculpted.

Tap Face view in Body to inspect both profiles. Drag to rotate and tap
Full body to restore the previous framing. The mesh selector also offers
Classic for older projects. With Classic active, comparison pairs Classic
with Adventure. The rigs share motion inputs and the frame slider. Stride
and joint positions vary with limb proportions.

Adventure interprets the same measurements with adult proportions, a shaped
nose, cheeks and eye sockets, tapered hair and a field outfit. Its belt,
boots, guards and harness are styling defaults. Optional props follow the
joints. These pieces can overlap during extreme poses or with bulky clothing.
Select a single body for a lighter mobile preview.

For a player in project code, use an explicit character definition.

```js
const hero = Studio.player({character:{
  skeleton:'biped', style:'explorer', meshMode:'adventure',
  shoulders:1.1, waist:.9, hips:1.05, color:'#226a79'
}});
```

Each new measurement ranges from 0.85 to 1.15 and defaults to 1. Definitions
without meshMode retain Classic for compatibility. Robots keep their
existing geometry. The Sculpted generator makes a connected quad
cage, refines positions and weights twice with Catmull-Clark subdivision,
then binds 20,032 body triangles to the existing skeleton with up to four
bone influences per vertex. Accessories and facial accents are separate
meshes and can intersect at extreme settings. Comparison runs both rigs.
Use one character for gameplay or to reduce mobile rendering cost.

## Adventure quadrupeds

Pick Body → Four legs, then choose a fox, wolf, cat, dog or horse. Compare
side by side shows Classic on the left and Adventure on the right. Face view
centers each head. Motion offers Idle, Walk, Trot, Gallop, Sidestep, Stalk
and Leap. Use Try on trail to drive the selected animal.

```js
const companion = Studio.player({character:{
  skeleton:'quadruped', style:'wolf', meshMode:'adventure',
  height:1.3, color:'#68798d', width:1, back:1, reach:1
}});
```

The Adventure surface joins four leg openings to the torso and continues
through the neck, muzzle and tail. Its 27,136 triangles use the existing
two-link leg solver. Hocks are shaped into the silhouette and do not have
independent joint controls. The shoulders, waist and hips adjust the chest,
loin and haunches. Coat markings are painted into the mesh. Eyes, ears and
accessories move with their parent joints. Antlers and long necks use the
horse base. Older animal saves marked Adventure now show the new mesh.
Use Classic to restore the old appearance.

## Character Workshop

Create a fresh workshop project with `node portable/studio.mjs init my-rigs workshop`.
Run `node portable/studio.mjs preview my-rigs` and use Full screen for the editor.
In an extracted kit replace `node portable/studio.mjs` with `./studio` or
`.\studio.cmd`. The template combines the editor and woodland example when
initializing the project. Existing game entries stay independent.

- **Create** fits a sketch or matches a short description. See below.
- **Body** selects a two or four legged rig and its style. Choose colors and adjust height (.65 to
  2.40 m), relative leg length and width. Drag to rotate, pinch to zoom or use
  the zoom buttons. Center restores the viewing angle and scale.
- **Motion** plays three-second samples. Pause, scrub or step a single tick.
  Turn on Skeleton and select a joint to highlight it and read its height.
  These are procedural motion previews. Changing the playback rate does not
  change gameplay speed.
- **Try on trail** runs the current body through the woodland example. Return
  with Workshop. Taller bodies may need to go around the gate.
- **Save** opens Library. Name the character and save a copy. Browser storage
  is specific to the browser profile and origin. Export JSON before changing
  devices, ports or clearing browser data. Import accepts a character definition
  with skeleton, height, legs, width, color and accent. The file contains the
  body only. New shape fields are optional on import. Pass the parsed object as `Studio.player({character:spec})` or
  `Studio.character(spec)`. It contains no mesh, keyframes or trail inputs.
- Use the workshop timeline to review poses. The outer preview dashboard's
  keyboard replay does not record editor changes.


### Create from a drawing or description

Open **Create** in a fresh workshop. Previously initialized projects keep their
own source. Input is processed in the browser. No model, upload or external API
is required. Fit produces an editable character definition using a supported
rig. The Workshop approximates details with a set of modeled parts. It does not
copy the exact pose or generate arbitrary clothing meshes.

- **Concept ↔ Literal** controls how strongly the current drawing influences
  the rig. Select an example or fit a drawing first. At 0% the game styling
  stays intact. Toward 100% the fit emphasizes measured limb thickness, torso
  width, head size and ink color. Adventure removes extra gear in stages.
  Identified clothing and accessories remain. This approximates the drawing
  on the animated rig. It does not trace the original lines or copy the pose.
  Dragging is local. A saved character keeps the percentage and measurements
  without storing the original pixels. New drawings reuse the slider setting.
- **Draw** a single whole figure with space between its feet. Use a front view
  for two legs or a side view for four. Expand gives a bigger pad, ink colors
  and Save PNG. Undo restores the last stroke or crop.
- **Photo** reads PNG, JPEG or WebP up to 16 MB. Prefer high contrast on plain
  paper. Tap Crop and drag around one figure from a sheet. The crop is fitted on
  release. Otherwise tap Fit sketch. The orange line estimates the hip or belly.
  Green dots are sampled ink runs, which may include props or a tail.
- **Ask Geppetto** appears only in a vision-enabled HTTPS preview. Tapping
  sends the current 320 by 240 canvas, including any visible photo background,
  to the library and its LAN vision model. Crop first. The suggested style sets
  the rig family. The model can also suggest visible details and colors. Local measurements supply the proportions. Fit sketch and
  Run tests always use the offline reader. Try on trail plays the current fit.
- **Review** the leg count. Choose 2 legs or 4 legs if automatic fitting fails.
  Slide Hip line to change leg length. Choose a compatible style, then refine
  the body and colors. The size of the drawing cannot establish metric height.
- **Describe** accepts a small English vocabulary. Try “a 150 cm stocky blue
  robot with gold trim and a big head” or “a lean silver wolf with long legs
  and a bushy tail”. The first two supported colors set base and accent. The
  result lists matched traits. Other words are ignored. Keep my current
  proportions starts with the current shape when the skeleton matches.
- **Examples** runs simulated pen strokes through the same pixel reader.
  A preview can bundle saved vision fits for its samples. Selecting one loads
  that fit immediately without uploading anything. Fit sketch restores the
  local result for comparison. Some unpainted explorers get sample colors.
  Run tests compares the proposed family with the expected family. A question
  mark indicates mixed evidence. This is a heuristic warning, not a probability.
  Edit drawing copies a sample to the pad. Test labels are only used for scoring.
- **Edit** changes the active body in place. Try “add a red scarf”, “make the
  hair longer”, “add blue eyes and a smile”, “give her a green hat”, “add a
  mask and cape” or “remove the wings”. Use commas or “and” for separate
  edits. Undo steps back through edits in this session. The offline parser
  supports named colors and six-digit hex. Available parts include glasses,
  beard, backpack, vest, belt, boots, pants, dress, helmet, antenna, walking
  stick, star, antlers, mane, spots and a fluffy tail. Some are body-specific.
  Edits are stored under details on the character. Accessories follow joints
  and can intersect in extreme poses. Select a new example to start over.
- **Save** stores the rig parameters. The source drawing, reference image and
  text are not stored with the rig. Keep a separate copy if needed.

The reader samples a 320 by 240 raster, estimates paper brightness at the edges,
discards dust, fills closed contours and counts separated marks across the lower
body. It follows a gap between the feet upwards to estimate leg length. A
walking stick, cape or heavy shadow can act like an extra limb. A profile with
overlapping feet can look like a biped. Species and physical scale need user input.
For browser checks run `node portable/verify_workshop.mjs`. Run
`node portable/verify_sketch.mjs` to measure jitter, gaps, hidden feet and
overlapping limbs on six repeatable drawings. These synthetic checks do not
estimate performance on real photographs.

## Try both rigs

From a source checkout in PowerShell, use an unused project directory.

```powershell
node portable/studio.mjs init motion village
Copy-Item assets/examples/characters.js motion/entry.js
node portable/studio.mjs test motion
```

In a desktop kit use `./studio` or `.\studio.cmd` in place of `node portable/studio.mjs`.
The example opens on the woodland trail. Press 1 for the explorer, 2 for the
fox or 0 for the comparison loop. W/S move, A/D strafe, Q/E turn, left Shift sprints,
Space jumps, C crouches and R resets. Switching modes starts at the origin.

## Player

```js
// Inside Studio.start, after adding lights and ground.
const player = Studio.player({
  character: {skeleton:'quadruped', height:1.1, legs:1.1, color:'#8798ae'},
  walk:.85, run:4, turn:2.6, jumpHeight:1,
  ground:(x,z)=>0, solids:[{x:0,z:-4,w:3,d:.45,top:.49}]
});
scene.add(player.group);
return (dt,keys)=>{
  player.step(dt,player.input(keys));
  if(keys.has('KeyR')) player.reset();
  player.follow(camera,dt,{snap:keys.has('KeyR')});
};
```

Player axes range from -1 to 1. Positive steer turns right from -Z, positive
right strafes without turning. Diagonal input is normalized. Defaults are walk
1.35 m/s, run 4 m/s and turn 2.6 radians/s. Walk and run accept .01 to 100
with run at least walk. Turn accepts 0 to 20. Crouch overrides sprint and
halves walk speed. Reset restores origin and heading. Movement changes instantly
while the pose eases into changes. Use the returned player.state for grounded,
vertical velocity (vy), floor height and crouched status. Jump triggers on press.
Release before the next jump. A low ceiling keeps the player crouched until clear.

### Arcade equipment

Select a tool in Player mode with the buttons or keys 1–6. Paintball marks surfaces. Water washes nearby paint off the struck mesh. Demolition knocks loose objects away, breaks supports and digs near the ground. With Gravity, tap a loose object to lift it, walk, then tap a target to launch it. Hands drops it. Hammer (5) swings toward a tap or straight ahead with Swing. Hold to repeat. Walk within reach to knock crates away, break supports or dent soil.

~~~js
const gear=Studio.equipment({player,scene,
  presets:{flame:{radius:2},water:{interval:4,radius:2.75},demolition:{force:60}},
  onImpact(spec,hit){
    if(spec.name==='demolition')blast(hit.point,spec.radius,spec.force);
  }
});
gear.select('water');
gear.equip(true);
// After player.step, once per 60 Hz tick
gear.step(aimPoint,triggerHeld,surfaces);
~~~

Hammer uses presets.hammer with reach (0.6–2.5 from the grip), force (1–250), color and interval (24–120 ticks). Call gear.select('hammer') and face the player toward the aim point. The swing checks the shaft and leading edge during the downswing. It calls onImpact at most once per swing. The game decides how to apply force. Switching tools cancels the swing. Contact is approximate near corners.

Ranged equipment presets override paint, water, demolition, gravity or flame. Use interval (3–120 ticks), speed (0.05–32 world units per tick), size (0.01–0.5 visual radius) and color (numeric RGB). Flame, water and demolition use radius (0.1–8). Demolition and gravity pass force (1–250) to game logic. Each shot keeps its settings in flight. Paint uses a rotating ink palette.

The rig handles firing, impacts, paint and washing. Supply onImpact(spec,hit) for game rules such as blast damage or lifting a body. Optional onFire(spec,target) can return true to consume a shot, for example when launching a lifted body. The playground template implements both callbacks. Use a single trigger pulse for Gravity. Reset returns to paint and clears active effects. Call dispose when finished.

### Fire and water

Flame (6) ignites wood within 2 world units of impact by default. Each Water shot lowers every fire within 2.75 units by one level. The last hit puts it out and temporarily protects the wood. Aim at flames or the burning object. Set presets.flame.radius and presets.water.radius independently in Studio.equipment (0.1–8). Try 1 for close, 2 for medium or 4 for wide. Radius uses the nearest point on each bounding box and includes a direct hit. The gap setting separately controls later spread. Fire spreads between nearby bounding boxes, including moving objects. Brick footings, rocks and iron are immune. This is a proximity rule without airflow or occlusion.

~~~js
const fire=Studio.combustion(world,{burnTicks:300,spreadTicks:108,wetTicks:210,gap:.24,maxLevel:3,growthTicks:60});
// In the equipment impact callback, map the hit mesh to its physics body.
if(spec.name==='flame')fire.igniteAt(hit.point,spec.radius,body);
if(spec.name==='water')fire.wetAt(hit.point,spec.radius,body);
// Each unpaused 60 Hz update
fire.step();
const events=world.step();
~~~

Create one fire simulation per Studio.physics world. Only wood burns. Timing values are integers from 1 to 36000 ticks. Gap is 0–5 world units. Fire starts at level 1 and grows every growthTicks up to maxLevel (1–10). Read fire.level(body) for intensity, or zero when out. A partial hit halves burn speed and pauses spread for twice growthTicks, then the fire grows back one level. Water preserves prior damage and fuel loss. A fully burnt joint releases its body as debris. Ordinary finite-strength objects break. Read fire.burning (a Set of bodies) for visual effects and fire.extinguished for the count of fires put out.

### Paintball marker

Select Paintball or press G in the playground. Walk using the stick or WASD. Tap to fire, hold and drag for sustained fire, or use Fire to shoot ahead. Choose Hands to resume pickup. Reset clears the paint. The paint is cosmetic. A hit follows a moving mesh, but large marks may extend past sharp edges.

~~~js
const marker=Studio.paintball({player,scene,interval:9,limit:80});
marker.equip(true);
// In each fixed update after player.step and obstacle movement
marker.step(aimPoint,triggerHeld,paintableObjects);
~~~

Use a biped with a world-space Vector3 aimPoint or null for low carry. Pass only the target meshes or groups as paintableObjects. Turn the player toward the aim point. The marker poses both arms, takes seven ticks to raise, and sweeps each shot to the first surface. Interval is 3 to 120 ticks between shots. Limit is 1 to 256 retained marks. Call marker.equip(false) to lower and hide it. Keep stepping until any balls in flight finish. Call marker.reset() to clear it or marker.dispose() to release resources.

### Picking up, carrying and throwing

Use the playground template to see a two-handed pickup, overhead carry and throw. Pass action to player.step or rig.step for a biped. Progress goes from 0 to 1. Advance it on simulation ticks. The pose blends with the walking gait. Omit action to resume ordinary movement.

~~~js
player.step(dt,{crouch:progress<.43,action:{name:'pickup',progress}});
// During transport, advance the same player with this action on each tick.
player.step(dt,{forward:1,action:{name:'carry'}});
// During release, animate the windup and follow-through.
player.step(dt,{action:{name:'throw',progress}});
~~~

Use one step per tick. In the example the pickup takes 46 ticks and the throw takes 38. Read leftHand and rightHand world positions after stepping. Set body.carried while held to suspend contact, then clear carried and fixed and set velocity at tick 24 of the throw. Keep the same object ID. The pose is designed for a two-handed overhead lift. Unusually large or irregular objects can overlap the avatar.

Call player.setSolids(boxes) to replace collision boxes after a moving obstacle changes position. Copy full widths and depths and absolute top and bottom heights. Pass an empty array to clear obstacles. The example uses conservative world-aligned bounds for rotated debris.

### Terrain, collisions and camera

Supply these options to Studio.player. The examples/characters.js woodland course
uses the same surface for rendering, movement and foot placement.

- ground(x,z) returns a finite world height in metres. Default is zero. Cover the
  camera and foot samples beyond the playable area. Limit uphill grade with
  maxSlope in degrees (default 45). Use solids for walls and sharp steps.
- solids is an array of static boxes, each with centre x,z, full width w and
  depth d, and absolute bottom and top heights. Bottom defaults to zero.
  Place the spawn at x=0,z=0 with standing clearance. The axis-aligned footprint
  extends radius metres in each direction (default 16% of height). Its clearance
  is 86% of height while crouching. It does not model each limb or a tail.
- stepHeight defaults to 16% of height. jumpHeight defaults to 1 metre and
  gravity to 16 m/s². Set jumpHeight to 0 to disable jumping.
- Call player.follow(camera,dt,options) after movement. Defaults are distance
  3.6 m, lift 1.1 m, orbit 0 radians relative to the character, snap false.
  The view shortens at walls and dips under beams. The camera checks boxes
  and samples the height field. Decorative meshes alone do not block it.

### Keyboard, mouse and touch

Use the player preset for first-person and third-person games. Set
view:'first' on Studio.player for eye height or omit it for third person.
Try V or View on the woodland trail to switch views.
Call player.follow(camera,dt) after movement. Drag to look up, down and
around. Set pointerLock:true for click-to-capture mouse look (Esc releases).
Touch uses the left stick and a simultaneous swipe on the scene.

| Action | Default keys |
| --- | --- |
| forward / back | W / S or Up / Down |
| left / right strafe | A / D |
| turnLeft / turnRight | Q / E or Left / Right |
| sprint / crouch / jump | either Shift / C / Space |
| activate / grab / drop | F / G / X |

Pass onActivate, onGrab and onDrop callbacks to Studio.player for a single
event per press. The game chooses targets, reach and inventory rules.
player.input(keys) also exposes activate, grab and drop while held. Quest
reserves F and G for combat and Space or Enter for interaction. Voyage uses
Space, Enter or F to interact. Both supply their own buttons.

For custom controls pass these options to Studio.start as its second argument.

```js
const options = {controls:{preset:'player',pointerLock:true,
  sensitivity:.003,touchSensitivity:.006,invertY:false,
  bindings:{activate:['KeyE'],grab:['KeyF'],jump:['Space','KeyJ']},
  buttons:['jump','crouch','activate','grab','drop']}};
```

Bindings replace physical KeyboardEvent codes for one action. Explicit keys
take priority over default aliases. An empty list clears the keyboard action.
Use buttons to choose and order touch actions, including optional sprint.
Existing data-player-key buttons take priority. Use buttons:[] for custom UI.
Sensitivity is radians per CSS pixel. Set look:false for legacy touch turning.
Camera input is recorded as relative motion once per simulation tick.

### Phone controls

Use {controls:{preset:'player'}} as the second Studio.start argument.
Use player.step(dt,player.input(keys)) for proportional left/right steering.
Perspective games with this preset fill phone screens in either orientation.
Desktop Up/Down walk forward/backward and Left/Right turn. Set
{controls:{preset:'player',arrows:true}} for clickable desktop arrows
with the regular touch stick on phones. In villages spread v.playerOptions()
into Studio.player to preserve doorway entry and camera collision.
Stick left turns counterclockwise (Q), right clockwise (E). Forward/back
produces W/S and pushing vertically past 84% adds Shift. Horizontal travel
has a 20% dead zone. Partial turns record Turn1 through Turn99 alongside
Q/E. Manual Q/E handlers still turn digitally. Keyboard A/D still strafe.
Use {controls:{preset:'player',stick:'strafe'}} for legacy A/D stick
movement with radial sprint. Add buttons during setup with
data-player-key set to a KeyboardEvent code such as Space or KeyC. Input
is recorded with keyboard actions before each simulation tick. Set touch
to false to omit the stick and canvas gestures.

## Sword and melee

For a biped supply the sword action every tick while equipped. The grip,
blade and carry pose are built in. Use ready:false for upright carry. With ready:true the blade angles across the chest toward the left shoulder. The knees flex and the left forearm rises behind the blade.
Holding attack repeats after 0.5 seconds. The blade cuts from high right to low left on ticks 9 to 16. Check distance and line of sight
before applying damage at contact.

~~~js
player.step(dt,{...player.input(keys),action:{name:'sword',ready:keys.has('KeyG'),attack:keys.has('KeyF')}});
if(player.melee.contact) checkHit(player.bladeTip);
~~~

bladeTip is a Three.js object while equipped, otherwise null. Explicit
progress from 0 to 1 previews the pose without emitting a hit. Workshop
Motion has Sword, Guard and Slash. Inspect frames 0, 9, 13, 16 and 30
from front, side and rear. The controller keeps moving during the swing.

## Rig

`Studio.character({skeleton,height,legs,width,color,accent})` accepts the same
options as the player's character field. Omit any field for its default.

| Field | Meaning |
| --- | --- |
| skeleton | biped (default) or quadruped |
| meshMode | classic (API default), adventure, or sculpted for explorers |
| height | approximate standing height in metres, .2 to 10, default 1.8 or 1.1 |
| legs | relative leg length .75 to 1.25, default 1 |
| width | torso and hip width multiplier .8 to 1.3, default 1 |
| style | biped explorer or robot, quadruped fox, wolf, cat, dog or horse |
| headSize | relative head scale .75 to 1.35, default 1 |
| reach | relative arm or tail length .55 to 1.4, default 1 |
| back | quadruped torso length .78 to 1.3, default 1 |
| color, accent | #rrggbb, default teal or rust with gold accents |

Add `rig.group` to the scene. Call `rig.step(dt,{forward,right,crouch})` with
**local velocities in metres per second** (-100 to 100) and a boolean crouch.
This animates in place. Use 1/60 second steps for both APIs (accepted 0 to .25).
At the default heights try forward 1.3 and 3 for walking and running, or
.8, 1.9 and 4 for walking, trotting and galloping. Increase legs to lengthen
the stride and reduce cadence. Extreme speed relative to height can undersample
the stride. Flat-ground foot contacts are approximate during changes of speed
and direction.

Both APIs expose `joints` for attachments such as `joints.head`,
`joints.leftHand` (biped) or `joints.tail` (quadruped). Rig reset restores
the initial pose and preserves external placement. Dispose removes the group
and releases generated geometry and materials. Callers own any added attachments.

### Follow camera

player.follow(camera,dt) eases heading changes before collision checks,
widens the perspective view during a sprint and frames a sword attack.
Use snap:true after teleports. Pass cinematic:false for immediate heading
and the original field of view. Explicit orbit controls remain immediate.

## Choosing a creature implementation

Use `contract Studio.wildlife` for decorative groups. The built-in kinds are seabirds, fish, insects and rabbits. Use `contract Studio.character` for a jointed rig. Select a biped or quadruped skeleton and a compatible style. A fox rig is available even though fox is not a flock kind.

Specify the creature's appearance, anatomy, movement, abilities and role separately in the project brief. Wings can support swimming or flight. Livestock describes a role. Speech needs its own behavior. These descriptions are design choices, not extra arguments to either built-in function. For an unsupported species, keep its defining features in a local JavaScript module and verify the result in play.

## Swimming companion, fish school or whale

For one swimming companion use Studio.creature with body fish and call rig.update(tick,'swim') on every simulation tick. Move rig.group with the companion controller. In this rig local -Z is the head and +Z is the tail. Parent extra head features to rig.joints.head and extra tail features to rig.joints.tail3 so they follow the animated ends. For a whale add horizontal flukes and vertical tail movement. A species label alone does not change anatomy. Check front, side and chase views while moving. The shoal asset is a school on a looping route with its own +X nose convention. Studio.wildlife fish are ambient groups.

~~~js
const rig=Studio.creature({body:'fish',moves:['swim'],tail:1.4});
scene.add(rig.group);
rig.update(60,'swim');
~~~

## Creature Workshop and portable packages

Use the Creatures tab to choose bird, quadruped, fish, humanoid, insect or snake. Set species, limbs, appearance, roles and movement independently. Use a project module for distinctive geometry, navigation or actions. The ground trail uses a proxy for collision. Flight and aquarium are preview scenes.

~~~js
Studio.start(({scene})=>{
  const rig=Studio.creature({body:'bird',species:'penguin',moves:['walk','swim']});
  scene.add(rig.group);
  return (dt,keys,tick)=>rig.update(tick,'walk');
});
~~~

Creature packages store a definition, name, clips, behavior and optional gear labels and extension pin. Normalize with `Studio.characterFile({format:'studio-character',version:1,name:'Pip',kind:'creature',definition:{body:'bird'}})`. Save a browser copy or export JSON for another project. Preserve species separately from the display name. Put extra JSON in projectData under your project namespace. Keep custom modules separately. Call `rig.dispose()` when removing a creature. A pose uses radians and ticks 0 through 179. Apply it after each update with `Studio.applyPose(rig.joints,Studio.samplePose(clip.frames,tick%180))`. The editor shows degrees.

### Studio.sockets

Use named sockets to follow animated joints and change mounts without editing the skeleton.
Character, player, creature and Workshop poses use local joints under the group pivot. World distance is in metres, Y up, ground at the feet for grounded characters. Motion resolves the floor before pose. Spawn takes world XZ, destination and a ground sampler. Local -Z is forward. Boat control yaw maps to negative mesh yaw. Drive and imported visuals keep their own pivots. Supply forward x, -x, z or -z and explicit anchors such as {hitch:{offset:[0,.4,2]},deck:{offset:[0,1,0]}} on the visual root. Never turn a physics body by changing only its mesh.
Read names, pose(name) for world position, quaternion rotation and scale. Landmark offsets are approximate. Override anchors per rig. attach(name,mesh,{offset,rotation}) uses local XYZ and quaternion XYZW. Reattach to swap, use preserve:true or detach(mesh,scene) for world pose under uniform scales. Save name and local transform, rebuild on load. Do not parent across nonuniform shear or attach a rig to itself.

    Studio.sockets({rig:Studio.character()})

### Studio.transitions

Play timed approach, reach, grasp, carry, mount, dismount, walk, run, bank, turn, crouch, jump, react and release with one active transition per rig.
Add both actors to the scene first. Use an identity scene root. Pass actor, ground(x,z), sight(from,to), range, margin and notify(text). Call play('approach',{target:mount,seconds:1}) then step(dt) each tick. Check usable(mount), turn the partner toward the actor via sockets.face and play('mount',{target:mount}). Read state.control to switch input. Dismount to a point with x,z. Bind a visible button and KeyE to one handler and write notifications to a live region. Use cancel or interrupt:true to restore control before completion. Targets have group. Walking interpolates endpoints, so check obstacles separately. Character feet use the native terrain sampler. Creature gait remains procedural. Rig-specific grasp offsets and timing need visual review.

    Studio.transitions({actor:rig})

### Studio.company

Command escort, recall, regroup, flank, follow, hold or patrol groups with stable IDs.
Use members [{id:'cart',group:'red',x:0,z:0}]. Call command('escort',{group:'red',route:[{x:1,z:2}],formation:'column'}) then step(1/60,{leader,threat,sound}). Routes are explicit corner waypoints. Choose alternative routes in project logic, pass passable(before,next,id) and cost(point) >= 1. Use a spaced column through a narrow pass, wedge for a herd, line for a squad. Patrol reacts to sight and hearing then forgets after memory seconds. Set notify to show command and recovery messages in a live caption. Use lead(id), resumeLeader(), glance(id) for temporary control and camera targets. Mesh yaw is negative state.yaw. Save snapshot and restore with identical IDs across zones. Inspect stall ticks, separation, missing and recoveries. Neighbor checks are quadratic, cap crowds. Hold stops in place.

    Studio.company({members:[{id:'cart',x:0,z:1}]})

### Studio.assembly

Use assembly for a tow, joint, counterweight pulley or rotating winch on the 60 Hz physics solver.
Pass a JSON design with bodies from Studio.physics and links [{id:'rope',path:['load','boom','weight'],length:6}]. Use fixed intermediate anchors. joint:true also resists compression. Dynamic masses >=0.5, stiffness 1–500, damping 0–20, limit 1–1000000. Negative winch rate reels in up to 6 m/s. Call step once per tick. Inspect links and the last 120 trace entries. Use release, reset, save for design only. Map a visible touch button and keyboard held state to the same winch rate. For drive towing, move a fixed hitch by the vehicle delta (at most .25 m per axis per tick). Use move(id,delta,riderIds), boom(id,pivot,radius,yaw,pitch), plate(id), switch(id,on), door(id,open,baseY,lift), lever(force,inputArm,outputArm) and inside(id,center,half,{settled:true}). Require several consecutive settled samples. Arcade springs and kinematic platforms use centre anchors and axis-aligned trigger bounds.

    Studio.assembly({design:{bodies:[],links:[]}})

### Studio.session

Coordinate player saves, dialogue, objectives and input through session, separate from author roadmaps.
Supply gameId, seed, story (journal nodes, initial, rules), notify for tutorials and failure reasons, audio(enabled) and optional validateDesign. Register sites for interactions, use book.apply with once, items, flags and objectives, book.choose for consequences. control accepts new, pause, title, tutorial, zone and fail. Call tick(keys,apply) each fixed update, dispatch UI and touch to the same logical actions. configure accepts muted, captions, rate (1, .5, .25) and keys. Render UI from settings. checkpoint(1) saves journal and registered parts. load(1,{retry:true}) preserves settings and the design shelf across retry. Use design('rig',parameters) for JSON designs, mark before editing and rewind for undo. New game retains shelf. Slots are versioned, bounded at 64 KiB. Record defaults off. With record:300 use ghost((frame,camera)=>drawCopy(frame.state,camera),otherCamera) to review independent snapshots and logical inputs. Restore callbacks, external physics, wall clocks and unseeded random choices need project-specific capture. Never replay awards into live state.

    Studio.session({gameId:'investigation',record:120})

### Studio.setting

Choose a seeded setting with a safe central walk, pose, climate, prop family and landmark.
Pass scene, camera, id, seed, scale 0.25–4, hour, weather clear/rain/fog and tier light or standard. Override ground and road colors, cameraPose, props, landmark and placement [{kind,x,z,scale}]. Author overrides are responsible for clearance. Positions are metres before scaling. Use spawn, goal, walkable(x,z), view([x,y,z]), step(tick) and dispose(). Reusable props include barrier, workbench, gear, furnace, crane, house and scenery kinds. All geometry is generated here or by the existing scenery library. No third-party art. The walk surface is flat and water is a stylized colored plane.

    Studio.setting({scene,camera,id:'alpine-pass'})

### Composing systems

Keep the project rule independent of visuals. For example, a custom vehicle can provide a group and a hitch via Studio.sockets({rig:vehicle,anchors:{hitch:{offset:[0,.5,2]}}}). Drive Studio.assembly from that point, then apply the rescue-vehicle recipe to the measured cargo. In a different world use Studio.company waypoint positions with a custom rig, and set a Studio.session journal objective once all named members cross. Store edited designs separately from checkpoints. Keep authored modules, UI text, save IDs and registration paths when changing kits.

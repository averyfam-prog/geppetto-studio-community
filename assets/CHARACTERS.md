# Procedural characters

Use `Studio.player` for third-person movement over terrain. Use
`Studio.character` directly for a pose preview or an NPC driven by existing logic.
Both create a hierarchy of rigid three.js groups with articulated limbs. They
generate their own joints from proportions. They do not fit an imported mesh,
infer anatomy from an image or interpret text.

## Character Workshop

Create a fresh workshop project with `node portable/studio.mjs init my-rigs workshop`.
Run `node portable/studio.mjs preview my-rigs` and use Full screen for the editor.
In an extracted kit replace `node portable/studio.mjs` with `./studio` or
`.\studio.cmd`. The template combines the editor and woodland example when
initializing the project. Existing game entries stay independent.

- **Body** selects the Explorer or Fox. Choose colors and adjust height (.65 to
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
  body only. Pass the parsed object as `Studio.player({character:spec})` or
  `Studio.character(spec)`. It contains no mesh, keyframes or trail inputs.
- Use the workshop timeline to review poses. The outer preview dashboard's
  keyboard replay does not record editor changes.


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
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  player.step(dt,{
    forward:axis('KeyW','KeyS'), right:axis('KeyD','KeyA'),
    steer:axis('KeyE','KeyQ'), sprint:keys.has('ShiftLeft'), crouch:keys.has('KeyC'), jump:keys.has('Space')
  });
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

### Phone controls

Use {controls:{preset:'player'}} as the second Studio.start argument.
The stick produces W/S and A/D with Shift at its outer edge. Drag on the
canvas and hold left or right to turn with Q/E. Add buttons during setup with
data-player-key set to a KeyboardEvent code such as Space or KeyC. Input
is recorded with keyboard actions before each simulation tick. Set touch
to false to omit the stick and canvas gestures.

## Rig

`Studio.character({skeleton,height,legs,width,color,accent})` accepts the same
options as the player's character field. Omit any field for its default.

| Field | Meaning |
| --- | --- |
| skeleton | biped (default) or quadruped |
| height | approximate standing height in metres, .2 to 10, default 1.8 or 1.1 |
| legs | relative leg length .75 to 1.25, default 1 |
| width | torso and hip width multiplier .8 to 1.3, default 1 |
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

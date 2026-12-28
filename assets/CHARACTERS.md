# Procedural characters

Use `Studio.player` for third-person movement on level ground. Use
`Studio.character` directly for a pose preview or an NPC driven by existing logic.
Both create a hierarchy of rigid three.js groups with articulated limbs. They
generate their own joints from proportions. They do not fit an imported mesh,
infer anatomy from an image or interpret text.

## Try both rigs

From a source checkout in PowerShell, use an unused project directory.

```powershell
node portable/studio.mjs init motion village
Copy-Item assets/examples/characters.js motion/entry.js
node portable/studio.mjs test motion
```

In a desktop kit use `./studio` or `.\studio.cmd` in place of `node portable/studio.mjs`.
The example starts with a comparison loop. Press 1 for the explorer, 2 for the
fox or 0 for the loop. W/S move, A/D strafe, Q/E turn, left Shift sprints,
C crouches and R resets. Switching modes starts at the origin.

## Player

```js
// Inside Studio.start, after adding lights and ground.
const player = Studio.player({
  character: {skeleton:'quadruped', height:1.1, legs:1.1, color:'#8798ae'},
  walk:.85, run:4, turn:2.6
});
scene.add(player.group);
const follow = Studio.chase(camera,{distance:4,height:1.8,lead:.6,lookHeight:.8});
return (dt,keys)=>{
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  player.step(dt,{
    forward:axis('KeyW','KeyS'), right:axis('KeyD','KeyA'),
    steer:axis('KeyE','KeyQ'), sprint:keys.has('ShiftLeft'), crouch:keys.has('KeyC')
  });
  if(keys.has('KeyR')) player.reset();
  follow(player.group.position,player.heading,dt,keys.has('KeyR'));
};
```

Player axes range from -1 to 1. Positive steer turns right from -Z, positive
right strafes without turning. Diagonal input is normalized. Defaults are walk
1.35 m/s, run 4 m/s and turn 2.6 radians/s. Walk and run accept .01 to 100
with run at least walk. Turn accepts 0 to 20. Crouch overrides sprint and
halves walk speed. Reset restores origin and heading. Movement changes instantly
while the pose eases into changes. Games handle obstacles, slopes and gravity.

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

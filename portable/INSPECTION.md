# Scene inspection

Pick a named target and capture a reference view before editing. Repeat at the same seed and tick after each change. Pair these measurements with [player input tests](../assets/TESTING.md).

Use this when an agent can read text but cannot see screenshots. The inspector runs a fresh build in a temporary **headless Chrome or Edge with WebGPU**. No vision service, model or image input is required. Use only projects you trust. Inspection executes their JavaScript. A computer without a working headless WebGPU adapter will need a suitable browser and GPU.

## First check

Run from the extracted Studio folder. On Windows use `.\studio.cmd` in place of `./studio`.

```sh
./studio init valley wrenlow
./studio inspect valley
./studio inspect valley --ticks 120 --seed 42 --limit 4 --timing
```

Each call writes a fresh build under the project's builds directory. The browser loads inspection code from a temporary loopback response. No diagnostic script or settings file is copied to the player or ZIP. The inspector does not change project source. Use the same seed, fixed tick and replay when comparing builds. Projects using clocks, network requests or unseeded randomness can still vary.

The default snapshot follows 60 simulation ticks. Set ticks from 0 to 3600 and seed from 0 to 4294967295. Without an override Studio uses the game's normal seed. Reports show up to eight issues by default. Limit can be 1 to 50. Use **total** and **omitted** to tell whether more exist. A completed inspection exits successfully even with warnings. A setup, configuration or runtime failure exits with an error. Use total in automation to enforce your own policy.

## What the numbers mean

- **counts** measures visible-layer mesh nodes, boxes intersecting the camera frustum, estimated mesh instances and triangles in those boxes, and active lights. A regular mesh counts as one instance. Instanced batches are counted together. Hidden ancestors and camera layers matter. Frustum inclusion does not establish occlusion, texture quality or which pixels reached the screen. Shaders, level of detail, draw groups and transparent effects can affect real cost.
- **coverage** counts the solid bounds, successful terrain samples, framing targets, route searches, building footprints and doorways tested. Zero means that check supplied no evidence. A clean report covers only the checks performed. A village automatically checks generated plot positions, footprint overlaps, terrain at each building origin and approach clearance through each doorway using its collision model.
- **issues** contains short codes, object IDs and measurements. **tips** provides one suggested next step per displayed code. Unnamed nodes use a child-index path beginning at root. Verify approximate bounds before making changes. Light checks flag shaded meshes without a light or environment and cannot judge artistic intent.
- **timing** is optional. analysisMs measures the snapshot checks alone. medianSubmitMs measures CPU time for five extra render submissions at the same tick. It is not GPU frame time or FPS. elapsedMs measures build, browser startup and sampling before shutdown. Omit timing for repeatable comparisons.

## Check framing during movement

Set a unique name on an actor group and set its userData.studioFocus to true. Explicit inspection.json object entries take priority. Sample at rest, after turning and at full speed. Normalized screenBounds use left, top, right and bottom. tight-frame means less than 2.5% clearance. focus-overlap means projected boxes share over half the smaller area. These are conservative visibility hints. Confirm with pixels. skyBeyondFar warns when an inward-facing sphere is beyond the far clip distance.

## Give the agent specific checks

Create an optional `inspection.json` beside studio.json. Use unique Three.js object or group names assigned by the game, such as `gate.name = "Gate"`. This example assumes a level ground plane and three named objects. Replace the names and coordinates with your own.

```json
{
  "ticks": 60,
  "groundY": 0,
  "groundTolerance": 0.1,
  "overlapTolerance": 0.05,
  "doorRadius": 0.3,
  "objects": [
    {"name":"Gate", "focus":true, "grounded":true},
    {"name":"Pillar", "solid":true, "grounded":true},
    {"name":"Tree", "solid":true, "grounded":true, "offset":-0.15}
  ],
  "paths": [
    {"id":"approach", "from":[0,8], "to":[0,1], "radius":0.3, "step":0.5, "padding":4}
  ],
  "budgets": {"triangles":750000, "instances":25000, "inFrustum":300}
}
```

- **focus** checks whether the whole world-axis-aligned bounding box fits within the current view. **solid** opts into pairwise overlap and camera containment checks. Tag separate obstacles rather than a whole room, doorway or decorative group. Bounding boxes can overestimate curved and rotated geometry.
- **grounded** compares the bottom of the bounds at their XZ center with ground height plus an optional offset. A positive gap indicates floating, negative indicates burial. Instead of groundY, set terrain to a mesh or group name for a downward ray test. With neither option, a single recognized Studio world or village supplies its height function. Missing or ambiguous terrain produces a warning.
- **paths** uses XZ coordinates and a four-direction grid. The search area covers the endpoints plus padding. It treats specified solids as full-height rectangles expanded by radius and checks movement between adjacent cells. Specify at least one solid. No grid route means no route within that model and search area. Adjust spacing or padding before concluding an object is unreachable. Slopes, bridges, jumps and moving obstacles need separate gameplay checks. Each search is limited to 16,384 cells. The village door check is independent and uses doorRadius from 0.1 to 0.55.
- Distances use scene units. Set up to 128 named objects and 16 paths. Keep the file below 64 KiB. Missing budgets disable those warnings. CLI or MCP sampling options override the file. Fix one issue and rerun with identical settings.

## MCP setup

Run `./studio connect valley --inspect` and install the generated server configuration only for a trusted project. Restart the client. The additional **studio_inspect** tool accepts optional ticks, seed, limit and timing fields. It can create builds and execute game code in a browser. It cannot select another project. The ordinary read-only connection and project build-only connection do not gain this permission.

Try this agent prompt.

> Inspect the project at seed 42 and tick 60. Summarize coverage first. Identify the most important warning, propose a small change and repeat the same check after editing. Tell me what still needs a human playtest.

## Browser control checks

Inspect and inspected scenario steps report ui.problems in CSS pixels. Check overlap, names, focus and hit targets in the current modal or page. The browser samples the control center and up to 200 controls. Review deliberate overlays by hand. For semantic actions use {"action":"fire","ticks":1}. A button or action alone queues input without advancing time. Use mobile:true to exercise touch at 390 by 844.

## Visual review

Inspect reports quality.warnings and scenarios return observed.quality on inspected steps. These advisory measurements do not fail gameplay. Flag very dark or washed out frames, a uniform middle band, tiny focused targets, low brightness contrast at the center and possible center-ray obstruction by declared solids. HUD and intentional silhouettes can affect these estimates. Compare nearby inspected views for geometry jumps, then review the images. Use named focus, grounded and solid objects in inspection.json. Set geometry budgets and use --timing for expensive viewpoints. Submission time does not measure GPU frame cost.

### Connections and direction

Give important groups unique names. In inspection.json add links between named objects. For example:

```json
{"links":[{"from":"Actor","to":"Goal","forward":"-z","maxAngle":25},{"from":"Tool","to":"Hand","maxGap":0.08}]}
```

Use either or both checks per link. Forward is one of x, y, z, -x, -y or -z in the source object's local frame. Studio transforms the direction to world space, then compares it to the vector between visible bounds centers. The angle is in degrees (default tolerance 30). The gap measures separation between world-aligned bounding boxes in scene units. Overlap does not prove contact. Sample different ticks to catch drifting attachments. Inspect relations and issue codes separatedParts, wrongFacing and indeterminateFacing. Use scene.relations.0.angle or scene.relations.0.gap for assertions when both objects are present.

Quality warnings include simple-subject for a single basic untextured focus mesh, dominant-subject when projected bounds cover most of the screen, and sparse-frame for little contrast detail across a 6 by 4 grid. These are suggestions for screenshot review. Minimalism, fog, interface text, and intentional closeups can affect them. Use inspection exceptions for deliberate choices.

## Independent objective checks

Use progression PROJECT REQUEST.json or studio_progression with an explicit --inspect connection on trusted source. Name scene nodes uniquely. For example

    {"objective":{"id":"return","field":"state.done","feedback":"Home","physical":[{"kind":"approach","actor":"load","target":"home","distance":1},{"kind":"inside","actor":"load","target":"home","ticks":3}]},"scenario":{"seed":137,"steps":[{"ticks":1},{"keys":["KeyE"],"ticks":12}]}}

Require a changed boolean, visible text and ordered events absent at idle. Use move for displacement, approach for closing distance, reach for proximity, recover for reentry, attach for new parentage, loaded for motion of both attached nodes, contact for overlapping world boxes and inside for containment. These are geometry checks, not exact collision or constraint simulation. Missing, ambiguous and mismatched comparisons stay unverified. Inspect text separately for occlusion. For a story replace physical with story entries such as {"field":"state.pinned","value":true,"text":"Pinned"} followed on later steps by presentation, verdict and consequences. Record inventory and choice changes as distinct assertions. Use track with up to eight names and 600 ticks in a scenario for optional saved transforms. Reload starts a new physical segment. Navigation without a matching idle zone needs a separate comparison.

## Player route evidence

Run route-check DIR FILE.json or studio_route_check with request on a trusted --inspect connection. Supply scope player, fixture or chapter, scenario, controls such as [{"code":"KeyE","purpose":"interact"}], requirements as original ID strings, and evidence entries such as {"step":2,"milestone":"input","requirement":"gate"}. Steps are one-based. Assert launch, input, interaction, failure, recovery, final and restart in order. Report alternate and touch separately. Use touch for taps and button:Label for buttons. Identify debug, preset or instant-solve controls using kind. Declare permitted fast-travel, ability or accessible inputs explicitly. Report direct-write, teleport, skipped or test-mode in flags if used.

A player check reruns an idle comparison and separately replays the ZIP payload with no scene instrumentation. The report is specific to the recorded revision, build and archive digest. Rerun after any edit. A partial or review result cannot establish the whole route. Review ambiguous bindings manually. Declared controls and assertions are a test contract, not proof that arbitrary code contains no shortcuts.

## Runtime faults and paired replay

For a JavaScript project use Studio.distanceXZ(a,b) on finite {x,z}, or Studio.distanceXYZ(a,b) on {x,y,z}. For opt-in checking add // @ts-check and annotate ground coordinates with /** @type {{x:number,z:number}} */. Studio cannot see intermediate expressions in local variables. Assert the observed result and expose it in statusGame. Explicit undefined or nonfinite observations fail before JSON serialization.

Run replay-pair DIR SCENARIO.json or studio_replay_pair with scenario. Use track for named poses. Supply watch:[] for finite scene transform checks or watch:[{"name":"lever","maxSpeed":20,"floor":-2,"maxStill":120}] for movement expectations in local units per second and stationary ticks. Omit maxStill for paused or intentionally stationary objects. Use separate timed state assertions for transitions. Compare gameplay state and relevant transforms only. Identical retries do not establish a win. Cosmetic variation outside sampled fields is ignored.

### Named routes

Run navigate PROJECT PLAN.json or studio_navigate with plan. Example
~~~json
{"name":"ford","seed":137,"steps":[{"kind":"approach","name":"bend","target":[2,3]},{"kind":"input","name":"pull","input":{"press":"KeyE"}},{"kind":"wait","name":"up","check":{"field":"state.lift","op":"gte","value":3}}]}
~~~
Use zone for chapter demos or omit for full journeys. Expose x,z,heading and nearestObstacle in statusGame. directions defaults to KeyD,A,S,W for +X,-X,+Z,-Z. Use hold for crouching. Set radius for fractional strides and limit for timeout (60 default, 180 max, 200 total steps). Input wraps an ordinary scenario step including tap, pointer click or simulated standard pad button indices with ticks. Only games polling getGamepads support pad. Use checkpoint with check, branch with check and otherwise naming a later step, or retry with optional input (default reload). Each build keeps route-report.json and NAME.route.json for manual review and scenario PROJECT FILE replay. Original scenario.json preserves individual ticks if hold compression changes edge-trigger behavior. Matched idle checks starting state only. Check outcomes separately. Existing scenarios require no migration.

### Motion review
Use inspect:true on named opening, movement, interaction, turn, failure and payoff steps. Repeat with the same seed, timings and no inputs, then backend webgl2. Inspect focus objects along the route and links for facing and gap. Frame metadata records the observed backend, viewport, canvas, scale and original PNG hash. Mobile defaults to scale 1 and accepts scale 2 for capture. Compare scale 2 originals outside pixel replay. Use frame PROJECT RUN STEP [X Y W H] or studio_frame to retrieve base64 or native PNG and optional crop. Earlier images without hashes need fresh captures. Clipped focus, fog, dark scenes, distant goals, touch reach and blocked center rays need human review. Use reasoned exceptions for intended silhouettes or cinematic openings. Never infer beauty or vision access from these metrics.

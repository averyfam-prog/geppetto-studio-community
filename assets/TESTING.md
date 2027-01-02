# Test a game with your own AI

Start with one player action and one observable result. Keep the first failing run. See [what each check proves](#what-each-check-proves) when deciding whether a game is ready to share.

Use studio_scenario to drive any connected Studio game in a fresh local Chromium profile. Browser tools need a trusted connection with connect DIR --inspect. CLI equivalent: scenario DIR [FILE.json]. Default file: DIR/scenario.json. In source checkouts prefix commands with node portable/studio.mjs. No model or API key is needed. Use Chrome or Edge with WebGPU. Only run trusted projects.

## Observe

On the read-only connection, studio_start sends a random five-tile image. Use studio_vision_check to answer. A failed check or a MEDIA path alone means visual claims are unverified. For browser execution use the scoped inspection.server printed by init on a trusted project. Recheck after reconnecting. Inspect focus-overlap and tight-frame advisories in scene.visibility. Camera bounds are approximate. Compare actual images at the same tick with and without input.

Call studio_scenario with {"scenario":{"steps":[{"ticks":1,"capture":true}]},"image":true}. Read last for the observed values. The optional image returns the last screenshot. Edit the game through your normal editor. No JavaScript expressions are accepted as test inputs.

## Assert outcomes

Use this example for a fresh Journey starter. Save it as scenario.json or submit it in the scenario argument. Adapt the controls and goals to your game.

```json
{
  "steps": [
    {"name":"Start","expect":[{"field":"state.index","op":"eq","value":0}]},
    {"name":"Walk to marker","keys":["ArrowUp"],"ticks":110,"capture":true,
     "expect":[{"field":"state.cleared","op":"eq","value":true},{"field":"text","op":"contains","value":"Victory"}]},
    {"name":"Resume","reload":true,"expect":[{"field":"state.cleared","op":"eq","value":true}]},
    {"name":"Replay","keys":["Enter"],"ticks":1,"navigate":true,
     "expect":[{"field":"state.index","op":"eq","value":0}]}
  ]
}
```

Use {"press":"Space"} for a single press. It runs one tick with the key down and one with it released. Consecutive holds of the same key count as continuous input unless separated by a wait such as {"ticks":1}. An empty keys array also works for waits.

A step can hold keys together for ticks, wait with ticks alone, tap [x,y], press a button by exact accessible name or reload. Use navigate:true for a one-tick action that reloads the document, including travel or retry. Use capture:true for a step image. Set seed, zone or mobile at scenario level. A zone override starts a preview and bypasses normal saves. Desktop review captures are 1536 by 864 PNGs. Mobile emulation stays 390 by 844. Desktop tap scripts and old replays keep their 1100 by 640 grid. Set resolution to review or legacy explicitly for coordinate or pixel checks. Read frame for PNG and canvas dimensions. Investigate an upscaled warning. MCP image:true sends the original PNG. A client may compress or resize it. The 500 by 100 startup challenge is only a color test. Verify a game image separately. Tick rate is 60 Hz. Limits are 200 steps, 3600 ticks per step, 36000 total and 128 KiB of formatted scenario JSON.

Assert fields text, stage, tick, seed, zone or state using dotted paths such as state.bag or state.player.x. Comparisons are eq, contains, excludes, gte and lte. Missing fields always fail. Keys include arrows such as ArrowUp, KeyA to KeyZ, Digit0 to Digit9, Enter, Space and ShiftLeft or ShiftRight. Optionally expose a synchronous window.statusGame() returning a small JSON object of observable facts. Avoid secrets. HUD text and screenshots need no hook.

## Visual repairs without a vision model

Use scene measurements to test a layout rule and screenshots to check for changes outside the repair. Both run locally. Give the relevant Three.js objects unique names in the game. Put the following in inspection.json for an example with two objects on a flat floor at height zero. See portable/INSPECTION.md for terrain, paths, collision checks and budgets.

```json
{"groundY":0,"objects":[
  {"name":"Marker","grounded":true,"focus":true},
  {"name":"Sign","grounded":true,"focus":true}
]}
```

Run studio_scenario with the following scenario if ArrowRight should move Marker to x=2. Assert the intended movement as well as the absence of warnings. A stationary object can pass a grounding check.

```json
{"seed":42,"steps":[
  {"inspect":true,"keys":["ArrowRight"],"ticks":1,"expect":[
    {"field":"scene.coverage.grounded","op":"eq","value":2},
    {"field":"scene.coverage.focus","op":"eq","value":2},
    {"field":"scene.targets.Marker.x","op":"eq","value":2},
    {"field":"scene.total","op":"eq","value":0}
  ]}
]}
```

Each inspected step captures a PNG. Read last.scene or individual observations in report.json. Positions are world-space bounding box centers rounded to three decimals. Check gap, grounded and framed when those tests are configured. Framing checks the camera volume and cannot establish occlusion. Zero coverage offers no evidence. For other known warnings, assert the target property or use scene.codes with excludes instead of requiring a clean scene. Step timing and seed come from the scenario.

Replay the original failing run after the edit. The CLI also accepts `scenario DIR run-ABC123`. Look for replayCheck.verified. This confirms a failed assertion became a pass with a changed build and the same saved test. It cannot establish that the assertion tested the right behavior. An inspected replay also reports scene.changes and pixels.changed with a bounding rectangle in pixels [left, top, width, height] or null for no change. Changes alone do not indicate improvement.

To protect a region, add `"pixels":{"runId":"run-ABC123","region":[0,0,550,640],"tolerance":8}` to an action step and assert `{"field":"pixels.changed","op":"eq","value":0}`. Use an actual saved run with a screenshot at the same step. An explicit reference takes priority over automatic replay comparison. Omit region for the whole viewport. A pixel counts if any RGB channel changes by more than the tolerance (default 8). Alpha is ignored. Use the same viewport, seed, zone, tick and input sequence. Keep the browser, fonts and machine consistent. Animations outside the fixed simulation may vary. No screenshot is sent to the agent unless image is requested.

## Repair loop

Before editing, confirm that ok is false and failure.failures identifies the intended rule. An upper bound alone cannot prove that a target is reachable. If a score should reach 10, assert equality to 10. A check for at most 10 would also pass at 9. If the test passes on the broken build, strengthen it first. A browser error is not evidence of an assertion failure.

Try an invalid action and assert the goal remains locked. Test success, failure, retry, reload and replay. The first mismatch reports step, expected and observed values. Always check ok in the response. An assertion failure returns ok:false as test data through MCP and exit code 1 through CLI. The build folder holds report.json, screenshots and replayable scenario.json. Run scenario DIR PATH-TO-SAVED-SCENARIO to recheck a repaired build. For an exact MCP replay, call studio_scenario with only {"replayId":"run-ABC123"} using the runId from the failure. The connected project must still contain that saved run. Use a fixed seed for random games. Run additional regression tests separately. Check each expectation against a stated requirement before editing. Preserve behavior outside the defect, including controls that still work after a goal is reached. With no assertions, success only confirms execution. Fixed-tick tests cannot measure real-time feel, sound, physical touch or enjoyment.

For Journey projects, call studio_journey_check for static checks or pass zone for one definition. Run studio_journey_test to drive the campaign and produce player.zip. CLI equivalents are journey check DIR, journey zone DIR ID and journey test DIR. Automated routes know target locations. Test separately whether the challenge can be skipped.

Run balance DIR 1 42 137 on trusted skirmish projects. This creates a fresh build, plays idle, stationary fire, reverse fire, a turning attack, a change of direction and a reset during flight. Damage and HUD inconsistencies fail. Simple wins and missing wins are advisory. Use scenario for custom victory routes, doors, wrong puzzle inputs and interaction checks.

The optional inspection.json maxSubmitMs budget enables five CPU submission samples at each measured view. expensive-view means the median exceeded that budget. GPU latency and display intervals require separate profiling. Supply exceptions as an array of objects with code, optional id and a required reason. quality.accepted retains intentionally accepted frame warnings and their measurements. This never suppresses simulation assertions.


## What each check proves

Use the launcher in the kit folder. Replace DIR with a trusted game project. Supply absolute paths for scenario and request files stored elsewhere.

| Command | What to look for |
| --- | --- |
| `validate DIR` | Syntax and supported source diagnostics. The game has not run yet. |
| `test DIR` | Startup, 60 simulation steps, a screenshot and a build receipt for export. |
| `scenario DIR FILE.json` | Inputs and assertions. Check both `ok` and the number of checks. A run with zero assertions is an observation. |
| `replay-pair DIR FILE.json` | Whether the same seed and controls reproduce state and tracked poses. Repeatability alone cannot establish success. |
| `progression DIR REQUEST.json` | Separate state, observed motion or story events, feedback and idle comparison. Missing targets need investigation. |
| `route-check DIR REQUEST.json` | Ordered milestones, declared controls and shortcuts on a new export. Check the requirement IDs and review gaps for touch and alternate routes. |

**Try a negative control.** Sail for 120 ticks, then repeat from the same port and seed without throttle. Compare distance to the destination at the same tick. If the current moves both vessels, check the difference between the two routes. A timer or a changed label cannot establish that steering worked.

For a physical objective, inspect the named object at the destination. For a narrative objective, make the opposite choice and check the later consequence. A stage can pass on game state alone. Run these additional checks separately. See [inspection](../portable/INSPECTION.md) for the request formats and measurement limits.

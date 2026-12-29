# Test a game with your own AI

Use studio_scenario to drive any connected Studio game in a fresh local Chromium profile. Browser tools need a trusted connection with connect DIR --inspect. CLI equivalent: scenario DIR [FILE.json]. Default file: DIR/scenario.json. In source checkouts prefix commands with node portable/studio.mjs. No model or API key is needed. Use Chrome or Edge with WebGPU. Only run trusted projects.

## Observe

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

A step can hold keys together for ticks, wait with ticks alone, tap [x,y], press a button by exact accessible name or reload. Use navigate:true for a one-tick action that reloads the document, including travel or retry. Use capture:true for a step image. Set seed, zone or mobile at scenario level. A zone override starts a preview and bypasses normal saves. Desktop is 1100 by 640, mobile emulation 390 by 844. Tick rate is 60 Hz. Limits are 200 steps, 3600 ticks per step, 36000 total and 128 KiB of formatted scenario JSON.

Assert fields text, stage, tick, seed, zone or state using dotted paths such as state.bag or state.player.x. Comparisons are eq, contains, excludes, gte and lte. Missing fields always fail. Keys include arrows such as ArrowUp, KeyA to KeyZ, Digit0 to Digit9, Enter, Space and ShiftLeft or ShiftRight. Optionally expose a synchronous window.statusGame() returning a small JSON object of observable facts. Avoid secrets. HUD text and screenshots need no hook.

## Repair loop

Before editing, confirm that ok is false and failure.failures identifies the intended rule. An upper bound alone cannot prove that a target is reachable. If a score should reach 10, assert equality to 10. A check for at most 10 would also pass at 9. If the test passes on the broken build, strengthen it first. A browser error is not evidence of an assertion failure.

Try an invalid action and assert the goal remains locked. Test success, failure, retry, reload and replay. The first mismatch reports step, expected and observed values. Always check ok in the response. An assertion failure returns ok:false as test data through MCP and exit code 1 through CLI. The build folder holds report.json, screenshots and replayable scenario.json. Run scenario DIR PATH-TO-SAVED-SCENARIO to recheck a repaired build. For an exact MCP replay, call studio_scenario with only {"replayId":"run-ABC123"} using the runId from the failure. The connected project must still contain that saved run. Use a fixed seed for random games. Run additional regression tests separately. Check each expectation against a stated requirement before editing. Preserve behavior outside the defect, including controls that still work after a goal is reached. With no assertions, success only confirms execution. Fixed-tick tests cannot measure real-time feel, sound, physical touch or enjoyment.

For Journey projects, call studio_journey_check for static checks or pass zone for one definition. Run studio_journey_test to drive the campaign and produce player.zip. CLI equivalents are journey check DIR, journey zone DIR ID and journey test DIR. Automated routes know target locations. Test separately whether the challenge can be skipped.

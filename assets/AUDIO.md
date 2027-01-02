# Game audio

Start with a sound the player can trigger. Check the first gesture, mute, restart and replay before layering music. See [controls](CONTROLS.md) for bindings.

Add --music=racing to the end of a drive, world or pack command for automatic background music. Choose racing, arcade, adventure, strategy, ambient or action. Example `node assets/cli.js drive evidence/entry.js evidence/sprint --music=racing`. The score starts on the first player key or tap. The button at top right toggles sound. Use Assets.sound for this mixer's gameplay effects. The game and its controls should also work while silent.

Run `node assets/cli.js audio evidence/room` in a checkout with an evidence folder. Open the generated index.html locally to audition styles, trigger effects and copy custom mixer settings. Everything is synthesized offline using Web Audio. Normal silent builds omit the synth.

## Effects

Use `Assets.sound?.fx('checkpoint')` directly. Studio v0.6 packs also expose a read-only window.Assets alias when the name is free. Older packs lack the alias. In a v0.6 music pack opened with ?inspect, read `Assets.cues().checkpoint` before and after a real crossing. The played and dropped counts cover calls to the bound mixer since page load. A played count means the mixer accepted the cue. Check `Assets.sound.status()` for running state and mute, and listen to judge the mix.

Call Assets.sound.fx('pickup') once per event when using --music. Options include {level:0.7,pitch:1.1,pan:-0.3}. Pan runs from -1 left to 1 right. Levels run from 0 to 1. Pitch is a multiplier from 0.25 to 4. Effects before unlock or beyond the 40 simultaneous effect layers are dropped. Keep scoring and timing independent of sound.

Effect IDs are select, confirm, cancel, pickup, jump, land, step, splash, boost, skid, impact, pulse, hit, burst, shield, warning, checkpoint, victory and defeat.

Use Assets.sound.loop('engine',Math.min(1,Math.abs(v.speed)/35)) to track a vehicle. Wind and surf use the same method with 'wind' and 'surf'. Set the level to 0 to release a loop. Each ID has a single continuous voice group. Update only on changes and silence it on restart. Fire short sounds on events, never every frame.

## Music and mixing the soundtrack

Choose the soundtrack in studio.json with the music field. Use ambient for sustained chords and space between notes, adventure for a melodic journey or racing for a driving beat. Calling Assets.sound.mood('dialogue') lowers the soundtrack under conversation without restarting the music.

Assets.sound.intensity(0.85) adds motion to subsequent beats. Low settings retain harmony, higher settings bring in bass, percussion or extra notes depending on style. Each style uses an eight-bar form and the audio clock. Use Assets.sound.music('action') once to change scores after unlock. Avoid resetting each frame.

Assets.sound.mix({master:0.4,music:0.5,effects:0.8}) sets individual levels. Use mute(true) or mute(false), stopMusic() to stop the score, stop() to clear all voices, dispose() when leaving the game. The automatic control silences background tabs. Don't change the system volume.

## Custom mixer

For independent effects or custom settings omit --music and call Assets.audio directly so the packer sees it. Bind adds the automatic user gesture and mute button. Use one mixer per game. Existing sound assets that take a raw AudioContext play outside this mix.

```js
const audio=Assets.audio({seed:42,volume:0.4});
audio.bind('adventure');
// In the pickup handler
audio.fx('pickup',{pan:0.3});
// On entering a quiet zone
audio.intensity(0.18);
```

For effects only, use audio.bind() for the standard unlock and mute button from v0.11 onward. Alternatively, manually call await audio.unlock() inside a real key or pointer event, then audio.fx('confirm'). Supply your own mute control in manual mode. Call dispose() to clean up timers and nodes. An externally supplied context stays open.

## Checks

Use the Studio Python interpreter to run `python -B assets/audio_probe.py evidence/room`. The probe renders past the phrase boundary with OfflineAudioContext, checks the signal, tests a busy mix and exercises live controls with the master muted. Repeatability compares rendered samples within a tolerance. It cannot judge musical quality or a device's physical output.

## Weather

Call `Studio.environment(ctx,{preset:'storm-squall'})` once and pass the mixer as the second argument to its `step(tick,Assets.sound)`. Wind works inland. Add `coastal:true` for surf near a shoreline. Voyage selects coastal ambience when weather is enabled. Dispose the environment on leaving the region to release its loops.

## Gameplay feedback

Studio.feedback({sound:Assets.sound,listener:()=>player,particles,caption,seed}) routes one event to the existing mixer, a Studio.bursts pool and a caption callback receiving type and target id. Supply any subset. Call feedback.emit({type:'land',x,y,z,eventId:'left-foot'},tick). A repeated eventId within one tick is suppressed. For unnumbered events emit once when the event occurs. Call feedback.reset() on retry. A listener returns x, y, z and yaw.

Use bindings:{land:['step','dust'],skid:null} to replace or disable a response. The first element is the sound, followed by zero or more particle names. Include the particle group in the scene, call particles.step(dt) and dispose it when leaving. Defaults include fire, blocked, splash, warning, block, slash, hit, hurt, defeated, loot, checkpoint, land, skid, victory and defeat. Never rely on a cue being audible.

## Responsive scores and materials

Call Assets.sound.mood('dialogue') to lower the score under speech. Return to
explore, harbor, sea, danger or victory as appropriate. This keeps the same
music clock. Ambient and adventure scores vary answering phrases by seed and
cycle. Select music in studio.json and enable soundscape in Voyage for market,
deck, shore, trading and docking feedback. Silent exports stay silent.

Additional positional effects are cannon, parry, slash, splinter, dock, trade,
deck, gravel and grass. Studio.feedback maps cannon, deflect, blade, hull, dock,
buy, sell and the three walking surfaces to these cues. Pass a listener function
and world x, y, z with the event. Never use playback success to decide a hit.

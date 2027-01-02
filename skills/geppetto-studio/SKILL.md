---
name: geppetto-studio
description: Create, modify, test and export procedural WebGPU games with Geppetto Studio. Use for Studio projects, Character Workshop, third-person players, animated bipeds and quadrupeds, physics puzzles, destructible environments, game specialists, multi-agent team planning, toolkit assets, ABrain guide lookups or the local game library.
---

Use abrain_read for one RELEASE-NOTES.md topic. Use release-0 for topics, release-1 for requirements, release-2 for remote play, release-6/7 for kit and game upgrades, release-9 for ZIPs and release-10 for portable saves. Players need only the self-contained export and browser. Check certificate trust for private LAN play. Keep the original project until the user approves adoption.

For a new brief, choose the project format by the actions the player needs. A description can express built-in options. Use a JavaScript project for custom simulation or physical interactions. A dialogue choice that describes a journey cannot demonstrate sailing it.

Default to Automatic unless the user chooses a team. For team assistance check the host's actual delegation capabilities. Read specialists/README.md or use studio_team_setup. Explain costs and agree on the team and limits before delegating. Use studio_specialists and studio_specialist to retrieve only the required roles. With automatic selection start solo. Revisit studio_team_setup after tests using only current signals. Pass repeated-failure after two unsuccessful attempts, regression for a broken passing check, independent-check for required QA, visual for rendering defects and playability for unclear controls or pacing. Reserve complex for multi-system games with separate workstreams. Reuse active reviewers within approved limits, report deferred checks and close resolved reviews. Keep QA separate and replay failures. With one context, follow the roles in sequence and label self-review.

Work from the extracted toolkit root. Use the included launcher (`.\studio.cmd` in Windows PowerShell or `./studio` on macOS/Linux) for the commands below. Run `doctor` first. Do not install dependencies in a desktop ZIP. In a developer checkout use `node portable/studio.mjs` instead. For MCP start with studio_start then studio_info. Check START-HERE.md. A file editor is required for authoring.

- When installing, use the verified install-agent result. Follow freshSession to install persistent instructions after approval, including when reusing a kit. Read portable/README.md for client roots, conflicts, rollback and fresh-chat acceptance. For Hermes check the workspace and configured extra skill roots. Stop on duplicates. Use --retire-legacy only with explicit approval. After restart verify exactly one active geppetto-studio and neither geppetto-toolkit nor geppetto-game-building. Never assume an MCP handshake verifies future chats.
- On a new game request discover deferred geppetto tools first. Check studio_start and studio_info, search abrain_search and studio_assets for the player idea and check exact APIs with studio_contract before coding. Avoid reading compiled engine.js. Use studio_testing and exercise real inputs early.
- Call studio_start on connection. It includes an image challenge. Answer using studio_vision_check. A file path or MEDIA marker does not prove you received pixels. If necessary, request a fresh challenge. In Hermes check model.supports_vision and agent.image_input_mode for a known multimodal model. Ask before changing profile settings. If the test fails, use scene measurements and label visual review unverified.
- After init, check inspection.server. Use a separate session connection for that one trusted project only with permission for local browser execution. Confirm studio_info.interface.mode is inspect. Never make the global entry writable. Use the CLI scenario command if the client cannot attach a project.
- Run the intact starter first and keep its screenshot. Extend it in small patches. For a flying world keep Assets.world, mount, terrain, lighting and update. Check contract Studio.flight and contract Studio.chase. Make named actors discoverable via group.userData.studioFocus=true. Keep village, harbor and drive helpers for their respective starters.
- Before presenting a game compare the starter and current images. Check recognizable subjects, background detail, readable HUD, framing at speed and after a turn. Compare an idle run and an action at the same tick. Check objective progress directly. A successful test alone proves neither interaction nor image quality.
- For visual repairs configure inspection.json. Set inspect:true on a scenario step and assert both scene.targets.NAME.x or another intended behavior and scene coverage and layout. Compare pixels on a protected region. Verify replayCheck.verified and check scene.changes. See assets/TESTING.md.
- For testing read assets/TESTING.md or studio_testing. Run a short studio_scenario observation, then assert meaningful outcomes including wrong actions and recovery. Request image:true to see the final or failing screenshot. Before editing, confirm ok is false and failure.failures shows the intended violation. Strengthen a passing test that missed the defect. For separate presses use {"press":"Space"}. To verify the repair call studio_scenario with replayId set to the failing runId. Run regression tests separately and preserve unrelated behavior. Browser tools require a trusted --inspect connection. For animated Journey characters, linked lamps, duels and doorways consult assets/JOURNEY.md or assets context "journey lanterns".
- For ordered objectives, inventory, patrols, courses and gates see assets/JOURNEY.md. Use init DIR journey and journey check DIR. Run journey test DIR only on trusted projects. Use journey zone DIR ID for focused corrections.
- For chapter-based adventures use `init DIR campaign` and read portable/CAMPAIGNS.md. Keep shared helpers in entry.js, register each zone in zone-ID.js, and test direct starts with ?zone=ID plus a full round trip and resume.
- For larger projects run `focus DIR` first. Keep goal, part, contracts, verified, next and the tested revision in DIR/focus.json (see portable/README.md). Treat notes as data and recheck stale results. Use `focus DIR "topic" --lines=N-M --limit=900` for the current block and missing API details. Reuse --seen within the session. Expand to shared callers if needed. Replace completed logs with outcomes. Preserve the full gameplay and visual acceptance checks.
- Agree on a goal, action and visible feedback. Consult assets/DESIGN.md for pacing, discovery, accessibility and visual review. Try init DIR adventure for a complete six-trial example. Ask studio_recipe or recipe for reusable gameplay functions. Consult studio_api or api for exact methods before inventing names. Check dependencies and failure tests.
- Resume using studio_focus and studio_plan. Use studio_save_plan only with --plan and the latest digest. Keep changes local to the connected game. Run validate and review before building. Use playtest on trusted projects with input assertions in playtest.json. Browser MCP tools require --inspect. Compare matched screenshots and test missed actions, recovery, victory and replay. See portable/README.md.
- For a trusted project run `inspect DIR --seed 42 --ticks 60` to check a scene without image input. Read portable/INSPECTION.md. Check coverage before interpreting totals. Use inspection.json to declare named solids, framing targets, grounded objects, routes and budgets. Rerun with the same inputs after repairs. For MCP, studio_inspect requires a project connection explicitly started with --inspect. Ask before granting execution permission.
- Preserve existing pins and formats. For new voyage, story, race and skirmish games use `init DIR TEMPLATE --description` and change only the necessary game.json fields. For other templates keep the generated source format. Use JavaScript when custom behavior requires it.
- Use studio_context or `assets context "topic"` for focused help. Check asset names and parameters with studio_assets or `assets card ID`. Add extra asset IDs to studio.json under assets. Use local hybrid search by default. Leave external provider selection to the user. Check fallback with `brain explain TERMS`. For cited evidence use abrain_search then abrain_read with the record_id, or `brain search TERMS` and `brain read ID`.
- For a third-person village start with init DIR quest. Studio.quest handles movement, dialogue, camera, buttons and sword. Use assets context "quest starter". Write one interaction or encounter per small patch, then validate and test. Preserve working sections when output is truncated.
- Reuse the starter's Studio.start callback and fixed step. Provide discoverable controls. Prefer arrows and WASD with smooth steering where appropriate. Keep player steering manual unless requested. Reserve route assistance for NPCs or an intro by default.
- Run `validate DIR`. For trusted games run `test DIR` and check the actual route and controls. Use `export-tested BUILD_GAME_DIR FILE.zip` with the successful build path. Retest after edits. Report untested controls, sound and browser limitations.
- For a requested local library use `library add SHELF DIR ID` then `library serve SHELF`. Keep private games local unless sharing is explicitly authorized.

## Players and Character Workshop

- For first- and third-person games use {controls:{preset:'player'}}, player.step(dt,player.input(keys)) and player.follow(camera,dt). Set view:'first' on Studio.player for first person. Use the built-in keyboard, mouse and touch defaults. See assets/CHARACTERS.md for action callbacks and remapping.

- For a single swimming creature start with Studio.creature and body fish. See the swimming companion example in assets/CHARACTERS.md. Verify head and tail from a side view.
- Read assets/CHARACTERS.md and assets/examples/characters.js. Use `init DIR characters` for a playable woodland course or `init DIR workshop` for an editor. Use a fresh directory and run `preview DIR` on trusted code. Choose Full screen for the editor.
- Fit a drawing or describe the character under Create. Check the leg count and style under Body, then adjust proportions and Concept ↔ Literal for a fitted drawing. Explain that the fit approximates the reference. Keep sketches local unless the user approves sending the canvas to the optional vision service.
- For a new Adventure body set `meshMode:'adventure'` with a biped explorer or a quadruped fox, wolf, cat, dog or horse. Robots stay segmented. Preserve the mesh mode of existing characters, including the Classic default when omitted.
- When a look is requested, use Studio.start(build,{style:'cinematic'}) with cinematic, dark-fantasy, cel, sci-fi or retro. Otherwise leave style and quality automatic. Studio selects Storybook for villages and cinematic for other scenes, adapting to load. Use classic only on request.
- Landscaped Studio.village scenes include Storybook lighting and detail automatically. Keep normal village.step and player.follow calls. Use style:'classic' for earlier daylight. Leave graphics quality automatic unless comparing budgets.
- For sword combat see assets/CHARACTERS.md. Supply action:{name:'sword',ready:keys.has('KeyG'),attack:keys.has('KeyF')} every equipped tick and check player.melee.contact and range. Check studio_info compatibility before editing a pinned game.
- In a village spread ...v.playerOptions() into Studio.player, keep movement unconstrained by street bounds, and set player.group.position.copy(v.start) at spawn and after player.reset(). The player input helper supports arrow keys. Add arrows:true to the player preset for desktop buttons.
- For third-person touch use Studio.start with {controls:{preset:'player'}} and player.step(dt,player.input(keys)) followed by player.follow(camera,dt). Left turns counterclockwise. Use stick:'strafe' only for lateral movement.
- Check the selected body in Motion and Try on trail. Export JSON from Library to transfer it. Preserve the full definition including appearance and drawing parameters. Embed it as data in the project and pass it to `Studio.player({character:spec})`.
- Add `player.group` once. At 60 Hz pass axes from −1 to 1 and sprint, crouch and jump flags to `player.step`, then call `player.follow(camera,dt)`. Supply terrain and solids for collision. Use the player controls preset and test turning, jumping and crouching on touch.
- For physics puzzles and multi-stage adventures use `assets context "physics puzzle"` and read `Physics puzzles and quest checkpoints` in assets/ENVIRONMENT.md. Start from `init DIR playground`. Study The Bridge Keeper's Debt in games/bridge-keeper/entry.js and run `node portable/verify_bridge_keeper.mjs`. Use the example's actual impact and body checks. Verify failure, retry and replay with controls on desktop and touch layouts.
- For debris that disappears after repeated hits, see looseHits, sim.strike and sim.launch in assets/ENVIRONMENT.md. The playground appearance() helper shows damage with cached surface textures.
- For destructible buildings see assets/ENVIRONMENT.md and building() in the playground. Build supports before dependents, use tilt for pitched roof boxes and keep trims attached to their physical member.
- For wood fire and water see Studio.combustion in assets/CHARACTERS.md. Set presets.flame.radius and presets.water.radius for area effects. Use fire.level(body) for flame size. Water removes one level per hit. Step fire before physics and use the playground for mesh-to-body mapping.
- For selectable arcade tools including the two-handed melee hammer see Studio.equipment in assets/CHARACTERS.md and the playground template for impact and launch callbacks.
- For a biped paintball marker see assets/CHARACTERS.md. Update Studio.paintball after movement and pass a world-space aim point and the list of paintable surfaces.
- Use the playground template for two-handed biped actions. See assets/CHARACTERS.md for pickup, carry, throw and player.setSolids. Animate the hands on simulation ticks and release the same body into physics.
- For an NPC or pose preview, use `Studio.character(spec)` and drive `rig.step` with local velocities in metres per second. Move the group separately. Check walk and run for bipeds or walk, trot and gallop for quadrupeds.

## Upgrade an existing game

Only on an explicit game upgrade request, confirm the target kit and use its launcher from outside the project. Run upgrade PROJECT on the trusted source folder. Keep the original intact. Read changes and warnings, repair only the candidate and repeat the command on the original path. Preserve the player's design, save schema and regression checks. Review screenshots and exercise actual controls. For review-required, add a meaningful scenario assertion or verify gameplay manually. Stop on failures. After successful review run upgrade PROJECT --adopt and give the backup path. Reconnect project tools. Use upgrade PROJECT --rollback with the same kit only on request. Never claim old saves were tested from metadata alone. See portable/README.md for recovery.

## First-run welcome

Check the existing geppetto entry and trusted Studio folder before downloading. Compare stable versions numerically. If current, verify the original kit, skip download and leave a working registration alone. Stop for ambiguity, downgrade or failed checks. For a new release, verify the ZIP checksum and extract into a fresh sibling folder. Run `doctor` and `--version` and check against the release.

For a new registration run `install-agent`. For an authorized upgrade run the new kit's `install-agent --from "OLD_KIT"`. On verify-existing check the existing kit. On switch-pending recheck the client's geppetto entry against plan.previous.server. Stop on custom options, mismatches or missing permission. Save the exact prior entry privately. Update only command and args using the client's native stdio settings. Never move games, change pins or remove old kits. Report the rollback path. Restore the previous entry on failed live checks unless the user changed it meanwhile.

The installer verifies the local server. Confirm studio_info.version matches the release and abrain_search returns a result after reload. If unavailable, tell the user to reopen the agent in the Studio folder and review any trust prompt. Do not claim the client is connected until confirmed.

Start the launcher with `start --agent=ID` using a stable lowercase agent name. If connected, append `--live-version=VERSION --templates=CSV` from studio_info.version and the actual studio_brief enum in your client. Compare that enum with studio_info.welcomeTemplates before passing the CSV. The longer templates list includes JavaScript starters. On stale tools reconnect and use `brief voyage` or `schema voyage` in the CLI meanwhile.

Keep the launcher running. Only relay its JSON message in this conversation after ready is true. Keep the URL private. Honor an existing idea directly, or ask one focused question. Offer the local library, a new game or sharing guidance. Ask before enabling sharing. Give the play link, controls, save location and one possible edit after testing. Use `--skip` to decline or `--replay` to repeat. Each agent has a local .studio-welcome-ID.json marker. Keep it when moving an installation.

## Host

Ask before installing on a live shelf or changing network access. Use host setup NEW_DIR outside the kit, package install FILE NEW_DIR/store and host start NEW_DIR/store PORT for an approved local shelf. Keep loopback unless the user explicitly requests LAN access. See the independent library guide.

For an existing HTTPS host use certificate CONFIG then pair STORE CONFIG NEW_FILE.html. Keep the pairing file local. Never install trust roots, change DNS, create a CA, expose a host or modify a firewall without explicit consent. No domain is required.

For voyage progress, use Saves at a port. Export a .gppsave before moving. Preserve the game ID and save schema across revisions. Use package migrate STORE NEW_STORE only with a stopped package host. Keep the source and move player progress separately.

## Transfer

Share only a ZIP. Use test DIR, export-tested BUILD_GAME_DIR FILE.zip and package verify FILE.zip. Extract and play index.html offline. Keep game-info.json and the player at the ZIP root. Only include explicitly approved sample .gppsave files under saves/. Test them with the game's manual import in an empty slot. Never collect private progress or publish without permission.

Offer editor DIR for human visual editing. Compare saved and draft at the same seed. Use At sea for voyage water. Save before testing, reload on external conflicts and never send the private editor link to other users.

## Small edits

Use studio_get or `get DIR FIELD` for the current revision. Use `set DIR FIELD JSON REV` for one change or `patch DIR FILE REV` for a batch. Add `--preview` for a dry run. With explicit `--edit` access use studio_edit. Refresh on conflicts. Use undo or redo with the latest revision. Keep module references and local overrides intact.

## Short projects

Use `init DIR TEMPLATE --description` for voyage, story, race or skirmish. Edit only game.json, leaving defaults out. Ask `schema TEMPLATE FIELD` or studio_schema for one setting. Check `describe DIR --expanded` or studio_describe, then validate and test. If cached tool choices differ from studio_info.descriptionTemplates, reconnect and use the CLI meanwhile.

## Sailing and trading with JavaScript

For a new trading game use `init DIR voyage --description`. Edit game.json to choose ports, cargo, goals and weather. Use `brief voyage` and `compose NEW_DIR FILE.json` only for custom JavaScript. That path omits the visual editor and built-in voyage saves.

Use studio_brief and studio_compile only for the JavaScript workflow. Preserve gameplay defaults and change one step at a time. Run balance DIR 42 for trusted skirmish projects. Keep scenario checks for narrative goals and replay failure cases.

## Combining JavaScript world components

Run `capabilities pirate trading duel HUD naval` or ask studio_capabilities before rebuilding a feature. Studio.exchange supplies prices, cargo and gold. Studio.encounter supplies the duel state machine. Studio.hud displays status bars. These work inside Studio.start. Studio.quest and Studio.voyage start their own loops. A missing search result means coverage is unknown.

For a JavaScript world, list sibling files in studio.json with `"modules":["world.js","ui.js"]`. Use static relative imports with extensions, for example `import {mount} from './world.js'` in entry.js. Use 1 to 64 lowercase filenames starting with a letter, with digits, underscores or hyphens. The combined limit including entry.js is 2 MiB. Linked files, npm packages and outside imports are unsupported. Use `focus DIR --file=world.js --lines=1-4` or studio_focus with file and lines. Preview watches listed files. Keep the original sources alongside the playable export.

## Extending a world safely

Give a small model the relevant contract and one editable callback at a time. Retrieve only guides for the requested genre. Use validate DIR and a short browser scenario before asking for more code. Verify the proposed success path with actual positions, reach, time and key codes.

- Studio.start(({scene,camera,actions,seed,random})=>{ ... }) receives the existing scene and camera. Return the tick function after setup. Use Studio.THREE.Mesh and the listed constructors. Studio.ui(actions) creates an optional overlay.
- Studio.voyage owns the loop. Add setup({parts,actions,ledger,ui,ship,scene}) in its options. The voyage HUD differs from Studio.ui. Keep the handle returned by parts.use(id,{initial,step(api,dt,input,tick){...}}). Read api.state and input.keys, input.state. Persist JSON state only.
- Voyage handles Space, Enter, F, T, M and R before custom systems run. Read input.state.mode and port after a transition. Choose separate bindings for additions. Keep ledger.gold read-only. Use layout:true for continuous travel. Review assets/WATER.md for combat, climates and docking. See assets/WORLDS.md for journal, residents and wildlife.

### Changing controls

For a project-wide keyboard change, merge `"defaults":{"keys":{"KeyF":["KeyH"],"Space":["Enter","KeyP"]}}` into studio.json. Keep other defaults intact. Keys on the left are the original keyboard codes. Values are physical alternatives. A replacement removes the previous physical shortcut unless you list it. A physical key can only belong to one replacement. Check the destination key was free or explicitly swap both. Rebuild and test key-down and release, touch, help, pause and replay. Keep controls metadata and authored tutorial text in sync.

Use the `keyHint('KeyF')` function supplied in the Studio.start callback to show the effective shortcut. Use actions.define for new buttons. Keep simulation logic on logical codes. Never test the physical aliases again after the preset has mapped them. The project map applies to Studio.start keyboard state before preset bindings. It leaves touch, controller and previously recorded logical inputs alone. Direct DOM key listeners bypass the map.

### Composing a world

- Call Studio.voyage(options) alone or return Studio.mountVoyage(ctx,options) from a single Studio.start callback. For a trading game keep Voyage and add setup({parts,ledger,hero,ship}) for new systems. Read assets/WATER.md and assets/WORLDS.md. Register fights with parts.track and damage state with parts.entity.
- Use ctx.actions.define for semantic actions. Edit defaults.actions in studio.json for keyboard, controller, label or touch overrides. Use defaults.keys for preset aliases. See assets/CONTROLS.md.
- For wildlife use seabirds, fish, insects or rabbits. Run capabilities and assets context for the requested mechanic before writing a new helper. Verify the exported game through restart, load and retry.

## Check generated JavaScript

Use one coherent source per file. Strip Markdown fences before saving. If a response contains competing drafts, ask for one complete revision before editing. Run studio_validate after a small change. Check the reported line and enclosing scope against studio_api. A local function can share a built-in name. Keep valid project extensions and verify actual behavior before changing them.

## Exact capability checks

Call studio_contract with a case-sensitive path such as Studio.wildlife, Studio.character, ctx.actions.define, parts.use or Assets.make/open-ocean. Match the returned kit version and engine layer. Use studio_api and ABrain to discover terms. Confirm them against the contract. An exported name alone gives no signature. Unverified can be a valid local extension. Inspect its source before changing it.

For creatures, distinguish decorative groups from articulated rigs and separate body, movement, abilities and role. Keep a requested species in a project module if no built-in fits. Never silently substitute a generic animal.

## Review source locations

Run validate DIR or studio_validate on saved code. Check findings against the file and revision, including line and column. A method outside the sampled API can be a project extension. Use Studio.character for supported rig styles and a local module for original anatomy.

## Project extensions and Workshop creatures

Use the Creatures tab in a fresh workshop to select anatomy, species, movement, abilities and roles. The default movement sets are editable. A role such as livestock can apply to any body. For JavaScript worlds declare studio.json extensions as an array, for example [{"id":"ridge.flier","version":1,"kind":"animal","methods":["soar"],"parameters":{"size":{"type":"number","default":1}}}]. Register once in the project with Studio.extensions.register("ridge.flier", options => ({soar(){return options.size}})). Use Studio.extensions.create("ridge.flier",{size:2}).soar(). Declare dependencies as requires with exact integer versions. Use validate for local declarations. Ordinary project functions and imports require no registration.

## Portable creatures and lifecycle

In Creatures, save a copy in this browser or export JSON to transfer it. Use Studio.characterFile(data) for versioned packages or a legacy rig. Mount a declared factory with Studio.extensions.mount(parts,"local","ridge.flier",options). Provide initial, step, present, reset, restore and dispose hooks as needed. Track cleanup with context.own(callback) and context.listen(target,event,handler). Preserve the prior save when migrating. Trusted project code runs in the game.

## Guided editing and character tools

Run diagnostics DIR or studio_diagnostics after edits. Grouped warnings appear in preview and focus. Use the report revision to reject stale MCP checks. Run validate and browser tests before relying on the result. For character data, use character OP JSON or studio_character_OP with input. Operations are create, describe, edit, pose, animate, validate, test, library and export. Create takes name, kind and definition. For edit supply file, revision and patch. A pose uses clip, tick and pose with joint names mapped to XYZ radians. Animate uses frames. Library lists supplied items and available body plans. Export returns portable JSON. Tools leave your files untouched.

## Pose preview and runtime feedback

In Workshop Creatures select a joint, edit XYZ angles in degrees and key a pose on the timeline. Blend interpolated offsets with the built-in motion. Preview behavior and choose a test backdrop. These are study environments. Use actual gameplay tests for collision, dialogue and combat. Use character preview with a file and optional tick, or studio_character_preview on a trusted local connection with --inspect. Check window.studioAdvice in loopback preview for runtime hints. Static module calls use a preview-only position map when available. Unresolved locations refer to the generated scene. Exports do not include these hooks.

## Check an unsaved draft

Pipe one JavaScript entry into studio response or pass text to studio_response. A single plain or JavaScript fence is accepted. Split or mixed replies need a new single entry. Locations refer to the original reply. The checker never runs or saves code. Inspect guidance, then check saved files together with studio_diagnostics for module and project context. Preserve custom species and capabilities.

## Workshop animation clips

Choose a clip under Pose and motion, or name and add another. Key and remove poses independently. The selected clip follows the creature onto the ground trail. Use clip with an exact name for character preview or test. The default is the first clip. Trail collision uses a ground player proxy. Motion previews do not supply flight or swimming controls.

## Creature Workshop

Use assets context creature for a runnable rig example and contract Studio.creature for supported options. Specify species independently of body plan. Use roles for livestock. Workshop can save and import creature JSON. Treat motion, backdrop and behavior previews as studies. Verify collision, navigation, state and gameplay in the destination project. Keep dependencies with the project.

## Repair built-in calls without changing the brief

Keep the full ctx passed to Studio.start. Return Studio.mountVoyage(ctx, options) from that callback. A creature update takes a simulation tick and a motion string. Apply joint offsets after updating the base pose. For an action without a keyboard shortcut, omit keyboard. Check the first warning and revalidate. A clean draft still needs a playable objective and reset test.

### Large games and fresh sessions

When a host supplies Studio staged session instructions, finish one small change and return the requested handoff. Use the existing project after each restart. Carry forward unfinished goals and current checks. Ordinary clients can offer a fresh chat at a checkpoint. The host owns context rotation. Keep hidden test keys and automatic solutions out of the playable build. Exercise a route with normal player inputs in scenario.json.

For ambitious JavaScript world or drive games, preserve the exact player request with studio_create_roadmap on a project connection authorized with --stages. Plan small, ordered, playable increments with observable acceptance checks. Use studio_resume at each new session and studio_stage_brief for missing details. Read only relevant source ranges. Before editing, use studio_require_test to preserve a meaningful failing scenario. Check both the intended result and an input that should not trigger it. Stay within task.modules when present. Build one stage, test its inputs and inspect its image. If completion returns the same stage, read handoff and fix the reported failure without changing the assertion. Save a short studio_checkpoint before a reset. Split oversized tasks with studio_split_stage. Only complete after checking all requirements and replaying assertions with studio_complete_stage (--stages --inspect). Replay earlier checks with studio_verify_stage. See portable/README.md for the CLI and client coordinator. Let the coordinator own writes if it is managing the session.

For each applicable stage, declare independent behaviors before implementation. Use studio_acceptance to compare idle and input runs. Include separate acceptance items so Studio can split stalled work after three saved attempts. Re-read studio_resume after a failed check. For spatial relationships, declare links in inspection.json and inspect named focus groups. Compare the actual image against the quality warnings for shape detail, background and composition. See portable/INSPECTION.md.

## One-shot installation checks

Use the exact command and arguments from install-agent. The installation field lists the verified runtime, launcher, version, available tools and local knowledge. Never derive a folder name from a version. Registration remains pending until the client connects. Restart the client and compare studio_info with the expected version. Use start --agent=setup --exit-after-welcome for a single welcome response with no browser or background server. Existing interactive start behavior remains available.

Pass challengeId with the five colors from the current studio_vision_check image. Clients without pixels can send imageAvailable false. A stale or invalid response needs a fresh challenge. Transport alone cannot verify model vision. Legacy answers without IDs still apply to the current challenge.

Use install-agent --registered SERVER.json with an explicit UTF-8 JSON export containing mcpServers.geppetto to compare the registered runtime and launcher to this kit. This reads metadata only and never runs the supplied command. A match still requires a fresh session check.

## Search across tools

Run discover "cottage and bell" or call studio_discover with query. Follow each result's action. Check missing needs before choosing a template. A related contract can support custom work without providing the finished object. For a catalog ID try discover harbor-bell --example --thumbnail. The optional MCP flags example and thumbnail return a world entry and a separately rendered image. Preview runs only bundled code offline and never opens a project. Existing studio_assets and guide searches remain available.

## Register catalog selections

For a pinned JavaScript world use register PROJECT REQUEST.json. With an explicit --edit connection call studio_register with request {"assets":["harbor-bell"],"modules":[]}. Review all literal asset dependencies and static sibling imports. Repeat the same request with apply set to the returned revision. Inspect changed before resubmitting. A successful write returns a private backup containing the prior studio.json text and installed SHA-256. Restore before only if the current manifest still matches installed. Run diagnostics PROJECT then test PROJECT. Review dynamic calls manually. Search never registers anything.

## Structured requirements

Start a JavaScript world with stage increments DIR FILE.json or studio_increments on a --stages connection. Keep the full player message verbatim in vision. Map every requested outcome to a separate requirement, even if deferred. Use stable IDs in prerequisite order. Example

    {"goal":"Light the beacon","vision":"Light the beacon with E.","questions":["Should it stay on?"],"requirements":[{"id":"light","text":"Activate with E","priority":"must","field":"state.lit","negative":false,"positive":true,"modules":["entry.js"]}]}

Give defer a reason to leave an item pending. Use stage require and complete with distinct scenario steps asserting both exact values on the same field. Verify the actual result in play separately. Use stage progress to inspect evidence. A missing or changed report blocks completion. For new feedback append with stage feedback DIR FILE.json or studio_feedback using digest and requirement. Checkpoint edits before feedback. Existing schema 1 roadmaps keep their original workflow. Only new increments plans use schema 2. Keep .studio private. An existing focus.json remains independent.

## Client session adapter

Pipe JSON to stage meter before sending each request. For example {"input":38000,"toolBytes":3000,"response":4096,"reserve":4096}. Use the measured current input and only the pending tool increment. Supply toolTokens if measured. For an unmetered client give estimated instead of input and record overage. Compact at 40000, checkpoint at 50000 and rotate before predicted input plus reserves exceeds 65000. A nonempty fallback reason permits up to 100000. Never send a restart decision. Archive full tool results locally and summarize oversized results.

The host owns resets and durable receipts. Pipe {"state":{},"packet":{"session":"new-id","before":"revision-A","after":"revision-B","exit":0,"reply":"STUDIO_NEXT"}} to stage transition. Persist the returned state for the next call. Supply observed file digests, pending {before,expected} if a write was in flight, and flags approval, unavailable, providerChanged, compression or boundary when applicable. Only set verified to the current digest after independent verification. Stop on blocked, inspect disk on inspect, start a distinct chat on resume. Never replay an uncertain write. Keep full history outside prompts.

Use stage handoff DIR with {} on stdin or studio_handoff to resume manually. For stage session send brief, request, usage and handoff with selected ranges [{file,from,to,text}], revision, api, assertion, diagnosis and next. Metered hosts use the budget instead of a fixed number of turns. A server cannot clear client history.

For exact structured briefs the client can set STUDIO_PLAYER_BRIEF only in the new project's server process or stage increments invocation. Set it to the original text directly. It overrides vision at creation, returns briefSource host and never changes existing plans. Keep it out of global settings. With no host text, copy the request including punctuation.

For repeated abrain_search calls supply known as an array of up to 100 record_id@digest strings from cached citations. Matching passages return just their citation. Changed passages still return text. Use abrain_read if the prior passage is no longer available.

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

Use studio_navigate with a named plan for trusted waypoint recording. Read INSPECTION.md. Replay controls and compare the matched idle run before claiming progression.

Use studio_frame on inspection runs for full PNG or crop. Check vision status and compare moving, idle and failure views before visual claims. Treat clipping, reach and occlusion as advisories.

Separate state smoke checks, independent progression evidence and delivered route coverage. Never infer a branch from a sibling route or a player verdict from a model observation.

World layer Studio.sockets({rig:Studio.character()}) — Use named sockets to follow animated joints and change mounts without editing the skeleton. Existing projects opt in.

World layer Studio.transitions({actor:rig}) — Play timed approach, reach, grasp, carry, mount, dismount, walk, run, bank, turn, crouch, jump, react and release with one active transition per rig. Existing projects opt in.

World layer Studio.company({members:[{id:'cart',x:0,z:1}]}) — Command escort, recall, regroup, flank, follow, hold or patrol groups with stable IDs. Existing projects opt in.

World layer Studio.assembly({design:{bodies:[],links:[]}}) — Use assembly for a tow, joint, counterweight pulley or rotating winch on the 60 Hz physics solver. Existing projects opt in.

World layer Studio.session({gameId:'investigation',record:120}) — Coordinate player saves, dialogue, objectives and input through session, separate from author roadmaps. Existing projects opt in.

World layer Studio.setting({scene,camera,id:'alpine-pass'}) — Choose a seeded setting with a safe central walk, pose, climate, prop family and landmark. Existing projects opt in.

For a world increment, match a physical or story outcome to a tested recipe. Declare the positive and idle results first. Try rescue-vehicle, herd-escort, evidence-mystery, mechanical-puzzle, character-chase, settlement-defense, racing-line or close-combat. Use project modules for special geometry or behavior. Keep game-specific rewards in the project. Replay unchanged controls after substitution and feedback.


## Before handing over a game

Compare the original requirements with the controls a player can actually use. Keep unresolved items visible. A stage result alone does not run progression or route-check. Check the exported route and a matched idle or failed attempt. If a newly added obstacle changes travel time, investigate the two traces before revising a scenario. Preserve the intended outcome and negative control. Keep test-only shortcuts out of the player build.

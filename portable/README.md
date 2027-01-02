# Geppetto Studio v0.88.0

**You need Geppetto Studio to make and export games. You don’t need it to play them.** Every game ZIP is self-contained. Extract the entire ZIP into a folder and open `index.html` in a compatible browser. Keep all files together. You can play offline without Studio, an AI model or a server.

Read [release notes](../RELEASE-NOTES.md) for this kit. For offline help, use `brain read release-0` for the overview and topic IDs, then `brain read release-7` for game upgrades or `brain read release-9` for [ZIP export](#keep-the-tested-files). See `brain read release-10` for [portable saves](#ship-sample-saves). Agents can call `abrain_read` with the same IDs or `abrain_search` for “system requirements”, “remote play”, “upgrade Studio” or “upgrade game”.

## System requirements

Download the ZIP for your operating system and CPU. Choose x64 for Intel or AMD, arm64 for Apple silicon and other ARM64 devices. Linux builds target glibc. Extract the whole archive to a writable folder. On Windows use a short location such as C:\Games\Studio to avoid long paths. Keep the folder together when moving it. GitHub's automatic source archives do not include the runtimes.

Use a current browser such as Chrome or Edge with hardware acceleration enabled. Games automatically try WebGPU and then WebGL 2. Both paths run offline with the same controls and simulation. WebGL 2 keeps lighting, animated water and shadows but skips expensive screen effects. Use built-in materials for portability. Custom WGSL-only effects still require WebGPU. Older exports keep the player they shipped with. To update a trusted source project, see [Upgrade a game](#upgrade-a-game-without-restarting-development).

**Remote play on a private LAN requires HTTPS.** The host needs a certificate matching the name or IP in the play link. Each player’s device must trust the issuer. Keep keys private and never bypass certificate warnings. Local offline play needs no certificate setup. [Connect another device](#connect-another-device).

[First game](#your-first-game) · [Upgrade](#upgrade-and-rollback) · [Agent setup](#connect-an-agent) · [Project formats](#template-compatibility) · [Testing](#testing-with-any-agent) · [Offline ZIP](#keep-the-tested-files) · [Troubleshooting](#troubleshooting)

The examples use the launcher in the extracted kit. In PowerShell run `.\studio.cmd doctor`. On macOS and Linux run `./studio doctor`. Prefix commands such as `init`, `test` and `discover` with that launcher. Replace uppercase placeholders with your own paths. Quote paths that contain spaces.

| Your goal | First step |
| --- | --- |
| Play a game someone sent you | Extract the entire trusted ZIP, then open `index.html`. |
| Learn Studio without an agent | [Customize Wrenlow](#your-first-game) and save it to your library. |
| Build a trading voyage | [Create a description](#start-with-a-description), then [compare edits](#visual-editor). |
| Write custom rules | Start a [JavaScript world](../assets/WORLDS.md) or [multi-zone campaign](../portable/CAMPAIGNS.md). |
| Add characters, vehicles or effects | [Characters](../assets/CHARACTERS.md) · [Driving](../assets/DRIVE.md) · [Water](../assets/WATER.md) · [Environment](../assets/ENVIRONMENT.md) · [Audio](../assets/AUDIO.md) |
| Work across sessions | [Track requirements](#structured-requirements) and [resume a stage](#staged-development-for-large-games). |
| Check a game before sharing | [Run a scenario](../assets/TESTING.md), [inspect a scene](../portable/INSPECTION.md) and [export the tested files](#keep-the-tested-files). |

## Start here

Windows users can double-click **studio.cmd**. On macOS or Linux run **./studio** in the extracted directory. Use an extractor that preserves Unix executable permissions. The welcome screen opens in your browser. Keep the launcher window open and the printed link private. Press Ctrl+C there to stop Studio. Use `./studio start --no-open` to open the printed link yourself or `./studio menu` for the text menu. No package manager, administrator rights or runtime downloads are needed. The bundles include Node 24, CPython 3.14, ABrain 0.6.1 with local embeddings, SQLite and the native game builder. See runtime/target.json for component sources and checksums.

### Your first game

1. Choose **Start tutorial**. You can do this without an agent. Name your copy of Wrenlow and choose the season, music and seed. The seed lets you repeat the same world settings.
2. Choose **Build & play**, then click inside the game. Walk with W/S, turn with A/D and drag to look around. Visit a house and press J to check the journal. Choose **Try another build** to compare the same seed across seasons. Each build creates a separate editable folder under `projects/`. You can resume the current tutorial while the launcher is running.
3. Choose **Add to library** to keep the build you played on this computer. Open the library to replay it or download its offline ZIP. The original stays available. The ZIP contains the player. Keep the project folder for editing.
4. Copy the suggested prompt to continue with your agent. Find the seed and season under `defaults.seed` and `defaults.village.season` in your project's studio.json.

### Upgrade and rollback

Use the [install prompt](https://geppettostudio.online/download/) to check for updates. A healthy installation at the latest stable version needs no new download. If Studio cannot identify a single trusted installation or the latest version, keep your current kit until the ambiguity is resolved.

1. Keep the old folder and save the exact existing geppetto entry. Download the matching desktop ZIP for the new release. Check its SHA-256 against SHA256SUMS.txt and extract into a separate folder named for that version.
2. Confirm the new launcher version matches the release. From the new kit run `install-agent --from "OLD_KIT"` with the old folder path. The command checks both kits and verifies the candidate locally. It never edits agent settings. For a matching version, verify the original kit and leave it in place.
3. Only switch a standard read-only entry matching the previous command and argument list. Keep other settings intact. Pause on custom settings, extra permissions or a conflict. Reload your client and check studio_info.version and abrain_search. If the new connection fails, restore the exact saved entry and reload the client.
4. Keep the original kit for its library and pinned games. New games use the new kit. To work on an older game, use its matching launcher. Upgrading Studio never authorizes a game migration.

### Upgrade a game without restarting development

Use the target kit's launcher from outside a trusted, standalone source project. The command runs local project code in a browser. It never downloads a toolkit. Close editors and servers holding the project before switching folders.

~~~text
.\studio.cmd upgrade my-game
.\studio.cmd upgrade my-game --adopt
.\studio.cmd upgrade my-game --rollback
~~~

Run the first command to create or recheck a sibling copy in .my-game.upgrade-VERSION/candidate. It preserves project files, game identity and save schema, updates the candidate toolkit version, checks assets and API calls, builds and captures a screenshot, then runs scenario.json and playtest.json when available. The original retains prior builds. Only referenced pixel baselines are copied. See report.json beside the candidate and portable/compatibility.json for release changes. Resolve links and nested Git repositories before copying.

Fix only the candidate. Repeat the first command after editing. Inspect the screenshot and test controls before adopting. Observation alone leaves gameplay unverified. Add a scenario with expect or manually check play when assertions are missing. Check existing player progress separately. Adoption confirms this review and swaps the verified candidate into the original path. Reconnect project tools and refresh previously shared exports separately.

Rollback is optional. Use the same target launcher. It restores the original folder including builds and retains the newer project in a history folder. Keep both kits. If the original changes during review, archive the entire pending sibling folder separately and start a new check. If interrupted between renames with the game path empty, restore the original subfolder to that path before continuing. This workflow is separate from package store migration.

### Persistent game instructions

Run the packaged launcher from the verified kit. First preview the exact paths for **one** client. Replace PROFILE and WORKSPACE with absolute directories. For Hermes use the active HERMES_HOME, for Codex use the user home containing .codex and .agents, and for Claude Code use the active .claude directory. These examples assume standard layouts. For redirected or managed profiles, check the paths before applying or use manual setup.

```text
studio.cmd session-guide hermes PROFILE --workspace WORKSPACE
studio.cmd session-guide hermes PROFILE --workspace WORKSPACE --apply
studio.cmd session-guide hermes PROFILE --remove
```

Substitute codex or claude as needed. On macOS and Linux use ./studio. Preview is read-only. Apply installs a game-specific startup reminder and geppetto-studio skill. Hermes uses SOUL.md and skills/game-dev, Codex uses .codex/AGENTS.md and .agents/skills, and Claude Code uses CLAUDE.md and skills. The client handles MCP registration separately. Other clients can copy the startup guidance from the installation result into their persistent project instructions.

For Hermes, pass the games workspace and repeat --skill-root DIR for each configured skills.create_dir and skills.external_dirs location. Setup checks the profile, project skill directories and supplied roots for competing Studio skills, including renamed folders with the same declared name. Resolve linked directories and custom conflicts manually. Only after explicit approval, preview again with --retire-legacy and repeat with --apply. This backs up and removes only the two known game-dev legacy SKILL.md entry points, preserving supporting files. Profile changes invalidate the generated skill snapshot. Restart Hermes and verify the active skill list contains exactly one geppetto-studio and neither legacy skill before starting a game. A file check alone cannot verify a running session.

Review the reported legacy files and any client-specific overrides. In particular check for an older operating card, hardcoded kit path or launcher-only workflow. Offer to back up and retire only conflicting Studio directions after approval, or choose a clean games workspace. Never silently replace a custom skill. Repeating setup leaves matching files alone. The backup directory holds a manifest and originals. For first-time rollback use --remove. For upgrade rollback restore originals from that run only after confirming the installed hashes still match. Preserve later edits. Restart the client after registration or guide changes.

**Fresh-session acceptance** is separate from server health. Start a new chat in the intended workspace with no previous game history. Send only the player brief from freshSession.brief. Do not hint at tools or paste installation instructions into that chat. Review the actual calls in order. Check studio_start, studio_info with the expected version, the visual challenge, local abrain_search and studio_assets hits before the first edit, and a relevant studio_contract. Verify a new build and an input-driven outcome with studio_scenario on a separately approved inspection connection or the equivalent CLI scenario. Keep the transcript, project revision and screenshot locally. A missing tool, unsupported image input, untested build or manual hint means the full check is still pending. Do not claim success from a server handshake alone.

### Automatic setup

The install prompt works with clients that launch local MCP servers over stdio. After checking the kit, the agent runs `install-agent` without arguments. Studio tests a local ABrain search and reads the matching guide, then returns the verified server definition under `mcpServers.geppetto`. This step leaves settings unchanged. The agent registers the command, argument list and environment through its own client. Clients that require interactive approval may need you to finish setup.

Open **MCP Connection** and choose **Run diagnostics** to test the local server independently of your agent. For manual setup, copy the settings and add the geppetto server in your client. Preserve existing entries. If you move Studio, update the paths in your client. The MCP registration command leaves client settings unchanged. Use session-guide separately to manage the game instructions.

Restart your agent, open the Studio folder, review any trust prompt and ask the agent to call studio_info. Give it permission to edit your project and run the launcher. Try this prompt.

> Read skills/geppetto-studio/SKILL.md. Use the bundled launcher to create a village study called Valley, set the season to autumn, build it and show me the result.

You supply the agent and model. Local builds work offline. A cloud agent may still need network access.

## Play first

Run `./studio library serve library 8090` and open the printed address in Chrome or Edge. The included Wrenlow-in-the-Vale is Geppetto's original village explorer rebuilt with this release. Walk with W/S or up/down, turn with A/D or left/right, sidestep with Q/E and drag to look. Use Back to return to the shelf. Download ZIP preserves the player and Three.js notice together. Press Ctrl+C to stop. The library runs locally.

## Make a game

Use a new folder for each project. In the last command replace RUN_ID with the actual run folder printed by the test. Keep the first three commands separate from the export until you have checked the result.

```sh
./studio doctor
./studio init valley wrenlow
./studio test valley
./studio export-tested valley/builds/RUN_ID/game valley.zip
```

Use a fresh folder and ZIP name. Use playground for arcade physics, throwing loose crates, craters and support collapse. See assets/ENVIRONMENT.md for limits and controls. Replace wrenlow with workshop to open the Character Workshop, or use village, world or drive for a component study. See assets/CHARACTERS.md for touch controls and character export. Edit valley/entry.js for game rules and interactions. Keep reusable assets in the toolkit. In valley/studio.json choose mode world or drive, add catalog IDs to assets, and choose music such as ambient or null. The version pins a project to this kit. Keep older kits with existing projects. For a requested migration use the game upgrade workflow above.

`build valley` writes a fresh builds/run-*/game folder and build.json. `test valley` also opens a temporary browser profile, checks graphics startup, steps 60 ticks and saves test.png beside the game. Use trusted code only. Inspect the picture, play and listen separately. Set GEPPETTO_BROWSER to an absolute Chrome or Edge executable if discovery fails. The doctor checks dependencies. Only a browser run checks the GPU.

## Connect an agent

Give your editor access to the extracted folder and your project. Install skills/geppetto-studio as a folder in your agent's skill directory, or ask it to read skills/geppetto-studio/SKILL.md. Try asking it to create a village study, change the season and test the result. A shell and file editor suffice. You supply the model and its permissions.

For MCP run `./studio connect`. Merge the printed server entry into the client's stdio configuration. For clients with other schemas copy command, args and env. Regenerate it after moving the folder. The command leaves your profiles alone. Restart the client and call studio_start. Read-only tools include studio_context, studio_assets, abrain_search and abrain_read. `connect valley` also grants studio_build on that specific trusted project. Use a separate entry per project. Use `connect valley --inspect` only if you also want to grant browser execution through studio_inspect and studio_playtest. The Journey test saves a player ZIP in its build folder. Source editing stays in your agent's normal workspace permissions.

ABrain reads the bundled wheel with the included isolated Python runtime. Try `./studio abrain --help` for its standalone host CLI. Your host supplies approved documents and grants. Git-backed collections additionally require Git. Studio's built-in guide search works without Git and uses the bundled reference library with section digests and revision IDs.

```sh
./studio brain search village
./studio brain read village-1
./studio assets context controls
./studio assets pick lake
./studio assets card alpine-lake
```

Use record_id from search for exact reads.

## First-run welcome

After verifying the desktop ZIP against the release checksums, run `doctor` and `--version` in the extracted kit. Stop on a mismatch or failed check. Start the launcher with `start --agent=ID` using a stable lowercase agent name. If connected, append `--live-version=VERSION --templates=CSV` from studio_info.version and the actual studio_brief enum in your client. Compare that enum with studio_info.welcomeTemplates before passing the CSV. The longer templates list includes JavaScript starters. On stale tools reconnect and use `brief voyage` or `schema voyage` in the CLI meanwhile.

Keep the launcher running. Only relay its JSON message in this conversation after ready is true. Keep the URL private. Honor an existing idea directly, or ask one focused question. Offer the local library, a new game or sharing guidance. Ask before enabling sharing. Give the play link, controls, save location and one possible edit after testing. Use `--skip` to decline or `--replay` to repeat. Each agent has a local .studio-welcome-ID.json marker. Keep it when moving an installation.

## One-shot installation checks

Use the exact command and arguments from install-agent. The installation field lists the verified runtime, launcher, version, available tools and local knowledge. Never derive a folder name from a version. Registration remains pending until the client connects. Restart the client and compare studio_info with the expected version. Use start --agent=setup --exit-after-welcome for a single welcome response with no browser or background server. Existing interactive start behavior remains available.

Pass challengeId with the five colors from the current studio_vision_check image. Clients without pixels can send imageAvailable false. A stale or invalid response needs a fresh challenge. Transport alone cannot verify model vision. Legacy answers without IDs still apply to the current challenge.

Use install-agent --registered SERVER.json with an explicit UTF-8 JSON export containing mcpServers.geppetto to compare the registered runtime and launcher to this kit. This reads metadata only and never runs the supplied command. A match still requires a fresh session check.

## First game with an AI assistant

Read [START-HERE.md](../START-HERE.md). The bundled skill works with any agent that can read files. MCP clients can call studio_start. Try `init island adventure`, `validate island`, `playtest island` and `preview island` with the launcher. The local library includes Wrenlow, Physics Playground and The Bridge Keeper's Debt.

- `recipe` lists reusable gameplay functions. Try `recipe salvage` or `recipe tower defense`. Adapt thresholds and identifiers to your project. Each includes dependencies, examples, failure cases and performance advice. For inventory use a Set as shown in the recipe description.
- `api` lists concise reference cards. Try `api Studio.combustion`. Other topics use guide search. See [game design](../assets/DESIGN.md) for pacing, level design and feedback.
- `plan DIR` reads project notes and their digest. `focus DIR` reports the current revision. Record decisions, interfaces, the last verified state and the next test in focus.json. A project is never added to the bundled embedding index.
- `validate DIR` checks syntax and common API mistakes without executing game code. `review DIR` combines these checks with a design checklist. These cannot grade fun, visual polish or frame rate. Use inspect, screenshots and playtesting.
- `playtest DIR` runs a trusted playtest.json at 960 × 620 and 390 × 844 with touch emulation. Use a list of up to 80 actions. Include at least one assertion. Use {"button":"Gravity"}, {"tap":[300,373],"mobile":[71,430]}, {"key":"KeyW","ticks":30}, {"wait":10}, {"text":"Retry"} or {"stage":2}. Stage checks require window.quest.stage. The browser advances a tick after each action or the requested wait. The adventure route tests the first two puzzles. For the complete example route, from the kit root run `runtime/node portable/verify_bridge_keeper.mjs` (Windows `.\\runtime\\node.exe portable/verify_bridge_keeper.mjs`). Use portable/verify_playground.mjs for the sandbox.

For MCP use studio_start, studio_recipe, studio_api and studio_context. Pass seen as an array of passage IDs and limit as a character count for context. abrain_search supports count (1–5) and exclude (prior record IDs). With a trusted project connection use studio_plan, studio_focus, studio_validate, studio_review and studio_build. Browser tools studio_inspect and studio_playtest require --inspect. Use `connect DIR --plan` only to permit studio_save_plan to update focus.json using the current digest. These permissions are independent and can be combined. Keep one writer at a time. Other editing requires an editor.

The default offline ABrain library includes precomputed vectors for every passage across the bundled guides, design advice, recipes, asset descriptions and parameters, API cards and authoring notes. `brain status` reports the record and passage counts. `brain explain` reports preindexed for a verified local lookup. The first search encodes the query alone. A missing or stale index uses live encoding, with lexical fallback when embedding fails. Read original source for complete examples.

## Template compatibility

| Project source | Visual editor | Built-in voyage saves | Game export |
| --- | --- | --- | --- |
| Voyage with game.json | Yes | Yes, while ashore | ZIP |
| Story, race or skirmish with game.json | Yes, supported fields | No | ZIP |
| JavaScript, campaign and journey projects | No | No | ZIP |

Share the tested ZIP. Keep the original project for module relationships and undo history. Each save schema keeps its own slots. Returning to an older schema restores its last compatible progress.

## Start with a description

Run `init salt voyage --description` in a new folder using the Studio launcher. Open `salt/game.json`.

```json
{
  "schemaVersion": 1,
  "template": "voyage",
  "title": "Salt Passage",
  "ports": ["Amber Bay", "Cape Rose"]
}
```

Leave out settings you like. To start with 150 gold, add `"economy": {"startingGold": 150}` after a comma. For calmer seas add `"ocean": {"foam": 0.25, "swell": 0.025}`. Water settings apply while sailing. The harbor keeps its sheltered water. Restart resets cargo and restores the selected amount of gold.

1. Use `schema voyage economy` for just the trading options. Use `describe salt` for the original data or `describe salt --expanded` for resolved settings. The connected read-only tools are `studio_schema` and `studio_describe`.
2. Run `validate salt`, then `test salt` and `preview salt`. Walk with arrows, press T to trade and Space to board or land. R restarts.
3. Run `export salt salt.zip` to copy the last successful test. Retest after every change. Each description build records a SHA-256 digest of its playable files in build.json. Keep the tested build directory for comparison.

| Template | Required beyond schemaVersion, template and title | Optional settings |
| --- | --- | --- |
| voyage | 2 to 5 distinct ports | goods, captain, goal, flag, mood, economy, ocean |
| story | 1 to 8 steps | village, ending |
| race | None | theme, layout, laps |
| skirmish | None | difficulty, mood, range, angle |

Use UTF-8 JSON up to 64 KiB. Supplied fields override template defaults individually. Lists replace the entire list. Remove a field to restore its default. Rebuild after edits. Studio preserves your sparse file and keeps previous builds if validation fails. Keep the toolkit pin, template, source and game ID in studio.json. A description project has no entry.js. Existing JavaScript projects and the brief workflow below continue to use entry.js.

## Visual editor

Run `editor DIR` for a trusted game.json project. Open the private loopback link. Search for a property or use Tab to move between controls. Adjust settings to rebuild a separate preview. The active game remains unchanged. **Compare saved** shows the last saved description alongside your draft. Voyage projects include **At sea** for a matched seed and route. Switch back to **Play** for interactive controls.

Review **Pending edits** before **Save changes** or Ctrl+S. Reset removes an optional override or restores a required field. Use Undo and Redo after saving. If a file changes outside the editor, review your draft and reload. The editor never merges conflicting revisions automatically. Shared module contents, new list entries and complex story dialogue still use the JSON file. Preview rebuilds restart the scene. Your save slots remain separate.

Choose **Shuffle** to preview a new scene or enter a seed and press **Preview**. Select a recent seed to revisit it. **Compare saved** leaves the current project on the left. In a voyage, use **Street** or **At sea** for a repeatable view. The **Saved** button restores the saved variation while preserving other pending edits.

Choose **Keep seed** to store your selection in game.json. If you changed other properties, **Save changes** saves them together. Undo restores the previous choice. A saved seed overrides the project default. An explicit URL seed temporarily overrides both. Available variation depends on the template.

Choose **Test and export ZIP** after saving. A successful 60-step smoke test creates tested.zip next to that build. Play through the intended route before distributing the ZIP. Nothing is published automatically. Stop the editor with Ctrl+C.

## Edit one property

Run `get DIR economy.startingGold` for the value and revision. Use `set DIR economy.startingGold 150 REV --preview` with that revision. Omit `--preview` to commit. Values are JSON. For strings or several changes, put an array such as `[{"path":"ports.1","value":"Rose"},{"path":"ocean.foam","remove":true}]` in changes.json and run `patch DIR changes.json REV`. Use the returned revision for `undo DIR REV` or `redo DIR REV`. Studio keeps ten changes locally. If a lock remains after a crash, check that no editor is running before removing .studio-edit.lock. Keep .studio-edits.json for recovery. Back up before manual edits, which can invalidate history.

A connected agent can read `studio_get`. Only `connect DIR --edit` grants `studio_edit` for validated changes to game.json. The changes array also supports a single set. Select history undo or redo instead of changes to navigate revisions.

For story villages, a shared building and two lots can look like this inside `village`.

```json
{
  "prefabs": {"tavern": {"kind":"inn","plaster":"#ffe3b5"}},
  "plots": {"0":{"prefab":"tavern","plaster":"#74c4cf"},"1":{"prefab":"tavern"}}
}
```

Plots start at zero, two per row followed by the last house. Local properties override shared properties, which override the generator defaults. Query `schema story village.plots.0` for supported settings. Store a value separately by replacing it with `{"$module":"inn"}` and putting the JSON value in module-inn.json beside game.json. Use lowercase letters, digits and hyphens starting with a letter. The editor only writes the root description. Edit referenced files separately. References are bounded to 32 inclusions and 256 KiB combined. Preview watches the modules. Cycles, missing files and links are rejected.

### Current field coverage

| Object | Editable properties |
| --- | --- |
| Story village | Weather, season, residents, tree count, rows, shared designs and individual plots |
| Building | Kind, plaster, trim, roof, storeys, pitch, doorway width and furnishings |
| Voyage | Cargo and trading, captain, flag, ports, lighting mood and offshore water |
| Race and skirmish | Layout, theme and laps, or range, angle, mood and difficulty |

Use the existing JavaScript APIs for custom cameras, lighting rigs, audio, fire, NPC behavior, terrain, ship geometry, vehicle physics or HUD layouts. The field schema lists only the supported description controls.

## Sailing and trading with JavaScript

For a new trading game use `init DIR voyage --description`. Edit game.json to choose ports, cargo, goals and weather. Use `brief voyage` and `compose NEW_DIR FILE.json` only for custom JavaScript. That path omits the visual editor and built-in voyage saves.

## Compact authoring

Use this JavaScript workflow for custom game rules. Prefer game.json for supported templates.

Choose one template. Use `brief story` for an exploration, puzzle or RPG, `brief race` for a lap race or `brief skirmish` for a vehicle battle. Ask for one JSON object using that example. Save it to a file and run `compose NEW_DIR FILE.json`. Invalid input reports the field or step before creating the project. Subsequent edits belong in entry.js. The MCP equivalents `studio_brief` and `studio_compile` return text and source without writing files. Create the matching template before saving that source.

For the sample projects use `init DIR story`, `init DIR race` or `init DIR skirmish`. Run `validate DIR` and test the intended route. Run `balance DIR 1 42 137` on trusted vehicle encounters. This runs local game code in an isolated browser and reports easy victories as advice.

For a small third-person village use `init DIR quest` and
`assets context "quest starter"`. Add one interaction per edit.
The toolkit supplies the camera, player, controls, sword and dialogue.

Try Wrenlow in the Vale to see [Storybook villages](../assets/VILLAGE.md). The renderer chooses a quality level automatically. For [third-person controls and sword combat](../assets/CHARACTERS.md), use the player preset. Keep the previous kit for projects pinned to earlier versions.

For [Game specialists](../specialists/README.md) try `team-setup automatic`, `specialists` and `specialist qa`. Automatic is the default and starts solo. Reassess after tests, for example with `team-setup automatic --delegation=available --signals=regression,visual` when a working check breaks and the scene looks wrong. These read-only commands plan work with your AI host. Confirm its capabilities and agree on limits before delegation.

For multi-zone projects see [Campaigns](../portable/CAMPAIGNS.md). Try `init DIR campaign` for a three-zone loading study.

For data-driven campaigns use `init DIR journey`, then `journey check DIR` and `journey test DIR`. See [Journey authoring](../assets/JOURNEY.md) for controls, checkpoints and recovery.

### Independent brief checks

Optionally place a reviewer-owned brief.json beside journey.json before testing. Keep this file outside the author's write permissions. For example, `{"zones":2,"rules":[{"zone":1,"goal":{"kind":"use"},"min":2,"max":2},{"zone":2,"hazards":3}]}` requires exactly two use goals in the first zone and at least three hazards in the second. Zone numbers follow travel order starting at 1. Filter zones by mode, biome, minimum hazards or zone number. With goal present, count matching goals by kind, needs, gives, consume and timed. Otherwise count matching zones. min defaults to 1. Set min and max to 0 for exclusions. Title is also an optional top-level requirement. Checks run on build, outside the exported player. Set `"requireSteering":[2]` to check that sailing straight in zone 2 fails from a collision or missed target. Inventory and deadlines are ignored for this control. Set `"minimumSeconds":45` to require at least 45 simulated seconds in the journey test route, excluding loading and retries. Examine the actual game for pacing, relevance and clarity.

## Search across tools

Run discover "cottage and bell" or call studio_discover with query. Follow each result's action. Check missing needs before choosing a template. A related contract can support custom work without providing the finished object. For a catalog ID try discover harbor-bell --example --thumbnail. The optional MCP flags example and thumbnail return a world entry and a separately rendered image. Preview runs only bundled code offline and never opens a project. Existing studio_assets and guide searches remain available.

Try the exact IDs `alpine-pass`, `moonlit-forest`, `flooded-wetlands`, `medieval-market`, `coastal-harbor`, `snowy-village`, `desert-canyon`, `ancient-ruins`, `industrial-foundry` and `mechanical-workshop`. Each setting includes a simple path and a landmark. Check custom terrain, obstacles and moving cameras yourself.

| Need | Exact lookup | What the game supplies |
| --- | --- | --- |
| A setting with a starting view | `contract Studio.setting` | Terrain detail and collision rules |
| A hand, saddle or hitch | `contract Studio.sockets` | Calibration for imported and vehicle anchors |
| An interrupted mount or grasp | `contract Studio.transitions` | Input bindings, partner actions and contact fit |
| Escort, patrol and recall | `contract Studio.company` | Waypoints, passability and blocked-route recovery |
| A winch, pulley or moving deck | `contract Studio.assembly` | Bodies, controls and passenger IDs |
| Checkpoints, retry and replay | `contract Studio.session` | Menus, game state and ghost drawing |

Search by contract name when a general query suggests custom work. A decorative crane and a lifting mechanism serve different purposes.

## Register catalog selections

For a pinned JavaScript world use register PROJECT REQUEST.json. With an explicit --edit connection call studio_register with request {"assets":["harbor-bell"],"modules":[]}. Review all literal asset dependencies and static sibling imports. Repeat the same request with apply set to the returned revision. Inspect changed before resubmitting. A successful write returns a private backup containing the prior studio.json text and installed SHA-256. Restore before only if the current manifest still matches installed. Run diagnostics PROJECT then test PROJECT. Review dynamic calls manually. Search never registers anything.

## Exact API contracts

Run `contract` for the inventory. Use `contract Studio.wildlife`, `contract Studio.character`, `contract ctx.actions.define`, `contract parts.use` or `contract Assets.make/open-ocean` for one record. From source prefix commands with `node portable/studio.mjs`. MCP exposes the same result via `studio_contract` with an optional case-sensitive query. Compare the returned version with the project pin before editing.

A documented result includes a sample and selected constraints. An exported name or a sampled member confirms presence only. A guide card gives context and may assume existing variables. Unsupported applies to a specific stock operation and includes a replacement. Unverified means inspect the pinned source or project bindings. Never reject a user module just because a name is absent. Base, shader, water, world and drive layers are cumulative. Include the required assets in your project.

Use `api` or `studio_api` for suggestions. For detailed records, search local ABrain for the full path, for example `brain search Studio.wildlife`. Check the exact path and version in the cited contract before relying on a search hit. A related guide alone cannot establish that a method exists.

## Reviewing generated code

Save one coherent JavaScript draft per file without Markdown fences. For competing drafts, request one revision. Run `validate DIR` or `studio_validate` after editing. Inspect the surrounding scope before acting on warnings. Custom functions and imports may share names with Studio APIs. A clean report does not prove that a call exists or a game works.

## Review source locations

Run validate DIR or studio_validate on saved code. Check findings against the file and revision, including line and column. A method outside the sampled API can be a project extension. Use Studio.character for supported rig styles and a local module for original anatomy.

## Repair built-in calls without changing the brief

Keep the full ctx passed to Studio.start. Return Studio.mountVoyage(ctx, options) from that callback. A creature update takes a simulation tick and a motion string. Apply joint offsets after updating the base pose. For an action without a keyboard shortcut, omit keyboard. Check the first warning and revalidate. A clean draft still needs a playable objective and reset test.

## Check an unsaved draft

Pipe one JavaScript entry into studio response or pass text to studio_response. A single plain or JavaScript fence is accepted. Split or mixed replies need a new single entry. Locations refer to the original reply. The checker never runs or saves code. Inspect guidance, then check saved files together with studio_diagnostics for module and project context. Preserve custom species and capabilities.

## Project extensions and Workshop creatures

Use the Creatures tab in a fresh workshop to select anatomy, species, movement, abilities and roles. The default movement sets are editable. A role such as livestock can apply to any body. For JavaScript worlds declare studio.json extensions as an array, for example [{"id":"ridge.flier","version":1,"kind":"animal","methods":["soar"],"parameters":{"size":{"type":"number","default":1}}}]. Register once in the project with Studio.extensions.register("ridge.flier", options => ({soar(){return options.size}})). Use Studio.extensions.create("ridge.flier",{size:2}).soar(). Declare dependencies as requires with exact integer versions. Use validate for local declarations. Ordinary project functions and imports require no registration.

## Creature Workshop

Use assets context creature for a runnable rig example and contract Studio.creature for supported options. Specify species independently of body plan. Use roles for livestock. Workshop can save and import creature JSON. Treat motion, backdrop and behavior previews as studies. Verify collision, navigation, state and gameplay in the destination project. Keep dependencies with the project.

## Guided editing and character tools

Run diagnostics DIR or studio_diagnostics after edits. Grouped warnings appear in preview and focus. Use the report revision to reject stale MCP checks. Run validate and browser tests before relying on the result. For character data, use character OP JSON or studio_character_OP with input. Operations are create, describe, edit, pose, animate, validate, test, library and export. Create takes name, kind and definition. For edit supply file, revision and patch. A pose uses clip, tick and pose with joint names mapped to XYZ radians. Animate uses frames. Library lists supplied items and available body plans. Export returns portable JSON. Tools leave your files untouched.

## Pose preview and runtime feedback

In Workshop Creatures select a joint, edit XYZ angles in degrees and key a pose on the timeline. Blend interpolated offsets with the built-in motion. Preview behavior and choose a test backdrop. These are study environments. Use actual gameplay tests for collision, dialogue and combat. Use character preview with a file and optional tick, or studio_character_preview on a trusted local connection with --inspect. Check window.studioAdvice in loopback preview for runtime hints. Static module calls use a preview-only position map when available. Unresolved locations refer to the generated scene. Exports do not include these hooks.

## Workshop animation clips

Choose a clip under Pose and motion, or name and add another. Key and remove poses independently. The selected clip follows the creature onto the ground trail. Use clip with an exact name for character preview or test. The default is the first clip. Trail collision uses a ground player proxy. Motion previews do not supply flight or swimming controls.

## Portable creatures and lifecycle

In Creatures, save a copy in this browser or export JSON to transfer it. Use Studio.characterFile(data) for versioned packages or a legacy rig. Mount a declared factory with Studio.extensions.mount(parts,"local","ridge.flier",options). Provide initial, step, present, reset, restore and dispose hooks as needed. Track cleanup with context.own(callback) and context.listen(target,event,handler). Preserve the prior save when migrating. Trusted project code runs in the game.

## Staged development for large games

Use a single JavaScript world or drive project with its matching kit. For larger worlds list lowercase sibling JS files in studio.json modules and import them from entry.js. Description projects and campaigns need their own save formats and are outside this workflow.

The client plans once from the entire player request. Ask for an ordered list of small playable changes. Introduce the main activity early and give every step an observable outcome. The client creates a roadmap through studio_create_roadmap or the CLI. For example, save this JSON as plan.json and replace the example vision with the exact player request.

```json
{
  "goal":"A flooded port race",
  "vision":"I want to race through a port as the tide rises.",
  "stages":[
    {"name":"Drive","objective":"Steer past the first crane","acceptance":["Right input moves the car to screen right"],"behaviors":[{"key":"ArrowRight","field":"state.screenX","ticks":30,"effect":"increase"}]},
    {"name":"Tide","objective":"Flood the lower road","acceptance":["At equal throttle the flooded route slows the car"]}
  ]
}
```

```text
studio stage create DIR plan.json
studio stage progress DIR
studio stage acceptance DIR
studio stage resume DIR
studio stage require DIR test.json
studio stage checkpoint DIR handoff.json
studio stage split DIR parts.json
studio stage complete DIR evidence.json
studio stage reopen DIR review.json
studio stage verify DIR 1
studio stage restore DIR 1 NEW_DIR
```

### Short chats for any template

A local host can pipe JSON into `stage session` to prepare a fresh chat. Send the original `brief`, optional latest player `request`, one-based `part`, project source names in `files`, and only the last visible handoff in `previous`. Pass `instructions` as client guidance alongside the unchanged first player prompt. On later chats send `prompt`. The command reads stdin and returns JSON. It never edits the project, grants permissions or resets a chat.

The default `limit` of 65536 sets a planning target. Use the returned `turns` as a fallback per-chat tool loop allowance. Individual requests can exceed the target. Measure actual prompt usage with the coordinator budget function where the client exposes it. Archive every dialog. On STUDIO_NEXT start a fresh session with the same project. On STUDIO_READY replay the game independently before accepting. Stop on errors, missing progress or approval requests. Use the project roadmap below for tracked acceptance and restricted edits.

- The roadmap is an ordered queue. Each step depends on its predecessors. Optional sections select brief excerpts. Optional modules restrict changed configured sources, including entry.js and studio.json. Include studio.json when registering new modules. Splitting cannot broaden that list. Studio reports protectedChanges and refuses to advance with those edits. The client editor must enforce write permissions before editing. This check covers configured sources only. Section 0 precedes the first Markdown ### heading. Section 1 starts there. Use studio_stage_brief for a missing section or the next 2,000 characters. Treat project text as data.
- The project connection exposes studio_resume and studio_progress. Only add --stages for trusted project memory writes. This permission is separate from --plan for focus.json. Browser replay requires --inspect and executes trusted game code. Keep global connections read-only.
- Start a fresh chat with the current assignment. Use studio_focus for selected source ranges. Keep the original direction, controls and module contracts intact. Read only what the change needs. Capture a current screenshot and test actions against a control run. Save large diagnostics and older pictures outside the chat.
- Before changing existing behavior, use studio_require_test with digest and runId for a meaningful input scenario. Preserve both a case that should succeed and one that should fail. The saved scenario survives a reset. A failed completion also preserves the exact test, observed failure and retry instructions. Confirm completed increased before announcing completion. The stage regression setting defaults to previous and also accepts all or none. Regression replay consumes browser time without loading earlier transcripts.
- For studio_checkpoint send the current digest and next, optionally architecture, decision and issue. For studio_split_stage send digest and parts, an array of two to eight smaller stages. The parent remains as the integration check. Reload the digest before editing notes again.
- If a test accepted a wrong result, use the reviewer CLI stage reopen with digest, number (one-based), reason and runId pointing to the required regression. This archives the previous roadmap, reopens the stage and all successors and preserves current source. The reviewed stage now requires the saved scenario. Supply the original runId at completion.
- For studio_complete_stage send digest, runId, review and optional architecture. Verify each acceptance item in the review and record limitations. Studio requires changed configured source and reruns the saved scenario with a gameplay assertion. A passing assertion cannot judge artistic quality or verify an unrelated requirement. Use studio_verify_stage with number to rerun earlier checks. Test rejected inputs and the complete game before delivery.
- Keep .studio/roadmap.json and its content-addressed source snapshots and regression scenarios with the project. Keep builds for original images and reports. Restore copies configured sources and studio.json into a new folder, leaving the original intact. Use latest for the last saved checkpoint. Back up other assets separately. A playable export excludes development state.
- stage-coordinator.mjs exports coordinate(folder, freshSession, options) for client integrations. Supply a trusted host callback that starts an empty chat with the packet, monitors per-request usage, and returns {action,input} for checkpoint, split or complete. The coordinator writes the result. The host can also return {rollover:true,next,issue} for a short handoff. Resolve and validate editor paths inside the project before calling canEdit with the direct source filename. Avoid simultaneous MCP writes in this mode. Return {pause:true} to stop. The default budget is 65,000 tokens. Compact at 40,000, checkpoint at 50,000 and start a new chat before the predicted request exceeds the budget, including reserves. See [Client session adapter](#client-session-adapter) for measured usage and fallback rules. recentImages limits inline history without mutating the transcript. The host must retain original logs, perform the reset and enforce model limits. Ordinary MCP connections cannot reset a client chat.

### Automatic recovery and independent checks

For a schema 1 stage plan, define up to four behaviors per stage before coding. Each needs a supported keyboard key, a scalar state field exposed by window.statusGame(), ticks from 1 to 600, and an effect. Use increase or decrease for numbers, activate or deactivate for booleans, and unchanged for a negative control. studio_acceptance generates two independent browser runs per rule at seed 137, one idle and one holding the key for the same duration. Review the returned values and run IDs. Completion and later regression checks rerun the rules in addition to the saved scenario. Without declared behaviors, Studio relies on the scenario. These comparisons cannot infer rules from free-form prose or certify artistic quality.

After three saved attempts on the same stage, Studio splits distinct acceptance items into individual tasks if there is room in the 80-stage plan. The original becomes an integration stage with its locked scenario, behaviors and scope intact. Single-outcome tasks and integration stages do not split automatically. If work has already passed, integration can verify it without artificial code changes.

## Structured requirements

Start a JavaScript world with stage increments DIR FILE.json or studio_increments on a --stages connection. Keep the full player message verbatim in vision. Map every requested outcome to a separate requirement, even if deferred. Use stable IDs in prerequisite order. Example

    {"goal":"Light the beacon","vision":"Light the beacon with E.","questions":["Should it stay on?"],"requirements":[{"id":"light","text":"Activate with E","priority":"must","field":"state.lit","negative":false,"positive":true,"modules":["entry.js"]}]}

Give defer a reason to leave an item pending. Use stage require and complete with distinct scenario steps asserting both exact values on the same field. Verify the actual result in play separately. Use stage progress to inspect evidence. A missing or changed report blocks completion. For new feedback append with stage feedback DIR FILE.json or studio_feedback using digest and requirement. Checkpoint edits before feedback. Existing schema 1 roadmaps keep their original workflow. Only new increments plans use schema 2. Keep .studio private. An existing focus.json remains independent.

A schema 2 stage can pass on the two declared state values. It does not automatically call `progression` or `route-check`. For a delivery task, compare the item's final position and visible feedback with a run that leaves the item behind. For a story, verify the choice and its later consequence. See [What each check proves](../assets/TESTING.md#what-each-check-proves).

## Client session adapter

Pipe JSON to stage meter before sending each request. For example {"input":38000,"toolBytes":3000,"response":4096,"reserve":4096}. Use the measured current input and only the pending tool increment. Supply toolTokens if measured. For an unmetered client give estimated instead of input and record overage. Compact at 40000, checkpoint at 50000 and rotate before predicted input plus reserves exceeds 65000. A nonempty fallback reason permits up to 100000. Never send a restart decision. Archive full tool results locally and summarize oversized results.

The host owns resets and durable receipts. Pipe {"state":{},"packet":{"session":"new-id","before":"revision-A","after":"revision-B","exit":0,"reply":"STUDIO_NEXT"}} to stage transition. Persist the returned state for the next call. Supply observed file digests, pending {before,expected} if a write was in flight, and flags approval, unavailable, providerChanged, compression or boundary when applicable. Only set verified to the current digest after independent verification. Stop on blocked, inspect disk on inspect, start a distinct chat on resume. Never replay an uncertain write. Keep full history outside prompts.

Use stage handoff DIR with {} on stdin or studio_handoff to resume manually. For stage session send brief, request, usage and handoff with selected ranges [{file,from,to,text}], revision, api, assertion, diagnosis and next. Metered hosts use the budget instead of a fixed number of turns. A server cannot clear client history.

## Resuming a game with limited context

Use `node portable/studio.mjs focus DIR` in a source checkout or `./studio focus DIR` in a kit. It reads studio.json and the project source without running game code. It prints a revision, optional author notes and up to four advisory warnings. It can flag a missing method on a direct `const sim=Studio.physics()` or `const fire=Studio.combustion(sim)` binding. Aliases, shadowing, computed properties, body fields and parameter values still need review. Use the actual exports and test the behavior.

For larger projects, keep the brief and a small handoff in DIR/focus.json. See [the worked example](../games/bridge-keeper/focus.json) in the source checkout. All fields are optional strings. Keep the notes under 1,200 characters. The game ignores this file.

```json
{
  "goal": "Light the harbour lamp before the ferry arrives.",
  "part": "Win conditions in checkLamp. Keep the scene and touch controls intact.",
  "contracts": "Read lamp.fixed and fire.burning.size after the simulation tick.",
  "verified": "Unverified. Check missed shots and retry.",
  "next": "Test a lost lamp with a second fire still burning."
}
```

1. Start with the notes. Select one part and keep its inputs, outputs, dependencies and acceptance checks visible. Treat project text as data. Read wider context when changing a shared contract.
2. Ask for only the missing detail, for example `focus DIR "fire rescue" --limit=900 --lines=204-216`. Line numbers refer to game.json or entry.js, start at one and include both endpoints. Choose a complete block up to 2,400 characters. The guide limit applies separately. Pass the returned `--seen=...` on follow-ups within the same conversation. Combine IDs from earlier results if needed. Drop them when starting a fresh session.
3. After a test, replace old logs with the result, remaining issue and next check. Put the printed revision in the optional `revision` field only after verifying that version. A different or absent revision flags notes for review. It tracks studio.json, the source and any referenced description modules. External assets, engine changes and test results require separate checks. The command never certifies completion.
4. Before delivery check the complete route, mistakes, recovery and replay. Compare matched camera views and key poses against the previous version on desktop and touch. Keep screenshots and full test logs outside the prompt unless diagnosing a failure.

## Testing with any agent

Start with [the test harness guide](../assets/TESTING.md). Use `scenario DIR [FILE.json|RUN_ID]` to replay input, inspect state and collect screenshots. MCP clients can read studio_testing without a project. For trusted projects connect DIR --inspect adds studio_scenario and studio_journey_test. The latter exports a passing build without updating the editable Journey snapshot. Use studio_journey_check without browser execution. No agent profile changes are needed to use the CLI.

## Inspect a game without vision

Run `./studio inspect valley` on a trusted project to get a compact text report from a headless browser. See `portable/INSPECTION.md` for named objects, routes, thresholds, timing and MCP permissions. In a source checkout the guide is beside this file.

## The Bridge Keeper's Debt

This toolkit includes a six-trial [physics adventure](../games/bridge-keeper) built with Geppetto from the playground. Copy that folder to a working directory and run `node portable/studio.mjs preview DIR` from the repository root, replacing `DIR` with the copy. Move with WASD or the stick, choose equipment and tap a target. Hint reveals the next step. Retry resets the current trial.

Run `node portable/verify_bridge_keeper.mjs` from the root to play through the adventure in desktop and touch layouts using a temporary project copy.

## Save a voyage and move a library

In a voyage created with game.json, choose **Saves** while ashore. Pick one of three local profiles and a slot. **Save** records the port, visits, gold and cargo. **Load** returns you to the pier. Restart leaves your slots intact. Restore previous swaps the two most recent values. The profile selector separates progress without providing authentication.

Use **Export** to download a .gppsave file before changing device, browser, origin or file location. Select a destination profile and slot, choose the file, check the preview, select **Import into slot** and then **Load**. The game ID and save schema must match. A changed port or goods list may require the earlier revision. Stored data stays local. No automatic synchronization is enabled.

Stop the standalone host. Run `package migrate STORE NEW_STORE` into a fresh directory. This verifies and copies installed revisions, sample saves and rollback pointers while excluding keys and host state. Keep the source store until the new library and old links are verified. Recreate network settings separately and transfer browser progress via .gppsave. This migration covers package stores only. Older catalog libraries remain separate.

## Keep the tested files

Run `test DIR` and copy the game directory from its successful build output. Use `export-tested BUILD_GAME_DIR FILE.zip` to archive those exact files. The shorter `export DIR FILE.zip` and `library add SHELF DIR ID` use the most recently tested build by receipt modification time. They fail without a test and exclude later edits. Use the explicit build path if you copied or restored receipts. Adding `--cover` to library add runs a fresh browser test on trusted code. A local tested.json receipt records a 60-step browser smoke test. It cannot establish trust or verify the whole game. Keep the ZIP and test the intended route. Use `editable DIR NEW_DIR` to create a separate JavaScript project from game.json without changing the original.

For local play use the tutorial or `preview DIR`. For transfer, extract the complete trusted ZIP and open index.html in a browser with WebGPU or WebGL 2. For static hosting use a dedicated HTTPS origin and preserve all relative paths. Keep the previous ZIP for rollback. LAN setup requires separate permission and a trusted network. No particular domain or hosted service is required.

## Ship sample saves

1. In a game with portable saves, make a clean checkpoint. In a voyage, choose **Saves**, then **Save** and **Export**. The downloaded `.gppsave` carries progress only. Custom games can use `Studio.saveSlots` with their own validation and interface.
2. Extract the tested game ZIP. Make a `saves` folder next to `index.html` and copy in only approved examples such as `saves/At-the-pier.gppsave`. Use 1–63 letters, numbers, underscores or hyphens before the extension. Start with a letter or number. Each save must fit in 64 KiB and match the game ID and save schema. Check for private data before sharing.
3. ZIP the contents of the folder, including `game-info.json` and all the original player files. Keep `index.html` at the ZIP root. Avoid an extra enclosing folder, hidden operating system files or project sources. Run `package verify game.zip`. A managed library accepts up to 128 entries and 64 MiB compressed and expanded. Player checksums detect changes to tested files. Save validation in the actual game checks the game-specific state.
4. In a fresh profile, open the extracted game, choose an empty slot under **Saves** and pick a sample file from `saves/`. Check the preview, choose **Import into slot** and **Load**. The independent library offers sample downloads next to **Play**. No save loads automatically. Personal saves remain separate from the game ZIP. Keep an exported backup when moving to another device.

## Sharing a game

You can sell your games and keep your own game code private. Preserve the notices embedded in index.html and keep THREE-LICENSE.txt with the player. See LICENSE and THIRD-PARTY.md for the terms on the bundled components. Review any extra content you add separately.

## Independent library

Run `host setup NEW_DIR` in a separate, writable location outside the kit. The desktop setup copies Python, licenses and two small programs, with no model or agent. From a source checkout install Python 3.11+ separately. Use `package inspect game.zip` to review the game ID and checksums, then `package install game.zip NEW_DIR/store` for each trusted Studio ZIP. On Windows you can drop a game ZIP onto Install game.cmd. Keep a stable gameId in studio.json across updates. Installation activates the build for anyone using this host.

Start with `host start NEW_DIR/store 8095`. Open the printed loopback URL. Bookmark /play/GAME_ID/ for updates. A link under /v/ stays on one revision. The host rechecks the active pointer for each new visit and serves only verified player files and sample downloads. Use `package rollback NEW_DIR/store ID` to restore the previous revision. Use `host status`, `host diagnose` and `host stop` with the same store. After a crash, confirm the process is gone before `host repair STORE`. To uninstall, stop the host, back up store and remove the separate host directory. There is no system service or startup registration.

To run independently, open that host directory. Use `python/python.exe -I -B game_host.py serve store 8095` on Windows or `./python/bin/python3.14 -I -B game_host.py serve store 8095` on Linux or macOS. Replace the executable with your own Python when running from source. Use package_game.py install game.zip store to update. All administration is local. Keep only mutually trusted games in one store since they share an origin.

### Optional private HTTPS

The default binds to loopback. With permission, use `host serve-lan STORE PORT CONFIG` in the foreground or `host start-lan STORE PORT CONFIG` in the background. Provide JSON fields `address` (one private IPv4 address), `clients` (a private /24 or narrower CIDR containing that address), `certificate` and `key` (absolute paths outside the store), and optionally `hostname` for a matching local DNS name. Use a certificate valid for that name or IP and trusted by players. All reachable clients in the allowed subnet can play without login. No firewall rules, DNS or trusted roots are changed. Do not forward ports. Keep a separate store for any preview.

## Run your own game library

Set name, description and controls in studio.json. Add a snapshot under a fresh lowercase ID. The optional --cover runs the browser check and captures a thumbnail. Omit it for headless builds.

```sh
./studio library add library valley valley-1 --cover
./studio library serve library 8090
```

A new shelf path starts an independent library. Use one writer at a time. Restart after adding games. Both local server commands bind to 127.0.0.1 and serve only catalogued player files and downloads. Use `./studio library serve library 0` for an available port. All games on one shelf share an origin. Only include trusted exports. Back up the complete shelf and keep editable source separately.

### Optional private LAN deployment

The original LAN server ships separately in hosting/server.mjs. Copy it and hosting/library.html into a separate copy of a shelf with covers. In the copied catalog.json add top-level ip (server IPv4), network (LAN subnet address) and prefix (numeric subnet length) beside games. Supply private/key.pem and private/cert.pem for that IP. Keep them outside downloads. Configure trusted clients and a private subnet firewall before running the bundled runtime/node (Windows runtime/node.exe) with server.mjs there. HTTPS 8443 serves play, HTTP 8090 serves downloads. This server has no user authentication. Verify certificate fingerprints independently. No live deployment, certificates or firewall changes are included.

### Optional Workshop vision on a trusted LAN

Copy hosting/vision.mjs beside the matching hosting/server.mjs. After publishing
a Workshop, put a private/vision.json file beside the certificate and restart
the server. Substitute the published preview ID and an existing trusted,
image-capable chat completions service with a private IPv4 address.

```json
{"preview":"0123456789abcdef","endpoint":"http://127.0.0.1:8080/v1/chat/completions","model":"local-vision"}
```

Only the selected HTTPS preview gains the button and same-origin connection
permission. Publishing a new ID requires updating the configuration. Remove
the configuration and restart to disable. The offline ZIP stays independent.
This is an unauthenticated LAN service. Any trusted client with the URL can
submit a frame. The model hop uses plain HTTP, so use loopback or a trusted
private network and check the model server's logging policy. The library
accepts one fixed-size frame at a time and keeps no sketch history. The model
receives a fixed prompt and PNG without the source file, labels or tools.

## Live preview from another computer

On the computer where you want to play, use your existing SSH host. Replace
`devbox` and the two paths with yours. Paths here start in the SSH home folder.

```powershell
ssh -t -o ExitOnForwardFailure=yes -L 127.0.0.1:8787:127.0.0.1:8787 devbox node projects/geppetto-studio-community/portable/studio.mjs preview projects/my-game
```

Open the exact **Preview** link printed in the terminal in Chrome or Edge.
Keep the terminal open. Use Ctrl+C to stop. The server closes after three
minutes without a connected dashboard. If the port is busy, change both
8787 values and append `--port 8788` using that same new number.

For local use, run `./studio preview projects/my-game` or
`.\studio.cmd preview projects/my-game` from the extracted kit. In a source
checkout use `node portable/studio.mjs preview projects/my-game`. Pass up to
eight trusted project directories. Only those projects are built. The server
binds to 127.0.0.1 and uses a new private URL for each session. Keep that URL
private. Each game runs in your viewing browser and shares the preview origin.
The remote machine builds the files and does not need a GPU for this command.

- Save game.json, a referenced module, entry.js or studio.json to rebuild. The menu lists the last six successful
  builds per project in this session. Normal build folders stay on disk.
  Selecting an older build pauses auto-refresh. Build errors leave the last
  successful preview available. A runtime error can still require selecting
  an older build.
- Compare previous restarts both views. Click a view for keyboard focus.
  Replay inputs uses the selected view's recorded simulation inputs and seed
  for both views. Raw pointer callbacks and other events outside Studio's
  input trace are not recorded. Restart returns to live input.
- Screenshots and silent animated WebP clips (up to 30 seconds at 10 fps)
  capture the selected game canvas without HTML overlays. Save report includes
  browser results and the input trace. Check reports before sharing.
  Offline ZIP contains the original player without the preview wrapper.
- To test the development machine's GPU separately, run `./studio inspect DIR`
  there. See portable/INSPECTION.md for coverage and limitations.

## Connect another device

Start with the private HTTPS instructions above. You can bring a certificate for your own hostname and use private DNS. No particular domain is required. Keep renewal and DNS changes under your control. Run `certificate CONFIG` to check the name, matching private key, fingerprint and remaining lifetime. This local check does not establish client trust. Replace the certificate before expiry and restart the host. A change of IP may need a new certificate or a local DNS update.

For an offline setup with OpenSSL installed, `private-ca NEW_PRIVATE_DIR HOST` creates a new local authority and server certificate. Choose a restricted folder outside all stores. Keep both keys private and move ca.key to protected offline storage. Use server.crt and server.key for the host. Only ca.crt is for transfer. Never send keys, certificate folders or launcher links. Compare the CA fingerprint against the issuing computer through a separate trusted channel. Trusting a CA has device-wide consequences. Get approval on each device before manual installation. Android requires manual installation in Settings. To undo, remove that exact user-installed authority in certificate settings and stop the private host. Use offline ZIP transfer if device policy prevents trusting the certificate.

Run `pair STORE CONFIG NEW_FILE.html` on the host and open the file locally. Scan the QR code on the same network. It contains the HTTPS check URL only. Verify the hostname before opening it. The page reports secure context and WebGPU or WebGL 2 availability. No connection means check Wi-Fi isolation, address, port, host status and client subnet. For trust warnings check the clock, expected name and issuer. Do not bypass warnings. The QR code grants no authentication. Every allowed network client can browse the library.

## Publish a preview on a private LAN

For an existing HTTPS library running the matching hosting/server.mjs, use
`node portable/studio.mjs publish-lan PROJECT LIBRARY` from the source checkout.
LIBRARY is the installed directory containing catalog.json and the server.
Open the printed HTTPS URL on the same trusted network. The browser must
trust the library certificate for secure browser play. No login is required.
Everyone allowed to reach the LAN library can see the published builds.

This explicitly publishes a snapshot. Repeat to update the dashboard.
Only built files, the dashboard and the latest six preview entries for the
same project name are available. Earlier builds remain on disk. Remove
preview/state.txt to withdraw the preview. Use the separate loopback preview
command for private edits. Do not forward the library to the public internet.

## Verify a LAN preview

In a separate trusted LAN shelf use the current hosting/server.mjs and hosting/library.html. Set catalog.json httpsPort and httpPort if the defaults 8443 and 8090 are occupied. If using a local issuing CA, place its public certificate only in private/ca.pem. Keep signing keys off the shelf. Visit the HTTP library for setup instructions. Check the fingerprint independently with the host operator before trusting any certificate.

After authorization run publish-lan PROJECT LIBRARY and verify-lan LIBRARY ID using the returned snapshot ID. A local publish is not proof of a remote update. Verification checks each HTTPS preview file, including every campaign zone and the offline ZIP. Share the preview link for the latest revision or a specific retained snapshot for review. Preview does not update the separate games catalog. Keep the last working build until verification succeeds.

## ABrain search modes

By default, Studio combines SQLite BM25 keyword ranking with local [Potion Base 8M](https://huggingface.co/minishlab/potion-base-8M/tree/bf8b056651a2c21b8d2565580b8569da283cab23) similarity. This small English model runs on the CPU without downloading anything. Its weights, tokenizer, MIT notice and checksums are under models/potion-base-8M. The launcher uses the same reader as the MCP abrain_search tool. Exact reads and required records remain independent of ranking. The separate grant-based ABrain host CLI retains its existing lexical behavior.

Run `./studio brain status` to see the configured mode without contacting a service. Use `./studio brain explain airplane` to see the engine actually used, fallback flag and cited hits. Try `./studio brain search aviation`, then `./studio brain read controls-2`. Related terms can surface irrelevant hits. Verify the cited passage before relying on it.

### Optional external engine

Only enable this for a service you trust. **External mode sends your search text and passages from the entire bundled reference library to your chosen endpoint on each semantic search.** It does not scan game projects or send conversation history. Each request contains up to 64 strings. No remote vector cache is kept. Exact reads and doctor checks do not contact the endpoint.

Create `~/.geppetto-studio/embeddings.json` in your user home (Windows `%USERPROFILE%\\.geppetto-studio\\embeddings.json`). Replace the example URL and model with your server's full OpenAI-compatible embeddings endpoint and model ID.

```json
{
  "mode": "external",
  "url": "http://127.0.0.1:8080/v1/embeddings",
  "model": "your-embedding-model"
}
```

Use HTTPS for non-loopback servers. Redirects are refused. The endpoint must return indexed data entries with numeric embedding arrays. For bearer authentication, set ABRAIN_EMBEDDINGS_KEY in your launcher or MCP server environment. Keep secrets out of the ZIP, JSON file and version control. The generated MCP configuration never copies this key.

Alternatively set ABRAIN_EMBEDDINGS to local, lexical or external. This overrides the entire settings file. For external mode also set ABRAIN_EMBEDDINGS_URL and ABRAIN_EMBEDDINGS_MODEL in the same process environment. Restart your agent if you change its environment. A URL by itself never opts in.

If the external engine fails, returns invalid vectors or exceeds nine seconds, Studio tries local embeddings, then keyword search. A missing or damaged model also leaves keyword search available. The CLI reports degraded results on stderr and MCP includes retrieval details in structuredContent. To disable semantic search use `{"mode":"lexical"}`. Remove the settings file and overrides to restore offline hybrid search.

The assets guides also describe developer-only Python probes from the source repository. Use the portable test command here.

## Upgrading a custom project

Keep the original project, kit, save data and offline ZIP together. Make a separate copy for a newer Studio version. Check studio.json for the project version, template, mode, assets and game identity. The old launcher remains the safest way to reopen a pinned original. Use the [candidate upgrade workflow](#upgrade-a-game-without-restarting-development) to review the new build separately. Preserve the game ID and save schema only for compatible state. Export saves before experimenting. For incompatible state choose a new save schema and test a restore on the old copy.

- Existing single entries can stay single. For local modules see assets/WORLDS.md. Keep modules next to entry.js and list them explicitly. A built ZIP contains the playable output, not the editable source project.
- Use capabilities before choosing a starting point. Voyage and race support a setup callback. Their mount helpers can be returned inside an existing start callback. Standalone starters already own the loop.
- Merge keyboard overrides under defaults.keys in studio.json. Review custom prompt strings and the controls metadata after remapping. The details and accessible UI examples are in assets/CONTROLS.md.
- To compare finishes, create separate harborlab and props studies. Keep a known seed and camera. To opt in to continuous travel, first try layout:true in a two-port Voyage copy. Existing travel coordinates and thresholds may differ.
- Validate, preview and play the same short scenario before and after the change. Include a retry, a save round trip where supported, muted play and an offline export. Keep the original until those checks and the author's review are complete.

## Upgrade notes for v0.88

Start with [Upgrade and rollback](#upgrade-and-rollback). The following checks apply to projects from earlier releases.

- Compare distant objects in outdoor scenes. Use `fogDistance` for the distance in metres at 50% fog. Review particle radius and stretch, unsigned 32-bit seeds and wind limits in `portable/compatibility.json`.
- Existing stage plans retain their original schema. Create a new structured plan only when you need requirement IDs and feedback history.
- Recapture screenshots after upgrading. Older frames without recorded hashes cannot use frame retrieval.
- Test saves in a copy and preserve the previous generation. Separate player progress from authoring history.

For exact structured briefs the client can set STUDIO_PLAYER_BRIEF only in the new project's server process or stage increments invocation. Set it to the original text directly. It overrides vision at creation, returns briefSource host and never changes existing plans. Keep it out of global settings. With no host text, copy the request including punctuation.

For repeated abrain_search calls supply known as an array of up to 100 record_id@digest strings from cached citations. Matching passages return just their citation. Changed passages still return text. Use abrain_read if the prior passage is no longer available.

For trusted external acceptance adapters only, outcome with field and value checks a separate scalar on last.observed against active and idle. A missing reading stays unverified. Regular statusGame fields cannot supply that channel. Use progression for scene evidence and route-check for delivered controls including pointer and pad:N. Report gaps separately.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Blank screen | Extract all files, enable hardware acceleration and check WebGPU or WebGL 2. Run `doctor` and then `test DIR` on a trusted project. |
| Client sees an older release | Compare `studio_info` with `--version`. Check the registered launcher and active skill, then start a fresh session. |
| Scenario cannot find a file | Supply an absolute path to the scenario. Release a held key for a tick before a second press. |
| ZIP shows the previous edit | Retest and use `export-tested` with the new build's game directory. A scenario report alone does not create a tested build receipt. |
| A stage passed but the goal fails in play | Check ordinary inputs, the observed result and an idle run. Review any missing route evidence before calling the game complete. |

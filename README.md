# Geppetto Studio

![A sailing ship approaches a hilltop harbor at sunset](gallery/sailing.jpg)

Build 3D browser games with a coding agent or start by exploring a village on your own. Export a ZIP that players can open offline.

[Download Studio](https://github.com/averyfam-prog/geppetto-studio-community/releases/latest) · [Play six demos](https://geppettostudio.online/gallery/) · [Tutorials](https://geppettostudio.online/tutorials/) · [Desktop manual](portable/README.md)

**You need Geppetto Studio to make and export games. You don’t need it to play them.** Every game ZIP is self-contained. Extract the entire ZIP into a folder and open `index.html` in a compatible browser. Keep all files together. You can play offline without Studio, an AI model or a server.

**Remote play on a private LAN requires HTTPS.** The host needs a certificate matching the name or IP in the play link. Each player’s device must trust the issuer. Keep keys private and never bypass certificate warnings. Local offline play needs no certificate setup. [Connect another device](portable/README.md#connect-another-device).

[Release notes and system requirements](RELEASE-NOTES.md) · [Upgrade an existing game](portable/README.md#upgrade-a-game-without-restarting-development)

## Make your first game

1. Choose the desktop ZIP for your operating system and processor. Select x64 for Intel or AMD, arm64 for Apple silicon and other ARM64 systems. Linux needs glibc. GitHub's source archives omit the runtimes.
2. Compare the archive's SHA-256 with `SHA256SUMS.txt`. Extract the entire kit into a new writable folder. Keep previous kits for older projects.
3. Open **studio.cmd** on Windows or run **./studio** on macOS or Linux. Leave the terminal open. Use Chrome or Edge with WebGPU or WebGL 2.
4. Choose **Start tutorial**, name your copy of Wrenlow, select Autumn and enter seed 126. Choose **Build & play**. Click the game, walk with W/S, turn with A/D and check your journal with J.
5. Choose **Add to library**, then **Download ZIP**. Extract the game and open `index.html` offline. Keep the editable folder in `projects/` for future changes.

See [Start here](START-HERE.md) for troubleshooting and [upgrade and rollback](portable/README.md#upgrade-and-rollback) before moving an existing project.

## Work with a coding agent

Use the same prompt to install or upgrade. You supply the agent and model. A cloud model may need network access. Studio includes a local guide search, game builder and player.

**Install with your coding agent**

```text
Install or upgrade Geppetto Studio from https://github.com/averyfam-prog/geppetto-studio-community/releases/latest. Check this client's geppetto MCP entry and installed kit first. Reuse a healthy matching kit. Otherwise verify the desktop ZIP against SHA256SUMS.txt, extract separately, read skills/geppetto-studio/SKILL.md and run doctor and install-agent (with --from OLD_KIT for upgrades). Stop on ambiguity, downgrade or failed checks. After my approval, back up and register only the verified read-only geppetto connection. Preserve custom entries, other settings, existing kits and games. Keep sharing off.

Also set up future chats. Use freshSession in the install-agent result to preview session-guide for this client and the actual game workspace. Show me the proposed paths and changes. Ask before applying changes to my agent profile. Keep unrelated text intact. Show me any conflicting legacy instructions and offer to retire only those with separate approval. Never change other profiles or project rules. If unsupported, give me the equivalent manual instructions.

After reload check studio_info, abrain_search and studio_start with studio_vision_check. Restore the backed-up connection and undo this guide change if verification fails, preserving any intervening edits. Report missing image support and pending reloads. Follow the welcome instructions. Give me the fresh-chat player prompt and keep fresh-session acceptance pending until a new conversation actually discovers the tools, uses the library, builds and playtests.
```

## Choose a starting point

| What you want | Where to start |
| --- | --- |
| Trading, a story, a race or a skirmish with editable settings | [Description projects](portable/README.md#start-with-a-description) and the [visual editor](portable/README.md#visual-editor) |
| Custom terrain, machines or companions | [JavaScript worlds](assets/WORLDS.md), [environment](assets/ENVIRONMENT.md) and [character tools](assets/CHARACTERS.md) |
| A village you can walk around | [Quest and Wrenlow](assets/VILLAGE.md) |
| Linked areas, puzzles and checkpoints | [Journey](assets/JOURNEY.md) for data or [campaigns](portable/CAMPAIGNS.md) for JavaScript |
| A longer build with feedback | [Structured requirements](portable/README.md#structured-requirements) and [session handoffs](portable/README.md#client-session-adapter) |

Use a new project folder. Commands below follow the launcher, `.\studio.cmd` in PowerShell or `./studio` on macOS and Linux. From a source checkout follow [Build from source](portable/BUILD.md).

## Explore the toolkit

- Run `discover alpine-pass --example --thumbnail` to preview one of ten settings. Search by exact ID when a general search misses a helper.
- Try `contract Studio.assembly` to see how a winch handles load and slack. Look up `Studio.company` for follower commands and `Studio.session` for game state.
- Open the Character Workshop with `init cast workshop`, then `preview cast`. Preview a creature's movement before attaching equipment or introducing it to your game.
- Run `test DIR` on a trusted project to check startup. Exercise controls and a failure case with [the test harness](assets/TESTING.md). Review the captured result and [export the exact tested build](portable/README.md#keep-the-tested-files).

For [targeted edits](portable/README.md#edit-one-property), ask your agent to change one property, show the preview and preserve the rest of the project. Use undo to return to the previous revision.

Open [the visual editor](portable/README.md#visual-editor) with `editor DIR`. Search for a property, compare the saved and draft games, and save only the changes you want.

![Visual editor comparing foamy and calm water on the same sailing route](gallery/editor.png)

## Woodland trail

![Explorer on the forest trail with layered trees and afternoon shadows](gallery/woodland.png)

Try `init trail characters` and `preview trail`. Press V or tap View to switch perspectives. Drag to look around.

## Try a game idea

| Village hearth | Canyon race |
| --- | --- |
| ![Firelight on a timber ceiling and tavern table](gallery/hearth.jpg) | ![Two cars at the first gate of a canyon race](gallery/race.jpg) |
| A fire animates inside a village house. | Follow the gates and beat a rival. |
| ![A captain on the quay beside a moored ship](gallery/dock.jpg) | ![A ship approaching port with a touch stick and compass](gallery/touch.jpg) |
| Walk ashore and trade goods. | Sail with arrows or a touch stick. |

Copy one request into your coding agent.

```text
Build a sunset trading voyage called Copper Wind between Amber Bay, Cape Rose and Saffron Quay. Let me walk ashore, trade Spices and Tea and sail to the next harbor.
```

```text
Keep the route and seed. Make the waves smaller and show me both versions side by side.
```

```text
Create a two-lap canyon race with checkpoint gates, keyboard steering and touch controls.
```

```text
Make a village quest. Have Orla give me an ember, solve a three-lantern puzzle, beat a two-hit sentinel and find the bell.
```

[See how these screenshots were captured](gallery/README.md). For a small editable project use [game.json](portable/README.md#start-with-a-description). The toolkit fills in omitted settings.

## Transfer a game

Ask your agent to [export the tested ZIP](portable/README.md#keep-the-tested-files). Try it offline in a new folder. Keep your editable project and personal saves separate. To include optional starting points, see [sample saves](portable/README.md#ship-sample-saves).

For a library with stable links and rollback, [install the game ZIP](portable/README.md#independent-library). [Connecting another device](portable/README.md#connect-another-device) requires trusted HTTPS.

[Save at the harbor](portable/README.md#save-a-voyage-and-move-a-library) and carry your voyage to another browser with a .gppsave file. Keep your browser saves separate from the library backup.

## Where to play

```text
Idea -> project -> validate -> playtest -> test -> export-tested -> verify offline
```

Players need a browser with WebGPU or WebGL 2. Studio tries WebGPU first. If it is unavailable, the same offline game uses WebGL 2 with fewer screen effects. Older exports retain their bundled renderer. Studio runs on the authoring computer. No particular domain, account or online service is required.

| Destination | Setup and access | Update or roll back |
| --- | --- | --- |
| [Local preview](portable/README.md#start-with-a-description) | Studio on this computer, loopback only | Select another build or restore the previous description |
| [Offline transfer](portable/README.md#keep-the-tested-files) | Extract the entire trusted ZIP on the player's computer and open index.html | Keep separate folders for each version |
| [Private LAN](portable/README.md#publish-a-preview-on-a-private-lan) | Optional trusted HTTPS host, reachable devices on the network, no login | Verify the chosen snapshot, retain the previous link |
| [Static web](portable/README.md#keep-the-tested-files) | Upload the extracted files to an isolated HTTPS site. Access follows host policy | Publish a new folder and keep the prior URL |

Ask your agent for the destination you want.

- **Local** `Open my tested game locally and explain the controls.`
- **Offline** `Export the exact build I tested and verify the extracted ZIP offline.`
- **LAN** `Check my private hosting prerequisites. Show me the access scope before changing anything.`
- **Web** `Prepare the tested files for an HTTPS subfolder. Check relative paths and wait for my approval before upload.`

If the player stays blank, check the browser's WebGPU or WebGL 2 support, HTTPS trust and that every file was copied. Keep the launcher address private.

## Template compatibility

| Project source | Visual editor | Built-in voyage saves | Game export |
| --- | --- | --- | --- |
| Voyage with game.json | Yes | Yes, while ashore | ZIP |
| Story, race or skirmish with game.json | Yes, supported fields | No | ZIP |
| JavaScript, campaign and journey projects | No | No | ZIP |

Share the tested ZIP. Check the destination and get approval before uploading anything. Keep the original project for module relationships and undo history. Each save schema keeps its own slots. Returning to an older schema restores its last compatible progress.

## Sailing and trading

For a new trading game use `init DIR voyage --description`. Edit game.json to choose ports, cargo, goals and weather. Use `brief voyage` and `compose NEW_DIR FILE.json` only for custom JavaScript. That path omits the visual editor and built-in voyage saves.

## Compact authoring

Start a story, race or skirmish with `init DIR TEMPLATE --description`. Edit game.json and leave unchanged settings out. For custom JavaScript, see [compact authoring](portable/README.md#compact-authoring). Keep existing games pinned to their original toolkit.

## Quest starter

Run `init DIR quest` to start a [third-person village](assets/VILLAGE.md#small-village-projects) with one conversation. Add one character or objective per edit. Studio supplies the camera, sword animation, touch controls, collision and prompts.

## Visual styles

Choose a look in plain language. The toolkit handles the sky, light, surface shading and effects. Try cinematic sunlight on water, a moonlit dark fantasy village, an inked cel forest, a science fiction speedway or a retro arcade sunset. Existing scenes keep their original look. See [visual styles](assets/VILLAGE.md#visual-styles).

## Villages and third-person play

[Storybook villages](assets/VILLAGE.md) get textured stone and timber, animated fireplaces, layered trees and weather effects automatically. Try Wrenlow in the Vale from the library. Walk into a furnished building to see the firelight. Use `style:'classic'` for the earlier look.

[Third-person players](assets/CHARACTERS.md) can steer with a stick or arrow keys, guard, and swing a sword while moving. The Workshop previews the poses. Use `v.playerOptions()` for doorways and camera collision.


## Game specialists

[Game specialists](specialists/README.md) gives your AI nine role prompts and a read-only team planner. **Automatic is the default.** Start with one developer and ask for focused reviews when tests fail repeatedly, controls are confusing or visuals need attention. Your AI host handles delegation with your agreement. Solo, small and full teams are also available.

## Campaigns and testing

Build [multi-zone campaigns](portable/CAMPAIGNS.md) that load one area at a time, or use [Journey](assets/JOURNEY.md) to describe objectives, puzzles, travel and checkpoints in JSON. Give your AI a [browser test harness](assets/TESTING.md) to reproduce a defect, check scene measurements and compare screenshots after a repair. Run these checks locally without a vision model.

Read [START-HERE.md](START-HERE.md) or ask an MCP agent to call studio_start. Try the adventure or playground starters. Every desktop ZIP includes an offline ABrain vector index, tested [gameplay recipes](assets/recipes.json), [design guide](assets/DESIGN.md), and opt-in browser playtests. See [authoring commands](portable/README.md). Existing games keep their original toolkit version. Extract a new kit alongside earlier versions.

## Design goals

- **Make smaller models go further.** Reuse working systems and let ABrain find specific guide sections to keep prompts short.
- **Generate worlds from parameters.** The 3D library uses code to generate objects and scenery. Change the roof color of an inn, the spacing between houses or the terrain around a village.
- **Keep creative decisions in your hands.** Start with working controls, movement and camera presets. Change any of them and define your own game rules.
- **Repeat experiments.** A seed recreates a landscape. Project versions and separate builds make it easy to compare changes.
- **Play offline.** Extract a game ZIP and open index.html in a browser with WebGPU or WebGL 2. Players need no server, Studio installation or AI model.

## Inspect a scene without a vision model

Run `./studio inspect valley` on a trusted project to get a compact report about the current view, lighting, geometry and performance budgets. Define named solids, terrain and navigation checks in inspection.json. For MCP, use `./studio connect valley --inspect` to opt into browser execution for one project. See [Scene inspection](portable/INSPECTION.md) for the schema, coverage and limits.

## Guides

[Desktop guide](portable/README.md) · [Agent skill](skills/geppetto-studio/SKILL.md) · [Build from source](portable/BUILD.md) · [ABrain](abrain/README.md)

[Villages](assets/VILLAGE.md) · [Worlds](assets/WORLDS.md) · [Water](assets/WATER.md) · [Environment](assets/ENVIRONMENT.md) · [Controls](assets/CONTROLS.md) · [Vehicles](assets/DRIVE.md) · [Audio](assets/AUDIO.md)

## Licensing and contributions

Studio and ABrain use the [MIT license](LICENSE). You can sell your games and keep your original code private. Keep the notices included in each export. See [third-party terms](THIRD-PARTY.md), [security](SECURITY.md) and [contributing](CONTRIBUTING.md).

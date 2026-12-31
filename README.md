# Geppetto Studio

![A sailing ship approaches a hilltop harbor at sunset](gallery/sailing.jpg)

Make procedural browser games with a coding agent and play the exported games offline.

[Download the latest desktop kit](https://github.com/averyfam-prog/geppetto-studio-community/releases/latest) | [Manual install and tutorial](#play-your-first-game) | [Deployment](#where-to-play)

Use the same prompt for a new installation or an upgrade. [Upgrade and rollback guide](portable/README.md#upgrade-and-rollback)

**Install with your coding agent**

```text
Install or upgrade Geppetto Studio from https://github.com/averyfam-prog/geppetto-studio-community/releases/latest. Check this client's geppetto MCP entry and existing Studio folder first. Reuse a healthy current kit. Stop on ambiguity, failed checks or downgrade. Otherwise verify the matching desktop ZIP against SHA256SUMS.txt and extract into a separate versioned folder. Read skills/geppetto-studio/SKILL.md, confirm the release version, run doctor and verify local ABrain before switching. I authorize adding this client's read-only geppetto entry or updating only its verified old Studio paths after backup. Preserve custom entries, other settings, old kits, games and libraries. Keep sharing off. Confirm the live version and ABrain access after reload. Report pending approval or restart. Restore the prior entry on failed verification unless it changed meanwhile. Follow the first-run welcome instructions in this conversation.
```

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

Ask your agent to package the tested game as a playable .gppgame file. Choose editable to include a resolved description, or recipe for a smaller rebuildable project. [See the three modes and rollback commands](portable/README.md#portable-game-packages).

For a local shelf independent of your agent, [set up a separate library](portable/README.md#independent-library), install a trusted package and bookmark its stable play link. Private HTTPS is optional.

[Connect another device](portable/README.md#connect-another-device) using an optional HTTPS address and an offline QR code. Check browser support on the receiving device before sharing a game.

[Save at the harbor](portable/README.md#save-a-voyage-and-move-a-library) and carry your voyage to another browser with a .gppsave file. Keep your browser saves separate from the library backup.

## Where to play

```text
Idea -> game.json -> validate -> test -> export-tested -> verify -> play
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

| Project source | Visual editor | Built-in voyage saves | Packages |
| --- | --- | --- | --- |
| Voyage with game.json | Yes | Yes, while ashore | Playable, editable or recipe |
| Story, race or skirmish with game.json | Yes, supported fields | No | Playable, editable or recipe |
| JavaScript, campaign and journey projects | No | No | Playable |

Use the playable format for sharing. Editable and recipe packages contain flattened descriptions. Keep the original project for module relationships and undo history. Each save schema keeps its own slots. Returning to an older schema restores its last compatible progress.

## Sailing and trading

For a new trading game use `init DIR voyage --description`. Edit game.json to choose ports, cargo, goals and weather. Use `brief voyage` and `compose NEW_DIR FILE.json` only for custom JavaScript. That path omits the visual editor and built-in voyage saves.

## Compact authoring in local development

Start a story, race or skirmish with `init DIR TEMPLATE --description`. Edit game.json and leave unchanged settings out. For custom JavaScript, see [compact authoring](portable/README.md#compact-authoring). Keep existing games pinned to their original toolkit.

## Quest starter

Run `init DIR quest` to start a [third-person village](assets/VILLAGE.md#small-village-projects) with one conversation. Add one character or objective per edit. Studio supplies the camera, sword animation, touch controls, collision and prompts.

## Visual styles in v0.41.0

Choose a look in plain language. The toolkit handles the sky, light, surface shading and effects. Try cinematic sunlight on water, a moonlit dark fantasy village, an inked cel forest, a science fiction speedway or a retro arcade sunset. Existing scenes keep their original look. See [visual styles](assets/VILLAGE.md#visual-styles).

## New in v0.40.0

[Storybook villages](assets/VILLAGE.md) get textured stone and timber, animated fireplaces, layered trees and weather effects automatically. Try Wrenlow in the Vale from the library. Walk into a furnished building to see the firelight. Use `style:'classic'` for the earlier look.

[Third-person players](assets/CHARACTERS.md) can steer with a stick or arrow keys, guard, and swing a sword while moving. The Workshop previews the poses. Use `v.playerOptions()` for doorways and camera collision.

Extract the new kit into its own folder. Keep older projects with their pinned Studio version until you have tested a separate copy.

## Game specialists

[Game specialists](specialists/README.md) gives your AI nine role prompts and a read-only team planner. **Automatic is the default.** Start with one developer and ask for focused reviews when tests fail repeatedly, controls are confusing or visuals need attention. Your AI host handles delegation with your agreement. Solo, small and full teams are also available.

## Campaigns and testing

Build [multi-zone campaigns](portable/CAMPAIGNS.md) that load one area at a time, or use [Journey](assets/JOURNEY.md) to describe objectives, puzzles, travel and checkpoints in JSON. Give your AI a [browser test harness](assets/TESTING.md) to reproduce a defect, check scene measurements and compare screenshots after a repair. Run these checks locally without a vision model.

Read [START-HERE.md](START-HERE.md) or ask an MCP agent to call studio_start. Try the adventure or playground starters. Every desktop ZIP includes an offline ABrain vector index, tested [gameplay recipes](assets/recipes.json), [design guide](assets/DESIGN.md), and opt-in browser playtests. See [authoring commands](portable/README.md). Existing games keep their original toolkit version. Extract a new kit alongside earlier versions.

## Play your first game

1. [Download a desktop ZIP](https://github.com/averyfam-prog/geppetto-studio-community/releases/latest). Choose Windows, macOS or Linux and x64 for Intel or AMD, arm64 for Apple silicon or other ARM64 hardware. Linux needs glibc. GitHub's automatic source archives omit the runtimes.
2. Extract the entire ZIP into a writable folder. Double-click **studio.cmd** on Windows or run **./studio** from that folder on macOS or Linux. Keep the terminal open. Use Chrome or Edge with WebGPU or WebGL 2.
3. Choose **Start tutorial**. Set a season, soundtrack and seed for a copy of Wrenlow. Walk through the village, enter a house and save your game to the local library. No agent is required for this tutorial.
4. The install prompt sets up local MCP for your coding agent. Any client that launches local MCP servers over stdio can use Studio. For diagnostics or manual setup, open **MCP Connection**. Reopen the Studio folder in your agent if needed and ask it to call studio_info and search ABrain.

The desktop kit includes Node.js, Python, ABrain with local embeddings, a game builder and a local library server. You can build and play offline. An agent that uses a cloud model may need internet access.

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

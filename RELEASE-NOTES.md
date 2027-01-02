# Geppetto Studio v0.88.0

**You need Geppetto Studio to make and export games. You don’t need it to play them.** Every game ZIP is self-contained. Extract the entire ZIP into a folder and open `index.html` in a compatible browser. Keep all files together. You can play offline without Studio, an AI model or a server.

Build a game in smaller steps, give characters and machines more ways to interact, and check what happens when a player takes the controls. These are the changes since v0.70.0.

Use the launcher from the kit folder for commands below. Prefix each command with `.\studio.cmd` in Windows PowerShell or `./studio` on macOS and Linux. Replace uppercase placeholders with your own values.

## System requirements

- **To build games**, choose the 64-bit desktop kit for Windows, macOS or Linux (glibc). Use x64 for Intel or AMD and arm64 for Apple silicon or other ARM64 computers. Extract the whole kit into a writable folder. Node, Python, the game builder and offline guide search are included.
- **Disk space** varies by platform. The ZIPs are about 109–138 MB and the extracted kits about 239–325 MB. Allow extra space for projects, builds, screenshots and backups.
- **To play**, use a current hardware-accelerated browser such as Chrome or Edge with WebGPU or WebGL 2. WebGL 2 simplifies some effects. Custom WGSL-only effects need WebGPU.
- **For AI-assisted development**, bring a compatible coding agent and model. Model memory and network requirements depend on your provider. The built-in tutorial works without an agent.

## Remote play requires a trusted HTTPS certificate

Studio’s private LAN host requires a certificate that matches the hostname or IP address in the play link. Every player’s device must trust its issuer. Keep the host running on the same private network. A LAN link alone won’t work from outside that network.

1. With permission, use a separate game store. In the LAN configuration JSON set `address` to the host’s private IPv4 address and `clients` to an allowed private subnet (/24 or narrower) containing that address. Give `certificate` and `key` absolute paths outside the store. For local DNS, set `hostname` to the matching name. Check the name, key, fingerprint and expiry with `certificate CONFIG`. Keep private keys on the host or in protected storage.
2. If using a private certificate authority, verify its fingerprint with the host operator through a separate trusted channel before installing the public CA certificate on an approved device. Never bypass a browser warning.
3. Run `host serve-lan STORE PORT CONFIG` and open the HTTPS play link on the receiving device. The optional `pair STORE CONFIG NEW_FILE.html` QR code only shares a check URL. It cannot install trust or grant access. Keep the launcher link private and avoid port forwarding.

Local play on the same computer and extracted offline games need no certificate setup. For a player away from home, send the complete game ZIP or use a dedicated HTTPS site. See [Connect another device](https://github.com/averyfam-prog/geppetto-studio-community/blob/main/portable/README.md#connect-another-device).

## Worlds, characters and machines

- Start with one of ten settings, from an alpine pass and flooded wetlands to a coastal harbor and mechanical workshop. Choose a seed, weather, camera and performance tier.
- Edit creature anatomy in Character Workshop, preview poses and motion clips, and take a creature onto the trail. Attach equipment to named sockets. Animate reaching, carrying, mounting and dismounting.
- Give followers formations and group commands. Let guards investigate sounds, pursue a target and return to patrol.
- Build winches, pulley paths, moving platforms, pressure plates and doors. Inspect cable load, slack and breakage. Save a design and retry it.
- Connect objectives, inventory, conversations and checkpoints. Add pause, retry, key remapping, slow motion or bounded input recording. Your game supplies the interface and draws any ghost replay.

## Authoring and agent setup

- Search assets, settings, templates, recipes and API guides together. Preview a setting with `discover alpine-pass --example --thumbnail`. Preview asset registration before applying it.
- Check a draft before saving. Diagnostics point to source locations for supported mistakes and suggest repairs.
- Keep the original brief, track requirements, add feedback and resume from a short handoff. The host controls context limits and fresh chats.
- Check the installed launcher, local guide and available tools together. Verify image delivery separately and confirm agent access in a fresh chat.

## Gameplay and visual checks

- Record named routes, replay with the same seed and compare movement with an idle run. Inspect selected objects, attachment, containment and visible feedback.
- Review full-resolution screenshots for framing, occlusion, contrast and touch layout. Check route coverage on an exported build and flag possible developer shortcuts.
- A passing stage can still rely on game-reported state. Run the separate progression and route checks, then play the exported game. Check failure, recovery and alternate endings.

## Upgrade Studio

1. Match the desktop ZIP to your system and check its SHA-256 against `SHA256SUMS.txt`. Extract into a new writable folder. Keep your previous kit and back up projects, saves and agent settings.
2. Run `.\studio.cmd doctor` in Windows PowerShell or `./studio doctor` on macOS or Linux. For an agent, review `install-agent --from "OLD_KIT"` and confirm version and guide access after restarting the client.

## How to upgrade your game when Studio changes

Installing a new kit leaves existing projects pinned to their original version. A shared ZIP keeps its bundled player. **Start with the editable project** containing `studio.json`. If you only have a playable ZIP, ask the creator for the source or an updated export.

1. **Keep a fallback.** Back up the project, saves and last working ZIP. Keep the previous kit. Close editors and servers that have the project open.
2. **Try the new version on a copy.** From the new kit, outside a trusted standalone project, run `.\studio.cmd upgrade "..\my-game"` in Windows PowerShell or `./studio upgrade "../my-game"` on macOS or Linux. Substitute your project path. This runs game code and creates a candidate beside the original.
3. **Check the result.** Open `report.json` next to the candidate. Compare screenshots and play through movement, saves, failure and recovery. Fix only the candidate and repeat the same command to recheck it.
4. **Switch when ready.** Repeat the command with `--adopt` to put the checked copy at the original path. Reconnect project tools. If you need to undo the change, run the same command with `--rollback` instead of `--adopt` using the new kit. The newer copy stays in history.
5. **Update players.** Run `test PROJECT` with the new launcher. Use the returned game directory in `export-tested BUILD_GAME_DIR updated.zip`. Extract the ZIP into a fresh folder, play offline and share the whole ZIP. Keep the old download available until you’ve checked existing saves.

Outdoor fog starts farther away in some presets. Particle size and burst parameters have stricter limits. Check custom effects and distant landmarks against the old build.

## Known limits

Settings provide scenery and a simple walkable strip. Authors still design terrain, collision and game rules. Cable loads approximate spring forces. Imported attachments may need adjustment. For winches and pulleys, look up `Studio.assembly` directly if search suggests a custom mechanism.

Windows x64 received runtime checks with WebGPU and WebGL 2. Touch was emulated in a browser. Physical phones and the other desktop targets still need native testing. Agent results vary with the model and project.

## Export and play a game ZIP

1. Run `test PROJECT`. Check the actual controls and route. Use the returned game directory in `export-tested BUILD_GAME_DIR game.zip` to share the exact player files you tested.
2. Extract the entire ZIP into a fresh folder. Open `index.html` offline and play through a round. Keep `game-info.json`, the scripts, zones and licenses together. Keep the editable project separately for future updates.
3. For a managed library, run `package verify game.zip` and `package install game.zip STORE`. A new revision with the same game ID updates the library. Use `package rollback STORE ID` to restore the previous revision. Only run games from creators you trust.

## Portable saves and optional starting points

A game ZIP contains the game. A `.gppsave` file carries progress for a compatible game. In a description-based voyage, choose **Saves**, select a profile and slot, then choose **Save** and **Export**. Before updating your game or changing browsers, keep a backup of this file.

To share a starting point, extract the tested ZIP and put only the saves you intend to share in `saves/` beside `index.html`. For example, use `saves/Harbor.gppsave`. ZIP the contents so `index.html` stays at the root. Verify the new ZIP and test each save in a fresh profile. Everyone who gets that ZIP or uses its managed library can access the included saves.

Players choose a free slot, select a file under **Saves**, review its preview, choose **Import into slot** and then **Load**. Import is optional. The game never writes back into the ZIP. Game IDs and save schemas must match. Other games need their own save support, which authors can build with `Studio.saveSlots`.

[Install Studio](https://geppettostudio.online/download/) · [Tutorials](https://geppettostudio.online/tutorials/) · [Report an issue](https://github.com/averyfam-prog/geppetto-studio-community/issues)

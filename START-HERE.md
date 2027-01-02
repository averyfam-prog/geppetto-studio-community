# Start here

**You need Geppetto Studio to make and export games. You don’t need it to play them.** Every game ZIP is self-contained. Extract the entire ZIP into a folder and open `index.html` in a compatible browser. Keep all files together. You can play offline without Studio, an AI model or a server.

**Remote play on a private LAN requires HTTPS.** The host needs a certificate matching the name or IP in the play link. Each player’s device must trust the issuer. Keep keys private and never bypass certificate warnings. Local offline play needs no certificate setup. [Connect another device](portable/README.md#connect-another-device).

[Release notes, requirements and game upgrades](RELEASE-NOTES.md)

## Make your first game

Use a desktop kit extracted into its own writable folder. Launch **studio.cmd** on Windows or run `./studio` on macOS or Linux. Keep the terminal open and its local address private.

1. Choose **Start tutorial**. Give your copy of Wrenlow a library title. Choose Autumn, a soundtrack and seed 126.
2. Choose **Build & play**. Click inside the game. Walk with W/S, turn with A/D and drag to look around. Enter a house and press J to check your journal.
3. Select **Try another build** with the same seed and a different season. Each build creates a new project.
4. Select **Add to library** to save on this computer. **Download ZIP** gives you the player. Keep the editable folder shown under **Your editable project**.

If the browser stays blank, check hardware acceleration and WebGPU or WebGL 2 support. Run `.\studio.cmd doctor` in PowerShell or `./studio doctor` in the kit folder on macOS or Linux. Press Ctrl+C in the launcher window to stop Studio.

## Make a different game

Ask a coding agent to try this short brief.

> Give me a trading ship between Amber Bay and Cape Rose. Let me buy tea, steer to the other port, sell the cargo and see my gold change. Show me what happens if I arrive empty.

Open **MCP Connection** and run diagnostics. Follow the [agent setup guide](portable/README.md#persistent-game-instructions) for your client. Check `studio_info` and `abrain_search` in a new chat after setup. [Automatic](specialists/README.md) starts with one developer. Agree on cost and permissions before adding reviewers.

| Next task | Guide |
| --- | --- |
| Choose a template or edit a description | [Project formats](portable/README.md#template-compatibility) |
| Build a custom world or adventure | [Worlds](assets/WORLDS.md) · [Journey](assets/JOURNEY.md) · [Campaigns](portable/CAMPAIGNS.md) |
| Check player actions and screenshots | [Playtesting](assets/TESTING.md) · [Scene inspection](portable/INSPECTION.md) |
| Save a tested build or move an old game | [Export](portable/README.md#keep-the-tested-files) · [Upgrade and rollback](portable/README.md#upgrade-and-rollback) |

Only run code from projects you trust. Keep sharing off unless you intend to give other people access.

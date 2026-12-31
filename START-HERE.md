# Start here

Extract the full desktop ZIP into a writable folder. On Windows use .\studio.cmd in PowerShell. On macOS and Linux use ./studio. In a source checkout use node portable/studio.mjs after following portable/BUILD.md.

[Game specialists](specialists/README.md) defaults to Automatic. Start with one developer. After tests, pass current issues to team-setup or studio_team_setup. Check host capabilities and agree on costs and access before delegating. Without separate workers, label checks as self-review.

For updates, follow the upgrade and rollback guide in portable/README.md. Keep the original folder for existing games.

For manual installations, ask your coding agent to configure its local read-only Studio MCP connection using the first-run instructions in skills/geppetto-studio/SKILL.md. The README install prompt includes this step.

Give your agent this request.

> Read START-HERE.md and skills/geppetto-studio/SKILL.md or call studio_start. Help me shape a one-sentence game loop. Preserve my requirements, choose a starter and look up only the recipes and APIs you need. Build a small playable scene first. Test movement, mistakes, recovery, victory and replay on desktop and touch. Report what you actually verified.

To test an existing trusted game with your own AI, use the [test harness](assets/TESTING.md) or ask your agent to call studio_testing. Start with a short observation. Ask it to reproduce a mistake with recorded input, describe the expected and actual results, and replay those inputs after a fix. Browser execution through MCP requires connect DIR --inspect. CLI users can run scenario DIR FILE.json.

For longer games, try `init trip journey`, `journey check trip` and `journey test trip`. Edit [Journey](assets/JOURNEY.md) objectives in journey.json. For custom JavaScript in each zone, use `init trip campaign` instead and read [Campaigns](portable/CAMPAIGNS.md). Use one starter per new folder.

Run doctor. Try init island adventure, then test island or preview island. Try init lab playground to experiment with equipment and damage. Example games are on the local shelf. Use a new directory for each project. Never change an existing version pin just to open a game.

Use recipe, api, focus and brain explain for bounded lookups. Read assets/DESIGN.md for design principles. Use connect to configure an assistant. A project connection can read its project notes and source excerpts and build. Only connect trusted projects with --inspect for browser execution. Project plans stay local. External embedding services are opt-in and receive searches and library passages. Never put secrets in a project or query.

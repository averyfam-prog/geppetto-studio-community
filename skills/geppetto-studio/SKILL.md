---
name: geppetto-studio
description: Create, modify, test and export procedural WebGPU games with Geppetto Studio. Use for Studio projects, toolkit assets, ABrain guide lookups or the local game library.
---

Work from the extracted toolkit root. Use the included launcher (`.\studio.cmd` in Windows PowerShell or `./studio` on macOS/Linux) for the commands below. Run `doctor` first. Do not install dependencies in a desktop ZIP. In a developer checkout use `node portable/studio.mjs` instead. If only MCP is available, use studio_info for capabilities. A file editor is required for authoring.

- For third-person movement or animated bipeds and quadrupeds see assets/CHARACTERS.md and assets/examples/characters.js. Studio.player takes input axes and Studio.character takes local velocities.
- For a trusted project run `inspect DIR --seed 42 --ticks 60` to check a scene without image input. Read portable/INSPECTION.md. Check coverage before interpreting totals. Use inspection.json to declare named solids, framing targets, grounded objects, routes and budgets. Rerun with the same inputs after repairs. For MCP, studio_inspect requires a project connection explicitly started with --inspect. Ask before granting execution permission.
- Preserve existing projects. For a new game use `init DIR TEMPLATE` with world for terrain, drive for vehicles or village for buildings and residents. These are studies. Choose wrenlow for a playable exploration example. Keep game rules in DIR/entry.js and the version pin in DIR/studio.json.
- Use studio_context or `assets context "topic"` for focused help. Check asset names and parameters with studio_assets or `assets card ID`. Add extra asset IDs to studio.json under assets. Use local hybrid search by default. Leave external provider selection to the user. Check fallback with `brain explain TERMS`. For cited evidence use abrain_search then abrain_read with the record_id, or `brain search TERMS` and `brain read ID`.
- Reuse the starter's Studio.start callback and fixed step. Provide discoverable controls. Prefer arrows and WASD with smooth steering where appropriate. Keep player steering manual unless requested. Reserve route assistance for NPCs or an intro by default.
- Run `build DIR` or studio_build for the configured project. Review warnings. For trusted code run `test DIR`, inspect the resulting image and check requested interactions manually. Report any untested controls, sound or browser limitations. Export with `export DIR FILE.zip` to a fresh path. Preserve earlier playable outputs.
- For a requested local library use `library add SHELF DIR ID` then `library serve SHELF`. Keep private games local unless sharing is explicitly authorized.

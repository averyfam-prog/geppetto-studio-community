---
name: geppetto-studio
description: Create, modify, test and export procedural WebGPU games with Geppetto Studio. Use for Studio projects, Character Workshop, third-person players, animated bipeds and quadrupeds, toolkit assets, ABrain guide lookups or the local game library.
---

Work from the extracted toolkit root. Use the included launcher (`.\studio.cmd` in Windows PowerShell or `./studio` on macOS/Linux) for the commands below. Run `doctor` first. Do not install dependencies in a desktop ZIP. In a developer checkout use `node portable/studio.mjs` instead. If only MCP is available, use studio_info for capabilities. A file editor is required for authoring.

- For a trusted project run `inspect DIR --seed 42 --ticks 60` to check a scene without image input. Read portable/INSPECTION.md. Check coverage before interpreting totals. Use inspection.json to declare named solids, framing targets, grounded objects, routes and budgets. Rerun with the same inputs after repairs. For MCP, studio_inspect requires a project connection explicitly started with --inspect. Ask before granting execution permission.
- Preserve existing projects. For a new game use `init DIR TEMPLATE` with world for terrain, drive for vehicles or village for buildings and residents. These are studies. Choose wrenlow for a playable exploration example. Keep game rules in DIR/entry.js and the version pin in DIR/studio.json.
- Use studio_context or `assets context "topic"` for focused help. Check asset names and parameters with studio_assets or `assets card ID`. Add extra asset IDs to studio.json under assets. Use local hybrid search by default. Leave external provider selection to the user. Check fallback with `brain explain TERMS`. For cited evidence use abrain_search then abrain_read with the record_id, or `brain search TERMS` and `brain read ID`.
- Reuse the starter's Studio.start callback and fixed step. Provide discoverable controls. Prefer arrows and WASD with smooth steering where appropriate. Keep player steering manual unless requested. Reserve route assistance for NPCs or an intro by default.
- Run `build DIR` or studio_build for the configured project. Review warnings. For trusted code run `test DIR`, inspect the resulting image and check requested interactions manually. Report any untested controls, sound or browser limitations. Export with `export DIR FILE.zip` to a fresh path. Preserve earlier playable outputs.
- For a requested local library use `library add SHELF DIR ID` then `library serve SHELF`. Keep private games local unless sharing is explicitly authorized.

## Players and Character Workshop

- Read assets/CHARACTERS.md and assets/examples/characters.js. Use `init DIR characters` for a playable woodland course or `init DIR workshop` for an editor. Use a fresh directory and run `preview DIR` on trusted code. Choose Full screen for the editor.
- Fit a drawing or describe the character under Create. Check the leg count and style under Body, then adjust proportions and Concept ↔ Literal for a fitted drawing. Explain that the fit approximates the reference. Keep sketches local unless the user approves sending the canvas to the optional vision service.
- For a new Adventure body set `meshMode:'adventure'` with a biped explorer or a quadruped fox, wolf, cat, dog or horse. Robots stay segmented. Preserve the mesh mode of existing characters, including the Classic default when omitted.
- Check the selected body in Motion and Try on trail. Export JSON from Library to transfer it. Preserve the full definition including appearance and drawing parameters. Embed it as data in the project and pass it to `Studio.player({character:spec})`.
- Add `player.group` once. At 60 Hz pass axes from −1 to 1 and sprint, crouch and jump flags to `player.step`, then call `player.follow(camera,dt)`. Supply terrain and solids for collision. Use the player controls preset and test turning, jumping and crouching on touch.
- For debris that disappears after repeated hits, see looseHits, sim.strike and sim.launch in assets/ENVIRONMENT.md. The playground appearance() helper shows damage with cached surface textures.
- For destructible buildings see assets/ENVIRONMENT.md and building() in the playground. Build supports before dependents, use tilt for pitched roof boxes and keep trims attached to their physical member.
- For wood fire and water see Studio.combustion in assets/CHARACTERS.md. Set presets.flame.radius and presets.water.radius for area effects. Use fire.level(body) for flame size. Water removes one level per hit. Step fire before physics and use the playground for mesh-to-body mapping.
- For selectable arcade tools including the two-handed melee hammer see Studio.equipment in assets/CHARACTERS.md and the playground template for impact and launch callbacks.
- For a biped paintball marker see assets/CHARACTERS.md. Update Studio.paintball after movement and pass a world-space aim point and the list of paintable surfaces.
- Use the playground template for two-handed biped actions. See assets/CHARACTERS.md for pickup, carry, throw and player.setSolids. Animate the hands on simulation ticks and release the same body into physics.
- For an NPC or pose preview, use `Studio.character(spec)` and drive `rig.step` with local velocities in metres per second. Move the group separately. Check walk and run for bipeds or walk, trot and gallop for quadrupeds.

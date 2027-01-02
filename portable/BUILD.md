# Maintaining desktop bundles

For a release, begin with [the six desktop targets](#build-desktop-bundles). Run the source checks and browser checks below from the repository root. Record native runs separately from archive inspection. The [author manual](README.md) covers the extracted kit.

Keep RELEASE-NOTES.md current with STUDIO_VERSION. Use the same file for the public release. Keep the numbered ABrain topics stable, append new sections after existing ones and run portable/verify_index.py on an extracted kit.

Before packaging, confirm that the source tree includes every new module, guide, skill and test intended for release. Check both copies of the desktop manual, the rebuilt offline index, a fresh install, the Wrenlow tutorial and a moved copy of the kit. Compare a trusted project before upgrade, after adoption and after rollback. Keep private fixtures and local profiles outside any distribution.

## Evaluate an AI repair workflow from source

Use a trusted local checkout with dependencies installed and a WebGPU browser. These small fixtures evaluate logic repairs. Keep the grading code outside the agent workspace.

1. Run `node portable/repair-bench.mjs init evidence/my-trial` in the checkout with a new trial directory under an existing parent.
2. For each of gate, dock and beacon, start a fresh agent without prior memory. Use `node portable/studio.mjs connect evidence/my-trial/gate --inspect` with the appropriate folder. Supply the resulting MCP connection and a separate editor limited to that project's entry.js. Give the agent only its brief.txt and no hints. Keep every builds directory intact.
3. After the sessions finish, review the source changes before executing them. Run `node portable/repair-bench.mjs grade evidence/my-trial` with the same toolkit version. This executes each project's entry.js in a separate copy and prints the location of score.json, reports and screenshots.
4. A complete case requires an assertion failure on the original build, a later pass of the identical saved scenario on the final build, and passing separate behavioral checks. The grader checks build hashes and uses report modification times for order. Extra assertions belong in a separate run. Incomplete cases return exit code 1.

Keep session outcomes and interventions alongside the score. Inspect any remaining failed assertions for incorrect assumptions. The grader trusts the project history and observable state. It cannot determine whether the agent had assistance, tampered with reports or made a game enjoyable.

### Evaluate a visual repair

Use `node portable/repair-bench.mjs init-visual DIR` for a new standalone project, give a fresh text-only agent its brief and the same limited editor and Studio connection, then run `node portable/repair-bench.mjs grade-visual DIR`. The grader checks both a stationary and a moving frame against a separately rendered local reference. Run `node portable/verify_visual.mjs` for a browser regression without an agent.

## Check the quest starter

Run `node portable/verify_quest.mjs` to test the offline village, movement,
conversation, touch, combat input and restart in a WebGPU browser.

## Check visual styles

Run `node portable/verify_renderers.mjs evidence/renderers` to build and
start every game template offline. Check the screenshots and results.json
in the new run directory. The props study must select its explicit Classic style and draw nonempty batches. Other starters must select an enhanced renderer.
Repeat with `node portable/verify_renderers.mjs evidence/gl --webgl2` to hide WebGPU and check the WebGL 2 backend, phone-sized touch controls, unavailable adapter and missing graphics message. Run `node portable/verify_styles.mjs evidence/styles-gl --webgl2` for fallback styles. These browser checks do not replace physical Android testing.

This checks initial rendering. Use the gameplay checks for interaction.

Run `node portable/verify_styles.mjs evidence/style-check` in a source
checkout with WebGPU. Compare the default with each named look at the
same seed and inputs in the lagoon, race, forest and rainy village. Check
visibility of paths, doors, track edges and water. The verifier checks
input traces and browser errors. For a gameplay state comparison, run
`node portable/verify_storybook.mjs evidence/street --styles` to replay
the same walk and turn across Classic, Storybook and all five looks.

## Check the village renderer

From the source root with WebGPU available, run
`node portable/verify_storybook.mjs evidence/street` for a matched classic
and Storybook route. Run `node portable/verify_weather.mjs evidence/weather`
to check animated hearths, snow and rain across rendering tiers. Run
`node portable/verify_quality.mjs` to verify the exported Wrenlow archive
offline. Phone emulation checks the rendering path only. Use a physical
device to assess mobile frame rates.

## Build desktop bundles

These instructions are for maintainers. Game authors use the [desktop guide](README.md). The compiled runtimes are release assets and stay out of Git. Build in a clean source checkout with Python 3.11+, Node, npm, curl and Git. Use an empty output folder. Build the included ABrain source with pip and setuptools 77 or newer. Do not include a developer environment in the distribution.

1. Check the pinned source URLs and digests in runtimes.json against the [Node distribution](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt) and [Python standalone release](https://github.com/astral-sh/python-build-standalone/releases/tag/20261215). The model revision, MIT notice and file hashes are pinned in model.json. The esbuild archives use the npm lockfile's integrity values. When updating Python, update executable paths, packaging selectors and version documentation together.
2. Run npm ci at the repository root. Create evidence/desktop/common, copy package.json and package-lock.json there, and run npm ci --ignore-scripts --omit=optional --no-audit --no-fund inside common. This creates a fresh dependency tree without any native host build or package lifecycle scripts.
3. From the source root run the following. The cover step requires a working WebGPU browser.

```sh
python -m pip wheel --no-deps -w evidence/desktop ./abrain
python -B portable/fetch.py evidence/desktop/cache
node portable/studio.mjs init evidence/desktop/sample wrenlow
node portable/studio.mjs library add evidence/desktop/library evidence/desktop/sample wrenlow --cover
node portable/studio.mjs init evidence/desktop/island adventure
node portable/studio.mjs library add evidence/desktop/library evidence/desktop/island adventure --cover
node portable/studio.mjs init evidence/desktop/lab playground
node portable/studio.mjs library add evidence/desktop/library evidence/desktop/lab playground --cover
python -B portable/distribute.py evidence/desktop/abrain-0.6.1-py3-none-any.whl evidence/desktop/base.zip evidence/desktop/library evidence/desktop/cache/potion-base-8M
python -B portable/bundle.py evidence/desktop
```

Only distribute the platform ZIPs with the Geppetto-Studio prefix. The intermediate ZIPs are incomplete. The builder includes the Node executable and license, a Python runtime without pip, and the target esbuild package. Check the resulting digests and third-party notices before distribution. Each download includes runtime/target.json.

Use `python -B portable/verify_bundle.py ARCHIVE` on the matching platform. Add --browser for the player smoke test. This test uses a fresh temporary extraction, moves the folder, restricts PATH for child processes, and checks CLI, MCP, ABrain, build, export and serving. It prints the test location and leaves the evidence there. Run `python -B portable/verify_embeddings.py EXTRACTED_KIT` to check a loopback test provider, including credentials, timeouts, rejected redirects, malformed results and fallback. Use `python -B portable/compare_search.py EXTRACTED_KIT` for a small English top-three retrieval comparison against manually selected guide sections. This smoke set is not a general benchmark. Record which architectures actually ran before publishing. For a graphical test, run `node portable/verify_welcome.mjs EXTRACTED_KIT EXTRACTED_KIT/library SCREENSHOT_DIR` from the source tree using the extracted Node executable. It tests the local MCP server using a temporary copy of the library, then verifies the tutorial and compares published bytes. Verify the notices, checksums and client documentation before publishing.

The builder indexes every reference from the staged kit using its pinned model and wheel. Use the extracted Python with -I -B portable/verify_index.py EXTRACTED_KIT from the source checkout to verify the first search and regenerate every vector for comparison. Keep raw test logs and user profiles outside the ZIP.

## Compact authoring benchmark

Run `node portable/verify_short.mjs` and `node portable/verify_skirmish.mjs` from a checkout with an evidence folder. The first tests a complete story, a race checkpoint and narrow touch input. The second tests the standard vehicle battle with a parked, reversing and maneuvering driver.

For a repeatable evaluation, use portable/short-briefs.json with one fresh context per entry, temperature zero and 1,800 completion tokens. Give the author only the output of `brief TEMPLATE` and the corresponding request. Save each response as 0.json through 5.json in a new ignored directory. Log completion counts, stop reasons, interventions and all failed attempts separately. Compare against a low-level JavaScript arm at the same cap. Never run unreviewed model scripts. Use `node portable/verify_six.mjs DIRECTORY` after checking the JSON. It builds, exports and drives the six cases. Its route checks assume the requested objective order and count. Review fidelity to the prompts separately. Inspect the WebGPU output, reset and expected results. Test new unseen briefs before making general performance claims.

### Test editable descriptions

Run `node portable/verify_short.mjs --description` to exercise a story, a two-lap race and touch combat. For a fresh voyage use `node portable/studio.mjs init evidence/salt voyage --description`, then `node portable/verify_voyage.mjs evidence/salt evidence/original 100`. Set economy.startingGold to 150 and change ocean.foam and ocean.swell in game.json. Repeat with a new output directory and 150 as the final argument. Remove those overrides and repeat with another fresh directory and 100. Compare the route, initial and restart gold, sea images and payload digests. The verifier runs with networking disabled. The touch pass uses emulated taps and the stick for the outbound leg, then keyboard movement for the return.

## Harbor review

Run `node portable/verify_harbor.mjs` and open review.html in the printed evidence directory. The offline report pairs matching frames across four camera poses, three finishes and two renderers. Use `node portable/verify_islands.mjs` for an actual sailing and walking route. Use `node portable/verify_actions.mjs` to exercise input remapping and modal controls.

Add the query flag `profile` to collect per-frame draws, triangles and renderer-tracked memory across passes. The estimate excludes browser overhead and allocations outside the renderer. sceneBuildMs measures synchronous setup, compileMs covers the explicit compile call, and firstPictureMs includes initial rendering. GPU time is absent where timestamps are unavailable. Compare sustained frame distributions with identical settings and document background load.

Run `node portable/verify_cross_style.mjs` for touch-size racing, skirmish, story, journey and textured scenery on both backends. UI inspection notes flag small portrait play areas and scenes without obvious touch controls for manual review. Canvas gestures and fixed-aspect compositions may be intentional.

## API diagnostics baseline

Run `node portable/verify_api_baseline.mjs TRUSTED_KIT` from source. Omit the path for the current tree. The tool imports the selected kit's warning detector and treats synthetic project snippets as text. It never runs the snippets. Use only a trusted local kit.

Compare raw and extracted hits, correct lines and extra warnings with the expected spans in results. Coordinates use one-based lines and columns and zero-based UTF-16 offsets with exclusive ends. Each warning can match one same-kind call. The current detector reports lines only. Rejection of mixed or multiple fenced drafts belongs to this benchmark harness. A rejected response needs a single coherent entry. Cold timing includes the detector import and first corpus run. Warm p95 covers 30 whole-corpus runs, including both input forms. These timings exclude process startup, browser and editor latency.

## Contract maintenance

Run `node portable/verify_contracts.mjs` on trusted Studio source. It loads each engine layer in a separate process from the tests and compares the generated inventory with assets/contracts.json. Review changed exports and curated constraints in the generator before running it with `--write`. Keep the generated file in sync and regenerate the packaged ABrain index for every kit version.

Run `node --test portable/contracts.test.mjs portable/client.test.mjs` and `node portable/verify_contract_examples.mjs`. The latter builds trusted sample projects and checks the start callback, Voyage setup, mounting and asset construction in an offline browser. Verify the packaged index and moved kit as described above.

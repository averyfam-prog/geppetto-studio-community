# Maintaining desktop bundles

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

Use `python -B portable/verify_bundle.py ARCHIVE` on the matching platform. Add --browser for the player smoke test. This test uses a fresh temporary extraction, moves the folder, restricts PATH for child processes, and checks CLI, MCP, ABrain, build, export and serving. It prints the test location and leaves the evidence there. Run `python -B portable/verify_embeddings.py EXTRACTED_KIT` to check a loopback test provider, including credentials, timeouts, rejected redirects, malformed results and fallback. Use `python -B portable/compare_search.py EXTRACTED_KIT` for a small English top-three retrieval comparison against manually selected guide sections. This smoke set is not a general benchmark. Record which architectures actually ran before publishing. For a graphical test, run `node portable/verify_welcome.mjs EXTRACTED_KIT EXTRACTED_KIT/library SCREENSHOT_DIR` from the source tree using the extracted Node executable. It writes only temporary client profiles and a copy of the library, then verifies the tutorial and compares published bytes. Verify the notices, checksums and client documentation before publishing.

The builder indexes every reference from the staged kit using its pinned model and wheel. Use the extracted Python with -I -B portable/verify_index.py EXTRACTED_KIT from the source checkout to verify the first search and regenerate every vector for comparison. Keep raw test logs and user profiles outside the ZIP.

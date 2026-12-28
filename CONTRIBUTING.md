# Contributing

Open an issue for feature ideas or reproducible problems. Include your platform, Studio version and expected behavior. For sensitive reports see [Security](SECURITY.md).

Keep shared tools parametric and put game rules in the project. Include a small example or regression test for behavior changes. Use synthetic data. Keep local profiles, keys, downloads and build outputs out of commits. Preserve third-party notices and explain the provenance of new dependencies or art.

Follow [Build and test](portable/BUILD.md). From the source root, install the included ABrain package into a virtual environment and point GEPPETTO_PYTHON at that environment's Python. Run `npm ci` and `node --test simulation.test.js "assets/*.test.js" "portable/*.test.mjs"`. Report any skipped platform tests.

Submit a focused pull request. By contributing, you agree to provide your contribution under the project's [MIT license](LICENSE).

# Licensing and provenance

Geppetto Studio, its original examples and Wrenlow, and ABrain are distributed under the MIT license in LICENSE. The welcome landscape was generated for Studio. The terms below apply to the respective third-party components. Preserve all applicable notices when redistributing. The original content you create for your games remains yours.

## Games

The browser player includes Three.js r188. The Studio and Three.js MIT texts travel inside the exported index.html. Keep the included THREE-LICENSE.txt with the game. An ordinary game export contains no ABrain, embeddings model or desktop runtimes.

## Desktop kits

The offline pairing command includes qrcode-generator 2.0.4 by Kazuhiko Arase (copyright 2009 Kazuhiko Arase), distributed under the MIT license. The permission and warranty terms in LICENSE apply with that copyright notice. The encoder is installed from the npm package pinned by package-lock.json and is absent from game exports.


- The Node distribution and its dependencies are covered by runtime/NODE-LICENSE.txt. The target and pinned native download sources and digests are in runtime/target.json.
- Python comes from [python-build-standalone](https://github.com/astral-sh/python-build-standalone/releases/tag/20261215). The kit omits development headers and site packages. The Python license is in its runtime tree. runtime/notices/python.json records the corresponding full build and the checksums of its dependency notices. The accompanying texts include OpenSSL, libffi and compression libraries. Some notices cover optional features absent from this kit.
- JavaScript package versions and integrity values are in package-lock.json. Notices are retained in each package directory under node_modules, including the esbuild MIT text in esbuild/LICENSE.md and Playwright's LICENSE, NOTICE and ThirdPartyNotices.txt in playwright-core.
- ABrain 0.6.1 includes its own MIT license inside the wheel. The bundled [Potion Base 8M](https://huggingface.co/minishlab/potion-base-8M/tree/bf8b056651a2c21b8d2565580b8569da283cab23) model and tokenizer are from MinishLab. The model card declares MIT. See models/potion-base-8M for the upstream model card, pinned files, digests and Model2Vec license.
- The source repository stores the runtime manifest and notices in portable/runtimes.json and portable/notices. The model manifest is portable/model.json. Binary runtimes and model weights are in the desktop downloads.

## Acorn

Acorn 8.19.2 parses authoring sources locally. The MIT license is included in node_modules/acorn/LICENSE in desktop kits. Game exports omit this parser.

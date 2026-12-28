"""Build an allowlisted Studio download with an independently built wheel."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
from fetch import verify
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
wheel = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]).resolve()
if wheel.name != "abrain-0.6.1-py3-none-any.whl":
    sys.exit("Expected ABrain 0.6 wheel")
with ZipFile(wheel) as ab:
    if ab.read("abrain-0.6.1.dist-info/licenses/LICENSE").splitlines() != (root/"LICENSE").read_bytes().splitlines():
        sys.exit("ABrain license mismatch")
names = set("""LICENSE THIRD-PARTY.md package.json package-lock.json STUDIO_VERSION engine.js simulation.js
player/THREE-LICENSE.txt player/index.html player/engine.js games/wrenlow-in-the-vale/entry.js
hosting/server.mjs hosting/vision.mjs hosting/library.html skills/geppetto-studio/SKILL.md
skills/geppetto-studio/agents/openai.yaml portable/brain.py portable/external.py portable/README.md portable/INSPECTION.md
assets/CHARACTERS.md assets/VILLAGE.md assets/ENVIRONMENT.md assets/WORLDS.md assets/WATER.md
assets/DRIVE.md assets/AUDIO.md assets/CONTROLS.md""".split())
for pattern in ("portable/ui/*.html", "portable/ui/*.css", "portable/ui/*.js", "portable/ui/*.png", "assets/*.js", "assets/*.html", "assets/*.css", "assets/catalog/*.js",
                "assets/catalog/*.json", "assets/world/*.js", "assets/drive/*.js",
                "assets/village/*.js", "assets/examples/*.js", "portable/*.mjs"):
    names.update(p.relative_to(root).as_posix() for p in root.glob(pattern)
                 if ".test." not in p.name and not p.name.startswith("verify_"))
tracked = set(subprocess.check_output(["git", "ls-files"], cwd=root, text=True).splitlines())
if names - tracked:
    sys.exit(f"Review untracked files first: {names - tracked}")
with ZipFile(out, "x", compression=ZIP_DEFLATED) as archive:
    for name in sorted(names):
        data = (root / name).read_bytes()
        if any(s in data.lower() for s in (b"192.168.", b"c:\\users\\", b"begin private key", b"ghp_")):
            sys.exit(f"Review local data in {name}")
        archive.writestr("README.md" if name == "portable/README.md" else name, data)
    archive.write(wheel, wheel.name)
    manifest = root/'portable/model.json'
    archive.write(manifest, 'models/potion-base-8M/model.json')
    for name, digest in json.loads(manifest.read_text())['sha256'].items():
        file = Path(sys.argv[4])/name
        verify(file, digest)
        archive.write(file, 'models/potion-base-8M/'+name)
    shelf = Path(sys.argv[3])
    archive.write(shelf / "catalog.json", "library/catalog.json")
    for name in ("index.html", "engine.js", "scene.js", "THREE-LICENSE.txt", "cover.png", "offline.zip"):
        path = Path("games/wrenlow") / name
        archive.write(shelf / path, "library/" + path.as_posix())
print(hashlib.sha256(out.read_bytes()).hexdigest(), out.name)

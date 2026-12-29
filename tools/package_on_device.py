#!/usr/bin/env python3
"""Put the converted sprites into the on-device app.

The app in on-device/ runs on the bar itself, so its package carries every
sprite. This copies the frames from pokemon-companion/sprites and writes the
table of Pokémon the app reads. Git ignores both. Run it before a build, and
again after a sprite conversion.

    python3 tools/package_on_device.py
"""

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# The app's poses and the converted sprites they come from. An idle Pokémon
# faces the viewer, so one idle pose does, and the package stays below the
# emulator's limit of 1000 files.
POSES = {"idle": "idle_right", "walk_left": "walk_left", "walk_right": "walk_right"}
FRAMES = 2                   # frames per pose, in src/pokemon.ts too
FRAME_MS = 300               # how long each frame lasts, in src/pokemon.ts too


def package(sprites, src):
    """Write appmeta/pokemon/ and pokedex.ts under `src`. Returns the number of Pokémon."""
    index = json.loads((sprites / "index.json").read_text(encoding="utf-8"))
    rows = []
    for slug, entry in sorted(index.items()):
        info = entry["colors"]["default"]
        for pose, source in POSES.items():
            if info["states"][source]["durations_ms"] != [FRAME_MS] * FRAMES:
                raise ValueError(f"{slug} {pose}: the app needs {FRAMES} frames of {FRAME_MS} ms")
        rows.append([slug, entry["number"], entry["name"], info["w"], info["h"]])

    images = src / "appmeta" / "pokemon"
    if images.exists():
        shutil.rmtree(images)
    images.mkdir(parents=True)
    # The bar searches a folder from the start for every draw, so each first letter has its own small folder.
    # The build keeps the folders below appmeta/ and drops those below images/.
    for slug, entry in index.items():
        folder = images / slug[0]
        folder.mkdir(exist_ok=True)
        for pose, source in POSES.items():
            for i, name in enumerate(entry["colors"]["default"]["states"][source]["frames"]):
                shutil.copyfile(sprites / f"gen{entry['gen']}" / slug / "default" / name,
                                folder / f"{slug}-{pose}_{i}.png")

    lines = ",\n".join("  " + json.dumps(row) for row in rows)
    (src / "pokedex.ts").write_text(
        "// Written by tools/package_on_device.py. One row per Pokémon: slug, number, name, width, height.\n"
        f"export const ROWS: [string, number, string, number, number][] = [\n{lines}\n];\n", encoding="utf-8")
    return len(rows)


if __name__ == "__main__":
    print(f"packaged {package(ROOT / 'pokemon-companion' / 'sprites', ROOT / 'on-device' / 'src')} pokemon")

"""Tests for tools/package_on_device.py against the committed sprites."""

import json
import re
import sys

import pytest

from conftest import APP_DIR, TOOLS

sys.path.insert(0, str(TOOLS))
import package_on_device as pod  # noqa: E402

SPRITES = APP_DIR / "sprites"


@pytest.fixture(scope="module")
def packaged(tmp_path_factory):
    src = tmp_path_factory.mktemp("on-device") / "src"
    pod.package(SPRITES, src)
    return src


def test_every_frame_is_copied_unchanged(packaged):
    index = json.loads((SPRITES / "index.json").read_text())
    for slug in index:
        for pose, source in pod.POSES.items():
            for i in range(pod.FRAMES):
                copied = packaged / "appmeta" / "pokemon" / slug[0] / f"{slug}-{pose}_{i}.png"
                assert copied.read_bytes() == (SPRITES / "gen1" / slug / "default" / f"{source}_{i}.png").read_bytes()
    assert len(list(packaged.rglob("*.png"))) == len(index) * len(pod.POSES) * pod.FRAMES


def test_no_folder_is_large(packaged):
    # The bar searches a folder from the start for every draw, so a large one makes the app slow.
    folders = [packaged, *(p for p in packaged.rglob("*") if p.is_dir())]
    assert max(len(list(folder.iterdir())) for folder in folders) <= 150
    # The emulator refuses a package with more than 1000 files and folders.
    assert len(list(packaged.rglob("*"))) < 980


def test_the_table_lists_every_pokemon(packaged):
    index = json.loads((SPRITES / "index.json").read_text())
    text = (packaged / "pokedex.ts").read_text()
    rows = json.loads(re.search(r"= (\[.*\]);", text, re.S).group(1))
    assert len(rows) == len(index) == 153
    assert ["pikachu", 25, "Pikachu", 14, 16] in rows


def test_stale_frames_are_removed(tmp_path):
    stale = tmp_path / "appmeta" / "pokemon" / "m" / "missingno-idle_0.png"
    stale.parent.mkdir(parents=True)
    stale.write_bytes(b"")
    pod.package(SPRITES, tmp_path)
    assert not stale.exists()


def test_a_sprite_with_other_timing_is_refused(tmp_path):
    # The app on the bar assumes one timing for every sprite.
    index = json.loads((SPRITES / "index.json").read_text())
    index["pikachu"]["colors"]["default"]["states"]["walk_left"]["durations_ms"] = [100, 300]
    (tmp_path / "index.json").write_text(json.dumps(index))
    with pytest.raises(ValueError, match="pikachu"):
        pod.package(tmp_path, tmp_path / "src")

"""End-to-end tests of on-device/ in the official BUSY Bar Emulator.

They build the app, install it on the emulated bar and press its buttons. They
skip unless the emulator is running (`busy-emulator start`).
"""

import base64
import json
import subprocess
import time
import urllib.request
from pathlib import Path

import pytest
from PIL import Image

from conftest import APP_DIR, ROOT

CLI = Path.home() / ".busy-emulator" / "bin" / "busy-emulator"
PROJECT = ROOT / "on-device"
SPRITES = APP_DIR / "sprites"
W, H = 72, 16
DOUBLE_CLICK = 0.4      # s, in on-device/src/menu.ts too


def _cli(*args):
    out = subprocess.run([CLI, *args, "--json"], cwd=PROJECT, capture_output=True, text=True, timeout=60)
    return json.loads(out.stdout.strip().splitlines()[-1])


@pytest.fixture(scope="module")
def bar():
    """The address of the emulated bar, with the app's package ready to build."""
    if not CLI.exists() or not (PROJECT / "node_modules").is_dir():
        pytest.skip("no BUSY Bar Emulator, or no node_modules in on-device/")
    status = _cli("status")
    if not status.get("answering"):
        pytest.skip("the BUSY Bar Emulator is not running")
    subprocess.run(["python3", ROOT / "tools" / "package_on_device.py"], check=True, capture_output=True)
    return status["url"]


@pytest.fixture
def running(bar):
    _start(bar)
    yield bar
    _cli("stop")
    assert [line["text"] for line in _log() if line["kind"] in ("error", "warn")] == []


def _start(bar):
    started = _cli("dev", "--once")
    assert started["ok"], started
    _wait_until(lambda: _pixels(bar), "the first frame")


def _log():
    return _cli("logs", "--since-run")["lines"]


def _wait_until(condition, what, timeout=5):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        found = condition()
        if found:
            return found
        time.sleep(0.02)
    pytest.fail("timed out waiting for " + what)


def _pixels(bar):
    """The front panel as {(x, y): (r, g, b)} of the lit pixels."""
    with urllib.request.urlopen(bar + "/api/screen?display=0", timeout=5) as resp:
        raw = base64.b64decode(resp.read())
    pixels = {(i % W, i // W): tuple(raw[i * 3:i * 3 + 3][::-1]) for i in range(W * H)}
    return {at: colour for at, colour in pixels.items() if any(colour)}


def _parked_sprites():
    """{(slug, frame): the pixels of the Pokémon parked at the left edge}."""
    sprites = {}
    for slug, entry in json.loads((SPRITES / "index.json").read_text()).items():
        for i in range(2):
            with Image.open(SPRITES / "gen1" / slug / "default" / f"idle_right_{i}.png") as png:
                im = png.convert("RGBA")
            sprites[slug, i] = im.width, {
                (x, y + H - im.height): im.getpixel((x, y))[:3]
                for x in range(im.width) for y in range(im.height)
                if im.getpixel((x, y))[3] and any(im.getpixel((x, y))[:3])}
    return sprites


PARKED = _parked_sprites()


def _menu(bar):
    """(slug, text pixels) while the menu is open, else None. A variant can
    look like its base form, so the slug is the first match."""
    lit = _pixels(bar)
    for (slug, _), (width, sprite) in PARKED.items():
        text = {at for at in lit if at[0] >= width}
        if text and {at: c for at, c in lit.items() if at[0] < width} == sprite and min(x for x, _ in text) > width:
            return slug, text
    return None


def _open_menu(bar):
    _cli("press", "ok")
    return _wait_until(lambda: _menu(bar), "the menu")


def _close_menu(bar, key):
    time.sleep(DOUBLE_CLICK)
    _cli("press", key)
    _wait_until(lambda: not _menu(bar), "the menu to close")


def test_it_wanders_without_gaps_or_jumps(running):
    lefts = []
    end = time.monotonic() + 12
    while time.monotonic() < end:
        lit = _pixels(running)
        assert lit, "the panel went blank"
        left = min(x for x, _ in lit)
        if not lefts or lefts[-1] != left:
            lefts.append(left)
        time.sleep(0.02)
    assert len(lefts) > 10
    # A pose can start a few pixels further in than the one before.
    assert max(abs(a - b) for a, b in zip(lefts, lefts[1:])) <= 6


def test_the_kept_pokemon_survives_a_restart(running):
    before, _ = _open_menu(running)
    _cli("press", "up")
    after, _ = _wait_until(lambda: (m := _menu(running)) and m[0] != before and m, "the next Pokémon")
    _close_menu(running, "ok")
    _cli("stop")
    _start(running)
    assert _open_menu(running)[0] == after


def test_back_brings_the_old_pokemon_back(running):
    before, _ = _open_menu(running)
    _cli("press", "down")
    _wait_until(lambda: (m := _menu(running)) and m[0] != before, "the previous Pokémon")
    _close_menu(running, "back")
    assert _open_menu(running)[0] == before


def test_a_double_click_shows_two_rows_and_the_wheel_flips_the_order(running):
    _cli("press", "ok", "--times", "2")
    # The upper row starts at the top edge. A name on its own does not.
    _, first = _wait_until(lambda: (m := _menu(running)) and min(y for _, y in m[1]) == 0 and m, "the order screen")
    _cli("press", "up")
    _, second = _wait_until(lambda: (m := _menu(running)) and m[1] != first and m, "the other order")
    assert {at for at in first if at[1] < 6} == {at for at in second if at[1] < 6}      # the title stays
    _close_menu(running, "back")


def test_the_setup_page_sets_how_long_the_menu_stays(running):
    try:
        assert _cli("settings", "set", "menu_seconds=3", "speed=fast", "--restart")["ok"]
        _wait_until(lambda: _pixels(running), "the first frame")
        _open_menu(running)
        opened = time.monotonic()
        _wait_until(lambda: not _menu(running), "the menu to close", timeout=6)
        assert 2.5 < time.monotonic() - opened < 4.5
    finally:
        _cli("settings", "reset")


def test_back_quits_the_app_when_the_menu_is_closed(running):
    _cli("press", "back")
    _wait_until(lambda: any("exited: finished" in line["text"] for line in _log()), "the app to end")

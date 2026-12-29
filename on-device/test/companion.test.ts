import assert from "node:assert/strict";
import { test } from "node:test";
import { Companion, WALK_SPEED } from "../src/companion.ts";
import { PANEL_W, type Pokemon } from "../src/pokemon.ts";

const PIKACHU: Pokemon = { slug: "pikachu", number: 25, name: "Pikachu", w: 14, h: 16 };

/** Random numbers in a fixed order; the last one repeats. */
function fixed(...values: number[]): () => number {
  return () => (values.length > 1 ? values.shift()! : values[0]!);
}

/** At x=29 (the middle), facing right, in the wanted state for a middling time. */
function walking(): Companion {
  return new Companion(PIKACHU, fixed(0.5, 0, 0.9, 0.5), 0);
}

test("it starts inside the panel, on the bottom row", () => {
  for (const r of [0, 0.5, 0.999]) {
    const el = new Companion({ ...PIKACHU, h: 13 }, () => r, 0).step(0);
    assert.ok(el.x >= 0 && el.x <= PANEL_W - PIKACHU.w);
    assert.equal(el.y, 3);
  }
});

test("it walks at the walking speed and alternates its two frames", () => {
  const c = walking();
  const start = c.step(0);
  assert.equal(start.path, "appmeta/pokemon/p/pikachu-walk_right_0.png");
  const later = c.step(500);
  assert.equal(later.x, start.x + WALK_SPEED / 2);
  assert.equal(later.path, "appmeta/pokemon/p/pikachu-walk_right_1.png");
  assert.equal(c.step(700).path, "appmeta/pokemon/p/pikachu-walk_right_0.png");
});

test("it turns around at both edges and never leaves the panel", () => {
  const c = walking();
  const seen = new Set<string>();
  for (let now = 0; now < 120_000; now += 100) {
    const el = c.step(now);
    assert.ok(el.x >= 0 && el.x <= PANEL_W - PIKACHU.w);
    seen.add(el.path.replace(/_\d.png$/, ""));
  }
  for (const pose of ["walk_right", "walk_left"]) assert.ok(seen.has(`appmeta/pokemon/p/pikachu-${pose}`));
});

test("it alternates between walking and idling", () => {
  const c = walking();
  assert.match(c.step(3900).path, /walk/);
  assert.match(c.step(4100).path, /idle/);
});

test("idling, it faces the viewer whichever way it was going", () => {
  const left = new Companion(PIKACHU, fixed(0.5, 0.9, 0, 0.5), 0);
  assert.match(left.step(0).path, /pikachu-idle_0/);
});

test("parked, it stands at the left edge facing right and stays there", () => {
  const c = walking();
  c.park(0);
  for (const now of [0, 10_000, 100_000]) {
    const el = c.step(now);
    assert.equal(el.x, 0);
    assert.match(el.path, /idle_/);
  }
});

test("the wait is never longer than a frame and never zero", () => {
  const c = walking();
  for (let now = 0; now < 20_000; now += 37) {
    c.step(now);
    const wait = c.wait(now);
    assert.ok(wait >= 10 && wait <= 300, String(wait));
  }
});

test("a change that comes due during a draw is not slept through", () => {
  const c = walking();
  c.park(0);
  // The timer fires just before the frame changes at 300, and the draw ends just after.
  assert.match(c.step(297).path, /idle_0/);
  assert.equal(c.wait(309), 10);
  assert.match(c.step(319).path, /idle_1/);
});

test("the time a draw takes does not slow the walk", () => {
  const c = walking();
  c.step(0);
  assert.ok(Math.abs(c.wait(60) - (1000 / WALK_SPEED - 60)) < 1);
});

test("the speed is the one it is given", () => {
  const c = new Companion(PIKACHU, fixed(0.5, 0, 0.9, 0.5), 0, 10);
  const start = c.step(0).x;
  assert.equal(c.step(1000).x, start + 10);
  assert.ok(Math.abs(c.wait(1000) - 100) < 1);
});

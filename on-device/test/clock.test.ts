import assert from "node:assert/strict";
import { test } from "node:test";
import { steadyClock } from "../src/clock.ts";

test("it follows the wall clock but ignores jumps", () => {
  let wall = 1_000_000;
  const clock = steadyClock(() => wall);
  assert.equal(clock(), 0);
  wall += 300;
  assert.equal(clock(), 300);
  wall += 86_400_000; // the bar syncs its time
  assert.equal(clock(), 1300);
  wall -= 90_000_000;
  assert.equal(clock(), 1300);
  wall += 200;
  assert.equal(clock(), 1500);
});

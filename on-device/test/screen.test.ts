import assert from "node:assert/strict";
import { test } from "node:test";
import { changes } from "../src/screen.ts";

const el = (id: string, x: number) => ({ id, type: "text", x });

test("only new and changed elements are sent", () => {
  assert.deepEqual(changes(new Map(), [el("a", 1), el("b", 2)]), { draw: [el("a", 1), el("b", 2)], remove: [] });
  const sent = new Map([["a", JSON.stringify(el("a", 1))], ["b", JSON.stringify(el("b", 2))]]);
  assert.deepEqual(changes(sent, [el("a", 1), el("b", 3)]), { draw: [el("b", 3)], remove: [] });
});

test("an element that is gone is removed", () => {
  const sent = new Map([["a", JSON.stringify(el("a", 1))], ["b", JSON.stringify(el("b", 2))]]);
  assert.deepEqual(changes(sent, [el("a", 1)]), { draw: [], remove: ["b"] });
});

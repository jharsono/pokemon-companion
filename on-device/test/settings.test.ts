import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import schema from "../src/appmeta/settings.json" with { type: "json" };
import { DEFAULTS, loadSettings, SPEEDS } from "../src/settings.ts";

/** What the app loads from a bar that answers with this. */
async function loaded(status: number, answer: object) {
  const asked: string[] = [];
  const server = createServer((req, res) => {
    asked.push(`${req.method} ${req.url}`);
    res.statusCode = status;
    res.end(JSON.stringify(answer));
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  try {
    return { settings: await loadSettings(`http://127.0.0.1:${(server.address() as AddressInfo).port}`), asked };
  } finally {
    server.close();
  }
}

test("it reads what the Setup page saved", async () => {
  const { settings, asked } = await loaded(200, { version: 1, values: { speed: "fast", menu_seconds: 20 } });
  assert.deepEqual(settings, { speed: SPEEDS.fast, menuTimeout: 20_000 });
  assert.deepEqual(asked, ["GET /api/apps/settings?app_id=app.jharsono.pokemon-companion"]);
});

test("a bar that refuses is an error", async () => {
  await assert.rejects(loaded(503, { error: "Invalid settings schema" }), /HTTP 503/);
});

test("without the Setup page the Pokémon walks 6 px/s and the menu stays 8 seconds", () => {
  assert.deepEqual(DEFAULTS, { speed: 6, menuTimeout: 8000 });
  const { speed, menu_seconds } = schema.fields;
  assert.deepEqual([SPEEDS[speed.default as keyof typeof SPEEDS], menu_seconds.default * 1000], [6, 8000]);
});

test("every speed on the Setup page is one the app knows", () => {
  assert.deepEqual(schema.fields.speed.options.map((o) => o.value), Object.keys(SPEEDS));
});

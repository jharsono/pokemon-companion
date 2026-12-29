import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { changes, Screen } from "../src/screen.ts";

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

/** Reset a screen that shows two elements, then show one. Returns the requests, with the bar's answer to the clear. */
async function requestsAfterReset(clearStatus: number): Promise<string[]> {
  const requests: string[] = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { application_name, elements = [] } = JSON.parse(body);
    requests.push([req.method, application_name, ...elements.map((e: { id: string }) => e.id)].join(" "));
    if (req.method === "DELETE") res.statusCode = clearStatus;
    res.end("{}");
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  try {
    const screen = new Screen(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    await screen.show([el("pokemon", 1), el("name", 2)]);
    requests.length = 0;
    screen.reset();
    await screen.show([el("pokemon", 1)]);
    await screen.show([el("pokemon", 1)]);
    return requests;
  } finally {
    server.close();
  }
}

const CLEARED = ["DELETE app.jharsono.pokemon-companion", "POST app.jharsono.pokemon-companion pokemon"];

test("after a reset it clears the panel once and draws everything again", async () => {
  assert.deepEqual(await requestsAfterReset(200), CLEARED);
});

test("a panel that is already clear is no error", async () => {
  assert.deepEqual(await requestsAfterReset(400), CLEARED);
});

test("a clear that the bar refuses is an error", async () => {
  await assert.rejects(requestsAfterReset(409), /HTTP 409/);
});

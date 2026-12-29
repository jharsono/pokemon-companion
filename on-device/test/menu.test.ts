import assert from "node:assert/strict";
import { test } from "node:test";
import { DOUBLE_CLICK, MENU_TIMEOUT, Menu, ordered } from "../src/menu.ts";
import { PANEL_H, type Pokemon } from "../src/pokemon.ts";

const make = (slug: string, number: number, name: string): Pokemon => ({ slug, number, name, w: 14, h: 16 });
const DEX = [
  make("bulbasaur", 1, "Bulbasaur"),
  make("mew", 151, "Mew"),
  make("pikachu", 25, "Pikachu"),
  make("pikachu_female", 25, "Pikachu (Female)"),
  make("raichu", 26, "Raichu"),
];

function menu(slug = "pikachu", order: "name" | "number" = "name") {
  const saved: { pokemon: string; order: string }[] = [];
  return { m: new Menu(DEX, { pokemon: slug, order }, (choice) => saved.push(choice)), saved };
}
const texts = (m: Menu) => m.labels().map((l) => l.text);

test("it starts closed on the saved Pokémon, without labels", () => {
  const { m } = menu("mew");
  assert.equal(m.open, false);
  assert.equal(m.pokemon.slug, "mew");
  assert.deepEqual(m.labels(), []);
});

test("an unknown saved Pokémon falls back to Pikachu", () => {
  assert.equal(menu("missingno").m.pokemon.slug, "pikachu");
});

test("a click on the dial or START opens it beside the Pokémon", () => {
  for (const key of ["ok", "start"] as const) {
    const { m } = menu();
    m.click(0);
    assert.ok(m.open, key);
    const [label] = m.labels();
    assert.equal(label!.text, "Pikachu");
    assert.equal(label!.x, 16);
    assert.equal(label!.x + label!.width, 72);
    assert.equal(label!.y, PANEL_H / 2);
  }
});

test("the wheel steps through the list and wraps", () => {
  const { m } = menu("raichu");
  m.click(0);
  m.turn(1, 1000);
  assert.equal(m.pokemon.slug, "bulbasaur");
  m.turn(-1, 1100);
  assert.equal(m.pokemon.slug, "raichu");
});

test("the wheel does nothing while it is closed", () => {
  const { m } = menu();
  m.turn(1, 0);
  assert.equal(m.pokemon.slug, "pikachu");
  assert.equal(m.open, false);
});

test("a second, slow click keeps and saves the Pokémon", () => {
  const { m, saved } = menu();
  m.click(0);
  m.turn(1, 1000);
  m.click(2000);
  assert.equal(m.open, false);
  assert.equal(m.pokemon.slug, "pikachu_female");
  assert.deepEqual(saved, [{ pokemon: "pikachu_female", order: "name" }]);
});

test("BACK and silence bring the old Pokémon back and save nothing", () => {
  const { m, saved } = menu();
  m.click(0);
  m.turn(1, 1000);
  assert.equal(m.back(), true);
  assert.equal(m.pokemon.slug, "pikachu");
  m.click(5000);
  m.turn(1, 6000);
  m.expire(6000 + MENU_TIMEOUT - 1);
  assert.ok(m.open);
  m.expire(6000 + MENU_TIMEOUT);
  assert.equal(m.open, false);
  assert.equal(m.pokemon.slug, "pikachu");
  assert.deepEqual(saved, []);
});

test("BACK while it is closed is not the menu's", () => {
  assert.equal(menu().m.back(), false);
});

test("a double click opens the order screen and the wheel flips it", () => {
  const { m, saved } = menu();
  m.click(0);
  m.click(DOUBLE_CLICK);
  assert.deepEqual(texts(m), ["Sort by", "A to Z"]);
  m.turn(1, 1000);
  assert.deepEqual(texts(m), ["Sort by", "Number"]);
  m.turn(-1, 1100);
  assert.deepEqual(texts(m), ["Sort by", "A to Z"]);
  m.turn(1, 1200);
  m.click(2000);
  assert.equal(m.open, false);
  assert.deepEqual(saved, [{ pokemon: "pikachu", order: "number" }]);
});

test("a third quick click on the order screen keeps", () => {
  const { m } = menu();
  m.click(0);
  m.click(300);
  m.turn(1, 500);
  m.click(600);
  assert.equal(m.open, false);
  assert.equal(m.order, "number");
});

test("the order screen forgets the browsing before it", () => {
  const { m, saved } = menu();
  m.click(0);
  m.turn(1, 200);
  m.click(300);
  assert.equal(m.pokemon.slug, "pikachu_female");
  m.click(1000);
  assert.equal(m.pokemon.slug, "pikachu");
  assert.deepEqual(saved, [{ pokemon: "pikachu", order: "name" }]);
});

test("a quick click right after keeping opens the order screen", () => {
  const { m } = menu();
  m.click(0);
  m.click(2000);
  m.click(2200);
  assert.deepEqual(texts(m), ["Sort by", "A to Z"]);
});

test("by number, the number sits in its own row and a variant follows its base form", () => {
  assert.deepEqual(ordered(DEX, "number").map((p) => p.slug), ["bulbasaur", "pikachu", "pikachu_female", "raichu", "mew"]);
  const { m } = menu("pikachu", "number");
  m.click(0);
  assert.deepEqual(texts(m), ["#025", "Pikachu"]);
  const [top, bottom] = m.labels();
  assert.ok(top!.y < bottom!.y);
  assert.notEqual(top!.id, bottom!.id);
});

test("the timeout is the one it is given, after a click and after a turn", () => {
  const m = new Menu(DEX, { pokemon: "mew", order: "name" }, () => {}, 20_000);
  m.click(0);
  m.expire(19_999);
  assert.ok(m.open);
  m.turn(1, 19_999);
  m.expire(39_998);
  assert.ok(m.open);
  m.expire(39_999);
  assert.equal(m.open, false);
});

import { steadyClock } from "./clock.ts";
import { Companion } from "./companion.ts";
import { Menu, type Choice } from "./menu.ts";
import { ROWS } from "./pokedex.ts";
import type { Pokemon } from "./pokemon.ts";
import { Screen } from "./screen.ts";
import { DEFAULTS, loadSettings } from "./settings.ts";

const BAR = `http://${__BUSY_ADDR__}`;
const STORE_KEY = "choice";
const RETRY_MS = 2000; // between attempts while the bar refuses to draw

const report = (what: string, err: unknown) =>
  console.error(`${what}: ${err instanceof Error ? err.message : String(err)}`);

function loadChoice(): Choice {
  const [pokemon, order] = (localStorage.getItem(STORE_KEY) ?? "").split(" ");
  return { pokemon: pokemon ?? "", order: order === "number" ? "number" : "name" };
}

function saveChoice(choice: Choice): void {
  localStorage.setItem(STORE_KEY, `${choice.pokemon} ${choice.order}`);
}

/** The bar runs this file once, from top to bottom. The input listener and the timer keep the app alive. */
async function main(): Promise<void> {
  const settings = await loadSettings(BAR).catch((err: unknown) => {
    report("settings", err);
    return DEFAULTS;
  });
  const dex: Pokemon[] = ROWS.map(([slug, number, name, w, h]) => ({ slug, number, name, w, h }));
  const clock = steadyClock(Date.now);
  const screen = new Screen(BAR);
  const menu = new Menu(dex, loadChoice(), saveChoice, settings.menuTimeout);
  let companion = new Companion(menu.pokemon, Math.random, clock(), settings.speed);
  let parked = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let drawing = false;
  let stopped = false;

  /** Give the panel the Pokémon and the pose the menu asks for. */
  function follow(now: number): void {
    if (companion.pokemon === menu.pokemon && parked === menu.open) return;
    companion = new Companion(menu.pokemon, Math.random, now, settings.speed);
    parked = menu.open;
    if (parked) companion.park(now);
  }

  /** Draw the current moment, then sleep until the next change. One request at a time. */
  async function tick(): Promise<void> {
    if (drawing || stopped) return;
    drawing = true;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    let wait = RETRY_MS;
    try {
      const now = clock();
      menu.expire(now);
      follow(now);
      await screen.show([companion.step(now), ...menu.labels()]);
      wait = companion.wait(clock());
    } catch (err) {
      report("draw", err);
    }
    drawing = false;
    if (!stopped) timer = setTimeout(tick, wait);
  }

  const unbind = listen("input", (event) => {
    if (stopped) return;
    const now = clock();
    if (event.key === "encoder") {
      menu.turn(event.delta, now);
    } else if (event.action !== "short") {
      return;
    } else if (event.key !== "back") {
      menu.click(now);
    } else {
      // Some firmware clears the panel on BACK, such as 1.3.1, and some does not, such as 1.6.2.
      screen.reset();
      if (!menu.back()) {
        stopped = true;
        if (timer !== undefined) clearTimeout(timer);
        setTimeout(unbind, 0); // the last handle: this callback has to return first
        return;
      }
    }
    void tick();
  });

  void tick();
}

void main();

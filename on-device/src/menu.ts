import { PANEL_H, PANEL_W, type Pokemon } from "./pokemon.ts";

export const MENU_TIMEOUT = 8000; // ms without input before the menu closes, unless the Setup page says otherwise
export const DOUBLE_CLICK = 400; // ms between two clicks that open the order screen

const NAME_FONT = "condensed"; // the narrowest font whose lowercase letters keep their holes
const TITLE_FONT = "small"; // for the row above the name
const TITLE_Y = -2; // tops of the two rows. The fonts leave blank rows on top.
const NAME_Y = 5;
const GAP = 2; // px between the parked sprite and its name
const DEFAULT_POKEMON = "pikachu";

export type Order = "name" | "number";
const ORDER_TITLE = "Sort by";
const ORDER_NAMES: Record<Order, string> = { name: "A to Z", number: "Number" };

export interface Choice {
  pokemon: string;
  order: Order;
}

/** A to Z by slug, or by Pokédex number with a variant right after its base form. */
export function ordered(dex: readonly Pokemon[], order: Order): Pokemon[] {
  const bySlug = (a: Pokemon, b: Pokemon) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
  return [...dex].sort((a, b) => (order === "number" && a.number - b.number) || bySlug(a, b));
}

/**
 * The chooser. A click opens it on the current Pokémon, the wheel steps through the list, and a click keeps the
 * one shown. BACK or silence brings the old one back. A double click opens the order screen instead, where the
 * wheel flips between A to Z and number.
 */
export class Menu {
  pokemon: Pokemon;
  order: Order;
  private readonly dex: readonly Pokemon[];
  private readonly save: (choice: Choice) => void;
  private readonly timeout: number;
  private list: Pokemon[];
  private screen: "closed" | "choose" | "order" = "closed";
  private before: { pokemon: Pokemon; order: Order };
  private openUntil = 0;
  private lastClick = -Infinity;

  constructor(dex: readonly Pokemon[], saved: Choice, save: (choice: Choice) => void, timeout = MENU_TIMEOUT) {
    const find = (slug: string) => dex.find((p) => p.slug === slug);
    this.dex = dex;
    this.save = save;
    this.timeout = timeout;
    this.pokemon = find(saved.pokemon) ?? find(DEFAULT_POKEMON)!;
    this.order = saved.order;
    this.list = ordered(dex, saved.order);
    this.before = { pokemon: this.pokemon, order: this.order };
  }

  get open(): boolean {
    return this.screen !== "closed";
  }

  /** A click keeps what is shown, except a quick second click, which opens the order screen. */
  click(now: number): void {
    const double = now - this.lastClick <= DOUBLE_CLICK;
    this.lastClick = now;
    if (double && this.screen !== "order") this.show("order", now);
    else if (!this.open) this.show("choose", now);
    else this.keep();
  }

  turn(delta: number, now: number): void {
    if (!this.open) return;
    this.openUntil = now + this.timeout;
    if (this.screen === "choose") {
      const n = this.list.length;
      this.pokemon = this.list[(this.list.indexOf(this.pokemon) + delta + n) % n]!;
    } else {
      this.setOrder(this.order === "name" ? "number" : "name");
    }
  }

  /** Cancel. Returns false when the menu is closed and BACK means something else. */
  back(): boolean {
    if (!this.open) return false;
    this.cancel();
    return true;
  }

  /** Close without a choice once nobody has touched the menu for a while. */
  expire(now: number): void {
    if (this.open && now >= this.openUntil) this.cancel();
  }

  /** The text beside the parked sprite. */
  labels() {
    if (this.screen === "closed") return [];
    if (this.screen === "order") return this.rows(ORDER_TITLE, ORDER_NAMES[this.order]);
    if (this.order === "number") return this.rows(`#${String(this.pokemon.number).padStart(3, "0")}`, this.pokemon.name);
    return [this.text("name", this.pokemon.name, NAME_FONT, PANEL_H / 2, "mid_left")];
  }

  private rows(top: string, bottom: string) {
    return [
      this.text("title", top, TITLE_FONT, TITLE_Y, "top_left"),
      this.text("name", bottom, NAME_FONT, NAME_Y, "top_left"),
    ];
  }

  private text(id: string, text: string, font: string, y: number, align: string) {
    const x = this.pokemon.w + GAP;
    return {
      id, type: "text", text, font, x, y, align,
      width: PANEL_W - x,
      scroll_rate: 900, // px/min: a name too long for the panel scrolls
      scroll_start_delay: 800, // ms, to show the start first
    };
  }

  private show(screen: "choose" | "order", now: number): void {
    if (!this.open) this.before = { pokemon: this.pokemon, order: this.order };
    this.screen = screen;
    this.openUntil = now + this.timeout;
  }

  private setOrder(order: Order): void {
    this.order = order;
    this.list = ordered(this.dex, order);
  }

  /** The order screen keeps the order and forgets any browsing before it. */
  private keep(): void {
    if (this.screen === "order") this.pokemon = this.before.pokemon;
    this.screen = "closed";
    this.save({ pokemon: this.pokemon.slug, order: this.order });
  }

  private cancel(): void {
    this.pokemon = this.before.pokemon;
    this.setOrder(this.before.order);
    this.screen = "closed";
  }
}

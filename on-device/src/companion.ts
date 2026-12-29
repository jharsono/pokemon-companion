import { FRAME_MS, FRAMES, PANEL_H, PANEL_W, type Pokemon } from "./pokemon.ts";

export const WALK_SPEED = 6; // px/s, unless the Setup page says otherwise
const IDLE_MS = [1000, 4000] as const; // how long one idle pause lasts
const WALK_MS = [2000, 6000] as const; // how long one walk lasts
const MIN_WAIT_MS = 10;

/**
 * Where the Pokémon is and what it is doing. Every method that carries time takes `now` in ms, so a test
 * can run a minute of wandering without waiting for it.
 */
export class Companion {
  readonly pokemon: Pokemon;
  private readonly random: () => number;
  private readonly speed: number;
  private x: number;
  private right: boolean;
  private walking = false;
  private last: number;
  private stateUntil = 0;
  private stateSince = 0;

  constructor(pokemon: Pokemon, random: () => number, now: number, speed = WALK_SPEED) {
    this.pokemon = pokemon;
    this.random = random;
    this.speed = speed;
    this.x = Math.floor(random() * (PANEL_W - pokemon.w + 1));
    this.right = random() < 0.5;
    this.last = now;
    this.begin(random() >= 0.5, now);
  }

  private begin(walking: boolean, now: number): void {
    const [lo, hi] = walking ? WALK_MS : IDLE_MS;
    this.walking = walking;
    this.stateSince = now;
    this.stateUntil = now + lo + this.random() * (hi - lo);
  }

  /** Stand still at the left edge, facing right. The menu shows the Pokémon there, beside its name. */
  park(now: number): void {
    this.x = 0;
    this.right = true;
    this.begin(false, now);
    this.stateUntil = Infinity;
  }

  /** Advance to `now` and return the element to draw. */
  step(now: number) {
    const seconds = (now - this.last) / 1000;
    this.last = now;
    if (now >= this.stateUntil) this.begin(!this.walking, now);

    if (this.walking) {
      this.x += this.speed * seconds * (this.right ? 1 : -1);
      const edge = PANEL_W - this.pokemon.w;
      if (this.x > edge) {
        this.x = edge;
        this.right = false;
      } else if (this.x < 0) {
        this.x = 0;
        this.right = true;
      }
    }

    const frame = Math.floor((now - this.stateSince) / FRAME_MS) % FRAMES;
    const pose = !this.walking ? "idle" : this.right ? "walk_right" : "walk_left";
    return {
      id: "pokemon",
      type: "image",
      path: `appmeta/pokemon/${this.pokemon.slug[0]}/${this.pokemon.slug}-${pose}_${frame}.png`,
      x: Math.round(this.x),
      y: PANEL_H - this.pokemon.h,
    };
  }

  /** Milliseconds from `now` until something on the panel can change, after the moment of the last step. */
  wait(now: number): number {
    const frameDue = this.last + FRAME_MS - ((this.last - this.stateSince) % FRAME_MS);
    const pixelDue = this.walking ? this.last + 1000 / this.speed : Infinity;
    return Math.max(MIN_WAIT_MS, Math.min(frameDue, pixelDue, this.stateUntil) - now);
  }
}

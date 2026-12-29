import manifest from "./appmeta/manifest.json" with { type: "json" };

const DRAW_URL = "/api/display/draw";
const PRIORITY = 50;

export interface Element {
  id: string;
  type: string;
}

/** What to send so that a panel showing `sent` shows `wanted`. The bar keeps an element until it is removed. */
export function changes<E extends Element>(sent: Map<string, string>, wanted: readonly E[]) {
  const draw = wanted.filter((el) => sent.get(el.id) !== JSON.stringify(el));
  const remove = [...sent.keys()].filter((id) => !wanted.some((el) => el.id === id));
  return { draw, remove };
}

/** The front panel. It remembers what the bar shows and sends only the difference. */
export class Screen {
  private readonly base: string;
  private sent = new Map<string, string>();
  private unknown = false;

  constructor(base: string) {
    this.base = base;
  }

  /** Clear the panel and send everything again next time: the bar may have cleared it, or not. */
  reset(): void {
    this.unknown = true;
  }

  /** Throws when the bar refuses. What did arrive is remembered. */
  async show(wanted: readonly Element[]): Promise<void> {
    if (this.unknown) {
      await this.request("DELETE", {}, 400); // the answer when there is nothing to clear
      this.unknown = false;
      this.sent.clear();
    }
    const { draw, remove } = changes(this.sent, wanted);
    if (remove.length > 0) {
      await this.request("DELETE", { element_ids: remove });
      for (const id of remove) this.sent.delete(id);
    }
    if (draw.length > 0) {
      await this.request("POST", { priority: PRIORITY, elements: draw });
      for (const el of draw) this.sent.set(el.id, JSON.stringify(el));
    }
  }

  private async request(method: string, body: object, harmless?: number): Promise<void> {
    const res = await fetch(this.base + DRAW_URL, {
      method,
      body: JSON.stringify({ application_name: manifest.id, ...body }),
    });
    if (!res.ok && res.status !== harmless) throw new Error(`${method} ${DRAW_URL}: HTTP ${res.status}`);
  }
}

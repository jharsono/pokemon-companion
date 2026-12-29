import manifest from "./appmeta/manifest.json" with { type: "json" };
import { WALK_SPEED } from "./companion.ts";
import { MENU_TIMEOUT } from "./menu.ts";

/** The speeds on the Setup page, in px/s. */
export const SPEEDS = { slow: 3, normal: WALK_SPEED, fast: 10 };

export interface Settings {
  speed: number; // px/s
  menuTimeout: number; // ms
}

export const DEFAULTS: Settings = { speed: SPEEDS.normal, menuTimeout: MENU_TIMEOUT };

/** What the Setup page of the app holds. The bar draws that page from appmeta/settings.json and checks the values. */
export async function loadSettings(base: string): Promise<Settings> {
  const res = await fetch(`${base}/api/apps/settings?app_id=${manifest.id}`);
  if (!res.ok) throw new Error(`GET /api/apps/settings: HTTP ${res.status}`);
  const { values } = (await res.json()) as { values: { speed: keyof typeof SPEEDS; menu_seconds: number } };
  return { speed: SPEEDS[values.speed], menuTimeout: values.menu_seconds * 1000 };
}

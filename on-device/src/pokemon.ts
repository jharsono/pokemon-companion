export const PANEL_W = 72;
export const PANEL_H = 16;

/** Every sprite has two frames per pose. tools/package_on_device.py checks it. */
export const FRAMES = 2;
export const FRAME_MS = 300;

export interface Pokemon {
  readonly slug: string;
  readonly number: number;
  readonly name: string;
  readonly w: number;
  readonly h: number;
}

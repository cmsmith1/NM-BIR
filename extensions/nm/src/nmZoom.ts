/**
 * Shared zoom for the NM framesets on screen.
 *
 * One preset sets the same factor on every NM viewport. The factor is relative
 * to the fitted view: 1 is fit, and 2 is twice that size. Aspect ratio stays
 * equal in x and y because the viewport zoom scales both axes together.
 */

export const NM_ZOOM_PRESETS = [1, 1.5, 2, 2.5, 3] as const;

export type NmZoomPreset = (typeof NM_ZOOM_PRESETS)[number];

export function isNmZoomPreset(value: unknown): value is NmZoomPreset {
  return NM_ZOOM_PRESETS.some(preset => preset === Number(value));
}

export function nmZoomLabel(preset: number): string {
  return `${preset}×`;
}

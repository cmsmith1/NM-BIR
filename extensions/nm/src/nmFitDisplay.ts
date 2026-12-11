/**
 * Fit Display for General NM STATIC framesets (IHE RAD TF-2 4.16.4.2.2.3.2.2).
 *
 * Several framesets open at once, up to twelve. The grid is as square as the
 * count allows. Spare cells at the end of the last row stay empty.
 */

export type NmFitBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type NmFitGrid = {
  rows: number;
  columns: number;
  /** Present when rows×columns is larger than the frameset count. */
  layoutOptions?: NmFitBox[];
};

export const NM_FIT_MAX_FRAMESETS = 12;

/**
 * Chooses rows and columns for `count` framesets. Counts above twelve are
 * capped; non-positive counts fall back to 1×1.
 */
export function planNmFitGrid(count: number): NmFitGrid {
  const n = Number.isFinite(count) ? Math.floor(count) : 0;
  if (n <= 1) {
    return { rows: 1, columns: 1 };
  }
  if (n === 2) {
    return { rows: 1, columns: 2 };
  }

  const framesets = Math.min(n, NM_FIT_MAX_FRAMESETS);
  const columns = Math.ceil(Math.sqrt(framesets));
  const rows = Math.ceil(framesets / columns);
  if (rows * columns === framesets) {
    return { rows, columns };
  }

  const width = 1 / columns;
  const height = 1 / rows;
  const layoutOptions: NmFitBox[] = [];
  for (let index = 0; index < framesets; index++) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    layoutOptions.push({
      x: column * width,
      y: row * height,
      width,
      height,
    });
  }
  return { rows, columns, layoutOptions };
}

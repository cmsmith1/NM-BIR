/**
 * Grid Display for one NM frameset (IHE RAD TF-2 4.16.4.2.2.3.2.1).
 *
 * Frames of a single frameset fill a 2D grid. When there are more frames than
 * tiles, later pages start at pageOffset. Eight columns match the profile's
 * illustrative layout; the tile budget is thirty-two.
 */

export type NmGridBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type NmGridPage = {
  rows: number;
  columns: number;
  /** 0-based frame indices on this page, in row-major order. */
  frameIndices: number[];
  layoutOptions?: NmGridBox[];
  pageOffset: number;
  hasPrevious: boolean;
  hasNext: boolean;
  previousPageOffset: number;
  nextPageOffset: number;
};

export const NM_GRID_MAX_TILES = 32;
export const NM_GRID_PREFERRED_COLUMNS = 8;

export type PlanNmGridPageOptions = {
  frameCount: number;
  pageOffset?: number;
  maxTiles?: number;
  preferredColumns?: number;
};

/**
 * Plans one page of tiles for a frameset. Non-positive frame counts yield an
 * empty page. A pageOffset past the last frame clamps to the last full page.
 */
export function planNmGridPage(options: PlanNmGridPageOptions): NmGridPage {
  const frameCount = Number.isFinite(options.frameCount) ? Math.floor(options.frameCount) : 0;
  if (frameCount < 1) {
    return {
      rows: 1,
      columns: 1,
      frameIndices: [],
      pageOffset: 0,
      hasPrevious: false,
      hasNext: false,
      previousPageOffset: 0,
      nextPageOffset: 0,
    };
  }

  const maxTiles = Math.max(1, Math.floor(options.maxTiles ?? NM_GRID_MAX_TILES));
  const preferredColumns = Math.max(
    1,
    Math.floor(options.preferredColumns ?? NM_GRID_PREFERRED_COLUMNS)
  );
  const tileCount = Math.min(frameCount, maxTiles);
  const columns = Math.min(preferredColumns, tileCount);
  const rows = Math.ceil(tileCount / columns);

  let pageOffset = Number.isFinite(options.pageOffset) ? Math.floor(options.pageOffset!) : 0;
  if (pageOffset < 0) {
    pageOffset = 0;
  }
  const lastStart = Math.max(0, frameCount - tileCount);
  if (pageOffset > lastStart) {
    pageOffset = lastStart;
  }
  // Prefer steps that keep a full row when paging horizontally.
  pageOffset = Math.floor(pageOffset / columns) * columns;
  if (pageOffset > lastStart) {
    pageOffset = Math.floor(lastStart / columns) * columns;
  }

  const end = Math.min(frameCount, pageOffset + tileCount);
  const frameIndices = Array.from({ length: end - pageOffset }, (_, index) => pageOffset + index);
  const width = 1 / columns;
  const height = 1 / rows;
  const layoutOptions: NmGridBox[] | undefined =
    rows * columns === frameIndices.length
      ? undefined
      : frameIndices.map((_, index) => {
          const column = index % columns;
          const row = Math.floor(index / columns);
          return {
            x: column * width,
            y: row * height,
            width,
            height,
          };
        });

  const previousPageOffset = Math.max(0, pageOffset - tileCount);
  const nextPageOffset = Math.min(lastStart, pageOffset + tileCount);

  return {
    rows,
    columns,
    frameIndices,
    ...(layoutOptions ? { layoutOptions } : {}),
    pageOffset,
    hasPrevious: pageOffset > 0,
    hasNext: end < frameCount,
    previousPageOffset,
    nextPageOffset,
  };
}

/**
 * True when the on-screen tiles already match this page for the frameset.
 */
export function nmGridPageMatches(
  viewports: { displaySetInstanceUID?: string; nmGridFrameIndex?: number }[],
  displaySetInstanceUID: string,
  page: NmGridPage
): boolean {
  if (viewports.length !== page.frameIndices.length) {
    return false;
  }
  return page.frameIndices.every((frameIndex, index) => {
    const viewport = viewports[index];
    return (
      viewport?.displaySetInstanceUID === displaySetInstanceUID &&
      viewport?.nmGridFrameIndex === frameIndex
    );
  });
}

import {
  NM_GRID_MAX_TILES,
  NM_GRID_PREFERRED_COLUMNS,
  nmGridPageMatches,
  planNmGridPage,
} from './nmGridDisplay';

describe('planNmGridPage', () => {
  it('fills an eight-by-four page for thirty-two frames', () => {
    const page = planNmGridPage({ frameCount: 32 });
    expect(page.columns).toBe(NM_GRID_PREFERRED_COLUMNS);
    expect(page.rows).toBe(4);
    expect(page.frameIndices).toHaveLength(32);
    expect(page.frameIndices[0]).toBe(0);
    expect(page.frameIndices[31]).toBe(31);
    expect(page.layoutOptions).toBeUndefined();
    expect(page.hasNext).toBe(false);
  });

  it('pages when there are more frames than tiles', () => {
    const first = planNmGridPage({ frameCount: 100, maxTiles: NM_GRID_MAX_TILES });
    expect(first.frameIndices).toHaveLength(32);
    expect(first.hasNext).toBe(true);
    expect(first.nextPageOffset).toBe(32);

    const second = planNmGridPage({
      frameCount: 100,
      pageOffset: first.nextPageOffset,
      maxTiles: NM_GRID_MAX_TILES,
    });
    expect(second.frameIndices[0]).toBe(32);
    expect(second.hasPrevious).toBe(true);
    expect(second.previousPageOffset).toBe(0);
  });

  it('uses fewer columns when the frameset is small', () => {
    const page = planNmGridPage({ frameCount: 5 });
    expect(page.columns).toBe(5);
    expect(page.rows).toBe(1);
    expect(page.frameIndices).toEqual([0, 1, 2, 3, 4]);
  });

  it('leaves spare cells empty on a short last row', () => {
    const page = planNmGridPage({ frameCount: 10, preferredColumns: 8 });
    expect(page.columns).toBe(8);
    expect(page.rows).toBe(2);
    expect(page.layoutOptions).toHaveLength(10);
    expect(page.layoutOptions[8]).toEqual({
      x: 0,
      y: 0.5,
      width: 0.125,
      height: 0.5,
    });
  });

  it('returns an empty page for invalid counts', () => {
    expect(planNmGridPage({ frameCount: 0 }).frameIndices).toEqual([]);
    expect(planNmGridPage({ frameCount: -3 }).frameIndices).toEqual([]);
  });
});

describe('nmGridPageMatches', () => {
  it('requires the same frameset and frame indices in order', () => {
    const page = planNmGridPage({ frameCount: 3 });
    expect(
      nmGridPageMatches(
        [
          { displaySetInstanceUID: 'a', nmGridFrameIndex: 0 },
          { displaySetInstanceUID: 'a', nmGridFrameIndex: 1 },
          { displaySetInstanceUID: 'a', nmGridFrameIndex: 2 },
        ],
        'a',
        page
      )
    ).toBe(true);
    expect(
      nmGridPageMatches(
        [
          { displaySetInstanceUID: 'a', nmGridFrameIndex: 0 },
          { displaySetInstanceUID: 'a', nmGridFrameIndex: 1 },
        ],
        'a',
        page
      )
    ).toBe(false);
  });
});

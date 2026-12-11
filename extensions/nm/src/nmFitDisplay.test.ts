import { NM_FIT_MAX_FRAMESETS, planNmFitGrid } from './nmFitDisplay';

describe('planNmFitGrid', () => {
  it('keeps one and two framesets on a single row', () => {
    expect(planNmFitGrid(1)).toEqual({ rows: 1, columns: 1 });
    expect(planNmFitGrid(2)).toEqual({ rows: 1, columns: 2 });
  });

  it('uses a square grid when the count fills it', () => {
    expect(planNmFitGrid(4)).toEqual({ rows: 2, columns: 2 });
    expect(planNmFitGrid(9)).toEqual({ rows: 3, columns: 3 });
    expect(planNmFitGrid(6)).toEqual({ rows: 2, columns: 3 });
  });

  it('leaves spare cells empty with layoutOptions', () => {
    const grid = planNmFitGrid(5);
    expect(grid.rows).toBe(2);
    expect(grid.columns).toBe(3);
    expect(grid.layoutOptions).toHaveLength(5);
    expect(grid.layoutOptions[0]).toEqual({ x: 0, y: 0, width: 1 / 3, height: 0.5 });
    expect(grid.layoutOptions[4]).toEqual({
      x: 1 / 3,
      y: 0.5,
      width: 1 / 3,
      height: 0.5,
    });
  });

  it('caps at twelve framesets', () => {
    expect(planNmFitGrid(NM_FIT_MAX_FRAMESETS + 3)).toEqual({ rows: 3, columns: 4 });
  });

  it('falls back for empty or invalid counts', () => {
    expect(planNmFitGrid(0)).toEqual({ rows: 1, columns: 1 });
    expect(planNmFitGrid(-2)).toEqual({ rows: 1, columns: 1 });
    expect(planNmFitGrid(Number.NaN)).toEqual({ rows: 1, columns: 1 });
  });
});

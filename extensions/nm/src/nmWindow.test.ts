import {
  centerWidthToWindow,
  nmWindowSliderBounds,
  nmWindowSliderStep,
  planNmWindowTargets,
  scaleNmWindowsProportionally,
  windowToCenterWidth,
} from './nmWindow';

describe('NM upper and lower window', () => {
  it('translates upper and lower with the E.5.1 half-width formulas', () => {
    expect(windowToCenterWidth({ lower: 0, upper: 100 })).toEqual({
      windowWidth: 100,
      windowCenter: 50,
    });
    expect(windowToCenterWidth({ lower: 0, upper: 50 })).toEqual({
      windowWidth: 50,
      windowCenter: 25,
    });
    expect(centerWidthToWindow(50, 100)).toEqual({ lower: 0, upper: 100 });
    expect(centerWidthToWindow(25, 50)).toEqual({ lower: 0, upper: 50 });
  });

  it('keeps relative scaling for the stress and rest example', () => {
    const rest = scaleNmWindowsProportionally({ lower: 0, upper: 120 }, { lower: 12, upper: 120 }, [
      { lower: 0, upper: 50 },
    ]);
    expect(rest).toEqual([{ lower: 5, upper: 50 }]);
  });

  it('does not scale other windows when the source span is zero', () => {
    expect(
      scaleNmWindowsProportionally({ lower: 4, upper: 4 }, { lower: 4, upper: 9 }, [
        { lower: 0, upper: 50 },
      ])
    ).toEqual([{ lower: 0, upper: 50 }]);
  });

  it('windows one frameset unless the group control is on', () => {
    const viewports = [
      { viewportId: 'left', nm: true },
      { viewportId: 'right', nm: true },
      { viewportId: 'ct', nm: false },
    ];
    expect(planNmWindowTargets(false, 'left', viewports)).toEqual(['left']);
    expect(planNmWindowTargets(true, 'left', viewports)).toEqual(['left', 'right']);
    expect(planNmWindowTargets(true, 'ct', viewports)).toEqual(['ct']);
    expect(planNmWindowTargets(true, undefined, viewports)).toEqual([]);
  });

  it('sizes the window sliders to the image counts and the current window', () => {
    expect(nmWindowSliderBounds({ min: 0, max: 32767 }, { lower: -0.5, upper: 32765.5 })).toEqual({
      min: -0.5,
      max: 32767,
    });
    expect(nmWindowSliderBounds(undefined, { lower: 0, upper: 0 })).toEqual({ min: 0, max: 1 });
    expect(nmWindowSliderStep({ min: -0.5, max: 32767 })).toBe(1);
  });
});

import {
  nextNmWholeBodyBoxes,
  nmWholeBodySide,
  planNmWholeBodyLayout,
  planNmWholeBodyPair,
} from './nmWholeBody';

describe('whole-body pairing', () => {
  const candidates = [
    { id: 'post', imageType: 'WHOLE BODY', viewCode: 'Posterior' },
    { id: 'ant', imageType: 'WHOLE BODY', viewCode: 'Anterior' },
    { id: 'numbered', imageType: 'WHOLE BODY' },
    { id: 'all', imageType: 'WHOLE BODY', viewCode: 'Anterior', allFrames: true },
    { id: 'static-ant', imageType: 'STATIC', viewCode: 'Anterior' },
    { id: 'static-post', imageType: 'STATIC', viewCode: 'Posterior' },
  ];

  it('pairs anterior and posterior by view code, posterior first in storage', () => {
    expect(planNmWholeBodyPair(candidates)).toEqual({
      anteriorId: 'ant',
      posteriorId: 'post',
    });
  });

  it('does not pair a frameset that only has a detector number', () => {
    expect(planNmWholeBodyPair([candidates[0], candidates[2]])).toBeUndefined();
    expect(nmWholeBodySide(undefined)).toBeUndefined();
    expect(nmWholeBodySide('ANT')).toBe('anterior');
    expect(nmWholeBodySide('Right anterior oblique')).toBeUndefined();
  });

  it('does not treat a static anterior/posterior pair as whole body', () => {
    expect(planNmWholeBodyPair([candidates[4], candidates[5]])).toBeUndefined();
  });
});

describe('whole-body layout', () => {
  it('gives a 256 by 1024 image two tall boxes that fill the height', () => {
    const [anterior, posterior] = planNmWholeBodyLayout(
      { width: 1200, height: 800 },
      { columns: 256, rows: 1024 }
    );
    expect(anterior.y).toBe(0);
    expect(anterior.height).toBe(1);
    expect(anterior.width).toBeCloseTo(1 / 6, 6);
    expect(anterior.x).toBeCloseTo(1 / 3, 6);
    expect(posterior.x).toBeCloseTo(0.5, 6);
    expect(posterior.width).toBeCloseTo(anterior.width, 6);
    expect(anterior.width / anterior.height).toBeCloseTo((256 / 1024) * (800 / 1200), 6);
  });

  it('shrinks the height when the container is too narrow for two full-height images', () => {
    const boxes = planNmWholeBodyLayout({ width: 200, height: 800 }, { columns: 256, rows: 1024 });
    expect(boxes[0].x).toBeCloseTo(0, 5);
    expect(boxes[0].width).toBeCloseTo(0.5, 5);
    expect(boxes[0].height).toBeCloseTo(0.5, 5);
    expect(boxes[0].y).toBeCloseTo(0.25, 5);
    expect(boxes[1].x).toBeCloseTo(0.5, 5);
  });

  it('moves the on-screen pair and leaves an already matching layout alone', () => {
    const displaySets = [
      { displaySetInstanceUID: 'post', nmWholeBodySide: 'posterior', nmColumns: 256, nmRows: 1024 },
      { displaySetInstanceUID: 'ant', nmWholeBodySide: 'anterior', nmColumns: 256, nmRows: 1024 },
    ];
    const wide = [
      { viewportId: 'left', displaySetInstanceUID: 'ant', x: 0, y: 0, width: 0.5, height: 1 },
      { viewportId: 'right', displaySetInstanceUID: 'post', x: 0.5, y: 0, width: 0.5, height: 1 },
    ];
    const fitted = nextNmWholeBodyBoxes(wide, displaySets, { width: 1200, height: 800 });

    expect(fitted.map(box => box.viewportId)).toEqual(['left', 'right']);
    expect(fitted[0].width).toBeCloseTo(1 / 6, 6);
    expect(fitted[1].x).toBeCloseTo(fitted[0].x + fitted[0].width, 6);
    expect(nextNmWholeBodyBoxes(fitted, displaySets, { width: 1200, height: 800 })).toBeUndefined();
  });

  it('does not restyle a layout that is not the two-view pair', () => {
    const displaySets = [
      { displaySetInstanceUID: 'ant', nmWholeBodySide: 'anterior', nmColumns: 256, nmRows: 1024 },
    ];
    expect(
      nextNmWholeBodyBoxes(
        [
          { viewportId: 'only', displaySetInstanceUID: 'ant', x: 0, y: 0, width: 1, height: 1 },
          {
            viewportId: 'other',
            displaySetInstanceUID: 'missing',
            x: 0,
            y: 0,
            width: 1,
            height: 1,
          },
          { viewportId: 'third', x: 0, y: 0, width: 1, height: 1 },
        ],
        displaySets,
        { width: 1200, height: 800 }
      )
    ).toBeUndefined();
  });
});

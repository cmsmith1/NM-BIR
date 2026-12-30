import { planNmFramesets } from './nmFrameIndex';
import { planNmCineSync } from './nmCineSync';

describe('planNmCineSync', () => {
  it('locks viewports that have the same frame count', () => {
    const assignments = planNmCineSync([
      { viewportId: 'left', frameCount: 8 },
      { viewportId: 'right', frameCount: 8 },
    ]);

    expect(assignments.get('left')).toBe('nm-cine-8');
    expect(assignments.get('right')).toBe('nm-cine-8');
  });

  it('locks three cine viewports that have the same frame count', () => {
    const assignments = planNmCineSync([
      { viewportId: 'one', frameCount: 16 },
      { viewportId: 'two', frameCount: 16 },
      { viewportId: 'three', frameCount: 16 },
    ]);

    expect(assignments.get('one')).toBe('nm-cine-16');
    expect(assignments.get('two')).toBe('nm-cine-16');
    expect(assignments.get('three')).toBe('nm-cine-16');
  });

  it('does not lock viewports whose frame counts differ', () => {
    const assignments = planNmCineSync([
      { viewportId: 'left', frameCount: 8 },
      { viewportId: 'right', frameCount: 4 },
    ]);

    expect(assignments.get('left')).toBeNull();
    expect(assignments.get('right')).toBeNull();
  });

  it('leaves a single frameset unsynced', () => {
    const assignments = planNmCineSync([{ viewportId: 'only', frameCount: 12 }]);
    expect(assignments.get('only')).toBeNull();
  });

  it('does not sync single-frame viewports', () => {
    const assignments = planNmCineSync([
      { viewportId: 'a', frameCount: 1 },
      { viewportId: 'b', frameCount: 1 },
    ]);
    expect(assignments.get('a')).toBeNull();
    expect(assignments.get('b')).toBeNull();
  });

  it('does not sync Grid Display tiles of the same frameset', () => {
    const assignments = planNmCineSync([
      { viewportId: 't0', frameCount: 32, displaySetInstanceUID: 'same' },
      { viewportId: 't1', frameCount: 32, displaySetInstanceUID: 'same' },
      { viewportId: 't2', frameCount: 32, displaySetInstanceUID: 'same' },
    ]);
    expect(assignments.get('t0')).toBeNull();
    expect(assignments.get('t1')).toBeNull();
    expect(assignments.get('t2')).toBeNull();
  });
});

describe('dynamic framesets for cine', () => {
  const plans = planNmFramesets({
    SeriesDescription: 'GI bleed',
    NumberOfFrames: 8,
    ImageType: ['ORIGINAL', 'PRIMARY', 'DYNAMIC'],
    FrameIncrementPointer: ['00540010', '00540020', '00540030', '00540100'],
    EnergyWindowVector: [1, 1, 1, 1, 1, 1, 1, 1],
    DetectorVector: [1, 1, 2, 2, 1, 1, 2, 2],
    PhaseVector: [1, 1, 1, 1, 2, 2, 2, 2],
    TimeSliceVector: [1, 2, 1, 2, 1, 2, 1, 2],
  }).filter(plan => !plan.allFrames);

  it('keeps each detector in stored time order and does not share frames', () => {
    expect(plans.map(plan => plan.frameNumbers)).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ]);
    const [anterior, posterior] = plans;
    expect(anterior.frameNumbers.filter(frame => posterior.frameNumbers.includes(frame))).toEqual(
      []
    );
  });

  it('assigns one cine sync id when the two detectors have the same length', () => {
    const assignments = planNmCineSync([
      { viewportId: 'anterior', frameCount: plans[0].frameNumbers.length },
      { viewportId: 'posterior', frameCount: plans[1].frameNumbers.length },
    ]);
    expect(assignments.get('anterior')).toBe(assignments.get('posterior'));
    expect(assignments.get('anterior')).toBe('nm-cine-2');
  });
});

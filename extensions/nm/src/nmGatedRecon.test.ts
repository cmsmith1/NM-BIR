import { nmGatedReconFrameGroups } from './nmGatedRecon';

function gated(overrides: Record<string, unknown> = {}) {
  return {
    ImageType: ['ORIGINAL', 'PRIMARY', 'RECON GATED TOMO'],
    NumberOfFrames: 6,
    TimeSlotVector: [1, 1, 1, 2, 2, 2],
    SliceVector: [1, 2, 3, 1, 2, 3],
    SpacingBetweenSlices: 4,
    ImagePositionPatient: [0, 0, 0],
    ImageOrientationPatient: [0.7, 0.5, 0.51, -0.62, 0.2, 0.76],
    ...overrides,
  };
}

describe('nmGatedReconFrameGroups', () => {
  it('groups each time slot and orders its slices', () => {
    const groups = nmGatedReconFrameGroups(
      gated({
        TimeSlotVector: [2, 1, 2, 1, 2, 1],
        SliceVector: [3, 2, 1, 1, 2, 3],
      }),
      [1, 2, 3, 4, 5, 6]
    );

    expect(groups).toEqual([
      [4, 2, 6],
      [3, 5, 1],
    ]);
  });

  it('accepts the IHE spelling of gated reconstructed tomo', () => {
    expect(
      nmGatedReconFrameGroups(gated({ ImageType: ['ORIGINAL', 'PRIMARY', 'GATED RECON TOMO'] }), [
        1, 2, 3, 4, 5, 6,
      ])
    ).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
  });

  it('rejects an ungated recon, a missing slice, and mixed detectors', () => {
    expect(
      nmGatedReconFrameGroups(gated({ ImageType: ['ORIGINAL', 'PRIMARY', 'RECON TOMO'] }), [
        1, 2, 3, 4, 5, 6,
      ])
    ).toBeUndefined();
    expect(
      nmGatedReconFrameGroups(gated({ SliceVector: [1, 2, 3, 1, 2, 4] }), [1, 2, 3, 4, 5, 6])
    ).toBeUndefined();
    expect(
      nmGatedReconFrameGroups(gated({ DetectorVector: [1, 1, 1, 2, 2, 2] }), [1, 2, 3, 4, 5, 6])
    ).toBeUndefined();
  });
});

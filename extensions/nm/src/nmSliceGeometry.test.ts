import { nmReconTomoSlicePosition, orderNmReconTomoFrames } from './nmSliceGeometry';

const orientation = [1, 0, 0, 0, 1, 0];

function recon(overrides: Record<string, unknown> = {}) {
  return {
    ImageType: ['ORIGINAL', 'PRIMARY', 'RECON TOMO'],
    NumberOfFrames: 5,
    SliceVector: [3, 1, 5, 2, 4],
    SpacingBetweenSlices: 4,
    ImagePositionPatient: [10, 20, 30],
    ImageOrientationPatient: orientation,
    ...overrides,
  };
}

describe('nmReconTomoSlicePosition', () => {
  it('places a non-contiguous 5-slice vector in slice-number order', () => {
    const instance = recon();
    const positions = [1, 2, 3, 4, 5].map(frameNumber =>
      nmReconTomoSlicePosition(instance, frameNumber)
    );

    expect(positions).toEqual([
      [10, 20, 38],
      [10, 20, 30],
      [10, 20, 46],
      [10, 20, 34],
      [10, 20, 42],
    ]);

    const ordered = orderNmReconTomoFrames(instance, [1, 2, 3, 4, 5]);
    expect(ordered).toEqual([2, 4, 1, 5, 3]);
    expect(ordered.map(frameNumber => nmReconTomoSlicePosition(instance, frameNumber))).toEqual([
      [10, 20, 30],
      [10, 20, 34],
      [10, 20, 38],
      [10, 20, 42],
      [10, 20, 46],
    ]);
  });

  it('does not add slice spacing on top of a position Cornerstone already stepped', () => {
    const instance = recon({
      SliceVector: [1, 2, 3, 4, 5],
      ImagePositionPatient: [10, 20, 26],
      SpacingBetweenSlices: -4,
      DetectorInformationSequence: [
        {
          ImagePositionPatient: [10, 20, 30],
          ImageOrientationPatient: orientation,
        },
      ],
    });

    expect(nmReconTomoSlicePosition(instance, 2)).toEqual([10, 20, 26]);
  });

  it('uses the detector plane when the image position is not on the root', () => {
    const position = nmReconTomoSlicePosition(
      recon({
        ImagePositionPatient: undefined,
        ImageOrientationPatient: undefined,
        DetectorInformationSequence: [
          {
            ImagePositionPatient: [10, 20, 30],
            ImageOrientationPatient: orientation,
          },
        ],
      }),
      2
    );
    expect(position).toEqual([10, 20, 30]);
  });

  it('places a gated recon slice and still rejects a dynamic study', () => {
    expect(
      nmReconTomoSlicePosition(recon({ ImageType: ['ORIGINAL', 'PRIMARY', 'RECON GATED TOMO'] }), 2)
    ).toEqual([10, 20, 30]);
    expect(
      nmReconTomoSlicePosition(recon({ ImageType: ['ORIGINAL', 'PRIMARY', 'GATED RECON TOMO'] }), 2)
    ).toEqual([10, 20, 30]);
    expect(
      nmReconTomoSlicePosition(recon({ ImageType: ['ORIGINAL', 'PRIMARY', 'DYNAMIC'] }), 1)
    ).toBeUndefined();
    expect(
      orderNmReconTomoFrames(
        recon({
          ImageType: ['ORIGINAL', 'PRIMARY', 'RECON GATED TOMO'],
          TimeSlotVector: [1, 1, 1, 1, 1],
        }),
        [1, 2, 3, 4, 5]
      )
    ).toEqual([2, 4, 1, 5, 3]);
    expect(
      orderNmReconTomoFrames(
        recon({ ImageType: ['ORIGINAL', 'PRIMARY', 'DYNAMIC'] }),
        [1, 2, 3, 4, 5]
      )
    ).toBeUndefined();
  });

  it('rejects a recon tomo frameset that mixes time slots', () => {
    const instance = recon({ TimeSlotVector: [1, 1, 2, 2, 1] });
    expect(orderNmReconTomoFrames(instance, [1, 2, 3, 4, 5])).toBeUndefined();
    expect(nmReconTomoSlicePosition(instance, 2)).toEqual([10, 20, 30]);
  });
});

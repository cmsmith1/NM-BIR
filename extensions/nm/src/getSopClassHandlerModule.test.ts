jest.mock('@ohif/extension-default/src/displaySetSplitting/makeImageSetDisplaySet', () => ({
  makeImageSetDisplaySet: jest.fn(instances => ({
    instances,
    images: instances,
    setAttributes(attributes) {
      Object.assign(this, attributes);
    },
  })),
}));

import { makeImageSetDisplaySet } from '@ohif/extension-default/src/displaySetSplitting/makeImageSetDisplaySet';
import getSopClassHandlerModule from './getSopClassHandlerModule';
import { SOPClassHandlerId } from './id';
import { NM_IMAGE_STORAGE_SOP_CLASS_UID } from './nmFrameIndex';

const mockedFactory = makeImageSetDisplaySet as jest.Mock;

function nmInstance(overrides: Record<string, unknown> = {}) {
  return {
    SOPClassUID: NM_IMAGE_STORAGE_SOP_CLASS_UID,
    SOPInstanceUID: 'nm-1',
    Modality: 'NM',
    SeriesDescription: 'Bone',
    NumberOfFrames: 4,
    ImageType: ['ORIGINAL', 'PRIMARY', 'STATIC'],
    FrameIncrementPointer: ['00540010', '00540020'],
    EnergyWindowVector: [1, 1, 2, 2],
    DetectorVector: [1, 2, 1, 2],
    EnergyWindowInformationSequence: [
      { EnergyWindowName: 'Tc-99m' },
      { EnergyWindowName: 'Scatter' },
    ],
    DetectorInformationSequence: [
      { ViewCodeSequence: [{ CodeMeaning: 'Anterior' }] },
      { ViewCodeSequence: [{ CodeMeaning: 'Posterior' }] },
    ],
    ...overrides,
  };
}

describe('NM SOP class handler', () => {
  beforeEach(() => {
    mockedFactory.mockClear();
  });

  function handler() {
    return getSopClassHandlerModule({})[0];
  }

  it('splits one multi-frame instance and stamps the NM handler id', () => {
    const instance = nmInstance();
    const displaySets = handler().getDisplaySetsFromSeries([instance]);

    expect(displaySets).toHaveLength(5);
    expect(
      displaySets.every(displaySet => displaySet.SOPClassHandlerId === SOPClassHandlerId)
    ).toBe(true);
    expect(displaySets.every(displaySet => displaySet.isReconstructable === false)).toBe(true);
    expect(displaySets.slice(0, 4).map(displaySet => displaySet.nmFrameNumbers)).toEqual([
      [1],
      [2],
      [3],
      [4],
    ]);
    expect(displaySets[0].SeriesDescription).toBe('Bone · Tc-99m · Anterior');
    expect(displaySets[0].numImageFrames).toBe(1);
    expect(displaySets[4].SeriesDescription).toBe('Bone · All frames');
    expect(displaySets[4].nmFrameNumbers).toBeUndefined();
    expect(displaySets[4].numImageFrames).toBe(4);
    expect(displaySets.map(displaySet => displaySet.instances)).toEqual([
      [instance],
      [instance],
      [instance],
      [instance],
      [instance],
    ]);
    expect(mockedFactory).toHaveBeenCalledWith([instance], {}, { isReconstructable: false });
  });

  it('keeps single-frame NM instances as one display set', () => {
    const first = nmInstance({ SOPInstanceUID: 'a', NumberOfFrames: 1 });
    const second = nmInstance({ SOPInstanceUID: 'b', NumberOfFrames: 1 });
    const displaySets = handler().getDisplaySetsFromSeries([first, second]);

    expect(displaySets).toHaveLength(1);
    expect(displaySets[0].nmFrameNumbers).toBeUndefined();
    expect(displaySets[0].SOPClassHandlerId).toBe(SOPClassHandlerId);
    expect(displaySets[0].instances).toEqual([first, second]);
  });

  it('orders a recon tomo frameset by slice number and marks it reconstructable', () => {
    const instance = nmInstance({
      NumberOfFrames: 5,
      ImageType: ['ORIGINAL', 'PRIMARY', 'RECON TOMO'],
      FrameIncrementPointer: undefined,
      EnergyWindowVector: undefined,
      DetectorVector: undefined,
      SliceVector: [3, 1, 5, 2, 4],
      SpacingBetweenSlices: 4,
      ImagePositionPatient: [10, 20, 30],
      ImageOrientationPatient: [1, 0, 0, 0, 1, 0],
    });
    const displaySets = handler().getDisplaySetsFromSeries([instance]);

    expect(displaySets).toHaveLength(1);
    expect(displaySets[0].nmImageType).toBe('RECON TOMO');
    expect(displaySets[0].isReconstructable).toBe(true);
    expect(displaySets[0].nmFrameNumbers).toEqual([2, 4, 1, 5, 3]);
    expect(displaySets[0].nmCardiacShortAxis).toBeUndefined();
  });

  it('marks an oblique or named short-axis recon as a cardiac short-axis set', () => {
    const reconOverrides = {
      NumberOfFrames: 5,
      ImageType: ['ORIGINAL', 'PRIMARY', 'RECON TOMO'],
      FrameIncrementPointer: undefined,
      EnergyWindowVector: undefined,
      DetectorVector: undefined,
      SliceVector: [1, 2, 3, 4, 5],
      SpacingBetweenSlices: 4,
      ImagePositionPatient: [0, 0, 0],
    };
    const oblique = nmInstance({
      ...reconOverrides,
      ImageOrientationPatient: [0.70, 0.50, 0.51, -0.62, 0.20, 0.76],
    });
    const named = nmInstance({
      ...reconOverrides,
      SeriesDescription: 'Rest Short Axis',
      ImageOrientationPatient: [1, 0, 0, 0, 1, 0],
    });

    expect(handler().getDisplaySetsFromSeries([oblique])[0].nmCardiacShortAxis).toBe(true);
    expect(handler().getDisplaySetsFromSeries([named])[0].nmCardiacShortAxis).toBe(true);
  });

  it('reconstructs a gated short-axis set as a dynamic volume', () => {
    const gated = nmInstance({
      NumberOfFrames: 6,
      SeriesDescription: 'Rest Gated Short Axis',
      ImageType: ['ORIGINAL', 'PRIMARY', 'RECON GATED TOMO'],
      FrameIncrementPointer: undefined,
      EnergyWindowVector: undefined,
      DetectorVector: undefined,
      TimeSlotVector: [1, 1, 1, 2, 2, 2],
      SliceVector: [3, 1, 2, 3, 1, 2],
      SpacingBetweenSlices: 4,
      ImagePositionPatient: [0, 0, 0],
      ImageOrientationPatient: [0.7, 0.5, 0.51, -0.62, 0.2, 0.76],
    });
    const displaySets = handler().getDisplaySetsFromSeries([gated]);

    expect(displaySets).toHaveLength(1);
    expect(displaySets[0].isReconstructable).toBe(true);
    expect(displaySets[0].isDynamicVolume).toBe(true);
    expect(displaySets[0].volumeLoaderSchema).toBe('cornerstoneStreamingDynamicImageVolume');
    expect(displaySets[0].nmCardiacShortAxis).toBe(true);
    expect(displaySets[0].nmFrameNumbers).toEqual([2, 3, 1, 5, 6, 4]);
  });

  it('does not reconstruct a gated recon that is missing a slice, or a dynamic study', () => {
    const gated = nmInstance({
      ImageType: ['ORIGINAL', 'PRIMARY', 'RECON GATED TOMO'],
      FrameIncrementPointer: undefined,
      TimeSlotVector: [1, 1, 2, 2],
      SliceVector: [1, 2, 1, 3],
      SpacingBetweenSlices: 4,
      ImagePositionPatient: [0, 0, 0],
      ImageOrientationPatient: [1, 0, 0, 0, 1, 0],
    });
    const dynamic = nmInstance({
      ImageType: ['ORIGINAL', 'PRIMARY', 'DYNAMIC'],
    });

    expect(handler().getDisplaySetsFromSeries([gated])[0].isReconstructable).toBe(false);
    expect(
      handler()
        .getDisplaySetsFromSeries([dynamic])
        .every(displaySet => displaySet.isReconstructable === false)
    ).toBe(true);
  });

  it('does not claim instances of another SOP class', () => {
    const ct = {
      SOPClassUID: '1.2.840.10008.5.1.4.1.1.2',
      SOPInstanceUID: 'ct',
      NumberOfFrames: 1,
    };
    expect(handler().getDisplaySetsFromSeries([ct])).toEqual([]);
    expect(handler().sopClassUids).toEqual([NM_IMAGE_STORAGE_SOP_CLASS_UID]);
  });
});

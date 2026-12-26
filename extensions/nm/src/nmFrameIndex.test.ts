import { nmImageTypeValue3, planNmFramesets } from './nmFrameIndex';

const base = {
  SeriesDescription: 'Bone',
  NumberOfFrames: 4,
};

describe('nmImageTypeValue3', () => {
  it('accepts the DICOM and IHE spellings of gated reconstructed tomo', () => {
    expect(nmImageTypeValue3(['ORIGINAL', 'PRIMARY', 'RECON GATED TOMO'])).toBe('RECON GATED TOMO');
    expect(nmImageTypeValue3(['ORIGINAL', 'PRIMARY', 'GATED RECON TOMO'])).toBe('RECON GATED TOMO');
    expect(nmImageTypeValue3('ORIGINAL\\PRIMARY\\DYNAMIC.')).toBe('DYNAMIC');
  });
});

describe('planNmFramesets', () => {
  it('splits a static 2 energy by 2 detector object and keeps an all-frames set', () => {
    const plans = planNmFramesets({
      ...base,
      ImageType: ['ORIGINAL', 'PRIMARY', 'STATIC'],
      FrameIncrementPointer: ['00540010', '00540020'],
      EnergyWindowVector: [1, 1, 2, 2],
      DetectorVector: [1, 2, 1, 2],
      EnergyWindowInformationSequence: [
        { EnergyWindowName: 'Tc-99m' },
        { EnergyWindowLowerLimit: 90, EnergyWindowUpperLimit: 110 },
      ],
      DetectorInformationSequence: [
        { ViewCodeSequence: [{ CodeMeaning: 'Anterior' }] },
        { ViewCodeSequence: [{ CodeMeaning: 'Posterior' }] },
      ],
    });

    expect(plans).toHaveLength(5);
    expect(plans.filter(plan => !plan.allFrames).map(plan => plan.frameNumbers)).toEqual([
      [1],
      [2],
      [3],
      [4],
    ]);
    expect(plans[0].label).toBe('Bone · Tc-99m · Anterior');
    expect(plans[1].label).toBe('Bone · Tc-99m · Posterior');
    expect(plans[2].label).toBe('Bone · 90-110 keV · Anterior');
    expect(plans[4].label).toBe('Bone · All frames');
    expect(plans[4].frameNumbers).toBeUndefined();
  });

  it('uses the DICOM vector order when the frame increment pointer is absent', () => {
    const instance = {
      ...base,
      ImageType: ['ORIGINAL', 'PRIMARY', 'STATIC'],
      EnergyWindowVector: [1, 1, 2, 2],
      DetectorVector: [1, 2, 1, 2],
    };
    const withPointer = planNmFramesets({
      ...instance,
      FrameIncrementPointer: ['00540010', '00540020'],
    });
    expect(planNmFramesets(instance).map(plan => plan.frameNumbers)).toEqual(
      withPointer.map(plan => plan.frameNumbers)
    );
  });

  it('splits dynamic frames by detector and phase and keeps time slices in stored order', () => {
    // DICOM: Phase Vector (0054,0030), Time Slice Vector (0054,0100).
    // IHE Table 4.16-1 prints those two tag numbers swapped. Do not follow the print.
    const plans = planNmFramesets({
      SeriesDescription: 'GI bleed',
      NumberOfFrames: 8,
      ImageType: ['ORIGINAL', 'PRIMARY', 'DYNAMIC'],
      FrameIncrementPointer: ['00540010', '00540020', '00540030', '00540100'],
      EnergyWindowVector: [1, 1, 1, 1, 1, 1, 1, 1],
      DetectorVector: [1, 1, 2, 2, 1, 1, 2, 2],
      PhaseVector: [1, 1, 1, 1, 2, 2, 2, 2],
      TimeSliceVector: [1, 2, 1, 2, 1, 2, 1, 2],
      PhaseInformationSequence: [{ PhaseDescription: 'Flow' }, { PhaseDescription: 'Pool' }],
      DetectorInformationSequence: [
        { ViewCodeSequence: { CodeMeaning: 'Anterior' } },
        { ViewCodeSequence: { CodeMeaning: 'Posterior' } },
      ],
    });

    const framesets = plans.filter(plan => !plan.allFrames);
    expect(framesets.map(plan => plan.frameNumbers)).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ]);
    expect(framesets.map(plan => plan.label)).toEqual([
      'GI bleed · Energy 1 · Anterior · Flow',
      'GI bleed · Energy 1 · Posterior · Flow',
      'GI bleed · Energy 1 · Anterior · Pool',
      'GI bleed · Energy 1 · Posterior · Pool',
    ]);
  });

  it('does not split on the IHE-printed phase tag (0054,0100)', () => {
    const plans = planNmFramesets({
      SeriesDescription: 'Dynamic',
      NumberOfFrames: 4,
      ImageType: ['ORIGINAL', 'PRIMARY', 'DYNAMIC'],
      FrameIncrementPointer: ['00540010', '00540020', '00540100'],
      EnergyWindowVector: [1, 1, 1, 1],
      DetectorVector: [1, 1, 1, 1],
      TimeSliceVector: [1, 1, 2, 2],
    });

    expect(plans).toHaveLength(1);
    expect(plans[0].allFrames).toBe(false);
    expect(plans[0].frameNumbers).toEqual([1, 2, 3, 4]);
    expect(plans[0].warning).toBeUndefined();
  });

  it('keeps gated time slots inside one frameset per detector', () => {
    const plans = planNmFramesets({
      SeriesDescription: 'MUGA',
      NumberOfFrames: 4,
      ImageType: ['ORIGINAL', 'PRIMARY', 'GATED'],
      EnergyWindowVector: [1, 1, 1, 1],
      DetectorVector: [1, 1, 2, 2],
      TimeSlotVector: [1, 2, 1, 2],
    });

    expect(plans.filter(plan => !plan.allFrames).map(plan => plan.frameNumbers)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('keeps reconstructed tomo slices in one frameset for both image type spellings', () => {
    const slices = {
      SeriesDescription: 'SPECT',
      NumberOfFrames: 3,
      SliceVector: [1, 2, 3],
    };
    for (const value3 of ['RECON TOMO', 'RECON GATED TOMO', 'GATED RECON TOMO']) {
      const plans = planNmFramesets({
        ...slices,
        ImageType: ['ORIGINAL', 'PRIMARY', value3],
      });
      expect(plans).toHaveLength(1);
      expect(plans[0].frameNumbers).toEqual([1, 2, 3]);
      expect(plans[0].imageType).toBe(value3 === 'GATED RECON TOMO' ? 'RECON GATED TOMO' : value3);
      expect(plans[0].warning).toBeUndefined();
    }
  });

  it('prefers an energy window name over limits and the window number', () => {
    const plans = planNmFramesets({
      NumberOfFrames: 1,
      ImageType: ['ORIGINAL', 'PRIMARY', 'STATIC'],
      EnergyWindowVector: [2],
      DetectorVector: [1],
      EnergyWindowInformationSequence: [
        { EnergyWindowName: 'Scatter', EnergyWindowLowerLimit: 100, EnergyWindowUpperLimit: 120 },
        { EnergyWindowNumber: 2, EnergyWindowName: 'Photopeak' },
      ],
    });
    expect(plans).toHaveLength(1);
    expect(plans[0].label).toBe('Photopeak · Detector 1');
  });

  it('pairs whole-body view codes and leaves a detector number unpaired', () => {
    const plans = planNmFramesets({
      SeriesDescription: 'Bone',
      NumberOfFrames: 3,
      Rows: 1024,
      Columns: 256,
      ImageType: ['ORIGINAL', 'PRIMARY', 'WHOLE BODY'],
      EnergyWindowVector: [1, 1, 1],
      DetectorVector: [2, 1, 3],
      EnergyWindowInformationSequence: [{ EnergyWindowName: 'Tc-99m' }],
      DetectorInformationSequence: [
        { ViewCodeSequence: [{ CodeMeaning: 'Anterior' }] },
        { ViewCodeSequence: [{ CodeMeaning: 'Posterior' }] },
        {},
      ],
    });

    expect(plans.map(plan => plan.label)).toEqual([
      'Bone · Tc-99m · Posterior',
      'Bone · Tc-99m · Anterior',
      'Bone · Tc-99m · Detector 3',
      'Bone · All frames',
    ]);
    expect(plans.map(plan => plan.wholeBodySide)).toEqual([
      'posterior',
      'anterior',
      undefined,
      undefined,
    ]);
    expect(plans[0]).toMatchObject({ imageType: 'WHOLE BODY', columns: 256, rows: 1024 });
    expect(plans[2].viewCode).toBeUndefined();
  });

  it('labels a missing image type instead of guessing a split', () => {
    const plans = planNmFramesets({
      SeriesDescription: 'Unknown',
      NumberOfFrames: 2,
      EnergyWindowVector: [1, 2],
      DetectorVector: [1, 1],
    });
    expect(plans).toHaveLength(1);
    expect(plans[0].warning).toBe('unrecognized-image-type');
    expect(plans[0].frameNumbers).toBeUndefined();
    expect(plans[0].label).toBe('Unknown · NM image type not recognized');
  });

  it('does not invent frames when a vector length does not match', () => {
    const plans = planNmFramesets({
      SeriesDescription: 'Static',
      NumberOfFrames: 4,
      ImageType: ['ORIGINAL', 'PRIMARY', 'STATIC'],
      EnergyWindowVector: [1, 2],
      DetectorVector: [1, 1, 1, 1],
    });
    expect(plans).toHaveLength(1);
    expect(plans[0].warning).toBe('unusable-vectors');
    expect(plans[0].label).toBe('Static · NM index vectors unusable');
  });
});

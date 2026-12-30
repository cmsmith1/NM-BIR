import {
  isNmCardiacShortAxis,
  nmCardiacCameras,
  nmSharedCardiacParallelScale,
  NM_CARDIAC_LABELS,
} from './nmCardiacPlanes';

const axial = [1, 0, 0, 0, 1, 0];
// Short-axis plane tilted off the patient axes. Row is roughly left-right,
// column is roughly anterior-inferior, normal is the long axis.
const shortAxis = [0.70, 0.50, 0.51, -0.62, 0.20, 0.76];

function recon(overrides: Record<string, unknown> = {}) {
  return {
    ImageType: ['ORIGINAL', 'PRIMARY', 'RECON TOMO'],
    SeriesDescription: 'Rest recon',
    ImageOrientationPatient: axial,
    ...overrides,
  };
}

describe('isNmCardiacShortAxis', () => {
  it('rejects a patient-axial reconstructed volume', () => {
    expect(isNmCardiacShortAxis(recon())).toBe(false);
  });

  it('accepts an oblique acquisition plane', () => {
    expect(isNmCardiacShortAxis(recon({ ImageOrientationPatient: shortAxis }))).toBe(true);
  });

  it('accepts a named short-axis series even when the orientation is axial', () => {
    expect(isNmCardiacShortAxis(recon({ SeriesDescription: 'Rest Short Axis' }))).toBe(true);
    expect(
      isNmCardiacShortAxis(
        recon({
          DetectorInformationSequence: [{ ViewCodeSequence: [{ CodeMeaning: 'Short Axis' }] }],
        })
      )
    ).toBe(true);
  });

  it('does not treat a long-axis series name as short axis', () => {
    expect(isNmCardiacShortAxis(recon({ SeriesDescription: 'Vertical Long Axis' }))).toBe(false);
  });

  it('reads the detector orientation when the root orientation is absent', () => {
    expect(
      isNmCardiacShortAxis(
        recon({
          ImageOrientationPatient: undefined,
          DetectorInformationSequence: [{ ImageOrientationPatient: shortAxis }],
        })
      )
    ).toBe(true);
  });
});

describe('nmCardiacCameras', () => {
  it('builds three orthogonal cardiac cameras', () => {
    const cameras = nmCardiacCameras(shortAxis);
    expect(cameras).toBeDefined();
    const { shortAxis: sa, verticalLongAxis: vla, horizontalLongAxis: hla } = cameras!;

    const dot = (left: number[], right: number[]) =>
      left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
    expect(Math.abs(dot(sa.viewPlaneNormal, vla.viewPlaneNormal))).toBeLessThan(1e-6);
    expect(Math.abs(dot(sa.viewPlaneNormal, hla.viewPlaneNormal))).toBeLessThan(1e-6);
    expect(Math.abs(dot(vla.viewPlaneNormal, hla.viewPlaneNormal))).toBeLessThan(1e-6);
    expect(sa.viewUp[1]).toBeLessThan(0);
    expect(vla.viewUp[1]).toBeLessThan(0);
    expect(hla.viewUp[2]).toBeLessThan(0.2);
  });

  it('keeps the IHE plane labels', () => {
    expect(NM_CARDIAC_LABELS.shortAxis).toBe('Short axis, apex to base');
    expect(NM_CARDIAC_LABELS.verticalLongAxis).toBe('Vertical long axis, septal to lateral');
    expect(NM_CARDIAC_LABELS.horizontalLongAxis).toBe('Horizontal long axis, inferior to anterior');
  });

  it('rejects a degenerate orientation', () => {
    expect(nmCardiacCameras([0, 0, 0, 0, 0, 0])).toBeUndefined();
  });
});

describe('nmSharedCardiacParallelScale', () => {
  it('uses the least zoomed fitted scale so the three planes match', () => {
    expect(nmSharedCardiacParallelScale([284, 127, 283])).toBe(284);
  });

  it('ignores missing or invalid scales', () => {
    expect(nmSharedCardiacParallelScale([Number.NaN, 0, -4])).toBeUndefined();
    expect(nmSharedCardiacParallelScale([Number.NaN, 190])).toBe(190);
  });
});

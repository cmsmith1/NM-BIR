import { isNmZoomPreset, NM_ZOOM_PRESETS, nmZoomLabel } from './nmZoom';

describe('NM zoom presets', () => {
  it('offers the shared display factors', () => {
    expect([...NM_ZOOM_PRESETS]).toEqual([1, 1.5, 2, 2.5, 3]);
  });

  it('accepts only those factors', () => {
    expect(isNmZoomPreset(2)).toBe(true);
    expect(isNmZoomPreset('1.5')).toBe(true);
    expect(isNmZoomPreset(4)).toBe(false);
    expect(isNmZoomPreset(0)).toBe(false);
  });

  it('labels a preset as a zoom factor', () => {
    expect(nmZoomLabel(2.5)).toBe('2.5×');
  });
});

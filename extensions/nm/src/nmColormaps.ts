/**
 * Colormaps the Nuclear Medicine mode offers.
 * A site replaces customization `nm.colormaps` with its own list.
 * Names are Cornerstone colormap names already registered by OHIF.
 * They are not claimed to be an SNM standard palette.
 */
export const NM_COLORMAPS_CUSTOMIZATION = 'nm.colormaps';

export type NmColormap = { name: string; label: string };

export const defaultNmColormaps: NmColormap[] = [
  { name: 'Grayscale', label: 'Grayscale' },
  { name: 'hot_iron', label: 'Hot Iron' },
  { name: 'red_hot', label: 'Red Hot' },
  { name: 'perfusion', label: 'Perfusion' },
];

export function nmColormapList(value: unknown): NmColormap[] {
  if (!Array.isArray(value)) {
    return defaultNmColormaps;
  }
  const list = value.filter(
    (item): item is NmColormap =>
      !!item &&
      typeof item === 'object' &&
      typeof item.name === 'string' &&
      item.name.trim().length > 0 &&
      typeof item.label === 'string' &&
      item.label.trim().length > 0
  );
  return list.length > 0 ? list : defaultNmColormaps;
}

export function isGrayscaleColormap(name: string | undefined): boolean {
  return !name || name === 'Grayscale';
}

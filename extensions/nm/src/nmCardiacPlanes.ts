/**
 * Cardiac short-axis, vertical long-axis, and horizontal long-axis planes.
 *
 * IHE RAD TF-2 4.16.4.2.2.3.2.7 starts from a short-axis set and generates
 * the two long-axis sets. The short-axis plane is the acquisition plane.
 * Vertical long axis is septal to lateral. Horizontal long axis is inferior
 * to anterior. Patient-axial reconstructed tomo stays on the ordinary
 * axial, sagittal, and coronal layout.
 */

export type NmPoint3 = [number, number, number];

export type NmCamera = {
  viewPlaneNormal: NmPoint3;
  viewUp: NmPoint3;
};

export type NmCardiacCameras = {
  shortAxis: NmCamera;
  verticalLongAxis: NmCamera;
  horizontalLongAxis: NmCamera;
};

export const NM_CARDIAC_LABELS = {
  shortAxis: 'Short axis, apex to base',
  verticalLongAxis: 'Vertical long axis, septal to lateral',
  horizontalLongAxis: 'Horizontal long axis, inferior to anterior',
} as const;

const ANTERIOR: NmPoint3 = [0, -1, 0];
const SUPERIOR: NmPoint3 = [0, 0, 1];
const OBLIQUE_LIMIT = 0.9;

type Instance = Record<string, unknown>;

function asArray(value: unknown): unknown[] {
  if (value == null) {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'string' && value.includes('\\')) {
    return value.split('\\');
  }
  return [value];
}

function orientationOf(value: unknown): number[] | undefined {
  const numbers = asArray(value).map(item => Number(item));
  if (numbers.length < 6 || numbers.slice(0, 6).some(item => !Number.isFinite(item))) {
    return undefined;
  }
  const orientation = numbers.slice(0, 6);
  if (orientation.every(item => item === 0)) {
    return undefined;
  }
  return orientation;
}

function detectorOrientation(instance: Instance): number[] | undefined {
  const items = asArray(instance.DetectorInformationSequence).filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object'
  );
  return orientationOf(items[0]?.ImageOrientationPatient);
}

export function nmCardiacOrientation(instance: Instance): number[] | undefined {
  return orientationOf(instance.ImageOrientationPatient) ?? detectorOrientation(instance);
}

function codeMeaning(sequence: unknown): string | undefined {
  const item = asArray(sequence).find(
    (entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object'
  );
  const meaning = item?.CodeMeaning;
  return typeof meaning === 'string' && meaning.trim() ? meaning.trim() : undefined;
}

function textIndicatesShortAxis(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  const text = value.trim().toLowerCase();
  if (!text || text.includes('long')) {
    return false;
  }
  return /\bshort[\s-]?axis\b/.test(text) || /\bsax\b/.test(text);
}

function viewIndicatesShortAxis(instance: Instance): boolean {
  if (textIndicatesShortAxis(codeMeaning(instance.ViewCodeSequence))) {
    return true;
  }
  const detectors = asArray(instance.DetectorInformationSequence).filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object'
  );
  return detectors.some(item => textIndicatesShortAxis(codeMeaning(item.ViewCodeSequence)));
}

function dot(left: NmPoint3, right: NmPoint3): number {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}

function cross(left: NmPoint3, right: NmPoint3): NmPoint3 {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
}

function length(vector: NmPoint3): number {
  return Math.hypot(vector[0], vector[1], vector[2]);
}

function normalize(vector: NmPoint3): NmPoint3 | undefined {
  const size = length(vector);
  if (!Number.isFinite(size) || size < 1e-6) {
    return undefined;
  }
  return [vector[0] / size, vector[1] / size, vector[2] / size];
}

function negate(vector: NmPoint3): NmPoint3 {
  return [-vector[0], -vector[1], -vector[2]];
}

function projectOntoPlane(vector: NmPoint3, normal: NmPoint3): NmPoint3 | undefined {
  const scale = dot(vector, normal);
  return normalize([
    vector[0] - normal[0] * scale,
    vector[1] - normal[1] * scale,
    vector[2] - normal[2] * scale,
  ]);
}

function basisOf(orientation: number[]): { row: NmPoint3; col: NmPoint3; normal: NmPoint3 } | undefined {
  const row = normalize([orientation[0], orientation[1], orientation[2]]);
  const col = normalize([orientation[3], orientation[4], orientation[5]]);
  if (!row || !col) {
    return undefined;
  }
  const normal = normalize(cross(row, col));
  if (!normal) {
    return undefined;
  }
  return { row, col, normal };
}

function isOblique(normal: NmPoint3): boolean {
  return Math.max(Math.abs(normal[0]), Math.abs(normal[1]), Math.abs(normal[2])) < OBLIQUE_LIMIT;
}

/**
 * True when a reconstructable RECON TOMO frameset is a short-axis set.
 * A named short-axis view or series is accepted even when the stored
 * orientation is patient-axial. An oblique acquisition plane is treated as
 * short axis. Patient-axial, sagittal, and coronal volumes are not.
 */
export function isNmCardiacShortAxis(instance: Instance): boolean {
  const orientation = nmCardiacOrientation(instance);
  if (!orientation) {
    return false;
  }
  const basis = basisOf(orientation);
  if (!basis) {
    return false;
  }
  if (viewIndicatesShortAxis(instance) || textIndicatesShortAxis(instance.SeriesDescription)) {
    return true;
  }
  return isOblique(basis.normal);
}

function apexDirection(normal: NmPoint3): NmPoint3 {
  // The apex sits inferior to the base. When the long axis is nearly
  // horizontal, the more anterior end is treated as the apex.
  if (Math.abs(normal[2]) >= 0.2) {
    return normal[2] < 0 ? normal : negate(normal);
  }
  return normal[1] < 0 ? normal : negate(normal);
}

function viewUpInPlane(preferred: NmPoint3, normal: NmPoint3, fallback: NmPoint3): NmPoint3 {
  return projectOntoPlane(preferred, normal) ?? projectOntoPlane(fallback, normal) ?? fallback;
}

/**
 * Cameras for the three cardiac planes of one short-axis orientation.
 * Short axis looks from apex toward base, anterior up. Vertical long axis
 * looks from septum toward lateral wall, anterior up, apex on the left.
 * Horizontal long axis looks from inferior toward anterior, apex up.
 */
export function nmCardiacCameras(orientation: number[]): NmCardiacCameras | undefined {
  const basis = basisOf(orientation);
  if (!basis) {
    return undefined;
  }
  const apex = apexDirection(basis.normal);
  const base = negate(apex);
  const shortUp = viewUpInPlane(ANTERIOR, apex, SUPERIOR);
  const septalToLateral = normalize(cross(apex, shortUp));
  if (!septalToLateral) {
    return undefined;
  }
  const inferiorToAnterior = normalize(cross(septalToLateral, apex));
  if (!inferiorToAnterior) {
    return undefined;
  }

  return {
    shortAxis: {
      viewPlaneNormal: apex,
      viewUp: shortUp,
    },
    verticalLongAxis: {
      viewPlaneNormal: septalToLateral,
      viewUp: shortUp,
    },
    horizontalLongAxis: {
      viewPlaneNormal: inferiorToAnterior,
      viewUp: apex,
    },
  };
}

export function nmCardiacCamerasForInstance(instance: Instance): NmCardiacCameras | undefined {
  const orientation = nmCardiacOrientation(instance);
  return orientation ? nmCardiacCameras(orientation) : undefined;
}

/**
 * One display scale for the three cardiac planes. Each viewport fits its own
 * plane, so the short stack direction can zoom one plane in. The largest
 * fitted scale keeps the whole volume visible and makes the heart the same
 * size in SA, VLA, and HLA.
 */
export function nmSharedCardiacParallelScale(scales: number[]): number | undefined {
  const usable = scales.filter(scale => Number.isFinite(scale) && scale > 0);
  if (!usable.length) {
    return undefined;
  }
  return Math.max(...usable);
}

/**
 * Slice position for one NM RECON TOMO frame.
 *
 * Cornerstone's combineFrameInstance steps SpacingBetweenSlices by the stored
 * frame number. NM stores the slice number in the Slice Vector, and that
 * number is not the frame number when the frames are not in slice order.
 * Slice 1 lies on the detector origin. Each later slice steps along the
 * cross product of the row and column direction cosines.
 *
 * RECON GATED TOMO uses the same slice placement. Other image types are
 * rejected. A single reconstructable frameset that mixes detectors or time
 * slots is rejected: those axes are not one volume.
 */

import { nmImageTypeValue3 } from './nmFrameIndex';

export type NmPoint3 = [number, number, number];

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

function point3(value: unknown): NmPoint3 | undefined {
  const numbers = asArray(value).map(item => Number(item));
  if (numbers.length < 3 || numbers.slice(0, 3).some(item => !Number.isFinite(item))) {
    return undefined;
  }
  return [numbers[0], numbers[1], numbers[2]];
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

function sliceVector(instance: Instance): number[] | undefined {
  const numbers = asArray(instance.SliceVector).map(item => Number(item));
  if (!numbers.length || numbers.some(item => !Number.isFinite(item))) {
    return undefined;
  }
  const frameCount = Number(instance.NumberOfFrames);
  if (Number.isInteger(frameCount) && frameCount > 0 && numbers.length !== frameCount) {
    return undefined;
  }
  return numbers;
}

function detectorItem(
  instance: Instance,
  frameNumber: number
): Record<string, unknown> | undefined {
  const items = asArray(instance.DetectorInformationSequence).filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object'
  );
  if (!items.length) {
    return undefined;
  }
  const detectorNumbers = asArray(instance.DetectorVector).map(item => Number(item));
  const detectorNumber = detectorNumbers[frameNumber - 1];
  if (Number.isFinite(detectorNumber) && detectorNumber >= 1) {
    return items[detectorNumber - 1] ?? items[0];
  }
  return items[0];
}

function originAndOrientation(
  instance: Instance,
  frameNumber: number
): { origin: NmPoint3; orientation: number[] } | undefined {
  const detector = detectorItem(instance, frameNumber);
  // Cornerstone may already write a per-frame ImagePositionPatient by stepping
  // SpacingBetweenSlices from the detector origin. Slice placement starts from
  // that detector origin, so the frame position is not used when the detector
  // supplies one. Using the stepped frame position would count the spacing twice.
  const origin = point3(detector?.ImagePositionPatient) ?? point3(instance.ImagePositionPatient);
  const orientation =
    orientationOf(instance.ImageOrientationPatient) ??
    orientationOf(detector?.ImageOrientationPatient);
  if (!origin || !orientation) {
    return undefined;
  }
  return { origin, orientation };
}

function normalOf(orientation: number[]): NmPoint3 {
  const row = orientation.slice(0, 3);
  const column = orientation.slice(3, 6);
  return [
    row[1] * column[2] - row[2] * column[1],
    row[2] * column[0] - row[0] * column[2],
    row[0] * column[1] - row[1] * column[0],
  ];
}

function oneAxis(instance: Instance, keyword: string, frameNumbers: number[]): boolean {
  const values = asArray(instance[keyword]);
  if (!values.length) {
    return true;
  }
  const used = frameNumbers
    .map(frameNumber => Number(values[frameNumber - 1]))
    .filter(value => Number.isFinite(value));
  return new Set(used).size <= 1;
}

/**
 * Image position of one 1-based frame. Undefined unless the instance is
 * RECON TOMO or RECON GATED TOMO and this frame has a slice number, spacing,
 * and a detector plane. The same slice number lands on the same position in
 * every time slot.
 */
export function nmReconTomoSlicePosition(
  instance: Instance,
  frameNumber: number
): NmPoint3 | undefined {
  const imageType = nmImageTypeValue3(instance.ImageType);
  if (imageType !== 'RECON TOMO' && imageType !== 'RECON GATED TOMO') {
    return undefined;
  }
  if (!Number.isInteger(frameNumber) || frameNumber < 1) {
    return undefined;
  }
  const slices = sliceVector(instance);
  const spacing = Number(instance.SpacingBetweenSlices);
  if (!slices || frameNumber > slices.length || !Number.isFinite(spacing) || spacing === 0) {
    return undefined;
  }
  const plane = originAndOrientation(instance, frameNumber);
  if (!plane) {
    return undefined;
  }
  const sliceNumber = slices[frameNumber - 1];
  const distance = (sliceNumber - 1) * spacing;
  const normal = normalOf(plane.orientation);
  return [
    plane.origin[0] + normal[0] * distance,
    plane.origin[1] + normal[1] * distance,
    plane.origin[2] + normal[2] * distance,
  ];
}

/**
 * Frame numbers sorted by slice number. Undefined when the frames are not one
 * reconstructable RECON TOMO volume.
 */
export function orderNmReconTomoFrames(
  instance: Instance,
  frameNumbers: number[]
): number[] | undefined {
  if (!frameNumbers || frameNumbers.length < 2) {
    return undefined;
  }
  if (
    !oneAxis(instance, 'DetectorVector', frameNumbers) ||
    !oneAxis(instance, 'TimeSlotVector', frameNumbers)
  ) {
    return undefined;
  }
  const slices = sliceVector(instance);
  if (!slices) {
    return undefined;
  }
  const ranked = [];
  for (const frameNumber of frameNumbers) {
    const position = nmReconTomoSlicePosition(instance, frameNumber);
    if (!position) {
      return undefined;
    }
    ranked.push({ frameNumber, sliceNumber: slices[frameNumber - 1] });
  }
  ranked.sort(
    (left, right) => left.sliceNumber - right.sliceNumber || left.frameNumber - right.frameNumber
  );
  return ranked.map(item => item.frameNumber);
}

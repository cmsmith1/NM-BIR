/**
 * Time-slot groups for a reconstructed gated tomo.
 *
 * Each time slot is one short-axis (or other recon) volume. The slots share
 * slice positions, so the set can load as a 4D volume and cine through the
 * cardiac cycle. A frameset that mixes detectors, drops a slice, or has only
 * one time slot is not a gated cine volume.
 */

import { nmImageTypeValue3 } from './nmFrameIndex';
import { nmReconTomoSlicePosition } from './nmSliceGeometry';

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

function numbersOf(value: unknown): number[] | undefined {
  const numbers = asArray(value).map(item => Number(item));
  if (!numbers.length || numbers.some(item => !Number.isFinite(item))) {
    return undefined;
  }
  return numbers;
}

function oneValue(instance: Instance, keyword: string, frameNumbers: number[]): boolean {
  const values = numbersOf(instance[keyword]);
  if (!values) {
    return true;
  }
  const used = frameNumbers
    .map(frameNumber => values[frameNumber - 1])
    .filter(value => Number.isFinite(value));
  return new Set(used).size <= 1;
}

/**
 * Frame numbers for each time slot, slices in slice-number order.
 * Undefined unless every time slot is the same reconstructable volume.
 */
export function nmGatedReconFrameGroups(
  instance: Instance,
  frameNumbers: number[]
): number[][] | undefined {
  if (nmImageTypeValue3(instance.ImageType) !== 'RECON GATED TOMO') {
    return undefined;
  }
  if (!frameNumbers || frameNumbers.length < 4) {
    return undefined;
  }
  if (
    !oneValue(instance, 'DetectorVector', frameNumbers) ||
    !oneValue(instance, 'EnergyWindowVector', frameNumbers)
  ) {
    return undefined;
  }

  const frameCount = Number(instance.NumberOfFrames);
  const slots = numbersOf(instance.TimeSlotVector);
  const slices = numbersOf(instance.SliceVector);
  if (
    !slots ||
    !slices ||
    (Number.isInteger(frameCount) && (slots.length !== frameCount || slices.length !== frameCount))
  ) {
    return undefined;
  }

  const groups = new Map<number, { frameNumber: number; sliceNumber: number }[]>();
  for (const frameNumber of frameNumbers) {
    const slot = slots[frameNumber - 1];
    const sliceNumber = slices[frameNumber - 1];
    if (!Number.isFinite(slot) || !Number.isFinite(sliceNumber)) {
      return undefined;
    }
    if (!nmReconTomoSlicePosition(instance, frameNumber)) {
      return undefined;
    }
    const group = groups.get(slot) ?? [];
    group.push({ frameNumber, sliceNumber });
    groups.set(slot, group);
  }

  if (groups.size < 2) {
    return undefined;
  }

  const orderedSlots = [...groups.keys()].sort((left, right) => left - right);
  const firstSlices = groups
    .get(orderedSlots[0])!
    .map(item => item.sliceNumber)
    .sort((left, right) => left - right);
  if (firstSlices.length < 2 || new Set(firstSlices).size !== firstSlices.length) {
    return undefined;
  }

  const result: number[][] = [];
  for (const slot of orderedSlots) {
    const group = groups.get(slot)!;
    const sliceNumbers = group.map(item => item.sliceNumber).sort((left, right) => left - right);
    if (
      sliceNumbers.length !== firstSlices.length ||
      sliceNumbers.some((sliceNumber, index) => sliceNumber !== firstSlices[index])
    ) {
      return undefined;
    }
    group.sort(
      (left, right) => left.sliceNumber - right.sliceNumber || left.frameNumber - right.frameNumber
    );
    result.push(group.map(item => item.frameNumber));
  }
  return result;
}

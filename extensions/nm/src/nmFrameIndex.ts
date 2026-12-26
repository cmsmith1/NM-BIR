/**
 * Split one NM multi-frame instance into framesets.
 *
 * Phase 1 groups on energy window, detector, and phase. Time slice, time slot,
 * rotation, angle, and slice stay inside the frameset, in stored order.
 *
 * IHE RAD TF-2 Table 4.16-1 prints Phase as (0054,0100) and Time Slice as
 * (0054,0030). DICOM PS3.3 C.8.4.8 has those numbers the other way around:
 * Phase Vector is (0054,0030) and Time Slice Vector is (0054,0100). The names
 * in the IHE table follow DICOM. This module follows the DICOM tags.
 * (0054,0100) is not a split key.
 */

import { nmWholeBodySide, type NmWholeBodySide } from './nmWholeBody';

export const NM_IMAGE_STORAGE_SOP_CLASS_UID = '1.2.840.10008.5.1.4.1.1.20';

const ENERGY = '00540010';
const DETECTOR = '00540020';
const PHASE = '00540030';

const SPLIT_TAGS = [ENERGY, DETECTOR, PHASE];

/** DICOM C.8.4.8 order, used only when Frame Increment Pointer is absent. */
const FALLBACK_POINTER: Record<string, string[]> = {
  STATIC: [ENERGY, DETECTOR],
  'WHOLE BODY': [ENERGY, DETECTOR],
  DYNAMIC: [ENERGY, DETECTOR, PHASE, '00540100'],
  GATED: [ENERGY, DETECTOR, '00540060', '00540070'],
  TOMO: [ENERGY, DETECTOR, '00540050', '00540090'],
  'GATED TOMO': [ENERGY, DETECTOR, '00540050', '00540060', '00540070', '00540090'],
  'RECON TOMO': ['00540080'],
  'RECON GATED TOMO': ['00540060', '00540070', '00540080'],
};

const VECTOR_KEYWORD: Record<string, string> = {
  [ENERGY]: 'EnergyWindowVector',
  [DETECTOR]: 'DetectorVector',
  [PHASE]: 'PhaseVector',
};

export type NmVectorWarning = 'unrecognized-image-type' | 'unusable-vectors';

export type NmFramesetPlan = {
  /** 1-based frame numbers in stored order. Omit to load every frame. */
  frameNumbers?: number[];
  label: string;
  allFrames: boolean;
  warning?: NmVectorWarning;
  imageType?: string;
  /** View Code Sequence CodeMeaning for this frameset's detector, when present. */
  viewCode?: string;
  /** Set only for a WHOLE BODY frameset whose view code is anterior or posterior. */
  wholeBodySide?: NmWholeBodySide;
  columns?: number;
  rows?: number;
};

type Instance = Record<string, unknown>;

function asArray(value: unknown): unknown[] {
  if (value == null) return [];
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'string' && value.includes('\\')) {
    return value.split('\\');
  }
  return [value];
}

function normalizeTag(value: unknown): string | undefined {
  const hex = String(value ?? '')
    .replace(/[^0-9a-fA-F]/g, '')
    .toUpperCase();
  return hex.length === 8 ? hex : undefined;
}

export function nmImageTypeValue3(imageType: unknown): string | undefined {
  let parts: string[] = [];
  if (Array.isArray(imageType)) {
    parts = imageType.map(part => String(part));
  } else if (typeof imageType === 'string' && imageType.length) {
    parts = imageType.split('\\');
  }
  const raw = parts[2];
  if (!raw) {
    return undefined;
  }
  const normalized = raw.trim().replace(/\.$/, '').replace(/\s+/g, ' ').toUpperCase();
  if (normalized === 'GATED RECON TOMO') {
    return 'RECON GATED TOMO';
  }
  return normalized;
}

export function parseFrameIncrementPointer(value: unknown): string[] | undefined {
  if (value == null || value === '') {
    return undefined;
  }
  const tags = asArray(value)
    .map(normalizeTag)
    .filter((tag): tag is string => Boolean(tag));
  return tags.length ? tags : undefined;
}

function seriesDescriptionOf(instance: Instance): string {
  return typeof instance.SeriesDescription === 'string' ? instance.SeriesDescription.trim() : '';
}

function withSeries(seriesDescription: string, rest: string): string {
  return seriesDescription ? `${seriesDescription} · ${rest}` : rest;
}

function numberOfFrames(instance: Instance): number {
  const count = Number(instance.NumberOfFrames);
  return Number.isInteger(count) && count > 0 ? count : 1;
}

function vectorNumbers(instance: Instance, tag: string): number[] | undefined {
  const keyword = VECTOR_KEYWORD[tag];
  const values = asArray(instance[keyword]);
  if (!values.length) {
    return undefined;
  }
  const numbers = values.map(value => Number(value));
  if (numbers.some(value => !Number.isFinite(value))) {
    return undefined;
  }
  return numbers;
}

function sequenceItem(sequence: unknown, index: number): Record<string, unknown> | undefined {
  const items = asArray(sequence).filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object'
  );
  const numbered = items.find(item => Number(item.ItemNumber ?? item.Number) === index);
  return (numbered ?? items[index - 1]) as Record<string, unknown> | undefined;
}

function codeMeaning(sequence: unknown): string | undefined {
  const item = asArray(sequence).find(
    (entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object'
  ) as Record<string, unknown> | undefined;
  const meaning = item?.CodeMeaning;
  return typeof meaning === 'string' && meaning.trim() ? meaning.trim() : undefined;
}

function energyLabel(instance: Instance, value: number): string {
  const items = asArray(instance.EnergyWindowInformationSequence).filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object'
  );
  const item = items.find(entry => Number(entry.EnergyWindowNumber) === value) ?? items[value - 1];
  const name = item?.EnergyWindowName;
  if (typeof name === 'string' && name.trim()) {
    return name.trim();
  }
  const range =
    asArray(item?.EnergyWindowRangeSequence).find(
      (entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object'
    ) ?? item;
  const lower = range?.EnergyWindowLowerLimit;
  const upper = range?.EnergyWindowUpperLimit;
  if (lower != null && upper != null) {
    return `${lower}-${upper} keV`;
  }
  return `Energy ${value}`;
}

function detectorViewCode(instance: Instance, value: number): string | undefined {
  const item = sequenceItem(instance.DetectorInformationSequence, value);
  return codeMeaning(item?.ViewCodeSequence);
}

function detectorLabel(instance: Instance, value: number): string {
  return detectorViewCode(instance, value) ?? `Detector ${value}`;
}

function matrixOf(instance: Instance): { columns?: number; rows?: number } {
  const columns = Number(instance.Columns);
  const rows = Number(instance.Rows);
  return {
    columns: Number.isFinite(columns) && columns > 0 ? columns : undefined,
    rows: Number.isFinite(rows) && rows > 0 ? rows : undefined,
  };
}

function phaseLabel(instance: Instance, value: number): string {
  const items = asArray(instance.PhaseInformationSequence).filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object'
  );
  const item = items[value - 1];
  const description = item?.PhaseDescription;
  if (typeof description === 'string' && description.trim()) {
    return description.trim();
  }
  return `Phase ${value}`;
}

function partLabel(instance: Instance, tag: string, value: number): string {
  if (tag === ENERGY) {
    return energyLabel(instance, value);
  }
  if (tag === DETECTOR) {
    return detectorLabel(instance, value);
  }
  return phaseLabel(instance, value);
}

/**
 * Plans the display sets for one NM instance.
 * A single frameset is returned as-is. Two or more framesets also get an
 * all-frames entry so the whole object can still be selected.
 */
export function planNmFramesets(instance: Instance): NmFramesetPlan[] {
  const seriesDescription = seriesDescriptionOf(instance);
  const frameCount = numberOfFrames(instance);
  const imageType = nmImageTypeValue3(instance.ImageType);
  const declaredPointer = parseFrameIncrementPointer(instance.FrameIncrementPointer);
  const recognized = imageType
    ? Object.prototype.hasOwnProperty.call(FALLBACK_POINTER, imageType)
    : false;

  const whole = (warning?: NmVectorWarning): NmFramesetPlan[] => [
    {
      label: warning
        ? withSeries(
            seriesDescription,
            warning === 'unusable-vectors'
              ? 'NM index vectors unusable'
              : 'NM image type not recognized'
          )
        : seriesDescription || 'NM',
      allFrames: true,
      warning,
    },
  ];

  if (!declaredPointer && !recognized) {
    return whole('unrecognized-image-type');
  }

  const pointer = declaredPointer ?? (imageType ? FALLBACK_POINTER[imageType] : undefined) ?? [];
  const splitTags = SPLIT_TAGS.filter(tag => pointer.includes(tag));

  if (!splitTags.length) {
    return [
      {
        frameNumbers: Array.from({ length: frameCount }, (_, index) => index + 1),
        label: seriesDescription || imageType || 'NM',
        allFrames: false,
        imageType,
        ...matrixOf(instance),
      },
    ];
  }

  const vectors = new Map<string, number[]>();
  for (const tag of splitTags) {
    const values = vectorNumbers(instance, tag);
    if (!values || values.length !== frameCount) {
      return whole('unusable-vectors');
    }
    vectors.set(tag, values);
  }

  const groups = new Map<string, { key: number[]; frameNumbers: number[] }>();
  for (let index = 0; index < frameCount; index++) {
    const key = splitTags.map(tag => vectors.get(tag)[index]);
    const id = key.join('|');
    let group = groups.get(id);
    if (!group) {
      group = { key, frameNumbers: [] };
      groups.set(id, group);
    }
    group.frameNumbers.push(index + 1);
  }

  const matrix = matrixOf(instance);
  // Map insertion order is the order each frameset’s first frame is stored.
  const framesets: NmFramesetPlan[] = Array.from(groups.values()).map(group => {
    const detectorIndex = splitTags.indexOf(DETECTOR);
    const detectorNumber = detectorIndex >= 0 ? group.key[detectorIndex] : undefined;
    const viewCode =
      detectorNumber == null ? undefined : detectorViewCode(instance, detectorNumber);
    return {
      frameNumbers: group.frameNumbers,
      label: withSeries(
        seriesDescription,
        splitTags.map((tag, index) => partLabel(instance, tag, group.key[index])).join(' · ')
      ),
      allFrames: false,
      imageType,
      viewCode,
      wholeBodySide: imageType === 'WHOLE BODY' ? nmWholeBodySide(viewCode) : undefined,
      ...matrix,
    };
  });

  if (framesets.length > 1) {
    framesets.push({
      label: withSeries(seriesDescription, 'All frames'),
      allFrames: true,
    });
  }

  return framesets;
}

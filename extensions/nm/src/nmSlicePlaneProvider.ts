/**
 * Overrides imagePlaneModule for NM RECON TOMO frames. Other queries and
 * other image types fall through to the OHIF provider.
 *
 * The re-entry flag lets this provider read the ordinary plane module and
 * replace only the position. Without it, the lookup would call this provider
 * again.
 */

import { metaData } from '@cornerstonejs/core';
import { nmReconTomoSlicePosition } from './nmSliceGeometry';

let applying = false;

function frameNumberOf(instance: { frameNumber?: unknown }, imageId: string): number {
  const fromInstance = Number(instance?.frameNumber);
  if (Number.isInteger(fromInstance) && fromInstance > 0) {
    return fromInstance;
  }
  const match = /[?&]frame=(\d+)/.exec(imageId);
  const fromId = match ? Number(match[1]) : 1;
  return Number.isInteger(fromId) && fromId > 0 ? fromId : 1;
}

export function nmSlicePlaneModule(type: string, imageId: string) {
  if (type !== 'imagePlaneModule' || applying || typeof imageId !== 'string') {
    return undefined;
  }
  applying = true;
  try {
    const instance = metaData.get('instance', imageId) as
      | (Record<string, unknown> & { frameNumber?: unknown })
      | undefined;
    if (!instance) {
      return undefined;
    }
    const position = nmReconTomoSlicePosition(instance, frameNumberOf(instance, imageId));
    if (!position) {
      return undefined;
    }
    const plane = metaData.get('imagePlaneModule', imageId) as Record<string, unknown> | undefined;
    if (!plane) {
      return undefined;
    }
    const spacing = Number(instance.SpacingBetweenSlices);
    return {
      ...plane,
      imagePositionPatient: [...position],
      spacingBetweenSlices: Number.isFinite(spacing) ? spacing : plane.spacingBetweenSlices,
    };
  } finally {
    applying = false;
  }
}

metaData.addProvider(nmSlicePlaneModule, 11000);

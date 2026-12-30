import { makeImageSetDisplaySet } from '@ohif/extension-default/src/displaySetSplitting/makeImageSetDisplaySet';
import { SOPClassHandlerId, SOPClassHandlerName } from './id';
import { NM_IMAGE_STORAGE_SOP_CLASS_UID, planNmFramesets } from './nmFrameIndex';
import { isNmCardiacShortAxis } from './nmCardiacPlanes';
import { nmGatedReconFrameGroups } from './nmGatedRecon';
import { orderNmReconTomoFrames } from './nmSliceGeometry';

const DYNAMIC_VOLUME_LOADER_SCHEME = 'cornerstoneStreamingDynamicImageVolume';

let appContext = {};

/**
 * One NM instance can become several display sets. The factory asks the data
 * source for image ids before `nmFrameNumbers` exists, so the study-browser
 * thumbnail may come from the full frame list. The viewport asks again later,
 * after the attribute is set, and that load uses the frameset.
 */
function displaySetForPlan(instance, plan) {
  const displaySet = makeImageSetDisplaySet([instance], appContext, {
    isReconstructable: false,
  });
  const gatedGroups =
    !plan.allFrames && plan.imageType === 'RECON GATED TOMO' && plan.frameNumbers
      ? nmGatedReconFrameGroups(instance, plan.frameNumbers)
      : undefined;
  const sliceOrder =
    !plan.allFrames && plan.imageType === 'RECON TOMO' && plan.frameNumbers
      ? orderNmReconTomoFrames(instance, plan.frameNumbers)
      : undefined;
  const frameNumbers = gatedGroups?.flat() ?? sliceOrder ?? plan.frameNumbers;
  const frameCount = frameNumbers?.length ?? (Number(instance.NumberOfFrames) || 1);
  const reconstructable = Boolean(sliceOrder || gatedGroups);
  const attributes: Record<string, unknown> = {
    SOPClassHandlerId,
    SeriesDescription: plan.label,
    label: plan.label,
    numImageFrames: frameCount,
    isReconstructable: reconstructable,
    countIcon: undefined,
  };
  if (gatedGroups) {
    // Cine on a volume viewport plays time slots only for a dynamic volume.
    // The loader regroups the frames by Time Slot Vector.
    attributes.isDynamicVolume = true;
    attributes.volumeLoaderSchema = DYNAMIC_VOLUME_LOADER_SCHEME;
    if (!displaySet.dynamicVolumeInfo || displaySet.dynamicVolumeInfo.timePoints?.length < 2) {
      attributes.dynamicVolumeInfo = {
        isDynamicVolume: true,
        splittingTag: 'TimeSlotVector',
        timePoints: gatedGroups.map(() => []),
      };
    }
  }
  if (frameNumbers) {
    attributes.nmFrameNumbers = frameNumbers;
  }
  if (plan.imageType) {
    attributes.nmImageType = plan.imageType;
  }
  if (plan.viewCode) {
    attributes.nmViewCode = plan.viewCode;
  }
  if (plan.wholeBodySide) {
    attributes.nmWholeBodySide = plan.wholeBodySide;
  }
  if (plan.columns) {
    attributes.nmColumns = plan.columns;
  }
  if (plan.rows) {
    attributes.nmRows = plan.rows;
  }
  if (reconstructable && isNmCardiacShortAxis(instance)) {
    attributes.nmCardiacShortAxis = true;
  }
  displaySet.setAttributes(attributes);
  return displaySet;
}

function getDisplaySetsFromSeries(instances) {
  const nmInstances = instances.filter(
    instance => instance?.SOPClassUID === NM_IMAGE_STORAGE_SOP_CLASS_UID
  );
  const displaySets = [];
  const singleFrame = [];

  for (const instance of nmInstances) {
    if (Number(instance.NumberOfFrames) > 1) {
      for (const plan of planNmFramesets(instance)) {
        displaySets.push(displaySetForPlan(instance, plan));
      }
    } else {
      singleFrame.push(instance);
    }
  }

  if (singleFrame.length) {
    const displaySet = makeImageSetDisplaySet(singleFrame, appContext, {
      isReconstructable: false,
    });
    displaySet.setAttributes({
      SOPClassHandlerId,
      isReconstructable: false,
      countIcon: undefined,
    });
    displaySets.push(displaySet);
  }

  return displaySets;
}

export default function getSopClassHandlerModule(context) {
  appContext = context;
  return [
    {
      name: SOPClassHandlerName,
      sopClassUids: [NM_IMAGE_STORAGE_SOP_CLASS_UID],
      getDisplaySetsFromSeries,
    },
  ];
}

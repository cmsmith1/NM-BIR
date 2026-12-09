import { SOPClassHandlerId } from './id';
import { planNmCineSync } from './nmCineSync';

const NM_CINE_SYNC_PREFIX = 'nm-cine-';

/**
 * Index sync for NM stacks. Both viewports use viewportIndex 0, so frame N
 * matches frame N. This is not the spatial image-slice sync, and it does not
 * sync window level.
 */
function renderingEngineIdFor(cornerstoneViewportService, viewportId: string): string | undefined {
  const viewport = cornerstoneViewportService.getCornerstoneViewport(viewportId);
  return viewport?.getRenderingEngine?.()?.id;
}

function clearNmCineSync(syncGroupService, viewportId: string, renderingEngineId: string) {
  const synchronizers = syncGroupService.getSynchronizersForViewport(viewportId) || [];
  for (const synchronizer of synchronizers) {
    if (typeof synchronizer?.id === 'string' && synchronizer.id.startsWith(NM_CINE_SYNC_PREFIX)) {
      syncGroupService.removeViewportFromSyncGroup(viewportId, renderingEngineId, synchronizer.id);
    }
  }
}

export function applyNmCineSync(services) {
  const { viewportGridService, displaySetService, syncGroupService, cornerstoneViewportService } =
    services;
  const { viewports } = viewportGridService.getState();
  const shown = [];

  for (const viewport of viewports.values()) {
    const renderingEngineId = renderingEngineIdFor(cornerstoneViewportService, viewport.viewportId);
    if (!renderingEngineId) {
      continue;
    }
    clearNmCineSync(syncGroupService, viewport.viewportId, renderingEngineId);

    const displaySetUID = viewport.displaySetInstanceUIDs?.[0];
    const displaySet = displaySetUID
      ? displaySetService.getDisplaySetByUID(displaySetUID)
      : undefined;
    if (displaySet?.SOPClassHandlerId !== SOPClassHandlerId || displaySet.isReconstructable) {
      continue;
    }
    shown.push({
      viewportId: viewport.viewportId,
      frameCount: Number(displaySet.numImageFrames),
      displaySetInstanceUID: displaySetUID,
      renderingEngineId,
    });
  }

  const assignments = planNmCineSync(shown);
  for (const viewport of shown) {
    const syncId = assignments.get(viewport.viewportId);
    if (!syncId) {
      continue;
    }
    syncGroupService.addViewportToSyncGroup(viewport.viewportId, viewport.renderingEngineId, {
      type: 'frameview',
      id: syncId,
      source: true,
      target: true,
      options: { viewportIndex: 0 },
    });
  }
}

export function bindNmCineSync(servicesManager) {
  const { services } = servicesManager;
  const apply = () => applyNmCineSync(services);
  const subscriptions = [
    services.viewportGridService.subscribe(
      services.viewportGridService.EVENTS.VIEWPORTS_READY,
      apply
    ),
    services.viewportGridService.subscribe(
      services.viewportGridService.EVENTS.LAYOUT_CHANGED,
      apply
    ),
    services.displaySetService.subscribe(
      services.displaySetService.EVENTS.DISPLAY_SETS_CHANGED,
      apply
    ),
  ];
  apply();
  return () => {
    for (const subscription of subscriptions) {
      subscription.unsubscribe();
    }
  };
}

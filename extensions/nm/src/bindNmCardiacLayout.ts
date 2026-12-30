import {
  NM_CARDIAC_LABELS,
  nmCardiacCamerasForInstance,
  nmSharedCardiacParallelScale,
  type NmCamera,
} from './nmCardiacPlanes';

const CARDIAC_STAGE = 'nm-cardiac-sa';
const LABEL_ATTR = 'data-nm-cardiac-label';

const VIEWPORT_CAMERA: Record<string, keyof typeof NM_CARDIAC_LABELS> = {
  'nm-short-axis': 'shortAxis',
  'nm-vla': 'verticalLongAxis',
  'nm-hla': 'horizontalLongAxis',
};

function camerasClose(current: NmCamera | undefined, next: NmCamera): boolean {
  if (!current?.viewPlaneNormal || !current?.viewUp) {
    return false;
  }
  const close = (left: number[], right: number[]) =>
    left.every((value, index) => Math.abs(value - right[index]) < 0.01);
  return close(current.viewPlaneNormal, next.viewPlaneNormal) && close(current.viewUp, next.viewUp);
}

function instanceOf(displaySet): Record<string, unknown> | undefined {
  return displaySet?.instances?.[0] ?? displaySet?.instance;
}

function viewportElement(viewportId: string): HTMLElement | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const element = document.querySelector(`[data-viewportid="${viewportId}"]`);
  return element instanceof HTMLElement ? element : undefined;
}

function setCardiacLabel(viewportId: string, label: string) {
  const element = viewportElement(viewportId);
  if (!element) {
    return;
  }
  let badge = element.querySelector(`[${LABEL_ATTR}]`);
  if (!(badge instanceof HTMLElement)) {
    badge = document.createElement('div');
    badge.setAttribute(LABEL_ATTR, 'true');
    badge.style.position = 'absolute';
    // Below the overlay text and the 4D cine bar, which opens on a gated volume.
    badge.style.top = '118px';
    badge.style.left = '8px';
    badge.style.zIndex = '2';
    badge.style.color = '#9ecbff';
    badge.style.fontSize = '12px';
    badge.style.pointerEvents = 'none';
    element.appendChild(badge);
  }
  if (badge.textContent !== label) {
    badge.textContent = label;
  }
}

/**
 * Orients the three cardiac viewports and labels them. Other stages are left
 * alone. The cameras are reapplied after the volume arrives, because the
 * hanging protocol can only name acquisition, axial, sagittal, and coronal.
 */
export function applyNmCardiacLayout(services) {
  const { viewportGridService, displaySetService, hangingProtocolService, cornerstoneViewportService } =
    services;
  const stageId = hangingProtocolService.getActiveProtocol?.()?.stage?.id;
  if (stageId !== CARDIAC_STAGE) {
    return;
  }

  const { viewports } = viewportGridService.getState();

  for (const viewport of viewports.values()) {
    const axis = VIEWPORT_CAMERA[viewport.viewportId] ?? VIEWPORT_CAMERA[viewport.viewportOptions?.viewportId];
    if (!axis) {
      continue;
    }
    setCardiacLabel(viewport.viewportId, NM_CARDIAC_LABELS[axis]);

    const displaySetUID = viewport.displaySetInstanceUIDs?.[0];
    const displaySet = displaySetUID
      ? displaySetService.getDisplaySetByUID(displaySetUID)
      : undefined;
    const instance = instanceOf(displaySet);
    const cameras = instance ? nmCardiacCamerasForInstance(instance) : undefined;
    const camera = cameras?.[axis];
    const cornerstoneViewport = cornerstoneViewportService.getCornerstoneViewport(viewport.viewportId);
    if (!camera || !cornerstoneViewport?.getCamera) {
      continue;
    }
    const current = cornerstoneViewport.getCamera();
    if (
      camerasClose(
        current && {
          viewPlaneNormal: current.viewPlaneNormal,
          viewUp: current.viewUp,
        },
        camera
      )
    ) {
      continue;
    }
    if (typeof cornerstoneViewport.setOrientation === 'function') {
      cornerstoneViewport.setOrientation({
        viewPlaneNormal: camera.viewPlaneNormal,
        viewUp: camera.viewUp,
      });
    } else {
      cornerstoneViewport.setCamera({
        viewPlaneNormal: camera.viewPlaneNormal,
        viewUp: camera.viewUp,
      });
      cornerstoneViewport.resetCamera?.();
    }
    cornerstoneViewport.render?.();
  }

  const cardiacViewports = [...viewports.values()]
    .map(viewport => {
      const axis =
        VIEWPORT_CAMERA[viewport.viewportId] ?? VIEWPORT_CAMERA[viewport.viewportOptions?.viewportId];
      return axis ? cornerstoneViewportService.getCornerstoneViewport(viewport.viewportId) : undefined;
    })
    .filter(Boolean);
  const sharedScale = nmSharedCardiacParallelScale(
    cardiacViewports.map(viewport => Number(viewport.getCamera?.()?.parallelScale))
  );
  if (sharedScale == null) {
    return;
  }
  for (const viewport of cardiacViewports) {
    const zoom = Number(viewport.getZoom?.());
    // A preset zoom is left alone. Reapplying the shared fit would undo it.
    if (Number.isFinite(zoom) && zoom > 1.05) {
      continue;
    }
    const current = Number(viewport.getCamera?.()?.parallelScale);
    if (!Number.isFinite(current) || Math.abs(current - sharedScale) >= 0.5) {
      viewport.setCamera?.({ parallelScale: sharedScale });
      viewport.render?.();
    }
    // Store the shared fit as the 1× baseline. setZoom(1, true) would divide
    // the previous initial camera, which is each plane's own fit, and put the
    // tighter vertical long-axis view back.
    const fitted = viewport.getCamera?.();
    if (fitted) {
      viewport.setCamera?.(fitted, true);
    }
  }
}

export function bindNmCardiacLayout(servicesManager) {
  const { services } = servicesManager;
  const apply = () => applyNmCardiacLayout(services);
  const schedule = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(apply);
    });
  };
  const subscriptions = [
    services.viewportGridService.subscribe(
      services.viewportGridService.EVENTS.VIEWPORTS_READY,
      schedule
    ),
    services.viewportGridService.subscribe(
      services.viewportGridService.EVENTS.LAYOUT_CHANGED,
      schedule
    ),
    services.cornerstoneViewportService.subscribe(
      services.cornerstoneViewportService.EVENTS.VIEWPORT_VOLUMES_CHANGED,
      schedule
    ),
  ];
  schedule();
  return () => {
    for (const subscription of subscriptions) {
      subscription.unsubscribe();
    }
  };
}

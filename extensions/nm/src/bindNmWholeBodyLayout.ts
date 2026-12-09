import { nextNmWholeBodyBoxes } from './nmWholeBody';

const WHOLE_BODY_STAGE = 'nm-whole-body';

function gridElement(): HTMLElement | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const grid = document.querySelector('[data-cy="viewport-grid"]');
  return grid instanceof HTMLElement ? grid : undefined;
}

export function applyNmWholeBodyLayout(services) {
  const { viewportGridService, displaySetService, hangingProtocolService } = services;
  const stageId = hangingProtocolService.getActiveProtocol?.()?.stage?.id;
  if (stageId !== WHOLE_BODY_STAGE) {
    return;
  }

  const grid = gridElement();
  const container =
    grid && grid.clientWidth > 0 && grid.clientHeight > 0
      ? { width: grid.clientWidth, height: grid.clientHeight }
      : undefined;
  const { viewports } = viewportGridService.getState();
  const shown = [];
  const displaySets = [];

  for (const viewport of viewports.values()) {
    const displaySetInstanceUID = viewport.displaySetInstanceUIDs?.[0];
    const displaySet = displaySetInstanceUID
      ? displaySetService.getDisplaySetByUID(displaySetInstanceUID)
      : undefined;
    shown.push({
      viewportId: viewport.viewportId,
      displaySetInstanceUID,
      x: viewport.x,
      y: viewport.y,
      width: viewport.width,
      height: viewport.height,
    });
    if (displaySet) {
      displaySets.push({
        displaySetInstanceUID: displaySet.displaySetInstanceUID,
        nmWholeBodySide: displaySet.nmWholeBodySide,
        nmColumns: displaySet.nmColumns,
        nmRows: displaySet.nmRows,
      });
    }
  }

  const next = nextNmWholeBodyBoxes(shown, displaySets, container);
  if (!next) {
    return;
  }

  const updated = new Map(viewports);
  for (const box of next) {
    const current = updated.get(box.viewportId);
    if (!current) {
      continue;
    }
    updated.set(box.viewportId, {
      ...current,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
    });
  }
  viewportGridService.set({ viewports: updated });
}

/**
 * Keeps the whole-body stage's two viewports at the image aspect. Other
 * stages are left alone, including a layout the user picks later.
 */
export function bindNmWholeBodyLayout(servicesManager) {
  const { services } = servicesManager;
  let observer: ResizeObserver | undefined;
  let observed: HTMLElement | undefined;

  // ViewportGridService.getState is replaced in a React effect, after paint.
  // A layout event can run before that, still seeing the default viewport.
  // Two animation frames land after that effect.
  const apply = () => {
    const grid = gridElement();
    if (grid && grid !== observed && typeof ResizeObserver !== 'undefined') {
      observer?.disconnect();
      observed = grid;
      observer = new ResizeObserver(() => apply());
      observer.observe(grid);
    }
    applyNmWholeBodyLayout(services);
  };
  const schedule = (attempt = 0) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const { viewports } = services.viewportGridService.getState();
        const onlyDefault =
          viewports.size === 1 && [...viewports.values()][0]?.viewportId === 'default';
        if (onlyDefault && attempt < 8) {
          schedule(attempt + 1);
          return;
        }
        apply();
      });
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
    services.hangingProtocolService.subscribe(
      services.hangingProtocolService.EVENTS.PROTOCOL_CHANGED,
      schedule
    ),
  ];
  schedule();

  return () => {
    observer?.disconnect();
    for (const subscription of subscriptions) {
      subscription.unsubscribe();
    }
  };
}

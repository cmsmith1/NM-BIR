import { SOPClassHandlerId } from './id';
import { nmGridPageMatches, planNmGridPage } from './nmGridDisplay';

const GRID_STAGE = 'nm-1x1';

type GridServices = {
  viewportGridService: any;
  displaySetService: any;
  hangingProtocolService: any;
};

type GridState = {
  displaySetInstanceUID?: string;
  pageOffset: number;
  applying: boolean;
};

const state: GridState = {
  pageOffset: 0,
  applying: false,
};

export function resetNmGridDisplayState() {
  state.displaySetInstanceUID = undefined;
  state.pageOffset = 0;
  state.applying = false;
}

export function getNmGridDisplayState() {
  return { ...state };
}

function stageId(hangingProtocolService): string | undefined {
  return hangingProtocolService.getActiveProtocol?.()?.stage?.id;
}

function frameCountOf(displaySet): number {
  const frameCount = Number(displaySet?.numImageFrames);
  return Number.isInteger(frameCount) ? frameCount : 0;
}

function isNmFrameset(displaySet): boolean {
  return (
    !!displaySet &&
    displaySet.SOPClassHandlerId === SOPClassHandlerId &&
    !displaySet.nmWholeBodySide &&
    frameCountOf(displaySet) >= 2
  );
}

function jumpTiles(commandsManager, viewports: { viewportId: string }[], frameIndices: number[]) {
  for (let index = 0; index < viewports.length; index++) {
    const viewportId = viewports[index]?.viewportId;
    const imageIndex = frameIndices[index];
    if (!viewportId || imageIndex == null) {
      continue;
    }
    try {
      commandsManager.runCommand('jumpToImage', {
        imageIndex,
        viewport: { id: viewportId },
      });
    } catch {
      // Viewport may not be ready yet; VIEWPORTS_READY retries.
    }
  }
}

async function setGridLayout(
  services: GridServices,
  commandsManager,
  displaySetInstanceUID: string,
  pageOffset: number
) {
  const displaySet = services.displaySetService.getDisplaySetByUID(displaySetInstanceUID);
  if (!isNmFrameset(displaySet)) {
    return;
  }

  const page = planNmGridPage({
    frameCount: frameCountOf(displaySet),
    pageOffset,
  });
  if (!page.frameIndices.length) {
    return;
  }

  state.displaySetInstanceUID = displaySetInstanceUID;
  state.pageOffset = page.pageOffset;
  state.applying = true;
  try {
    await services.viewportGridService.setLayout({
      numRows: page.rows,
      numCols: page.columns,
      layoutOptions: page.layoutOptions ?? [],
      layoutType: 'grid',
      isHangingProtocolLayout: true,
      findOrCreateViewport: position => {
        const frameIndex = page.frameIndices[position];
        if (frameIndex == null) {
          return null;
        }
        return {
          displaySetInstanceUIDs: [displaySetInstanceUID],
          displaySetOptions: [{}],
          viewportOptions: {
            viewportId: `nm-grid-${frameIndex}`,
            viewportType: 'stack',
            toolGroupId: 'default',
            nmGridFrameIndex: frameIndex,
          },
        };
      },
    });
  } finally {
    state.applying = false;
  }

  const { viewports } = services.viewportGridService.getState();
  jumpTiles(commandsManager, [...viewports.values()], page.frameIndices);
}

/**
 * Expands a single multi-frame NM frameset into a Grid Display page.
 * Whole-body, fit, and two-up stages are left alone.
 */
export async function applyNmGridDisplay(services: GridServices, commandsManager) {
  if (state.applying) {
    return;
  }
  if (stageId(services.hangingProtocolService) !== GRID_STAGE) {
    return;
  }

  const { viewports } = services.viewportGridService.getState();
  const listed = [...viewports.values()];
  const gridTiles = listed.filter(
    viewport => typeof viewport.viewportOptions?.nmGridFrameIndex === 'number'
  );

  if (gridTiles.length >= 2) {
    const displaySetInstanceUID = gridTiles[0]?.displaySetInstanceUIDs?.[0];
    if (
      !displaySetInstanceUID ||
      !gridTiles.every(viewport => viewport.displaySetInstanceUIDs?.[0] === displaySetInstanceUID)
    ) {
      return;
    }
    const displaySet = services.displaySetService.getDisplaySetByUID(displaySetInstanceUID);
    if (!isNmFrameset(displaySet)) {
      return;
    }
    state.displaySetInstanceUID = displaySetInstanceUID;
    const page = planNmGridPage({
      frameCount: frameCountOf(displaySet),
      pageOffset: state.pageOffset,
    });
    state.pageOffset = page.pageOffset;
    const shown = gridTiles.map(viewport => ({
      displaySetInstanceUID: viewport.displaySetInstanceUIDs?.[0],
      nmGridFrameIndex: viewport.viewportOptions?.nmGridFrameIndex,
    }));
    if (nmGridPageMatches(shown, displaySetInstanceUID, page)) {
      jumpTiles(commandsManager, gridTiles, page.frameIndices);
      return;
    }
    await setGridLayout(services, commandsManager, displaySetInstanceUID, page.pageOffset);
    return;
  }

  if (listed.length !== 1) {
    return;
  }

  const displaySetInstanceUID = listed[0]?.displaySetInstanceUIDs?.[0];
  const displaySet = displaySetInstanceUID
    ? services.displaySetService.getDisplaySetByUID(displaySetInstanceUID)
    : undefined;
  if (!isNmFrameset(displaySet)) {
    return;
  }

  if (state.displaySetInstanceUID !== displaySetInstanceUID) {
    state.displaySetInstanceUID = displaySetInstanceUID;
    state.pageOffset = 0;
  }

  await setGridLayout(services, commandsManager, displaySetInstanceUID, state.pageOffset);
}

export async function pageNmGridDisplay(
  services: GridServices,
  commandsManager,
  direction: 1 | -1
) {
  const displaySetInstanceUID = state.displaySetInstanceUID;
  if (!displaySetInstanceUID) {
    return;
  }
  const displaySet = services.displaySetService.getDisplaySetByUID(displaySetInstanceUID);
  if (!isNmFrameset(displaySet)) {
    return;
  }
  const current = planNmGridPage({
    frameCount: frameCountOf(displaySet),
    pageOffset: state.pageOffset,
  });
  const nextOffset = direction > 0 ? current.nextPageOffset : current.previousPageOffset;
  if (nextOffset === current.pageOffset) {
    return;
  }
  await setGridLayout(services, commandsManager, displaySetInstanceUID, nextOffset);
}

/**
 * When the protocol lands on a single multi-frame NM frameset, tile its frames.
 */
export function bindNmGridDisplay(servicesManager, commandsManager) {
  const { services } = servicesManager;
  const schedule = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        void applyNmGridDisplay(services, commandsManager);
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
      () => {
        state.pageOffset = 0;
        state.displaySetInstanceUID = undefined;
        schedule();
      }
    ),
  ];
  schedule();

  return () => {
    resetNmGridDisplayState();
    for (const subscription of subscriptions) {
      subscription.unsubscribe();
    }
  };
}

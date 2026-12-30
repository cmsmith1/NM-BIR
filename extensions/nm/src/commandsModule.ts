/**
 * NM display commands. Colormap and invert call the cornerstone commands.
 * Upper and lower levels are applied as a voiRange on the stack viewport.
 * Grayscale, hot_iron, red_hot, and perfusion are colormaps OHIF already registers.
 */
import { pageNmGridDisplay } from './bindNmGridDisplay';
import { SOPClassHandlerId } from './id';
import { isGrayscaleColormap, NM_COLORMAPS_CUSTOMIZATION, nmColormapList } from './nmColormaps';
import { isUsableNmWindow, planNmWindowTargets } from './nmWindow';
import { nmSharedCardiacParallelScale } from './nmCardiacPlanes';
import { isNmZoomPreset } from './nmZoom';

function colorbarOptions(customizationService) {
  const properties = customizationService.getCustomization('cornerstone.colorbar') || {};
  const position = properties.colorbarContainerPosition || 'bottom';
  let tickPosition = 'top';
  if (position === 'left') {
    tickPosition = 'right';
  } else if (position === 'right') {
    tickPosition = 'left';
  } else if (position === 'top') {
    tickPosition = 'bottom';
  }

  return {
    colormaps: properties.colormaps || {},
    ticks: { position: tickPosition },
    width: properties.width,
    position,
    activeColormapName: properties.colorbarInitialColormap || 'Grayscale',
  };
}

function colormapNameOf(viewport): string | undefined {
  const colormap = viewport?.getProperties?.()?.colormap;
  if (!colormap) {
    return undefined;
  }
  if (typeof colormap === 'string') {
    return colormap;
  }
  return typeof colormap.name === 'string' ? colormap.name : undefined;
}

export default function getCommandsModule({ servicesManager, commandsManager }) {
  const {
    viewportGridService,
    customizationService,
    displaySetService,
    cornerstoneViewportService,
  } = servicesManager.services;

  const activeViewport = () => {
    const viewportId = viewportGridService.getActiveViewportId();
    if (!viewportId) {
      return undefined;
    }
    const displaySetInstanceUIDs =
      viewportGridService.getDisplaySetsUIDsForViewport(viewportId) || [];
    return { viewportId, displaySetInstanceUIDs };
  };

  const nmViewports = () => {
    const viewports = viewportGridService.getState?.().viewports;
    if (!viewports?.values) {
      return [];
    }
    const listed = [];
    for (const viewport of viewports.values()) {
      const displaySetUID = viewport.displaySetInstanceUIDs?.[0];
      const displaySet = displaySetUID
        ? displaySetService?.getDisplaySetByUID(displaySetUID)
        : undefined;
      listed.push({
        viewportId: viewport.viewportId,
        nm: displaySet?.SOPClassHandlerId === SOPClassHandlerId,
      });
    }
    return listed;
  };

  const actions = {
    setNmColormap: ({ colormapName }) => {
      const viewport = activeViewport();
      if (!viewport) {
        return;
      }
      const allowed = nmColormapList(
        customizationService.getCustomization(NM_COLORMAPS_CUSTOMIZATION)
      ).some(colormap => colormap.name === colormapName);
      if (!allowed) {
        return;
      }
      commandsManager.run({
        commandName: 'setViewportColormap',
        context: 'CORNERSTONE',
        commandOptions: {
          viewportId: viewport.viewportId,
          displaySetInstanceUID: viewport.displaySetInstanceUIDs[0],
          colormap: { name: colormapName },
          immediate: true,
        },
      });
    },
    /**
     * Invert is required for grayscale and not for a pseudocolor LUT.
     */
    invertNmViewport: () => {
      const viewport = activeViewport();
      if (!viewport || !cornerstoneViewportService) {
        return;
      }
      const rendered = cornerstoneViewportService.getCornerstoneViewport(viewport.viewportId);
      if (!isGrayscaleColormap(colormapNameOf(rendered))) {
        return;
      }
      commandsManager.run({
        commandName: 'invertViewport',
        context: 'CORNERSTONE',
      });
    },
    toggleNmColorbar: () => {
      const viewport = activeViewport();
      if (!viewport) {
        return;
      }
      const options = {
        viewportId: viewport.viewportId,
        ...colorbarOptions(customizationService),
      };
      commandsManager.run({
        commandName: 'toggleViewportColorbar',
        context: 'CORNERSTONE',
        commandOptions: {
          viewportId: viewport.viewportId,
          displaySetInstanceUIDs: viewport.displaySetInstanceUIDs,
          options,
        },
      });
    },
    /**
     * `group` false changes the active viewport. `group` true copies the same
     * lower and upper onto every NM viewport. This is not the cardiac
     * proportional scale.
     */
    setNmWindow: ({ lower, upper, group = false }) => {
      const window = { lower: Number(lower), upper: Number(upper) };
      if (!isUsableNmWindow(window) || !cornerstoneViewportService) {
        return;
      }
      const activeViewportId = viewportGridService.getActiveViewportId();
      const targets = planNmWindowTargets(Boolean(group), activeViewportId, nmViewports());
      for (const viewportId of targets) {
        const viewport = cornerstoneViewportService.getCornerstoneViewport(viewportId);
        if (!viewport?.setProperties) {
          continue;
        }
        viewport.setProperties({ voiRange: { lower: window.lower, upper: window.upper } });
        viewport.render?.();
      }
    },
    /**
     * Sets one zoom factor on every NM frameset. 1 is the fitted view.
     * A non-NM viewport is left alone.
     */
    setNmZoom: ({ zoom }) => {
      if (!isNmZoomPreset(zoom) || !cornerstoneViewportService) {
        return;
      }
      const factor = Number(zoom);
      const cardiacIds = new Set(['nm-short-axis', 'nm-vla', 'nm-hla']);
      const cardiacRendered = nmViewports()
        .filter(viewport => viewport.nm && cardiacIds.has(viewport.viewportId))
        .map(viewport => cornerstoneViewportService.getCornerstoneViewport(viewport.viewportId))
        .filter(Boolean);
      // Each cardiac plane fits on its own. Zoom from the shared 1× scale so
      // vertical long axis stays the same size as short axis and horizontal long axis.
      const cardiacBaseline = nmSharedCardiacParallelScale(
        cardiacRendered.map(viewport => Number(viewport.initialCamera?.parallelScale))
      );
      for (const viewport of nmViewports()) {
        if (!viewport.nm) {
          continue;
        }
        const rendered = cornerstoneViewportService.getCornerstoneViewport(viewport.viewportId);
        if (
          cardiacBaseline != null &&
          cardiacIds.has(viewport.viewportId) &&
          typeof rendered?.setCamera === 'function'
        ) {
          rendered.setCamera({ parallelScale: cardiacBaseline / factor });
          rendered.render?.();
          continue;
        }
        if (typeof rendered?.setZoom !== 'function') {
          continue;
        }
        rendered.setZoom(factor);
        rendered.render?.();
      }
    },
    /** Next page of Grid Display tiles for the active multi-frame frameset. */
    nmGridPageNext: () => {
      void pageNmGridDisplay(servicesManager.services, commandsManager, 1);
    },
    /** Previous page of Grid Display tiles. */
    nmGridPagePrevious: () => {
      void pageNmGridDisplay(servicesManager.services, commandsManager, -1);
    },
  };

  return {
    actions,
    definitions: {
      setNmColormap: {
        commandFn: actions.setNmColormap,
      },
      invertNmViewport: {
        commandFn: actions.invertNmViewport,
      },
      toggleNmColorbar: {
        commandFn: actions.toggleNmColorbar,
      },
      setNmWindow: {
        commandFn: actions.setNmWindow,
      },
      setNmZoom: {
        commandFn: actions.setNmZoom,
      },
      nmGridPageNext: {
        commandFn: actions.nmGridPageNext,
      },
      nmGridPagePrevious: {
        commandFn: actions.nmGridPagePrevious,
      },
    },
    defaultContext: 'CORNERSTONE',
  };
}

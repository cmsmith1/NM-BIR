/**
 * NM colormap commands. They call the cornerstone commands in the
 * CORNERSTONE context. Grayscale and hot_iron are colormaps Cornerstone
 * already registers.
 */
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

export default function getCommandsModule({ servicesManager, commandsManager }) {
  const { viewportGridService, customizationService } = servicesManager.services;

  const activeViewport = () => {
    const viewportId = viewportGridService.getActiveViewportId();
    if (!viewportId) {
      return undefined;
    }
    const displaySetInstanceUIDs =
      viewportGridService.getDisplaySetsUIDsForViewport(viewportId) || [];
    return { viewportId, displaySetInstanceUIDs };
  };

  const actions = {
    setNmColormap: ({ colormapName }) => {
      const viewport = activeViewport();
      if (!viewport) {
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
  };

  return {
    actions,
    definitions: {
      setNmColormap: {
        commandFn: actions.setNmColormap,
      },
      toggleNmColorbar: {
        commandFn: actions.toggleNmColorbar,
      },
    },
    defaultContext: 'CORNERSTONE',
  };
}

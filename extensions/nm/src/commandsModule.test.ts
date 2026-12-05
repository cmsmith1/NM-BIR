import getCommandsModule from './commandsModule';

describe('NM colormap commands', () => {
  function setup() {
    const run = jest.fn();
    const customizationService = {
      getCustomization: jest.fn(() => ({
        colorbarContainerPosition: 'bottom',
        colorbarInitialColormap: 'Grayscale',
        colormaps: { Grayscale: { name: 'Grayscale' } },
      })),
    };
    const viewportGridService = {
      getActiveViewportId: jest.fn(() => 'viewport-1'),
      getDisplaySetsUIDsForViewport: jest.fn(() => ['ds-1']),
    };
    const commands = getCommandsModule({
      servicesManager: { services: { viewportGridService, customizationService } },
      commandsManager: { run },
    });
    return { run, commands, viewportGridService };
  }

  it('sets a named colormap on the active viewport', () => {
    const { run, commands } = setup();
    commands.actions.setNmColormap({ colormapName: 'hot_iron' });

    expect(run).toHaveBeenCalledWith({
      commandName: 'setViewportColormap',
      context: 'CORNERSTONE',
      commandOptions: {
        viewportId: 'viewport-1',
        displaySetInstanceUID: 'ds-1',
        colormap: { name: 'hot_iron' },
        immediate: true,
      },
    });
  });

  it('toggles the color bar with the cornerstone colorbar customization', () => {
    const { run, commands } = setup();
    commands.actions.toggleNmColorbar();

    expect(run).toHaveBeenCalledWith({
      commandName: 'toggleViewportColorbar',
      context: 'CORNERSTONE',
      commandOptions: {
        viewportId: 'viewport-1',
        displaySetInstanceUIDs: ['ds-1'],
        options: {
          viewportId: 'viewport-1',
          colormaps: { Grayscale: { name: 'Grayscale' } },
          ticks: { position: 'top' },
          width: undefined,
          position: 'bottom',
          activeColormapName: 'Grayscale',
        },
      },
    });
  });

  it('does nothing when no viewport is active', () => {
    const { run, commands, viewportGridService } = setup();
    viewportGridService.getActiveViewportId.mockReturnValue(undefined);
    commands.actions.setNmColormap({ colormapName: 'Grayscale' });
    commands.actions.toggleNmColorbar();
    expect(run).not.toHaveBeenCalled();
  });
});

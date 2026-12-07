import getCommandsModule from './commandsModule';
import { SOPClassHandlerId } from './id';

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

  it('ignores a colormap that is not in the configured list', () => {
    const { run, commands } = setup();
    commands.actions.setNmColormap({ colormapName: 'not-a-map' });
    expect(run).not.toHaveBeenCalled();
  });
});

describe('NM window commands', () => {
  function windowSetup({ rightIsNm = true, colormap = 'Grayscale' } = {}) {
    const run = jest.fn();
    const left = {
      setProperties: jest.fn(),
      render: jest.fn(),
      getProperties: () => ({ colormap: { name: colormap } }),
    };
    const right = { setProperties: jest.fn(), render: jest.fn(), getProperties: () => ({}) };
    const viewports = new Map([
      ['left', { viewportId: 'left', displaySetInstanceUIDs: ['ds-left'] }],
      ['right', { viewportId: 'right', displaySetInstanceUIDs: ['ds-right'] }],
    ]);
    const commands = getCommandsModule({
      servicesManager: {
        services: {
          customizationService: { getCustomization: jest.fn(() => undefined) },
          viewportGridService: {
            getActiveViewportId: jest.fn(() => 'left'),
            getDisplaySetsUIDsForViewport: jest.fn(() => ['ds-left']),
            getState: () => ({ viewports }),
          },
          displaySetService: {
            getDisplaySetByUID: uid => ({
              SOPClassHandlerId:
                uid === 'ds-right' && !rightIsNm ? 'other.handler' : SOPClassHandlerId,
            }),
          },
          cornerstoneViewportService: {
            getCornerstoneViewport: id => (id === 'left' ? left : right),
          },
        },
      },
      commandsManager: { run },
    });
    return { run, commands, left, right };
  }

  it('sets the active frameset and leaves the other one alone', () => {
    const { commands, left, right } = windowSetup();
    commands.actions.setNmWindow({ lower: 0, upper: 100, group: false });
    expect(left.setProperties).toHaveBeenCalledWith({ voiRange: { lower: 0, upper: 100 } });
    expect(left.render).toHaveBeenCalled();
    expect(right.setProperties).not.toHaveBeenCalled();
  });

  it('copies the same levels onto every NM frameset when the group control is on', () => {
    const { commands, left, right } = windowSetup();
    commands.actions.setNmWindow({ lower: 0, upper: 80, group: true });
    expect(left.setProperties).toHaveBeenCalledWith({ voiRange: { lower: 0, upper: 80 } });
    expect(right.setProperties).toHaveBeenCalledWith({ voiRange: { lower: 0, upper: 80 } });
  });

  it('does not change a non-NM viewport when the group control is on', () => {
    const { commands, left, right } = windowSetup({ rightIsNm: false });
    commands.actions.setNmWindow({ lower: 0, upper: 80, group: true });
    expect(left.setProperties).toHaveBeenCalled();
    expect(right.setProperties).not.toHaveBeenCalled();
  });

  it('does not apply an upper below the lower', () => {
    const { commands, left } = windowSetup();
    commands.actions.setNmWindow({ lower: 90, upper: 10, group: false });
    expect(left.setProperties).not.toHaveBeenCalled();
  });

  it('inverts grayscale and skips a pseudocolor map', () => {
    const grayscale = windowSetup();
    grayscale.commands.actions.invertNmViewport();
    expect(grayscale.run).toHaveBeenCalledWith({
      commandName: 'invertViewport',
      context: 'CORNERSTONE',
    });

    const hotIron = windowSetup({ colormap: 'hot_iron' });
    hotIron.commands.actions.invertNmViewport();
    expect(hotIron.run).not.toHaveBeenCalled();
  });
});

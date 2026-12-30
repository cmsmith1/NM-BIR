import mode, { modeInstance } from './index';

describe('Nuclear Medicine mode', () => {
  it('offers itself only for NM and lists the NM handler first', () => {
    expect(modeInstance.routeName).toBe('nm');
    expect(modeInstance.hangingProtocol).toBe('nm');
    expect(modeInstance.displayName).toBe('Nuclear Medicine');
    expect(modeInstance.sopClassHandlers[0]).toBe('@ohif/extension-nm.sopClassHandlerModule.nm');
    expect(modeInstance.sopClassHandlers).toContain(
      '@ohif/extension-default.sopClassHandlerModule.stack'
    );

    expect(modeInstance.isValidMode({ modalities: 'NM' }).valid).toBe(true);
    expect(modeInstance.isValidMode({ modalities: 'NM\\CT' }).valid).toBe(true);
    expect(modeInstance.isValidMode({ modalities: 'CT' }).valid).toBe(false);
  });

  it('accepts NM display sets in the stack viewport', () => {
    const produced = mode.modeFactory({ modeConfiguration: undefined });
    const [stackViewport] = produced.routes[0].layoutInstance.props.viewports;
    expect(stackViewport.displaySetsToDisplay[0]).toBe(
      '@ohif/extension-nm.sopClassHandlerModule.nm'
    );
    expect(stackViewport.displaySetsToDisplay).toContain(
      '@ohif/extension-default.sopClassHandlerModule.stack'
    );
  });

  it('puts the colormap and grid page buttons on the primary toolbar and keeps viewport sections', () => {
    const buttonIds = modeInstance.toolbarButtons.map(button => button.id).filter(Boolean);
    expect(buttonIds).toEqual([
      'nmWindow',
      'nmZoom',
      'nmColormaps',
      'nmInvert',
      'nmColorbar',
      'nmGridPagePrevious',
      'nmGridPageNext',
    ]);
    expect(modeInstance.toolbarButtons.find(button => button.id === 'nmWindow').uiType).toBe(
      'nm.windowMenu'
    );
    expect(modeInstance.toolbarButtons.find(button => button.id === 'nmZoom').props.icon).toBeUndefined();
    expect(modeInstance.toolbarSections[1].primary).toEqual(
      expect.arrayContaining(['nmWindow', 'nmZoom', 'nmGridPageNext', 'Cine'])
    );
    expect(modeInstance.toolbarSections[0]).toEqual({ $reference: 'cornerstone.toolbarSections' });
  });
});

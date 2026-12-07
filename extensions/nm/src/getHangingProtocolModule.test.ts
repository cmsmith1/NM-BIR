import getHangingProtocolModule from './getHangingProtocolModule';

describe('NM hanging protocol', () => {
  const protocol = getHangingProtocolModule()[0].protocol;

  it('opens two framesets side by side and keeps a 1-up stage', () => {
    expect(getHangingProtocolModule()[0].name).toBe('nm');
    expect(protocol.stages.map(stage => stage.id)).toEqual(['nm-1x2', 'nm-1x1']);
    expect(protocol.stages[0].stageActivation.enabled.minViewportsMatched).toBe(2);
    expect(protocol.stages[0].viewportStructure.properties).toEqual({ rows: 1, columns: 2 });
    expect(protocol.stages[0].viewports[1].displaySets[0].matchedDisplaySetsIndex).toBe(1);
    expect(protocol.stages[1].viewportStructure.properties).toEqual({ rows: 1, columns: 1 });
  });

  it('keeps both stages on stack viewports without a shared window', () => {
    for (const stage of protocol.stages) {
      for (const viewport of stage.viewports) {
        expect(viewport.viewportOptions.viewportType).toBe('stack');
        expect(viewport.viewportOptions.syncGroups ?? []).toEqual([]);
      }
    }
  });
});

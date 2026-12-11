import getHangingProtocolModule from './getHangingProtocolModule';
import { NM_FIT_MAX_FRAMESETS, planNmFitGrid } from './nmFitDisplay';

describe('NM hanging protocol', () => {
  const protocol = getHangingProtocolModule()[0].protocol;
  const stageIds = protocol.stages.map(stage => stage.id);
  const fitIds = Array.from(
    { length: NM_FIT_MAX_FRAMESETS - 2 },
    (_, index) => `nm-fit-${NM_FIT_MAX_FRAMESETS - index}`
  );

  it('opens whole-body, fit display, two framesets, then 1-up', () => {
    expect(getHangingProtocolModule()[0].name).toBe('nm');
    expect(stageIds).toEqual(['nm-whole-body', ...fitIds, 'nm-1x2', 'nm-1x1']);
    expect(protocol.stages[0].stageActivation.enabled.displaySetSelectorsMatched).toEqual([
      'nmAnterior',
      'nmPosterior',
    ]);
    expect(protocol.stages[0].viewports.map(viewport => viewport.displaySets[0].id)).toEqual([
      'nmAnterior',
      'nmPosterior',
    ]);
  });

  it('fits STATIC framesets from twelve down to three', () => {
    expect(protocol.displaySetSelectors.nmStatic.seriesMatchingRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          attribute: 'nmImageType',
          constraint: { equals: 'STATIC' },
          required: true,
        }),
      ])
    );

    for (const count of [12, 9, 5, 3]) {
      const stage = protocol.stages.find(entry => entry.id === `nm-fit-${count}`);
      expect(stage).toBeDefined();
      expect(stage.stageActivation.enabled.minViewportsMatched).toBe(count);
      expect(stage.viewports).toHaveLength(count);
      expect(stage.viewports.every(viewport => viewport.displaySets[0].id === 'nmStatic')).toBe(
        true
      );
      expect(stage.viewports[count - 1].displaySets[0].matchedDisplaySetsIndex).toBe(count - 1);
      expect(stage.viewportStructure.properties).toMatchObject(planNmFitGrid(count));
    }
  });

  it('keeps the two-up and one-up stages for any NM frameset', () => {
    const twoUp = protocol.stages.find(stage => stage.id === 'nm-1x2');
    const oneUp = protocol.stages.find(stage => stage.id === 'nm-1x1');
    expect(twoUp.stageActivation.enabled.minViewportsMatched).toBe(2);
    expect(twoUp.viewportStructure.properties).toEqual({ rows: 1, columns: 2 });
    expect(twoUp.viewports[1].displaySets[0].matchedDisplaySetsIndex).toBe(1);
    expect(oneUp.viewportStructure.properties).toEqual({ rows: 1, columns: 1 });
  });

  it('keeps every stage on stack viewports without a shared window', () => {
    for (const stage of protocol.stages) {
      for (const viewport of stage.viewports) {
        expect(viewport.viewportOptions.viewportType).toBe('stack');
        expect(viewport.viewportOptions.syncGroups ?? []).toEqual([]);
      }
    }
  });
});

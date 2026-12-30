import getHangingProtocolModule, {
  NM_CINE_MAX_FRAMESETS,
  NM_CINE_MIN_FRAMESETS,
} from './getHangingProtocolModule';
import { NM_FIT_MAX_FRAMESETS, planNmFitGrid } from './nmFitDisplay';

describe('NM hanging protocol', () => {
  const protocol = getHangingProtocolModule()[0].protocol;
  const stageIds = protocol.stages.map(stage => stage.id);
  const fitIds = Array.from(
    { length: NM_FIT_MAX_FRAMESETS - 2 },
    (_, index) => `nm-fit-${NM_FIT_MAX_FRAMESETS - index}`
  );
  const cineIds = Array.from(
    { length: NM_CINE_MAX_FRAMESETS - NM_CINE_MIN_FRAMESETS + 1 },
    (_, index) => `nm-cine-${NM_CINE_MAX_FRAMESETS - index}`
  );

  it('opens cardiac short axis, recon tomo, whole-body, fit display, cine, two framesets, then 1-up', () => {
    expect(getHangingProtocolModule()[0].name).toBe('nm');
    expect(stageIds).toEqual([
      'nm-cardiac-sa',
      'nm-recon-tomo',
      'nm-whole-body',
      ...fitIds,
      ...cineIds,
      'nm-1x2',
      'nm-1x1',
    ]);

    const cardiac = protocol.stages[0];
    expect(cardiac.stageActivation.enabled.displaySetSelectorsMatched).toEqual(['nmCardiacShortAxis']);
    expect(cardiac.viewports.map(viewport => viewport.viewportOptions.viewportId)).toEqual([
      'nm-short-axis',
      'nm-vla',
      'nm-hla',
    ]);
    expect(cardiac.viewports.every(viewport => viewport.displaySets[0].id === 'nmCardiacShortAxis')).toBe(
      true
    );

    const recon = protocol.stages[1];
    expect(recon.stageActivation.enabled.displaySetSelectorsMatched).toEqual(['nmReconTomo']);
    expect(recon.viewports.map(viewport => viewport.viewportOptions.orientation)).toEqual([
      'axial',
      'sagittal',
      'coronal',
    ]);
    expect(recon.viewports.every(viewport => viewport.displaySets[0].id === 'nmReconTomo')).toBe(
      true
    );
    expect(protocol.displaySetSelectors.nmReconTomo.seriesMatchingRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          attribute: 'nmImageType',
          constraint: { includes: ['RECON TOMO', 'RECON GATED TOMO'] },
          required: true,
        }),
      ])
    );

    const wholeBody = protocol.stages[2];
    expect(wholeBody.stageActivation.enabled.displaySetSelectorsMatched).toEqual([
      'nmAnterior',
      'nmPosterior',
    ]);
    expect(wholeBody.viewports.map(viewport => viewport.displaySets[0].id)).toEqual([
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

  it('opens three to twelve DYNAMIC or GATED framesets for synchronized cine', () => {
    expect(protocol.displaySetSelectors.nmCine.seriesMatchingRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          attribute: 'nmImageType',
          constraint: { includes: ['DYNAMIC', 'GATED'] },
          required: true,
        }),
      ])
    );

    const three = protocol.stages.find(entry => entry.id === 'nm-cine-3');
    expect(three).toBeDefined();
    expect(three.stageActivation.enabled.minViewportsMatched).toBe(3);
    expect(three.viewports).toHaveLength(3);
    expect(three.viewports.every(viewport => viewport.displaySets[0].id === 'nmCine')).toBe(true);
    expect(three.viewports[2].displaySets[0].matchedDisplaySetsIndex).toBe(2);
    expect(three.viewportStructure.properties).toEqual({ rows: 1, columns: 3 });

    for (const count of [12, 9, 5, 4]) {
      const stage = protocol.stages.find(entry => entry.id === `nm-cine-${count}`);
      expect(stage).toBeDefined();
      expect(stage.stageActivation.enabled.minViewportsMatched).toBe(count);
      expect(stage.viewports).toHaveLength(count);
      expect(stage.viewports.every(viewport => viewport.displaySets[0].id === 'nmCine')).toBe(true);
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

  it('opens reconstructed tomo on the MPR tool group and leaves the other stages as stacks', () => {
    for (const stage of protocol.stages.slice(0, 2)) {
      for (const viewport of stage.viewports) {
        expect(viewport.viewportOptions.viewportType).toBe('volume');
        expect(viewport.viewportOptions.toolGroupId).toBe('mpr');
        expect(viewport.viewportOptions.syncGroups.map(group => group.type)).toEqual(['voi']);
      }
    }
    for (const stage of protocol.stages.slice(2)) {
      for (const viewport of stage.viewports) {
        expect(viewport.viewportOptions.viewportType).toBe('stack');
        expect(viewport.viewportOptions.syncGroups ?? []).toEqual([]);
      }
    }
  });
});

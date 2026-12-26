import { applyNmCineSync } from './bindNmCineSync';
import { SOPClassHandlerId } from './id';

function viewport(viewportId: string, displaySetInstanceUID: string) {
  return {
    viewportId,
    displaySetInstanceUIDs: [displaySetInstanceUID],
  };
}

function servicesFor(displaySets, viewports) {
  const addViewportToSyncGroup = jest.fn();
  const removeViewportFromSyncGroup = jest.fn();
  const getSynchronizersForViewport = jest.fn(() => []);
  const engines = new Map(viewports.map(item => [item.viewportId, `engine-${item.viewportId}`]));

  return {
    addViewportToSyncGroup,
    services: {
      viewportGridService: {
        getState: () => ({ viewports: new Map(viewports.map(item => [item.viewportId, item])) }),
      },
      displaySetService: {
        getDisplaySetByUID: uid => displaySets[uid],
      },
      syncGroupService: {
        addViewportToSyncGroup,
        removeViewportFromSyncGroup,
        getSynchronizersForViewport,
      },
      cornerstoneViewportService: {
        getCornerstoneViewport: viewportId => ({
          getRenderingEngine: () => ({ id: engines.get(viewportId) }),
        }),
      },
    },
  };
}

describe('applyNmCineSync', () => {
  it('syncs two NM stacks of equal length by frame index', () => {
    const { services, addViewportToSyncGroup } = servicesFor(
      {
        anterior: { SOPClassHandlerId, numImageFrames: 8 },
        posterior: { SOPClassHandlerId, numImageFrames: 8 },
      },
      [viewport('left', 'anterior'), viewport('right', 'posterior')]
    );

    applyNmCineSync(services);

    expect(addViewportToSyncGroup).toHaveBeenCalledTimes(2);
    expect(addViewportToSyncGroup).toHaveBeenCalledWith('left', 'engine-left', {
      type: 'frameview',
      id: 'nm-cine-8',
      source: true,
      target: true,
      options: { viewportIndex: 0 },
    });
    expect(addViewportToSyncGroup).toHaveBeenCalledWith('right', 'engine-right', {
      type: 'frameview',
      id: 'nm-cine-8',
      source: true,
      target: true,
      options: { viewportIndex: 0 },
    });
  });

  it('does not sync NM stacks whose lengths differ', () => {
    const { services, addViewportToSyncGroup } = servicesFor(
      {
        gated: { SOPClassHandlerId, numImageFrames: 16 },
        dynamic: { SOPClassHandlerId, numImageFrames: 8 },
      },
      [viewport('left', 'gated'), viewport('right', 'dynamic')]
    );

    applyNmCineSync(services);

    expect(addViewportToSyncGroup).not.toHaveBeenCalled();
  });

  it('does not frame-sync the three reconstructed tomo planes', () => {
    const { services, addViewportToSyncGroup } = servicesFor(
      {
        recon: { SOPClassHandlerId, numImageFrames: 5, isReconstructable: true },
      },
      [viewport('axial', 'recon'), viewport('sagittal', 'recon'), viewport('coronal', 'recon')]
    );

    applyNmCineSync(services);

    expect(addViewportToSyncGroup).not.toHaveBeenCalled();
  });

  it('ignores a viewport that is not an NM frameset', () => {
    const { services, addViewportToSyncGroup } = servicesFor(
      {
        nm: { SOPClassHandlerId, numImageFrames: 8 },
        ct: { SOPClassHandlerId: 'stack', numImageFrames: 8 },
      },
      [viewport('left', 'nm'), viewport('right', 'ct')]
    );

    applyNmCineSync(services);

    expect(addViewportToSyncGroup).not.toHaveBeenCalled();
  });
});

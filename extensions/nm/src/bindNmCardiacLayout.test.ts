import { applyNmCardiacLayout } from './bindNmCardiacLayout';
import { nmCardiacCameras } from './nmCardiacPlanes';

const shortAxis = [0.70, 0.50, 0.51, -0.62, 0.20, 0.76];

function cardiacViewport(camera, parallelScale: number) {
  const state = {
    camera: {
      viewPlaneNormal: camera.viewPlaneNormal,
      viewUp: camera.viewUp,
      parallelScale,
    },
    initialCamera: { parallelScale },
  };
  return {
    state,
    getCamera: () => state.camera,
    get initialCamera() {
      return state.initialCamera;
    },
    getZoom: () => state.initialCamera.parallelScale / state.camera.parallelScale,
    setCamera: (patch, storeAsInitialCamera = false) => {
      state.camera = { ...state.camera, ...patch };
      if (storeAsInitialCamera) {
        state.initialCamera = { parallelScale: state.camera.parallelScale };
      }
    },
    setZoom: (value, storeAsInitialCamera = false) => {
      // Cornerstone zoom divides the stored initial scale, not the current fit.
      state.camera = {
        ...state.camera,
        parallelScale: state.initialCamera.parallelScale / value,
      };
      if (storeAsInitialCamera) {
        state.initialCamera = { parallelScale: state.camera.parallelScale };
      }
    },
    setOrientation: jest.fn(),
    render: jest.fn(),
  };
}

describe('applyNmCardiacLayout', () => {
  it('keeps the shared cardiac scale as the 1x baseline', () => {
    const cameras = nmCardiacCameras(shortAxis);
    const shortAxisViewport = cardiacViewport(cameras.shortAxis, 268);
    const vlaViewport = cardiacViewport(cameras.verticalLongAxis, 127);
    const hlaViewport = cardiacViewport(cameras.horizontalLongAxis, 267);
    const rendered = {
      'nm-short-axis': shortAxisViewport,
      'nm-vla': vlaViewport,
      'nm-hla': hlaViewport,
    };

    applyNmCardiacLayout({
      hangingProtocolService: {
        getActiveProtocol: () => ({ stage: { id: 'nm-cardiac-sa' } }),
      },
      viewportGridService: {
        getState: () => ({
          viewports: new Map(
            Object.keys(rendered).map(viewportId => [
              viewportId,
              { viewportId, displaySetInstanceUIDs: ['ds-sa'] },
            ])
          ),
        }),
      },
      displaySetService: {
        getDisplaySetByUID: () => ({
          instances: [{ ImageOrientationPatient: shortAxis }],
        }),
      },
      cornerstoneViewportService: {
        getCornerstoneViewport: viewportId => rendered[viewportId],
      },
    });

    expect(vlaViewport.state.camera.parallelScale).toBe(268);
    expect(vlaViewport.state.initialCamera.parallelScale).toBe(268);
    expect(shortAxisViewport.state.camera.parallelScale).toBe(268);
    expect(hlaViewport.state.camera.parallelScale).toBe(268);

    vlaViewport.setZoom(2);
    shortAxisViewport.setZoom(2);
    hlaViewport.setZoom(2);
    expect(vlaViewport.state.camera.parallelScale).toBe(134);
    expect(shortAxisViewport.state.camera.parallelScale).toBe(134);
    expect(hlaViewport.state.camera.parallelScale).toBe(134);
  });
});

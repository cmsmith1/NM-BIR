import { id } from './id';
import { bindNmCardiacLayout } from '@ohif/extension-nm/src/bindNmCardiacLayout';
import { bindNmCineSync } from '@ohif/extension-nm/src/bindNmCineSync';
import { bindNmGridDisplay } from '@ohif/extension-nm/src/bindNmGridDisplay';
import { bindNmWholeBodyLayout } from '@ohif/extension-nm/src/bindNmWholeBodyLayout';
import {
  initToolGroups,
  onModeEnter as enterBasicMode,
  basicLayout,
  basicRoute,
  extensionDependencies as basicDependencies,
  mode as basicMode,
  modeInstance as basicModeInstance,
  sopClassHandlers as basicSopClassHandlers,
} from '@ohif/mode-basic';

/**
 * Must match `SOPClassHandlerId` in `@ohif/extension-nm`.
 * Listed before the default stack handler so NM instances are split here.
 */
const NM_SOP_CLASS_HANDLER = '@ohif/extension-nm.sopClassHandlerModule.nm';

/**
 * Replaces the cornerstone primary section. The viewport action sections stay
 * so the color bar container in `viewportActionMenu.bottomMiddle` is mounted.
 */
const NM_PRIMARY = [
  'nmWindow',
  'nmZoom',
  'nmColormaps',
  'nmInvert',
  'nmColorbar',
  'nmGridPagePrevious',
  'nmGridPageNext',
  'Cine',
  'MeasurementTools',
  'Zoom',
  'Pan',
  'TrackballRotate',
  'WindowLevel',
  'Capture',
  'Layout',
  'Crosshairs',
  'MoreTools',
];

function nmButton(buttonId, icon, label, commands) {
  return {
    id: buttonId,
    uiType: 'ohif.toolButton',
    props: {
      icon,
      label,
      tooltip: label,
      commands,
      evaluate: 'evaluate.action',
    },
  };
}

export const extensionDependencies = {
  ...basicDependencies,
  '@ohif/extension-nm': '^3.0.0',
};

const nmLayout = {
  ...basicLayout,
  props: {
    ...basicLayout.props,
    viewports: [
      {
        ...basicLayout.props.viewports[0],
        displaySetsToDisplay: [
          NM_SOP_CLASS_HANDLER,
          ...basicLayout.props.viewports[0].displaySetsToDisplay,
        ],
      },
      ...basicLayout.props.viewports.slice(1),
    ],
  },
};

const nmRoute = {
  ...basicRoute,
  path: 'nm',
  layoutInstance: nmLayout,
};

/**
 * Basic mode enter sets up tools and the toolbar. Cine sync and grid display
 * are subscribed after that and removed by the shared exit hook.
 */
export function onModeEnter(props) {
  enterBasicMode.call(this, props);
  this._unsubscriptions.push(bindNmCineSync(props.servicesManager));
  this._unsubscriptions.push(bindNmCardiacLayout(props.servicesManager));
  this._unsubscriptions.push(bindNmWholeBodyLayout(props.servicesManager));
  this._unsubscriptions.push(bindNmGridDisplay(props.servicesManager, props.commandsManager));
}

export const modeInstance = {
  ...basicModeInstance,
  id,
  routeName: 'nm',
  displayName: 'Nuclear Medicine',
  routes: [nmRoute],
  extensions: extensionDependencies,
  hangingProtocol: 'nm',
  sopClassHandlers: [NM_SOP_CLASS_HANDLER, ...basicSopClassHandlers],
  modeModalities: ['NM'],
  toolbarButtons: [
    { $reference: 'cornerstone.toolbarButtons' },
    {
      id: 'nmWindow',
      uiType: 'nm.windowMenu',
      props: {
        icon: 'tool-window-level',
        label: 'Upper / Lower',
        tooltip: 'Upper and lower window levels',
      },
    },
    {
      id: 'nmZoom',
      uiType: 'nm.zoomMenu',
      props: {
        icon: 'tool-zoom',
        label: 'Zoom all',
        tooltip: 'Zoom every NM frameset',
      },
    },
    {
      id: 'nmColormaps',
      uiType: 'nm.colormapMenu',
      props: {
        icon: 'icon-color-lut',
        label: 'Color Map',
        tooltip: 'Nuclear Medicine color maps',
      },
    },
    nmButton('nmInvert', 'tool-invert', 'Invert', {
      commandName: 'invertNmViewport',
    }),
    nmButton('nmColorbar', 'tool-fusion-color', 'Color Bar', 'toggleNmColorbar'),
    nmButton('nmGridPagePrevious', 'prev-arrow', 'Grid page previous', {
      commandName: 'nmGridPagePrevious',
    }),
    nmButton('nmGridPageNext', 'next-arrow', 'Grid page next', {
      commandName: 'nmGridPageNext',
    }),
  ],
  toolbarSections: [{ $reference: 'cornerstone.toolbarSections' }, { primary: NM_PRIMARY }],
  initToolGroups,
  onModeEnter,
};

const mode = {
  ...basicMode,
  id,
  modeInstance,
  extensionDependencies,
};

export default mode;

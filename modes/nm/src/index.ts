import { id } from './id';
import { bindNmCineSync } from '@ohif/extension-nm/src/bindNmCineSync';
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
  'nmGrayscale',
  'nmHotIron',
  'nmInvert',
  'nmColorbar',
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
 * Basic mode enter sets up tools and the toolbar. Cine sync is subscribed
 * after that and removed by the shared exit hook.
 */
export function onModeEnter(props) {
  enterBasicMode.call(this, props);
  this._unsubscriptions.push(bindNmCineSync(props.servicesManager));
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
    nmButton('nmGrayscale', 'tool-window-level', 'Grayscale', {
      commandName: 'setNmColormap',
      commandOptions: { colormapName: 'Grayscale' },
    }),
    nmButton('nmHotIron', 'icon-color-lut', 'Hot Iron', {
      commandName: 'setNmColormap',
      commandOptions: { colormapName: 'hot_iron' },
    }),
    nmButton('nmInvert', 'tool-invert', 'Invert', 'invertViewport'),
    nmButton('nmColorbar', 'tool-fusion-color', 'Color Bar', 'toggleNmColorbar'),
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

import getCommandsModule from './commandsModule';
import getCustomizationModule from './getCustomizationModule';
import getHangingProtocolModule from './getHangingProtocolModule';
import getSopClassHandlerModule from './getSopClassHandlerModule';
import getToolbarModule from './getToolbarModule';
import { id } from './id';
import './nmSlicePlaneProvider';

const nmExtension = {
  id,
  getSopClassHandlerModule,
  getHangingProtocolModule,
  getCommandsModule,
  getCustomizationModule,
  getToolbarModule,
};

export default nmExtension;
export { extensionNmLog } from './log';

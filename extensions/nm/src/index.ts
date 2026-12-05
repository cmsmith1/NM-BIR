import getCommandsModule from './commandsModule';
import getHangingProtocolModule from './getHangingProtocolModule';
import getSopClassHandlerModule from './getSopClassHandlerModule';
import { id } from './id';

const nmExtension = {
  id,
  getSopClassHandlerModule,
  getHangingProtocolModule,
  getCommandsModule,
};

export default nmExtension;
export { extensionNmLog } from './log';

import packageJson from '../package.json';

const id = packageJson.name;
const SOPClassHandlerName = 'nm';
const SOPClassHandlerId = `${id}.sopClassHandlerModule.${SOPClassHandlerName}`;

export { id, SOPClassHandlerName, SOPClassHandlerId };

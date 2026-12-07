const base = require('../../jest.config.base.js');

module.exports = {
  ...base,
  moduleNameMapper: {
    ...base.moduleNameMapper,
    '^@ohif/extension-nm/(.*)$': '<rootDir>/../../extensions/nm/$1',
    '^@ohif/extension-nm$': '<rootDir>/../../extensions/nm/src/index.ts',
    '^@ohif/([^/]+)/src/(.*)$': '<rootDir>/../../platform/$1/src/$2',
    '^@ohif/mode-basic$': '<rootDir>/../basic/src/index.tsx',
    '^@ohif/mode-basic/(.*)$': '<rootDir>/../basic/$1',
    '@ohif/(.*)': '<rootDir>/../../platform/$1/src',
  },
};

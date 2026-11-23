// Unit suite: pure code, no database. The suffix names the suite.
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/tests/**/*.unit-spec.ts'],
  transform: { '^.+\\.ts$': require('./jest.swc.js') },
};

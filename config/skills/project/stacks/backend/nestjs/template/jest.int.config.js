// Integration suite: the real app over HTTP against <DB_NAME>_test. Run in band: the files
// share one database and its migrations table.
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.int-spec.ts'],
  transform: { '^.+\\.ts$': require('./jest.swc.js') },
  setupFiles: ['<rootDir>/test/support/env.ts'],
};

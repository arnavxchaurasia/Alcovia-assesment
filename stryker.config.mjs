/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: 'pnpm',
  plugins: ['@stryker-mutator/vitest-runner'],
  reporters: ['clear-text', 'progress', 'json', 'html'],
  jsonReporter: {
    fileName: 'reports/mutation/mutation.json',
  },
  htmlReporter: {
    fileName: 'reports/mutation/mutation.html',
  },
  testRunner: 'vitest',
  coverageAnalysis: 'perTest',
  mutate: [
    'src/application/authz/**/*.ts',
    'src/application/tools/**/*.ts',
    '!src/**/*.spec.ts',
  ],
  vitest: {
    configFile: 'vitest.config.ts',
  },
  disableTypeChecks: '{src,test}/**/*.ts',
};

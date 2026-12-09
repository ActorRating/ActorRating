/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', { 
      tsconfig: {
        jsx: 'react',
      }
    }],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^next/og$': '<rootDir>/src/__mocks__/next/og.ts',
    // Next's server-only package throws outside RSC; noop it in Jest.
    '^server-only$': '<rootDir>/src/__mocks__/server-only.ts',
  },
  testMatch: ['**/?(*.)+(spec|test).[tj]s?(x)'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  maxWorkers: 1,
  testTimeout: 30000,
}


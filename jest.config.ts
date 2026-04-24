import type { Config } from 'jest';

const config: Config = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	roots: ['<rootDir>/packages/core/tests', '<rootDir>/packages/cli/tests'],
	testMatch: ['**/*.test.ts'],
	transform: {
		'^.+\\.tsx?$': ['ts-jest', { tsconfig: './tsconfig.test.json' }],
	},	moduleNameMapper: {
		'^@notes/core$': '<rootDir>/packages/core/src/index.ts',
	},	collectCoverageFrom: ['packages/*/src/**/*.ts'],
	coverageReporters: ['lcov', 'text'],
};

export default config;

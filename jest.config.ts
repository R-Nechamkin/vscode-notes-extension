import type { Config } from 'jest';

const config: Config = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	roots: ['<rootDir>/tests'],
	testMatch: ['**/*.test.ts'],
	transform: {
		'^.+\\.tsx?$': ['ts-jest', { tsconfig: './tsconfig.test.json' }],
	},
	collectCoverageFrom: ['packages/*/src/**/*.ts'],
	coverageReporters: ['lcov', 'text'],
};

export default config;

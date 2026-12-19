import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'drizzle/**', 'next-env.d.ts']),
  // Architecture layer boundaries (ARCHITECTURE.md §3)
  {
    files: ['src/app/api/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/repositories/*', '@/repositories', '@/db/*', '@/db', '../**/repositories/*', '../**/db/*'],
              message: 'API routes must call services, never repositories or db directly.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/services/*',
                '@/services',
                '@/repositories/*',
                '@/repositories',
                '@/db/*',
                '@/db',
                '@/agent/*',
                '@/agent',
              ],
              message: 'Components must call /api/* and never import services, repositories, db, or agent.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/agent/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/repositories/*', '@/repositories', '@/db/*', '@/db'],
              message: 'Agent code and tools must call services, never repositories or db directly.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/services/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/agent/*', '@/agent', '@/app/*', '@/app', '@/components/*', '@/components', '@/db/*', '@/db'],
              message: 'Services must only import repositories, validation, and lib.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/repositories/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/services/*', '@/services', '@/agent/*', '@/agent', '@/app/*', '@/app', '@/components/*'],
              message: 'Repositories may only import db and lib.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/db/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/services/*',
                '@/services',
                '@/repositories/*',
                '@/repositories',
                '@/agent/*',
                '@/agent',
                '@/app/*',
                '@/app',
                '@/components/*',
                '@/validation/*',
              ],
              message: 'db modules may only import lib.',
            },
          ],
        },
      ],
    },
  },
]);

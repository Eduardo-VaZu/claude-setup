import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // ui/ is shadcn's code, and the route tree is generated.
  { ignores: ['dist/**', 'coverage/**', 'src/routeTree.gen.ts', 'src/components/ui/**', 'eslint.config.mjs'] },
  // A rule cannot be switched off from the code it governs: an exception goes here, scoped to a path.
  { linterOptions: { noInlineConfig: true } },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-check': false, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true }],
    },
  },
  // Small components: JSX files and hooks stay short and simple. Tests and ui/ are outside.
  {
    files: ['src/components/**/index.tsx', 'src/components/**/hooks/**/*.ts'],
    rules: {
      'max-lines': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 10],
    },
  },
);

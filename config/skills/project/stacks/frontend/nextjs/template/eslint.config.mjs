import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // ui/ is shadcn's code; next-env.d.ts and .next/ are generated.
  { ignores: ['.next/**', 'coverage/**', 'next-env.d.ts', 'src/components/ui/**', 'postcss.config.mjs', 'eslint.config.mjs'] },
  // A rule cannot be switched off from the code it governs: an exception goes here, scoped to a path.
  { linterOptions: { noInlineConfig: true } },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  reactHooks.configs.flat.recommended,
  {
    plugins: { '@next/next': nextPlugin },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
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

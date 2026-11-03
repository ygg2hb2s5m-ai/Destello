// ESLint: recommended rules for the app (browser) and tools (Node).
import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  { rules: { 'no-unused-vars': ['error', { ignoreRestSiblings: true }] } },
  { files: ['src/**/*.js'], languageOptions: { globals: { ...globals.browser, PWA: 'readonly', VERSION: 'readonly' } } },
  { files: ['src/sw.js'], languageOptions: { globals: globals.serviceworker } },
  { ignores: ['dist/', 'node_modules/', 'qa/'] },
  { files: ['tools/**/*.mjs', 'eslint.config.js', '.htmlvalidate.mjs'], languageOptions: { globals: globals.node } },
  { files: ['tools/test.mjs', 'tools/screens.mjs', 'tools/store-screens.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser, axe: 'readonly' } } },
];

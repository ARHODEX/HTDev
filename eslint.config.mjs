import js from '@eslint/js';
import parser from '@typescript-eslint/parser';
import ts from '@typescript-eslint/eslint-plugin';
import globals from 'globals';

export default [{
  ignores: ['**/dist/**', '**/node_modules/**', '**/.next/**', '**/coverage/**'],
}, {
  files: ['apps/api/src/**/*.ts', 'apps/worker/src/**/*.ts'],
  languageOptions: { parser, parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }, globals: globals.node },
  plugins: { '@typescript-eslint': ts },
  rules: { ...js.configs.recommended.rules, ...ts.configs['eslint-recommended'].overrides[0].rules, ...ts.configs.recommended.rules,
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
  },
}];

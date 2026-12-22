import tseslint from 'typescript-eslint';

export default [
  { ignores: ['**/.expo/**', '**/dist/**', '**/coverage/**'] },
  ...tseslint.configs.recommended,
];

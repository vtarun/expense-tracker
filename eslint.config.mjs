import tseslint from 'typescript-eslint';

export default [
  { ignores: ['**/.expo/**', '**/dist/**', '**/coverage/**', '**/android/**'] },
  ...tseslint.configs.recommended,
  {
    // Expo loads its config and local config plugins through CommonJS.
    files: ['apps/mobile/app.config.js', 'apps/mobile/plugins/*.js'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];

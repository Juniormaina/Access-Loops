import tseslint from 'typescript-eslint';

export default tseslint.config(
  ...tseslint.configs.recommendedTypeChecked,
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      'no-restricted-imports': ['error', {
        paths: [{ name: '@prisma/client', importNames: ['PrismaClient'], message: 'Use the singleton PrismaService.' }],
        patterns: [{ group: ['**/prisma/prisma.service'], message: 'Inject PrismaService only into repositories.' }],
      }],
      'no-restricted-syntax': ['error', { selector: 'NewExpression[callee.name="PrismaClient"]', message: 'Use the singleton PrismaService.' }],
    },
  },
  {
    files: ['src/prisma/prisma.service.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['src/prisma/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
);

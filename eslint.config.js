//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

export default [
  ...tanstackConfig,
  {
    rules: {
      'import/no-cycle': 'off',
      'import/order': 'off',
      'sort-imports': 'off',
      '@typescript-eslint/array-type': 'off',
      '@typescript-eslint/require-await': 'off',
      'pnpm/json-enforce-catalog': 'off',
    },
  },
  {
    ignores: [
      'eslint.config.js',
      'prettier.config.js',
      '.output/**',
      '.vercel/**',
      '.nitro/**',
      '.tanstack/**',
      'tmp/**',
      'src/routeTree.gen.ts',
      // shadcn-generated primitives: regenerated, not hand-edited
      'src/components/ui/**',
      // static assets; sw.js is plain JS outside the TS project
      'public/**',
    ],
  },
]

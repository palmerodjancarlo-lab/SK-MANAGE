import base from './base.js';

/** NestJS: decorators need runtime imports, so type-only import rules are relaxed. */
export default [
  ...base,
  {
    rules: {
      // Nest reads constructor parameter types at runtime (emitDecoratorMetadata);
      // turning those imports into `import type` would break dependency injection.
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
];

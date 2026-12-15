import base from '@omonat/eslint-config';

export default [
  ...base,
  {
    // NestJS dependency injection relies on emitted decorator metadata: a class imported with
    // `import type` disappears at runtime and breaks injection, so this rule must stay off here.
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
];

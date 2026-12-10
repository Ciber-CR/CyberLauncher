import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// Focused guard for the renderer: TypeScript already checks the rest of the
// tree, and these two rules catch hook mistakes the compiler cannot see.
// The React Compiler rules are not enabled yet: the current codebase has
// existing findings that need their own migration.
export default tseslint.config(
  {
    ignores: ['dist/**', 'dist-electron/**', 'release/**', 'node_modules/**', 'artifacts/**', 'scratch/**', 'test-results/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
);

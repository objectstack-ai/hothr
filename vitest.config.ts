import { configDefaults, defineConfig } from 'vitest/config';

// Many tests boot the app and walk a whole approval, so the limit is well above vitest's 5 s.
// The tests in `test/postgres` need a PostgreSQL server: `pnpm test:postgres`.
export default defineConfig({
  test: { include: ['test/**/*.test.ts'], exclude: [...configDefaults.exclude, 'test/postgres/**'], testTimeout: 60_000 },
});

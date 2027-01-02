import { configDefaults, defineConfig } from 'vitest/config';

// Many tests boot the app and walk a whole approval, so the limit is well above vitest's 5 s.
// The tests in `test/postgres` need a PostgreSQL server: `pnpm test:postgres`. Those in `test/ask` need an AI client as well: `pnpm ask`.
export default defineConfig({
  test: { include: ['test/**/*.test.ts'], exclude: [...configDefaults.exclude, 'test/postgres/**', 'test/ask/**'], testTimeout: 60_000 },
});

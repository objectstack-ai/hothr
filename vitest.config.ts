import { defineConfig } from 'vitest/config';

// Many tests boot the app and walk a whole approval, so the limit is well above vitest's 5 s.
export default defineConfig({
  test: { include: ['test/**/*.test.ts'], testTimeout: 60_000 },
});

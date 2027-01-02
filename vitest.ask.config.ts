import { defineConfig } from 'vitest/config';

// `pnpm ask`: the 20 questions of docs/phases/05/design.md, asked of a running app by Claude Haiku (test/ask/README.md).
export default defineConfig({
  test: { include: ['test/ask/**/*.test.ts'], hookTimeout: 180_000, testTimeout: 3 * 3_600_000, fileParallelism: false },
});

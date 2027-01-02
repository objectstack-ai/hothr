// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { REPO_ROOT } from './helpers/repo-root';

/**
 * Every way in which we start HotHR gives a hook two seconds (#148). With the platform's 250 ms a busy server
 * ended `expense_report_lines_follow`, and a recalled report stayed Submitted.
 *
 * It is a setting of the server because a hook whose `handler` stands in its `*.hook.ts` cannot carry it: the build
 * leaves its `timeoutMs` out of the script's own limit.
 */
test.each([
  ['Dockerfile', /^ENV OS_SANDBOX_HOOK_TIMEOUT_MS=(.+)$/m],
  ['docker-compose.yml', /^ +OS_SANDBOX_HOOK_TIMEOUT_MS: \$\{OS_SANDBOX_HOOK_TIMEOUT_MS:-(.+)\}$/m],
  ['apps/site/content/run/install.md', /^OS_SANDBOX_HOOK_TIMEOUT_MS=(.+)$/m],
  ['apps/site/content/run/install.zh.md', /^OS_SANDBOX_HOOK_TIMEOUT_MS=(.+)$/m],
])('%s gives a hook two seconds', (file, setting) => {
  expect(setting.exec(readFileSync(join(REPO_ROOT, file), 'utf8'))?.[1]).toBe('2000');
});

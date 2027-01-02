// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { describe, it, expect } from 'vitest';
import config from '../objectstack.config';

/**
 * Whose word HotHR takes for a person's address (hothr#117). The sign-in limit counts for each
 * address, so without the web server's word a whole company shares one limit.
 *
 * The test server has no connection and so no address to judge: what the platform makes of this
 * setting was tried with Caddy and nginx in front, and the pull request says with what result.
 */
describe('the web server in front', () => {
  it('is believed on the same machine only', () => {
    // ⛔ A wider range lets whoever reaches the port write any address into the header.
    expect((config as Record<string, any>).server).toEqual({
      trustProxy: { networks: ['127.0.0.1', '::1'], header: 'x-forwarded-for' },
    });
  });
});

// Before the upload: the documentation in out/ is that of a released version, or HotHR has no version yet at all.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { neverReleased } from './released.mjs';

const { version, state } = JSON.parse(readFileSync(new URL('../.collected/version.json', import.meta.url), 'utf8'));
const fail = (message) => {
  console.error(`check-released: ${message}`);
  process.exit(1);
};
// Asked again, because a tag may have come since the build.
const preview = state === 'preview' && neverReleased(fileURLToPath(new URL('../../..', import.meta.url)), fail);
if (state !== 'released' && !preview) fail(`out/ describes what is being built, and there is a release, or v${version} has no tag yet. Run "pnpm build" once the tag is there.`);
console.log(`check-released: the documentation of ${version}${preview ? ', a preview: no version is released yet' : ''}`);

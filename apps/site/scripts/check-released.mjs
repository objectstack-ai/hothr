// Before the upload: the documentation in out/ is that of a released version.
import { readFileSync } from 'node:fs';

const { version, state } = JSON.parse(readFileSync(new URL('../.collected/version.json', import.meta.url), 'utf8'));
if (state !== 'released') {
  console.error(`check-released: out/ describes what is being built, and v${version} had no tag at that time. Run "pnpm build" once the tag is there.`);
  process.exit(1);
}
console.log(`check-released: the documentation of ${version}`);

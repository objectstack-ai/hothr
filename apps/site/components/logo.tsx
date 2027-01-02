import { notice } from '@/.collected/home.json';

/** The mark of `src/base/icon.ts`, as in `app/icon.svg`. Its own tile lets it stand on a light and on a dark page. *Preview* stands beside the name until the notice leaves the README. */
export function Logo() {
  return (
    <>
      <svg viewBox="16 16 224 224" className="size-6 shrink-0" aria-hidden="true">
        <rect x="16" y="16" width="224" height="224" rx="56" fill="#7C3AED" />
        <circle cx="128" cy="98" r="34" fill="#FFFFFF" />
        <path d="M64 196c0-36 28-56 64-56s64 20 64 56z" fill="#FFFFFF" />
      </svg>
      <span className="wordmark">HotHR</span>
      {notice && <span lang="en" className="rounded border border-hot/50 px-1.5 py-0.5 text-xs font-medium leading-none text-hot">Preview</span>}
    </>
  );
}

import { notice } from '@/.collected/home.json';

export const en = {
  url: '/',
  docs: '/docs',
  other: { url: '/zh-Hans', lang: 'zh-Hans', name: '中文' },
  nav: { docs: 'Documentation' },

  title: <>Ask before the trip. Report after it.</>,
  intro: 'HotHR is open-source HR software that starts with travel and expenses, on your own server.',
  /** While the README has its notice. */
  notice,
  run: 'Try it on your computer',
  manual: 'Read the manual',

  footer: { licence: 'HotHR, AGPL-3.0-only', tell: 'Tell us how your company works', platform: 'Built on ObjectStack' },
};

/** A text that one language has and another lacks fails the types. */
export type HomeText = typeof en;

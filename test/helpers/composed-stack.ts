// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { deepMerge } from '@objectstack/core';
import { composeStacks } from '@objectstack/spec';
import { SchemaRegistry } from '@objectstack/objectql';
import { resolveArtifactCollections } from '@objectstack/runtime';
import { packageStacks } from '../../objectstack.composition';

/**
 * Every collection of the app in one stack, which is what the suites read: the
 * artifact carries each definition once, in the body of its package, and the
 * platform's own reader resolves them.
 */
const { packages: _packageBodies, ...composedStack } = resolveArtifactCollections(
  composeStacks(packageStacks, { manifest: 'preserve' }),
);

export default composedStack;

export type AnyRec = Record<string, any>;

/** `[locale, pack]` pairs, each locale folded over every package's bundle as the runtime folds them. */
export const localePacks: [string, AnyRec][] = Object.entries(
  ((composedStack as AnyRec).translations ?? []).reduce(
    (byLocale: Record<string, AnyRec>, bundle: AnyRec) => {
      for (const [locale, pack] of Object.entries(bundle) as [string, AnyRec][]) {
        byLocale[locale] = deepMerge(byLocale[locale] ?? {}, pack);
      }
      return byLocale;
    },
    {} as Record<string, AnyRec>,
  ) as Record<string, AnyRec>,
);
export const packFor = (locale: string): AnyRec | undefined =>
  localePacks.find(([name]) => name === locale)?.[1];

/** Every app as served: each package's `navigationContributions` folded in by the platform's own fold. */
export const servedApps = (): AnyRec[] => {
  const registry = new SchemaRegistry();
  for (const stack of packageStacks as AnyRec[]) {
    const packageId = String(stack.manifest?.id);
    for (const app of (stack.apps ?? []) as AnyRec[]) registry.registerApp(app, packageId);
    for (const contribution of (stack.manifest?.navigationContributions ?? []) as AnyRec[]) {
      registry.registerAppNavContribution(contribution as never, packageId);
    }
  }
  return registry.getAllApps() as AnyRec[];
};

/**
 * One app AS SERVED, by name — see {@link servedApps}. Throws rather than
 * answering `undefined`: a suite walking an empty navigation tree passes over
 * nothing, which is the failure every navigation pin here guards against.
 */
export const servedApp = (name: string): AnyRec => {
  const app = servedApps().find((candidate) => candidate.name === name);
  if (!app) throw new Error(`no app named "${name}" is registered by any package of the artifact`);
  return app;
};

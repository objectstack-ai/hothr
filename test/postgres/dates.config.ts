// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { composeStacks } from '@objectstack/spec';
import { moduleStacks } from '../../objectstack.composition';
import { createHotHrAppStack } from '../../src/base';
import { dateFlows } from '../../src/base/flows';

/** The app as it is shipped, with the nightly runs of the dates every second instead of every night: for `employee-dates-at-once.test.ts`. */
for (const flow of dateFlows) if (flow.type === 'schedule') flow.nodes[0]!.config = { schedule: { type: 'interval', intervalMs: 1000 } };

const moduleObjects = moduleStacks.flatMap((stack) => (stack.objects ?? []).map((object) => object.name));
export default composeStacks([...moduleStacks, createHotHrAppStack(moduleObjects)], { manifest: 'preserve' });

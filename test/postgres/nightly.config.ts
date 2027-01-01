// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { composeStacks } from '@objectstack/spec';
import { moduleStacks } from '../../objectstack.composition';
import { createHotHrAppStack } from '../../src/base';
import { EmployeeCopyNightlyFlow } from '../../src/base/flows/employee-copy-nightly.flow';

/** The app as it is shipped, with the nightly check every second instead of every night: for `employee-nightly.test.ts`. */
EmployeeCopyNightlyFlow.nodes[0]!.config = { schedule: { type: 'interval', intervalMs: 1000 } };

const moduleObjects = moduleStacks.flatMap((stack) => (stack.objects ?? []).map((object) => object.name));
export default composeStacks([...moduleStacks, createHotHrAppStack(moduleObjects)], { manifest: 'preserve' });

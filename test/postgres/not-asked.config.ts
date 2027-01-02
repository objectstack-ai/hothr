// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { composeStacks } from '@objectstack/spec';
import { createHotHrAppStack } from '../../src/base';
import { ExpenseReportNotAskedFlow, ExpenseRequestNotAskedFlow } from '../../src/expense/flows';
import { LeaveRequestNotAskedFlow } from '../../src/leave/flows';

/** The app as it is shipped, looking every second for what was quiet for two seconds, instead of five minutes: for the tests in which the server stops. */
for (const flow of [ExpenseReportNotAskedFlow, ExpenseRequestNotAskedFlow, LeaveRequestNotAskedFlow]) {
  flow.nodes = JSON.parse(JSON.stringify(flow.nodes).replaceAll('5m', '2s')) as typeof flow.nodes;
  flow.nodes[0]!.config = { schedule: { type: 'interval', intervalMs: 1000 } };
}

// Imported after the change: a module builds its stack when it is loaded.
const { moduleStacks } = await import('../../objectstack.composition');
const moduleObjects = moduleStacks.flatMap((stack) => (stack.objects ?? []).map((object) => object.name));
export default composeStacks([...moduleStacks, createHotHrAppStack(moduleObjects)], { manifest: 'preserve' });

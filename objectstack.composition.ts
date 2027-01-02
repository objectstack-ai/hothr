// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { baseFlows, createHotHrAppStack } from './src/base';
import { checklistFlows, checklistStack } from './src/checklist';
import { expenseFlows, expenseStack } from './src/expense';
import { leaveFlows, leaveStack } from './src/leave';

/**
 * The package stacks of the artifact. They are built here, because
 * `objectstack.config.ts` may carry no named export: the build reads every
 * export of it as a stack key.
 */
export const moduleStacks = [expenseStack, leaveStack, checklistStack];
const moduleObjects = moduleStacks.flatMap((stack) => (stack.objects ?? []).map((object) => object.name));

/** The app package is last: the artifact takes its identity from the last one. */
export const packageStacks = [...moduleStacks, createHotHrAppStack(moduleObjects)];

export const allFlows = [...baseFlows, ...expenseFlows, ...leaveFlows, ...checklistFlows];

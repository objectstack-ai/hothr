// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineStack, type ObjectStackDefinition } from '@objectstack/spec';

import { withFlowStepEnglish } from '../base/translations/_flow-step-english';
import { CancelChecklistAction, StartChecklistAction, TaskDoneAction, TaskNotNeededAction, TaskOpenAgainAction } from './actions';
import { HrChecklistManual } from './books';
import { checklistSeeds } from './data';
import {
  ChecklistLeaverFlow, ChecklistNightlyFlow, ChecklistNoticeFlow, ChecklistRemindersFlow, ChecklistTellsFlow,
  LeaverTasksNoticeFlow, TaskGivenNoticeFlow, TaskGivenTellsFlow, checklistNoticeTemplates,
} from './flows';
import { checklistNavigation } from './navigation';
import { Checklist, ChecklistTask, ChecklistTemplate, ChecklistTemplateTask } from './objects';
import { checklistHook, checklistTaskHook } from './objects/hooks';
import { ChecklistTranslations } from './translations';
import { ChecklistFlowStepTranslations } from './translations/flow-steps';
import { ChecklistTaskViews, ChecklistTemplateTaskViews, ChecklistTemplateViews, ChecklistViews } from './views';

export const checklistFlows = [
  ChecklistTellsFlow, ChecklistNoticeFlow, TaskGivenTellsFlow, TaskGivenNoticeFlow, ChecklistLeaverFlow, LeaverTasksNoticeFlow,
  ChecklistNightlyFlow, ChecklistRemindersFlow,
];

/**
 * `app.objectstack.hothr.checklist`: what is done when somebody joins or leaves, a `type: 'module'` package that adds
 * its entries to the app of HotHR, switched on or off per tenant. It depends on the base
 * package only. The design is docs/phases/06/design.md, *The checklists*.
 */
export const checklistStack: ObjectStackDefinition = defineStack({
  manifest: {
    id: 'app.objectstack.hothr.checklist',
    name: 'HotHR Joining and Leaving',
    namespace: 'hr',
    version: '0.1.0',
    type: 'module',
    description: 'HotHR joining and leaving module — checklists of what is done when somebody joins or leaves, and the tasks of each person.',
    engines: { protocol: '^19.0.0' },
    dependencies: { 'app.objectstack.hothr': '^0.1.0' },
    navigationContributions: checklistNavigation,
  },
  requires: ['automation', 'triggers'],
  objects: [ChecklistTemplate, ChecklistTemplateTask, Checklist, ChecklistTask],
  hooks: [checklistHook, checklistTaskHook].flat(),
  views: [ChecklistTaskViews, ChecklistViews, ChecklistTemplateViews, ChecklistTemplateTaskViews],
  actions: [StartChecklistAction, CancelChecklistAction, TaskDoneAction, TaskNotNeededAction, TaskOpenAgainAction],
  flows: checklistFlows,
  emailTemplates: checklistNoticeTemplates,
  books: [HrChecklistManual],
  data: checklistSeeds,
  translations: [ChecklistTranslations, withFlowStepEnglish(ChecklistFlowStepTranslations, checklistFlows)],
});

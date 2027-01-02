// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { NavigationContribution } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

const HR = P`"hr_specialist" in current_user.positions`;

/** What the checklist module adds to the menu of HotHR, in the group Joining and Leaving. */
export const checklistNavigation: NavigationContribution[] = [{
  app: 'hr_hothr',
  group: 'group_checklist',
  items: [
    { id: 'nav_tasks', type: 'object', objectName: 'hr_checklist_task', viewName: 'my_tasks', label: 'Tasks', icon: 'circle-check' },
    { id: 'nav_checklists', type: 'object', objectName: 'hr_checklist', viewName: 'unfinished', label: 'Checklists', icon: 'list-checks', visible: HR },
    { id: 'nav_checklist_templates', type: 'object', objectName: 'hr_checklist_template', label: 'Checklist Templates', icon: 'clipboard-list', visible: HR },
  ],
}];

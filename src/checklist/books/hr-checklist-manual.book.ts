// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineBook } from '@objectstack/spec';

/** The manual of joining and leaving, from `src/checklist/docs/`. What a deletion does not reach is in the one of the employee record, because it holds without this module too. */
export const HrChecklistManual = defineBook({
  name: 'hr_checklist_manual',
  label: 'HotHR Joining and Leaving Manual',
  description: 'Your tasks when somebody joins or leaves; for HR the templates, preparing, starting and cancelling a checklist; and who reads what.',
  icon: 'list-checks',
  order: 7,
  groups: [
    { key: 'checklist', label: 'Joining and Leaving', order: 1, include: 'hr_checklist_*' },
  ],
});

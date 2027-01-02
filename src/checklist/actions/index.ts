// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/** The checklist module's actions. Whether one may be done is said by the hooks (`../objects/*.hook.ts`), for every way in. */
import { P } from '@objectstack/spec';
import type { Action } from '@objectstack/spec/ui';

export const StartChecklistAction: Action = {
  name: 'start_checklist',
  label: 'Start',
  icon: 'play',
  objectName: 'hr_checklist',
  operation: 'update',
  patch: { status: 'under_way' },
  locations: ['record'],
  variant: 'primary',
  visible: P`record.status == "preparing"`,
  confirmText: 'Start this checklist? Everybody with a task learns of it now.',
  successMessage: 'Started.',
  refreshAfter: true,
};

export const CancelChecklistAction: Action = {
  name: 'cancel_checklist',
  label: 'Cancel Checklist',
  icon: 'circle-x',
  objectName: 'hr_checklist',
  operation: 'update',
  patch: { status: 'cancelled' },
  locations: ['record'],
  visible: P`record.status == "preparing" || record.status == "under_way"`,
  confirmText: 'Cancel this checklist? Its open tasks become Not Needed, and it cannot be opened again. If it was started, whoever has an open task is told.',
  refreshAfter: true,
};

/** A task has an owner once its checklist is started, and nothing changes once that is cancelled. */
const mark = (name: string, label: string, icon: string, status: string, visible: Action['visible'], variant?: Action['variant']): Action => ({
  name, label, icon, objectName: 'hr_checklist_task', operation: 'update', patch: { status }, locations: ['record'], variant, visible, refreshAfter: true,
});
export const TaskDoneAction = mark('task_done', 'Done', 'check', 'done', P`record.status == "open" && has(record.owner_id) && record.owner_id != null`, 'primary');
export const TaskNotNeededAction = mark('task_not_needed', 'Not Needed', 'minus', 'not_needed', P`record.status == "open" && has(record.owner_id) && record.owner_id != null`);
export const TaskOpenAgainAction = mark('task_open_again', 'Open Again', 'undo-2', 'open', P`record.status != "open" && has(record.owner_id) && record.owner_id != null && (!has(record.at_cancel) || record.at_cancel == null)`);

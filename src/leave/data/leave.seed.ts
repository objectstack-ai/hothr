// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/**
 * Three leave types as examples, in the language of the company
 * (docs/phases/04/design.md). Nothing here says how many days somebody is entitled
 * to, because that differs by country. `mode: 'ignore'`: the rows are the company's to edit.
 */
import { defineSeed } from '@objectstack/spec/data';
import { LeaveType } from '../objects/leave_type.object';

const inLanguage = (locale: string, annual: string, sick: string, personal: string) => defineSeed(LeaveType, {
  mode: 'ignore',
  locale: [locale],
  externalId: 'name',
  records: [
    { name: annual, uses_balance: true, count_by: 'working', active: true },
    { name: sick, uses_balance: false, count_by: 'working', active: true },
    { name: personal, uses_balance: false, count_by: 'working', active: true },
  ],
});

export const leaveTypeSeeds = [
  inLanguage('en', 'Annual Leave', 'Sick Leave', 'Personal Leave'),
  inLanguage('zh-CN', '年假', '病假', '事假'),
  inLanguage('ja-JP', '年次有給休暇', '病気休暇', '私用休暇'),
  inLanguage('es-ES', 'Vacaciones', 'Baja por enfermedad', 'Permiso por asuntos propios'),
];

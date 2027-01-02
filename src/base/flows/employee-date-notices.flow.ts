// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { HR, NIGHTLY, SOMEBODY, chain, day, eachOne, findFinance, findHr, findReachable, idsOf, inDays, otherwise, raw, when } from './_who';

/**
 * The notices before a contract or a probation ends (docs/phases/06/design.md): to HR and
 * the manager, the first so many days before as HR Settings say, the second seven days
 * before. Each is sent once for a date, which `dedupKey` remembers for 90 days. So no
 * notice goes out earlier than that before its date, or later than 60 days after the date
 * or the day on which it was entered.
 *
 * - None when the planned last day is not after the date: it is decided.
 * - Nor when somebody is in finance and is the manager: they may not read the date.
 * - A date that was entered late is told in the next run, however late, and once.
 * - ⛔ The run writes nothing on the record: that would show in a history that finance reads.
 */
const notice = (kind: 'contract' | 'probation', label: string, description: string, field: string, entered: string, days: string, usual: number): Automation.Flow => {
  const ENDS = `employee.${field}`;
  const LEFT_DAYS = `daysBetween(today(), date(${ENDS}))`;
  const FIRST = `(vars.setting == null || vars.setting.${days} == null ? ${usual} : int(vars.setting.${days}))`;
  return {
    name: `employee_${kind}_ends_notice`,
    label,
    description,
    type: 'schedule',
    status: 'active',
    runAs: 'system',
    variables: [],
    nodes: [
      NIGHTLY,
      {
        id: 'get_ending', type: 'get_record', label: 'Find Whose Date Is Near',
        config: {
          objectName: 'hr_employee', filter: { status: 'active', [field]: { $lte: inDays(90) }, $or: [{ [field]: { $gte: inDays(-60) } }, { [entered]: { $gte: inDays(-60) } }] },
          fields: ['id', 'name', 'manager', 'planned_last_day', field, 'organization_id'], limit: 100_000, outputVariable: 'ending',
        },
      },
      eachOne('each', 'ending', 'Each of Them', [
        { id: 'get_setting', type: 'get_record', label: 'Read the HR Settings', config: { objectName: 'hr_setting', filter: { organization_id: raw('employee.organization_id') }, outputVariable: 'setting' } },
        { id: 'check_due', type: 'decision', label: 'Is It Time?' },
        ...findHr('employee'),
        ...findFinance('employee', 'employee.manager'),
        findReachable(`${HR} + (employee.manager != null && size(vars.finance) + size(vars.finance_sets) == 0 ? [employee.manager] : [])`),
        { id: 'check_people', type: 'decision', label: 'Anybody to Tell?' },
        { id: 'which', type: 'assignment', label: 'First or Second Notice', config: { assignments: { which: raw(`${LEFT_DAYS} <= 7 ? "second" : "first"`) } } },
        {
          id: 'tell', type: 'notify', label: 'Tell HR and the Manager',
          config: {
            recipients: [idsOf()], template: `hr_${kind}_ends`, sourceObject: 'hr_employee', sourceId: raw('employee.id'),
            dedupKey: `{{ employee.id }} {{ employee.${field} | date:iso }} {{ which }}`,
            templateData: { employee: raw('employee.name'), day: day(ENDS) },
          },
        },
      ], [
        ...chain('get_setting', 'check_due'),
        when('check_due', 'get_hr', 'Yes', `(${LEFT_DAYS} <= 7 || ${LEFT_DAYS} <= ${FIRST}) && (employee.planned_last_day == null || isoDate(date(employee.planned_last_day)) > isoDate(date(${ENDS})))`),
        otherwise('check_due', 'each_done', 'No'),
        ...chain('get_hr', 'get_hr_sets', 'get_finance', 'get_finance_sets', 'get_people', 'check_people'),
        when('check_people', 'which', 'Yes', SOMEBODY),
        otherwise('check_people', 'each_done', 'Nobody'),
        ...chain('which', 'tell', 'each_done'),
      ]),
      { id: 'end', type: 'end', label: 'End' },
    ] as Automation.Flow['nodes'],
    edges: chain('start', 'get_ending', 'each', 'end'),
  };
};

export const ContractEndsNoticeFlow = notice(
  'contract', 'Nightly: Contracts That End', 'Each night, tell HR and the manager once in good time, and once seven days before, that a contract ends.',
  'contract_end_date', 'contract_entered', 'contract_notice_days', 60,
);
export const ProbationEndsNoticeFlow = notice(
  'probation', 'Nightly: Probations That End', 'Each night, tell HR and the manager once in good time, and once seven days before, that a probation ends.',
  'probation_end_date', 'probation_entered', 'probation_notice_days', 30,
);

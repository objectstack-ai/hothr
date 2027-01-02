// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { ADMINISTRATORS, HR, chain, findAdministrators, findHr, findReachable, idsOf, otherwise, raw, when } from './_who';

/** Somebody who is HR as well reads it once. */
const TOLD_ADMINISTRATORS = 'vars.admin_people.map(p, p.id).filter(u, !(vars.to_hr && u in vars.hr_people.map(p, p.id)))';

/**
 * Who depends on somebody who leaves (docs/phases/06/design.md): the active people who
 * report to them, and the workers whose expenses they file. Nobody there, no notice.
 *
 * Two flows start this one: `./employee-leaving.flow.ts` when HR enters something, and
 * `./employee-leaving-nightly.flow.ts` for the administrators, seven days before. It is a
 * flow of its own so that both share one memory of which date the administrators were
 * told: the platform keeps that for each step, 90 days long.
 *
 * ⛔ It goes to nobody but HR and administrators, and does not name the planned last day: an
 * administrator of the organization, and whoever reads everything by a set of the platform, can
 * read the platform's log of notices and runs. They see there that somebody leaves, and about
 * when. The link to the record leads to the day.
 */
export const EmployeeDependentsNoticeFlow: Automation.Flow = {
  name: 'employee_dependents_notice',
  label: 'Notice: Who Depends on Somebody Who Leaves',
  description: 'Tell HR, or the administrators, who reports to somebody who leaves and for whom that person files expenses.',
  type: 'autolaunched',
  status: 'active',
  runAs: 'system',
  variables: [
    { name: 'employee_id', type: 'text', isInput: true },
    { name: 'to_hr', type: 'boolean', isInput: true },
    { name: 'to_admins', type: 'boolean', isInput: true },
  ],
  nodes: [
    { id: 'start', type: 'start', label: 'Start' },
    { id: 'get_employee', type: 'get_record', label: 'Find the Employee', config: { objectName: 'hr_employee', filter: { id: raw('vars.employee_id') }, outputVariable: 'employee' } },
    { id: 'check_account', type: 'decision', label: 'Has an Account?' },
    { id: 'get_reports', type: 'get_record', label: 'Find Who Reports to Them', config: { objectName: 'hr_employee', filter: { manager: raw('vars.employee.user'), status: 'active', id: { $ne: raw('vars.employee_id') } }, fields: ['id', 'name'], sort: [{ field: 'name', order: 'asc' }], limit: 1000, outputVariable: 'reports' } },
    { id: 'get_filed', type: 'get_record', label: 'Find Whom They File For', config: { objectName: 'hr_employee', filter: { expense_filer: raw('vars.employee.user'), status: 'active' }, fields: ['id', 'name'], sort: [{ field: 'name', order: 'asc' }], limit: 1000, outputVariable: 'filed' } },
    { id: 'check_anybody', type: 'decision', label: 'Anybody?' },
    ...findHr('vars.employee'),
    ...findAdministrators('vars.employee'),
    findReachable(HR, 'hr_people', 'get_hr_people'),
    findReachable(ADMINISTRATORS, 'admin_people', 'get_admin_people'),
    { id: 'check_hr', type: 'decision', label: 'HR?' },
    {
      id: 'tell_hr', type: 'notify', label: 'Tell HR',
      config: { recipients: [idsOf('hr_people')], ...notice() },
    },
    { id: 'check_admins', type: 'decision', label: 'Administrators?' },
    {
      id: 'tell_admins', type: 'notify', label: 'Tell the Administrators',
      config: { recipients: [raw(TOLD_ADMINISTRATORS)], dedupKey: '{{ employee.id }} {{ employee.dates_key }}', ...notice() },
    },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [
    ...chain('start', 'get_employee', 'check_account'),
    when('check_account', 'get_reports', 'Yes', 'vars.employee != null && vars.employee.user != null'),
    otherwise('check_account', 'end', 'No'),
    ...chain('get_reports', 'get_filed', 'check_anybody'),
    when('check_anybody', 'get_hr', 'Yes', 'size(vars.reports) + size(vars.filed) > 0'),
    otherwise('check_anybody', 'end', 'Nobody'),
    ...chain('get_hr', 'get_hr_sets', 'get_admins', 'get_hr_people', 'get_admin_people', 'check_hr'),
    when('check_hr', 'tell_hr', 'Yes', 'vars.to_hr && size(vars.hr_people) > 0'),
    otherwise('check_hr', 'check_admins', 'No'),
    ...chain('tell_hr', 'check_admins'),
    when('check_admins', 'tell_admins', 'Yes', `vars.to_admins && size(${TOLD_ADMINISTRATORS}) > 0`),
    otherwise('check_admins', 'end', 'No'),
    ...chain('tell_admins', 'end'),
  ] as Automation.Flow['edges'],
};

function notice() {
  const names = (list: string) => raw(`size(vars.${list}) == 0 ? "–" : joinNonEmpty(vars.${list}.map(r, r.name), ", ")`);
  return {
    template: 'hr_employee_dependents',
    sourceObject: 'hr_employee', sourceId: raw('vars.employee_id'),
    templateData: { employee: raw('vars.employee.name'), reports: names('reports'), filed: names('filed') },
  };
}

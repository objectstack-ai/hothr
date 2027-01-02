// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ORGANIZATION_ADMIN_GRANTS, P, cel } from '@objectstack/spec';
import { ADMIN_FULL_ACCESS } from '@objectstack/spec/identity';
import type * as Automation from '@objectstack/spec/automation';

const NOT_THEM = { $ne: cel`record.user` };
const IN_FORCE = [{ $or: [{ valid_until: null }, { valid_until: { $gt: cel`now()` } }] }];

/**
 * Nobody writes their own balance, and whose a balance is, is known by *Account*. An HR person
 * whose own record names no account yet can write a balance on it and be linked
 * afterwards. So when Account is filled with the user who last wrote *Granted* or
 * *Carried Over* on a balance of that employee, the other HR people and the
 * administrators are told, once per balance (docs/phases/04/design.md).
 */
export const LeaveBalanceOwnWriterNoticeFlow: Automation.Flow = {
  name: 'leave_balance_own_writer_notice',
  label: 'Notice: Leave Balance Entered by Its Own Employee',
  description: 'Tell HR and the administrators when the person who entered a balance gets the account of its employee.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (Account filled)',
      // A new employee has no balance yet.
      config: { objectName: 'hr_employee', triggerType: 'record-after-update', condition: P`record.user != null && record.user != previous.user` },
    },
    {
      id: 'get_balances', type: 'get_record', label: 'Find the Balances They Entered',
      config: {
        objectName: 'hr_leave_balance', fields: ['id', 'name'], limit: 200, outputVariable: 'balances',
        filter: { employee: cel`record.id`, $or: [{ granted_by: cel`record.user` }, { carried_by: cel`record.user` }] },
      },
    },
    { id: 'get_hr', type: 'get_record', label: 'Find the Other HR People', config: { objectName: 'sys_user_position', filter: { position: 'hr_specialist', user_id: NOT_THEM, $and: IN_FORCE }, limit: 200, outputVariable: 'hr' } },
    // HR by permission set is somebody it was given to directly, without the position.
    {
      id: 'get_admins', type: 'get_record', label: 'Find the Administrators, and HR by Permission Set',
      config: {
        objectName: 'sys_user_permission_set', limit: 200, outputVariable: 'admins',
        filter: { permission_set: { $in: [ADMIN_FULL_ACCESS, ...ORGANIZATION_ADMIN_GRANTS, 'hr_specialist'] }, user_id: NOT_THEM, $and: IN_FORCE },
      },
    },
    {
      id: 'each', type: 'loop', label: 'Each Balance',
      config: {
        collection: cel`vars.balances`,
        iteratorVariable: 'balance',
        body: {
          nodes: [{
            id: 'one', type: 'try_catch', label: 'One Balance',
            config: {
              try: {
                nodes: [{
                  id: 'tell', type: 'notify', label: 'Tell HR and the Administrators',
                  config: {
                    recipients: [cel`vars.hr.map(h, h.user_id)`, cel`vars.admins.map(a, a.user_id)`],
                    template: 'hr_leave_balance_own_writer',
                    sourceObject: 'hr_leave_balance',
                    sourceId: cel`balance.id`,
                    templateData: { balance: cel`balance.name` },
                  },
                }],
                edges: [],
              },
              // One that cannot be sent does not keep the others back.
              catch: { nodes: [{ id: 'not_told', type: 'assignment', label: 'Not Told', config: { assignments: { told: false } } }], edges: [] },
            },
          }],
          edges: [],
        },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_balances', type: 'default' },
    { id: 'e_balances', source: 'get_balances', target: 'get_hr', type: 'default' },
    { id: 'e_hr', source: 'get_hr', target: 'get_admins', type: 'default' },
    { id: 'e_admins', source: 'get_admins', target: 'each', type: 'default' },
    { id: 'e_end', source: 'each', target: 'end', type: 'default' },
  ],
};

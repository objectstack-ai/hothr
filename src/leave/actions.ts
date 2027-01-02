// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P } from '@objectstack/spec';
import type { Action } from '@objectstack/spec/ui';
const MINE = 'has(record.owner_id) && record.owner_id == current_user.id';
const HR = '"hr_specialist" in current_user.positions';
const step = (name: string, label: string, icon: string, from: string, to: string, extra: Partial<Action> = {}): Action => ({
  name, label, icon, objectName: 'hr_leave_request', operation: 'update', patch: { status: to }, locations: ['record'],
  visible: { dialect: 'cel', source: `record.status == "${from}" && (${MINE} || ${HR})` } as never, refreshAfter: true, ...extra,
} as Action);
export const leaveActions: Action[] = [
  step('submit_leave_request', 'Submit', 'send', 'draft', 'submitted', { variant: 'primary', successMessage: 'Sent for approval.' }),
  step('reopen_leave_request', 'Back to Draft', 'undo-2', 'rejected', 'draft'),
  step('cancel_leave_request', 'Cancel Leave', 'circle-x', 'approved', 'cancelled', { confirmText: 'Cancel this leave? Its days go back to the balance.' }),
  {
    name: 'end_leave_early', label: 'End Early', icon: 'calendar-minus', objectName: 'hr_leave_request', type: 'script', locations: ['record'],
    visible: P`record.status == "approved" && "hr_specialist" in current_user.positions`, refreshAfter: true,
    params: [{ name: 'end_date', label: 'Last Day', type: 'date', required: true }, { name: 'ends_midday', label: 'Ends at Midday', type: 'boolean', required: false }],
    body: { language: 'js', capabilities: ['api.read', 'api.write'], timeoutMs: 10000, source: `
      const say = (m, s) => Object.assign(new Error(m), { code: 'CONFLICT', status: s, userMessage: m });
      const pos = (ctx.session && ctx.session.positions) || [];
      const admin = pos.some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p));
      if (!pos.includes('hr_specialist') && !admin) throw say('Only HR ends a leave early.', 403);
      const R = ctx.api.object('hr_leave_request');
      const r = await R.findOne({ where: { id: String(ctx.recordId) } });
      if (!r || r.status !== 'approved') throw say('Only an approved leave is ended early.', 409);
      if (!admin && String(r.owner_id || '') === String(ctx.session.userId)) throw say('Another HR person or an administrator changes your own leave.', 403);
      const day = String(input.end_date).slice(0, 10);
      if (day < String(r.start_date).slice(0, 10) || day > String(r.end_date).slice(0, 10)) throw say('The new last day lies within the leave.', 409);
      if (day === String(r.end_date).slice(0, 10) && r.ends_midday && !input.ends_midday) throw say('The new last day lies within the leave.', 409);
      await R.update({ id: r.id, end_date: day, ends_midday: Boolean(input.ends_midday) }, { where: { id: r.id } });
      return { id: r.id };` },
  } as Action,
  {
    name: 'grant_leave', label: 'Grant for a Year', icon: 'calendar-plus', objectName: 'hr_leave_balance', type: 'script', locations: ['list'],
    visible: P`"hr_specialist" in current_user.positions`, refreshAfter: true, successMessage: 'Granted.',
    params: [
      { name: 'leave_type', label: 'Leave Type', type: 'lookup', reference: 'hr_leave_type', required: true },
      { name: 'starts_on', label: 'From', type: 'date', required: true },
      { name: 'granted', label: 'Days', type: 'number', required: true },
      { name: 'types', label: 'Employment Types', type: 'select', multiple: true, required: false, options: [{ value: 'full_time', label: 'Full-time' }, { value: 'part_time', label: 'Part-time' }, { value: 'temporary', label: 'Temporary' }, { value: 'intern', label: 'Intern' }] },
    ],
    body: { language: 'js', capabilities: ['api.read', 'api.write'], timeoutMs: 30000, source: `
      if (!((ctx.session && ctx.session.positions) || []).includes('hr_specialist')) throw Object.assign(new Error('Only HR grants leave.'), { code: 'FORBIDDEN', status: 403 });
      const B = ctx.api.object('hr_leave_balance');
      const from = String(input.starts_on).slice(0, 10);
      const end = new Date(from + 'T00:00:00Z'); end.setUTCFullYear(end.getUTCFullYear() + 1); end.setUTCDate(end.getUTCDate() - 1);
      const until = end.toISOString().slice(0, 10);
      const where = { leave_type: String(input.leave_type) };
      const people = await ctx.api.object('hr_employee').find({ where: { status: 'active' }, fields: ['id', 'user', 'employment_type'], top: 10000 });
      const have = new Map((await B.find({ where: where, fields: ['id', 'employee', 'granted', 'starts_on', 'ends_on'], top: 10000 })).filter((b) => String(b.starts_on).slice(0, 10) <= until && String(b.ends_on).slice(0, 10) >= from).map((b) => [String(b.employee), b]));
      let made = 0, kept = 0, self = 0, other = 0;
      for (const p of people) {
        if (input.types && input.types.length && !input.types.includes(p.employment_type)) { other++; continue; }
        const b = have.get(String(p.id));
        if (b && b.granted != null) { kept++; continue; }
        if (p.user && String(p.user) === String(ctx.session.userId)) { self++; continue; }
        if (b) { await B.update({ id: b.id, granted: Number(input.granted) }, { where: { id: b.id } }); made++; continue; }
        await B.insert({ employee: String(p.id), leave_type: where.leave_type, starts_on: from, ends_on: until, granted: Number(input.granted) });
        made++;
      }
      return { made: made, kept: kept, self: self, other: other };` },
  } as Action,
];

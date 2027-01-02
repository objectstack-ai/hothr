// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineStack, type ObjectStackDefinition } from '@objectstack/spec';

import { withFlowStepEnglish } from '../base/translations/_flow-step-english';
import { CancelLeaveRequestAction, EndLeaveEarlyAction, GrantLeaveAction, ReopenLeaveRequestAction, SubmitLeaveRequestAction } from './actions';
import { HrLeaveManual } from './books';
import { leaveTypeSeeds } from './data';
import { LeaveApprovedDataset, LeaveRemainingDataset } from './datasets';
import {
  LeaveApproverReassignFlow, LeaveBalanceOwnWriterNoticeFlow, LeaveCancelledNoticeFlow, LeaveEndedEarlyNoticeFlow, LeaveFollowsEmployeeFlow,
  LeaveNightlyFlow, LeaveRequestApprovalFlow, LeaveRequestNotAskedFlow, leaveNoticeTemplates,
} from './flows';
import { leaveNavigation } from './navigation';
import { LeaveBalance, LeaveDocument, LeaveRequest, LeaveType } from './objects';
import { leaveBalanceHook, leaveDocumentHook, leaveRequestHook, leaveTypeHook } from './objects/hooks';
import { LeaveApproverReadSharingRule, LeaveManagerReadSharingRule } from './sharing';
import { LeaveTranslations } from './translations';
import { LeaveFlowStepTranslations } from './translations/flow-steps';
import { LeaveBalanceViews, LeaveRequestViews, LeaveTypeViews } from './views';

export const leaveFlows = [
  LeaveRequestApprovalFlow, LeaveApproverReassignFlow, LeaveRequestNotAskedFlow, LeaveFollowsEmployeeFlow, LeaveNightlyFlow,
  LeaveCancelledNoticeFlow, LeaveEndedEarlyNoticeFlow, LeaveBalanceOwnWriterNoticeFlow,
];

/**
 * `app.objectstack.hothr.leave`: leave, a `type: 'module'` package that adds its
 * entries to the app of HotHR, switched on or off per tenant. It depends on the
 * base package only. The design is docs/phases/04/design.md.
 */
export const leaveStack: ObjectStackDefinition = defineStack({
  manifest: {
    id: 'app.objectstack.hothr.leave',
    name: 'HotHR Leave',
    namespace: 'hr',
    version: '0.1.0',
    type: 'module',
    description: 'HotHR leave module — the kinds of leave, the days that HR grants each year, and the requests that take from them.',
    engines: { protocol: '^19.0.0' },
    dependencies: { 'app.objectstack.hothr': '^0.1.0' },
    navigationContributions: leaveNavigation,
  },
  requires: ['automation', 'triggers', 'approvals', 'sharing'],
  objects: [LeaveType, LeaveBalance, LeaveRequest, LeaveDocument],
  hooks: [leaveTypeHook, leaveBalanceHook, leaveRequestHook, leaveDocumentHook].flat(),
  views: [LeaveRequestViews, LeaveBalanceViews, LeaveTypeViews],
  actions: [SubmitLeaveRequestAction, ReopenLeaveRequestAction, CancelLeaveRequestAction, EndLeaveEarlyAction, GrantLeaveAction],
  sharingRules: [LeaveApproverReadSharingRule, LeaveManagerReadSharingRule],
  flows: leaveFlows,
  emailTemplates: leaveNoticeTemplates,
  books: [HrLeaveManual],
  datasets: [LeaveApprovedDataset, LeaveRemainingDataset],
  data: leaveTypeSeeds,
  translations: [LeaveTranslations, withFlowStepEnglish(LeaveFlowStepTranslations, leaveFlows)],
});

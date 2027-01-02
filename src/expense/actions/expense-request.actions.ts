// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Action } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

/**
 * The traveler's four one-click steps on a travel request (hotcrm#2578).
 *
 * Each is a declarative update, so it writes AS THE CALLER: the same write as
 * writing the status through the API, judged by the object's state machine and by
 * `expense_request_decision_guard`. A script body would run as the system and
 * skip those person-side rules. An assistant does not write Submitted, Cancelled
 * or Closed itself: the guard refuses it, and the person's yes runs the action as the
 * person.
 *
 * - **Submit** (Draft): starts `expense_request_approval`, which asks the
 *   traveler's manager.
 * - **Back to Draft** (Rejected): the request is corrected and sent again, as a
 *   rejected expense report is. On Submitted it is for a request whose approval
 *   did not open (#38), five minutes after the last change; once an approval is open,
 *   the platform hides the button and refuses the write.
 * - **Cancel** (Approved): the trip is called off, or its plan changed; a new
 *   plan is a new request, since the planned values lock on approval. Refused once a
 *   report of the trip is paid (#84): that trip is closed.
 * - **Close Trip** (Approved): the trip is over. A request closes by itself when
 *   its last open expense report is paid after its end date (#56); this is for
 *   every other one, at any time. It asks first, and names the trip: a bare
 *   "Close" reads as closing the page in some languages.
 *
 * Shown to the traveler (the owner) only. The approver it is shared to and the
 * sets that read every request (finance) would otherwise be offered a step
 * that is not theirs. The form does not offer Status at all.
 */
export const SubmitExpenseRequestAction: Action = {
  name: 'submit_expense_request',
  label: 'Submit',
  objectName: 'hr_expense_request',
  icon: 'send',
  operation: 'update',
  patch: { status: 'submitted' },
  locations: ['record'],
  variant: 'primary',
  visible: P`has(record.status) && record.status == "draft" && has(record.owner_id) && record.owner_id == current_user.id`,
  successMessage: 'Travel request {{ record.name }} submitted for approval.',
  refreshAfter: true,
  // F4b (hotcrm#2617): sends the request to the approver.
  ai: {
    exposed: true,
    requiresConfirmation: true,
    description: 'Submits one of the caller\'s Draft travel requests for approval. Ask the person before running it.',
  },
};

export const ReopenExpenseRequestAction: Action = {
  name: 'reopen_expense_request',
  label: 'Back to Draft',
  objectName: 'hr_expense_request',
  icon: 'undo-2',
  operation: 'update',
  patch: { status: 'draft' },
  locations: ['record'],
  visible: P`has(record.status) && (record.status == "rejected" || record.status == "submitted") && has(record.owner_id) && record.owner_id == current_user.id`,
  successMessage: 'Travel request {{ record.name }} is back in Draft.',
  refreshAfter: true,
  // Not opened to an assistant: its skill names every action it may take.
};

export const CancelExpenseRequestAction: Action = {
  name: 'cancel_expense_request',
  label: 'Cancel Trip',
  objectName: 'hr_expense_request',
  icon: 'circle-x',
  operation: 'update',
  patch: { status: 'cancelled' },
  locations: ['record'],
  visible: P`has(record.status) && record.status == "approved" && has(record.owner_id) && record.owner_id == current_user.id`,
  confirmText: 'Cancel this trip? A cancelled request cannot be reopened; file a new one for a new plan.',
  successMessage: 'Travel request {{ record.name }} cancelled.',
  refreshAfter: true,
  // F4b (hotcrm#2617): a cancelled request cannot be reopened.
  ai: {
    exposed: true,
    requiresConfirmation: true,
    description: 'Cancels one of the caller\'s Approved travel requests: the trip is called off or its plan changed. Cannot be undone; a new plan is a new request. Refused once an expense report of the trip is paid: close the trip instead. Ask the person before running it.',
  },
};

export const CloseExpenseRequestAction: Action = {
  name: 'close_expense_request',
  label: 'Close Trip',
  objectName: 'hr_expense_request',
  icon: 'circle-check',
  operation: 'update',
  patch: { status: 'closed' },
  locations: ['record'],
  visible: P`has(record.status) && record.status == "approved" && has(record.owner_id) && record.owner_id == current_user.id`,
  confirmText: 'Close this trip? An expense that comes later can still be sent with Submit for a Trip, which sets the request back to Approved.',
  successMessage: 'Travel request {{ record.name }} closed.',
  refreshAfter: true,
  // F4b (hotcrm#2617): it ends the trip, so it is asked first.
  ai: {
    exposed: true,
    requiresConfirmation: true,
    description: 'Closes one of the caller\'s Approved travel requests once the trip is over. It goes back to Approved when a late expense is submitted for it. Ask the person before running it.',
  },
};

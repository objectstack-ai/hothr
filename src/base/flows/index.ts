// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { EmployeeCopyNightlyFlow } from './employee-copy-nightly.flow';
import { EmployeeFollowsUserFlow } from './employee-follows-user.flow';
import { BankAccountNoticeFlow, BankAccountDeletedNoticeFlow } from './bank-account-notice.flow';
import { EmployeeAccountNoticeFlow } from './employee-account-notice.flow';
import { FinanceAmountNoticeFlow } from './finance-amount-notice.flow';
import { EmployeeDependentsNoticeFlow } from './employee-dependents-notice.flow';
import { EmployeeLeavingFlow } from './employee-leaving.flow';
import { EmployeeLeavingNightlyFlow } from './employee-leaving-nightly.flow';
import { ContractEndsNoticeFlow, ProbationEndsNoticeFlow } from './employee-date-notices.flow';
import { EmployeeDataReviewNoticeFlow, EmployeeKeepDataNightlyFlow } from './employee-data-nightly.flow';

/** Those about the dates of an employee (docs/phases/06/design.md). */
export const dateFlows = [
  EmployeeDependentsNoticeFlow, EmployeeLeavingFlow, EmployeeLeavingNightlyFlow, ContractEndsNoticeFlow, ProbationEndsNoticeFlow, EmployeeKeepDataNightlyFlow, EmployeeDataReviewNoticeFlow,
];

export const baseFlows = [
  EmployeeFollowsUserFlow, EmployeeCopyNightlyFlow, BankAccountNoticeFlow, BankAccountDeletedNoticeFlow, EmployeeAccountNoticeFlow, FinanceAmountNoticeFlow,
  ...dateFlows,
];

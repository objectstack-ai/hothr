// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { EmployeeCopyNightlyFlow } from './employee-copy-nightly.flow';
import { EmployeeFollowsUserFlow } from './employee-follows-user.flow';
import { BankAccountNoticeFlow, BankAccountDeletedNoticeFlow } from './bank-account-notice.flow';
import { EmployeeAccountNoticeFlow } from './employee-account-notice.flow';
import { FinanceAmountNoticeFlow } from './finance-amount-notice.flow';

export const baseFlows = [EmployeeFollowsUserFlow, EmployeeCopyNightlyFlow, BankAccountNoticeFlow, BankAccountDeletedNoticeFlow, EmployeeAccountNoticeFlow, FinanceAmountNoticeFlow];

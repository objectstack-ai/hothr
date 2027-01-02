// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** What the person reads when a report went out with a sign (#58): one set for both submits. */
const submitOutcomes = {
  no_receipt: 'Submitted. Expenses without a receipt: {{ result.no_receipt }}. You can still attach it on the expense.',
  number_repeated: 'Submitted. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. If that is a mistake, recall the report in My Reports.',
  both_signs: 'Submitted. Expenses without a receipt: {{ result.no_receipt }}. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. Recall the report in My Reports to correct it.',
  several: 'Submitted: {{ result.count }} reports, one for each person. Follow them in My Reports.',
  several_no_receipt: 'Submitted: {{ result.count }} reports, one for each person. Expenses without a receipt: {{ result.no_receipt }}. You can still attach it on the expense.',
  several_number_repeated: 'Submitted: {{ result.count }} reports, one for each person. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. If that is a mistake, recall the report in My Reports.',
  several_both_signs: 'Submitted: {{ result.count }} reports, one for each person. Expenses without a receipt: {{ result.no_receipt }}. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. Recall the report in My Reports to correct it.',
};

/**
 * English (en) — the expense module's own translations (hotcrm#2556, hotcrm#2559): every
 * row whose target this package registers. The object's rows moved here from
 * Project Delivery with the object. Why per package: `./index.ts`.
 */
export const en: TranslationData = {
  objects: {
    hr_expense: {
      label: 'Expense',
      pluralLabel: 'Expenses',
      description: 'A cost a person spent for the company, with its receipt',
      fields: {
        owner_id: { label: 'Recorded By' },
        name: { label: 'Description' },
        filed_for: { label: 'For', help: 'The worker who spent the money, when somebody else files it.' },
        expense_date: { label: 'Date', help: 'The day the money was spent, such as the day a hotel was paid in advance. Not in the future.' },
        category: {
          label: 'Category',
          options: {
            travel: 'Transport',
            lodging: 'Lodging',
            meals: 'Meals',
            equipment: 'Equipment',
            other: 'Other',
          },
        },
        amount: { label: 'Amount' },
        original_amount: { label: 'Original Amount', help: 'The amount on a receipt in another currency. Leave empty otherwise.' },
        original_currency: { label: 'Original Currency', help: 'The currency on the receipt, such as EUR. Kept only with an original amount.' },
        paid_by: {
          label: 'Paid By',
          help: 'The employee, who is paid back, or the company.',
          options: {
            employee: 'Employee',
            company: 'Company',
          },
        },
        merchant: { label: 'Merchant' },
        receipt_number: { label: 'Receipt Number' },
        receipt_count: { label: 'Receipts', help: 'How many files are attached.' },
        no_receipt: { label: 'No Receipt', help: 'Nothing is attached to this expense.' },
        receipt_number_repeated: { label: 'Number Reused', help: 'The receipt number is on another expense too.' },
        receipt_key: { label: 'Receipt Number, Compared' },
        source: {
          label: 'Source',
          help: 'Typed by a person, written by an agent, or imported.',
          options: {
            manual: 'Manual',
            agent: 'Agent',
            import: 'Import',
          },
        },
        is_billable: {
          label: 'Billable',
          help: 'Whether this expense is passed on to the customer.',
        },
        hr_expense_report: { label: 'Expense Report' },
        status: {
          label: 'Status',
          options: {
            draft: 'Draft',
            submitted: 'Submitted',
            approved: 'Approved',
            rejected: 'Rejected',
          },
        },
        approver: { label: 'Approver' },
        notes: { label: 'Notes' },
        review_notes: { label: 'Review Notes', help: 'What a check found, for the approver to read.' },
      },
      _views: {
        all_expenses: { label: 'All Expenses' },
        my_expenses: {
          label: 'My Expenses',
          emptyState: {
            title: 'No expenses yet',
            message: 'Choose New Expense, enter what you spent and attach the receipt. Then choose Submit for Reimbursement on it.',
          },
          bulkActions: {
            delete: { label: 'Delete', confirmLabel: 'Delete', confirmText: 'Delete {{count}} expense(s)? They go to the recycle bin, where an administrator can restore them.' },
          },
        },
      },
      _sections: {
        basic: { label: 'Expense' },
      },
      _validations: {
        expense_status_progression: { message: 'This status change is not allowed. An expense follows its report: Draft → Submitted → Approved or Rejected, and back to Draft when the report is recalled or corrected.' },
        expense_amount_decimals: { message: 'Amount can have at most two decimals.' },
        expense_amount_zero: { message: 'Amount cannot be 0. Enter what was paid.' },
        expense_date_future: { message: 'Date cannot be in the future. Enter the day the money was spent, also when it was paid in advance.' },
      },
      _actions: {
        submit_for_reimbursement: { label: 'Submit for Reimbursement', successMessage: 'Submitted for reimbursement. Follow it in My Reports.', outcomeMessages: submitOutcomes },
        submit_trip_for_reimbursement: {
          label: 'Submit for a Trip',
          description: 'Report these expenses on one of your approved or closed travel requests.',
          submitText: 'Submit',
          successMessage: 'Submitted for reimbursement against the travel request. Follow it in My Reports.',
          outcomeMessages: submitOutcomes,
          notices: {
            no_receipt: { body: 'This expense has no receipt.' },
            number_repeated: { body: 'The receipt number of this expense is used on another expense too.' },
          },
          params: {
            hr_expense_request: { label: 'Travel Request', helpText: 'Your travel request these expenses were spent on, approved or closed. A closed one goes back to Approved.' },
          },
        },
      },
    },
    hr_expense_report: {
      label: 'Expense Report',
      pluralLabel: 'Expense Reports',
      description: 'Expenses sent together to be approved and paid back',
      fields: {
        owner_id: { label: 'Submitted By' },
        filed_for: { label: 'For', help: 'The worker who spent the money, when somebody else files it.' },
        pay_to: { label: 'Pay To' },
        payee_id: { label: 'Payee ID' },
        payee_name: { label: 'Payee' },
        filed_for_user: { label: 'Worker Account' },
        report_number: { label: 'Report Number' },
        name: { label: 'Title' },
        customer: { label: 'Customer', help: 'The customer the spend was for, when there is one.' },
        total_amount: { label: 'Total' },
        reimbursable_amount: { label: 'To Pay Back', help: 'The expenses the employee paid themselves.' },
        expenses_without_receipt: { label: 'Without Receipt', help: 'How many expenses have nothing attached.' },
        expenses_with_repeated_number: { label: 'Number Reused', help: 'How many expenses have a receipt number that is on another expense too.' },
        status: {
          label: 'Status',
          options: {
            draft: 'Draft',
            submitted: 'Submitted',
            approved: 'Approved',
            paid: 'Paid',
            rejected: 'Rejected',
          },
        },
        approver: { label: 'Approver' },
        first_approver: { label: 'First Approver' },
        rejection_reason: { label: 'Reason for Rejection', help: 'What the person who rejected it wrote.' },
        finance_review_amount: { label: 'Finance Decides From', help: 'With this total or more, a Finance Manager decides too. Taken from the company\'s setting when the report was submitted.' },
        submitted_date: { label: 'Submitted On' },
        approved_date: { label: 'Approved On' },
        description: { label: 'Remarks' },
        review_notes: { label: 'Review Notes', help: 'What a check found, for the approver to read.' },
        hr_expense_request: { label: 'Travel Request', help: 'The approved travel request these expenses were spent on.' },
        request_cancelled: { label: 'Trip Cancelled', help: 'Whether the traveler cancelled the trip. None of its reports was paid when it was cancelled.' },
        request_estimated_amount: { label: 'Trip Estimate', help: 'The estimated amount on the travel request.' },
        request_reported_amount: { label: 'Reported for the Trip', help: "The totals of the travel request's submitted, approved and paid reports." },
        request_over_estimate: { label: 'Over the Trip Estimate' },
        payment_date: { label: 'Paid On' },
        payment_reference: { label: 'Payment Reference' },
        pay_today: { label: 'Today' },
      },
      _views: {
        all_expense_reports: { label: 'All Expense Reports' },
        my_expense_reports: {
          label: 'My Reports',
          emptyState: {
            title: 'No expense reports yet',
            message: 'Open Expenses and choose Submit for Reimbursement on what you spent. The report is made for you and appears here.',
          },
        },
        expense_reports_to_approve: {
          label: 'Reports to Approve',
          emptyState: {
            title: 'Nothing waiting for your approval here',
            message: 'Some approvals appear only under Approvals on the home page. Look there too.',
          },
        },
        expense_reports_to_pay: {
          label: 'Reports to Pay',
          bulkActions: {
            mark_expense_reports_paid: { confirmText: 'Mark {{count}} expense reports as paid, all with one date and one reference? If one of them cannot be marked, none is.' },
          },
        },
      },
      _sections: {
        basic: { label: 'Expense Report' },
        trip: { label: 'Travel Request' },
        payment: { label: 'Payment' },
      },
      _validations: {
        expense_report_status_progression: { message: 'This status change is not allowed. A report moves Draft → Submitted → Approved → Paid; a submitted report can be recalled to Draft, and a rejected one goes back to Draft to be corrected.' },
      },
      _actions: {
        submit_expense_report: { label: 'Submit', successMessage: 'Expense report {{ record.name }} submitted for approval.' },
        reopen_expense_report: { label: 'Back to Draft', successMessage: 'Expense report {{ record.name }} is back in Draft.' },
        mark_expense_report_paid: {
          label: 'Mark as Paid',
          successMessage: 'Expense report {{ record.name }} marked as paid.',
          description: 'Check who is paid back, how much and to which bank account. If no bank account is listed, HotHR has none for this person.',
          submitText: 'Mark as Paid',
          preflight: {
            fields: { '': 'Bank Account', '0.bank_name': 'Bank and Branch' },
            columns: { '': { account_holder: 'Account Holder', account_number: 'Account Number' } },
          },
          params: {
            payee: { label: 'Pay To' },
            payment_date: { label: 'Paid On' },
            payment_reference: { label: 'Payment Reference' },
          },
        },
        mark_expense_reports_paid: {
          label: 'Mark as Paid',
          successMessage: 'Reports marked as paid: {{ result.count }}. Total to pay back: {{ result.total | number:2 }}.',
          params: {
            payment_date: { label: 'Paid On', helpText: 'Leave it empty for today.' },
            payment_reference: { label: 'Payment Reference' },
          },
        },
        undo_expense_report_paid: {
          label: 'Undo Mark as Paid',
          confirmText: 'Set this expense report back to Approved? Paid On and Payment Reference are emptied and stay in the history, and the employee gets a notice. A trip that a payment closed is Approved again.',
          successMessage: 'Expense report {{ record.name }} is Approved again.',
        },
      },
    },
    // The travel request (hotcrm#2578).
    hr_expense_request: {
      label: 'Travel Request',
      pluralLabel: 'Travel Requests',
      description: 'Asking before a trip: where, when, why and roughly how much',
      fields: {
        owner_id: { label: 'Traveler' },
        request_number: { label: 'Request Number' },
        name: { label: 'Purpose' },
        destination: { label: 'Destination' },
        start_date: { label: 'Start Date' },
        end_date: { label: 'End Date' },
        days: { label: 'Days' },
        customer: { label: 'Customer' },
        estimated_amount: { label: 'Estimated Amount', help: 'One total for the whole trip, whoever pays.' },
        reported_amount: { label: 'Reported Amount', help: "The totals of this request's submitted, approved and paid expense reports." },
        estimate_difference: { label: 'Difference from Estimate', help: 'Reported minus estimated. Above zero is over the estimate.' },
        over_estimate: { label: 'Over the Estimate' },
        itinerary: { label: 'Itinerary' },
        notes: { label: 'Notes' },
        source: {
          label: 'Source',
          help: 'Typed by a person, written by an agent, or imported.',
          options: {
            manual: 'Manual',
            agent: 'Agent',
            import: 'Import',
          },
        },
        status: {
          label: 'Status',
          options: {
            draft: 'Draft',
            submitted: 'Submitted',
            approved: 'Approved',
            rejected: 'Rejected',
            cancelled: 'Cancelled',
            closed: 'Closed',
          },
        },
        approver: { label: 'Approver' },
        rejection_reason: { label: 'Reason for Rejection', help: 'What the person who rejected it wrote.' },
        closed_by_payment: { label: 'Closed by a Payment' },
        review_notes: { label: 'Review Notes', help: 'What an assistant or a rule found, for the approver to read.' },
      },
      _views: {
        all_travel_requests: { label: 'All Travel Requests' },
        my_travel_requests: {
          label: 'My Travel Requests',
          emptyState: {
            title: 'No travel requests yet',
            message: 'To ask before a trip, choose New Travel Request, then Submit. You can send expenses without one.',
          },
        },
        travel_requests_to_approve: {
          label: 'Requests to Approve',
          emptyState: {
            title: 'Nothing waiting for your approval here',
            message: 'Some approvals appear only under Approvals on the home page. Look there too.',
          },
        },
      },
      _sections: {
        trip: { label: 'Trip' },
        spend: { label: 'Spending' },
        review: { label: 'Approval' },
      },
      _validations: {
        expense_request_dates: { message: 'End Date must be on or after Start Date.' },
        expense_request_status_progression: { message: 'This status change is not allowed. A travel request moves Draft → Submitted → Approved or Rejected; a rejected request goes back to Draft to be corrected; an approved one is Cancelled before the trip or Closed after it.' },
      },
      _actions: {
        submit_expense_request: { label: 'Submit', successMessage: 'Travel request {{ record.name }} submitted for approval.' },
        reopen_expense_request: { label: 'Back to Draft', successMessage: 'Travel request {{ record.name }} is back in Draft.' },
        cancel_expense_request: { label: 'Cancel Trip', confirmText: 'Cancel this trip? A cancelled request cannot be reopened; file a new one for a new plan.', successMessage: 'Travel request {{ record.name }} cancelled.' },
        close_expense_request: { label: 'Close Trip', confirmText: 'Close this trip? An expense that comes later can still be sent with Submit for a Trip, which sets the request back to Approved.', successMessage: 'Travel request {{ record.name }} closed.' },
      },
    },
    hr_expense_request_line: {
      label: 'Itinerary Line',
      pluralLabel: 'Itinerary Lines',
      description: 'One leg of a trip: what to book, from where to where, and when',
      fields: {
        hr_expense_request: { label: 'Travel Request' },
        line_number: { label: 'Line #' },
        kind: {
          label: 'Kind',
          options: {
            flight: 'Flight',
            train: 'Train',
            car: 'Car',
            hotel: 'Hotel',
            other: 'Other',
          },
        },
        origin: { label: 'From' },
        destination: { label: 'To', help: 'Where this leg goes, or where the hotel is.' },
        start_date: { label: 'Start Date' },
        end_date: { label: 'End Date', help: 'For a hotel, the day you check out. Leave empty for a one-day leg.' },
        details: { label: 'Details', help: 'Seat, hotel or other wishes.' },
        booking_reference: { label: 'Booking Reference', help: 'The confirmation, written after booking by the traveler or an assistant acting for them.' },
      },
      _views: {
        all_itinerary_lines: { label: 'All Itinerary Lines' },
      },
      _sections: {
        leg: { label: 'Leg' },
        booking: { label: 'Booking' },
      },
      _validations: {
        expense_request_line_dates: { message: 'End Date must be on or after Start Date.' },
      },
    },
    hr_expense_standard: {
      label: 'Expense Standard',
      pluralLabel: 'Expense Standards',
      description: 'A rule the company states about what may be spent, read by people and assistants; nothing in the product enforces it',
      fields: {
        owner_id: { label: 'Owner' },
        name: { label: 'Name', help: 'For example "Hotel, tier-1 cities".' },
        category: {
          label: 'Category',
          help: 'The expense category this standard is about. Empty means any category.',
          options: {
            travel: 'Transport',
            lodging: 'Lodging',
            meals: 'Meals',
            equipment: 'Equipment',
            other: 'Other',
          },
        },
        limit_amount: { label: 'Limit', help: "The most that may be spent, in the organization's currency. Leave empty for a rule in words only." },
        limit_per: {
          label: 'Per',
          help: 'What the limit is counted per.',
          options: {
            night: 'Night',
            day: 'Day',
            item: 'Item',
            trip: 'Trip',
          },
        },
        applies_to: { label: 'Applies To', help: 'Who and where, in words: for example "Managers and above" or "Tier-1 cities".' },
        details: { label: 'Details', help: 'What a number cannot say: exceptions, what is included, whom to ask.' },
        is_active: { label: 'Active', help: 'Clear it to retire a standard without deleting it.' },
      },
      _views: {
        all_expense_standards: { label: 'Expense Standards' },
      },
      _sections: {
        basic: { label: 'Expense Standard' },
      },
    },
  },
  // Step names the approval request shows the submitter and the approvers.
  flows: {
    expense_report_approval: {
      label: 'Expense Report Approval',
      approvals: {
        approver_review: { label: 'Manager Review' },
        finance_review: { label: 'Finance Manager Review' },
      },
    },
    expense_request_approval: {
      label: 'Travel Request Approval',
      approvals: {
        approver_review: { label: 'Manager Review' },
      },
    },
  },
  apps: {
    // The app is the base package's; these are the entries this module adds to it.
    hr_hothr: {
      label: 'HR',
      navigation: {
        nav_expenses: { label: 'Expenses' },
        nav_expense_reports: { label: 'Expense Reports' },
        nav_expense_reports_to_pay: { label: 'Expense Reports' },
        nav_travel_requests: { label: 'Travel Requests' },
        nav_expense_standards: { label: 'Expense Standards' },
        nav_settings: { label: 'HR Settings' },
      },
    },
  },
  datasets: {
    hr_expense_spend: {
      label: 'Expenses',
      description: 'What was spent for the company, by the day it was spent. Finance sees everybody. Anybody else sees their own and the reports that wait or waited for their approval, so for them a department may be incomplete.',
      dimensions: {
        department: { label: 'Department', description: 'The department, today, of the person who recorded it, not of the worker it was filed for, without the departments below it. Somebody who moved takes their earlier expenses along. Only finance sees a whole department. For anybody else the amount beside a department holds only their own and what was sent to them for approval, so it is not the department\'s total; for somebody who approves nothing it is their own amount alone. A department that is missing may be one they cannot see.' },
        person: { label: 'Person', description: 'Who recorded the expense and submitted the report. For a worker without an account this is the person who files for them, not the worker; split by Filed For to tell them apart. Somebody who approves also sees the people whose reports they approve; what is their own is only the row with their name.' },
        filed_for: { label: 'Filed For', description: 'The worker without an account whose money it was. Empty when the person recorded their own.' },
        category: { label: 'Category', description: 'Transport (tickets and local travel), lodging, meals, equipment or other.' },
        paid_by: { label: 'Paid By', description: 'The employee, who is paid back, or the company.' },
        expense_date: { label: 'Date', description: 'The day the money was spent.' },
      },
      measures: {
        expense_amount: { label: 'Total Expenses', description: 'Approved expenses, by the day the money was spent, whether the employee or the company paid. Drafts, expenses waiting for approval and rejected ones are not in it.' },
        travel_amount: { label: 'Travel Expenses', description: 'Approved transport and lodging, by the day the money was spent, whoever paid. Meals on a trip are not in it, because a report need not name the trip it belongs to.' },
        pending_amount: { label: 'Expenses Waiting for Approval', description: 'Expenses on submitted reports that are not decided yet, whoever paid.' },
      },
    },
    hr_expense_payment: {
      label: 'Reimbursements',
      description: 'What employees paid themselves and get back: approved, still owed and paid back. Finance sees everybody. Anybody else sees their own and the reports that wait or waited for their approval, so for them a department may be incomplete.',
      dimensions: {
        department: { label: 'Department', description: 'The department, today, of the person who recorded it, not of the worker it was filed for, without the departments below it. Somebody who moved takes their earlier expenses along. Only finance sees a whole department. For anybody else the amount beside a department holds only their own and what was sent to them for approval, so it is not the department\'s total; for somebody who approves nothing it is their own amount alone. A department that is missing may be one they cannot see.' },
        person: { label: 'Person', description: 'Who recorded the expense and submitted the report. For a worker without an account this is the person who files for them, not the worker; split by Filed For to tell them apart. Somebody who approves also sees the people whose reports they approve; what is their own is only the row with their name.' },
        filed_for: { label: 'Filed For', description: 'The worker without an account whose money it was. Empty when the person recorded their own.' },
        submitted_date: { label: 'Submitted On', description: 'When the report was last submitted.' },
        approved_date: { label: 'Approved On', description: 'When the last approval was given.' },
        payment_date: { label: 'Paid On', description: 'The payment date that finance recorded.' },
      },
      measures: {
        reimbursement_amount: { label: 'Reimbursement Amount', description: 'What employees paid themselves on approved reports, by the day of approval, paid back or not. Over all time it is the amount owed plus the amount paid back; within one month it is not, because those go by other days. What the company paid itself is not in it. It holds everybody whose reports the reader may see; the reader\'s own is My Reimbursements.' },
        unpaid_amount: { label: 'Amount Owed to Employees', description: 'What the company owes employees now: what they paid themselves on approved reports that are not marked paid. It holds everybody whose reports the reader may see; what is owed to the reader alone is Amount Owed to Me.' },
        paid_amount: { label: 'Amount Paid Back', description: 'What was paid back to employees, by the payment date that finance recorded.' },
        unpaid_report_count: { label: 'Reports to Pay', description: 'Approved reports that are not marked paid, as in the list Reports to Pay. A report on which the company paid everything is in it too.' },
        pending_report_count: { label: 'Reports Waiting for Approval', description: 'Submitted reports that are not decided yet.' },
        my_reimbursement_amount: { label: 'My Reimbursements', description: 'The reimbursement amount of the person who asks, and of nobody else: what they paid themselves on their own approved reports, by the day of approval, paid back or not.' },
        my_unpaid_amount: { label: 'Amount Owed to Me', description: 'What the company owes the person who asks, and nobody else: what they paid themselves on their own approved reports that are not marked paid.' },
      },
    },
  },
  books: {
    hr_expense_manual: {
      label: 'HotHR Expenses Manual',
      description: 'Recording an expense with its receipt, asking before a trip, sending expenses on a report, who approves them, their payment back, what each figure counts, and what an assistant does for you.',
      groups: { expense: { label: 'Expenses' } },
    },
  },
};

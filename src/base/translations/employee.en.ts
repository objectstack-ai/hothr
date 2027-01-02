// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** The employee record. */
export const employee = {
  objects: {
    hr_employee: {
      label: 'Employee',
      pluralLabel: 'Employees',
      description: 'Someone who works for the company, with or without an account',
      fields: {
        owner_id: { label: 'Owner' },
        employee_number: { label: 'Employee Number' },
        name: { label: 'Name' },
        user: {
          label: 'Account',
          help: 'The user this person signs in as; empty for somebody without an account. Set the manager and department of the user first: they replace the ones entered here.',
        },
        department: { label: 'Department', help: 'Of somebody with an account, an administrator sets it on the user.' },
        manager: { label: 'Manager', help: 'Of somebody with an account, an administrator sets it on the user.' },
        expense_filer: { label: 'Filer', help: 'Who enters this person\'s expenses, as they have no account. Not somebody in HR.' },
        employment_type: {
          label: 'Employment Type',
          options: { full_time: 'Full-time', part_time: 'Part-time', temporary: 'Temporary', intern: 'Intern' },
        },
        job_title: { label: 'Job Title' },
        hire_date: { label: 'Joined On' },
        contract_end_date: { label: 'Contract Ends On', help: 'Empty for a contract without an end. The person, their manager, their filer and HR can read it.' },
        probation_end_date: { label: 'Probation Ends On', help: 'Empty without a probation. The person, their manager, their filer and HR can read it.' },
        planned_last_day: { label: 'Planned Last Day', help: 'Only HR and administrators can read it. Once the day is over, the status becomes Left by itself. Empty it when the person stays.' },
        status: {
          label: 'Status',
          help: 'Left does not switch off the account; an administrator does that on the user.',
          options: { active: 'Active', left: 'Left' },
        },
        last_day: { label: 'Last Day' },
        keep_data_until: { label: 'Keep Data Until', help: 'Filled from HR Settings. HR can change it for this person. Nothing is deleted by itself.' },
        data_reviewed_on: { label: 'Data Reviewed On', help: 'The day on which HR deleted what need not be kept any longer.' },
        dates_key: { label: 'Dates Key' },
        data_key: { label: 'Data Key' },
        left_by_run: { label: 'Left by the Nightly Run On' },
        contract_entered: { label: 'Contract End Entered On' },
        probation_entered: { label: 'Probation End Entered On' },
      },
      _validations: {
        employee_last_day_after_joining: { message: 'Last Day must be on or after Joined On.' },
        employee_contract_end_after_joining: { message: 'Contract Ends On must be on or after Joined On.' },
      },
      _relatedLists: {
        hr_employee_bank_account: { label: 'Bank Account' },
        hr_employee_private: { label: 'Private Details' },
        hr_checklist: { label: 'Checklists' },
        hr_expense: { label: 'Filed Expenses' },
        hr_expense_report: { label: 'Filed Reports' },
      },
      _views: {
        all_employees: { label: 'All Employees' },
        active_employees: { label: 'Active Employees' },
        my_team: {
          label: 'My Team',
          emptyState: { title: 'Nobody reports to you', message: 'People whose manager you are appear here.' },
        },
        i_file_for: {
          label: 'Workers I File For',
          emptyState: { title: 'You file for nobody', message: 'HR names who files the expenses of a worker without an account.' },
        },
        my_record: {
          label: 'My Record',
          emptyState: { title: 'There is no record of you yet', message: 'HR creates it and names your account on it.' },
        },
        contracts_ending: {
          label: 'Contracts Ending',
          emptyState: { title: 'No contract ends soon', message: 'Active employees whose contract ends within 90 days, or has ended, appear here.' },
        },
        leaving: {
          label: 'Leaving',
          emptyState: { title: 'Nobody is leaving', message: 'Active employees with a planned last day appear here.' },
        },
        data_to_review: {
          label: 'Data to Review',
          emptyState: { title: 'Nothing to review', message: 'People who left appear here once the day in Keep Data Until is over, until HR enters Data Reviewed On.' },
        },
      },
      _sections: {
        basic: { label: 'Employee' },
        place: { label: 'Department and Manager' },
        work: { label: 'Employment' },
      },
    },
    hr_employee_private: {
      label: 'Private Details',
      pluralLabel: 'Private Details',
      description: 'What the company keeps private about an employee: identity, home, emergency contact',
      fields: {
        owner_id: { label: 'Owner' },
        title: { label: 'Title' },
        employee: { label: 'Employee' },
        id_type: {
          label: 'Document Type',
          options: { national_id: 'National ID', passport: 'Passport', other: 'Other' },
        },
        id_number: { label: 'Document Number' },
        birth_date: { label: 'Date of Birth' },
        home_address: { label: 'Home Address' },
        personal_phone: { label: 'Personal Phone' },
        emergency_contact: { label: 'Emergency Contact' },
        emergency_phone: { label: 'Emergency Phone' },
        leave_reason: { label: 'Reason for Leaving' },
      },
      _views: {
        all_private_details: {
          label: 'Private Details',
          emptyState: { title: 'Nothing here', message: 'There is nothing, or nothing that you may see.' },
        },
      },
      _sections: {
        identity: { label: 'Identity' },
        contact: { label: 'Home and Emergency Contact' },
        leaving: { label: 'Leaving' },
      },
    },
    hr_employee_bank_account: {
      label: 'Bank Account',
      pluralLabel: 'Bank Accounts',
      description: 'The account that expenses are paid back to',
      fields: {
        owner_id: { label: 'Owner' },
        title: { label: 'Title' },
        employee: { label: 'Employee' },
        account_holder: { label: 'Account Holder' },
        bank_name: {
          label: 'Bank and Branch',
          help: "Where the bank's country uses a code for the bank, add it here: a routing number in the US, a sort code in the UK, an IFSC in India. An IBAN goes into Account Number.",
        },
        account_number: { label: 'Account Number' },
        number_entered_by: { label: 'Number Entered By' },
        restored_at: { label: 'Restored At' },
      },
      _views: {
        all_bank_accounts: {
          label: 'Bank Accounts',
          emptyState: { title: 'Nothing here', message: 'There is nothing, or nothing that you may see.' },
        },
      },
      _sections: {
        account: { label: 'Bank Account' },
      },
    },
  },
} satisfies TranslationData;

// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/**
 * The first two: who reads a masked number in full; everybody else who reads the
 * record sees its last four characters. The others offer lists and guard nothing:
 * who reads the dates is in `./permission-sets.ts`.
 */
export const HrCapabilities = [
  { name: 'hr_view_identity', label: 'Read Document Numbers in Full' },
  { name: 'hr_view_bank_account', label: 'Read Account Numbers in Full' },
  { name: 'hr_list_contracts_ending', label: 'Open the List of Contracts Ending' },
  { name: 'hr_list_checklist_tasks', label: 'Open the Lists All Tasks and Late Tasks' },
  { name: 'hr_list_leaving', label: 'Open the Lists Leaving and Data to Review' },
];

// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

/** Who reads a masked number in full; everybody else who reads the record sees its last four characters. */
export const HrCapabilities = [
  { name: 'hr_view_identity', label: 'Read Document Numbers in Full' },
  { name: 'hr_view_bank_account', label: 'Read Account Numbers in Full' },
];

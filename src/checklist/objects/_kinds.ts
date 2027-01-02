// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/** What a checklist is for. */
export const KINDS = [
  { value: 'joining', label: 'Joining', color: 'green', default: true },
  { value: 'leaving', label: 'Leaving', color: 'orange' },
];

/** Who does a task, as a template says it. */
export const WHO = [
  { value: 'hr', label: 'HR, Whoever Prepares the List', default: true },
  { value: 'manager', label: 'Their Manager' },
  { value: 'employee', label: 'The Employee' },
  { value: 'person', label: 'A Named Person' },
];

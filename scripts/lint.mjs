// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

// `objectstack lint --strict`, apart from the two warnings below. Both are about
// the list of expenses on a report (#54) and both are wrong here; the CLI cannot be
// told so. Any other warning fails the run, and so does one of these two when it is
// no longer reported: its entry has to go then.
import { spawnSync } from 'node:child_process';

const KNOWN = [
  {
    // PLATFORM-GAP: "the expenses stay editable while the report waits". They do
    // not: `expense_line_lock` refuses it, for everybody and at every door. The
    // remedy it names, master_detail, would delete the expenses with their report.
    rule: 'approval-detail-editable-while-pending',
    says: ['flow "expense_report_approval"', '"hr_expense.hr_expense_report"'],
  },
  {
    // PLATFORM-GAP: "the report's form cannot save its expenses without `bulk`". It
    // never saves them: the grid is locked, and the missing `bulk` refuses it again.
    rule: 'relationship/inline-edit-needs-bulk',
    says: ['object "hr_expense"', '"hr_expense.hr_expense_report"'],
  },
];

const run = spawnSync('objectstack', ['lint', '--strict', '--json'], { encoding: 'utf8', shell: process.platform === 'win32' });
let issues;
let counted;
try {
  ({ issues, failing: counted } = JSON.parse(run.stdout));
  if (!Array.isArray(issues)) throw new Error('no issues in the output');
} catch {
  console.error(run.error ?? `${run.stdout}${run.stderr}`);
  process.exit(1);
}

const isKnown = (known) => (issue) => issue.severity === 'warning' && issue.rule === known.rule
  && known.says.every((text) => issue.message.includes(text));
const failing = issues.filter((issue) => issue.severity !== 'suggestion' && !KNOWN.some((known) => isKnown(known)(issue)));
const gone = KNOWN.filter((known) => issues.filter(isKnown(known)).length !== 1);

for (const issue of issues) console.log(`${issue.severity}  ${issue.message}\n  ${issue.rule}  at ${issue.path}`);
for (const known of gone) console.error(`${known.rule} is no longer reported once: take it out of scripts/lint.mjs.`);
if (failing.length) console.error(`${failing.length} of these fail the run.`);
console.log(`lint: ${issues.length} found, ${KNOWN.length - gone.length} known warnings, ${failing.length} failing`);

// The CLI's own exit code stands unless the known warnings are all it is about.
const explained = run.status === 1 && failing.length === 0 && gone.length === 0 && counted === KNOWN.length;
process.exit(explained ? 0 : run.status || 1);

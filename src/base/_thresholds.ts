// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/**
 * Report total at which a Finance Manager signs off after the manager, until an
 * administrator sets the company's own (`./objects/setting.object.ts`).
 * A report of exactly this amount goes to finance. Kept in the base package, the
 * lowest one every module depends on (module rule 2 in AGENTS.md).
 */
export const EXPENSE_FINANCE_REVIEW_AMOUNT = 2_000;

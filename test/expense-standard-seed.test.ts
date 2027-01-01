// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { describe, it, expect } from 'vitest';
import { expenseStack } from '../src/expense';

type Rec = Record<string, any>;

/**
 * The sample expense standards (hotcrm#3037, decision card hotcrm#3036 D1 a):
 * each language story ships the same six, one of them a rule in words with no
 * limit and one retired, and every row says it is a sample in the two fields
 * the expense skills read and quote, its name and its details.
 */
describe.each([
  { locale: 'en', name: /^Sample: /, notPolicy: /^A sample.*not company policy/ },
  { locale: 'zh-CN', name: /^示例：/, notPolicy: /示例，不是公司制度/ },
])('the $locale sample expense standards', ({ locale, name, notPolicy }) => {
  const families = (expenseStack.data as Rec[]).filter((f) => f.locale.includes(locale));
  const rows = families.flatMap((f) => f.records as Rec[]);

  it('are six rows of the one expense family, five of them active', () => {
    expect(families.map((f) => f.object)).toEqual(['hr_expense_standard']);
    expect(rows).toHaveLength(6);
    expect(rows.filter((r) => r.is_active)).toHaveLength(5);
  });

  it('include one rule in words with no limit; every limit says what it is counted per', () => {
    expect(rows.filter((r) => r.limit_amount === undefined).map((r) => [r.category, r.limit_per])).toEqual([['travel', undefined]]);
    expect(rows.filter((r) => r.limit_amount !== undefined && !r.limit_per)).toEqual([]);
  });

  it('each say they are a sample, not company policy', () => {
    for (const row of rows) {
      expect(row.name).toMatch(name);
      expect(row.details, row.name).toMatch(notPolicy);
    }
  });
});

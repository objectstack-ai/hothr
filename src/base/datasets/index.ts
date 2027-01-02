// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineDataset } from '@objectstack/spec/ui';

/**
 * How many people work here (docs/phases/02/design.md, *Numbers people ask for*):
 * one definition for reports and for an AI client over MCP. It counts the records its
 * reader may see, which for most people is their own, so its name says so.
 * A description is what an AI reads, and the synonyms hold all languages in one list.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48389: an assistant that was signed in through the browser
 * reaches no object with `access: private`, so it is told that this dataset does not exist.
 * With an API key it answers. The manual says so (`src/docs/hr_employee_record.md`).
 */
export const HeadcountDataset = defineDataset({
  name: 'hr_headcount',
  label: 'Headcount that you can see',
  description: 'Employee records with the status Active, with or without an account, also of people who join on a later day, as far as the person who asks may see them. HR, finance and administrators see everybody. A manager sees themselves and their direct reports. Whoever files the expenses of workers without an account sees those workers too. Anybody else sees only themselves. To all who are not HR, finance or an administrator, a manager and a filer included, say that it is not the whole company.',
  object: 'hr_employee',
  dimensions: [
    {
      name: 'department',
      label: 'Department',
      field: 'department',
      type: 'lookup',
      nullLabel: { en: 'No department', 'zh-CN': '未分配部门', 'ja-JP': '部門なし', 'es-ES': 'Sin departamento' },
      synonyms: ['部门', '各部门', 'dept', 'team', 'business unit'],
      description: 'The department the employee belongs to today, without the departments below it.',
    },
    {
      name: 'employment_type',
      label: 'Employment Type',
      field: 'employment_type',
      synonyms: ['用工类型', '雇佣类型', 'contract type', 'full-time or part-time'],
      description: 'Full-time, part-time, temporary or intern.',
    },
  ],
  measures: [
    {
      name: 'headcount',
      label: 'Headcount that you can see',
      aggregate: 'count',
      filter: { status: 'active' },
      synonyms: ['headcount', 'number of employees', 'active employees', 'how many employees', 'how many people work here', '在职人数', '员工人数', '员工数', '人数', '多少员工', '多少人', '编制人数'],
      description: 'The number of employees with the status Active that the person who asks may see, also those who join on a later day. People with the status Left are not in it.',
    },
  ],
});

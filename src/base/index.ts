// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineStack, type ObjectStackDefinition } from '@objectstack/spec';
import { HotHrApp } from './apps';
import { HrEmployeeManual } from './books';
import { HeadcountDataset } from './datasets';
import { baseFlows, dateFlows } from './flows';
import { noticeTemplates } from './flows/notice-templates';
import { Employee, EmployeeBankAccount, EmployeePrivate, Setting } from './objects';
import { employeeBankAccountHook, employeeChecklistsHook, employeeDatesHook, employeeHook, employeePrivateHook, settingHook } from './objects/hooks';
import {
  HrPositions, HrUserSet, HrEmployeeSet, HrFinanceManagerSet, HrExpenseAccountantSet, HrSpecialistSet, HrCapabilities,
} from './security';
import { EmployeeManagerSharingRule, EmployeeFilerSharingRule } from './sharing';
import { BaseTranslations } from './translations';
import { SettingTranslations } from './translations/setting';
import { dateFlowStepTranslations } from './translations/date-flow-steps';
import { BaseFlowStepTranslations } from './translations/flow-steps';
import { withFlowStepEnglish } from './translations/_flow-step-english';
import { EmployeeBankAccountViews, EmployeePrivateViews, EmployeeViews, SettingViews } from './views';

export { baseFlows };

/**
 * `app.objectstack.hothr`: the `type: 'app'` package of this artifact, which
 * every module depends on and nobody can switch off. It holds what the modules
 * share: the app, every position and permission set, the locales, and the sources more
 * than one package needs, the employee record, and the settings of the company.
 *
 * `artifactObjects` are the names the modules own: this package's permission
 * sets grant on them, and `composeStacks` refuses a name no package defines.
 */
export const createHotHrAppStack = (artifactObjects: readonly string[]): ObjectStackDefinition => defineStack({
  manifest: {
    id: 'app.objectstack.hothr',
    namespace: 'hr',
    version: '0.1.0',
    type: 'app',
    name: 'HotHR',
    description: 'HR for small and mid-size companies, starting with travel and expenses: record what you spent, send it for approval, get paid back.',
    engines: { protocol: '^19.0.0' },
  },
  requires: ['automation', 'triggers', 'auth', 'ui', 'approvals', 'sharing'],
  // A web server on the same machine usually stands in front, and every request comes from it (#117).
  // The address it passes on is the person's; without this, everybody shares one sign-in limit.
  // ⛔ Loopback only: in a wider range, whoever reaches the port writes any address into the header.
  server: { trustProxy: { networks: ['127.0.0.1', '::1'] } },
  i18n: {
    defaultLocale: 'en',
    supportedLocales: ['en', 'zh-CN', 'ja-JP', 'es-ES'],
    fallbackLocale: 'en',
  },
  apps: [HotHrApp],
  objects: [Employee, EmployeePrivate, EmployeeBankAccount, Setting],
  hooks: [employeeHook, employeeDatesHook, employeePrivateHook, employeeBankAccountHook, employeeChecklistsHook, settingHook].flat(),
  views: [EmployeeViews, EmployeePrivateViews, EmployeeBankAccountViews, SettingViews],
  books: [HrEmployeeManual],
  datasets: [HeadcountDataset],
  flows: baseFlows,
  emailTemplates: noticeTemplates,
  sharingRules: [EmployeeManagerSharingRule, EmployeeFilerSharingRule],
  capabilities: HrCapabilities,
  positions: HrPositions,
  permissions: [HrUserSet, HrEmployeeSet, HrFinanceManagerSet, HrExpenseAccountantSet, HrSpecialistSet],
  translations: [BaseTranslations, SettingTranslations, withFlowStepEnglish(BaseFlowStepTranslations, baseFlows), withFlowStepEnglish(dateFlowStepTranslations(dateFlows), dateFlows)],
}, { artifactObjects });

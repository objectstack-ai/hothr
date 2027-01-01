// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { TranslationData } from '@objectstack/spec/system';
import { employee } from './employee.ja-JP';

/** 日本語: the base package's own names. A module's rows are in the module. */
export const jaJP: TranslationData = {
  ...employee,
  packages: {
    'app.objectstack.hothr': {
      name: 'HotHR',
      description: '中小企業向けの人事アプリ。まずは出張と経費から：支出を記録し、承認に回し、払い戻しを受けます。',
    },
  },
  apps: {
    hr_hothr: {
      label: '人事',
      description: 'あなたの記録、会社のために支払った経費、事前に申請する出張、そしてそれを払い戻す精算書',
      navigation: {
        group_expenses: { label: '出張と経費' },
        nav_employees: { label: '従業員の記録' },
        nav_my_record: { label: '従業員の記録' },
      },
    },
  },
  positions: {
    hr_employee: { label: '従業員', description: '会社で働くすべての人：自分の経費と出張を記録し、上司として回ってきたものを承認します。' },
    hr_finance_manager: { label: '財務管理者', description: '合計 2,000 以上の経費精算書と、上司のいない人の申請を承認し、経費基準を管理します。' },
    hr_expense_accountant: { label: '経費担当', description: '承認済みの経費精算書を従業員に払い戻し、経費基準を管理します。' },
    hr_specialist: { label: '人事', description: '従業員の記録、個人情報、銀行口座を管理し、すべてをそのまま閲覧します。経費を承認または支払う人には割り当てません。' },
  },
  permissions: {
    hr_user: { label: '人事アプリ利用者', description: '全メンバー：自分の経費と出張申請を記録し、経費基準を閲覧します。' },
    hr_employee: { label: '従業員', description: '自分の経費と出張申請を記録、修正、削除し、領収書を添付します。' },
    hr_finance_manager: { label: '財務管理者', description: 'すべての経費精算書と出張申請を閲覧し、経費基準を管理します。' },
    hr_expense_accountant: { label: '経費担当', description: 'すべての経費精算書と出張申請を閲覧し、経費基準を管理します。' },
    hr_specialist: { label: '人事', description: '従業員の記録、個人情報、銀行口座を管理し、すべてをそのまま閲覧します。' },
  },
};

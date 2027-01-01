// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { TranslationBundle } from '@objectstack/spec/system';

/** The step names of the base package's flows; see the expense module's file of the same name. */
export const BaseFlowStepTranslations: TranslationBundle = {
  'zh-CN': {
    flows: {
      employee_follows_user: {
        label: '员工档案跟随用户',
        nodes: {
          start: { label: '开始（用户的上级或部门有改动）' },
          get_employee: { label: '查找员工' },
          check_employee: { label: '是员工？' },
          write_employee: { label: '更新员工' },
          end: { label: '结束' },
        },
      },
      bank_account_notice: {
        label: '通知：银行账户有改动',
        nodes: {
          start: { label: '开始（银行账户有改动）' },
          get_employee: { label: '查找员工' },
          get_finance: { label: '查找财务主管' },
          tell: { label: '通知员工和财务' },
          end: { label: '结束' },
        },
      },
      bank_account_deleted_notice: {
        label: '通知：银行账户已删除',
        nodes: {
          start: { label: '开始（银行账户有改动）' },
          get_employee: { label: '查找员工' },
          get_finance: { label: '查找财务主管' },
          tell: { label: '通知员工和财务' },
          end: { label: '结束' },
        },
      },
      employee_account_notice: {
        label: '通知：员工的账号有改动',
        nodes: {
          start: { label: '开始（账号有改动）' },
          get_bank: { label: '查找银行账户' },
          get_finance: { label: '查找财务主管' },
          tell: { label: '通知他们' },
          end: { label: '结束' },
        },
      },
    },
  },
  'ja-JP': {
    flows: {
      employee_follows_user: {
        label: '従業員の記録をユーザーに合わせる',
        nodes: {
          start: { label: '開始（ユーザーの上司または部門の変更時）' },
          get_employee: { label: '従業員を検索' },
          check_employee: { label: '従業員か？' },
          write_employee: { label: '従業員を更新' },
          end: { label: '終了' },
        },
      },
      bank_account_notice: {
        label: '通知：銀行口座の変更',
        nodes: {
          start: { label: '開始（銀行口座の変更時）' },
          get_employee: { label: '従業員を検索' },
          get_finance: { label: '財務管理者を検索' },
          tell: { label: '従業員と財務に通知' },
          end: { label: '終了' },
        },
      },
      bank_account_deleted_notice: {
        label: '通知：銀行口座の削除',
        nodes: {
          start: { label: '開始（銀行口座の変更時）' },
          get_employee: { label: '従業員を検索' },
          get_finance: { label: '財務管理者を検索' },
          tell: { label: '従業員と財務に通知' },
          end: { label: '終了' },
        },
      },
      employee_account_notice: {
        label: '通知：従業員のアカウントの変更',
        nodes: {
          start: { label: '開始（アカウントの変更時）' },
          get_bank: { label: '銀行口座を検索' },
          get_finance: { label: '財務管理者を検索' },
          tell: { label: '関係者に通知' },
          end: { label: '終了' },
        },
      },
    },
  },
  'es-ES': {
    flows: {
      employee_follows_user: {
        label: 'El empleado sigue a su usuario',
        nodes: {
          start: { label: 'Inicio (cambió el responsable o el departamento de un usuario)' },
          get_employee: { label: 'Buscar el empleado' },
          check_employee: { label: '¿Es un empleado?' },
          write_employee: { label: 'Actualizar el empleado' },
          end: { label: 'Fin' },
        },
      },
      bank_account_notice: {
        label: 'Aviso: cuenta bancaria modificada',
        nodes: {
          start: { label: 'Inicio (cambió una cuenta bancaria)' },
          get_employee: { label: 'Buscar el empleado' },
          get_finance: { label: 'Buscar los responsables financieros' },
          tell: { label: 'Avisar al empleado y a finanzas' },
          end: { label: 'Fin' },
        },
      },
      bank_account_deleted_notice: {
        label: 'Aviso: cuenta bancaria eliminada',
        nodes: {
          start: { label: 'Inicio (cambió una cuenta bancaria)' },
          get_employee: { label: 'Buscar el empleado' },
          get_finance: { label: 'Buscar los responsables financieros' },
          tell: { label: 'Avisar al empleado y a finanzas' },
          end: { label: 'Fin' },
        },
      },
      employee_account_notice: {
        label: 'Aviso: cambió la cuenta de un empleado',
        nodes: {
          start: { label: 'Inicio (cambió la cuenta)' },
          get_bank: { label: 'Buscar la cuenta bancaria' },
          get_finance: { label: 'Buscar los responsables financieros' },
          tell: { label: 'Avisarles' },
          end: { label: 'Fin' },
        },
      },
    },
  },
};

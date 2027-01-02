// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationBundle } from '@objectstack/spec/system';

/** The step names of the base package's flows; see the expense module's file of the same name. */
export const BaseFlowStepTranslations: TranslationBundle = {
  'zh-CN': {
    flows: {
      finance_amount_notice: {
        label: '通知：财务审批起点已更改',
        nodes: { start: { label: '开始（财务审批起点已更改）' }, get_finance: { label: '查找财务主管' }, check_finance: { label: '有财务主管？' }, tell: { label: '通知财务主管' }, end: { label: '结束' } },
      },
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
      employee_copy_nightly: {
        label: '夜间核对上级和部门',
        nodes: {
          start: { label: '开始（每天夜里）' },
          get_employees: { label: '查找有账号的在职员工' },
          each: { label: '逐个员工' },
          one: { label: '一个员工' },
          get_user: { label: '查找对应的用户' },
          compare: { label: '有差别？' },
          correct: { label: '更正员工' },
          same: { label: '完成' },
          refused: { label: '留到下一夜' },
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
          tell_added: { label: '通知他们添加了账号' },
          end: { label: '结束' },
        },
      },
    },
  },
  'ja-JP': {
    flows: {
      finance_amount_notice: {
        label: '通知：財務承認の開始金額の変更',
        nodes: { start: { label: '開始（財務承認の開始金額の変更）' }, get_finance: { label: '財務管理者を検索' }, check_finance: { label: '財務管理者がいるか？' }, tell: { label: '財務管理者に通知' }, end: { label: '終了' } },
      },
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
      employee_copy_nightly: {
        label: '上司と部門の夜間確認',
        nodes: {
          start: { label: '開始（毎晩）' },
          get_employees: { label: 'アカウントのある在籍中の従業員を検索' },
          each: { label: '従業員ごと' },
          one: { label: '従業員一人' },
          get_user: { label: 'そのユーザーを検索' },
          compare: { label: '違いがあるか？' },
          correct: { label: '従業員を修正' },
          same: { label: '完了' },
          refused: { label: '翌日の夜に再実行' },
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
          tell_added: { label: 'アカウントの追加を関係者に通知' },
          end: { label: '終了' },
        },
      },
    },
  },
  'es-ES': {
    flows: {
      finance_amount_notice: {
        label: 'Aviso: cambió el importe desde el que decide finanzas',
        nodes: { start: { label: 'Inicio (cambió el importe)' }, get_finance: { label: 'Buscar a los responsables financieros' }, check_finance: { label: '¿Hay un responsable financiero?' }, tell: { label: 'Avisar a los responsables financieros' }, end: { label: 'Fin' } },
      },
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
      employee_copy_nightly: {
        label: 'Revisión nocturna de responsable y departamento',
        nodes: {
          start: { label: 'Inicio (cada noche)' },
          get_employees: { label: 'Buscar a los empleados activos con cuenta' },
          each: { label: 'Cada empleado' },
          one: { label: 'Un empleado' },
          get_user: { label: 'Buscar su usuario' },
          compare: { label: '¿Hay diferencias?' },
          correct: { label: 'Corregir el empleado' },
          same: { label: 'Listo' },
          refused: { label: 'Queda para la noche siguiente' },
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
          tell_added: { label: 'Avisarles de que se añadió' },
          end: { label: 'Fin' },
        },
      },
    },
  },
};

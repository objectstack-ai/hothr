// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationBundle } from '@objectstack/spec/system';

/**
 * The step names the flow designer, the run history and the approval
 * timeline show for this package's flows (`flows.<flow>.label` and
 * `flows.<flow>.nodes.<node>.label`), which ObjectStack 19 checks per locale
 * (`i18n/missing-flow`). English is the label written on the flow itself.
 *
 * A bundle of its own beside the package's main one: the platform deep-merges
 * every bundle a package registers, per locale, so these rows join the
 * `flows` entries the main bundle already carries (screens, refusals, records)
 * without restating them. A hand-written row there wins nothing over one here:
 * keep each key in one place.
 */
export const ExpenseFlowStepTranslations: TranslationBundle = {
  'zh-CN': {
    flows: {
      expense_report_not_asked: {
        label: '没有人收到审批：报销单',
        nodes: {
          start: { label: '开始（每五分钟）' },
          get_submitted: { label: '查找已提交的报销单' },
          each: { label: '逐张报销单' },
          one: { label: '一张报销单' },
          get_approval: { label: '查找它的审批' },
          check_approval: { label: '没有人收到审批？' },
          back_to_draft: { label: '退回草稿' },
          tell: { label: '通知所有人' },
          done: { label: '完成' },
          refused: { label: '留到下一次' },
          end: { label: '结束' },
        },
      },
      expense_request_not_asked: {
        label: '没有人收到审批：出差申请',
        nodes: {
          start: { label: '开始（每五分钟）' },
          get_submitted: { label: '查找已提交的出差申请' },
          each: { label: '逐份出差申请' },
          one: { label: '一份出差申请' },
          get_approval: { label: '查找它的审批' },
          check_approval: { label: '没有人收到审批？' },
          back_to_draft: { label: '退回草稿' },
          tell: { label: '通知所有人' },
          done: { label: '完成' },
          refused: { label: '留到下一次' },
          end: { label: '结束' },
        },
      },
      expense_report_paid_notice: {
        label: '通知：报销单已付款',
        nodes: { start: { label: '开始（报销单已付款）' }, tell: { label: '通知员工' }, tell_filer: { label: '通知费用代交人' }, end: { label: '结束' } },
      },
      expense_report_unpaid_notice: {
        label: '通知：付款标记已撤销',
        nodes: { start: { label: '开始（付款标记已撤销）' }, tell: { label: '通知员工' }, tell_filer: { label: '通知费用代交人' }, end: { label: '结束' } },
      },
      expense_report_approval: {
        nodes: {
          start: { label: '开始（提交了报销单）' },
          for_worker: { label: '代员工提交？' },
          get_worker: { label: '读取员工档案' },
          get_manager: { label: '读取上级' },
          check_manager: { label: '有上级？' },
          first_for_worker: { label: '代员工提交？' },
          first_get_worker: { label: '读取员工档案' },
          first_stamp_account: { label: '记录员工的账号' },
          first_get_decision: { label: '读取是谁批准的' },
          first_by_worker: { label: '是员工本人批准的？' },
          finance_for_worker: { label: '代员工提交？' },
          finance_get_worker: { label: '读取员工档案' },
          finance_stamp_account: { label: '记录员工的账号' },
          finance_get_decision: { label: '读取是谁批准的' },
          finance_by_worker: { label: '是员工本人批准的？' },
          check_amount: { label: '合计 2000 或以上？' },
          end: { label: '结束' },
          stamp_approver: { label: '记录上级为审批人' },
          get_first_decision: { label: '查询由谁决定' },
          check_decider: { label: '由某个人决定的？' },
          get_decider_as_finance: { label: '是财务主管？' },
          get_other_finance: { label: '查找其他财务主管' },
          get_decider_as_admin: { label: '是管理员？' },
          check_finance: { label: '财务已决定？' },
          get_rejection: { label: '查询驳回原因' },
          mark_approved: { label: '标记为已批准' },
        },
      },
      expense_request_approval: {
        nodes: {
          start: { label: '开始（提交了出差申请）' },
          get_manager: { label: '读取上级' },
          check_manager: { label: '有上级？' },
          end: { label: '结束' },
          get_rejection: { label: '查询驳回原因' },
          stamp_approver: { label: '记录上级为审批人' },
        },
      },
      expense_approver_reassign: {
        label: '转签后更新审批人',
        nodes: {
          start: { label: '开始（审批步骤已转签）' },
          check_person: { label: '是一个人？' },
          check_object: { label: '报销单还是出差申请？' },
          end: { label: '结束' },
          write_report: { label: '写入报销单的审批人' },
          write_request: { label: '写入出差申请的审批人' },
        },
      },
    },
  },
  'ja-JP': {
    flows: {
      expense_report_not_asked: {
        label: '承認の依頼なし：経費精算書',
        nodes: {
          start: { label: '開始（5分ごと）' },
          get_submitted: { label: '提出済みの精算書を検索' },
          each: { label: '精算書ごと' },
          one: { label: '精算書 1 件' },
          get_approval: { label: 'その承認を検索' },
          check_approval: { label: '誰にも依頼されていない？' },
          back_to_draft: { label: '下書きに戻す' },
          tell: { label: '所有者に通知' },
          done: { label: '完了' },
          refused: { label: '次回に回す' },
          end: { label: '終了' },
        },
      },
      expense_request_not_asked: {
        label: '承認の依頼なし：出張申請',
        nodes: {
          start: { label: '開始（5分ごと）' },
          get_submitted: { label: '提出済みの出張申請を検索' },
          each: { label: '出張申請ごと' },
          one: { label: '出張申請 1 件' },
          get_approval: { label: 'その承認を検索' },
          check_approval: { label: '誰にも依頼されていない？' },
          back_to_draft: { label: '下書きに戻す' },
          tell: { label: '所有者に通知' },
          done: { label: '完了' },
          refused: { label: '次回に回す' },
          end: { label: '終了' },
        },
      },
      expense_report_paid_notice: {
        label: '通知：経費精算書の支払い',
        nodes: { start: { label: '開始（経費精算書の支払い）' }, tell: { label: '従業員に通知' }, tell_filer: { label: '経費の代行者に通知' }, end: { label: '終了' } },
      },
      expense_report_unpaid_notice: {
        label: '通知：支払済みの取り消し',
        nodes: { start: { label: '開始（支払済みの取り消し）' }, tell: { label: '従業員に通知' }, tell_filer: { label: '経費の代行者に通知' }, end: { label: '終了' } },
      },
      expense_report_approval: {
        nodes: {
          start: { label: '開始（精算書の申請時）' },
          for_worker: { label: '従業員の代行？' },
          get_worker: { label: '従業員の記録を取得' },
          get_manager: { label: '上長を取得' },
          check_manager: { label: '上長がいる？' },
          first_for_worker: { label: '従業員の代行？' },
          first_get_worker: { label: '従業員の記録を取得' },
          first_stamp_account: { label: '従業員のアカウントを記録' },
          first_get_decision: { label: '承認した人を取得' },
          first_by_worker: { label: '従業員本人が承認した？' },
          finance_for_worker: { label: '従業員の代行？' },
          finance_get_worker: { label: '従業員の記録を取得' },
          finance_stamp_account: { label: '従業員のアカウントを記録' },
          finance_get_decision: { label: '承認した人を取得' },
          finance_by_worker: { label: '従業員本人が承認した？' },
          check_amount: { label: '合計 2000 以上？' },
          end: { label: '終了' },
          stamp_approver: { label: '上長を承認者として記録' },
          get_first_decision: { label: '決裁した人を取得' },
          check_decider: { label: '個人が決裁した？' },
          get_decider_as_finance: { label: '財務管理者？' },
          get_other_finance: { label: 'ほかの財務管理者を検索' },
          get_decider_as_admin: { label: '管理者？' },
          check_finance: { label: '財務は決裁済み？' },
          get_rejection: { label: '却下の理由を取得' },
          mark_approved: { label: '承認済みにする' },
        },
      },
      expense_request_approval: {
        nodes: {
          start: { label: '開始（出張申請の申請時）' },
          get_manager: { label: '上長を取得' },
          check_manager: { label: '上長がいる？' },
          end: { label: '終了' },
          get_rejection: { label: '却下の理由を取得' },
          stamp_approver: { label: '上長を承認者として記録' },
        },
      },
      expense_approver_reassign: {
        label: '再割り当て後の承認者の更新',
        nodes: {
          start: { label: '開始（承認ステップの再割り当て時）' },
          check_person: { label: '個人？' },
          check_object: { label: '精算書か出張申請か？' },
          end: { label: '終了' },
          write_report: { label: '精算書の承認者を記録' },
          write_request: { label: '出張申請の承認者を記録' },
        },
      },
    },
  },
  'es-ES': {
    flows: {
      expense_report_not_asked: {
        label: 'Aprobación no solicitada: informe de gastos',
        nodes: {
          start: { label: 'Inicio (cada cinco minutos)' },
          get_submitted: { label: 'Buscar los informes enviados' },
          each: { label: 'Cada informe' },
          one: { label: 'Un informe' },
          get_approval: { label: 'Buscar su aprobación' },
          check_approval: { label: '¿No se pidió a nadie?' },
          back_to_draft: { label: 'Volver a Borrador' },
          tell: { label: 'Avisar al propietario' },
          done: { label: 'Hecho' },
          refused: { label: 'Queda para la próxima vez' },
          end: { label: 'Fin' },
        },
      },
      expense_request_not_asked: {
        label: 'Aprobación no solicitada: solicitud de viaje',
        nodes: {
          start: { label: 'Inicio (cada cinco minutos)' },
          get_submitted: { label: 'Buscar las solicitudes enviadas' },
          each: { label: 'Cada solicitud' },
          one: { label: 'Una solicitud' },
          get_approval: { label: 'Buscar su aprobación' },
          check_approval: { label: '¿No se pidió a nadie?' },
          back_to_draft: { label: 'Volver a Borrador' },
          tell: { label: 'Avisar al propietario' },
          done: { label: 'Hecho' },
          refused: { label: 'Queda para la próxima vez' },
          end: { label: 'Fin' },
        },
      },
      expense_report_paid_notice: {
        label: 'Aviso: informe de gastos pagado',
        nodes: { start: { label: 'Inicio (informe de gastos pagado)' }, tell: { label: 'Avisar al empleado' }, tell_filer: { label: 'Avisar a quien presenta los gastos' }, end: { label: 'Fin' } },
      },
      expense_report_unpaid_notice: {
        label: 'Aviso: pago marcado deshecho',
        nodes: { start: { label: 'Inicio (pago marcado deshecho)' }, tell: { label: 'Avisar al empleado' }, tell_filer: { label: 'Avisar a quien presenta los gastos' }, end: { label: 'Fin' } },
      },
      expense_report_approval: {
        nodes: {
          start: { label: 'Inicio (informe enviado)' },
          for_worker: { label: '¿Para un trabajador?' },
          get_worker: { label: 'Obtener la ficha del trabajador' },
          get_manager: { label: 'Obtener el responsable' },
          check_manager: { label: '¿Tiene responsable?' },
          first_for_worker: { label: '¿Para un trabajador?' },
          first_get_worker: { label: 'Obtener la ficha del trabajador' },
          first_stamp_account: { label: 'Registrar la cuenta del trabajador' },
          first_get_decision: { label: 'Obtener quién aprobó' },
          first_by_worker: { label: '¿Lo aprobó el trabajador?' },
          finance_for_worker: { label: '¿Para un trabajador?' },
          finance_get_worker: { label: 'Obtener la ficha del trabajador' },
          finance_stamp_account: { label: 'Registrar la cuenta del trabajador' },
          finance_get_decision: { label: 'Obtener quién aprobó' },
          finance_by_worker: { label: '¿Lo aprobó el trabajador?' },
          check_amount: { label: '¿Total de 2000 o más?' },
          end: { label: 'Fin' },
          stamp_approver: { label: 'Registrar al responsable como aprobador' },
          get_first_decision: { label: 'Obtener quién decidió' },
          check_decider: { label: '¿Decidió una persona?' },
          get_decider_as_finance: { label: '¿Es responsable financiero?' },
          get_other_finance: { label: 'Buscar otro responsable financiero' },
          get_decider_as_admin: { label: '¿Es administrador?' },
          check_finance: { label: '¿Ya decidió finanzas?' },
          get_rejection: { label: 'Obtener el motivo del rechazo' },
          mark_approved: { label: 'Marcar como aprobado' },
        },
      },
      expense_request_approval: {
        nodes: {
          start: { label: 'Inicio (solicitud de viaje enviada)' },
          get_manager: { label: 'Obtener el responsable' },
          check_manager: { label: '¿Tiene responsable?' },
          end: { label: 'Fin' },
          get_rejection: { label: 'Obtener el motivo del rechazo' },
          stamp_approver: { label: 'Registrar al responsable como aprobador' },
        },
      },
      expense_approver_reassign: {
        label: 'El aprobador sigue a una reasignación',
        nodes: {
          start: { label: 'Inicio (paso de aprobación reasignado)' },
          check_person: { label: '¿Es una persona?' },
          check_object: { label: '¿Informe o solicitud de viaje?' },
          end: { label: 'Fin' },
          write_report: { label: 'Registrar el aprobador del informe' },
          write_request: { label: 'Registrar el aprobador de la solicitud de viaje' },
        },
      },
    },
  },
};

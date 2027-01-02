// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationBundle } from '@objectstack/spec/system';

/** The step names of the leave module's flows; see the expense module's file of the same name. */
export const LeaveFlowStepTranslations: TranslationBundle = {
  'zh-CN': {
    flows: {
      leave_request_approval: {
        label: '休假申请审批',
        nodes: {
          start: { label: '开始（提交了申请）' },
          get_employee: { label: '读取员工档案' },
          get_user: { label: '读取员工的用户' },
          get_sender: { label: '读取提交人' },
          get_manager: { label: '读取上级' },
          check_manager: { label: '有上级？' },
          stamp: { label: '记录审批人' },
          get_approval: { label: '查找审批人' },
          get_employee_now: { label: '现在是谁的休假' },
          check_own: { label: '现在是其本人的休假？' },
          not_counted: { label: '退回草稿（由员工本人批准）' },
          tell_sender: { label: '通知提交人' },
          mark_approved: { label: '标记为已批准' },
          get_rejection: { label: '查找驳回理由' },
          mark_rejected: { label: '标记为已驳回' },
          back_to_draft: { label: '退回草稿' },
          get_reports: { label: '查找其下属' },
          get_workers: { label: '或没有账号的员工？' },
          check_reports: { label: '是上级？' },
          remind: { label: '提醒指定代理人' },
          end: { label: '结束' },
        },
      },
      leave_follows_employee: {
        label: '休假跟随员工档案',
        nodes: {
          start: { label: '开始（上级或账号有改动）' },
          requests: { label: '更新申请' },
          manager: { label: '移交尚未结束的申请' },
          documents: { label: '更新证明材料' },
          balances: { label: '更新余额' },
          end: { label: '结束' },
        },
      },
      leave_balance_own_writer_notice: {
        label: '通知：余额由员工本人录入',
        nodes: {
          start: { label: '开始（填写了账号）' },
          get_balances: { label: '查找此人录入的余额' },
          get_hr: { label: '查找其他人事' },
          get_admins: { label: '查找管理员，以及直接获得人事权限的人' },
          each: { label: '逐个余额' },
          one: { label: '一个余额' },
          not_told: { label: '没有通知' },
          tell: { label: '通知人事和管理员' },
          end: { label: '结束' },
        },
      },
      leave_approver_reassign: {
        label: '休假审批人随转交更新',
        nodes: {
          start: { label: '开始（审批被转交）' },
          get_new_approver: { label: '查找新的审批人' },
          check_person: { label: '是一个人？' },
          write_approver: { label: '写入审批人' },
          end: { label: '结束' },
        },
      },
      leave_request_not_asked: {
        label: '无人审批：休假申请',
        nodes: {
          start: { label: '开始（每五分钟）' },
          get_submitted: { label: '查找已提交的申请' },
          each: { label: '逐个申请' },
          end: { label: '结束' },
        },
      },
      leave_nightly: {
        label: '每晚核对谁能看休假',
        nodes: {
          start: { label: '开始（每晚）' },
          get_employees: { label: '查找员工' },
          each: { label: '逐个员工' },
          end: { label: '结束' },
        },
      },
      leave_cancelled_notice: {
        label: '通知：休假已取消',
        nodes: {
          start: { label: '开始（休假被取消）' },
          tell: { label: '通知员工和上级' },
          end: { label: '结束' },
        },
      },
      leave_ended_early_notice: {
        label: '通知：休假提前结束',
        nodes: {
          start: { label: '开始（已批准休假的结束时间或天数有改动）' },
          tell: { label: '通知员工和上级' },
          end: { label: '结束' },
        },
      },
    },
  },
  'ja-JP': {
    flows: {
      leave_request_approval: {
        label: '休暇申請の承認',
        nodes: {
          start: { label: '開始（申請の提出時）' },
          get_employee: { label: '従業員を取得' },
          get_user: { label: 'そのユーザーを取得' },
          get_sender: { label: '提出者を取得' },
          get_manager: { label: '上司を取得' },
          check_manager: { label: '上司がいるか？' },
          stamp: { label: '承認者を記録' },
          get_approval: { label: '承認した人を取得' },
          get_employee_now: { label: '今は誰の休暇かを取得' },
          check_own: { label: '今は本人の休暇か？' },
          not_counted: { label: '下書きに戻す（本人が承認）' },
          tell_sender: { label: '提出者に通知' },
          mark_approved: { label: '承認済みにする' },
          get_rejection: { label: '却下の理由を取得' },
          mark_rejected: { label: '却下にする' },
          back_to_draft: { label: '下書きに戻す' },
          get_reports: { label: '部下がいるかを検索' },
          get_workers: { label: 'またはアカウントのない従業員？' },
          check_reports: { label: '上司か？' },
          remind: { label: '代理者の指定を依頼' },
          end: { label: '終了' },
        },
      },
      leave_follows_employee: {
        label: '休暇を従業員記録に合わせる',
        nodes: {
          start: { label: '開始（上司またはアカウントの変更時）' },
          requests: { label: '申請を更新' },
          manager: { label: '終わっていない申請を引き継ぐ' },
          documents: { label: '書類を更新' },
          balances: { label: '残高を更新' },
          end: { label: '終了' },
        },
      },
      leave_balance_own_writer_notice: {
        label: '通知：本人が入力した休暇残高',
        nodes: {
          start: { label: '開始（アカウントの入力時）' },
          get_balances: { label: 'その人が入力した残高を検索' },
          get_hr: { label: 'ほかの人事担当者を検索' },
          get_admins: { label: '管理者と、人事の権限を直接持つ人を検索' },
          each: { label: '残高ごと' },
          one: { label: '残高一件' },
          not_told: { label: '通知できず' },
          tell: { label: '人事と管理者に通知' },
          end: { label: '終了' },
        },
      },
      leave_approver_reassign: {
        label: '休暇の承認者を引き継ぎに合わせる',
        nodes: {
          start: { label: '開始（承認の引き継ぎ時）' },
          get_new_approver: { label: '新しい承認者を検索' },
          check_person: { label: '人か？' },
          write_approver: { label: '承認者を記録' },
          end: { label: '終了' },
        },
      },
      leave_request_not_asked: {
        label: '承認者に依頼されていない：休暇申請',
        nodes: {
          start: { label: '開始（五分ごと）' },
          get_submitted: { label: '提出済みの申請を検索' },
          each: { label: '申請ごと' },
          end: { label: '終了' },
        },
      },
      leave_nightly: {
        label: '休暇を見られる人の夜間確認',
        nodes: {
          start: { label: '開始（毎晩）' },
          get_employees: { label: '従業員を検索' },
          each: { label: '従業員ごと' },
          end: { label: '終了' },
        },
      },
      leave_cancelled_notice: {
        label: '通知：休暇の取り消し',
        nodes: {
          start: { label: '開始（休暇の取り消し時）' },
          tell: { label: '従業員と上司に通知' },
          end: { label: '終了' },
        },
      },
      leave_ended_early_notice: {
        label: '通知：休暇の早期終了',
        nodes: {
          start: { label: '開始（承認済みの休暇の終わりまたは日数の変更時）' },
          tell: { label: '従業員と上司に通知' },
          end: { label: '終了' },
        },
      },
    },
  },
  'es-ES': {
    flows: {
      leave_request_approval: {
        label: 'Aprobación de la solicitud de permiso',
        nodes: {
          start: { label: 'Inicio (solicitud enviada)' },
          get_employee: { label: 'Obtener el empleado' },
          get_user: { label: 'Obtener su usuario' },
          get_sender: { label: 'Obtener quién la envió' },
          get_manager: { label: 'Obtener el responsable' },
          check_manager: { label: '¿Tiene responsable?' },
          stamp: { label: 'Anotar el aprobador' },
          get_approval: { label: 'Obtener quién aprobó' },
          get_employee_now: { label: 'De quién es ahora el permiso' },
          check_own: { label: '¿Es ahora suyo?' },
          not_counted: { label: 'Volver a borrador (aprobada por el empleado)' },
          tell_sender: { label: 'Avisar a quien la envió' },
          mark_approved: { label: 'Marcar como aprobada' },
          get_rejection: { label: 'Obtener el motivo' },
          mark_rejected: { label: 'Marcar como rechazada' },
          back_to_draft: { label: 'Volver a borrador' },
          get_reports: { label: 'Buscar quién depende de la persona' },
          get_workers: { label: '¿O un trabajador sin cuenta?' },
          check_reports: { label: '¿Es responsable?' },
          remind: { label: 'Pedir que nombre un sustituto' },
          end: { label: 'Fin' },
        },
      },
      leave_follows_employee: {
        label: 'Los permisos siguen al empleado',
        nodes: {
          start: { label: 'Inicio (cambió el responsable o la cuenta)' },
          requests: { label: 'Actualizar las solicitudes' },
          manager: { label: 'Traspasar lo que no ha terminado' },
          documents: { label: 'Actualizar los documentos' },
          balances: { label: 'Actualizar los saldos' },
          end: { label: 'Fin' },
        },
      },
      leave_balance_own_writer_notice: {
        label: 'Aviso: saldo introducido por el propio empleado',
        nodes: {
          start: { label: 'Inicio (se rellenó la cuenta)' },
          get_balances: { label: 'Buscar los saldos que introdujo' },
          get_hr: { label: 'Buscar a las demás personas de RR. HH.' },
          get_admins: { label: 'Buscar a los administradores y a quien tiene el permiso de RR. HH.' },
          each: { label: 'Cada saldo' },
          one: { label: 'Un saldo' },
          not_told: { label: 'Sin aviso' },
          tell: { label: 'Avisar a RR. HH. y a los administradores' },
          end: { label: 'Fin' },
        },
      },
      leave_approver_reassign: {
        label: 'El aprobador del permiso sigue al traspaso',
        nodes: {
          start: { label: 'Inicio (aprobación traspasada)' },
          get_new_approver: { label: 'Buscar al nuevo aprobador' },
          check_person: { label: '¿Es una persona?' },
          write_approver: { label: 'Anotar el aprobador' },
          end: { label: 'Fin' },
        },
      },
      leave_request_not_asked: {
        label: 'Nadie la aprueba: solicitud de permiso',
        nodes: {
          start: { label: 'Inicio (cada cinco minutos)' },
          get_submitted: { label: 'Buscar las solicitudes enviadas' },
          each: { label: 'Cada solicitud' },
          end: { label: 'Fin' },
        },
      },
      leave_nightly: {
        label: 'Revisión nocturna de quién lee los permisos',
        nodes: {
          start: { label: 'Inicio (cada noche)' },
          get_employees: { label: 'Buscar a los empleados' },
          each: { label: 'Cada empleado' },
          end: { label: 'Fin' },
        },
      },
      leave_cancelled_notice: {
        label: 'Aviso: permiso cancelado',
        nodes: {
          start: { label: 'Inicio (permiso cancelado)' },
          tell: { label: 'Avisar al empleado y al responsable' },
          end: { label: 'Fin' },
        },
      },
      leave_ended_early_notice: {
        label: 'Aviso: permiso terminado antes',
        nodes: {
          start: { label: 'Inicio (cambió el final o los días de un permiso aprobado)' },
          tell: { label: 'Avisar al empleado y al responsable' },
          end: { label: 'Fin' },
        },
      },
    },
  },
};

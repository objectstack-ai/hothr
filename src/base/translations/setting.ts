// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationBundle } from '@objectstack/spec/system';

/** HR Settings in the four languages. The platform merges this with the package's other bundle. */
export const SettingTranslations: TranslationBundle = {
  en: {
    objects: {
      hr_setting: {
        label: 'HR Setting',
        pluralLabel: 'HR Settings',
        description: 'What the company sets once for HotHR: one record, kept by HR and the administrators',
        fields: {
          title: { label: 'Title' },
          expense_finance_review_amount: {
            label: 'Finance Decides From',
            help: 'An expense report with this total or more goes to a Finance Manager too. 0 sends every report there. Reports already submitted keep the amount they were sent with. Only an administrator changes it.',
          },
          contract_notice_days: { label: 'Days Before a Contract Ends', help: 'When HR and the manager get the first notice: 8 to 90 days before. The second comes 7 days before. 0 sends only the second. Empty counts as 60.' },
          probation_notice_days: { label: 'Days Before a Probation Ends', help: 'When HR and the manager get the first notice: 8 to 90 days before. The second comes 7 days before. 0 sends only the second. Empty counts as 30.' },
          keep_data_months: { label: 'Keep Data for (Months)', help: 'How long you keep the data of somebody who left, counted from the last day. Ask what the law of your country says. Then HR is told when the time is over. Nothing is deleted by itself.' },
          only_one: { label: 'Only One' },
        },
        _views: {
          hr_settings: { label: 'HR Settings', emptyState: { title: 'Nothing is set yet', message: 'HotHR starts with these: a Finance Manager decides from 2,000, and the first notice comes 60 days before a contract ends and 30 before a probation does. Choose New HR Setting to set those of your company.' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: 'The amount can have at most two decimals.' },
          setting_contract_notice_days: { message: 'Enter 8 to 90 days, or 0 for no first notice.' },
          setting_probation_notice_days: { message: 'Enter 8 to 90 days, or 0 for no first notice.' },
        },
        _sections: {
          expenses: { label: 'Expense Reports' },
          employment: { label: 'Employment' },
        },
      },
    },
  },
  'zh-CN': {
    objects: {
      hr_setting: {
        label: '人事设置',
        pluralLabel: '人事设置',
        description: '公司为 HotHR 统一设定的内容；只有一条记录，由人事和管理员维护',
        fields: {
          title: { label: '标题' },
          expense_finance_review_amount: {
            label: '财务审批起点',
            help: '合计达到或超过这个金额的报销单，财务主管也要审批。填 0 表示每张报销单都要。已经提交的报销单仍按提交时的金额。只有管理员可以更改。',
          },
          contract_notice_days: { label: '合同到期前多少天提醒', help: '人事和上级第一次收到通知的时间：提前 8 至 90 天。第二次是提前 7 天。填 0 只发第二次。留空按 60 计算。' },
          probation_notice_days: { label: '试用期结束前多少天提醒', help: '人事和上级第一次收到通知的时间：提前 8 至 90 天。第二次是提前 7 天。填 0 只发第二次。留空按 30 计算。' },
          keep_data_months: { label: '离职资料保存月数', help: '离职人员的资料从最后工作日起保存多久。请先了解当地法律的规定。期满后人事会收到通知。系统不会自动删除任何内容。' },
          only_one: { label: '唯一' },
        },
        _views: {
          hr_settings: { label: '人事设置', emptyState: { title: '还没有设定', message: 'HotHR 的初始值是：合计 2,000 起由财务主管审批；第一次通知在合同到期前 60 天、试用期结束前 30 天发出。点“新建人事设置”，设定你们公司自己的数值。' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: '金额最多两位小数。' },
          setting_contract_notice_days: { message: '请填写 8 至 90 天；填 0 表示不发第一次通知。' },
          setting_probation_notice_days: { message: '请填写 8 至 90 天；填 0 表示不发第一次通知。' },
        },
        _sections: {
          expenses: { label: '报销单' },
          employment: { label: '用工' },
        },
      },
    },
    hooks: {
      setting_rules: {
        refusals: {
          FORBIDDEN: { message: '只有人事或管理员可以更改人事设置。', reasons: { keepers_only: { message: '只有人事或管理员可以更改人事设置。' }, amount: { message: '只有管理员可以更改财务审批起点。如果你没有改过它，请重新加载页面。' }, kept: { message: '人事设置不能删除。请打开它，直接修改内容。' } } },
          CONFLICT: { message: '人事设置已经存在。请打开它，在那里修改。', reasons: { exists: { message: '人事设置已经存在。请打开它，在那里修改。' } } },
        },
      },
    },
  },
  'ja-JP': {
    objects: {
      hr_setting: {
        label: '人事設定',
        pluralLabel: '人事設定',
        description: '会社が HotHR について一度だけ決める内容。記録は 1 件だけで、人事と管理者が管理します',
        fields: {
          title: { label: 'タイトル' },
          expense_finance_review_amount: {
            label: '財務承認の開始金額',
            help: '合計がこの金額以上の経費精算書は、財務管理者も承認します。0 にすると、すべての精算書が対象になります。提出済みの精算書には、提出時の金額が適用されます。変更できるのは管理者だけです。',
          },
          contract_notice_days: { label: '契約終了の何日前に通知するか', help: '人事と上司への最初の通知の時期：8～90 日前。2 回目は 7 日前です。0 にすると 2 回目だけを送ります。空欄は 60 とみなします。' },
          probation_notice_days: { label: '試用期間終了の何日前に通知するか', help: '人事と上司への最初の通知の時期：8～90 日前。2 回目は 7 日前です。0 にすると 2 回目だけを送ります。空欄は 30 とみなします。' },
          keep_data_months: { label: '退職者データの保存月数', help: '退職した人のデータを最終勤務日から何か月保存するか。自国の法律の定めを確認してください。期間が終わると人事に通知します。自動で削除されるものはありません。' },
          only_one: { label: '唯一' },
        },
        _views: {
          hr_settings: { label: '人事設定', emptyState: { title: 'まだ何も設定されていません', message: 'HotHR の初期値は次のとおりです。財務管理者は合計 2,000 から承認し、最初の通知は契約終了の 60 日前、試用期間終了の 30 日前に届きます。「人事設定を新規作成」を選んで、会社の値を設定してください。' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: '金額は小数点以下2桁までです。' },
          setting_contract_notice_days: { message: '8～90 日、または最初の通知を送らない場合は 0 を入力してください。' },
          setting_probation_notice_days: { message: '8～90 日、または最初の通知を送らない場合は 0 を入力してください。' },
        },
        _sections: {
          expenses: { label: '経費精算書' },
          employment: { label: '雇用' },
        },
      },
    },
    hooks: {
      setting_rules: {
        refusals: {
          FORBIDDEN: { message: '人事設定を変更できるのは人事と管理者だけです。', reasons: { keepers_only: { message: '人事設定を変更できるのは人事と管理者だけです。' }, amount: { message: '財務承認の開始金額を変更できるのは管理者だけです。変更した覚えがない場合は、ページを読み込み直してください。' }, kept: { message: '人事設定は削除できません。開いて内容を変更してください。' } } },
          CONFLICT: { message: '人事設定はすでにあります。開いて変更してください。', reasons: { exists: { message: '人事設定はすでにあります。開いて変更してください。' } } },
        },
      },
    },
  },
  'es-ES': {
    objects: {
      hr_setting: {
        label: 'Ajuste de Recursos Humanos',
        pluralLabel: 'Ajustes de Recursos Humanos',
        description: 'Lo que la empresa fija una vez para HotHR: un único registro, a cargo de Recursos Humanos y los administradores',
        fields: {
          title: { label: 'Título' },
          expense_finance_review_amount: {
            label: 'Finanzas decide desde',
            help: 'Un informe de gastos con este total o más pasa también a un responsable financiero. Con 0 pasan todos. Los informes ya enviados conservan el importe con el que se enviaron. Solo un administrador lo cambia.',
          },
          contract_notice_days: { label: 'Días antes del fin de un contrato', help: 'Cuándo reciben el primer aviso Recursos Humanos y el responsable: de 8 a 90 días antes. El segundo llega 7 días antes. Con 0 solo se envía el segundo. Vacío cuenta como 60.' },
          probation_notice_days: { label: 'Días antes del fin de un periodo de prueba', help: 'Cuándo reciben el primer aviso Recursos Humanos y el responsable: de 8 a 90 días antes. El segundo llega 7 días antes. Con 0 solo se envía el segundo. Vacío cuenta como 30.' },
          keep_data_months: { label: 'Conservar los datos (meses)', help: 'Cuánto tiempo conserva los datos de quien causó baja, contado desde el último día. Consulte lo que dice la ley de su país. Recursos Humanos recibe un aviso cuando termina el plazo. Nada se borra solo.' },
          only_one: { label: 'Único' },
        },
        _views: {
          hr_settings: { label: 'Ajustes de Recursos Humanos', emptyState: { title: 'Todavía no hay nada fijado', message: 'HotHR empieza así: un responsable financiero decide desde 2.000, y el primer aviso llega 60 días antes del fin de un contrato y 30 antes del de un periodo de prueba. Elija Nuevo Ajuste de Recursos Humanos para fijar los valores de su empresa.' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: 'El importe admite como máximo dos decimales.' },
          setting_contract_notice_days: { message: 'Escriba de 8 a 90 días, o 0 para no enviar el primer aviso.' },
          setting_probation_notice_days: { message: 'Escriba de 8 a 90 días, o 0 para no enviar el primer aviso.' },
        },
        _sections: {
          expenses: { label: 'Informes de gastos' },
          employment: { label: 'Empleo' },
        },
      },
    },
    hooks: {
      setting_rules: {
        refusals: {
          FORBIDDEN: { message: 'Solo Recursos Humanos o un administrador cambia los ajustes de Recursos Humanos.', reasons: { keepers_only: { message: 'Solo Recursos Humanos o un administrador cambia los ajustes de Recursos Humanos.' }, amount: { message: 'Solo un administrador cambia el importe desde el que decide finanzas. Si usted no lo cambió, vuelva a cargar la página.' }, kept: { message: 'Los ajustes de Recursos Humanos no se eliminan. Ábralos y cambie su contenido.' } } },
          CONFLICT: { message: 'Los ajustes de Recursos Humanos ya existen. Ábralos y cámbielos allí.', reasons: { exists: { message: 'Los ajustes de Recursos Humanos ya existen. Ábralos y cámbielos allí.' } } },
        },
      },
    },
  },
};

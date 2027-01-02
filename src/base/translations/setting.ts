// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationBundle } from '@objectstack/spec/system';

/** HR Settings in the four languages. The platform merges this with the package's other bundle. */
export const SettingTranslations: TranslationBundle = {
  en: {
    objects: {
      hr_setting: {
        label: 'HR Setting',
        pluralLabel: 'HR Settings',
        description: 'What the company sets once for HotHR: one record, kept by an administrator',
        fields: {
          title: { label: 'Title' },
          expense_finance_review_amount: {
            label: 'Finance Decides From',
            help: 'An expense report with this total or more goes to a Finance Manager too. 0 sends every report there. Reports already submitted keep the amount they were sent with.',
          },
          only_one: { label: 'Only One' },
        },
        _views: {
          hr_settings: { label: 'HR Settings', emptyState: { title: 'A Finance Manager decides from 2,000', message: 'This is the amount HotHR starts with. Choose New HR Setting to set the one of your company.' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: 'The amount can have at most two decimals.' },
        },
        _sections: {
          expenses: { label: 'Expense Reports' },
        },
      },
    },
  },
  'zh-CN': {
    objects: {
      hr_setting: {
        label: '人事设置',
        pluralLabel: '人事设置',
        description: '公司为 HotHR 统一设定的内容；只有一条记录，由管理员维护',
        fields: {
          title: { label: '标题' },
          expense_finance_review_amount: {
            label: '财务审批起点',
            help: '合计达到或超过这个金额的报销单，财务主管也要审批。填 0 表示每张报销单都要。已经提交的报销单仍按提交时的金额。',
          },
          only_one: { label: '唯一' },
        },
        _views: {
          hr_settings: { label: '人事设置', emptyState: { title: '合计 2,000 起由财务主管审批', message: '这是 HotHR 的初始金额。点“新建人事设置”，设定你们公司自己的金额。' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: '金额最多两位小数。' },
        },
        _sections: {
          expenses: { label: '报销单' },
        },
      },
    },
    hooks: {
      setting_rules: {
        refusals: {
          FORBIDDEN: { message: '只有管理员可以更改人事设置。', reasons: { admin_only: { message: '只有管理员可以更改人事设置。' }, kept: { message: '人事设置不能删除。请打开它，直接修改内容。' } } },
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
        description: '会社が HotHR について一度だけ決める内容。記録は 1 件だけで、管理者が管理します',
        fields: {
          title: { label: 'タイトル' },
          expense_finance_review_amount: {
            label: '財務承認の開始金額',
            help: '合計がこの金額以上の経費精算書は、財務管理者も承認します。0 にすると、すべての精算書が対象になります。提出済みの精算書には、提出時の金額が適用されます。',
          },
          only_one: { label: '唯一' },
        },
        _views: {
          hr_settings: { label: '人事設定', emptyState: { title: '財務管理者は合計 2,000 から承認します', message: 'これは HotHR の初期値です。「人事設定を新規作成」を選んで、会社の金額を設定してください。' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: '金額は小数点以下2桁までです。' },
        },
        _sections: {
          expenses: { label: '経費精算書' },
        },
      },
    },
    hooks: {
      setting_rules: {
        refusals: {
          FORBIDDEN: { message: '人事設定を変更できるのは管理者だけです。', reasons: { admin_only: { message: '人事設定を変更できるのは管理者だけです。' }, kept: { message: '人事設定は削除できません。開いて内容を変更してください。' } } },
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
        description: 'Lo que la empresa fija una vez para HotHR: un único registro, a cargo de un administrador',
        fields: {
          title: { label: 'Título' },
          expense_finance_review_amount: {
            label: 'Finanzas decide desde',
            help: 'Un informe de gastos con este total o más pasa también a un responsable financiero. Con 0 pasan todos. Los informes ya enviados conservan el importe con el que se enviaron.',
          },
          only_one: { label: 'Único' },
        },
        _views: {
          hr_settings: { label: 'Ajustes de Recursos Humanos', emptyState: { title: 'Un responsable financiero decide desde 2.000', message: 'Es el importe inicial de HotHR. Elija Nuevo Ajuste de Recursos Humanos para fijar el de su empresa.' } },
        },
        _validations: {
          setting_finance_amount_decimals: { message: 'El importe admite como máximo dos decimales.' },
        },
        _sections: {
          expenses: { label: 'Informes de gastos' },
        },
      },
    },
    hooks: {
      setting_rules: {
        refusals: {
          FORBIDDEN: { message: 'Solo un administrador cambia los ajustes de Recursos Humanos.', reasons: { admin_only: { message: 'Solo un administrador cambia los ajustes de Recursos Humanos.' }, kept: { message: 'Los ajustes de Recursos Humanos no se eliminan. Ábralos y cambie su contenido.' } } },
          CONFLICT: { message: 'Los ajustes de Recursos Humanos ya existen. Ábralos y cámbielos allí.', reasons: { exists: { message: 'Los ajustes de Recursos Humanos ya existen. Ábralos y cámbielos allí.' } } },
        },
      },
    },
  },
};

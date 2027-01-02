// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** The employee record, and the refusals of its rules. */
export const employee = {
  objects: {
    hr_employee: {
      label: '従業員',
      pluralLabel: '従業員',
      description: '会社で働く人。アカウントの有無は問いません',
      fields: {
        owner_id: { label: '所有者' },
        employee_number: { label: '社員番号' },
        name: { label: '氏名' },
        user: { label: 'アカウント', help: 'この人がサインインに使うユーザー。アカウントがない人は空欄にします。先にユーザーの上司と部門を設定してください。ここに入力した内容はそれに置き換わります。' },
        department: { label: '部門', help: 'アカウントがある人は、管理者がユーザーで設定します。' },
        manager: { label: '上司', help: 'アカウントがある人は、管理者がユーザーで設定します。' },
        expense_filer: { label: '経費の代行者', help: 'アカウントのない人の経費を登録する人。人事の担当者は指定できません。' },
        employment_type: {
          label: '雇用形態',
          options: { full_time: 'フルタイム', part_time: 'パートタイム', temporary: '臨時', intern: 'インターン' },
        },
        job_title: { label: '役職' },
        hire_date: { label: '入社日' },
        contract_end_date: { label: '契約終了日', help: '期間の定めのない契約は空欄にします。本人、直属の上司、経費の代行者、人事が見られます。経理には表示されません。' },
        probation_end_date: { label: '試用期間終了日', help: '試用期間がない場合は空欄にします。本人、直属の上司、経費の代行者、人事が見られます。経理には表示されません。' },
        planned_last_day: { label: '退職予定日', help: '人事と管理者だけが見られます。この日を過ぎると、ステータスは自動で「退職」になります。退職しないことになった場合は空欄にしてください。' },
        status: {
          label: 'ステータス',
          help: '「退職」にしてもアカウントは停止しません。管理者がユーザーで停止します。',
          options: { active: '在籍', left: '退職' },
        },
        last_day: { label: '最終勤務日' },
        keep_data_until: { label: 'データ保存期限', help: '人事設定から自動で入力されます。この人について人事が変更できます。自動で削除されるものはありません。' },
        data_reviewed_on: { label: 'データ確認日', help: '保存の必要がなくなったものを人事が削除した日。' },
        dates_key: { label: '日付キー' },
        data_key: { label: 'データキー' },
        left_by_run: { label: '夜間処理で退職にした日' },
        contract_entered: { label: '契約終了日の入力日' },
        probation_entered: { label: '試用期間終了日の入力日' },
      },
      _validations: {
        employee_last_day_after_joining: { message: '最終勤務日は入社日以降にしてください。' },
        employee_contract_end_after_joining: { message: '契約終了日は入社日以降にしてください。' },
      },
      _relatedLists: {
        hr_employee_bank_account: { label: '銀行口座' },
        hr_employee_private: { label: '個人情報' },
        hr_checklist: { label: 'チェックリスト' },
        hr_expense: { label: '代行した経費' },
        hr_expense_report: { label: '代行した精算書' },
      },
      _views: {
        all_employees: { label: 'すべての従業員' },
        active_employees: { label: '在籍中の従業員' },
        my_team: {
          label: '自分の部下',
          emptyState: { title: '部下はいません', message: 'あなたが上司になっている人がここに表示されます。' },
        },
        i_file_for: {
          label: '代行している従業員',
          emptyState: { title: '代行している従業員はいません', message: 'アカウントのない従業員の経費を誰が代行するかは、人事が指定します。' },
        },
        my_record: {
          label: '自分の記録',
          emptyState: { title: 'あなたの記録はまだありません', message: '人事が記録を作成し、あなたのアカウントを登録します。' },
        },
        contracts_ending: {
          label: '契約終了が近い従業員',
          emptyState: { title: 'まもなく終了する契約はありません', message: '契約が 90 日以内に終了する、またはすでに終了した在籍中の従業員がここに表示されます。' },
        },
        leaving: {
          label: '退職予定の従業員',
          emptyState: { title: '退職予定の従業員はいません', message: '退職予定日が入力された在籍中の従業員がここに表示されます。' },
        },
        data_to_review: {
          label: '確認するデータ',
          emptyState: { title: '確認するデータはありません', message: '退職した人のうち「データ保存期限」を過ぎた人が、人事が「データ確認日」を入力するまでここに表示されます。' },
        },
      },
      _sections: {
        basic: { label: '従業員' },
        place: { label: '部門と上司' },
        work: { label: '雇用情報' },
      },
    },
    hr_employee_private: {
      label: '個人情報',
      pluralLabel: '個人情報',
      description: '従業員の個人情報：身分証、住所、緊急連絡先',
      fields: {
        owner_id: { label: '所有者' },
        title: { label: 'タイトル' },
        employee: { label: '従業員' },
        id_type: {
          label: '身分証の種類',
          options: { national_id: '国民身分証', passport: 'パスポート', other: 'その他' },
        },
        id_number: { label: '身分証番号' },
        birth_date: { label: '生年月日' },
        home_address: { label: '自宅住所' },
        personal_phone: { label: '個人の電話番号' },
        emergency_contact: { label: '緊急連絡先' },
        emergency_phone: { label: '緊急連絡先の電話番号' },
        leave_reason: { label: '退職理由' },
      },
      _views: {
        all_private_details: {
          label: '個人情報',
          emptyState: { title: '何もありません', message: '記録がないか、見られる記録がありません。' },
        },
      },
      _sections: {
        identity: { label: '身分証' },
        contact: { label: '住所と緊急連絡先' },
        leaving: { label: '退職' },
      },
    },
    hr_employee_bank_account: {
      label: '銀行口座',
      pluralLabel: '銀行口座',
      description: '経費の精算金を受け取る口座',
      fields: {
        owner_id: { label: '所有者' },
        title: { label: 'タイトル' },
        employee: { label: '従業員' },
        account_holder: { label: '口座名義' },
        bank_name: {
          label: '銀行名・支店名',
          help: '銀行のある国で銀行を示すコードが使われている場合は、ここに併記します。例：米国の routing number、英国の sort code、インドの IFSC。IBAN は「口座番号」に入力します。',
        },
        account_number: { label: '口座番号' },
        number_entered_by: { label: '口座番号の入力者' },
        restored_at: { label: '復元日時' },
      },
      _views: {
        all_bank_accounts: {
          label: '銀行口座',
          emptyState: { title: '何もありません', message: '記録がないか、見られる記録がありません。' },
        },
      },
      _sections: {
        account: { label: '銀行口座' },
      },
    },
  },
  hooks: {
    employee_dates: {
      refusals: {
        FORBIDDEN: { message: '退職予定日とデータの保存期限を入力できるのは、人事と管理者だけです。' },
        VALIDATION_FAILED: {
          message: '退職予定日は入社日以降にしてください。',
          reasons: { planned: { message: '退職予定日は入社日以降にしてください。' }, probation: { message: '試用期間終了日は入社日以降にしてください。' } },
        },
        CONFLICT: { message: '退職予定日がその間に変更されました。' },
      },
    },
    employee_rules: {
      refusals: {
        FORBIDDEN: {
          message: '自分のユーザーを「アカウント」に入れたり外したりすることはできません。別の人事担当者か管理者が行います。',
          reasons: {
            self: { message: '自分のユーザーを「アカウント」に入れたり外したりすることはできません。別の人事担当者か管理者が行います。' },
            own_record: { message: '自分の従業員の記録を削除したり復元したりすることはできません。別の人事担当者か管理者が行います。' },
            filer_hr: { message: '人事の担当者は経費の代行者になれません。別の人を選択してください。' },
          },
        },
        CONFLICT: {
          message: '先に「アカウント」を空にして保存し、その後で別のユーザーを入れてください。',
          reasons: {
            replace: { message: '先に「アカウント」を空にして保存し、その後で別のユーザーを入れてください。' },
            entered: { message: 'このユーザーはこの記録の口座番号を入力しています。先に銀行口座を削除し、後で別の人が入力してください。' },
            filer_account: { message: 'この人にはアカウントがあり、経費は本人が申請します。代行者を指定できるのは、アカウントのない人だけです。' },
            filer_record: { message: '経費の代行者には、本人のアカウントが入った、ステータスが「在籍」の従業員の記録が必要です。' },
            on_user: { message: 'この人にはアカウントがあります。上司と部門は管理者がユーザーで設定します。' },
          },
        },
      },
    },
    employee_private_owner: {
      refusals: {
        FORBIDDEN: { message: '退職理由を入力できるのは人事または管理者だけです。' },
        CONFLICT: { message: 'この記録の従業員は変更できません。' },
      },
    },
    employee_bank_account_rules: {
      refusals: {
        FORBIDDEN: {
          message: '銀行口座を入力できるのは人事だけです。',
          reasons: {
            own: { message: '自分の銀行口座は入力できません。別の人事担当者が行います。' },
            hr_only: { message: '銀行口座を入力できるのは人事だけです。' },
            restore_own: { message: 'この口座番号は記録の本人が入力したものです。別の人事担当者が銀行口座を入力し直してください。' },
          },
        },
        CONFLICT: {
          message: 'この記録の従業員は変更できません。',
          reasons: {
            moved: { message: 'この記録の従業員は変更できません。' },
          },
        },
      },
    },
  },
} satisfies TranslationData;

// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** 日本語: the leave module's names, messages and refusals. */
export const jaJP: TranslationData = {
  packages: { 'app.objectstack.hothr.leave': { name: 'HotHR 休暇', description: 'HotHR 休暇モジュール：休暇の種類、人事が毎年付与する日数、その日数を使う休暇申請。' } },
  hooks: {
    leave_type_rules: {
      refusals: { CONFLICT: { message: 'この種類の休暇はすでに申請されているため、変更できません。この種類を無効にして、新しく作成してください。' } },
    },
    leave_balance_rules: {
      refusals: {
        FORBIDDEN: {
          message: '自分の休暇残高は変更できません。ほかの人事担当者か管理者が変更します。',
          reasons: { own: { message: '自分の休暇残高は変更できません。ほかの人事担当者か管理者が変更します。' }, restore_own: { message: 'この残高の日数は本人が入力したものです。ほかの人が残高を入力し直してください。' } },
        },
        CONFLICT: {
          message: 'この残高は保存できません。',
          reasons: {
            fixed: { message: '残高の従業員、休暇の種類、日付は変更できません。削除して入力し直してください。' },
            dates: { message: '終了日は開始日以降にしてください。' },
            overlap: { message: '{{from}} から {{until}} までの残高がすでにあります。' },
            carried: { message: '{{until}} までの残高の残り日数：{{left}}。' },
            no_date: { message: '開始日と終了日は 2027-01-31 のように年月日で入力してください。' },
            no_balance: { message: '{{type}}は残高から差し引かれないため、日数は入力しません。' },
            used: { message: 'この残高を使った休暇申請があるため、削除できません。' },
          },
        },
      },
    },
  },
  objects: {
    hr_leave_type: {
      label: '休暇の種類',
      pluralLabel: '休暇の種類',
      description: '休暇の種類と、残高から差し引くかどうか',
      fields: {
        name: { label: '名称' },
        uses_balance: { label: '残高から差し引く', help: 'この種類の休暇が一度でも申請されると、変更できません。' },
        count_by: { label: '数え方', help: 'この種類の休暇が一度でも申請されると、変更できません。', options: { working: '勤務日', calendar: '暦日' } },
        instructions: { label: '知っておくこと', help: 'この休暇を申請する人に表示されます。診断書が必要な場合など。' },
        active: { label: '有効', help: '使わなくなった種類は無効にします。' },
      },
      _views: { all_leave_types: { label: 'すべて' } },
    },
    hr_leave_balance: {
      label: '休暇残高',
      pluralLabel: '休暇残高',
      description: 'ある人が1年間に持つ、ある種類の休暇の日数',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: 'タイトル' },
        employee: { label: '従業員' },
        leave_type: { label: '休暇の種類' },
        starts_on: { label: '開始日', help: '休暇年度の初日。保存後は変更できません。' },
        ends_on: { label: '終了日', help: '休暇年度の最終日。保存後は変更できません。' },
        granted: { label: '付与日数' },
        carried: { label: '繰越日数', help: '前の休暇年度から移した日数。前年度の残りから差し引かれます。' },
        moved_on: { label: '翌年への繰越', help: '次の休暇年度に移した日数。' },
        taken: { label: '承認済み' },
        waiting: { label: '承認待ち' },
        remaining: { label: '残り' },
        note: { label: 'メモ', help: 'ほかの人と違う理由。本人に表示されます。' },
        granted_by: { label: '付与した人' },
        carried_by: { label: '繰越を入力した人' },
      },
      _views: {
        all_balances: { label: 'すべての残高' },
        my_balances: { label: '自分の残高', emptyState: { title: '今の休暇年度の付与はまだありません', message: '各年度の日数は人事が付与します。ほかの年度は「自分の残高（全年度）」で確認できます。' } },
        my_balances_all_years: { label: '自分の残高（全年度）', emptyState: { title: 'まだ付与されていません', message: '各年度の日数は人事が付与します。' } },
      },
      _actions: {
        grant_leave: {
          label: '1年分を付与',
          successMessage: '付与：{{ result.made }} 人。付与済み：{{ result.kept }} 人。雇用形態により対象外：{{ result.other }} 人。本人のため対象外：{{ result.self }} 人。',
          refusals: { FORBIDDEN: { message: '休暇を付与できるのは人事だけです。' } },
          params: {
            leave_type: { label: '休暇の種類' },
            starts_on: { label: '開始日', helpText: '休暇年度の初日。期間は12か月です。' },
            granted: { label: '日数' },
            types: { label: '雇用形態', options: { full_time: 'フルタイム', part_time: 'パートタイム', temporary: '臨時', intern: 'インターン' } },
          },
        },
      },
    },
    hr_leave_request: {
      label: '休暇申請',
      pluralLabel: '休暇申請',
      description: '申請された休暇',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: 'タイトル' },
        employee_name: { label: '従業員名' },
        employee: { label: '従業員', help: 'あなた本人です。人事はほかの人の分を入力できます。' },
        leave_type: { label: '休暇の種類' },
        start_date: { label: '初日' },
        starts_midday: { label: '正午から' },
        end_date: { label: '最終日' },
        ends_midday: { label: '正午まで' },
        takes_balance: { label: '残高から差し引く' },
        count_by: { label: '数え方' },
        counted: { label: '計算された日数' },
        days: { label: '日数', help: '会社のカレンダーに基づき、週末と休日を除きます。' },
        reason: { label: 'メモ' },
        balance: { label: '残高' },
        status: { label: 'ステータス', options: { draft: '下書き', submitted: '提出済み', approved: '承認済み', rejected: '却下', cancelled: '取消済み' } },
        submitted_by: { label: '提出者' },
        approver: { label: '承認者' },
        manager: { label: '上司' },
      },
      _sections: { leave: { label: '休暇' }, review: { label: '承認' } },
      _validations: { leave_dates: { message: '最終日は初日以降にしてください。' } },
      _relatedLists: { hr_leave_document: { label: '書類' } },
      _views: {
        all_leave: { label: 'すべての休暇' },
        my_leave: { label: '自分の休暇', emptyState: { title: '休暇の申請はまだありません', message: '「新規」をクリックし、日付を入力して保存してから「提出」をクリックします。' } },
        team_calendar: { label: 'チームのカレンダー' },
        team_leave: { label: '自分のチーム' },
        everybody_calendar: { label: 'カレンダー' },
      },
      _actions: {
        submit_leave_request: { label: '提出', successMessage: '承認に回しました。' },
        reopen_leave_request: { label: '下書きに戻す' },
        cancel_leave_request: { label: '休暇を取り消す', confirmText: 'この休暇を取り消しますか？日数は残高に戻ります。' },
        end_leave_early: {
          label: '早めに終了',
          params: { end_date: { label: '最終日' }, ends_midday: { label: '正午まで' } },
        },
      },
    },
    hr_leave_document: {
      label: '休暇の書類',
      pluralLabel: '休暇の書類',
      description: '診断書などの書類。本人と人事だけが見られます',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '書類名' },
        leave_request: { label: '休暇申請' },
        employee: { label: '従業員' },
        file: { label: 'ファイル' },
        note: { label: 'メモ' },
      },
    },
  },
  apps: {
    hr_hothr: {
      label: '人事',
      navigation: {
        nav_leave: { label: '休暇申請' },
        nav_leave_hr: { label: '休暇申請' },
        nav_balance: { label: '休暇残高' },
        nav_balance_hr: { label: '休暇残高' },
        nav_leave_types: { label: '休暇の種類' },
      },
    },
  },
  flows: {
    leave_request_approval: {
      approvals: { approver_review: { label: '上長レビュー' } },
    },
  },
};

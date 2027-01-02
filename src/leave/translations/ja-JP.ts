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
    leave_request_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'ほかの人の休暇を入力できるのは人事だけです。',
          reasons: {
            others: { message: 'ほかの人の休暇を入力できるのは人事だけです。' },
            decide: { message: '休暇申請は承認者がホームの「承認」で決めます。' },
            assistant: { message: 'アシスタントは休暇申請を承認に提出できません。申請する本人が申請のページで「提出」を押してください。' },
            assistant_cancel: { message: 'アシスタントは休暇を取り消せません。本人が申請のページで「休暇を取り消す」を押してください。' },
            started: { message: 'この休暇はすでに始まっています。変更は人事が行います。' },
            started_own: { message: 'この休暇はすでに始まっていて、ご自身のものです。変更はほかの人事担当者か管理者が行います。' },
          },
        },
        RECORD_LOCKED: { message: '削除できるのは下書きだけです。代わりに休暇を取り消してください。' },
        CONFLICT: {
          message: 'この休暇申請は保存できません。',
          reasons: {
            no_record: { message: 'あなたの従業員記録がまだありません。人事が作成します。' },
            employee_fixed: { message: '申請の従業員は変更できません。' },
            born_draft: { message: '申請は下書きから始まります。' },
            sent_already: { message: 'この申請はすでに提出されています。' },
            only_draft: { message: '変更できるのは下書きだけです。承認済みの休暇は人事が早めに終了します。' },
            longer: { message: '「早めに終了」で休暇を延ばすことはできません。日数を増やすには、別の休暇を申請してください。' },
            under_way: { message: 'この申請は提出または決定された直後のため、下書きに戻しませんでした。五分後にもう一度開いてください。' },
            status: { message: '状態をこのように変更することはできません。' },
            inactive: { message: '{{type}}は使われていません。別の休暇の種類を選んでください。' },
            joined: { message: '{{employee}}さんの入社日は{{day}}です。休暇はそれより前に始められません。' },
            last_day: { message: '{{employee}}さんの最終勤務日は{{day}}です。休暇はそれより後に終われません。' },
          },
        },
      },
    },
    leave_request_fits: {
      refusals: {
        CONFLICT: {
          message: 'この休暇申請は提出できません。',
          reasons: {
            year_ends: { message: '休暇年度は{{day}}に終わります。その後の日は別に申請してください。' },
            not_granted: { message: '{{day}}の{{type}}はまだ付与されていません。付与は人事が行います。' },
            no_calendar: { message: 'この期間の勤務カレンダーがまだありません。管理者が「設定」で入力します。' },
            calendar_ends: { message: '勤務カレンダーは{{day}}までです。その後の日は管理者が「設定」で入力します。' },
            no_days: { message: 'この申請には勤務日がありません。' },
            nothing_left: { message: 'この休暇の日数がなくなります。代わりに休暇を取り消してください。' },
            overlap: { message: '{{name}}（{{from}}から{{until}}まで）と重なっています。' },
            too_many: { message: '{{type}}を{{days}}日使いますが、{{until}}までの残りは{{left}}日です。' },
          },
        },
      },
    },
    leave_document_rules: {
      refusals: {
        FORBIDDEN: {
          message: '休暇に書類を追加できるのは本人と人事だけです。',
          reasons: {
            others: { message: '休暇に書類を追加できるのは本人と人事だけです。' },
            sent: { message: 'この休暇は提出済みです。書類の変更や削除は人事が行います。' },
            sent_own: { message: 'ご自身の休暇で、提出済みです。書類の変更や削除はほかの人事担当者が行います。' },
          },
        },
        CONFLICT: { message: '書類を別の休暇に移すことはできません。' },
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
        company_today: { label: '今日' },
        ended_as: { label: '早期終了後' },
        rejection_reason: { label: '却下の理由', help: '却下した人が書いた内容です。' },
        submitted_by: { label: '提出者' },
        approver: { label: '承認者' },
        manager: { label: '上司' },
      },
      _sections: { leave: { label: '休暇' }, review: { label: '承認' } },
      _validations: { leave_dates: { message: '最終日は初日以降にしてください。' } },
      _relatedLists: { hr_leave_document: { label: '書類' } },
      _views: {
        all_leave: { label: 'すべての休暇' },
        my_leave: { label: '自分の休暇', emptyState: { title: '休暇の申請はまだありません', message: '「休暇申請を新規作成」をクリックし、日付を入力して保存してから「提出」をクリックします。' } },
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
          refusals: {
            FORBIDDEN: {
              message: '休暇を早めに終了できるのは人事だけです。',
              reasons: {
                own: { message: 'ご自身の休暇は、ほかの人事担当者か管理者が変更します。' },
              },
            },
            CONFLICT: {
              message: '早めに終了できるのは承認済みの休暇だけです。',
              reasons: {
                before: { message: '新しい最終日が初日より前です。代わりに休暇を取り消してください。' },
              },
            },
          },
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
  datasets: {
    hr_leave_approved: {
      label: '承認済みの休暇',
      description: '承認済みの休暇日数。休暇の初日の月で集計します。人事と管理者はすべての人の分を見られます。上司に見えるのは、自分と直属の部下の分です。それ以外の人は、財務も含めて、自分の分だけです。種類の違う休暇を合計しないでください。勤務日で数える種類と暦日で数える種類があります。',
      dimensions: {
        leave_type: { label: '休暇の種類', description: '年次休暇や病気休暇など、会社が名前を付けた休暇の種類。勤務日で数える種類と、暦日で数える種類があります。' },
        first_day: { label: '初日', description: '休暇の初日。翌月や翌年にまたがる日数も、すべてこの日に数えます。' },
      },
      measures: {
        leave_days_approved: { label: '承認済みの休暇日数', description: '承認済みの休暇日数の合計。すべて初日の月に数えます。まだ始まっていない休暇も含むため、今日までに取得した日数より多いことがあります。承認待ち、却下、取消済みは含みません。休暇の種類ごとに見て、違う種類を合計しないでください。勤務日で数える種類と暦日で数える種類があります。閲覧者が見られる全員の分で、上司の場合は直属の部下の分も含みます。' },
      },
    },
    hr_leave_remaining: {
      label: '休暇残高',
      description: '残りの休暇日数とその内訳。残高から差し引く種類の休暇だけが対象です。人事と管理者はすべての人の分を見られます。それ以外の人は、上司も含めて、自分の分だけです。',
      dimensions: {
        leave_type: { label: '休暇の種類', description: '会社が名前を付けた休暇の種類。残高から差し引く種類だけで、病気休暇はふつう含まれません。' },
        leave_year: { label: '休暇年度の開始日', description: '休暇年度の初日。1月1日や4月1日など。終わった年度の残りは、もう取得できない日数です。' },
      },
      measures: {
        leave_days_remaining: { label: '残りの休暇日数', description: 'これから申請できる日数。付与日数と繰越日数の合計から、翌年への繰越、承認済み、承認待ちを引いたものです。休暇年度の開始日ごとに見てください。終わった年度の残りは、もう取得できない日数です。閲覧者が残高を見られる全員の分で、退職した人も含みます。' },
        days_available: { label: '付与と繰越の日数', description: 'その休暇年度のすべての日数。取得した分も翌年に移した分も、まだ引いていません。' },
        days_granted: { label: '付与された日数', description: '人事が付与した日数。前年度からの繰越は含みません。' },
        days_carried_over: { label: '前年度から繰り越した日数', description: '前の休暇年度から移した日数。今年度の残りに含まれ、前年度の残りには含まれません。' },
        days_moved_on: { label: '翌年度へ繰り越した日数', description: '次の休暇年度に移した日数。' },
        days_used: { label: '残高から差し引いた日数', description: '残高から差し引く種類の、承認済みの休暇日数。休暇年度ごとに集計します。承認済みの休暇すべては「承認済みの休暇日数」です。' },
        days_waiting: { label: '承認待ちの申請の日数', description: '残高から差し引く種類で、まだ決まっていない申請の日数。ほかの種類の承認待ちの休暇は含みません。' },
      },
    },
  },
  books: {
    hr_leave_manual: {
      label: 'HotHR 休暇マニュアル',
      description: '最初に用意する勤務カレンダー、日数の付与、休暇の申請、承認する人、誰が何を見られるか、各数値が集計する内容。',
      groups: { leave: { label: '休暇' } },
    },
  },
};

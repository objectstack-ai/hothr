// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/**
 * 日本語 (ja-JP) — the expense module's own translations (hotcrm#2556, hotcrm#2559): every
 * row whose target this package registers. The object's rows moved here from
 * Project Delivery with the object. Why per package: `./index.ts`.
 */
/**
 * The refusals of Submit for Reimbursement and Submit for a Trip (hotcrm#2759):
 * one catalogue for the one body, so one set of rows, under each action.
 */
const submitRefusals = {
  VALIDATION_FAILED: {
    message: '何も申請されていません。',
    reasons: {
      nothing_selected: { message: '精算を申請する経費を選択してください。' },
      expense_on_report: { message: '経費 {{name}} はすでに経費精算書に含まれています。' },
      expense_approved: { message: '経費 {{name}} はすでに承認済みです。' },
      not_filer: { message: '経費 {{name}} は {{worker}} のものです。あなたはこの人の代行者ではなくなったため、削除だけができます。' },
      hr_position: { message: '人事の担当者は、ほかの人の経費を提出できません。' },
      no_record: { message: 'ほかの人の経費を代行するには、ステータスが「在籍」の本人の従業員の記録が必要です。人事に問い合わせてください。' },
      trip_for_worker: { message: '経費 {{name}} は {{worker}} のものです。出張の精算に含められるのは自分の経費だけです。' },
      request_unavailable: { message: '選択した出張申請はあなたのものではないか、すでに存在しません。' },
      request_cancelled: { message: '出張申請 {{request}} は取り消されているため、新しい経費精算書は受け付けません。' },
      request_not_approved: { message: '出張申請 {{request}} はまだ承認されていません。精算できるのは承認済みまたは完了した出張申請のみです。' },
      not_yours_one: { message: '選択した経費のうち 1 件はあなたのものではないか、すでに存在しません。' },
      not_yours_many: { message: '選択した経費のうち {{count}} 件はあなたのものではないか、すでに存在しません。' },
    },
  },
  CONFLICT: {
    message: '申請されなかった経費精算書は、経費を含んだまま「自分の精算書」に下書きとして残ります。',
    reasons: {
      report_refused: { message: '経費精算書 {{report}} は申請されませんでした：{{why}}' },
      none_submitted: { message: '申請された経費精算書はありません。' },
      one_other_submitted: { message: 'ほかの経費精算書 1 件は申請されました。' },
      others_submitted: { message: 'ほかの経費精算書 {{count}} 件は申請されました。' },
    },
  },
};

/** What the person reads when a report went out with a sign (#58): one set for both submits. */
const submitOutcomes = {
  no_receipt: '申請しました。領収書のない経費：{{ result.no_receipt }} 件。領収書は今からでも経費に添付できます。',
  number_repeated: '申請しました。別の経費にも同じ領収書番号がある経費：{{ result.repeated }} 件。間違いの場合は「自分の精算書」で精算書を取り下げてください。',
  both_signs: '申請しました。領収書のない経費：{{ result.no_receipt }} 件。別の経費にも同じ領収書番号がある経費：{{ result.repeated }} 件。直すには「自分の精算書」で精算書を取り下げてください。',
  several: '精算書を {{ result.count }} 件申請しました。1 人につき 1 件です。「自分の精算書」で進捗を確認できます。',
  several_no_receipt: '精算書を {{ result.count }} 件申請しました。1 人につき 1 件です。領収書のない経費：{{ result.no_receipt }} 件。領収書は今からでも経費に添付できます。',
  several_number_repeated: '精算書を {{ result.count }} 件申請しました。1 人につき 1 件です。別の経費にも同じ領収書番号がある経費：{{ result.repeated }} 件。間違いの場合は「自分の精算書」で精算書を取り下げてください。',
  several_both_signs: '精算書を {{ result.count }} 件申請しました。1 人につき 1 件です。領収書のない経費：{{ result.no_receipt }} 件。別の経費にも同じ領収書番号がある経費：{{ result.repeated }} 件。直すには「自分の精算書」で精算書を取り下げてください。',
};

export const jaJP: TranslationData = {
  // This package's name and description on Setup's package list (`packages.MANIFEST_ID`).
  packages: {
    'app.objectstack.hothr.expense': {
      name: 'HotHR 経費精算',
      description: 'HotHR 経費精算モジュール——領収書付きの経費、出張申請、経費を承認に回す精算書、その払い戻し、会社の経費基準。',
    },
  },
  hooks: {
    expense_line_lock: {
      refusals: {
        RECORD_LOCKED: {
          message: 'この経費は提出済みの経費精算書に含まれているため、変更できません。',
          reasons: {
            on_report: { message: '経費 {{name}} はすでに経費精算書に含まれています。' },
            in_review: { message: '経費 {{name}} は経費精算書 {{report}} に含まれており、承認待ちです。変更するには精算書を取り消してください。' },
            rejected: { message: '経費 {{name}} は経費精算書 {{report}} に含まれており、却下されました。修正するには精算書を下書きに戻してください。' },
            decided: { message: '経費 {{name}} は経費精算書 {{report}} に含まれており、承認済みのため変更できません。' },
          },
        },
      },
    },
    expense_original_currency: {
      refusals: { VALIDATION_FAILED: { message: '原通貨の金額には通貨が必要です。領収書の原通貨（EUR など）を選んでください。' } },
    },
    expense_filed_for: {
      refusals: {
        FORBIDDEN: {
          message: 'あなたはこの従業員の経費の代行者ではありません。代行者は人事が従業員の記録で指定します。',
          reasons: {
            not_filer: { message: 'あなたはこの従業員の経費の代行者ではありません。代行者は人事が従業員の記録で指定します。' },
            hr_position: { message: '人事の担当者は、ほかの人の経費を登録できません。' },
            no_record: { message: 'ほかの人の経費を代行するには、ステータスが「在籍」の本人の従業員の記録が必要です。人事に問い合わせてください。' },
          },
        },
        CONFLICT: { message: '「対象の従業員」は登録時に決まり、変更できません。経費を削除して登録し直してください。' },
      },
    },
    expense_report_rules: {
      refusals: {
        FORBIDDEN: {
          message: '経費精算書は提出後、承認者がホームの「承認」から承認または却下します。',
          reasons: {
            decide: { message: '経費精算書は提出後、承認者がホームの「承認」から承認または却下します。' },
            pay: { message: '経費精算書は承認後、経費担当が「支払済みにする」で支払済みにします。' },
            undo: { message: '支払済みの経費精算書が承認済みに戻るのは、管理者が「支払済みを取り消す」を選んだときだけです。' },
            own: { message: '管理者を含め、自分の経費精算書を自分で決裁することはできません。この変更は別の管理者が行えます。' },
            foreign: { message: '経費精算書 {{name}} にほかの人の経費が含まれているため、提出できません。' },
            submit: { message: '経費精算書を提出できるのは支出した本人だけです。代わりに提出することはできません。' },
            not_filer: { message: 'あなたは {{worker}} の経費の代行者ではなくなったため、この精算書は提出できません。削除だけができます。' },
            hr_position: { message: '人事の担当者は、ほかの人の経費を提出できません。' },
            no_record: { message: 'ほかの人の経費を代行するには、ステータスが「在籍」の本人の従業員の記録が必要です。人事に問い合わせてください。' },
            assistant: { message: 'アシスタントは経費精算書を承認に提出できません。登録した本人が経費精算書のページで「提出」を押してください。' },
          },
        },
        VALIDATION_FAILED: {
          message: '提出する前に、この経費精算書に経費を追加してください。',
          reasons: {
            no_expenses: { message: '提出する前に、経費精算書 {{name}} に経費を追加してください。' },
          },
        },
        RECORD_LOCKED: {
          message: 'この経費精算書は変更できません。',
          reasons: {
            approved: { message: '経費精算書 {{name}} は承認済みのため変更できません。経費担当が支払済みにします。' },
            paid: { message: '経費精算書 {{name}} は支払済みのため変更できません。' },
            in_review: { message: '経費精算書 {{name}} はすでに提出され、承認待ちです。変更するには取り消してください。' },
            not_asked: { message: '経費精算書 {{name}} は提出済みですが、承認は進んでいません。変更するには「下書きに戻す」を選び、もう一度提出してください。' },
            owner: { message: '経費精算書 {{name}} は提出済みのため、所有者は変更できません。ほかの人に渡せるのは下書きだけです。' },
            under_way: { message: '経費精算書 {{name}} は提出または決裁された直後のため、下書きに戻されませんでした。5分後に開き直してください。' },
            moved: { message: '経費精算書 {{name}} はその間に変更されたため、保存されませんでした。開き直して現在の状態を確認してください。' },
            delete: { message: '削除できるのは下書きの経費精算書のみです。経費精算書 {{name}} は提出済みです。' },
            delete_approved: { message: '経費精算書 {{name}} は承認済みのため削除できません。承認済みまたは支払済みの経費精算書は記録として残ります。' },
            delete_paid: { message: '経費精算書 {{name}} は支払済みのため削除できません。承認済みまたは支払済みの経費精算書は記録として残ります。' },
          },
        },
      },
    },
    expense_request_decision_guard: {
      refusals: {
        FORBIDDEN: {
          message: '出張申請は提出後、承認者がホームの「承認」から承認または却下します。',
          reasons: {
            submit: { message: '出張申請を提出できるのは出張者本人だけです。代わりに提出することはできません。' },
            own: { message: '管理者を含め、自分の出張申請を自分で決裁することはできません。この変更は別の管理者が行えます。' },
            assistant: { message: 'アシスタントは出張申請を承認に提出できません。出張者本人が出張申請のページで「提出」を押してください。' },
            assistant_cancel: { message: 'アシスタントは出張をキャンセルできません。出張者本人が出張申請のページで「出張をキャンセル」を押してください。' },
            assistant_close: { message: 'アシスタントは出張を完了にできません。出張者本人が出張申請のページで「出張を完了」を押してください。' },
            reopen: { message: '完了した出張申請が承認済みに戻るのは、出張者が「出張申請に紐づけて精算」で後から届いた経費を申請したとき、または完了の原因となった支払いを管理者が取り消したときだけです。' },
          },
        },
        RECORD_LOCKED: {
          message: 'この出張申請はその間に変更されたため、保存されませんでした。開き直して現在の状態を確認してください。',
          reasons: {
            in_review: { message: '出張申請 {{name}} はすでに提出され、承認待ちです。変更するには取り消してください。' },
            not_asked: { message: '出張申請 {{name}} は提出済みですが、承認は進んでいません。変更するには「下書きに戻す」を選び、もう一度提出してください。' },
            owner: { message: '出張申請 {{name}} は提出済みのため、出張者は変更できません。ほかの人に渡せるのは下書きだけです。' },
            under_way: { message: '出張申請 {{name}} は提出または決裁された直後のため、下書きに戻されませんでした。5分後に開き直してください。' },
            moved: { message: '出張申請 {{name}} はその間に変更されたため、保存されませんでした。開き直して現在の状態を確認してください。' },
            paid: { message: '出張申請 {{name}} には支払済みの経費精算書があるため、キャンセルできません。出張を終えるには「出張を完了」を使ってください。' },
          },
        },
      },
    },
    expense_request_delete_guard: {
      refusals: {
        RECORD_LOCKED: {
          message: '削除できるのは下書きの出張申請だけです。承認済みの出張を取りやめるには「出張をキャンセル」を使ってください。',
          reasons: {
            submitted: { message: '削除できるのは下書きの出張申請だけです。出張申請 {{name}} は承認待ちです。承認後は「出張をキャンセル」で取りやめられます。' },
            approved: { message: '削除できるのは下書きの出張申請だけです。出張申請 {{name}} は承認済みです。出張を取りやめるには「出張をキャンセル」を使ってください。' },
            rejected: { message: '削除できるのは下書きの出張申請だけです。出張申請 {{name}} は却下されました。下書きに戻してから修正または削除してください。' },
            cancelled: { message: '削除できるのは下書きの出張申請だけです。出張申請 {{name}} はキャンセル済みで、記録として残ります。' },
            closed: { message: '削除できるのは下書きの出張申請だけです。出張申請 {{name}} は完了しており、経費精算書とともに記録として残ります。' },
          },
        },
      },
    },
    expense_request_line_lock: {
      refusals: {
        RECORD_LOCKED: {
          message: '出張申請 {{request}} は提出済みのため、行程はロックされています。記入できるのは予約番号だけです。変更するには下書きに取り消してください。',
          reasons: {
            approved: { message: '出張申請 {{request}} は承認済みのため、行程は確定しています。記入できるのは予約番号だけです。計画を変えるには出張を取り消し、新しい申請を出してください。' },
            cancelled: { message: '出張申請 {{request}} は取り消し済みのため、行程は確定しています。記入できるのは予約番号だけです。' },
            closed: { message: '出張申請 {{request}} は完了済みのため、行程は確定しています。記入できるのは予約番号だけです。' },
          },
        },
      },
    },
  },
  objects: {
    hr_expense: {
      label: '経費',
      pluralLabel: '経費',
      description: '従業員が会社のために支払った費用（領収書付き）',
      fields: {
        owner_id: { label: '登録者' },
        name: { label: '説明' },
        filed_for: { label: '対象の従業員', help: 'ほかの人が代行する場合に、実際に支出した従業員。' },
        expense_date: { label: '日付', help: 'お金を使った日。未来の日付は指定できません。ホテルなどを前払いした場合は、支払った日です。' },
        category: {
          label: 'カテゴリ',
          options: {
            travel: '交通',
            lodging: '宿泊',
            meals: '食事',
            equipment: '機器',
            other: 'その他',
          },
        },
        amount: { label: '金額' },
        original_amount: { label: '原通貨の金額', help: '領収書が別の通貨の場合の、領収書上の金額。それ以外は空欄にします。' },
        original_currency: { label: '原通貨', help: '領収書の通貨（EUR など）。原通貨の金額がある場合だけ保存されます。' },
        paid_by: {
          label: '支払者',
          help: '立て替えた従業員（精算対象）、または会社。',
          options: {
            employee: '従業員',
            company: '会社',
          },
        },
        merchant: { label: '支払先' },
        receipt_number: { label: '領収書番号' },
        receipt_count: { label: '領収書の数', help: '添付されているファイルの数。' },
        no_receipt: { label: '領収書なし', help: 'この経費には何も添付されていません。' },
        receipt_number_repeated: { label: '番号が使用済み', help: '別の経費にも同じ領収書番号があります。' },
        receipt_key: { label: '領収書番号（照合用）' },
        source: {
          label: '登録元',
          help: '手入力、エージェントによる登録、またはインポート。',
          options: {
            manual: '手入力',
            agent: 'エージェント',
            import: 'インポート',
          },
        },
        is_billable: {
          label: '請求対象',
          help: 'この経費を顧客に請求するかどうかです。',
        },
        hr_expense_report: { label: '経費精算書' },
        status: {
          label: 'ステータス',
          options: {
            draft: '下書き',
            submitted: '提出済み',
            approved: '承認済み',
            rejected: '却下',
          },
        },
        approver: { label: '承認者' },
        notes: { label: 'メモ' },
        review_notes: { label: 'チェックメモ', help: 'チェックで見つかった点。承認者が読みます。' },
      },
      _views: {
        all_expenses: { label: 'すべての経費' },
        my_expenses: {
          label: '自分の経費',
          emptyState: {
            title: '経費はまだありません',
            message: '「経費を新規作成」を選び、使った内容を入力して領収書を添付してください。次に、その経費で「精算を申請」を選びます。',
          },
          bulkActions: {
            delete: { label: '削除', confirmLabel: '削除', confirmText: '{{count}} 件の経費を削除しますか？削除したレコードはごみ箱に移り、管理者がそこから復元できます。' },
          },
        },
      },
      _sections: {
        basic: { label: '経費' },
      },
      _validations: {
        expense_status_progression: { message: 'このステータス変更はできません。経費は精算書に従います：下書き → 提出済み → 承認済みまたは却下。精算書が取り消されるか修正に戻されると下書きに戻ります。' },
        expense_amount_decimals: { message: '金額は小数点以下2桁までです。' },
        expense_amount_zero: { message: '金額に 0 は指定できません。実際に支払った金額を入力してください。' },
        expense_date_future: { message: '日付を未来の日にすることはできません。実際にお金を使った日を入力してください。前払いの場合も、支払った日です。' },
      },
      _actions: {
        submit_for_reimbursement: { label: '精算を申請', successMessage: '精算を申請しました。「自分の精算書」で進捗を確認できます。', outcomeMessages: submitOutcomes, refusals: submitRefusals },
        submit_trip_for_reimbursement: {
          label: '出張申請に紐づけて精算',
          description: 'これらの経費を、承認済みまたは完了の出張申請に紐づけて精算します。',
          submitText: '申請',
          successMessage: '出張申請に紐づけて精算を申請しました。「自分の精算書」で進捗を確認できます。',
          outcomeMessages: submitOutcomes,
          notices: {
            no_receipt: { body: 'この経費には領収書がありません。' },
            number_repeated: { body: 'この経費の領収書番号は、別の経費でも使われています。' },
          },
          refusals: submitRefusals,
          params: {
            hr_expense_request: { label: '出張申請', helpText: 'これらの経費を使った出張申請。承認済みのものと完了したものを選べます。完了したものは承認済みに戻ります。' },
          },
        },
      },
    },
    hr_expense_report: {
      label: '経費精算書',
      pluralLabel: '経費精算書',
      description: 'まとめて承認され、従業員に払い戻される経費',
      fields: {
        owner_id: { label: '提出者' },
        filed_for: { label: '対象の従業員', help: 'ほかの人が代行する場合に、実際に支出した従業員。' },
        pay_to: { label: '支払先' },
        payee_id: { label: '支払先 ID' },
        payee_name: { label: '受取人' },
        filed_for_user: { label: '従業員のアカウント' },
        report_number: { label: '精算書番号' },
        name: { label: 'タイトル' },
        customer: { label: '顧客', help: '支出の対象となった顧客（ある場合）。' },
        total_amount: { label: '合計' },
        reimbursable_amount: { label: '払戻額', help: '従業員が立て替えた経費。' },
        expenses_without_receipt: { label: '領収書なしの件数', help: '何も添付されていない経費の件数。' },
        expenses_with_repeated_number: { label: '使用済み番号の件数', help: '別の経費にも同じ領収書番号がある経費の件数。' },
        status: {
          label: 'ステータス',
          options: {
            draft: '下書き',
            submitted: '提出済み',
            approved: '承認済み',
            paid: '支払済み',
            rejected: '却下',
          },
        },
        approver: { label: '承認者' },
        first_approver: { label: '最初の承認者' },
        rejection_reason: { label: '却下の理由', help: '却下した人が書いた理由です。' },
        finance_review_amount: { label: '財務承認の開始金額', help: '合計がこの金額以上の場合、財務管理者も承認します。精算書の提出時に会社の設定から取得します。' },
        submitted_date: { label: '提出日時' },
        approved_date: { label: '承認日時' },
        description: { label: '備考' },
        review_notes: { label: 'チェックメモ', help: 'チェックで見つかった点。承認者が読みます。' },
        hr_expense_request: { label: '出張申請', help: 'これらの経費が属する承認済みの出張申請。' },
        request_cancelled: { label: '出張キャンセル', help: '出張者がこの出張をキャンセルしたかどうか。キャンセルした時点で、支払済みの精算書はありませんでした。' },
        request_estimated_amount: { label: '出張の見積金額', help: '出張申請の見積金額。' },
        request_reported_amount: { label: '出張の精算額', help: 'この出張申請の申請済み・承認済み・支払済みの精算書の合計。' },
        request_over_estimate: { label: '出張の見積超過' },
        payment_date: { label: '支払日' },
        payment_reference: { label: '支払参照番号' },
        pay_today: { label: '今日' },
      },
      _views: {
        all_expense_reports: { label: 'すべての経費精算書' },
        my_expense_reports: {
          label: '自分の精算書',
          emptyState: {
            title: '経費精算書はまだありません',
            message: '「経費」を開き、使った経費で「精算を申請」を選んでください。精算書は自動で作成され、ここに表示されます。',
          },
        },
        expense_reports_to_approve: {
          label: '承認待ちの精算書',
          emptyState: {
            title: 'ここにあなたの承認を待つものはありません',
            message: 'ホームの「承認」にだけ表示される承認もあります。そちらもご確認ください。',
          },
        },
        expense_reports_to_pay: {
          label: '支払待ちの精算書',
          bulkActions: {
            mark_expense_reports_paid: { confirmText: '{{count}} 件の経費精算書を、同じ日付と同じ参照番号で支払済みにしますか？1 件でも支払済みにできない場合は、どれも支払済みになりません。' },
          },
        },
      },
      _sections: {
        basic: { label: '経費精算書' },
        trip: { label: '出張申請' },
        payment: { label: '支払' },
      },
      _validations: {
        expense_report_status_progression: { message: 'このステータス変更はできません。精算書は 下書き → 提出済み → 承認済み → 支払済み と進みます。提出済みの精算書は下書きに取り消せ、却下された精算書は下書きに戻して修正します。' },
      },
      _actions: {
        submit_expense_report: { label: '提出', successMessage: '経費精算書 {{ record.name }} を承認に提出しました。' },
        reopen_expense_report: { label: '下書きに戻す', successMessage: '経費精算書 {{ record.name }} を下書きに戻しました。' },
        mark_expense_report_paid: {
          label: '支払済みにする',
          successMessage: '経費精算書 {{ record.name }} を支払済みにしました。',
          description: '誰に、いくら、どの銀行口座へ払い戻すかを確認してください。銀行口座が表示されない場合、この人の口座は登録されていません。',
          submitText: '支払済みにする',
          preflight: {
            fields: { '': '銀行口座', '0.bank_name': '銀行名・支店名' },
            columns: { '': { account_holder: '口座名義', account_number: '口座番号' } },
          },
          params: {
            payee: { label: '支払先' },
            payment_date: { label: '支払日' },
            payment_reference: { label: '支払参照番号' },
          },
          refusals: {
            FORBIDDEN: { message: '経費精算書を支払済みにできるのは経費担当のみで、承認後に行います。' },
            VALIDATION_FAILED: {
              message: '支払済みにするには、経費精算書を開いてください。',
              reasons: {
                future_date: { message: '支払日に未来の日付は指定できません。実際に支払った日を入力してください。' },
              },
            },
            RECORD_NOT_FOUND: { message: 'この経費精算書はすでに存在しません。' },
            CONFLICT: { message: '支払済みにできるのは承認済みの経費精算書のみです。経費精算書 {{name}} は承認済みではありません。' },
          },
        },
        mark_expense_reports_paid: {
          label: '支払済みにする',
          successMessage: '支払済みにした精算書：{{ result.count }} 件。払戻額の合計：{{ result.total | number:2 }}。',
          params: {
            payment_date: { label: '支払日', helpText: '空欄にすると今日になります。' },
            payment_reference: { label: '支払参照番号' },
          },
          refusals: {
            FORBIDDEN: { message: '経費精算書を支払済みにできるのは経費担当のみで、承認後に行います。' },
            VALIDATION_FAILED: {
              message: 'どの精算書も支払済みになっていません。',
              reasons: {
                nothing_selected: { message: '支払済みにする経費精算書を選択してください。' },
                future_date: { message: '支払日に未来の日付は指定できません。実際に支払った日を入力してください。' },
              },
            },
            CONFLICT: {
              message: 'どの精算書も支払済みになっていません。',
              reasons: {
                already_paid: { message: '経費精算書 {{number}}（{{name}}）はすでに支払済みです。' },
                not_approved: { message: '経費精算書 {{number}}（{{name}}）は承認済みではありません。' },
                gone: { message: '選択した精算書のうち {{count}} 件はすでに存在しません。' },
              },
            },
          },
        },
        undo_expense_report_paid: {
          label: '支払済みを取り消す',
          confirmText: 'この経費精算書を承認済みに戻しますか？支払日と支払参照番号は空になり、履歴に残ります。従業員に通知が届きます。支払いにより完了した出張申請は承認済みに戻ります。',
          successMessage: '経費精算書 {{ record.name }} は承認済みに戻りました。',
          refusals: {
            FORBIDDEN: { message: '支払済みを取り消せるのは管理者のみです。' },
            VALIDATION_FAILED: { message: '支払済みを取り消すには、経費精算書を開いてください。' },
            RECORD_NOT_FOUND: { message: 'この経費精算書はすでに存在しません。' },
            CONFLICT: { message: '経費精算書 {{name}} は支払済みではないため、取り消すものはありません。' },
          },
        },
      },
    },
    // The travel request (hotcrm#2578).
    hr_expense_request: {
      label: '出張申請',
      pluralLabel: '出張申請',
      description: '出張前の申請：行き先、日程、目的、おおよその費用',
      fields: {
        owner_id: { label: '出張者' },
        request_number: { label: '申請番号' },
        name: { label: '出張目的' },
        destination: { label: '行き先' },
        start_date: { label: '開始日' },
        end_date: { label: '終了日' },
        days: { label: '日数' },
        customer: { label: '顧客' },
        estimated_amount: { label: '見積金額', help: '出張全体の合計額（支払者を問わず）。' },
        reported_amount: { label: '精算額', help: 'この申請の申請済み・承認済み・支払済みの経費精算書の合計。' },
        estimate_difference: { label: '見積との差額', help: '精算額から見積金額を引いた額。ゼロより大きければ見積超過です。' },
        over_estimate: { label: '見積超過' },
        itinerary: { label: '行程' },
        notes: { label: 'メモ' },
        source: {
          label: '登録元',
          help: '手入力、エージェントによる登録、またはインポート。',
          options: {
            manual: '手入力',
            agent: 'エージェント',
            import: 'インポート',
          },
        },
        status: {
          label: 'ステータス',
          options: {
            draft: '下書き',
            submitted: '提出済み',
            approved: '承認済み',
            rejected: '却下',
            cancelled: 'キャンセル',
            closed: '完了',
          },
        },
        approver: { label: '承認者' },
        rejection_reason: { label: '却下の理由', help: '却下した人が書いた理由です。' },
        closed_by_payment: { label: '支払いにより完了' },
        review_notes: { label: '確認メモ', help: 'アシスタントやルールが見つけた点。承認者向け。' },
      },
      _views: {
        all_travel_requests: { label: 'すべての出張申請' },
        my_travel_requests: {
          label: '自分の出張申請',
          emptyState: {
            title: '出張申請はまだありません',
            message: '出張の前に申請するには、「出張申請を新規作成」を選び、次に「提出」を選びます。出張申請がなくても経費は精算できます。',
          },
        },
        travel_requests_to_approve: {
          label: '承認待ちの出張申請',
          emptyState: {
            title: 'ここにあなたの承認を待つものはありません',
            message: 'ホームの「承認」にだけ表示される承認もあります。そちらもご確認ください。',
          },
        },
      },
      _sections: {
        trip: { label: '出張' },
        spend: { label: '支出' },
        review: { label: '承認' },
      },
      _validations: {
        expense_request_dates: { message: '終了日は開始日以降にしてください。' },
        expense_request_status_progression: { message: 'このステータス変更はできません。出張申請は 下書き → 提出済み → 承認済み または 却下 と進みます。却下された申請は下書きに戻して修正し、承認済みの申請は出張前にキャンセル、出張後に完了にします。' },
      },
      _actions: {
        submit_expense_request: { label: '提出', successMessage: '出張申請 {{ record.name }} を承認に提出しました。' },
        reopen_expense_request: { label: '下書きに戻す', successMessage: '出張申請 {{ record.name }} を下書きに戻しました。' },
        cancel_expense_request: { label: '出張をキャンセル', confirmText: 'この出張をキャンセルしますか？キャンセルした申請は再開できません。新しい計画は新たに申請してください。', successMessage: '出張申請 {{ record.name }} をキャンセルしました。' },
        close_expense_request: { label: '出張を完了', confirmText: 'この出張を完了にしますか？後から届いた経費も「出張申請に紐づけて精算」で申請でき、出張申請は承認済みに戻ります。', successMessage: '出張申請 {{ record.name }} を完了にしました。' },
      },
    },
    hr_expense_request_line: {
      label: '行程明細',
      pluralLabel: '行程明細',
      description: '出張の1区間：何を予約するか、どこからどこへ、いつ',
      fields: {
        hr_expense_request: { label: '出張申請' },
        line_number: { label: '行番号' },
        kind: {
          label: '種別',
          options: {
            flight: '航空便',
            train: '列車',
            car: '車',
            hotel: 'ホテル',
            other: 'その他',
          },
        },
        origin: { label: '出発地' },
        destination: { label: '到着地', help: 'この区間の行き先、またはホテルの所在地。' },
        start_date: { label: '開始日' },
        end_date: { label: '終了日', help: 'ホテルはチェックアウト日。日帰りの区間は空欄で構いません。' },
        details: { label: '要望', help: '座席、ホテルなどの要望。' },
        booking_reference: { label: '予約番号', help: '予約後に出張者本人、または本人に代わって操作するアシスタントが記入する確認番号。' },
      },
      _views: {
        all_itinerary_lines: { label: 'すべての行程明細' },
      },
      _sections: {
        leg: { label: '区間' },
        booking: { label: '予約' },
      },
      _validations: {
        expense_request_line_dates: { message: '終了日は開始日以降にしてください。' },
      },
    },
    hr_expense_standard: {
      label: '経費基準',
      pluralLabel: '経費基準',
      description: '使ってよい金額について会社が定めた基準。社員とアシスタントが参照します。製品自体は判定もブロックもしません',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '名前', help: '例：「ホテル、一級都市」。' },
        category: {
          label: 'カテゴリ',
          help: 'この基準が対象とする経費カテゴリ。空欄はすべてのカテゴリ。',
          options: {
            travel: '交通',
            lodging: '宿泊',
            meals: '食事',
            equipment: '機器',
            other: 'その他',
          },
        },
        limit_amount: { label: '上限', help: '使ってよい上限額（組織の通貨）。文章だけの基準は空欄にします。' },
        limit_per: {
          label: '単位',
          help: '上限を何ごとに数えるか。',
          options: {
            night: '1泊',
            day: '1日',
            item: '1件',
            trip: '1出張',
          },
        },
        applies_to: { label: '適用対象', help: '誰に、どこで適用するかを文章で。例：「マネージャー以上」「一級都市」。' },
        details: { label: '詳細', help: '数字で言えないこと：例外、含まれるもの、問い合わせ先。' },
        is_active: { label: '有効', help: '外すと、削除せずに基準を廃止できます。' },
      },
      _views: {
        all_expense_standards: { label: '経費基準' },
      },
      _sections: {
        basic: { label: '経費基準' },
      },
    },
  },
  // Step names the approval request shows the submitter and the approvers.
  flows: {
    expense_report_approval: {
      label: '経費精算書承認',
      approvals: {
        approver_review: { label: '上長レビュー' },
        finance_review: { label: '財務管理者レビュー' },
      },
    },
    expense_request_approval: {
      label: '出張申請の承認',
      approvals: {
        approver_review: { label: '上長レビュー' },
      },
    },
  },
  apps: {
    // The app is the base package's; these are the entries this module adds to it.
    hr_hothr: {
      label: '人事',
      navigation: {
        nav_expenses: { label: '経費' },
        nav_expense_reports: { label: '経費精算書' },
        nav_expense_reports_to_pay: { label: '経費精算書' },
        nav_travel_requests: { label: '出張申請' },
        nav_expense_standards: { label: '経費基準' },
        nav_settings: { label: '人事設定' },
      },
    },
  },
  datasets: {
    hr_expense_spend: {
      label: '経費',
      description: '会社のために使った金額。使った日で集計します。財務はすべての人の分を見られます。それ以外の人に見えるのは、自分の分と、自分の承認を待っている、または待っていた精算書だけなので、部署の数字がその部署のすべてではないことがあります。',
      dimensions: {
        department: { label: '部署', description: '登録した人が現在所属している部署。代行で登録された従業員の部署ではなく、下の部署も含みません。異動した人の以前の経費は、今の部署に入ります。部署全体が見えるのは財務だけです。ほかの人に見える部署の金額は、本人の分と、承認のために自分に送られた分だけで、部署の合計ではありません。承認をしない人には、本人の金額だけです。表示されない部署は、見えないだけかもしれません。' },
        person: { label: '従業員', description: '経費を登録し、精算書を提出した人。アカウントのない従業員の経費では、本人ではなく代行者です。「対象の従業員」で分けると区別できます。承認する人には、自分が承認する人の分も見えます。本人の分は、本人の名前の行だけです。' },
        filed_for: { label: '対象の従業員', description: '実際にお金を使った、アカウントのない従業員。空欄は、登録した人自身の経費です。' },
        category: { label: 'カテゴリ', description: '交通（切符、航空券、近距離の移動）、宿泊、食事、機器、その他。' },
        paid_by: { label: '支払者', description: '立て替えた従業員（払い戻しを受けます）、または会社。' },
        expense_date: { label: '日付', description: 'お金を使った日。' },
      },
      measures: {
        expense_amount: { label: '経費合計', description: '承認済みの経費の合計。使った日で集計し、従業員が払った分も会社が払った分も含みます。下書き、承認待ち、却下は含みません。' },
        travel_amount: { label: '出張費', description: '承認済みの交通費と宿泊費の合計。使った日で集計し、誰が払ったかは問いません。出張中の食事は含みません。精算書に出張が記載されているとは限らないためです。' },
        pending_amount: { label: '承認待ちの金額', description: '提出済みで、まだ承認も却下もされていない精算書の経費の合計。誰が払ったかは問いません。' },
      },
    },
    hr_expense_payment: {
      label: '精算',
      description: '従業員が立て替え、払い戻しを受ける金額。承認済み、未払い、払い戻し済みの分があります。財務はすべての人の分を見られます。それ以外の人に見えるのは、自分の分と、自分の承認を待っている、または待っていた精算書だけなので、部署の数字がその部署のすべてではないことがあります。',
      dimensions: {
        department: { label: '部署', description: '登録した人が現在所属している部署。代行で登録された従業員の部署ではなく、下の部署も含みません。異動した人の以前の経費は、今の部署に入ります。部署全体が見えるのは財務だけです。ほかの人に見える部署の金額は、本人の分と、承認のために自分に送られた分だけで、部署の合計ではありません。承認をしない人には、本人の金額だけです。表示されない部署は、見えないだけかもしれません。' },
        person: { label: '従業員', description: '経費を登録し、精算書を提出した人。アカウントのない従業員の経費では、本人ではなく代行者です。「対象の従業員」で分けると区別できます。承認する人には、自分が承認する人の分も見えます。本人の分は、本人の名前の行だけです。' },
        filed_for: { label: '対象の従業員', description: '実際にお金を使った、アカウントのない従業員。空欄は、登録した人自身の経費です。' },
        submitted_date: { label: '提出日時', description: '精算書が最後に提出された日時。' },
        approved_date: { label: '承認日時', description: '最後の承認が行われた日時。' },
        payment_date: { label: '支払日', description: '財務が記録した支払日。' },
      },
      measures: {
        reimbursement_amount: { label: '精算金額', description: '承認済みの精算書で従業員が立て替えた金額の合計。承認日で集計し、払い戻し済みかどうかは問いません。全期間では未払い金額と払い戻し済み金額の合計に等しくなりますが、1か月だけでは日付の基準が違うため一致しません。会社が直接払った分は含みません。閲覧者が見られる精算書の全員の分で、閲覧者本人だけの分は「自分の精算金額」です。' },
        unpaid_amount: { label: '従業員への未払い金額', description: '会社が今、従業員に払い戻すべき金額。承認済みで、まだ支払済みになっていない精算書で従業員が立て替えた分です。閲覧者が見られる精算書の全員の分で、閲覧者本人だけの分は「自分への未払い金額」です。' },
        paid_amount: { label: '払い戻し済み金額', description: '従業員に払い戻した金額の合計。財務が記録した支払日で集計します。' },
        unpaid_report_count: { label: '支払待ちの精算書数', description: '承認済みで、まだ支払済みになっていない精算書の数。一覧「支払待ちの精算書」と同じです。会社がすべて払った精算書も含みます。' },
        pending_report_count: { label: '承認待ちの精算書数', description: '提出済みで、まだ承認も却下もされていない精算書の数。' },
        my_reimbursement_amount: { label: '自分の精算金額', description: '質問した本人の精算金額で、ほかの人の分は含みません。本人の承認済みの精算書で立て替えた金額の合計です。承認日で集計し、払い戻し済みかどうかは問いません。' },
        my_unpaid_amount: { label: '自分への未払い金額', description: '会社が今、質問した本人に払い戻すべき金額で、ほかの人の分は含みません。本人の承認済みで、まだ支払済みになっていない精算書で立て替えた分です。' },
      },
    },
  },
  books: {
    hr_expense_manual: {
      label: 'HotHR 経費精算マニュアル',
      description: '領収書付きの経費の登録、出張前の申請、精算書での提出、承認者、払い戻し、各数値が集計する内容、アシスタントができること。',
      groups: { expense: { label: '経費精算' } },
    },
  },
};

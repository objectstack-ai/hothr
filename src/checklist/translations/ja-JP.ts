// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** 日本語: the checklist module's names, messages and refusals. */
export const jaJP: TranslationData = {
  packages: { 'app.objectstack.hothr.checklist': { name: 'HotHR 入社と退職', description: 'HotHR 入社と退職モジュール：入社や退職のときに行うことのチェックリストと、各人のタスク。' } },
  hooks: {
    checklist_rules: {
      refusals: {
        FORBIDDEN: { message: 'アシスタントはチェックリストの開始や取り消しができません。人がチェックリストのページで行ってください。' },
        CONFLICT: {
          message: 'このチェックリストは保存できません。',
          reasons: {
            no_template: { message: 'テンプレートを選んでください。' },
            inactive: { message: 'テンプレート「{{template}}」は無効です。別のものを選んでください。' },
            no_day: { message: '最終勤務日がまだありません。先に従業員記録に退職予定日を入力してください。' },
            another: { message: 'この人には、同じ種類の終わっていないチェックリストがあります。先に完了するか取り消してください。' },
            born_preparing: { message: 'チェックリストは「準備中」から始まります。ページで開始してください。' },
            fixed: { message: 'チェックリストの従業員とテンプレートは変更できません。取り消して新しく作成してください。' },
            status: { message: 'ステータスをこのように変更することはできません。' },
            no_tasks: { message: 'このチェックリストには未完了のタスクがありません。先に追加してください。' },
          },
        },
      },
    },
    checklist_task_rules: {
      refusals: {
        FORBIDDEN: { message: '変更できるのはタスクの状態とメモです。ほかの変更は人事に依頼してください。' },
        CONFLICT: {
          message: 'このタスクは保存できません。',
          reasons: {
            not_started: { message: '先にチェックリストを開始してください。' },
            cancelled: { message: 'このチェックリストは取り消されました。新しく作成してください。' },
            born_open: { message: '新しいタスクは「未完了」から始まります。' },
            fixed: { message: 'タスクを別のチェックリストに移すことはできません。' },
            another: { message: 'この人には、同じ種類の終わっていないチェックリストがあります。先に完了するか取り消してください。' },
            switched_off: { message: 'この人のアカウントは停止されています。別の人を選んでください。' },
            deleted: { message: 'このチェックリストは削除されました。先に復元してください。' },
          },
        },
      },
    },
  },
  objects: {
    hr_checklist_template: {
      label: 'チェックリストのテンプレート',
      pluralLabel: 'チェックリストのテンプレート',
      description: '入社または退職のときに行うこと',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '名称' },
        kind: { label: '用途', options: { joining: '入社', leaving: '退職' } },
        note: { label: '使う場面', help: 'どの国向けか、インターン向けか、など。' },
        active: { label: '有効', help: '使わなくなったテンプレートは無効にします。' },
      },
      _relatedLists: { hr_checklist_template_task: { label: 'タスク' } },
      _views: { all_checklist_templates: { label: 'すべて' } },
    },
    hr_checklist_template_task: {
      label: 'テンプレートのタスク',
      pluralLabel: 'テンプレートのタスク',
      description: 'テンプレートの一つのタスク',
      fields: {
        template: { label: 'テンプレート' },
        what: { label: 'タスク' },
        how: { label: '進め方', help: '担当する人に進め方を説明します。' },
        who: { label: '担当', options: { hr: '人事（リストを準備する人）', manager: '本人の上司', employee: '従業員本人', person: '指定した人' } },
        person: { label: '指定した人', help: 'アカウントが有効な人に限ります。空欄のときは、リストを準備する人の担当になります。' },
        days: { label: '日数', help: '入社日または最終勤務日から数えた暦日。-3 は三日前、0 は当日、30 は三十日後です。' },
      },
      _views: { all_checklist_template_tasks: { label: 'すべて' } },
    },
    hr_checklist: {
      label: 'チェックリスト',
      pluralLabel: 'チェックリスト',
      description: '入社または退職する一人について行うこと',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: 'タイトル' },
        employee: { label: '従業員' },
        template: { label: 'テンプレート', help: 'タスクがコピーされます。退職の場合は、先に従業員記録に退職予定日を入力してください。' },
        kind: { label: '用途', options: { joining: '入社', leaving: '退職' } },
        day: { label: '入社日または最終勤務日', help: '従業員記録の日付です。そちらが変わると、未完了のタスクの期日も動きます。' },
        all_tasks: { label: 'タスク数' },
        open_tasks: { label: '未完了のタスク' },
        status: { label: 'ステータス', options: { preparing: '準備中', under_way: '進行中', completed: '完了', cancelled: '取消済み' } },
        prepared_by: { label: '準備した人' },
        started_by: { label: '開始した人' },
        started_at: { label: '開始日時' },
        event: { label: '直近の出来事' },
        event_key: { label: '直近の出来事のキー' },
        event_at: { label: '直近の出来事の日時' },
        event_by: { label: '直近の出来事の操作者' },
        follow_by: { label: '従業員記録を変更した人' },
      },
      _relatedLists: { hr_checklist_task: { label: 'タスク' } },
      _views: { unfinished: { label: '未終了' }, all_checklists: { label: 'すべて' } },
      _actions: {
        start_checklist: { label: '開始', confirmText: 'このチェックリストを開始しますか？タスクのある全員に知らされます。', successMessage: '開始しました。' },
        cancel_checklist: { label: 'チェックリストを取り消す', confirmText: 'このチェックリストを取り消しますか？未完了のタスクは「不要」になり、元に戻せません。開始済みの場合は、未完了のタスクがある人に知らされます。' },
      },
    },
    hr_checklist_task: {
      label: 'タスク',
      pluralLabel: 'タスク',
      description: '入社または退職する人のために行う一つのこと',
      fields: {
        owner_id: { label: '所有者' },
        checklist: { label: 'チェックリスト' },
        what: { label: 'タスク' },
        how: { label: '進め方' },
        employee_name: { label: '従業員' },
        day: { label: '入社日または最終勤務日' },
        assigned_to: { label: '担当者', help: '一人だけです。チェックリストの開始後にタスクが見えるようになります。空欄のときは、リストを準備した人です。' },
        who: { label: '担当', help: 'テンプレートの指定どおりです。', options: { hr: '人事（リストを準備する人）', manager: '本人の上司', employee: '従業員本人', person: '指定した人' } },
        due_on: { label: '期日' },
        status: { label: 'ステータス', options: { open: '未完了', done: '完了', not_needed: '不要' } },
        note: { label: 'メモ' },
        done_by: { label: '完了した人' },
        done_on: { label: '完了日時' },
        at_cancel: { label: 'リストの取り消し時' },
        given_key: { label: '割り当てのキー' },
        given_at: { label: '割り当て日時' },
        given_by: { label: '割り当てた人' },
      },
      _views: {
        my_tasks: { label: '自分のタスク', emptyState: { title: '未完了のタスクはありません', message: '入社や退職があると人事がタスクを割り当て、通知が届きます。' } },
        my_finished_tasks: { label: '自分の完了したタスク' },
        all_tasks: { label: 'すべてのタスク' },
        late_tasks: { label: '期日を過ぎたタスク' },
      },
      _actions: { task_done: { label: '完了' }, task_not_needed: { label: '不要' }, task_open_again: { label: '再び開く' } },
    },
  },
  apps: { hr_hothr: { label: '人事', navigation: { nav_tasks: { label: 'タスク' }, nav_checklists: { label: 'チェックリスト' }, nav_checklist_templates: { label: 'チェックリストのテンプレート' } } } },
  books: {
    hr_checklist_manual: {
      label: 'HotHR 入社と退職マニュアル',
      description: '入社や退職のときの自分のタスク、人事によるテンプレートの管理とチェックリストの準備・開始・取り消し、誰が何を見られるか。',
      groups: { checklist: { label: '入社と退職' } },
    },
  },
};

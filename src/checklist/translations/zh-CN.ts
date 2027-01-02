// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** 简体中文: the checklist module's names, messages and refusals. */
export const zhCN: TranslationData = {
  packages: { 'app.objectstack.hothr.checklist': { name: 'HotHR 入职与离职', description: 'HotHR 入职与离职模块：有人入职或离职时要做的事的清单，以及每个人的任务。' } },
  hooks: {
    checklist_rules: {
      refusals: {
        FORBIDDEN: { message: '助手不能启动或取消清单。请由人在清单页面上操作。' },
        CONFLICT: {
          message: '这份清单不能保存。',
          reasons: {
            no_template: { message: '请选择模板。' },
            inactive: { message: '模板「{{template}}」已停用。请另选一个。' },
            no_day: { message: '还没有最后工作日。请先在员工档案中填写计划离职日。' },
            another: { message: '此人还有一份同类清单没有结束。请先完成或取消它。' },
            born_preparing: { message: '清单从「准备中」开始。请在它的页面上启动。' },
            fixed: { message: '清单的员工和模板不能更改。请取消后另建一份。' },
            status: { message: '状态不能这样更改。' },
            no_tasks: { message: '这份清单没有未完成的任务。请先添加一项。' },
          },
        },
      },
    },
    checklist_task_rules: {
      refusals: {
        FORBIDDEN: { message: '你可以修改任务的状态和备注。其他内容请联系人事。' },
        CONFLICT: {
          message: '这项任务不能保存。',
          reasons: {
            not_started: { message: '请先启动清单。' },
            cancelled: { message: '这份清单已取消。请另建一份。' },
            born_open: { message: '新任务的状态是「未完成」。' },
            fixed: { message: '任务不能移到别的清单。' },
            another: { message: '此人还有一份同类清单没有结束。请先完成或取消它。' },
            switched_off: { message: '此人的账号已停用。请另选一人。' },
            deleted: { message: '这份清单已删除。请先恢复它。' },
          },
        },
      },
    },
  },
  objects: {
    hr_checklist_template: {
      label: '清单模板',
      pluralLabel: '清单模板',
      description: '有人入职或离职时要做的事',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '名称' },
        kind: { label: '用于', options: { joining: '入职', leaving: '离职' } },
        note: { label: '何时使用', help: '例如用于哪个国家，或用于实习生。' },
        active: { label: '启用', help: '停用不再使用的模板。' },
      },
      _relatedLists: { hr_checklist_template_task: { label: '任务' } },
      _views: { all_checklist_templates: { label: '全部' } },
    },
    hr_checklist_template_task: {
      label: '模板任务',
      pluralLabel: '模板任务',
      description: '清单模板中的一项任务',
      fields: {
        template: { label: '模板' },
        what: { label: '任务' },
        how: { label: '说明', help: '向负责的人说明怎么做。' },
        who: { label: '由谁完成', options: { hr: '人事（准备清单的人）', manager: '本人的上级', employee: '员工本人', person: '指定的人' } },
        person: { label: '指定的人', help: '此人的账号必须已启用。不填时，任务归准备清单的人。' },
        days: { label: '天数', help: '从首日或最后工作日算起的自然日：-3 是提前三天，0 是当天，30 是三十天之后。' },
      },
      _views: { all_checklist_template_tasks: { label: '全部' } },
    },
    hr_checklist: {
      label: '清单',
      pluralLabel: '清单',
      description: '某人入职或离职时要做的事',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '标题' },
        employee: { label: '员工' },
        template: { label: '模板', help: '会复制其中的任务。办理离职时，请先在员工档案中填写计划离职日。' },
        kind: { label: '用于', options: { joining: '入职', leaving: '离职' } },
        day: { label: '首日或最后工作日', help: '取自员工档案。档案中的日期变动时，未完成的任务随之移动。' },
        all_tasks: { label: '任务数' },
        open_tasks: { label: '未完成任务' },
        status: { label: '状态', options: { preparing: '准备中', under_way: '进行中', completed: '已完成', cancelled: '已取消' } },
        prepared_by: { label: '准备人' },
        started_by: { label: '启动人' },
        started_at: { label: '启动时间' },
        event: { label: '最近事件' },
        event_key: { label: '最近事件标识' },
        event_at: { label: '最近事件时间' },
        event_by: { label: '最近事件操作人' },
        follow_by: { label: '档案修改人' },
      },
      _relatedLists: { hr_checklist_task: { label: '任务' } },
      _views: { unfinished: { label: '未结束' }, all_checklists: { label: '全部' } },
      _actions: {
        start_checklist: { label: '启动', confirmText: '启动这份清单？每个有任务的人现在都会收到通知。', successMessage: '已启动。' },
        cancel_checklist: { label: '取消清单', confirmText: '取消这份清单？未完成的任务会变为「不需要」，清单不能再打开。如果已经启动，有未完成任务的人会收到通知。' },
      },
    },
    hr_checklist_task: {
      label: '任务',
      pluralLabel: '任务',
      description: '为入职或离职的人要做的一件事',
      fields: {
        owner_id: { label: '所有者' },
        checklist: { label: '清单' },
        what: { label: '任务' },
        how: { label: '说明' },
        employee_name: { label: '员工' },
        day: { label: '首日或最后工作日' },
        assigned_to: { label: '负责人', help: '一个人，清单启动后能看到这项任务。不填则归准备清单的人。' },
        who: { label: '由谁完成', help: '按模板所写。', options: { hr: '人事（准备清单的人）', manager: '本人的上级', employee: '员工本人', person: '指定的人' } },
        due_on: { label: '到期日' },
        status: { label: '状态', options: { open: '未完成', done: '已完成', not_needed: '不需要' } },
        note: { label: '备注' },
        done_by: { label: '完成人' },
        done_on: { label: '完成时间' },
        at_cancel: { label: '清单取消时' },
        given_key: { label: '指派标识' },
        given_at: { label: '指派时间' },
        given_by: { label: '指派人' },
      },
      _views: {
        my_tasks: { label: '我的任务', emptyState: { title: '你没有未完成的任务', message: '有人入职或离职时，人事会给你分配任务，你会收到通知。' } },
        my_finished_tasks: { label: '我已完成的任务' },
        all_tasks: { label: '全部任务' },
        late_tasks: { label: '逾期任务' },
      },
      _actions: { task_done: { label: '完成' }, task_not_needed: { label: '不需要' }, task_open_again: { label: '重新打开' } },
    },
  },
  apps: { hr_hothr: { label: '人事', navigation: { nav_tasks: { label: '任务' }, nav_checklists: { label: '清单' }, nav_checklist_templates: { label: '清单模板' } } } },
  books: {
    hr_checklist_manual: {
      label: 'HotHR 入职与离职手册',
      description: '有人入职或离职时你的任务；人事怎样维护模板，准备、启动和取消清单；以及谁能看到什么。',
      groups: { checklist: { label: '入职与离职' } },
    },
  },
};

// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** Español: the checklist module's names, messages and refusals. */
export const esES: TranslationData = {
  packages: {
    'app.objectstack.hothr.checklist': { name: 'HotHR Altas y bajas', description: 'Módulo de altas y bajas de HotHR: listas de lo que se hace cuando alguien entra o se va, y las tareas de cada persona.' },
  },
  hooks: {
    checklist_rules: {
      refusals: {
        FORBIDDEN: { message: 'Un asistente no inicia ni cancela una lista. Lo hace una persona, en la página de la lista.' },
        CONFLICT: {
          message: 'No se puede guardar esta lista.',
          reasons: {
            no_template: { message: 'Elija una plantilla.' },
            inactive: { message: 'La plantilla {{template}} está desactivada. Elija otra.' },
            no_day: { message: 'Aún no hay último día. Introduzca antes el último día previsto en la ficha del empleado.' },
            another: { message: 'Esta persona tiene una lista del mismo tipo sin terminar. Termínela o cancélela antes.' },
            born_preparing: { message: 'Una lista empieza en preparación. Iníciela en su página.' },
            fixed: { message: 'El empleado y la plantilla de una lista no cambian. Cancélela y cree otra.' },
            status: { message: 'Este cambio de estado no es posible.' },
            no_tasks: { message: 'Esta lista no tiene tareas pendientes. Añada una antes.' },
          },
        },
      },
    },
    checklist_task_rules: {
      refusals: {
        FORBIDDEN: { message: 'Puede cambiar el estado y la nota de una tarea. Para lo demás, pregunte a Recursos Humanos.' },
        CONFLICT: {
          message: 'No se puede guardar esta tarea.',
          reasons: {
            not_started: { message: 'Inicie antes la lista.' },
            cancelled: { message: 'Esta lista se canceló. Cree otra.' },
            born_open: { message: 'Una tarea nueva está pendiente.' },
            fixed: { message: 'Una tarea no cambia de lista.' },
            another: { message: 'Esta persona tiene una lista del mismo tipo sin terminar. Termínela o cancélela antes.' },
            switched_off: { message: 'La cuenta de esta persona está desactivada. Elija a otra.' },
            deleted: { message: 'Esta lista se eliminó. Restáurela antes.' },
          },
        },
      },
    },
  },
  objects: {
    hr_checklist_template: {
      label: 'Plantilla de lista',
      pluralLabel: 'Plantillas de listas',
      description: 'Lo que se hace cuando alguien entra o se va',
      fields: {
        owner_id: { label: 'Propietario' },
        name: { label: 'Nombre' },
        kind: { label: 'Para', options: { joining: 'Alta', leaving: 'Baja' } },
        note: { label: 'Cuándo usarla', help: 'Por ejemplo, para qué país, o para becarios.' },
        active: { label: 'Activa', help: 'Desactive una plantilla que ya no se use.' },
      },
      _relatedLists: { hr_checklist_template_task: { label: 'Tareas' } },
      _views: { all_checklist_templates: { label: 'Todas' } },
    },
    hr_checklist_template_task: {
      label: 'Tarea de la plantilla',
      pluralLabel: 'Tareas de la plantilla',
      description: 'Una tarea de una plantilla de lista',
      fields: {
        template: { label: 'Plantilla' },
        what: { label: 'Tarea' },
        how: { label: 'Cómo', help: 'Explica la tarea a quien la hace.' },
        who: { label: 'Quién', options: { hr: 'RR. HH., quien prepara la lista', manager: 'Su responsable', employee: 'El empleado', person: 'Una persona concreta' } },
        person: { label: 'Persona', help: 'Su cuenta debe estar activa. Sin persona, la tarea es de quien prepara la lista.' },
        days: { label: 'Días', help: 'Desde el primer o el último día, en días naturales: -3 es tres días antes, 0 el mismo día y 30 treinta días después.' },
      },
      _views: { all_checklist_template_tasks: { label: 'Todas' } },
    },
    hr_checklist: {
      label: 'Lista',
      pluralLabel: 'Listas',
      description: 'Lo que se hace por una persona que entra o se va',
      fields: {
        owner_id: { label: 'Propietario' },
        name: { label: 'Título' },
        employee: { label: 'Empleado' },
        template: { label: 'Plantilla', help: 'Se copian sus tareas. Para una baja, introduzca antes el último día previsto en la ficha del empleado.' },
        kind: { label: 'Para', options: { joining: 'Alta', leaving: 'Baja' } },
        day: { label: 'Primer o último día', help: 'Viene de la ficha del empleado. Si cambia allí, las tareas pendientes se mueven con él.' },
        all_tasks: { label: 'Tareas' },
        open_tasks: { label: 'Tareas pendientes' },
        status: { label: 'Estado', options: { preparing: 'En preparación', under_way: 'En curso', completed: 'Completada', cancelled: 'Cancelada' } },
        prepared_by: { label: 'Preparada por' },
        started_by: { label: 'Iniciada por' },
        started_at: { label: 'Iniciada el' },
        event: { label: 'Último suceso' },
        event_key: { label: 'Clave del último suceso' },
        event_at: { label: 'Fecha del último suceso' },
        event_by: { label: 'Autor del último suceso' },
        follow_by: { label: 'Empleado modificado por' },
      },
      _relatedLists: { hr_checklist_task: { label: 'Tareas' } },
      _views: { unfinished: { label: 'Sin terminar' }, all_checklists: { label: 'Todas' } },
      _actions: {
        start_checklist: { label: 'Iniciar', confirmText: '¿Iniciar esta lista? Todas las personas con una tarea lo sabrán ahora.', successMessage: 'Iniciada.' },
        cancel_checklist: {
          label: 'Cancelar la lista',
          confirmText: '¿Cancelar esta lista? Sus tareas pendientes pasan a No necesaria y no se puede volver a abrir. Si ya se inició, se avisa a quien tenga una tarea pendiente.',
        },
      },
    },
    hr_checklist_task: {
      label: 'Tarea',
      pluralLabel: 'Tareas',
      description: 'Una cosa por hacer para alguien que entra o se va',
      fields: {
        owner_id: { label: 'Propietario' },
        checklist: { label: 'Lista' },
        what: { label: 'Tarea' },
        how: { label: 'Cómo' },
        employee_name: { label: 'Empleado' },
        day: { label: 'Primer o último día' },
        assigned_to: { label: 'Asignada a', help: 'Una persona, que ve la tarea cuando se inicia la lista. Vacío: quien preparó la lista.' },
        who: {
          label: 'Quién',
          help: 'Como dice la plantilla.',
          options: { hr: 'RR. HH., quien prepara la lista', manager: 'Su responsable', employee: 'El empleado', person: 'Una persona concreta' },
        },
        due_on: { label: 'Vence el' },
        status: { label: 'Estado', options: { open: 'Pendiente', done: 'Hecha', not_needed: 'No necesaria' } },
        note: { label: 'Nota' },
        done_by: { label: 'Terminada por' },
        done_on: { label: 'Terminada el' },
        at_cancel: { label: 'Al cancelar la lista' },
        given_key: { label: 'Clave de asignación' },
        given_at: { label: 'Asignada el' },
        given_by: { label: 'Asignada por' },
      },
      _views: {
        my_tasks: {
          label: 'Mis tareas',
          emptyState: { title: 'No tiene tareas pendientes', message: 'Recursos Humanos le asigna una cuando alguien entra o se va, y usted recibe un aviso.' },
        },
        my_finished_tasks: { label: 'Mis tareas terminadas' },
        all_tasks: { label: 'Todas las tareas' },
        late_tasks: { label: 'Tareas atrasadas' },
      },
      _actions: { task_done: { label: 'Hecha' }, task_not_needed: { label: 'No necesaria' }, task_open_again: { label: 'Volver a abrir' } },
    },
  },
  apps: {
    hr_hothr: { label: 'RR. HH.', navigation: { nav_tasks: { label: 'Tareas' }, nav_checklists: { label: 'Listas' }, nav_checklist_templates: { label: 'Plantillas de listas' } } },
  },
  books: {
    hr_checklist_manual: {
      label: 'Manual de altas y bajas de HotHR',
      description: 'Sus tareas cuando alguien entra o se va; para Recursos Humanos, las plantillas y cómo preparar, iniciar y cancelar una lista; y quién ve qué.',
      groups: { checklist: { label: 'Altas y bajas' } },
    },
  },
};

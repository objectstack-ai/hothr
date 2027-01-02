// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** Español: the leave module's names, messages and refusals. */
export const esES: TranslationData = {
  packages: {
    'app.objectstack.hothr.leave': {
      name: 'HotHR Vacaciones y permisos',
      description: 'Módulo de vacaciones y permisos de HotHR: los tipos de permiso, los días que Recursos Humanos concede cada año y las solicitudes que los usan.',
    },
  },
  hooks: {
    leave_type_rules: {
      refusals: { CONFLICT: { message: 'Ya se ha solicitado un permiso de este tipo, por lo que esto no cambia. Desactive el tipo y cree otro.' } },
    },
    leave_balance_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'Nadie cambia su propio saldo. Lo hace otra persona de Recursos Humanos o un administrador.',
          reasons: {
            own: { message: 'Nadie cambia su propio saldo. Lo hace otra persona de Recursos Humanos o un administrador.' },
            restore_own: { message: 'La propia persona introdujo los días de este saldo. Otra persona debe introducirlo de nuevo.' },
          },
        },
        CONFLICT: {
          message: 'Este saldo no se puede guardar.',
          reasons: {
            fixed: { message: 'El empleado, el tipo de permiso y las fechas de un saldo no cambian. Elimínelo e introduzca otro.' },
            dates: { message: 'Hasta no puede ser anterior a Desde.' },
            overlap: { message: 'Ya hay un saldo del {{from}} al {{until}}.' },
            carried: { message: 'Días que quedan en el saldo hasta el {{until}}: {{left}}.' },
            no_date: { message: 'Escriba Desde y Hasta con año, mes y día, por ejemplo 2027-01-31.' },
            no_balance: { message: '{{type}} no descuenta de un saldo, así que no se introducen días.' },
            used: { message: 'Ya se han solicitado días de este saldo, por lo que no se elimina.' },
          },
        },
      },
    },
  },
  objects: {
    hr_leave_type: {
      label: 'Tipo de permiso',
      pluralLabel: 'Tipos de permiso',
      description: 'Un tipo de permiso y si descuenta de un saldo',
      fields: {
        name: { label: 'Nombre' },
        uses_balance: { label: 'Descuenta de un saldo', help: 'No se puede cambiar una vez solicitado un permiso de este tipo.' },
        count_by: {
          label: 'Se cuenta en',
          help: 'No se puede cambiar una vez solicitado un permiso de este tipo.',
          options: { working: 'Días laborables', calendar: 'Días naturales' },
        },
        instructions: { label: 'Qué hay que saber', help: 'Se muestra a quien solicita este permiso; por ejemplo, cuándo hace falta un justificante médico.' },
        active: { label: 'Activo', help: 'Desactive un tipo que ya no se use.' },
      },
      _views: { all_leave_types: { label: 'Todos' } },
    },
    hr_leave_balance: {
      label: 'Saldo de días',
      pluralLabel: 'Saldos de días',
      description: 'Cuántos días de un tipo de permiso tiene una persona en un año',
      fields: {
        owner_id: { label: 'Propietario' },
        name: { label: 'Título' },
        employee: { label: 'Empleado' },
        leave_type: { label: 'Tipo de permiso' },
        starts_on: { label: 'Desde', help: 'El primer día del año de vacaciones. Después no se puede cambiar.' },
        ends_on: { label: 'Hasta', help: 'El último día del año de vacaciones. Después no se puede cambiar.' },
        granted: { label: 'Concedidos' },
        carried: { label: 'Traspasados del año anterior', help: 'Días que vienen del año anterior. Se restan de lo que queda en él.' },
        moved_on: { label: 'Pasados al año siguiente', help: 'Días que pasaron al año siguiente.' },
        taken: { label: 'Aprobados' },
        waiting: { label: 'Pendientes' },
        remaining: { label: 'Restantes' },
        note: { label: 'Nota', help: 'Por qué es distinto de los demás. El empleado lo lee.' },
        granted_by: { label: 'Concedidos por' },
        carried_by: { label: 'Traspasados por' },
      },
      _views: {
        all_balances: { label: 'Todos los saldos' },
        my_balances: {
          label: 'Mis saldos',
          emptyState: {
            title: 'Aún no hay días concedidos para el año en curso',
            message: 'Recursos Humanos concede los días de cada año. Los demás años están en «Mis saldos, todos los años».',
          },
        },
        my_balances_all_years: { label: 'Mis saldos, todos los años', emptyState: { title: 'Aún no hay días concedidos', message: 'Recursos Humanos concede los días de cada año.' } },
      },
      _actions: {
        grant_leave: {
          label: 'Conceder un año',
          successMessage: 'Empleados que recibieron días: {{ result.made }}. Ya tenían: {{ result.kept }}. Omitidos por tipo de empleo: {{ result.other }}. Omitido por ser el suyo: {{ result.self }}.',
          refusals: { FORBIDDEN: { message: 'Solo Recursos Humanos concede días.' } },
          params: {
            leave_type: { label: 'Tipo de permiso' },
            starts_on: { label: 'Desde', helpText: 'El primer día del año de vacaciones, que dura doce meses.' },
            granted: { label: 'Días' },
            types: { label: 'Tipos de empleo', options: { full_time: 'Jornada completa', part_time: 'Jornada parcial', temporary: 'Temporal', intern: 'Becario' } },
          },
        },
      },
    },
    hr_leave_request: {
      label: 'Solicitud de permiso',
      pluralLabel: 'Solicitudes de permiso',
      description: 'Tiempo libre que alguien solicita',
      fields: {
        owner_id: { label: 'Propietario' },
        name: { label: 'Título' },
        employee_name: { label: 'Nombre del empleado' },
        employee: { label: 'Empleado', help: 'Usted, salvo que Recursos Humanos la introduzca para otra persona.' },
        leave_type: { label: 'Tipo de permiso' },
        start_date: { label: 'Primer día' },
        starts_midday: { label: 'Empieza a mediodía' },
        end_date: { label: 'Último día' },
        ends_midday: { label: 'Termina a mediodía' },
        takes_balance: { label: 'Descuenta de un saldo' },
        count_by: { label: 'Se cuenta en' },
        counted: { label: 'Contados' },
        days: { label: 'Días', help: 'Sin fines de semana ni festivos, según el calendario de la empresa.' },
        reason: { label: 'Nota' },
        balance: { label: 'Saldo' },
        status: { label: 'Estado', options: { draft: 'Borrador', submitted: 'Enviada', approved: 'Aprobada', rejected: 'Rechazada', cancelled: 'Cancelada' } },
        submitted_by: { label: 'Enviada por' },
        approver: { label: 'Aprobador' },
        manager: { label: 'Responsable' },
      },
      _sections: { leave: { label: 'Permiso' }, review: { label: 'Aprobación' } },
      _validations: { leave_dates: { message: 'El último día no puede ser anterior al primero.' } },
      _relatedLists: { hr_leave_document: { label: 'Documentos' } },
      _views: {
        all_leave: { label: 'Todos los permisos' },
        my_leave: {
          label: 'Mis permisos',
          emptyState: { title: 'No ha solicitado ningún permiso', message: 'Haga clic en Nuevo, indique los días, guarde y luego pulse Enviar.' },
        },
        team_calendar: { label: 'Calendario de mi equipo' },
        team_leave: { label: 'Mi equipo' },
        everybody_calendar: { label: 'Calendario' },
      },
      _actions: {
        submit_leave_request: { label: 'Enviar', successMessage: 'Enviada para su aprobación.' },
        reopen_leave_request: { label: 'Volver a borrador' },
        cancel_leave_request: { label: 'Cancelar permiso', confirmText: '¿Cancelar este permiso? Sus días vuelven al saldo.' },
        end_leave_early: {
          label: 'Terminar antes',
          params: { end_date: { label: 'Último día' }, ends_midday: { label: 'Termina a mediodía' } },
        },
      },
    },
    hr_leave_document: {
      label: 'Documento de permiso',
      pluralLabel: 'Documentos de permiso',
      description: 'Un justificante médico u otro documento, para el empleado y Recursos Humanos',
      fields: {
        owner_id: { label: 'Propietario' },
        name: { label: 'Qué es' },
        leave_request: { label: 'Solicitud de permiso' },
        employee: { label: 'Empleado' },
        file: { label: 'Archivo' },
        note: { label: 'Nota' },
      },
    },
  },
  apps: {
    hr_hothr: {
      label: 'Recursos humanos',
      navigation: {
        nav_leave: { label: 'Solicitudes de permiso' },
        nav_leave_hr: { label: 'Solicitudes de permiso' },
        nav_balance: { label: 'Saldos de días' },
        nav_balance_hr: { label: 'Saldos de días' },
        nav_leave_types: { label: 'Tipos de permiso' },
      },
    },
  },
  flows: {
    leave_request_approval: {
      approvals: { approver_review: { label: 'Revisión del responsable' } },
    },
  },
};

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
    leave_request_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'Solo RR. HH. introduce permisos de otras personas.',
          reasons: {
            others: { message: 'Solo RR. HH. introduce permisos de otras personas.' },
            decide: { message: 'La solicitud la decide su aprobador, en Aprobaciones de la página de inicio.' },
            assistant: { message: 'Un asistente no envía un permiso para aprobación. Lo envía la persona que lo pide, con «Enviar», en la página de la solicitud.' },
            assistant_cancel: { message: 'Un asistente no cancela un permiso. Lo hace una persona, con «Cancelar permiso», en la página de la solicitud.' },
            started: { message: 'Este permiso ya ha empezado. Lo cambia RR. HH.' },
            started_own: { message: 'Este permiso ya ha empezado y es suyo. Lo cambia otra persona de RR. HH. o un administrador.' },
          },
        },
        RECORD_LOCKED: { message: 'Solo se elimina un borrador. Cancele el permiso en su lugar.' },
        CONFLICT: {
          message: 'Esta solicitud de permiso no se puede guardar.',
          reasons: {
            no_record: { message: 'Aún no hay un registro de empleado suyo. Lo crea RR. HH.' },
            employee_fixed: { message: 'El empleado de una solicitud no cambia nunca.' },
            born_draft: { message: 'Una solicitud empieza como borrador.' },
            sent_already: { message: 'Esta solicitud ya se envió.' },
            only_draft: { message: 'Solo se cambia un borrador. RR. HH. termina antes un permiso aprobado.' },
            longer: { message: 'Terminar antes nunca alarga un permiso. Para más días, pida otro permiso.' },
            under_way: { message: 'Esta solicitud se acaba de enviar o decidir, así que no volvió a borrador. Ábrala de nuevo en cinco minutos.' },
            status: { message: 'Este cambio de estado no es posible.' },
            inactive: { message: '{{type}} ya no se usa. Elija otro tipo de permiso.' },
            joined: { message: '{{employee}} se incorporó el {{day}}. El permiso no puede empezar antes.' },
            last_day: { message: 'El último día de {{employee}} es el {{day}}. El permiso no puede terminar después.' },
          },
        },
      },
    },
    leave_request_fits: {
      refusals: {
        CONFLICT: {
          message: 'Esta solicitud de permiso no se puede enviar.',
          reasons: {
            year_ends: { message: 'El año de permisos termina el {{day}}. Pida los días posteriores en otra solicitud.' },
            not_granted: { message: 'Aún no se ha concedido {{type}} para el {{day}}. Lo hace RR. HH.' },
            no_calendar: { message: 'Aún no hay calendario laboral para estos días. Un administrador lo introduce en Configuración.' },
            calendar_ends: { message: 'El calendario laboral llega hasta el {{day}}. Un administrador introduce los días posteriores en Configuración.' },
            no_days: { message: 'No hay ningún día laborable en esta solicitud.' },
            nothing_left: { message: 'No quedaría ningún día de este permiso. Cancele el permiso en su lugar.' },
            overlap: { message: 'Se solapa con {{name}}, del {{from}} al {{until}}.' },
            too_many: { message: 'No quedan suficientes días de {{type}}: esta solicitud usa {{days}} y quedan {{left}} hasta el {{until}}.' },
          },
        },
      },
    },
    leave_document_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'Solo el empleado y RR. HH. añaden documentos a un permiso.',
          reasons: {
            others: { message: 'Solo el empleado y RR. HH. añaden documentos a un permiso.' },
            sent: { message: 'Este permiso ya se envió. RR. HH. cambia o quita un documento.' },
            sent_own: { message: 'Es su propio permiso y ya se envió. Otra persona de RR. HH. cambia o quita un documento.' },
          },
        },
        CONFLICT: { message: 'Un documento se queda con su permiso.' },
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
        company_today: { label: 'Hoy' },
        ended_as: { label: 'Terminado antes como' },
        rejection_reason: { label: 'Motivo del rechazo', help: 'Lo que escribió quien la rechazó.' },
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
          emptyState: { title: 'No ha solicitado ningún permiso', message: 'Cree una solicitud de permiso, indique los días y guárdela. Después elija Enviar.' },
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
          refusals: {
            FORBIDDEN: {
              message: 'Solo RR. HH. termina antes un permiso.',
              reasons: {
                own: { message: 'Otra persona de RR. HH. o un administrador cambia su propio permiso.' },
              },
            },
            CONFLICT: {
              message: 'Solo un permiso aprobado se termina antes.',
              reasons: {
                before: { message: 'El nuevo último día es anterior al primero. Cancele el permiso en su lugar.' },
              },
            },
          },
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
  datasets: {
    hr_leave_approved: {
      label: 'Permisos aprobados',
      description: 'Días de permiso aprobados, según el mes del primer día. Recursos Humanos y los administradores ven a todos. Un responsable ve lo suyo y los permisos de quienes dependen directamente de él. Los demás, también finanzas, ven solo lo suyo. No sume tipos de permiso distintos: unos cuentan días laborables y otros días naturales.',
      dimensions: {
        leave_type: { label: 'Tipo de permiso', description: 'La clase de permiso, con el nombre que le dio la empresa, como vacaciones o enfermedad. Unas clases cuentan días laborables y otras días naturales.' },
        first_day: { label: 'Primer día', description: 'El primer día del permiso. Todos sus días cuentan ahí, también los del mes o del año siguiente.' },
      },
      measures: {
        leave_days_approved: { label: 'Días de permiso aprobados', description: 'Días de los permisos aprobados, todos en el mes del primer día. Incluye los permisos que aún no han empezado, así que puede ser más de lo disfrutado hasta hoy. No incluye lo pendiente, rechazado ni cancelado. Pregunte por tipo de permiso y no sume tipos distintos: unos cuentan días laborables y otros días naturales. Incluye a todas las personas cuyos permisos puede ver quien pregunta; un responsable, también a quienes dependen directamente de él.' },
      },
    },
    hr_leave_remaining: {
      label: 'Saldos de días',
      description: 'Días de permiso que quedan y de qué se componen, para los tipos que descuentan de un saldo. Recursos Humanos y los administradores ven a todos. Los demás, también un responsable, ven solo lo suyo.',
      dimensions: {
        leave_type: { label: 'Tipo de permiso', description: 'La clase de permiso, con el nombre que le dio la empresa. Solo están las que descuentan de un saldo; la baja por enfermedad no suele estar.' },
        leave_year: { label: 'Inicio del año de vacaciones', description: 'El primer día del año de vacaciones, como el 1 de enero o el 1 de abril. Lo que queda de un año ya terminado no son días que se puedan tomar.' },
      },
      measures: {
        leave_days_remaining: { label: 'Días de permiso restantes', description: 'Lo que aún se puede pedir: lo concedido y lo traspasado del año anterior, menos lo que pasó al año siguiente, lo aprobado y lo pendiente. Pregunte por el inicio del año de vacaciones: lo que queda de un año pasado no son días que se puedan tomar. Incluye a todas las personas cuyo saldo puede ver quien pregunta, también a quien ya dejó la empresa.' },
        days_available: { label: 'Días concedidos y traspasados', description: 'Todos los días del año de vacaciones, antes de restar lo disfrutado o lo que pasó al año siguiente.' },
        days_granted: { label: 'Días concedidos', description: 'Días que concedió Recursos Humanos, sin los traspasados del año anterior.' },
        days_carried_over: { label: 'Días traspasados del año anterior', description: 'Días que vienen del año de vacaciones anterior. Cuentan en lo que queda de este año y ya no en lo que queda del anterior.' },
        days_moved_on: { label: 'Días pasados al año siguiente', description: 'Días que pasaron al año de vacaciones siguiente.' },
        days_used: { label: 'Días descontados de saldos', description: 'Días de permisos aprobados que descuentan de un saldo, por año de vacaciones. Para todos los permisos aprobados, use Días de permiso aprobados.' },
        days_waiting: { label: 'Días retenidos por solicitudes pendientes', description: 'Días de solicitudes que descuentan de un saldo y aún no están decididas. No incluye los permisos pendientes de otros tipos.' },
      },
    },
  },
  books: {
    hr_leave_manual: {
      label: 'Manual de permisos de HotHR',
      description: 'El calendario laboral con el que se empieza, conceder los días, pedir un permiso, quién lo aprueba, quién ve qué y qué cuenta cada cifra.',
      groups: { leave: { label: 'Permisos' } },
    },
  },
};

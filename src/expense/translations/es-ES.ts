// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/**
 * Español (es-ES) — the expense module's own translations (hotcrm#2556, hotcrm#2559): every
 * row whose target this package registers. The object's rows moved here from
 * Project Delivery with the object. Why per package: `./index.ts`.
 */
/**
 * The refusals of Submit for Reimbursement and Submit for a Trip (hotcrm#2759):
 * one catalogue for the one body, so one set of rows, under each action.
 */
const submitRefusals = {
  VALIDATION_FAILED: {
    message: 'No se envió nada.',
    reasons: {
      nothing_selected: { message: 'Selecciona los gastos que quieres enviar para reembolso.' },
      expense_on_report: { message: 'El gasto {{name}} ya está en un informe de gastos.' },
      expense_approved: { message: 'El gasto {{name}} ya está aprobado.' },
      not_filer: { message: 'El gasto {{name}} es de {{worker}} y ya no presentas sus gastos. Solo puedes eliminarlo.' },
      hr_position: { message: 'Alguien con el puesto de Recursos Humanos no envía gastos de otra persona.' },
      no_record: { message: 'Para presentar gastos de otra persona necesitas tu propia ficha de empleado con el estado Activo. Pregunta a Recursos Humanos.' },
      trip_for_worker: { message: 'El gasto {{name}} es de {{worker}}. Un viaje solo admite tus propios gastos.' },
      request_unavailable: { message: 'La solicitud de viaje elegida no es tuya o ya no existe.' },
      request_cancelled: { message: 'La solicitud de viaje {{request}} está cancelada, así que no admite nuevos informes de gastos.' },
      request_not_approved: { message: 'La solicitud de viaje {{request}} aún no está aprobada. Solo se puede rendir gastos contra una solicitud de viaje aprobada o cerrada.' },
      not_yours_one: { message: '1 gasto seleccionado no es tuyo o ya no existe.' },
      not_yours_many: { message: '{{count}} gastos seleccionados no son tuyos o ya no existen.' },
    },
  },
  CONFLICT: {
    message: 'Un informe que no se envió queda en Borrador en Mis informes, con sus gastos.',
    reasons: {
      report_refused: { message: 'El informe de gastos {{report}} no se envió: {{why}}' },
      none_submitted: { message: 'No se envió ningún informe.' },
      one_other_submitted: { message: 'Se envió 1 informe más.' },
      others_submitted: { message: 'Se enviaron {{count}} informes más.' },
    },
  },
};

/** What the person reads when a report went out with a sign (#58): one set for both submits. */
const submitOutcomes = {
  no_receipt: 'Enviado. Gastos sin recibo: {{ result.no_receipt }}. Todavía puedes adjuntarlo en el gasto.',
  number_repeated: 'Enviado. Gastos cuyo número de recibo figura también en otro gasto: {{ result.repeated }}. Si es un error, retira el informe en Mis informes.',
  both_signs: 'Enviado. Gastos sin recibo: {{ result.no_receipt }}. Gastos cuyo número de recibo figura también en otro gasto: {{ result.repeated }}. Para corregirlo, retira el informe en Mis informes.',
  several: 'Enviados {{ result.count }} informes, uno por persona. Síguelos en Mis informes.',
  several_no_receipt: 'Enviados {{ result.count }} informes, uno por persona. Gastos sin recibo: {{ result.no_receipt }}. Todavía puedes adjuntarlo en el gasto.',
  several_number_repeated: 'Enviados {{ result.count }} informes, uno por persona. Gastos cuyo número de recibo figura también en otro gasto: {{ result.repeated }}. Si es un error, retira el informe en Mis informes.',
  several_both_signs: 'Enviados {{ result.count }} informes, uno por persona. Gastos sin recibo: {{ result.no_receipt }}. Gastos cuyo número de recibo figura también en otro gasto: {{ result.repeated }}. Para corregirlo, retira el informe en Mis informes.',
};

export const esES: TranslationData = {
  // This package's name and description on Setup's package list (`packages.MANIFEST_ID`).
  packages: {
    'app.objectstack.hothr.expense': {
      name: 'HotHR Gastos',
      description: 'Módulo de gastos de HotHR: gastos con sus recibos, solicitudes de viaje, los informes que envían los gastos a aprobar, su reembolso y las normas de gastos de la empresa.',
    },
  },
  hooks: {
    expense_line_lock: {
      refusals: {
        RECORD_LOCKED: {
          message: 'Este gasto está en un informe ya enviado, así que no se puede cambiar.',
          reasons: {
            on_report: { message: 'El gasto {{name}} ya está en un informe de gastos.' },
            in_review: { message: 'El gasto {{name}} está en el informe {{report}}, que espera aprobación. Recupera el informe para cambiarlo.' },
            rejected: { message: 'El gasto {{name}} está en el informe {{report}}, que fue rechazado. Devuelve el informe a Borrador para corregirlo.' },
            decided: { message: 'El gasto {{name}} está en el informe {{report}}, que ya fue aprobado, así que no se puede cambiar.' },
          },
        },
      },
    },
    expense_original_currency: {
      refusals: { VALIDATION_FAILED: { message: 'El importe original necesita su moneda. Elija la moneda original del recibo, por ejemplo, EUR.' } },
    },
    expense_filed_for: {
      refusals: {
        FORBIDDEN: {
          message: 'No presentas los gastos de este trabajador. Recursos Humanos indica quién lo hace, en la ficha de empleado.',
          reasons: {
            not_filer: { message: 'No presentas los gastos de este trabajador. Recursos Humanos indica quién lo hace, en la ficha de empleado.' },
            hr_position: { message: 'Alguien con el puesto de Recursos Humanos no registra gastos de otra persona.' },
            no_record: { message: 'Para presentar gastos de otra persona necesitas tu propia ficha de empleado con el estado Activo. Pregunta a Recursos Humanos.' },
          },
        },
        CONFLICT: { message: 'Para se define al registrar el gasto y no se puede cambiar. Elimina el gasto y regístralo de nuevo.' },
      },
    },
    expense_report_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'Un informe de gastos lo aprueban o rechazan sus aprobadores, en Aprobaciones de la página de inicio, una vez enviado.',
          reasons: {
            decide: { message: 'Un informe de gastos lo aprueban o rechazan sus aprobadores, en Aprobaciones de la página de inicio, una vez enviado.' },
            pay: { message: 'Un contable de gastos marca un informe de gastos como pagado, con Marcar como pagado, una vez aprobado.' },
            undo: { message: 'Un informe de gastos pagado vuelve a Aprobado cuando un administrador elige Deshacer el pago marcado, y de ninguna otra forma.' },
            own: { message: 'Nadie decide su propio informe de gastos, tampoco un administrador. Otro administrador puede hacer este cambio.' },
            foreign: { message: 'El informe de gastos {{name}} tiene gastos de otra persona, así que no se puede enviar.' },
            submit: { message: 'Un informe de gastos lo envía la persona que hizo el gasto, y nadie en su lugar.' },
            not_filer: { message: 'Ya no presentas los gastos de {{worker}}, así que este informe no se puede enviar. Solo puedes eliminarlo.' },
            hr_position: { message: 'Alguien con el puesto de Recursos Humanos no envía gastos de otra persona.' },
            no_record: { message: 'Para presentar gastos de otra persona necesitas tu propia ficha de empleado con el estado Activo. Pregunta a Recursos Humanos.' },
            assistant: { message: 'Un asistente no envía un informe de gastos para aprobación. Lo envía la persona que lo presenta, con «Enviar», en la página del informe.' },
          },
        },
        VALIDATION_FAILED: {
          message: 'Añade un gasto a este informe antes de enviarlo.',
          reasons: {
            no_expenses: { message: 'Añade un gasto a {{name}} antes de enviarlo.' },
          },
        },
        RECORD_LOCKED: {
          message: 'Este informe de gastos ya no se puede cambiar.',
          reasons: {
            approved: { message: 'El informe de gastos {{name}} está aprobado, así que ya no se puede cambiar. Un contable de gastos lo marca como pagado.' },
            paid: { message: 'El informe de gastos {{name}} está pagado, así que ya no se puede cambiar.' },
            in_review: { message: 'El informe de gastos {{name}} ya se envió y espera aprobación. Recupéralo para cambiarlo.' },
            not_asked: { message: 'El informe de gastos {{name}} se envió, pero su aprobación no está en curso. Elige Volver a Borrador para cambiarlo y envíalo de nuevo.' },
            owner: { message: 'El informe de gastos {{name}} ya se envió, así que conserva su propietario. Solo un borrador se pasa a otra persona.' },
            under_way: { message: 'El informe de gastos {{name}} se acaba de enviar o decidir, así que no volvió a Borrador. Ábrelo de nuevo dentro de cinco minutos.' },
            moved: { message: 'El informe de gastos {{name}} cambió entretanto, así que no se guardó nada. Ábrelo de nuevo para ver su estado.' },
            delete: { message: 'Solo se puede eliminar un informe de gastos en Borrador. El informe {{name}} ya se envió.' },
            delete_approved: { message: 'El informe de gastos {{name}} está aprobado, así que no se puede eliminar: un informe aprobado o pagado se conserva en el registro.' },
            delete_paid: { message: 'El informe de gastos {{name}} está pagado, así que no se puede eliminar: un informe aprobado o pagado se conserva en el registro.' },
          },
        },
      },
    },
    expense_request_decision_guard: {
      refusals: {
        FORBIDDEN: {
          message: 'Una solicitud de viaje la aprueba o rechaza su aprobador, en Aprobaciones de la página de inicio, una vez enviada.',
          reasons: {
            submit: { message: 'Una solicitud de viaje la envía su viajero, y nadie en su lugar.' },
            own: { message: 'Nadie decide su propia solicitud de viaje, tampoco un administrador. Otro administrador puede hacer este cambio.' },
            assistant: { message: 'Un asistente no envía una solicitud de viaje para aprobación. La envía su viajero, con «Enviar», en la página de la solicitud.' },
            assistant_cancel: { message: 'Un asistente no cancela un viaje. Lo cancela su viajero, con «Cancelar viaje», en la página de la solicitud.' },
            assistant_close: { message: 'Un asistente no cierra un viaje. Lo cierra su viajero, con «Cerrar viaje», en la página de la solicitud.' },
            reopen: { message: 'Una solicitud de viaje cerrada vuelve a Aprobada cuando su viajero envía un gasto posterior con Enviar para un viaje, o cuando un administrador deshace el pago que la cerró, y de ninguna otra forma.' },
          },
        },
        RECORD_LOCKED: {
          message: 'Esta solicitud de viaje cambió entretanto, así que no se guardó nada. Ábrela de nuevo para ver su estado.',
          reasons: {
            in_review: { message: 'La solicitud de viaje {{name}} ya se envió y espera aprobación. Recupérala para cambiarla.' },
            not_asked: { message: 'La solicitud de viaje {{name}} se envió, pero su aprobación no está en curso. Elige Volver a Borrador para cambiarla y envíala de nuevo.' },
            owner: { message: 'La solicitud de viaje {{name}} ya se envió, así que conserva su viajero. Solo un borrador se pasa a otra persona.' },
            under_way: { message: 'La solicitud de viaje {{name}} se acaba de enviar o decidir, así que no volvió a Borrador. Ábrela de nuevo dentro de cinco minutos.' },
            moved: { message: 'La solicitud de viaje {{name}} cambió entretanto, así que no se guardó nada. Ábrela de nuevo para ver su estado.' },
            paid: { message: 'La solicitud de viaje {{name}} tiene un informe de gastos ya pagado, así que no se puede cancelar. Para terminar el viaje, usa Cerrar viaje.' },
          },
        },
      },
    },
    expense_request_delete_guard: {
      refusals: {
        RECORD_LOCKED: {
          message: 'Solo se puede eliminar una solicitud de viaje en borrador. Para anular un viaje aprobado, usa Cancelar viaje.',
          reasons: {
            submitted: { message: 'Solo se puede eliminar una solicitud de viaje en borrador. La solicitud de viaje {{name}} espera aprobación; una vez aprobada, Cancelar viaje la anula.' },
            approved: { message: 'Solo se puede eliminar una solicitud de viaje en borrador. La solicitud de viaje {{name}} está aprobada; para anular el viaje, usa Cancelar viaje.' },
            rejected: { message: 'Solo se puede eliminar una solicitud de viaje en borrador. La solicitud de viaje {{name}} fue rechazada; devuélvela a Borrador para corregirla o eliminarla.' },
            cancelled: { message: 'Solo se puede eliminar una solicitud de viaje en borrador. La solicitud de viaje {{name}} está cancelada y queda registrada.' },
            closed: { message: 'Solo se puede eliminar una solicitud de viaje en borrador. La solicitud de viaje {{name}} está cerrada y queda registrada con sus informes.' },
          },
        },
      },
    },
    expense_request_line_lock: {
      refusals: {
        RECORD_LOCKED: {
          message: 'La solicitud de viaje {{request}} está enviada, así que sus tramos están retenidos: solo se puede escribir la referencia de reserva. Recupérela a Borrador para cambiarlos.',
          reasons: {
            approved: { message: 'La solicitud de viaje {{request}} está aprobada, así que sus tramos son definitivos: solo se puede escribir la referencia de reserva. Para cambiar el plan, cancélela y presente una nueva.' },
            cancelled: { message: 'La solicitud de viaje {{request}} está cancelada, así que sus tramos son definitivos: solo se puede escribir la referencia de reserva.' },
            closed: { message: 'La solicitud de viaje {{request}} está cerrada, así que sus tramos son definitivos: solo se puede escribir la referencia de reserva.' },
          },
        },
      },
    },
  },
  objects: {
    hr_expense: {
      label: 'Gasto',
      pluralLabel: 'Gastos',
      description: 'Un gasto que una persona pagó para la empresa, con su recibo',
      fields: {
        owner_id: { label: 'Registrado por' },
        name: { label: 'Descripción' },
        filed_for: { label: 'Para', help: 'El trabajador que hizo el gasto, cuando lo presenta otra persona.' },
        expense_date: { label: 'Fecha', help: 'El día en que se gastó el dinero, no una fecha futura. Si pagó un hotel por adelantado, el día del pago.' },
        category: {
          label: 'Categoría',
          options: {
            travel: 'Transporte',
            lodging: 'Alojamiento',
            meals: 'Comidas',
            equipment: 'Equipos',
            other: 'Otros',
          },
        },
        amount: { label: 'Importe' },
        original_amount: { label: 'Importe original', help: 'El importe de un recibo en otra moneda. Si no, déjelo vacío.' },
        original_currency: { label: 'Moneda original', help: 'La moneda del recibo, por ejemplo, EUR. Solo se guarda con un importe original.' },
        paid_by: {
          label: 'Pagado por',
          help: 'El empleado, a quien se le reembolsa, o la empresa.',
          options: {
            employee: 'Empleado',
            company: 'Empresa',
          },
        },
        merchant: { label: 'Comercio' },
        receipt_number: { label: 'Número de recibo' },
        receipt_count: { label: 'Recibos', help: 'Cuántos archivos hay adjuntos.' },
        no_receipt: { label: 'Sin recibo', help: 'Este gasto no tiene nada adjunto.' },
        receipt_number_repeated: { label: 'Número ya usado', help: 'El número de recibo figura también en otro gasto.' },
        receipt_key: { label: 'Número de recibo para comparar' },
        source: {
          label: 'Origen',
          help: 'Escrito por una persona, por un agente o importado.',
          options: {
            manual: 'Manual',
            agent: 'Agente',
            import: 'Importación',
          },
        },
        is_billable: {
          label: 'Facturable',
          help: 'Si este gasto se repercute al cliente.',
        },
        hr_expense_report: { label: 'Informe de gastos' },
        status: {
          label: 'Estado',
          options: {
            draft: 'Borrador',
            submitted: 'Enviado',
            approved: 'Aprobado',
            rejected: 'Rechazado',
          },
        },
        approver: { label: 'Aprobador' },
        notes: { label: 'Notas' },
        review_notes: { label: 'Notas de revisión', help: 'Lo que encontró una comprobación, para que lo lea el aprobador.' },
      },
      _views: {
        all_expenses: { label: 'Todos los gastos' },
        my_expenses: {
          label: 'Mis gastos',
          emptyState: {
            title: 'Aún no hay gastos',
            message: 'Cree un gasto, indique en qué lo hizo y adjunte el recibo. Después elija Enviar para reembolso en él.',
          },
          bulkActions: {
            delete: { label: 'Eliminar', confirmLabel: 'Eliminar', confirmText: '¿Eliminar {{count}} gasto(s)? Irán a la papelera, donde un administrador puede restaurarlos.' },
          },
        },
      },
      _sections: {
        basic: { label: 'Gasto' },
      },
      _validations: {
        expense_status_progression: { message: 'Este cambio de estado no está permitido. Un gasto sigue a su informe: Borrador → Enviado → Aprobado o Rechazado, y vuelve a Borrador cuando el informe se recupera o se corrige.' },
        expense_amount_decimals: { message: 'El importe admite como máximo dos decimales.' },
        expense_amount_zero: { message: 'El importe no puede ser 0. Indique lo que se pagó.' },
        expense_date_future: { message: 'La fecha no puede ser futura. Indique el día en que se gastó el dinero, también si se pagó por adelantado.' },
      },
      _actions: {
        submit_for_reimbursement: { label: 'Enviar para reembolso', successMessage: 'Enviado para reembolso. Síguelo en Mis informes.', outcomeMessages: submitOutcomes, refusals: submitRefusals },
        submit_trip_for_reimbursement: {
          label: 'Enviar para un viaje',
          description: 'Rinde estos gastos en una de tus solicitudes de viaje aprobadas o cerradas.',
          submitText: 'Enviar',
          successMessage: 'Enviado para reembolso con la solicitud de viaje. Síguelo en Mis informes.',
          outcomeMessages: submitOutcomes,
          notices: {
            no_receipt: { body: 'Este gasto no tiene recibo.' },
            number_repeated: { body: 'El número de recibo de este gasto figura también en otro gasto.' },
          },
          refusals: submitRefusals,
          params: {
            hr_expense_request: { label: 'Solicitud de viaje', helpText: 'Tu solicitud de viaje a la que corresponden estos gastos, aprobada o cerrada. Una cerrada vuelve a Aprobada.' },
          },
        },
      },
    },
    hr_expense_report: {
      label: 'Informe de gastos',
      pluralLabel: 'Informes de gastos',
      description: 'Gastos enviados juntos para su aprobación y reembolso',
      fields: {
        owner_id: { label: 'Enviado por' },
        filed_for: { label: 'Para', help: 'El trabajador que hizo el gasto, cuando lo presenta otra persona.' },
        pay_to: { label: 'Pagar a' },
        payee_id: { label: 'ID del beneficiario' },
        payee_name: { label: 'Beneficiario' },
        filed_for_user: { label: 'Cuenta del trabajador' },
        report_number: { label: 'Número de informe' },
        name: { label: 'Título' },
        customer: { label: 'Cliente', help: 'El cliente para el que fue el gasto, si lo hay.' },
        total_amount: { label: 'Total' },
        reimbursable_amount: { label: 'A reembolsar', help: 'Los gastos que pagó el propio empleado.' },
        expenses_without_receipt: { label: 'Sin recibo', help: 'Cuántos gastos no tienen nada adjunto.' },
        expenses_with_repeated_number: { label: 'Número ya usado', help: 'Cuántos gastos tienen un número de recibo que figura también en otro gasto.' },
        status: {
          label: 'Estado',
          options: {
            draft: 'Borrador',
            submitted: 'Enviado',
            approved: 'Aprobado',
            paid: 'Pagado',
            rejected: 'Rechazado',
          },
        },
        approver: { label: 'Aprobador' },
        first_approver: { label: 'Primer aprobador' },
        rejection_reason: { label: 'Motivo del rechazo', help: 'Lo que escribió la persona que lo rechazó.' },
        finance_review_amount: { label: 'Finanzas decide desde', help: 'Con este total o más, decide también un responsable financiero. Se toma del ajuste de la empresa al enviar el informe.' },
        submitted_date: { label: 'Enviado el' },
        approved_date: { label: 'Aprobado el' },
        description: { label: 'Observaciones' },
        review_notes: { label: 'Notas de revisión', help: 'Lo que encontró una comprobación, para que lo lea el aprobador.' },
        hr_expense_request: { label: 'Solicitud de viaje', help: 'La solicitud de viaje aprobada a la que corresponden estos gastos.' },
        request_cancelled: { label: 'Viaje cancelado', help: 'Indica si el viajero canceló el viaje. Cuando se canceló, no se había pagado ninguno de sus informes.' },
        request_estimated_amount: { label: 'Estimación del viaje', help: 'El importe estimado de la solicitud de viaje.' },
        request_reported_amount: { label: 'Rendido del viaje', help: 'Los totales de los informes enviados, aprobados y pagados de la solicitud de viaje.' },
        request_over_estimate: { label: 'Supera la estimación del viaje' },
        payment_date: { label: 'Pagado el' },
        payment_reference: { label: 'Referencia del pago' },
        pay_today: { label: 'Hoy' },
      },
      _views: {
        all_expense_reports: { label: 'Todos los informes de gastos' },
        my_expense_reports: {
          label: 'Mis informes',
          emptyState: {
            title: 'Aún no hay informes de gastos',
            message: 'Abra Gastos y elija Enviar para reembolso en lo que ha gastado. El informe se crea solo y aparece aquí.',
          },
        },
        expense_reports_to_approve: {
          label: 'Informes por aprobar',
          emptyState: {
            title: 'Nada pendiente de su aprobación aquí',
            message: 'Algunas aprobaciones solo aparecen en Aprobaciones, en la página de inicio. Consúltela también.',
          },
        },
        expense_reports_to_pay: {
          label: 'Informes por pagar',
          bulkActions: {
            mark_expense_reports_paid: { confirmText: '¿Marcar {{count}} informes de gastos como pagados, todos con la misma fecha y la misma referencia? Si uno no se puede marcar, no se marca ninguno.' },
          },
        },
      },
      _sections: {
        basic: { label: 'Informe de gastos' },
        trip: { label: 'Solicitud de viaje' },
        payment: { label: 'Pago' },
      },
      _validations: {
        expense_report_status_progression: { message: 'Este cambio de estado no está permitido. Un informe pasa de Borrador → Enviado → Aprobado → Pagado; un informe enviado se puede recuperar a Borrador, y uno rechazado vuelve a Borrador para corregirlo.' },
      },
      _actions: {
        submit_expense_report: { label: 'Enviar', successMessage: 'Informe de gastos {{ record.name }} enviado para aprobación.' },
        reopen_expense_report: { label: 'Volver a Borrador', successMessage: 'El informe de gastos {{ record.name }} ha vuelto a Borrador.' },
        mark_expense_report_paid: {
          label: 'Marcar como pagado',
          successMessage: 'Informe de gastos {{ record.name }} marcado como pagado.',
          description: 'Comprueba a quién se reembolsa, cuánto y en qué cuenta bancaria. Si no aparece ninguna cuenta bancaria, HotHR no tiene ninguna de esta persona.',
          submitText: 'Marcar como pagado',
          preflight: {
            fields: { '': 'Cuenta bancaria', '0.bank_name': 'Banco y sucursal' },
            columns: { '': { account_holder: 'Titular', account_number: 'Número de cuenta' } },
          },
          params: {
            payee: { label: 'Pagar a' },
            payment_date: { label: 'Pagado el' },
            payment_reference: { label: 'Referencia del pago' },
          },
          refusals: {
            FORBIDDEN: { message: 'Solo un contable de gastos marca un informe de gastos como pagado, una vez aprobado.' },
            VALIDATION_FAILED: {
              message: 'Abre el informe de gastos para marcarlo como pagado.',
              reasons: {
                future_date: { message: 'La fecha de «Pagado el» no puede ser futura. Indica el día en que se hizo el pago.' },
              },
            },
            RECORD_NOT_FOUND: { message: 'Este informe de gastos ya no existe.' },
            CONFLICT: { message: 'Solo un informe de gastos aprobado se marca como pagado. El informe de gastos {{name}} no está aprobado.' },
          },
        },
        mark_expense_reports_paid: {
          label: 'Marcar como pagado',
          successMessage: 'Informes marcados como pagados: {{ result.count }}. Total a reembolsar: {{ result.total | number:2 }}.',
          params: {
            payment_date: { label: 'Pagado el', helpText: 'Déjalo vacío para hoy.' },
            payment_reference: { label: 'Referencia del pago' },
          },
          refusals: {
            FORBIDDEN: { message: 'Solo un contable de gastos marca un informe de gastos como pagado, una vez aprobado.' },
            VALIDATION_FAILED: {
              message: 'No se marcó nada como pagado.',
              reasons: {
                nothing_selected: { message: 'Selecciona los informes de gastos que quieres marcar como pagados.' },
                future_date: { message: 'La fecha de «Pagado el» no puede ser futura. Indica el día en que se hizo el pago.' },
              },
            },
            CONFLICT: {
              message: 'No se marcó nada como pagado.',
              reasons: {
                already_paid: { message: 'El informe de gastos {{number}} ({{name}}) ya está pagado.' },
                not_approved: { message: 'El informe de gastos {{number}} ({{name}}) no está aprobado.' },
                gone: { message: 'Informes seleccionados que ya no existen: {{count}}.' },
              },
            },
          },
        },
        undo_expense_report_paid: {
          label: 'Deshacer el pago marcado',
          confirmText: '¿Devolver este informe de gastos a Aprobado? «Pagado el» y la referencia del pago se vacían y quedan en el historial, y el empleado recibe un aviso. Un viaje que cerró un pago vuelve a Aprobada.',
          successMessage: 'El informe de gastos {{ record.name }} vuelve a estar aprobado.',
          refusals: {
            FORBIDDEN: { message: 'Solo un administrador deshace un pago marcado.' },
            VALIDATION_FAILED: { message: 'Abre el informe de gastos para deshacer el pago marcado.' },
            RECORD_NOT_FOUND: { message: 'Este informe de gastos ya no existe.' },
            CONFLICT: { message: 'El informe de gastos {{name}} no está marcado como pagado, así que no hay nada que deshacer.' },
          },
        },
      },
    },
    // The travel request (hotcrm#2578).
    hr_expense_request: {
      label: 'Solicitud de viaje',
      pluralLabel: 'Solicitudes de viaje',
      description: 'Pedir antes de un viaje: adónde, cuándo, para qué y cuánto costará aproximadamente',
      fields: {
        owner_id: { label: 'Viajero' },
        request_number: { label: 'Número de solicitud' },
        name: { label: 'Motivo' },
        destination: { label: 'Destino' },
        start_date: { label: 'Fecha de inicio' },
        end_date: { label: 'Fecha de fin' },
        days: { label: 'Días' },
        customer: { label: 'Cliente' },
        estimated_amount: { label: 'Importe estimado', help: 'Un total para todo el viaje, pague quien pague.' },
        reported_amount: { label: 'Importe rendido', help: 'Los totales de los informes de gastos enviados, aprobados y pagados de esta solicitud.' },
        estimate_difference: { label: 'Diferencia con la estimación', help: 'Lo rendido menos lo estimado. Por encima de cero supera la estimación.' },
        over_estimate: { label: 'Supera la estimación' },
        itinerary: { label: 'Itinerario' },
        notes: { label: 'Notas' },
        source: {
          label: 'Origen',
          help: 'Escrito por una persona, por un agente o importado.',
          options: {
            manual: 'Manual',
            agent: 'Agente',
            import: 'Importación',
          },
        },
        status: {
          label: 'Estado',
          options: {
            draft: 'Borrador',
            submitted: 'Enviada',
            approved: 'Aprobada',
            rejected: 'Rechazada',
            cancelled: 'Cancelada',
            closed: 'Cerrada',
          },
        },
        approver: { label: 'Aprobador' },
        rejection_reason: { label: 'Motivo del rechazo', help: 'Lo que escribió la persona que la rechazó.' },
        closed_by_payment: { label: 'Cerrada por un pago' },
        review_notes: { label: 'Notas de revisión', help: 'Lo que un asistente o una regla encontró, para que lo lea el aprobador.' },
      },
      _views: {
        all_travel_requests: { label: 'Todas las solicitudes de viaje' },
        my_travel_requests: {
          label: 'Mis solicitudes de viaje',
          emptyState: {
            title: 'Aún no hay solicitudes de viaje',
            message: 'Para pedir permiso antes de un viaje, cree una solicitud y elija Enviar. Puede enviar gastos sin ella.',
          },
        },
        travel_requests_to_approve: {
          label: 'Solicitudes por aprobar',
          emptyState: {
            title: 'Nada pendiente de su aprobación aquí',
            message: 'Algunas aprobaciones solo aparecen en Aprobaciones, en la página de inicio. Consúltela también.',
          },
        },
      },
      _sections: {
        trip: { label: 'Viaje' },
        spend: { label: 'Gasto' },
        review: { label: 'Aprobación' },
      },
      _validations: {
        expense_request_dates: { message: 'La fecha de fin debe ser igual o posterior a la fecha de inicio.' },
        expense_request_status_progression: { message: 'Este cambio de estado no está permitido. Una solicitud de viaje pasa de Borrador → Enviada → Aprobada o Rechazada; una rechazada vuelve a Borrador para corregirla; una aprobada se cancela antes del viaje o se cierra después.' },
      },
      _actions: {
        submit_expense_request: { label: 'Enviar', successMessage: 'Solicitud de viaje {{ record.name }} enviada para aprobación.' },
        reopen_expense_request: { label: 'Volver a Borrador', successMessage: 'La solicitud de viaje {{ record.name }} ha vuelto a Borrador.' },
        cancel_expense_request: { label: 'Cancelar viaje', confirmText: '¿Cancelar este viaje? Una solicitud cancelada no se puede reabrir; presente una nueva para un nuevo plan.', successMessage: 'Solicitud de viaje {{ record.name }} cancelada.' },
        close_expense_request: { label: 'Cerrar viaje', confirmText: '¿Cerrar este viaje? Un gasto que llegue después todavía se puede enviar con Enviar para un viaje, y la solicitud vuelve a Aprobada.', successMessage: 'Solicitud de viaje {{ record.name }} cerrada.' },
      },
    },
    hr_expense_request_line: {
      label: 'Línea de itinerario',
      pluralLabel: 'Líneas de itinerario',
      description: 'Un tramo del viaje: qué reservar, desde dónde hasta dónde y cuándo',
      fields: {
        hr_expense_request: { label: 'Solicitud de viaje' },
        line_number: { label: 'N.º de línea' },
        kind: {
          label: 'Tipo',
          options: {
            flight: 'Vuelo',
            train: 'Tren',
            car: 'Coche',
            hotel: 'Hotel',
            other: 'Otro',
          },
        },
        origin: { label: 'Desde' },
        destination: { label: 'Hasta', help: 'Adónde va este tramo, o dónde está el hotel.' },
        start_date: { label: 'Fecha de inicio' },
        end_date: { label: 'Fecha de fin', help: 'Para un hotel, el día de salida. Déjela vacía para un tramo de un día.' },
        details: { label: 'Detalles', help: 'Asiento, hotel u otras preferencias.' },
        booking_reference: { label: 'Referencia de reserva', help: 'La confirmación, que escribe tras reservar el viajero o un asistente que actúa en su nombre.' },
      },
      _views: {
        all_itinerary_lines: { label: 'Todas las líneas de itinerario' },
      },
      _sections: {
        leg: { label: 'Tramo' },
        booking: { label: 'Reserva' },
      },
      _validations: {
        expense_request_line_dates: { message: 'La fecha de fin debe ser igual o posterior a la de inicio.' },
      },
    },
    hr_expense_standard: {
      label: 'Norma de gastos',
      pluralLabel: 'Normas de gastos',
      description: 'Una regla de la empresa sobre lo que se puede gastar, que leen las personas y los asistentes; nada en el producto la aplica',
      fields: {
        owner_id: { label: 'Propietario' },
        name: { label: 'Nombre', help: 'Por ejemplo «Hotel, ciudades de primer nivel».' },
        category: {
          label: 'Categoría',
          help: 'La categoría de gasto a la que se refiere esta norma. Vacía significa cualquier categoría.',
          options: {
            travel: 'Transporte',
            lodging: 'Alojamiento',
            meals: 'Comidas',
            equipment: 'Equipos',
            other: 'Otros',
          },
        },
        limit_amount: { label: 'Límite', help: 'Lo máximo que se puede gastar, en la moneda de la organización. Déjelo vacío para una regla solo en palabras.' },
        limit_per: {
          label: 'Por',
          help: 'Sobre qué se cuenta el límite.',
          options: {
            night: 'Noche',
            day: 'Día',
            item: 'Gasto',
            trip: 'Viaje',
          },
        },
        applies_to: { label: 'Se aplica a', help: 'Quién y dónde, en palabras: por ejemplo «Gerentes y superiores» o «Ciudades de primer nivel».' },
        details: { label: 'Detalles', help: 'Lo que un número no puede decir: excepciones, qué se incluye, a quién preguntar.' },
        is_active: { label: 'Activa', help: 'Desmárquela para retirar una norma sin eliminarla.' },
      },
      _views: {
        all_expense_standards: { label: 'Normas de gastos' },
      },
      _sections: {
        basic: { label: 'Norma de gastos' },
      },
    },
  },
  // Step names the approval request shows the submitter and the approvers.
  flows: {
    expense_report_approval: {
      label: 'Aprobación de informes de gastos',
      approvals: {
        approver_review: { label: 'Revisión del responsable' },
        finance_review: { label: 'Revisión del responsable financiero' },
      },
    },
    expense_request_approval: {
      label: 'Aprobación de solicitud de viaje',
      approvals: {
        approver_review: { label: 'Revisión del responsable' },
      },
    },
  },
  apps: {
    // The app is the base package's; these are the entries this module adds to it.
    hr_hothr: {
      label: 'Recursos humanos',
      navigation: {
        nav_expenses: { label: 'Gastos' },
        nav_expense_reports: { label: 'Informes de gastos' },
        nav_expense_reports_to_pay: { label: 'Informes de gastos' },
        nav_travel_requests: { label: 'Solicitudes de viaje' },
        nav_expense_standards: { label: 'Normas de gastos' },
        nav_settings: { label: 'Ajustes de Recursos Humanos' },
      },
    },
  },
  datasets: {
    hr_expense_spend: {
      label: 'Gastos',
      description: 'Lo que se gastó para la empresa, según el día en que se gastó. Finanzas ve a todos. Los demás ven lo suyo y los informes que esperan o esperaron su aprobación, así que para ellos un departamento puede estar incompleto.',
      dimensions: {
        department: { label: 'Departamento', description: 'El departamento actual de quien registró el gasto, no el del trabajador para quien se presentó, sin los que dependen de él. Quien cambió de departamento se lleva sus gastos anteriores. Solo finanzas ve un departamento entero. Para los demás, el importe incluye solo lo suyo y lo que se les envió para aprobar, así que no es el total del departamento; para quien no aprueba nada, es solo lo suyo. Si falta un departamento, quizá no puedan verlo.' },
        person: { label: 'Persona', description: 'Quien registró el gasto y envió el informe. Si el trabajador no tiene cuenta, es quien presenta sus gastos, no el trabajador; divida por «Presentado para» para distinguirlos. Quien aprueba ve también a las personas cuyos informes aprueba; lo suyo es solo la fila con su nombre.' },
        filed_for: { label: 'Presentado para', description: 'El trabajador sin cuenta que gastó el dinero. Vacío si la persona registró un gasto propio.' },
        category: { label: 'Categoría', description: 'Transporte (billetes y desplazamientos locales), alojamiento, comidas, equipos u otros.' },
        paid_by: { label: 'Pagado por', description: 'El empleado, a quien se le devuelve, o la empresa.' },
        expense_date: { label: 'Fecha', description: 'El día en que se gastó el dinero.' },
      },
      measures: {
        expense_amount: { label: 'Gastos totales', description: 'Gastos aprobados, según el día en que se gastó el dinero, los pagara el empleado o la empresa. No incluye borradores, gastos pendientes de aprobación ni rechazados.' },
        travel_amount: { label: 'Gastos de viaje', description: 'Transporte y alojamiento aprobados, según el día en que se gastó el dinero, pagara quien pagara. No incluye las comidas de un viaje, porque un informe no tiene que indicar a qué viaje pertenece.' },
        pending_amount: { label: 'Gastos pendientes de aprobación', description: 'Gastos de informes enviados y aún sin decidir, pagara quien pagara.' },
      },
    },
    hr_expense_payment: {
      label: 'Reembolsos',
      description: 'Lo que los empleados pagaron de su bolsillo y recuperan: aprobado, pendiente de pago y pagado. Finanzas ve a todos. Los demás ven lo suyo y los informes que esperan o esperaron su aprobación, así que para ellos un departamento puede estar incompleto.',
      dimensions: {
        department: { label: 'Departamento', description: 'El departamento actual de quien registró el gasto, no el del trabajador para quien se presentó, sin los que dependen de él. Quien cambió de departamento se lleva sus gastos anteriores. Solo finanzas ve un departamento entero. Para los demás, el importe incluye solo lo suyo y lo que se les envió para aprobar, así que no es el total del departamento; para quien no aprueba nada, es solo lo suyo. Si falta un departamento, quizá no puedan verlo.' },
        person: { label: 'Persona', description: 'Quien registró el gasto y envió el informe. Si el trabajador no tiene cuenta, es quien presenta sus gastos, no el trabajador; divida por «Presentado para» para distinguirlos. Quien aprueba ve también a las personas cuyos informes aprueba; lo suyo es solo la fila con su nombre.' },
        filed_for: { label: 'Presentado para', description: 'El trabajador sin cuenta que gastó el dinero. Vacío si la persona registró un gasto propio.' },
        submitted_date: { label: 'Enviado el', description: 'Cuándo se envió el informe por última vez.' },
        approved_date: { label: 'Aprobado el', description: 'Cuándo se dio la última aprobación.' },
        payment_date: { label: 'Pagado el', description: 'La fecha de pago que registró finanzas.' },
      },
      measures: {
        reimbursement_amount: { label: 'Importe de reembolso', description: 'Lo que los empleados pagaron de su bolsillo en informes aprobados, según el día de aprobación, se haya devuelto o no. Sin límite de fechas es lo que se debe más lo devuelto; en un solo mes no, porque esos importes siguen otras fechas. No incluye lo que pagó la empresa. Incluye a todas las personas cuyos informes puede ver quien pregunta; solo lo suyo es Mis reembolsos.' },
        unpaid_amount: { label: 'Importe que se debe a los empleados', description: 'Lo que la empresa debe ahora a los empleados: lo que pagaron de su bolsillo en informes aprobados que no están marcados como pagados. Incluye a todas las personas cuyos informes puede ver quien pregunta; solo lo suyo es Importe que se me debe.' },
        paid_amount: { label: 'Importe devuelto', description: 'Lo que se devolvió a los empleados, según la fecha de pago que registró finanzas.' },
        unpaid_report_count: { label: 'Informes por pagar', description: 'Informes aprobados que no están marcados como pagados, como en la lista Informes por pagar. Incluye también un informe en el que la empresa lo pagó todo.' },
        pending_report_count: { label: 'Informes pendientes de aprobación', description: 'Informes enviados y aún sin decidir.' },
        my_reimbursement_amount: { label: 'Mis reembolsos', description: 'El importe de reembolso de quien pregunta y de nadie más: lo que pagó de su bolsillo en sus propios informes aprobados, según el día de aprobación, se haya devuelto o no.' },
        my_unpaid_amount: { label: 'Importe que se me debe', description: 'Lo que la empresa debe ahora a quien pregunta, y a nadie más: lo que pagó de su bolsillo en sus propios informes aprobados que no están marcados como pagados.' },
      },
    },
  },
  books: {
    hr_expense_manual: {
      label: 'Manual de gastos de HotHR',
      description: 'Registrar un gasto con su recibo, pedir antes de un viaje, enviar los gastos en un informe, quién los aprueba, su reembolso, qué cuenta cada cifra y qué hace por ti un asistente.',
      groups: { expense: { label: 'Gastos' } },
    },
  },
};

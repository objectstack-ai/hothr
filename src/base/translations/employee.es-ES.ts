// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** The employee record, and the refusals of its rules. */
export const employee = {
  objects: {
    hr_employee: {
      label: 'Empleado',
      pluralLabel: 'Empleados',
      description: 'Persona que trabaja para la empresa, con o sin cuenta',
      fields: {
        owner_id: { label: 'Propietario' },
        employee_number: { label: 'Número de empleado' },
        name: { label: 'Nombre' },
        user: {
          label: 'Cuenta',
          help: 'El usuario con el que esta persona inicia sesión; vacío si no tiene cuenta. Defina antes el responsable y el departamento del usuario: sustituyen a los introducidos aquí.',
        },
        department: { label: 'Departamento', help: 'Si la persona tiene cuenta, un administrador lo define en el usuario.' },
        manager: { label: 'Responsable', help: 'Si la persona tiene cuenta, un administrador lo define en el usuario.' },
        expense_filer: { label: 'Quien presenta sus gastos', help: 'Quien registra los gastos de esta persona, que no tiene cuenta. No puede ser alguien de Recursos Humanos.' },
        employment_type: {
          label: 'Tipo de empleo',
          options: { full_time: 'Jornada completa', part_time: 'Jornada parcial', temporary: 'Temporal', intern: 'En prácticas' },
        },
        job_title: { label: 'Puesto' },
        hire_date: { label: 'Fecha de incorporación' },
        contract_end_date: { label: 'Fin del contrato', help: 'Vacío si el contrato no tiene fin. Lo leen la persona, su responsable directo, quien presenta sus gastos y Recursos Humanos; finanzas no.' },
        probation_end_date: { label: 'Fin del periodo de prueba', help: 'Vacío si no hay periodo de prueba. Lo leen la persona, su responsable directo, quien presenta sus gastos y Recursos Humanos; finanzas no.' },
        planned_last_day: { label: 'Último día previsto', help: 'Solo lo leen Recursos Humanos y los administradores. Pasado ese día, el estado cambia solo a «Baja». Vacíelo si la persona se queda.' },
        status: {
          label: 'Estado',
          help: '«Baja» no desactiva la cuenta; lo hace un administrador en el usuario.',
          options: { active: 'Activo', left: 'Baja' },
        },
        last_day: { label: 'Último día' },
        keep_data_until: { label: 'Conservar los datos hasta', help: 'Se rellena según los ajustes de Recursos Humanos, que puede cambiarlo para esta persona. Nada se borra solo.' },
        data_reviewed_on: { label: 'Datos revisados el', help: 'El día en que Recursos Humanos borró lo que ya no debía conservarse.' },
        dates_key: { label: 'Clave de las fechas' },
        data_key: { label: 'Clave de los datos' },
        left_by_run: { label: 'Baja por la tarea nocturna el' },
        contract_entered: { label: 'Fin de contrato introducido el' },
        probation_entered: { label: 'Fin de prueba introducido el' },
      },
      _validations: {
        employee_last_day_after_joining: { message: 'El último día no puede ser anterior a la fecha de incorporación.' },
        employee_contract_end_after_joining: { message: 'El fin del contrato no puede ser anterior a la fecha de incorporación.' },
      },
      _relatedLists: {
        hr_employee_bank_account: { label: 'Cuenta bancaria' },
        hr_employee_private: { label: 'Datos privados' },
        hr_checklist: { label: 'Listas' },
        hr_expense: { label: 'Gastos presentados' },
        hr_expense_report: { label: 'Informes presentados' },
      },
      _views: {
        all_employees: { label: 'Todos los empleados' },
        active_employees: { label: 'Empleados activos' },
        my_team: {
          label: 'Mi equipo',
          emptyState: { title: 'Nadie depende de usted', message: 'Aquí aparecen las personas de las que usted es responsable.' },
        },
        i_file_for: {
          label: 'Trabajadores cuyos gastos presento',
          emptyState: { title: 'Usted no presenta gastos de nadie', message: 'Recursos Humanos indica quién presenta los gastos de un trabajador sin cuenta.' },
        },
        my_record: {
          label: 'Mi ficha',
          emptyState: { title: 'Todavía no hay una ficha suya', message: 'Recursos Humanos la crea e indica en ella su cuenta.' },
        },
        contracts_ending: {
          label: 'Contratos por vencer',
          emptyState: { title: 'Ningún contrato vence pronto', message: 'Aquí aparecen los empleados activos cuyo contrato vence en 90 días o ya ha vencido.' },
        },
        leaving: {
          label: 'Se van',
          emptyState: { title: 'Nadie se va', message: 'Aquí aparecen los empleados activos con un último día previsto.' },
        },
        data_to_review: {
          label: 'Datos por revisar',
          emptyState: { title: 'No hay datos por revisar', message: 'Aquí aparecen quienes causaron baja cuando pasa la fecha de «Conservar los datos hasta», hasta que Recursos Humanos rellena «Datos revisados el».' },
        },
      },
      _sections: {
        basic: { label: 'Empleado' },
        place: { label: 'Departamento y responsable' },
        work: { label: 'Empleo' },
      },
    },
    hr_employee_private: {
      label: 'Datos privados',
      pluralLabel: 'Datos privados',
      description: 'Datos privados de un empleado: identidad, domicilio y contacto de emergencia',
      fields: {
        owner_id: { label: 'Propietario' },
        title: { label: 'Título' },
        employee: { label: 'Empleado' },
        id_type: {
          label: 'Tipo de documento',
          options: { national_id: 'Documento nacional de identidad', passport: 'Pasaporte', other: 'Otro' },
        },
        id_number: { label: 'Número de documento' },
        birth_date: { label: 'Fecha de nacimiento' },
        home_address: { label: 'Domicilio' },
        personal_phone: { label: 'Teléfono personal' },
        emergency_contact: { label: 'Contacto de emergencia' },
        emergency_phone: { label: 'Teléfono de emergencia' },
        leave_reason: { label: 'Motivo de la baja' },
      },
      _views: {
        all_private_details: {
          label: 'Datos privados',
          emptyState: { title: 'No hay nada aquí', message: 'No hay nada, o nada que usted pueda ver.' },
        },
      },
      _sections: {
        identity: { label: 'Identidad' },
        contact: { label: 'Domicilio y contacto de emergencia' },
        leaving: { label: 'Baja' },
      },
    },
    hr_employee_bank_account: {
      label: 'Cuenta bancaria',
      pluralLabel: 'Cuentas bancarias',
      description: 'La cuenta en la que se reembolsan los gastos',
      fields: {
        owner_id: { label: 'Propietario' },
        title: { label: 'Título' },
        employee: { label: 'Empleado' },
        account_holder: { label: 'Titular' },
        bank_name: {
          label: 'Banco y sucursal',
          help: 'Si el país del banco usa un código para identificarlo, añádalo aquí: el routing number en EE. UU., el sort code en el Reino Unido, el IFSC en la India. El IBAN va en «Número de cuenta».',
        },
        account_number: { label: 'Número de cuenta' },
        number_entered_by: { label: 'Número introducido por' },
        restored_at: { label: 'Restaurada el' },
      },
      _views: {
        all_bank_accounts: {
          label: 'Cuentas bancarias',
          emptyState: { title: 'No hay nada aquí', message: 'No hay nada, o nada que usted pueda ver.' },
        },
      },
      _sections: {
        account: { label: 'Cuenta bancaria' },
      },
    },
  },
  hooks: {
    employee_dates: {
      refusals: {
        FORBIDDEN: { message: 'Solo Recursos Humanos o un administrador escribe el último día previsto y cuánto tiempo se conservan los datos.' },
        VALIDATION_FAILED: {
          message: 'El último día previsto no puede ser anterior a la fecha de incorporación.',
          reasons: { planned: { message: 'El último día previsto no puede ser anterior a la fecha de incorporación.' }, probation: { message: 'El fin del periodo de prueba no puede ser anterior a la fecha de incorporación.' } },
        },
        CONFLICT: { message: 'El último día previsto cambió entretanto.' },
      },
    },
    employee_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'Nadie asigna ni quita su propio usuario en «Cuenta». Lo hace otra persona de Recursos Humanos o un administrador.',
          reasons: {
            self: { message: 'Nadie asigna ni quita su propio usuario en «Cuenta». Lo hace otra persona de Recursos Humanos o un administrador.' },
            own_record: { message: 'Nadie elimina ni restaura su propia ficha de empleado. Lo hace otra persona de Recursos Humanos o un administrador.' },
            filer_hr: { message: 'Alguien con el puesto de Recursos Humanos no puede presentar los gastos de otra persona. Elija a otra persona.' },
          },
        },
        CONFLICT: {
          message: 'Vacíe «Cuenta» y guarde. Después asigne el otro usuario.',
          reasons: {
            replace: { message: 'Vacíe «Cuenta» y guarde. Después asigne el otro usuario.' },
            entered: {
              message: 'Este usuario introdujo el número de cuenta bancaria de esta ficha. Elimine antes la cuenta bancaria y que otra persona la introduzca después.',
            },
            filer_account: { message: 'Esta persona tiene cuenta y presenta sus propios gastos. Solo se indica a otra para quien no tiene cuenta.' },
            filer_record: { message: 'Quien presenta los gastos necesita su propia ficha de empleado, con su cuenta en ella y el estado Activo.' },
            on_user: { message: 'Esta persona tiene cuenta. Un administrador define el responsable y el departamento en el usuario.' },
          },
        },
      },
    },
    employee_private_owner: {
      refusals: {
        FORBIDDEN: { message: 'Solo Recursos Humanos o un administrador escribe el motivo de la salida.' },
        CONFLICT: { message: 'No se puede cambiar el empleado de este registro.' },
      },
    },
    employee_bank_account_rules: {
      refusals: {
        FORBIDDEN: {
          message: 'Solo Recursos Humanos modifica las cuentas bancarias.',
          reasons: {
            own: { message: 'Nadie modifica su propia cuenta bancaria. Lo hace otra persona de Recursos Humanos.' },
            hr_only: { message: 'Solo Recursos Humanos modifica las cuentas bancarias.' },
            restore_own: { message: 'La persona de esta ficha introdujo este número. Otra persona de Recursos Humanos introduce de nuevo la cuenta bancaria.' },
          },
        },
        CONFLICT: {
          message: 'No se puede cambiar el empleado de este registro.',
          reasons: {
            moved: { message: 'No se puede cambiar el empleado de este registro.' },
          },
        },
      },
    },
  },
} satisfies TranslationData;

// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { TranslationData } from '@objectstack/spec/system';
import { employee } from './employee.es-ES';

/** Español: the base package's own names. A module's rows are in the module. */
export const esES: TranslationData = {
  ...employee,
  packages: {
    'app.objectstack.hothr': {
      name: 'HotHR',
      description: 'Recursos humanos para pymes, empezando por viajes y gastos: registre lo que gastó, envíelo a aprobar y cobre su reembolso.',
    },
  },
  apps: {
    hr_hothr: {
      label: 'Recursos humanos',
      description: 'Su ficha, lo que gastó para la empresa, los viajes que solicita de antemano y los informes que se lo reembolsan',
      navigation: {
        group_expenses: { label: 'Viajes y gastos' },
        nav_employees: { label: 'Fichas de empleados' },
        nav_my_record: { label: 'Fichas de empleados' },
      },
    },
  },
  positions: {
    hr_employee: { label: 'Empleado', description: 'Cualquier persona que trabaja en la empresa: registra sus gastos y viajes, y aprueba lo que se le envía como responsable.' },
    hr_finance_manager: { label: 'Responsable financiero', description: 'Aprueba los informes de gastos desde 2.000 y los de quienes no tienen responsable, y mantiene las normas de gastos.' },
    hr_expense_accountant: { label: 'Contable de gastos', description: 'Reembolsa a los empleados los informes aprobados y mantiene las normas de gastos.' },
    hr_specialist: { label: 'Recursos Humanos', description: 'Lleva las fichas de empleados, los datos privados y las cuentas bancarias, y los lee completos. No es para quien también aprueba o paga gastos.' },
  },
  permissions: {
    hr_user: { label: 'Usuario de RR. HH.', description: 'Cada miembro: registra sus gastos y solicitudes de viaje, y consulta las normas de gastos.' },
    hr_employee: { label: 'Empleado', description: 'Registra, corrige y elimina sus gastos y solicitudes de viaje, y adjunta los recibos.' },
    hr_finance_manager: { label: 'Responsable financiero', description: 'Consulta todos los informes de gastos y solicitudes de viaje, y mantiene las normas de gastos.' },
    hr_expense_accountant: { label: 'Contable de gastos', description: 'Consulta todos los informes de gastos y solicitudes de viaje, y mantiene las normas de gastos.' },
    hr_specialist: { label: 'Recursos Humanos', description: 'Lleva las fichas de empleados, los datos privados y las cuentas bancarias, y los lee completos.' },
  },
};

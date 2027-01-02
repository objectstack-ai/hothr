// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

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
        group_leave: { label: 'Vacaciones y permisos' },
        group_checklist: { label: 'Altas y bajas' },
        nav_employees: { label: 'Fichas de empleados' },
        nav_my_record: { label: 'Fichas de empleados' },
        nav_settings: { label: 'Ajustes de Recursos Humanos' },
      },
    },
  },
  positions: {
    hr_employee: { label: 'Empleado', description: 'Cualquier persona que trabaja en la empresa: registra sus gastos y viajes, y aprueba lo que se le envía como responsable.' },
    hr_finance_manager: { label: 'Responsable financiero', description: 'Aprueba los informes de gastos a partir del importe que fijó su empresa y los de quienes no tienen responsable, y mantiene las normas de gastos.' },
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
  datasets: {
    hr_headcount: {
      label: 'Plantilla que usted puede ver',
      description: 'Fichas de empleados con el estado Activo, con o sin cuenta, también de quienes se incorporan más adelante, hasta donde puede verlos quien pregunta. Recursos Humanos, finanzas y los administradores ven a todos. Un responsable se ve a sí mismo y a sus subordinados directos, quien presenta los gastos de trabajadores sin cuenta ve también a esos trabajadores, y los demás solo a sí mismos. A quien no sea de Recursos Humanos, finanzas o administración, diga que no es toda la empresa.',
      dimensions: {
        department: { label: 'Departamento', description: 'El departamento al que pertenece hoy el empleado, sin los departamentos inferiores.' },
        employment_type: { label: 'Tipo de empleo', description: 'Jornada completa, jornada parcial, temporal o en prácticas.' },
      },
      measures: {
        headcount: { label: 'Plantilla que usted puede ver', description: 'El número de empleados con el estado Activo que puede ver quien pregunta, también los que se incorporan más adelante. Los que tienen el estado Baja no cuentan.' },
      },
    },
  },
  books: {
    hr_employee_manual: {
      label: 'Manual de fichas de empleados de HotHR',
      description: 'La ficha del empleado, los datos privados y la cuenta bancaria: quién ve y cambia qué, altas y bajas, una primera lista desde Excel y cuántas personas trabajan aquí.',
      groups: { employee: { label: 'Fichas de empleados' } },
    },
  },
};

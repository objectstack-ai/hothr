// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationBundle } from '@objectstack/spec/system';

/** The step names of the flows about the dates of an employee. They share most of their steps, so a name is written once: English, then these. */
const LOCALES = ['zh-CN', 'ja-JP', 'es-ES'] as const;
const WORDS: Record<string, readonly [zhCN: string, jaJP: string, esES: string]> = {
  'Notice: Who Depends on Somebody Who Leaves': ['通知：离职人员的下属和代交对象', '通知：退職者の部下と経費代行の対象者', 'Aviso: quién depende de alguien que se va'],
  'Somebody Leaves: Who Depends on Them': ['有人离职：查看其下属和代交对象', '退職：部下と経費代行の対象者を確認', 'Alguien se va: quién depende de esta persona'],
  'Nightly: Planned Last Day': ['夜间：计划离职日', '夜間：退職予定日', 'Cada noche: último día previsto'],
  'Nightly: Contracts That End': ['夜间：即将到期的合同', '夜間：終了する契約', 'Cada noche: contratos que terminan'],
  'Nightly: Probations That End': ['夜间：即将结束的试用期', '夜間：終了する試用期間', 'Cada noche: periodos de prueba que terminan'],
  'Nightly: Keep Data Until': ['夜间：资料保存至', '夜間：データ保存期限', 'Cada noche: conservar los datos hasta'],
  'Nightly: Data to Review': ['夜间：待复核资料', '夜間：確認するデータ', 'Cada noche: datos por revisar'],
  Start: ['开始', '開始', 'Inicio'],
  'Start (every night)': ['开始（每天夜里）', '開始（毎晩）', 'Inicio (cada noche)'],
  'Start (Planned Last Day or Left)': ['开始（计划离职日或已离职）', '開始（退職予定日または退職）', 'Inicio (último día previsto o baja)'],
  End: ['结束', '終了', 'Fin'],
  Done: ['完成', '完了', 'Listo'],
  'Left for the Next Night': ['留到下一夜', '翌日の夜に再実行', 'Queda para la noche siguiente'],
  'One Employee': ['一个员工', '従業員一人', 'Un empleado'],
  'Each of Them': ['逐个员工', '従業員ごと', 'Cada uno de ellos'],
  'Find the Employee': ['查找员工', '従業員を検索', 'Buscar el empleado'],
  'Has an Account?': ['有账号？', 'アカウントがあるか？', '¿Tiene cuenta?'],
  'Find Who Reports to Them': ['查找其下属', '部下を検索', 'Buscar quién depende de esta persona'],
  'Find Whom They File For': ['查找由其代交费用的人', '経費代行の対象者を検索', 'Buscar de quién presenta los gastos'],
  'Anybody?': ['有人吗？', '誰かいるか？', '¿Hay alguien?'],
  'Anybody to Tell?': ['有人要通知？', '通知する相手がいるか？', '¿Hay a quién avisar?'],
  'Find HR': ['查找人事', '人事を検索', 'Buscar a Recursos Humanos'],
  'Find HR by Permission Set': ['按权限集查找人事', '権限セットで人事を検索', 'Buscar a Recursos Humanos por conjunto de permisos'],
  'Find the Administrators': ['查找管理员', '管理者を検索', 'Buscar a los administradores'],
  'Whose Account Is Switched On': ['账号处于启用状态的人', 'アカウントが有効な人', 'Quién tiene la cuenta activada'],
  'HR?': ['有人事？', '人事がいるか？', '¿Hay alguien de Recursos Humanos?'],
  'Administrators?': ['有管理员？', '管理者がいるか？', '¿Hay administradores?'],
  'Tell HR': ['通知人事', '人事に通知', 'Avisar a Recursos Humanos'],
  'Tell the Administrators': ['通知管理员', '管理者に通知', 'Avisar a los administradores'],
  'Tell Who Depends on Them': ['通知其下属和代交对象', '部下と経費代行の対象者を伝える', 'Avisar de quién depende de esta persona'],
  'Tell the Administrators Who Depends on Them': ['向管理员通知其下属和代交对象', '部下と経費代行の対象者を管理者に伝える', 'Avisar a los administradores de quién depende de esta persona'],
  'Find Who Leaves': ['查找即将离职的人', '退職予定の人を検索', 'Buscar a quienes se van'],
  'Is the Day Over?': ['这一天已过？', 'その日を過ぎたか？', '¿Ha pasado el día?'],
  'Set to Left': ['改为已离职', '「退職」にする', 'Cambiar a Baja'],
  'Find Whose Date Is Near': ['查找日期临近的人', '日付が近い人を検索', 'Buscar a quienes se les acerca la fecha'],
  'Read the HR Settings': ['读取人事设置', '人事設定を読み取る', 'Leer los ajustes de Recursos Humanos'],
  'Is It Time?': ['到时间了？', '時期になったか？', '¿Es el momento?'],
  'Is the Manager in Finance?': ['上级是财务吗？', '上司は財務の担当か？', '¿El responsable es de finanzas?'],
  'Or by Permission Set?': ['或按权限集？', 'または権限セットによるか？', '¿O por conjunto de permisos?'],
  'First or Second Notice': ['第一次还是第二次通知', '1 回目か 2 回目か', 'Primer o segundo aviso'],
  'Tell HR and the Manager': ['通知人事和上级', '人事と上司に通知', 'Avisar a Recursos Humanos y al responsable'],
  'Find Who Has No Date': ['查找没有日期的人', '日付のない人を検索', 'Buscar a quienes no tienen fecha'],
  'Are the Months Set?': ['已设定月数？', '月数が設定されているか？', '¿Están fijados los meses?'],
  'Fill the Date': ['填写日期', '日付を入力', 'Rellenar la fecha'],
  'Read Them Again': ['重新读取', 'もう一度読み取る', 'Volver a leer'],
  'Still Active, Though the Day Is Over?': ['日期已过却仍在职？', 'その日を過ぎても在籍中か？', '¿Sigue en activo aunque pasó el día?'],
  'Tell HR That It Failed': ['通知人事未能更改', '変更できなかったことを人事に通知', 'Avisar a Recursos Humanos de que falló'],
  'Find Whom a Run Made Left': ['查找由夜间任务改为离职的人', '夜間処理で退職にした人を検索', 'Buscar a quienes dio de baja la tarea nocturna'],
  'Find Whose Day Is Over': ['查找期限已过的人', '期限を過ぎた人を検索', 'Buscar a quienes se les pasó el plazo'],
};

interface FlowLike { name: string; label?: string; nodes?: readonly unknown[] }
type Row = { label: string; nodes: Record<string, { label: string }> };

/** The bundle for these flows. A step whose name is not in the table stops the build. */
export function dateFlowStepTranslations(flows: readonly FlowLike[]): TranslationBundle {
  return Object.fromEntries(LOCALES.map((locale, at) => {
    const say = (english: string): string => {
      const words = WORDS[english];
      if (!words) throw new Error(`dateFlowStepTranslations: no words for "${english}"`);
      return words[at]!;
    };
    const rows = flows.map((flow): [string, Row] => {
      const nodes: Row['nodes'] = {};
      const visit = (value: unknown): void => {
        if (!value || typeof value !== 'object') return;
        const node = value as Record<string, unknown>;
        if (typeof node.id === 'string' && typeof node.type === 'string' && typeof node.label === 'string') nodes[node.id] = { label: say(node.label) };
        for (const [key, child] of Object.entries(node)) if (key !== 'edges') visit(child);
      };
      visit(flow.nodes ?? []);
      return [flow.name, { label: say(flow.label ?? ''), nodes }];
    });
    return [locale, { flows: Object.fromEntries(rows) }];
  })) as TranslationBundle;
}

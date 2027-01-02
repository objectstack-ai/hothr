// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveCapabilityArgument } from '@objectstack/core';
import { ApprovalsServicePlugin } from '@objectstack/plugin-approvals';
import { AuditPlugin } from '@objectstack/plugin-audit';
import { EmailServicePlugin, resolveEmailCapabilityArg, type EmailServicePluginOptions } from '@objectstack/plugin-email';
import { MessagingServicePlugin } from '@objectstack/service-messaging';
import { RecordChangeTriggerPlugin } from '@objectstack/trigger-record-change';
import { bootStackOnce, type BootOptions, type VerifyStack } from '@objectstack/verify';
import artifact from '../../objectstack.config';

/**
 * The shipped artifact, booted by `@objectstack/verify`, one boot per test
 * file. A suite scopes every read to the rows it wrote and never calls `stop()`.
 *
 * Each test process keeps its own `OS_HOME`: the list of switched-off packages
 * is a file there, shared by every worker otherwise.
 */
process.env.OS_HOME = mkdtempSync(join(tmpdir(), 'hothr-verify-home-'));
process.env.OS_REGISTRY_LOG ??= 'silent';

type Row = Record<string, any>;

/**
 * A mail transport that accepts every message and sends none — the test
 * stack's stand-in for a configured provider (see `bootOptions`). Not
 * `LogTransport`, on purpose: that one marks the service unconfigured.
 */
class NowhereEmailTransport {
  private sent = 0;

  async send(): Promise<{ messageId: string }> {
    this.sent += 1;
    return { messageId: `<test-${this.sent}@hothr.test>` };
  }
}

/**
 * The boot options. The plugins are the capabilities `objectstack serve` mounts
 * for this app and the lean test boot leaves out.
 */
export const BOOT: BootOptions = {
  automation: true,
  extraPlugins: [
    new MessagingServicePlugin(),
    new ApprovalsServicePlugin(),
    new AuditPlugin(),
    // `env: {}`: a mail setup on this machine is never used. The transport delivers
    // to nowhere, and is not the log transport, which counts as unconfigured.
    new EmailServicePlugin({
      ...(resolveCapabilityArgument('email', {
        stack: artifact, packageRoot: process.cwd(), providerModule: { resolveEmailCapabilityArg }, env: {},
      }).argument as EmailServicePluginOptions),
      transport: new NowhereEmailTransport(),
    }),
    new RecordChangeTriggerPlugin(),
  ],
};

export const hothrStack = (): Promise<VerifyStack> => bootStackOnce(artifact, BOOT);

/** A signed-up person: their bearer token and their user id. */
export interface Person {
  token: string;
  id: string;
}

/**
 * Sign up a person and give them the standing a fixture names — position rows
 * (`sys_user_position.position` holds the position NAME, which is what
 * `expandPositionUsers` filters on) and permission-set grants
 * (`sys_user_permission_set.permission_set`, the set's NAME).
 *
 * The grant names its set since 18.0.0-next.0 (ADR-0131 D4): no seeder writes
 * a `sys_permission_set` row for a declared set any more (upstream c8a9783,
 * objectstack#15204 stage 6b-2), so there is no row id to look up. The name is checked
 * against the sets the booted registry serves, so a misspelt fixture still
 * fails here, by name, rather than granting nothing.
 *
 * Fixture SETUP, written as the system through `seed`, the way the platform's
 * own bootstrap writes RBAC rows: the person is not the surface under test, and
 * routing their provisioning through a caller's data door would make the proof
 * depend on that caller's grants. A fresh sign-up is a plain member until then.
 *
 * A position row carries the person's organization, as an administrator's
 * assignment in Setup does (a non-system insert is stamped with the writer's
 * active organization). Since 18.0.0-next.0 every boot has one — the Default
 * Organization (ADR-0131 D3) — and every request carries it, and the approval
 * service's position expansion reads holders of the REQUEST's organization
 * only, so an organization-less row routes no approval. Permission-set grants
 * stay organization-less, a grant the platform applies in every organization.
 */
export async function signUpPerson(
  stack: VerifyStack,
  email: string,
  opts: { name?: string; positions?: string[]; permissionSets?: string[] } = {},
): Promise<Person> {
  const token = await stack.signUp(email, undefined, opts.name);
  const context = await stack.contextFor(token);
  const id = String(context.userId);
  const organization = context.tenantId ? { organization_id: String(context.tenantId) } : {};
  for (const position of opts.positions ?? []) {
    await stack.seed('sys_user_position', [{ user_id: id, position, ...organization }]);
  }
  for (const name of opts.permissionSets ?? []) {
    const served = stack.metadata.items<{ name?: string }>('permission').some((set) => set.name === name);
    if (!served) throw new Error(`no permission set named "${name}" is registered on this stack`);
    await stack.seed('sys_user_permission_set', [{ user_id: id, permission_set: name }]);
  }
  return { token, id };
}

/**
 * The run history of `flowName` for the record `recordId` triggered — the
 * engine's own `sys_automation_run` rows, `summary_json` parsed. A
 * record-triggered flow's result never reaches the writer whose save fired it,
 * so this is where its verdict is read: `status`, `error`, and the summary's
 * per-node and per-gate accounting. No row at all means the start condition
 * did not hold (the engine records no run for a trigger it declined).
 */
export async function flowRuns(stack: VerifyStack, flowName: string, recordId: string): Promise<Row[]> {
  const rows = await stack.rows('sys_automation_run', { flow_name: flowName, trigger_record_id: recordId });
  return rows.map((r) => ({ ...r, summary: r.summary_json ? JSON.parse(String(r.summary_json)) : undefined }));
}

/**
 * Evaluate a flow condition on the booted stack's own automation service —
 * the evaluator every flow of this app runs its start conditions and edges
 * through — exactly as the engine does: a bare string start condition is
 * wrapped into its CEL envelope first. For a predicate whose fact is the
 * truth table itself, over record shapes no write can produce (a key a sparse
 * datasource omits, a prior row the engine did not read). The automation
 * service is a kernel service the handle does not front.
 */
export const conditionHolds = (stack: VerifyStack, condition: unknown, vars: Record<string, unknown>): boolean => {
  const automation = stack.kernel.getService<{ evaluateCondition(c: unknown, v: Map<string, unknown>): boolean }>('automation');
  const expr = typeof condition === 'string' ? { dialect: 'cel', source: condition } : condition;
  return automation.evaluateCondition(expr, new Map(Object.entries(vars)));
};

/** An UPDATE as the system: no user, no session. */
export const systemUpdate = (stack: VerifyStack, object: string, doc: Row): Promise<Row> =>
  stack.kernel.getService<Row>('objectql').update(object, doc, { where: { id: doc.id }, context: { isSystem: true } });

/** As if nothing had changed the record for six minutes: until five have passed, its approval may still be opening. */
export const quiet = (verify: VerifyStack, object: string, id: string): Promise<unknown> =>
  verify.kernel.getService<{ update: (...args: unknown[]) => Promise<unknown> }>('objectql').update(
    object, { id, updated_at: new Date(Date.now() - 6 * 60 * 1000).toISOString() }, { where: { id }, context: { isSystem: true, preserveAudit: true } },
  );

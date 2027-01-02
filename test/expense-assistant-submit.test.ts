// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { createHash, randomBytes } from 'node:crypto';
import { beforeAll, expect, it } from 'vitest';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import { ACTION_CONFIRMATION_SERVICE, type ActionConfirmationHandOff } from '@objectstack/spec/contracts';
import { MCPServerPlugin } from '@objectstack/mcp';
import artifact from '../objectstack.config';
import { BOOT, signUpPerson, type Person } from './helpers/verify-stack';

type Rec = Record<string, any>;

/**
 * An assistant signed in through the browser leaves Submit, Cancel Trip and Close Trip to the person. The
 * sign-in is the real one: registration, consent and token, as a client does it.
 */
const REDIRECT = 'http://127.0.0.1:33419/callback';
const REQUEST = 'An assistant does not send a travel request for approval. Its traveler sends it with Submit, on the page of the request.';
const REPORT = 'An assistant does not send an expense report for approval. The person who filed it sends it with Submit, on the page of the report.';
/** What `signUp` gives somebody it is told no password for. */
const PASSWORD = 'Member-Pass-123';
const TRIP = { destination: 'Beijing', start_date: '2027-03-01', end_date: '2027-03-03', estimated_amount: 900 };

/** The calls that wait for the person's yes: the platform hands them to the host's confirmation service, and a yes runs them as the person. */
const asked: ActionConfirmationHandOff[] = [];

let verify: VerifyStack;
let admin: string;
let traveler: Person;
let assistant: string;
let adminAssistant: string;

const auth = (path: string, init: RequestInit = {}): Promise<Response> => verify.raw(`/api/v1/auth${path}`, { redirect: 'manual', ...init });
const json = (body: unknown, headers: Rec = {}): RequestInit =>
  ({ method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', ...headers }, body: JSON.stringify(body) });

/** The access token an assistant holds once `email` has authorized it in the browser. */
async function authorize(email: string, password: string): Promise<string> {
  const { resource } = (await (await verify.raw('/.well-known/oauth-protected-resource')).json()) as Rec;
  const base = new URL(resource).origin;
  const scope = 'openid data:read data:write actions:execute';
  const signedIn = await auth('/sign-in/email', json({ email, password }, { origin: base }));
  const cookie = signedIn.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const client = (await (await auth('/oauth2/register', json({
    client_name: 'assistant', redirect_uris: [REDIRECT], grant_types: ['authorization_code'], response_types: ['code'],
    token_endpoint_auth_method: 'none', application_type: 'native', scope,
  }))).json()) as Rec;
  const verifier = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({
    client_id: client.client_id, redirect_uri: REDIRECT, response_type: 'code', scope, state: 's', resource,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  });
  const asked = await auth(`/oauth2/authorize?${query}`, { headers: { cookie } });
  const consentPage = asked.headers.get('location') ?? String(((await asked.json()) as Rec).url);
  const consent = (await (await auth('/oauth2/consent', json(
    { accept: true, oauth_query: consentPage.slice(consentPage.indexOf('?') + 1) }, { cookie, origin: base },
  ))).json()) as Rec;
  const code = new URL(consent.redirect_uri ?? consent.url, base).searchParams.get('code')!;
  const answer = (await (await auth('/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: client.client_id, code_verifier: verifier, resource }).toString(),
  })).json()) as Rec;
  if (!answer.access_token) throw new Error(`no token: ${JSON.stringify(answer)}`);
  return answer.access_token;
}

/** Calls a tool of the MCP door with a token or a key, and gives what it says. */
async function tool(headers: Record<string, string>, name: string, args: Rec): Promise<{ refused: boolean; text: string }> {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const answer = (await response.json()) as Rec;
  if (!answer.result) throw new Error(`${name}: ${response.status} ${JSON.stringify(answer)}`);
  return { refused: answer.result.isError === true, text: String(answer.result.content?.[0]?.text) };
}
const asAssistant = (name: string, args: Rec) => tool({ authorization: `Bearer ${assistant}` }, name, args);

const create = async (object: string, doc: Rec, token = traveler.token): Promise<string> => {
  const response = await verify.apiAs(token, 'POST', `/data/${object}`, doc);
  const body = (await response.json()) as Rec;
  expect(response.status, JSON.stringify(body)).toBe(201);
  return String(body.id);
};
const approvedTrip = async (name: string): Promise<string> => {
  const id = await draftTrip(name);
  await verify.actions.run('hr_expense_request', 'submit_expense_request', { as: traveler.token, recordId: id });
  const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
  expect((await verify.apiAs(admin, 'POST', `/approvals/requests/${open?.id}/approve`, {})).status).toBe(200);
  expect(await statusOf('hr_expense_request', id)).toBe('approved');
  return id;
};
const draftTrip = (name: string): Promise<string> => create('hr_expense_request', { name, ...TRIP });
/** A Draft report is one the person took back: the app makes it on submit. */
const draftReport = async (name: string): Promise<string> => {
  const expense = await create('hr_expense', { name, category: 'meals', amount: 30, paid_by: 'employee', expense_date: '2027-01-02' });
  const { id } = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: traveler.token, recordId: expense })) as Rec;
  const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
  expect((await verify.apiAs(traveler.token, 'POST', `/approvals/requests/${open?.id}/recall`, {})).status).toBe(200);
  expect(await statusOf('hr_expense_report', id)).toBe('draft');
  return String(id);
};
const statusOf = async (object: string, id: string): Promise<string> => String((await verify.rows(object, { id }))[0]?.status);

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  verify.kernel.registerService(ACTION_CONFIRMATION_SERVICE, {
    submit: async (handOff: ActionConfirmationHandOff) => ({ pendingId: String(asked.push(handOff)) }),
  });
  admin = await verify.signIn();
  const email = 'traveler@assistant-submit.test';
  traveler = await signUpPerson(verify, email, { name: 'traveler', positions: ['hr_employee'] });
  assistant = await authorize(email, PASSWORD);
  adminAssistant = await authorize('admin@objectos.ai', 'admin123');
}, 120_000);

it.each([
  ['hr_expense_request', draftTrip, REQUEST],
  ['hr_expense_report', draftReport, REPORT],
] as const)('an assistant does not set %s to Submitted, and may change the Draft', async (object, draft, sentence) => {
  const id = await draft('Kept as a Draft');
  const answer = await asAssistant('update_record', { objectName: object, recordId: id, data: { status: 'submitted' } });
  expect(answer.refused, answer.text).toBe(true);
  expect(answer.text).toContain(sentence);
  expect(await statusOf(object, id)).toBe('draft');
  const renamed = await asAssistant('update_record', { objectName: object, recordId: id, data: { name: 'Renamed' } });
  expect(renamed.refused, renamed.text).toBe(false);
});

// Only an administrator creates a report by hand; for everybody else the app makes it.
it.each([
  ['hr_expense_request', TRIP, REQUEST, () => assistant],
  ['hr_expense_report', {}, REPORT, () => adminAssistant],
] as const)('an assistant does not create %s as Submitted, and may create a Draft', async (object, doc, sentence, token) => {
  const bearer = { authorization: `Bearer ${token()}` };
  const sent = await tool(bearer, 'create_record', { objectName: object, data: { name: 'Sent at once', ...doc, status: 'submitted' } });
  expect(sent.refused, sent.text).toBe(true);
  expect(sent.text).toContain(sentence);
  expect(await verify.rows(object, { name: 'Sent at once' })).toEqual([]);
  const drafted = await tool(bearer, 'create_record', { objectName: object, data: { name: 'Drafted', ...doc } });
  expect(drafted.refused, drafted.text).toBe(false);
});

it.each([
  ['cancelled', 'An assistant does not cancel a trip. Its traveler does, with Cancel Trip, on the page of the request.'],
  ['closed', 'An assistant does not close a trip. Its traveler does, with Close Trip, on the page of the request.'],
] as const)('an assistant does not set an Approved trip to %s', async (status, sentence) => {
  const id = await approvedTrip('Stays Approved');
  const answer = await asAssistant('update_record', { objectName: 'hr_expense_request', recordId: id, data: { status } });
  expect(answer.refused, answer.text).toBe(true);
  expect(answer.text).toContain(sentence);
  expect(await statusOf('hr_expense_request', id)).toBe('approved');
  expect((await verify.apiAs(traveler.token, 'PATCH', `/data/hr_expense_request/${id}`, { status })).status, 'the traveler').toBe(200);
});

// The rule expects a confirmed call to run as the person. Were the platform to run one as the
// assistant, in the same call or after asking the client, one of the next two would fail.
it.each([
  ['submit_expense_request', 'hr_expense_request', 'submitted', draftTrip],
  ['submit_expense_report', 'hr_expense_report', 'submitted', draftReport],
  ['cancel_expense_request', 'hr_expense_request', 'cancelled', approvedTrip],
  ['close_expense_request', 'hr_expense_request', 'closed', approvedTrip],
] as const)('%s, asked for by an assistant, is handed to the person and runs with their yes', async (actionName, object, status, make) => {
  const id = await make('With a yes');
  const before = await statusOf(object, id);
  const answer = await asAssistant('run_action', { actionName, objectName: object, recordId: id });
  expect(JSON.parse(answer.text).status, answer.text).toBe('pending_confirmation');
  expect(await statusOf(object, id)).toBe(before);
  const call = asked.at(-1) as Rec;
  expect(call).toMatchObject({ actionName, objectName: object, recordId: id });
  await verify.actions.run(call.objectName, call.actionName, { as: traveler.token, recordId: call.recordId });
  expect(await statusOf(object, id)).toBe(status);
});

it('the MCP door keeps no session, so it asks no client for the yes and runs nothing as the assistant on it', async () => {
  const response = await verify.api('/mcp', json({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: { elicitation: {} }, clientInfo: { name: 'assistant', version: '1' } },
  }, { accept: 'application/json, text/event-stream', authorization: `Bearer ${assistant}` }));
  expect(response.status).toBe(200);
  expect(response.headers.get('mcp-session-id')).toBeNull();
});

it('the person, their own key and an administrator submit as before', async () => {
  const byHand = await draftTrip('By the person');
  expect((await verify.apiAs(traveler.token, 'PATCH', `/data/hr_expense_request/${byHand}`, { status: 'submitted' })).status).toBe(200);
  const made = (await (await verify.apiAs(traveler.token, 'POST', '/keys', { name: 'script' })).json()) as Rec;
  const byKey = await draftReport('By a key');
  const answer = await tool({ 'x-api-key': String(made.data?.key ?? made.key) }, 'update_record', { objectName: 'hr_expense_report', recordId: byKey, data: { status: 'submitted' } });
  expect(answer.refused, answer.text).toBe(false);
  expect(await statusOf('hr_expense_report', byKey)).toBe('submitted');
  const repaired = await create('hr_expense_request', { name: 'By an administrator', ...TRIP }, admin);
  expect((await verify.apiAs(admin, 'PATCH', `/data/hr_expense_request/${repaired}`, { status: 'submitted' })).status).toBe(200);
});

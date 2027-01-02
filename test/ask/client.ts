// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Answer } from './score';

export const MODEL = 'claude-haiku-5-5';
const TODAY = 'Today is 2027-01-04.';
const CLIENT = process.env.ASK_CLAUDE ?? 'claude';

/** A setting of the session or the project that starts the run must not reach the client. Its sign-in must. */
const ownSettings = () =>
  Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|OS_|TEST_|VITEST|NODE_ENV$|MCP_|ENABLE_TOOL_SEARCH$)/.test(name)
    || name === 'CLAUDE_CODE_OAUTH_TOKEN' || name === 'CLAUDE_CONFIG_DIR'));

const run = (args: string[], cwd: string, input = '') =>
  new Promise<{ out: string; err: string; code: number | null }>((done, fail) => {
    const child = spawn(CLIENT, args, { cwd, env: ownSettings(), timeout: 5 * 60_000 });
    let out = '';
    let err = '';
    child.stdout.on('data', (chunk) => (out += chunk));
    child.stderr.on('data', (chunk) => (err += chunk));
    child.once('error', fail).once('close', (code) => done({ out, err, code }));
    child.stdin.end(input);
  });

export const clientVersion = async () => (await run(['--version'], tmpdir())).out.trim();

export interface Session extends Omit<Answer, 'question' | 'time'> {
  /** As the client reports them, for the record: the model that answered, what the session was given, how it ended. */
  model?: string;
  client?: string;
  servers: unknown;
  tools: string[];
  skills: string[];
  ended: string;
  seconds: number;
  /** What the client printed, line by line. */
  transcript: unknown[];
}

/**
 * One question in a new session of Claude Code at medium effort, connected to the app over HTTP with a key of the person who asks.
 * No other server, no built-in tool, no skill, no settings or memory of whoever runs this, and no language.
 */
export const ask = async (origin: string, key: string, question: string): Promise<Session> => {
  const directory = await mkdtemp(join(tmpdir(), 'hothr-ask-'));
  try {
    const servers = join(directory, 'mcp.json');
    const hothr = { type: 'http', url: `${origin}/api/v1/mcp`, headers: { Authorization: `Bearer ${key}` } };
    await writeFile(servers, JSON.stringify({ mcpServers: { hothr } }), { mode: 0o600 });
    const started = Date.now();
    const { out, err, code } = await run([
      '-p', '--output-format', 'stream-json', '--verbose', '--model', MODEL, '--effort', 'medium', '--append-system-prompt', TODAY,
      '--mcp-config', servers, '--strict-mcp-config', '--tools', '', '--allowedTools', 'mcp__hothr', '--permission-mode', 'dontAsk',
      '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence',
    ], directory, question);
    const session = { ...read(out.replaceAll(key, '<key>')), seconds: Math.round((Date.now() - started) / 1000) };
    return session.ended === 'success' ? session : { ...session, ended: `${session.ended} (exit ${code}) ${err.replaceAll(key, '<key>').slice(-500)}`.trim() };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};

/** Reads what `claude -p --output-format stream-json --verbose` prints: one JSON object on each line. */
export const read = (out: string): Omit<Session, 'seconds'> => {
  const lines = out.split('\n').filter((line) => line.startsWith('{')).flatMap((line): any[] => {
    try {
      return [JSON.parse(line)];
    } catch {
      return []; // the last line of a client that was stopped
    }
  });
  const init = lines.find((line) => line.type === 'system' && line.subtype === 'init');
  const result = lines.find((line) => line.type === 'result');
  const calls: Answer['calls'] = [];
  const byId = new Map<string, Answer['calls'][number]>();
  const said: string[] = [];
  for (const { type, message } of lines) {
    if ((type !== 'assistant' && type !== 'user') || !Array.isArray(message?.content)) continue;
    for (const part of message.content) {
      if (type === 'assistant' && part.type === 'text') said.push(part.text);
      if (part.type === 'tool_use') {
        const call = { tool: String(part.name).replace(/^mcp__hothr__/, ''), input: part.input };
        calls.push(call);
        byId.set(part.id, call);
      }
      if (part.type === 'tool_result') {
        const call = byId.get(part.tool_use_id);
        const output = typeof part.content === 'string' ? part.content : (part.content ?? []).map((one: any) => one.text ?? '').join('\n');
        if (call) Object.assign(call, { output, ...(part.is_error && { failed: true }) });
      }
    }
  }
  return {
    // Everything the person reads, also what it says between two calls.
    reply: said.join('\n\n'),
    calls,
    model: lines.find((line) => line.type === 'assistant')?.message?.model ?? init?.model,
    client: init?.claude_code_version,
    servers: init?.mcp_servers,
    tools: init?.tools ?? [],
    skills: init?.skills ?? [],
    ended: !result ? 'no result' : result.is_error ? `error: ${result.result ?? result.subtype}` : result.subtype,
    // Thinking and partial lines add nothing that the answer is judged by; the rest is kept as it came.
    transcript: lines.filter((line) => ['assistant', 'user', 'result'].includes(line.type)),
  };
};

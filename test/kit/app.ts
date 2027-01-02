// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { startCleanup } from './cleanup';
import { createDatabase, type TestDatabase } from './database';

const CLI = resolve(import.meta.dirname, '../../node_modules/.bin/objectstack');
const PASSWORD = 'Test-Pass-123';

/** What the server answered: `data` when it did the work, `code` (the app's own when it declares one) and `message` when it refused. */
export interface Answer {
  ok: boolean;
  status: number;
  data?: any;
  code?: string;
  message?: string;
}

/** Someone signed in to the running app. Every call goes over HTTP with this person's own session. */
export class User {
  constructor(
    private readonly origin: string,
    readonly email: string,
    private readonly token?: string,
  ) {}

  async call(method: string, path: string, body?: unknown): Promise<Answer> {
    const response = await fetch(`${this.origin}/api/v1${path}`, {
      method,
      // `origin` as the Console sends it: the server may refuse a sign-in without one.
      headers: { 'content-type': 'application/json', origin: this.origin, ...(this.token && { authorization: `Bearer ${this.token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      json = { error: { message: text } };
    }
    if (response.ok && json.success !== false) return { ok: true, status: response.status, data: json.data ?? json };
    // An action answers { error: { code, declaredCode, … } }, a record route { error: 'sentence', code, declaredCode }.
    const error = typeof json.error === 'object' ? json.error : { code: json.code, declaredCode: json.declaredCode, message: json.message ?? json.error };
    return { ok: false, status: response.status, code: error.declaredCode ?? error.code, message: error.userMessage ?? error.message };
  }

  /** Presses a button: runs an action, on one record when `recordId` is given. */
  action(object: string, name: string, params: Record<string, unknown>, recordId?: string) {
    return this.call('POST', `/actions/${object}/${name}${recordId ? `/${recordId}` : ''}`, { params });
  }

  /** Creates a record and returns it. Throws when refused: use `call` to test a refusal. */
  async create(object: string, values: Record<string, unknown>): Promise<{ id: string; [field: string]: any }> {
    const answer = expectOk(await this.call('POST', `/data/${object}`, values), `create ${object}`);
    return answer.data.record ?? answer.data;
  }
}

export const expectOk = (answer: Answer, doing: string) => {
  if (!answer.ok) throw new Error(`${doing}: ${answer.status} ${answer.code} ${answer.message}`);
  return answer;
};

export interface RunningApp {
  origin: string;
  database: TestDatabase;
  /** The first person to register: the administrator. Sets a test up; the work under test is done by `users`. */
  owner: User;
  /** Creates and signs in `count` people. A position is given by `people.ts`. */
  users(count: number): Promise<User[]>;
  /** Ends the server at once, as a power cut does: nothing it was doing is finished. */
  kill(): Promise<void>;
  /** Starts the server again after `kill`, on the same database and address. Who was signed in still is. */
  restart(): Promise<void>;
  /** What the server has printed so far, to look into a call that failed. */
  serverLog(): string;
  /** Ends the server and removes its database and files. An interrupted test run does the same by itself. */
  stop(): Promise<void>;
}

const freePort = () =>
  new Promise<number>((done, fail) => {
    const probe = createServer().once('error', fail);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => done(port));
    });
  });

/** Settings of the shell or of vitest (NODE_ENV=test) must not reach the server under test. */
const ownSettings = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(OS_|NODE_ENV$|VITEST)/.test(name)));

/** Builds the app a config file describes into one file, the artifact. */
const build = async (file: string, output: string) => {
  const config = resolve(file);
  await promisify(execFile)(CLI, ['build', basename(config), '--output', output], { cwd: dirname(config), env: ownSettings() }).catch((error) => {
    throw new Error(`The build of ${file} failed:\n${error.stdout}${error.stderr}`);
  });
};

/** Starts a built artifact as a customer does. `healthy` says when it answers. */
const spawnServer = (directory: string, artifact: string, origin: string, databaseUrl: string, secrets: Record<string, string>) =>
  spawn(CLI, ['start', '--artifact', artifact, '--port', new URL(origin).port], {
    cwd: directory,
    detached: true, // a process group of its own, so that stopping it leaves no child behind
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...ownSettings(),
      OS_HOME: directory,
      OS_BASE_URL: origin,
      OS_AUTOMATION_SCHEDULED_WORK_ENABLED: 'true',
      // Sign-ins are limited per IP address, and here everyone signs in from one machine.
      OS_AUTH_RATE_LIMIT_MAX: '1000',
      ...secrets,
      OS_DATABASE_URL: databaseUrl,
    },
  });

/**
 * Builds the app a config file describes and starts it the way a customer runs it: the built
 * artifact alone, in production mode, on an empty PostgreSQL database of its own.
 */
export const startApp = async (configFile: string): Promise<RunningApp> => {
  // Outside the repository: the server reads an objectstack.config.ts it finds where it is started.
  const home = await mkdtemp(join(tmpdir(), 'hothr-test-'));
  const artifact = join(home, 'objectstack.json');
  const cleanup = startCleanup();
  cleanup.add('directory', home);

  try {
    await build(configFile, artifact);

    const database = await createDatabase(cleanup);

    const origin = `http://localhost:${await freePort()}`;
    let log = '';
    // The same after a restart, as a customer keeps them.
    const secrets = { OS_AUTH_SECRET: randomBytes(32).toString('hex'), OS_SECRET_KEY: randomBytes(32).toString('hex') };
    const start = async () => {
      const started = spawnServer(home, artifact, origin, database.url, secrets);
      if (started.pid) cleanup.add('processGroup', started.pid);
      for (const stream of [started.stdout, started.stderr]) stream.on('data', (chunk) => (log += chunk));
      await healthy(origin, started, () => log);
      return started;
    };
    let server = await start();

    const enter = async (path: '/auth/sign-up/email' | '/auth/sign-in/email', name: string) => {
      const email = `${name}@example.com`;
      const answer = await new User(origin, email).call('POST', path, { email, password: PASSWORD, name });
      return new User(origin, email, expectOk(answer, `${path} ${email}`).data.token);
    };
    const owner = await enter('/auth/sign-up/email', 'owner');

    let created = 0;
    const newUser = async () => {
      const name = `user${++created}`;
      const account = { email: `${name}@example.com`, password: PASSWORD, name, mustChangePassword: false };
      expectOk(await owner.call('POST', '/auth/admin/create-user', account), `create ${name}`);
      return enter('/auth/sign-in/email', name);
    };

    return {
      origin,
      database,
      owner,
      users: (count) => Promise.all(Array.from({ length: count }, newUser)),
      kill: async () => {
        const ended = new Promise((done) => server.once('exit', done));
        process.kill(-server.pid!, 'SIGKILL'); // the group: the command line starts the server as a child of its own
        await ended;
      },
      restart: async () => {
        server = await start();
      },
      serverLog: () => log,
      stop: cleanup.run,
    };
  } catch (error) {
    await cleanup.run().catch(() => undefined); // it has said why; what went wrong first is the news
    throw error;
  }
};

const healthy = async (origin: string, server: ChildProcess, log: () => string) => {
  // Its last words may come after its end.
  const closed = new Promise((done) => server.once('close', done));
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null || server.signalCode) break;
    if (await fetch(`${origin}/api/v1/health`).then((response) => response.ok, () => false)) return;
    await new Promise((done) => setTimeout(done, 200));
  }
  const ended = server.exitCode ?? server.signalCode;
  if (ended !== null) await Promise.race([closed, new Promise((done) => setTimeout(done, 2_000))]);
  throw new Error(`The app did not start: ${ended === null ? 'it does not answer' : `it ended with ${ended}`}\n${log()}`);
};

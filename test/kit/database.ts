// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { randomBytes } from 'node:crypto';
import { Client, types } from 'pg';
import type { startCleanup } from './cleanup';

/** A PostgreSQL server the tests may create databases on. */
const serverUrl = () => {
  const url = process.env.TEST_POSTGRES_URL;
  if (!url) {
    throw new Error('Set TEST_POSTGRES_URL to a PostgreSQL server the tests may create databases on. test/kit/README.md shows one command that starts one.');
  }
  return url;
};

/** A database of its own for one started app, so that test files never see each other's rows. */
export interface TestDatabase {
  url: string;
  query<Row>(sql: string): Promise<Row[]>;
  /** Holds the rows that a `select … for update` answers, so that whoever wants to change them waits, in the order they came. Answers how to let go. */
  hold(sql: string): Promise<() => Promise<void>>;
  /** Waits until this many statements are waiting for a lock. */
  waiting(count: number): Promise<void>;
}

const connected = async <T>(url: string, work: (client: Client) => Promise<T>): Promise<T> => {
  const client = new Client({
    connectionString: url,
    // Decimals stay text: a JavaScript number would round them before a test compares them.
    types: { getTypeParser: (oid, format) => (oid === types.builtins.NUMERIC ? (value: string) => value : types.getTypeParser(oid, format)) },
  });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
};
const run = <Row>(url: string, sql: string) => connected(url, async (client) => (await client.query(sql)).rows as Row[]);

export const createDatabase = async (cleanup: ReturnType<typeof startCleanup>): Promise<TestDatabase> => {
  const name = `hothr_test_${randomBytes(6).toString('hex')}`;
  const url = new URL(serverUrl());
  cleanup.add('database', { server: url.href, name });
  // It sorts text like the databases of most customers, "a" before "B". A server set up otherwise would hide what goes wrong there.
  await run(url.href, `create database ${name} template template0 locale_provider icu icu_locale 'en-US'`);
  const own = new URL(url);
  own.pathname = `/${name}`;
  return {
    url: own.href,
    query: (sql) => run(own.href, sql),
    hold: async (sql) => {
      const client = new Client({ connectionString: own.href });
      client.on('error', () => undefined); // the database is removed under it when the test stops before it lets go
      await client.connect();
      await client.query('begin');
      await client.query(sql);
      return () => client.end(); // its transaction ends with it, and nothing was written
    },
    waiting: async (count) => {
      const deadline = Date.now() + 20_000;
      for (;;) {
        const [row] = await run<{ n: number }>(own.href, "select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'");
        if (row!.n >= count) return;
        if (Date.now() > deadline) throw new Error(`${row!.n} statements are waiting for a lock, not ${count}.`);
        await new Promise((done) => setTimeout(done, 20));
      }
    },
  };
};

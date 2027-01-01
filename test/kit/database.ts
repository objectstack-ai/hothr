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
  };
};

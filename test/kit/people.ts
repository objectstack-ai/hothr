// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { expectOk, type RunningApp, type User } from './app';

/** Somebody who holds a position, as an administrator assigns it, with their user id. */
export interface Person {
  user: User;
  id: string;
}

/** `count` people who hold one position. */
export const people = async (app: RunningApp, count: number, position: string): Promise<Person[]> => {
  const users = await app.users(count);
  return Promise.all(
    users.map(async (user) => {
      const [{ id }] = await app.database.query<{ id: string }>(`select id from sys_user where email = '${user.email}'`);
      expectOk(await app.owner.call('POST', '/data/sys_user_position', { user_id: id, position }), `assign ${position}`);
      return { user, id };
    }),
  );
};

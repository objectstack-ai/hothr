// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/**
 * The data API a hook gets as `ctx.api`, which the SDK types as `unknown`. Cast
 * once, `ctx.api as HookApi | undefined`, and guard for `undefined`.
 *
 * Written by hand from the engine's behaviour (HotCRM measured it: hotcrm#616,
 * hotcrm#1229, hotcrm#1528): only the methods both injected shapes have; the
 * predicate key is `where`; `count` takes nothing else; `update` is
 * `(doc carrying its id, { where })`, never `(id, doc)`, or `(changes, { where, multi: true })`
 * for every record that matches.
 */
type Doc = Record<string, unknown>;

export interface HookQuery {
  where?: Doc;
  fields?: string[];
  orderBy?: Array<{ field: string; order: 'asc' | 'desc' }>;
  top?: number;
}

export interface HookObjectApi {
  count: (q: { where?: Doc }) => Promise<number>;
  find: (q: HookQuery) => Promise<Array<Doc>>;
  findOne: (q: HookQuery) => Promise<Doc | null>;
  insert: (doc: Doc | Doc[]) => Promise<unknown>;
  update: {
    (doc: Doc & { id: string }, options: { where: Doc }): Promise<unknown>;
    (changes: Doc, options: { where: Doc; multi: true }): Promise<unknown>;
  };
  /** Many records, each with its own values. */
  updateEach: (changes: Array<{ where: Doc; data: Doc }>) => Promise<unknown>;
  delete: (options: { where: Doc }) => Promise<unknown>;
}

export interface HookApi {
  object: (name: string) => HookObjectApi;
  /** What `work` writes is saved together or not at all. */
  transaction: <T>(work: () => Promise<T>) => Promise<T>;
}

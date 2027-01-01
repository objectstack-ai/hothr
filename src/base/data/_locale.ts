// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

/**
 * Seed data, once per language: the English rows for every supported locale but
 * Simplified Chinese, and for `zh-CN` a twin built from them by {@link zhCNTwin}
 * (hotcrm#2411). Only the words are authored, in a table keyed by the English
 * record's natural key; a record with no Chinese words stops the build.
 *
 * Every dataset names its locales: a tag matches exactly, and an unscoped one
 * would load in both languages.
 */

type Rec = Record<string, unknown>;

/**
 * The locales the English story is for: every supported locale but `zh-CN`.
 * Written out because there is no "every locale except" spelling; an unlisted
 * locale would get no demo at all. Held to the app's `supportedLocales` by test.
 */
export const SEED_EN_LOCALES: string[] = ['en', 'ja-JP', 'es-ES'];

/** The locale the Simplified Chinese twins are for. */
export const SEED_ZH_CN_LOCALES: string[] = ['zh-CN'];

/** A seed dataset as this app authors it: its records, and whatever else the platform reads. */
export interface SeedLike {
  readonly object?: string;
  readonly records: readonly Rec[];
  readonly locale?: readonly string[];
  readonly [key: string]: unknown;
}

/** How one English dataset becomes its Simplified Chinese twin. */
export interface TwinSpec {
  /** The English record's natural key, which the `words` table is keyed by. */
  readonly key?: (english: Rec) => string;
  /** English natural key → the Chinese values of that record's word fields. */
  readonly words?: Readonly<Record<string, Rec>>;
  /**
   * The fields that carry words. Each one an English record fills must be
   * given in its `words` entry, or the build throws naming the record.
   */
  readonly text?: readonly string[];
  /** Reference columns, each translated from the English natural key it holds. */
  readonly refs?: Readonly<Record<string, (english: string) => string>>;
  /** A last step for a column the three above cannot express. */
  readonly map?: (twin: Rec, english: Rec) => Rec;
}

const label = (english: SeedLike) => String(english.object ?? 'seed');

/**
 * The Simplified Chinese twin of an English dataset: every record copied, its
 * word fields and references replaced, scoped to {@link SEED_ZH_CN_LOCALES}.
 */
export function zhCNTwin<S extends SeedLike>(english: S, spec: TwinSpec): S {
  const records = english.records.map((record, index) => {
    let twin: Rec = { ...record };
    if (spec.words) {
      const key = spec.key ? spec.key(record) : String(record.name);
      const words = spec.words[key];
      if (!words) {
        throw new Error(`Seed error: ${label(english)} record ${JSON.stringify(key)} has no zh-CN words`);
      }
      for (const field of spec.text ?? []) {
        const value = record[field];
        if (value !== undefined && value !== null && value !== '' && words[field] === undefined) {
          throw new Error(`Seed error: ${label(english)} record ${JSON.stringify(key)} has no zh-CN ${field}`);
        }
      }
      twin = { ...twin, ...words };
    } else if (spec.text?.length) {
      throw new Error(`Seed error: ${label(english)} declares word fields but no words (record ${index})`);
    }
    for (const [field, translate] of Object.entries(spec.refs ?? {})) {
      const value = record[field];
      if (typeof value === 'string' && value !== '') twin[field] = translate(value);
    }
    return spec.map ? spec.map(twin, record) : twin;
  });
  return { ...english, locale: SEED_ZH_CN_LOCALES, records } as S;
}

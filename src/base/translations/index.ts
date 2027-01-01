// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { TranslationBundle } from '@objectstack/spec/system';
import { en } from './en';
import { zhCN } from './zh-CN';
import { jaJP } from './ja-JP';
import { esES } from './es-ES';

export const BaseTranslations: TranslationBundle = { en, 'zh-CN': zhCN, 'ja-JP': jaJP, 'es-ES': esES };

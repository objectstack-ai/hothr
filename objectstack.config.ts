// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { composeStacks } from '@objectstack/spec';
import { packageStacks } from './objectstack.composition';

/**
 * One release artifact, one package per directory under `src/` (ADR-0130):
 * the base package `app.objectstack.hothr` and its modules. ⛔ No named export here.
 */
export default composeStacks(packageStacks, { manifest: 'preserve' });

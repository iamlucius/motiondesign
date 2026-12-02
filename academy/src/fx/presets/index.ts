import type { FxFactory } from '../engine';
import { internalRange } from './internalRange';
import { externalSweep } from './externalSweep';
import { smtDivergence } from './smtDivergence';
import { entryReticle } from './entryReticle';
import { invalidation } from './invalidation';
import { tfAlign } from './tfAlign';
import { riskReward } from './riskReward';
import { fundedCoin } from './fundedCoin';

export const presets = {
  internalRange: () => internalRange(),
  externalSweep: () => externalSweep(),
  smtDivergence: () => smtDivergence(),
  entryReticle: () => entryReticle(),
  invalidation: () => invalidation(),
  tfAlign: () => tfAlign(),
  riskReward: () => riskReward(),
  fundedCoin: () => fundedCoin(),
} satisfies Record<string, FxFactory>;

export type PresetName = keyof typeof presets;

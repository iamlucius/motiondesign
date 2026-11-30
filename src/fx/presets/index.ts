import type { FxFactory } from '../engine';
import { steppedLine } from './steppedLine';
import { orbitIRLERL } from './orbitIRLERL';
import { dotSphere } from './dotSphere';
import { ditherBust } from './ditherBust';

export { steppedLine, orbitIRLERL, dotSphere, ditherBust };

export const presets = {
  steppedLine: () => steppedLine(),
  orbitIRLERL: () => orbitIRLERL(),
  dotSphere: () => dotSphere(),
  ditherBust: () => ditherBust(),
} satisfies Record<string, FxFactory>;

export type PresetName = keyof typeof presets;

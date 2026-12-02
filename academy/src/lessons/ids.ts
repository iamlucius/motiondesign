export const LESSON_IDS = [
  'internal-liquidity',
  'external-liquidity',
  'confluence',
  'entry-points',
  'invalidation-points',
  'timeframe-alignment',
  'risk-management',
  'getting-funded',
] as const;

export type LessonId = (typeof LESSON_IDS)[number];

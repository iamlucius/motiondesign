import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from './db';
import type { SetupDoc } from './types';

/** All models, in display order. */
export function useSetups(): SetupDoc[] | undefined {
  return useLiveQuery(() => db.setups.orderBy('order').toArray(), []);
}

/** id → display name, with a fallback for trades whose model was deleted. */
export function useSetupLabels(): (id: string) => string {
  const setups = useSetups();
  return useMemo(() => {
    const map = new Map((setups ?? []).map((s) => [s.id, s.name || 'Untitled model']));
    return (id: string) => map.get(id) ?? 'Removed model';
  }, [setups]);
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** "Two models. Nothing more." — the Setups card line, for any count. */
export function modelsLine(n: number) {
  const w = WORDS[n] ?? String(n);
  return n === 1 ? 'One model. Nothing more.' : `${w} models. Nothing more.`;
}

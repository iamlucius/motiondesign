import { db } from './db';
import { addDays, isWeekend, todayISO } from '../lib/dates';
import { uid } from '../lib/format';
import type { Account, ChecklistItem, LedgerEntry, OathRule, SetupDoc, SetupId, Trade } from './types';
import { getSettings, saveSettings } from './settings';

const CHECKLIST_PLACEHOLDERS: Record<SetupId, string[]> = {
  IRL_ERL: ['[HTF draw identified]', '[Liquidity taken]', '[Displacement / shift]', '[Entry array present]', '[Session timing aligned]'],
  ERL_IRL: ['[HTF draw identified]', '[External liquidity swept]', '[Displacement / shift]', '[Entry array present]', '[Internal target defined]'],
};

export function blankSetup(id: SetupId): SetupDoc {
  const checklist: ChecklistItem[] = CHECKLIST_PLACEHOLDERS[id].map((p) => ({ id: uid(), text: '', placeholder: p, done: false }));
  return {
    id,
    concept: '',
    htfTf: '',
    entryTf: '',
    session: '',
    checklist,
    entry: '',
    stop: '',
    target: '',
    invalidation: '',
    imageIds: [],
    updatedAt: Date.now(),
  };
}

export const DEFAULT_OATH: string[] = [
  'I trade only my two models.',
  'I risk the same fixed amount on every trade.',
  'I stop for the day after two losses.',
  'I never move my stop further away.',
  'I record every trade, win or lose.',
];

/** Small deterministic PRNG so the sample data is stable between runs. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INSTRUMENTS = ['EURUSD', 'GBPUSD', 'NAS100', 'ES', 'XAUUSD', 'GBPJPY', 'US30'];
const NOTES_WIN = ['Clean displacement, held to target.', 'Patient entry at the FVG.', 'London sweep, textbook.', 'Took partials at 1R, ran the rest.', ''];
const NOTES_LOSS = ['Early entry — no displacement.', 'News spike took the stop.', 'Forced it. Should have waited.', 'Valid setup, just didn’t work.', ''];

export function sampleTrades(): Trade[] {
  const rand = prng(20260517);
  const today = todayISO();
  const days: string[] = [];
  for (let i = 90; i >= 1; i--) {
    const d = addDays(today, -i);
    if (!isWeekend(d)) days.push(d);
  }
  // Pick ~30 trading days (a few days with two trades)
  const trades: Trade[] = [];
  const results = [
    2.1, -1, 1.4, 3.0, -1, 0.8, -1, 2.5, 1.2, -0.5, -1, 4.2, 1.8, -1, 2.0, -1, -1, 3.1, 0.6, 1.5,
    -1, 2.4, -0.7, 1.1, -1, 2.8, 1.6, -1, 3.4, 1.9, -1, 0.9,
  ];
  let created = Date.now() - 1e8;
  const chosen = new Set<string>();
  while (chosen.size < 27) chosen.add(days[Math.floor(rand() * days.length)]);
  const sortedDays = [...chosen].sort();
  let k = 0;
  for (const d of sortedDays) {
    const count = rand() < 0.16 ? 2 : 1;
    for (let c = 0; c < count && k < results.length; c++) {
      const r = results[k++];
      const setup: SetupId = rand() < 0.55 ? 'IRL_ERL' : 'ERL_IRL';
      const notes = r > 0 ? NOTES_WIN : NOTES_LOSS;
      trades.push({
        date: d,
        instrument: INSTRUMENTS[Math.floor(rand() * INSTRUMENTS.length)],
        setup,
        direction: rand() < 0.5 ? 'long' : 'short',
        r,
        notes: notes[Math.floor(rand() * notes.length)],
        sample: true,
        createdAt: created++,
      });
    }
  }
  return trades;
}

export function sampleAccounts(): { account: Account; entries: Omit<LedgerEntry, 'accountId'>[] }[] {
  const t = todayISO();
  const mk = (
    firm: string,
    size: number,
    daysAgo: number,
    status: Account['status'],
    reached: Account['reached'],
    cost: number,
    currency: 'GBP' | 'USD',
    extra: Omit<LedgerEntry, 'accountId' | 'sample'>[] = [],
  ) => ({
    account: { firm, size, dateBought: addDays(t, -daysAgo), status, reached, sample: true, createdAt: Date.now() - daysAgo * 1e5 },
    entries: [
      { kind: 'purchase' as const, amount: cost, currency, date: addDays(t, -daysAgo), sample: true },
      ...extra.map((e) => ({ ...e, sample: true })),
    ],
  });
  return [
    mk('Meridian Funded', 100000, 88, 'blown', 'evaluation', 489, 'USD'),
    mk('Meridian Funded', 100000, 74, 'funded', 'funded', 489, 'USD', [
      { kind: 'activation', amount: 149, currency: 'USD', date: addDays(t, -52) },
      { kind: 'payout', amount: 1840, currency: 'USD', date: addDays(t, -30) },
      { kind: 'payout', amount: 1260, currency: 'USD', date: addDays(t, -9) },
    ]),
    mk('Atlas Prop', 50000, 61, 'blown', 'passed', 299, 'GBP', [{ kind: 'reset', amount: 99, currency: 'GBP', date: addDays(t, -48) }]),
    mk('Northgate Capital', 150000, 45, 'funded', 'funded', 549, 'USD', [
      { kind: 'activation', amount: 130, currency: 'USD', date: addDays(t, -26) },
      { kind: 'payout', amount: 2210, currency: 'USD', date: addDays(t, -6) },
    ]),
    mk('Atlas Prop', 100000, 22, 'passed', 'passed', 449, 'GBP'),
    mk('Northgate Capital', 50000, 8, 'evaluation', 'evaluation', 189, 'USD'),
  ];
}

export async function seedSampleData() {
  await db.transaction('rw', [db.trades, db.accounts, db.ledger], async () => {
    await db.trades.bulkAdd(sampleTrades());
    for (const { account, entries } of sampleAccounts()) {
      const id = await db.accounts.add(account);
      await db.ledger.bulkAdd(entries.map((e) => ({ ...e, accountId: id })));
    }
  });
  await saveSettings({ hasSampleData: true });
}

export async function clearSampleData() {
  await db.transaction('rw', [db.trades, db.accounts, db.ledger], async () => {
    const tr = await db.trades.filter((t) => !!t.sample).primaryKeys();
    await db.trades.bulkDelete(tr);
    const acc = await db.accounts.filter((a) => !!a.sample).primaryKeys();
    await db.accounts.bulkDelete(acc);
    const led = await db.ledger.filter((l) => !!l.sample || acc.includes(l.accountId)).primaryKeys();
    await db.ledger.bulkDelete(led);
  });
  await saveSettings({ hasSampleData: false });
}

/** First-run initialisation: setup templates, oath rules and sample data. Runs once per page load. */
let initOnce: Promise<void> | null = null;
export function ensureInitialised(): Promise<void> {
  if (!initOnce) initOnce = initialise();
  return initOnce;
}

async function initialise() {
  // The passcode lock was removed; drop any old hash left from earlier versions.
  await db.settings.delete('passcode');
  const s = await getSettings();
  for (const id of ['IRL_ERL', 'ERL_IRL'] as SetupId[]) {
    if (!(await db.setups.get(id))) await db.setups.put(blankSetup(id));
  }
  if ((await db.oathRules.count()) === 0 && !s.seeded) {
    const rules: OathRule[] = DEFAULT_OATH.map((text, i) => ({ text, order: i }));
    await db.oathRules.bulkAdd(rules);
  }
  if (!s.seeded) {
    await seedSampleData();
    await saveSettings({ seeded: true });
  }
}

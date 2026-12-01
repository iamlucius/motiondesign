import Dexie, { type Table } from 'dexie';
import type { Account, LedgerEntry, OathLog, OathRule, SettingRow, SetupDoc, StoredImage, Trade } from './types';
import { DemoReadOnlyError, notifyBlocked, writesBlocked } from '../licence/guard';

/** Defaults for the two original models (v1 had them hard-coded). */
const V1_SETUPS: Record<string, Pick<SetupDoc, 'name' | 'subtitle' | 'direction' | 'order'>> = {
  IRL_ERL: { name: 'IRL → ERL', subtitle: 'Internal Range Liquidity → External Range Liquidity', direction: 'out', order: 0 },
  ERL_IRL: { name: 'ERL → IRL', subtitle: 'External Range Liquidity → Internal Range Liquidity', direction: 'in', order: 1 },
};

/**
 * Everything lives in IndexedDB on this machine. No backend, no sync.
 */
export class LuciusDB extends Dexie {
  trades!: Table<Trade, number>;
  setups!: Table<SetupDoc, string>;
  accounts!: Table<Account, number>;
  ledger!: Table<LedgerEntry, number>;
  oathRules!: Table<OathRule, number>;
  oathLogs!: Table<OathLog, string>;
  images!: Table<StoredImage, number>;
  settings!: Table<SettingRow, string>;

  constructor() {
    super('lucius');
    this.version(1).stores({
      trades: '++id, date, setup, sample',
      setups: 'id',
      accounts: '++id, dateBought, status, sample',
      ledger: '++id, accountId, kind, date, sample',
      oathRules: '++id, order',
      oathLogs: 'id, date, ruleId',
      images: '++id, owner',
      settings: 'key',
    });
    // v2: models become user-defined (name, subtitle, arrow direction, order).
    this.version(2)
      .stores({ setups: 'id, order' })
      .upgrade((tx) =>
        tx
          .table('setups')
          .toCollection()
          .modify((d: SetupDoc) => {
            const base = V1_SETUPS[d.id] ?? { name: d.id, subtitle: '', direction: 'none' as const, order: 99 };
            d.name ??= base.name;
            d.subtitle ??= base.subtitle;
            d.direction ??= base.direction;
            d.order ??= base.order;
          }),
      );

    // Demo guard: block journal writes while unlicensed (see src/licence/guard.ts).
    this.use({
      stack: 'dbcore',
      name: 'demo-guard',
      create(down) {
        return {
          ...down,
          table(name) {
            const t = down.table(name);
            return {
              ...t,
              mutate(req) {
                if (writesBlocked(name)) {
                  notifyBlocked();
                  return Promise.reject(new DemoReadOnlyError());
                }
                return t.mutate(req);
              },
            };
          },
        };
      },
    });
  }
}

export const db = new LuciusDB();
export { V1_SETUPS };

export const ALL_TABLES = ['trades', 'setups', 'accounts', 'ledger', 'oathRules', 'oathLogs', 'images', 'settings'] as const;

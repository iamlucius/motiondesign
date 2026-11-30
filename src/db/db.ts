import Dexie, { type Table } from 'dexie';
import type { Account, LedgerEntry, OathLog, OathRule, SettingRow, SetupDoc, StoredImage, Trade } from './types';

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
  }
}

export const db = new LuciusDB();

export const ALL_TABLES = ['trades', 'setups', 'accounts', 'ledger', 'oathRules', 'oathLogs', 'images', 'settings'] as const;

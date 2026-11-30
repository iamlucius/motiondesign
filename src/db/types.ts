export type SetupId = 'IRL_ERL' | 'ERL_IRL';
export type Direction = 'long' | 'short';
export type Currency = 'GBP' | 'USD';
export type AccountStatus = 'evaluation' | 'passed' | 'funded' | 'blown';
export type LedgerKind = 'purchase' | 'reset' | 'activation' | 'payout';

export interface Trade {
  id?: number;
  /** YYYY-MM-DD */
  date: string;
  instrument: string;
  setup: SetupId;
  direction: Direction;
  /** Result in R multiples, e.g. 2.1 or -1 */
  r: number;
  notes?: string;
  /** id in the images table */
  screenshotId?: number;
  sample?: boolean;
  createdAt: number;
}

export interface ChecklistItem {
  id: string;
  text: string;
  placeholder: string;
  done: boolean;
}

export interface SetupDoc {
  id: SetupId;
  concept: string;
  htfTf: string;
  entryTf: string;
  session: string;
  checklist: ChecklistItem[];
  entry: string;
  stop: string;
  target: string;
  invalidation: string;
  imageIds: number[];
  updatedAt: number;
}

export interface Account {
  id?: number;
  firm: string;
  /** Account size (notional), e.g. 100000 */
  size: number;
  /** YYYY-MM-DD */
  dateBought: string;
  status: AccountStatus;
  /** Highest stage reached — so a blown funded account still counts as passed. */
  reached: 'evaluation' | 'passed' | 'funded';
  notes?: string;
  sample?: boolean;
  createdAt: number;
}

export interface LedgerEntry {
  id?: number;
  accountId: number;
  kind: LedgerKind;
  amount: number;
  currency: Currency;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
  sample?: boolean;
}

export interface OathRule {
  id?: number;
  text: string;
  order: number;
}

export interface OathLog {
  /** `${date}:${ruleId}` */
  id: string;
  date: string;
  ruleId: number;
  kept: boolean;
}

export interface StoredImage {
  id?: number;
  owner: string; // e.g. 'setup:IRL_ERL' | 'trade'
  name: string;
  type: string;
  blob: Blob;
  createdAt: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

export interface PasscodeRecord {
  salt: string; // base64
  hash: string; // base64
  iterations: number;
  algo: 'PBKDF2-SHA256' | 'SHA256-iter';
}

export interface Settings {
  autoLockMinutes: number; // 0 = never
  currency: Currency;
  /** 1 USD = x GBP */
  usdToGbp: number;
  oathEnabled: boolean;
  motion: 'system' | 'reduce' | 'full';
  hasSampleData: boolean;
  seeded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  autoLockMinutes: 10,
  currency: 'GBP',
  usdToGbp: 0.79,
  oathEnabled: false,
  motion: 'system',
  hasSampleData: false,
  seeded: false,
};

export const SETUP_LABEL: Record<SetupId, string> = {
  IRL_ERL: 'IRL → ERL',
  ERL_IRL: 'ERL → IRL',
};

export const SETUP_LONG: Record<SetupId, string> = {
  IRL_ERL: 'Internal Range Liquidity → External Range Liquidity',
  ERL_IRL: 'External Range Liquidity → Internal Range Liquidity',
};

export const STATUS_LABEL: Record<AccountStatus, string> = {
  evaluation: 'In evaluation',
  passed: 'Passed',
  funded: 'Funded',
  blown: 'Blown',
};

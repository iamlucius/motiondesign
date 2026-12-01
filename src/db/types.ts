/** Model (setup) ids are user-defined strings. The two original models keep 'IRL_ERL' / 'ERL_IRL'. */
export type SetupId = string;
/** Which way the schematic's arrow points: inside → outside, outside → inside, or no arrow. */
export type SetupDirection = 'out' | 'in' | 'none';
export type Direction = 'long' | 'short';
export type Currency = 'GBP' | 'USD' | 'EUR' | 'AUD' | 'CAD' | 'CHF';
export const CURRENCIES: Currency[] = ['GBP', 'USD', 'EUR', 'AUD', 'CAD', 'CHF'];
export const CURRENCY_SYMBOL: Record<Currency, string> = { GBP: '£', USD: '$', EUR: '€', AUD: 'A$', CAD: 'C$', CHF: 'CHF ' };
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
  /** Short name, e.g. "IRL → ERL" */
  name: string;
  /** One-line long name, e.g. "Internal Range Liquidity → External Range Liquidity" */
  subtitle: string;
  direction: SetupDirection;
  order: number;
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

export interface Session {
  id: string;
  name: string;
  /** IANA time zone, e.g. "Europe/London" */
  zone: string;
  /** "HH:MM" local to `zone` */
  open: string;
  close: string;
}

export type HomeImage = { kind: 'default' } | { kind: 'custom'; imageId: number; split: number; width: number; height: number };

export interface CardToggles {
  trades: boolean;
  setups: boolean;
  treasury: boolean;
  oath: boolean;
}

export interface Settings {
  /* Branding */
  appName: string;
  tagline: string;
  homeTitle: string;
  marqueeWords: string;
  /** Accent colour (hex) — the one colour allowed besides greys. */
  accent: string;
  homeImage: HomeImage;
  /* Layout */
  cards: CardToggles;
  /* Markets */
  homeZone: string;
  sessions: Session[];
  /* Money */
  currency: Currency;
  /** Value of one unit of each currency in USD (manual rates). */
  rates: Record<Currency, number>;
  /* App state */
  motion: 'system' | 'reduce' | 'full';
  hasSampleData: boolean;
  seeded: boolean;
  /** First-run setup wizard completed. */
  onboarded: boolean;
  lastBackupAt: number;
  /* Legacy (v1) fields, migrated on read */
  usdToGbp?: number;
  oathEnabled?: boolean;
}

export const DEFAULT_SESSIONS: Session[] = [
  { id: 'ldn', name: 'London', zone: 'Europe/London', open: '08:00', close: '16:30' },
  { id: 'ny', name: 'NY', zone: 'America/New_York', open: '09:30', close: '16:00' },
];

export const DEFAULT_SETTINGS: Settings = {
  appName: 'Lucius',
  tagline: 'Private trading hub — est. 2026',
  homeTitle: 'Trading Hub',
  marqueeWords: 'DISCIPLINE · PATIENCE · EXECUTION',
  accent: '#A9B4D0',
  homeImage: { kind: 'default' },
  cards: { trades: true, setups: true, treasury: true, oath: false },
  homeZone: 'Europe/London',
  sessions: DEFAULT_SESSIONS,
  currency: 'GBP',
  rates: { USD: 1, GBP: 1.27, EUR: 1.08, AUD: 0.66, CAD: 0.73, CHF: 1.13 },
  motion: 'system',
  hasSampleData: false,
  seeded: false,
  onboarded: false,
  lastBackupAt: 0,
};

export const ACCENTS: { name: string; hex: string }[] = [
  { name: 'Steel', hex: '#A9B4D0' },
  { name: 'Ivory', hex: '#E4DCCB' },
  { name: 'Sand', hex: '#CBB894' },
  { name: 'Mist', hex: '#AFC3BF' },
  { name: 'Lilac', hex: '#BFB3D6' },
  { name: 'Clay', hex: '#C9AFA3' },
];

export const STATUS_LABEL: Record<AccountStatus, string> = {
  evaluation: 'In evaluation',
  passed: 'Passed',
  funded: 'Funded',
  blown: 'Blown',
};

import { useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { db } from '../db/db';
import { useSettings } from '../db/settings';
import { STATUS_LABEL, type Account, type AccountStatus, type Currency, type LedgerEntry, type LedgerKind, type Settings } from '../db/types';
import { toDisplay } from '../lib/currency';
import { fmtMoney, fmtSize } from '../lib/format';
import { fmtDate, todayISO } from '../lib/dates';

const ease = [0.22, 1, 0.36, 1] as const;

interface Row {
  account: Account;
  entries: LedgerEntry[];
  paid: number;
  payouts: number;
  net: number;
}

export default function TreasuryView() {
  const settings = useSettings();
  const accounts = useLiveQuery(() => db.accounts.toArray(), []);
  const ledger = useLiveQuery(() => db.ledger.toArray(), []);

  const rows = useMemo<Row[]>(() => {
    if (!accounts || !ledger) return [];
    return accounts
      .map((account) => {
        const entries = ledger.filter((e) => e.accountId === account.id).sort((a, b) => (a.date < b.date ? -1 : 1));
        let paid = 0;
        let payouts = 0;
        for (const e of entries) {
          const v = toDisplay(e.amount, e.currency, settings);
          if (e.kind === 'payout') payouts += v;
          else paid += v;
        }
        return { account, entries, paid, payouts, net: payouts - paid };
      })
      .sort((a, b) => (a.account.dateBought < b.account.dateBought ? 1 : -1));
  }, [accounts, ledger, settings]);

  if (!accounts || !ledger) return <div className="h-[70vh]" />;

  const paid = rows.reduce((a, r) => a + r.paid, 0);
  const withdrawn = rows.reduce((a, r) => a + r.payouts, 0);
  const net = withdrawn - paid;
  const total = paid + withdrawn || 1;
  const cur = settings.currency;

  const bought = rows.length;
  const passed = rows.filter((r) => r.account.reached !== 'evaluation').length;
  const blown = rows.filter((r) => r.account.status === 'blown').length;
  const funded = rows.filter((r) => r.account.status === 'funded').length;
  const paidOut = rows.filter((r) => r.payouts > 0).length;

  return (
    <div className="px-[var(--g)] pb-24">
      {/* Three numbers */}
      <div className="grid grid-cols-1 items-end gap-y-8 px-3 pb-8 pt-12 md:grid-cols-[1fr_1fr_1.5fr] md:pt-16">
        <Big label="Paid" value={fmtMoney(paid, cur)} sub="Evaluations, resets, activations" />
        <Big label="Withdrawn" value={fmtMoney(withdrawn, cur)} sub="Payouts received" />
        <Big label="Net" value={fmtMoney(net, cur, { sign: true })} sub={net >= 0 ? 'Taken more than paid.' : 'Paid more than taken.'} large tone={net >= 0 ? 'pos' : 'neg'} />
      </div>

      {/* Balance bar */}
      <div className="px-3 pb-12">
        <div className="relative flex h-[3px] w-full overflow-hidden rounded-full bg-[#141414]">
          <motion.div className="h-full bg-[#5A5A5A]" initial={{ width: 0 }} animate={{ width: `${(paid / total) * 100}%` }} transition={{ duration: 1.1, ease, delay: 0.4 }} />
          <motion.div
            className="h-full bg-fg shadow-[0_0_10px_rgba(255,255,255,0.6)]"
            initial={{ width: 0 }}
            animate={{ width: `${(withdrawn / total) * 100}%` }}
            transition={{ duration: 1.1, ease, delay: 0.6 }}
          />
        </div>
        <div className="num mt-2.5 flex justify-between text-[11px] text-faint">
          <span>Paid {Math.round((paid / total) * 100)}%</span>
          <span>Withdrawn {Math.round((withdrawn / total) * 100)}%</span>
        </div>
      </div>

      {/* Quick add */}
      <QuickAdd currency={cur} />

      {/* Ledger */}
      <div className="overflow-x-auto">
        <div className="min-w-[860px]">
          <div className="grid grid-cols-[minmax(140px,1.4fr)_70px_110px_100px_130px_100px_110px_minmax(190px,1.2fr)] gap-x-3 border-b border-hair px-3 pb-3 pt-10">
            {['Firm', 'Size', 'Bought', 'Paid', 'Status', 'Payouts', 'Net', ''].map((h, i) => (
              <span key={i} className={`label ${[3, 5, 6].includes(i) ? 'text-right' : ''}`}>
                {h}
              </span>
            ))}
          </div>
          {rows.map((r) => (
            <LedgerRow key={r.account.id} row={r} settings={settings} />
          ))}
          {!rows.length && <p className="px-3 py-10 text-[13px] text-faint">No accounts yet. Add the first one above.</p>}
        </div>
      </div>

      {/* Tally */}
      <p className="num px-3 pt-8 text-[13px] text-muted">
        {bought} bought · {passed} passed · {blown} blown · {funded} funded · {paidOut} paid out
      </p>
      <p className="px-3 pt-2 text-[11px] text-faint">
        Amounts shown in {cur}
        {cur === 'GBP' ? ` · USD converted at ${settings.usdToGbp}` : ` · GBP converted at ${(1 / settings.usdToGbp).toFixed(4)}`} (change in Settings).
      </p>
    </div>
  );
}

function Big({ label, value, sub, large, tone }: { label: string; value: string; sub: string; large?: boolean; tone?: 'pos' | 'neg' }) {
  return (
    <div>
      <p className="label mb-3">{label}</p>
      <p
        className={`num whitespace-nowrap font-extralight leading-[0.9] tracking-tightest ${tone === 'neg' ? 'text-neg' : tone === 'pos' ? 'text-pos' : 'text-fg'}`}
        style={{ fontSize: large ? 'clamp(52px, 7.5vw, 124px)' : 'clamp(34px, 4vw, 64px)' }}
      >
        {value}
      </p>
      <p className="mt-3 text-[12px] text-muted">{sub}</p>
    </div>
  );
}

function QuickAdd({ currency }: { currency: Currency }) {
  const [firm, setFirm] = useState('');
  const [size, setSize] = useState('');
  const [cost, setCost] = useState('');
  const [cur, setCur] = useState<Currency>(currency);
  const [date, setDate] = useState(todayISO());
  const [err, setErr] = useState('');
  const firms = useLiveQuery(async () => [...new Set((await db.accounts.toArray()).map((a) => a.firm))].sort(), []) ?? [];

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const c = parseFloat(cost);
    const s = parseSize(size);
    if (!firm.trim()) return setErr('Firm required.');
    if (!Number.isFinite(c) || c < 0) return setErr('Cost must be a number.');
    setErr('');
    await db.transaction('rw', db.accounts, db.ledger, async () => {
      const id = await db.accounts.add({ firm: firm.trim(), size: s, dateBought: date, status: 'evaluation', reached: 'evaluation', createdAt: Date.now() });
      await db.ledger.add({ accountId: id, kind: 'purchase', amount: c, currency: cur, date });
    });
    setFirm('');
    setSize('');
    setCost('');
  };

  return (
    <form onSubmit={add} className="border-y border-hair px-3 py-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="label mr-2">Quick add</span>
        <input className="field w-[170px]" placeholder="Firm" list="lucius-firms" value={firm} onChange={(e) => setFirm(e.target.value)} />
        <datalist id="lucius-firms">
          {firms.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <input className="field num w-[96px]" placeholder="Size (100k)" value={size} onChange={(e) => setSize(e.target.value)} />
        <input className="field num w-[90px] text-right" placeholder="Cost" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
        <CurrencyToggle value={cur} onChange={setCur} />
        <input type="date" className="field num w-[150px]" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn-solid" type="submit">
          + Add
        </button>
        <span className="text-[11.5px] text-neg">{err}</span>
      </div>
    </form>
  );
}

function parseSize(s: string): number {
  const m = /^\s*([\d.,]+)\s*([kKmM]?)\s*$/.exec(s);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(/,/g, ''));
  return Math.round(n * (m[2].toLowerCase() === 'k' ? 1000 : m[2].toLowerCase() === 'm' ? 1_000_000 : 1));
}

function CurrencyToggle({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <div className="inline-flex rounded-[4px] bg-field p-0.5 ring-1 ring-inset ring-[#2A2A2A]">
      {(['GBP', 'USD'] as Currency[]).map((c) => (
        <button
          type="button"
          key={c}
          onClick={() => onChange(c)}
          className={`rounded-[3px] px-2 py-[3px] text-[11.5px] transition-colors duration-300 ${value === c ? 'bg-fg text-ink' : 'text-muted hover:text-fg'}`}
        >
          {c === 'GBP' ? '£' : '$'}
        </button>
      ))}
    </div>
  );
}

function LedgerRow({ row, settings }: { row: Row; settings: Settings }) {
  const { account: a } = row;
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<null | 'cost' | 'payout'>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const cur = settings.currency;

  const setStatus = async (status: AccountStatus) => {
    const rank = { evaluation: 0, passed: 1, funded: 2 } as const;
    let reached = a.reached;
    if (status === 'passed' && rank[reached] < 1) reached = 'passed';
    if (status === 'funded') reached = 'funded';
    if (status === 'evaluation') reached = 'evaluation';
    await db.accounts.update(a.id!, { status, reached });
  };

  return (
    <div className="border-b border-[#151515]">
      <div className="group grid grid-cols-[minmax(140px,1.4fr)_70px_110px_100px_130px_100px_110px_minmax(190px,1.2fr)] items-center gap-x-3 px-3 py-3 text-[13px] transition-colors duration-500 hover:bg-[#101010]">
        <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 truncate text-left text-fg">
          <span className={`text-[10px] text-faint transition-transform duration-500 ${open ? 'rotate-90' : ''}`}>▸</span>
          <span className="truncate">{a.firm}</span>
        </button>
        <span className="num text-muted">{fmtSize(a.size)}</span>
        <span className="num text-muted">{fmtDate(a.dateBought)}</span>
        <span className="num text-right text-muted">{fmtMoney(row.paid, cur)}</span>
        <select
          value={a.status}
          onChange={(e) => setStatus(e.target.value as AccountStatus)}
          className={`w-full cursor-pointer appearance-none bg-transparent text-[13px] outline-none ${a.status === 'blown' ? 'text-neg' : a.status === 'funded' ? 'text-fg' : 'text-muted'}`}
        >
          {(Object.keys(STATUS_LABEL) as AccountStatus[]).map((s) => (
            <option key={s} value={s} className="bg-[#111]">
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <span className="num text-right text-fg/90">{row.payouts ? fmtMoney(row.payouts, cur) : '—'}</span>
        <span className={`num text-right ${row.net >= 0 ? 'text-pos' : 'text-neg'}`}>{fmtMoney(row.net, cur, { sign: true })}</span>
        <span className="flex justify-end gap-1">
          <button className="btn-ghost px-1.5 py-0.5 text-[11.5px]" onClick={() => (setOpen(true), setForm('cost'))}>
            + Add cost
          </button>
          <button className="btn-ghost px-1.5 py-0.5 text-[11.5px]" onClick={() => (setOpen(true), setForm('payout'))}>
            + Add payout
          </button>
        </span>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.55, ease }} className="overflow-hidden">
            <div className="ml-7 mr-3 border-l border-hair pb-5 pl-5 pt-1">
              {row.entries.map((e) => (
                <div key={e.id} className="group/entry grid grid-cols-[110px_110px_120px_1fr_60px] items-center py-1.5 text-[12.5px]">
                  <span className="num text-muted">{fmtDate(e.date)}</span>
                  <span className="capitalize text-muted">{e.kind}</span>
                  <span className={`num ${e.kind === 'payout' ? 'text-pos' : 'text-neg'}`}>
                    {e.kind === 'payout' ? '+' : '−'}
                    {fmtMoney(e.amount, e.currency)}
                    {e.currency !== cur && <span className="ml-1.5 text-faint">≈ {fmtMoney(toDisplay(e.amount, e.currency, settings), cur)}</span>}
                  </span>
                  <span className="truncate text-faint">{e.note}</span>
                  <button className="text-right text-[11px] text-faint opacity-0 transition-opacity hover:text-fg group-hover/entry:opacity-100" onClick={() => db.ledger.delete(e.id!)}>
                    Remove
                  </button>
                </div>
              ))}
              {form && <EntryForm kind={form} accountId={a.id!} defaultCurrency={row.entries[0]?.currency ?? cur} onDone={() => setForm(null)} />}
              <div className="mt-3 flex gap-4 text-[11.5px]">
                {!form && (
                  <>
                    <button className="text-muted transition-colors hover:text-fg" onClick={() => setForm('cost')}>
                      + Add cost
                    </button>
                    <button className="text-muted transition-colors hover:text-fg" onClick={() => setForm('payout')}>
                      + Add payout
                    </button>
                  </>
                )}
                <button
                  className={`ml-auto transition-colors hover:text-fg ${confirmDel ? 'text-fg' : 'text-faint'}`}
                  onClick={async () => {
                    if (!confirmDel) {
                      setConfirmDel(true);
                      setTimeout(() => setConfirmDel(false), 3000);
                      return;
                    }
                    await db.transaction('rw', db.accounts, db.ledger, async () => {
                      await db.ledger.where('accountId').equals(a.id!).delete();
                      await db.accounts.delete(a.id!);
                    });
                  }}
                >
                  {confirmDel ? 'Delete account and its entries?' : 'Delete account'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EntryForm({ kind, accountId, defaultCurrency, onDone }: { kind: 'cost' | 'payout'; accountId: number; defaultCurrency: Currency; onDone: () => void }) {
  const [type, setType] = useState<LedgerKind>(kind === 'payout' ? 'payout' : 'reset');
  const [amount, setAmount] = useState('');
  const [cur, setCur] = useState<Currency>(defaultCurrency);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v = parseFloat(amount);
    if (!Number.isFinite(v) || v <= 0) return;
    await db.ledger.add({ accountId, kind: type, amount: v, currency: cur, date, note: note.trim() || undefined });
    onDone();
  };
  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2 rounded-[6px] bg-[#0E0E0E] p-2.5">
      {kind === 'cost' ? (
        <select className="field" value={type} onChange={(e) => setType(e.target.value as LedgerKind)}>
          <option value="reset">Reset</option>
          <option value="activation">Activation fee</option>
          <option value="purchase">Evaluation fee</option>
        </select>
      ) : (
        <span className="px-1 text-[12px] text-fg">Payout</span>
      )}
      <input className="field num w-[100px] text-right" placeholder="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
      <CurrencyToggle value={cur} onChange={setCur} />
      <input type="date" className="field num w-[150px]" value={date} onChange={(e) => setDate(e.target.value)} />
      <input className="field w-[160px]" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn-solid" type="submit">
        Save
      </button>
      <button className="btn-ghost" type="button" onClick={onDone}>
        Cancel
      </button>
    </form>
  );
}

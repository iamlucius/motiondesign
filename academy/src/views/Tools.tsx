import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';

/* ----------------------------------------------------------------------------
 * Small shared pieces
 * ------------------------------------------------------------------------- */

const fmtMoney = (v: number) => (Number.isFinite(v) ? v.toLocaleString('en-GB', { maximumFractionDigits: v < 100 ? 2 : 0 }) : '—');
const fmtPct = (v: number, digits = 1) => (Number.isFinite(v) ? `${v.toFixed(digits).replace(/\.0+$/, '')}%` : '—');

function NumField({ label, value, onChange, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; step?: number; suffix?: string }) {
  const [text, setText] = useState(String(value));
  return (
    <label className="block min-w-0">
      <span className="label mb-2 block text-[9.5px]">{label}</span>
      <span className="relative block">
        <input
          className="field num w-full pr-9"
          inputMode="decimal"
          type="number"
          step={step}
          min={0}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseFloat(e.target.value);
            onChange(Number.isFinite(v) && v >= 0 ? v : 0);
          }}
        />
        {suffix && <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-faint">{suffix}</span>}
      </span>
    </label>
  );
}

function Out({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'accent' | 'fg' }) {
  return (
    <div className="min-w-0">
      <dt className="label mb-2 text-[9.5px]">{label}</dt>
      <dd className={`num font-extralight leading-none tracking-tightest ${tone === 'accent' ? 'text-accent' : 'text-fg'}`} style={{ fontSize: 'clamp(26px, 2.6vw, 38px)' }}>
        {value}
      </dd>
      {sub && <p className="mt-2 text-[11.5px] leading-[1.5] text-faint">{sub}</p>}
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="rounded-[6px] bg-[#0E0E0E] px-5 py-6 md:px-7 md:py-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-medium text-fg">{title}</h3>
        {note && <p className="text-[11.5px] text-faint">{note}</p>}
      </div>
      {children}
    </div>
  );
}

/** A row of small squares: one per losing trade the account can take. */
function LossSquares({ n, max = 40 }: { n: number; max?: number }) {
  const shown = Math.min(n, max);
  return (
    <div className="flex flex-wrap gap-[3px]" aria-label={`${n} losing trades`}>
      {Array.from({ length: shown }, (_, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.015, duration: 0.4 }}
          className="h-[9px] w-[9px] rounded-[1.5px] bg-fg/80"
        />
      ))}
      {n > max && <span className="ml-1 text-[11px] leading-[9px] text-faint">+{n - max}</span>}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Risk management: position size calculator
 * ------------------------------------------------------------------------- */

export function RiskCalculator() {
  const [balance, setBalance] = useState(10000);
  const [riskPct, setRiskPct] = useState(0.5);
  const [stop, setStop] = useState(15);
  const [pipValue, setPipValue] = useState(10);
  const [rr, setRr] = useState(3);

  const risk = (balance * riskPct) / 100;
  const lots = stop > 0 && pipValue > 0 ? risk / (stop * pipValue) : NaN;
  const reward = risk * rr;
  const breakEven = rr > 0 ? 100 / (1 + rr) : NaN;
  const streak = (n: number) => 100 * (1 - Math.pow(1 - riskPct / 100, n));

  return (
    <Panel title="Position size calculator" note="Size = risk ÷ (stop × value per pip)">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <NumField label="Balance" value={balance} onChange={setBalance} step={500} />
        <NumField label="Risk" value={riskPct} onChange={setRiskPct} step={0.25} suffix="%" />
        <NumField label="Stop" value={stop} onChange={setStop} step={1} suffix="pips" />
        <NumField label="Value / pip, 1 lot" value={pipValue} onChange={setPipValue} step={1} />
        <NumField label="Reward : risk" value={rr} onChange={setRr} step={0.5} suffix=": 1" />
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-hair pt-8 md:grid-cols-4">
        <Out label="Risk (1R)" value={fmtMoney(risk)} sub="Lost if the stop is hit" />
        <Out label="Position size" value={Number.isFinite(lots) ? `${lots.toFixed(2)}` : '—'} sub="Lots" tone="accent" />
        <Out label={`Target (${rr}R)`} value={fmtMoney(reward)} sub="Made if the target is hit" />
        <Out label="Break-even win rate" value={fmtPct(breakEven)} sub="Before spread and commission" />
      </dl>
      <div className="mt-8 grid grid-cols-1 gap-3 border-t border-hair pt-6 sm:grid-cols-3">
        {[5, 10, 15].map((n) => (
          <p key={n} className="text-[12.5px] text-muted">
            <span className="num text-fg">{n}</span> losses in a row: <span className="num text-fg">−{fmtPct(streak(n))}</span>
          </p>
        ))}
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
 * Getting funded: evaluation planner
 * ------------------------------------------------------------------------- */

export function FundingPlanner() {
  const [size, setSize] = useState(100000);
  const [target, setTarget] = useState(8);
  const [daily, setDaily] = useState(5);
  const [maxDd, setMaxDd] = useState(10);
  const [riskPct, setRiskPct] = useState(0.5);
  const [rr, setRr] = useState(2);

  const perWin = riskPct * rr;
  const winsNeeded = perWin > 0 ? Math.ceil(target / perWin - 1e-9) : NaN;
  const lossesToFail = riskPct > 0 ? Math.floor(maxDd / riskPct + 1e-9) : NaN;
  const lossesPerDay = riskPct > 0 ? Math.floor(daily / riskPct + 1e-9) : NaN;
  const myStop = daily / 2;
  const verdict =
    !Number.isFinite(lossesToFail) || riskPct <= 0
      ? 'Enter a risk per trade.'
      : lossesToFail < 10
        ? `Tight: ${lossesToFail} losses in a row reach the drawdown limit. Consider lower risk.`
        : lossesToFail < 15
          ? `Workable: ${lossesToFail} losses in a row reach the drawdown limit.`
          : `Comfortable: it takes ${lossesToFail} losses in a row to reach the drawdown limit.`;

  return (
    <Panel title="Evaluation planner" note="Assumes risk as a % of the starting balance">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <NumField label="Account size" value={size} onChange={setSize} step={5000} />
        <NumField label="Profit target" value={target} onChange={setTarget} step={1} suffix="%" />
        <NumField label="Daily loss limit" value={daily} onChange={setDaily} step={0.5} suffix="%" />
        <NumField label="Max drawdown" value={maxDd} onChange={setMaxDd} step={1} suffix="%" />
        <NumField label="Risk per trade" value={riskPct} onChange={setRiskPct} step={0.25} suffix="%" />
        <NumField label="Avg reward : risk" value={rr} onChange={setRr} step={0.5} suffix=": 1" />
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-hair pt-8 md:grid-cols-4">
        <Out label="Target" value={fmtMoney((size * target) / 100)} sub={`+${fmtPct(target)} of ${fmtMoney(size)}`} />
        <Out label="Net wins needed" value={Number.isFinite(winsNeeded) ? String(winsNeeded) : '—'} sub={`Each win +${fmtPct(perWin, 2)}`} tone="accent" />
        <Out label="Losses to fail" value={Number.isFinite(lossesToFail) ? String(lossesToFail) : '—'} sub="In a row, to the max drawdown" />
        <Out label="Your daily stop" value={fmtMoney((size * myStop) / 100)} sub={`Half the limit: −${fmtPct(myStop)}, about ${Number.isFinite(lossesPerDay) ? Math.max(1, Math.floor(lossesPerDay / 2)) : '—'} losses`} />
      </dl>
      <div className="mt-8 border-t border-hair pt-6">
        <p className="label mb-3 text-[9.5px]">Drawdown, in losing trades</p>
        {Number.isFinite(lossesToFail) && lossesToFail > 0 && <LossSquares key={lossesToFail} n={lossesToFail} />}
        <p className="mt-4 text-[12.5px] text-muted">{verdict}</p>
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
 * Reference tables
 * ------------------------------------------------------------------------- */

function Table({ title, note, head, rows }: { title: string; note?: string; head: string[]; rows: string[][] }) {
  return (
    <Panel title={title} note={note}>
      <div className="grid grid-cols-[1.1fr_1fr] gap-x-4 border-b border-hair pb-3 md:grid-cols-[1.1fr_0.8fr_1.6fr]">
        {head.map((h, i) => (
          <span key={h} className={`label text-[9.5px] text-faint ${i === 2 ? 'hidden md:block' : ''}`}>
            {h}
          </span>
        ))}
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r[0]} className="grid grid-cols-[1.1fr_1fr] gap-x-4 border-b border-[#151515] py-4 md:grid-cols-[1.1fr_0.8fr_1.6fr] md:items-baseline">
            <span className="num text-[15px] text-fg">{r[0]}</span>
            <span className="text-[13px] text-fg/80">{r[1]}</span>
            <span className="col-span-2 mt-1 text-[12.5px] text-muted md:col-span-1 md:mt-0">{r[2]}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function PairsTable() {
  return (
    <Table
      title="Common pairings"
      note="Correlations drift. Check them; don’t assume them."
      head={['Markets', 'Relationship', 'How to compare']}
      rows={[
        ['EURUSD · GBPUSD', 'Positive', 'Highs with highs, lows with lows. The classic SMT pair on the majors.'],
        ['EURUSD · DXY', 'Inverse', 'A EURUSD high against a DXY low, and the reverse.'],
        ['ES · NQ · YM', 'Positive', 'S&P 500, Nasdaq and Dow futures. Look for the one that fails to confirm.'],
        ['XAUUSD · DXY', 'Often inverse', 'Gold tends to weaken as the dollar strengthens, but not always.'],
        ['AUDUSD · NZDUSD', 'Positive', 'Closely linked commodity currencies.'],
      ]}
    />
  );
}

export function StacksTable() {
  return (
    <Table
      title="Timeframe stacks"
      note="Pick one stack and keep it."
      head={['Style', 'Bias → area → trigger', 'Typical hold']}
      rows={[
        ['Swing', 'Weekly → Daily → 4H', 'Days to weeks. Fewer, larger moves.'],
        ['Day trade', 'Daily → 1H → 5m', 'Hours, inside one session.'],
        ['Intraday', '4H → 15m → 1m', 'Minutes to an hour. Tight stops, precise timing.'],
      ]}
    />
  );
}

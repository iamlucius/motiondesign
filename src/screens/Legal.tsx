import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Monogram } from '../components/Monogram';

/**
 * Legal pages for the sold build: /legal/terms, /legal/privacy,
 * /legal/disclaimer, /legal/refunds.
 *
 * ⚠️ These are starting drafts written for a one-time-fee, local-first web
 * app sold through a merchant of record (e.g. Lemon Squeezy), under the law
 * of England & Wales. They are NOT legal advice. Have them reviewed before
 * launch, then set VITE_LEGAL_REVIEWED=true to hide the draft banner.
 * Business details come from VITE_BUSINESS_NAME / VITE_CONTACT_EMAIL.
 */

export type LegalDoc = 'terms' | 'privacy' | 'disclaimer' | 'refunds';
export const LEGAL_DOCS: { id: LegalDoc; title: string }[] = [
  { id: 'terms', title: 'Licence & Terms' },
  { id: 'privacy', title: 'Privacy' },
  { id: 'refunds', title: 'Refunds' },
  { id: 'disclaimer', title: 'Disclaimer' },
];

export const legalHref = (doc: LegalDoc) => `/legal/${doc}`;

const env = import.meta.env;
const PRODUCT = env.VITE_PRODUCT_NAME || 'Lucius';
const BUSINESS = env.VITE_BUSINESS_NAME || '[Your business name]';
const EMAIL = env.VITE_CONTACT_EMAIL || '[contact@yourdomain.com]';
const UPDATED = env.VITE_LEGAL_UPDATED || '[date]';
const REVIEWED = env.VITE_LEGAL_REVIEWED === 'true';
const SELLER = 'our payment provider (the “Reseller”, currently Lemon Squeezy), which acts as merchant of record';

export function Legal({ doc }: { doc: LegalDoc }) {
  const meta = LEGAL_DOCS.find((d) => d.id === doc) ?? LEGAL_DOCS[0];
  return (
    <main className="min-h-screen bg-ink text-fg">
      <header className="flex h-14 items-center justify-between border-b border-hair px-6 md:px-10">
        <a href="/" className="flex items-center gap-3">
          <Monogram size={22} letter={PRODUCT} className="text-fg" />
          <span className="label text-fg">{PRODUCT}</span>
        </a>
        <nav className="flex flex-wrap gap-1">
          {LEGAL_DOCS.map((d) => (
            <a key={d.id} href={legalHref(d.id)} className={`btn-ghost text-[11.5px] ${d.id === meta.id ? 'text-fg' : ''}`}>
              {d.title}
            </a>
          ))}
        </nav>
      </header>
      {!REVIEWED && (
        <div className="border-b border-hair bg-[#111] px-6 py-2.5 text-center text-[11.5px] text-muted md:px-10">
          Draft — these terms have not yet been reviewed by a legal professional.
        </div>
      )}
      <motion.article
        className="mx-auto max-w-[720px] px-6 pb-24 pt-14 md:px-10"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="label mb-3">{PRODUCT}</p>
        <h1 className="font-serif font-light italic leading-none text-fg" style={{ fontSize: 'clamp(40px, 6vw, 64px)' }}>
          {meta.title}
        </h1>
        <p className="mt-4 text-[12px] text-faint">Last updated {UPDATED}</p>
        <div className="legal mt-10 space-y-5 text-[14px] leading-[1.75] text-[#BDBDBD]">{BODIES[meta.id]}</div>
      </motion.article>
    </main>
  );
}

const H = ({ children }: { children: ReactNode }) => <h2 className="pt-6 text-[17px] font-medium text-fg">{children}</h2>;
const P = ({ children }: { children: ReactNode }) => <p>{children}</p>;
const UL = ({ children }: { children: ReactNode }) => <ul className="list-disc space-y-2 pl-5 marker:text-[#4A4A4A]">{children}</ul>;

const BODIES: Record<LegalDoc, ReactNode> = {
  terms: (
    <>
      <P>
        These terms govern your purchase and use of {PRODUCT} (the “App”), a trading journal that runs in your web browser, provided by {BUSINESS} (“we”, “us”).
        By buying a licence or using the App you agree to them. If you buy as a consumer, nothing here affects your statutory rights.
      </P>
      <H>1. Purchase</H>
      <P>
        Licences are sold by {SELLER}. The Reseller processes your payment, charges any applicable taxes and issues your receipt and licence key. Its own terms
        apply to the transaction.
      </P>
      <H>2. Your licence</H>
      <UL>
        <li>A one-time payment gives you a personal, non-exclusive, non-transferable licence to use the App for as long as we make it available.</li>
        <li>Each key may be activated on the number of devices or browsers stated at purchase. You can free a slot from Settings → Licence.</li>
        <li>
          You may not share, resell or publish your key, copy or redistribute the App, or attempt to bypass its licensing. Breaching this licence ends it.
        </li>
        <li>Updates to the current major version are included at no extra cost. Future major versions may be sold separately.</li>
      </UL>
      <H>3. Your data</H>
      <P>
        Your journal (trades, models, accounts, notes and images) is stored only in your browser on your device. We never receive it and cannot recover it. You
        are responsible for keeping backups using Settings → Data → Export. Clearing your browser’s site data, changing browser or device, or uninstalling the
        browser may delete it.
      </P>
      <H>4. Availability</H>
      <P>
        The App is delivered from our website. We aim to keep it available but don’t guarantee uninterrupted access. If we ever stop offering it, we will give
        reasonable notice so you can export your data.
      </P>
      <H>5. Not financial advice</H>
      <P>
        The App is a record-keeping tool. It does not give investment, financial or trading advice, and nothing in it is a recommendation. See the Disclaimer.
      </P>
      <H>6. Liability</H>
      <P>
        The App is provided with reasonable care and skill. To the extent permitted by law, we are not liable for trading losses, lost profits or loss of data,
        and our total liability to you is limited to the price you paid for your licence. Nothing in these terms limits liability that cannot be limited by law,
        including for death or personal injury caused by negligence, or fraud.
      </P>
      <H>7. Changes</H>
      <P>We may update these terms. The version in force when you buy applies to that purchase; material changes will be shown in the App.</P>
      <H>8. Law</H>
      <P>
        These terms are governed by the law of England and Wales. If you are a consumer elsewhere in the UK or EU you also keep the protection of your local
        mandatory laws. Contact: {EMAIL}.
      </P>
    </>
  ),
  privacy: (
    <>
      <P>
        {PRODUCT} is built so that your trading journal stays private. This notice explains the little personal data that is processed, by whom, and why.
        Controller: {BUSINESS}, {EMAIL}.
      </P>
      <H>What stays on your device</H>
      <P>
        Everything you enter (trades, models, accounts, payouts, notes, images and settings) is stored in your browser’s local storage (IndexedDB and
        localStorage) on your device. It is not sent to us or anyone else, and we cannot see it. You can export or erase it at any time in Settings → Data.
      </P>
      <H>Purchases</H>
      <P>
        When you buy a licence, your payment is handled by {SELLER}. The Reseller is the controller of your payment and billing data (name, email, billing
        address, payment details, tax information). We receive order details from them (such as your name, email and order number) to provide the licence and
        support. See the Reseller’s privacy policy.
      </P>
      <H>Licence activation</H>
      <P>
        When you activate, validate (about once a week) or deactivate your licence, the App sends your licence key and a device label (for example “Chrome on
        macOS · 2026-12-01”) to the Reseller’s licence service, via our website. This is necessary to perform our contract with you. Our website host processes
        standard technical data (such as IP address) to deliver the App.
      </P>
      <H>No tracking</H>
      <P>The App uses no analytics, advertising or tracking cookies. Local storage is used only to make the App work and remember your preferences.</P>
      <H>Retention and your rights</H>
      <P>
        We keep order records for as long as required for tax and accounting purposes. You have rights to access, correct, erase, restrict or object to
        processing of your personal data, and to complain to the UK Information Commissioner’s Office (ico.org.uk). Contact us at {EMAIL}.
      </P>
    </>
  ),
  refunds: (
    <>
      <P>We want you to be happy with {PRODUCT}. You can try the full demo, with sample data, before buying.</P>
      <H>Your right to cancel</H>
      <P>
        The App is digital content supplied immediately. Under the UK Consumer Contracts Regulations, when you ask for access straight away and acknowledge
        that you lose your 14-day right to cancel once supply begins, that right ends when you activate your licence.
      </P>
      <H>Our goodwill guarantee</H>
      <P>
        Even so, if the App doesn’t work for you, email {EMAIL} within [14] days of purchase with your order number and we will refund you in full. Refunds are
        processed by the Reseller to your original payment method, and the licence key is then disabled.
      </P>
      <H>Faulty content</H>
      <P>If the App is faulty, your statutory rights to a repair, replacement or refund are not affected.</P>
    </>
  ),
  disclaimer: (
    <>
      <P>
        {PRODUCT} is a journal for recording and reviewing your own trades. It is not investment, financial, tax or trading advice, and {BUSINESS} is not
        authorised or regulated by the Financial Conduct Authority or any other regulator to give such advice.
      </P>
      <P>
        Trading leveraged products such as forex, CFDs, futures and options carries a high risk of losing money rapidly and is not suitable for everyone. Past
        performance, including the statistics, equity curves and calendars shown in the App, is not a reliable indicator of future results.
      </P>
      <P>
        Figures in the App are calculated from the data you enter and from the manual exchange rates you set. They may be incomplete or inaccurate; always rely
        on your broker’s or prop firm’s official statements.
      </P>
      <P>Any trading models, rules or examples shown, including the sample data, are illustrations only, not recommendations.</P>
    </>
  ),
};

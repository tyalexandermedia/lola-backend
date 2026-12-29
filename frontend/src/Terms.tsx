/**
 * /terms: what an owner agrees to on /checkout, in plain words.
 *
 * DRAFT until Ty approves it. Everything here repeats what the site already
 * says (lib/pricing.ts, PRICING_QA) except the refund rule and the billing
 * dates, which are new and exist because an owner can now pay before the plan
 * is written.
 */
import { MONTHLY, SETUP, SPLIT_DAYS } from './lib/checkoutPlan';
import { FOUNDER } from './lib/lola';
import { useSeo } from './lib/seo';

const SECTIONS: ReadonlyArray<[string, ReadonlyArray<string>]> = [
  ['What you pay', [
    `A one-time setup of $${SETUP}, then $${MONTHLY} a month.`,
    SPLIT_DAYS > 0
      ? `The setup is charged today. The first month is charged ${SPLIT_DAYS} days later, then every month on that date.`
      : 'The setup and the first month are charged today, then every month on that date.',
    'If your site needs more than a simple build, I tell you the price first. You can say no and get a full refund.',
  ]],
  ['Getting your money back', [
    'Within 1 business day of paying, I send you the plan in writing: what I build, your area and what I need from you.',
    "If you don't approve it, or I can't take you on because your trade is taken in your area, I refund everything you paid.",
    'Once you approve the plan, the work starts and the setup is no longer refundable.',
  ]],
  ['How long it runs', [
    'The first 90 days are the minimum. After that it goes month to month.',
    'To cancel, text or email me before your next charge date. I confirm it in writing.',
  ]],
  ['What you own', [
    'The website is yours. If you leave, I hand you the site and the domain.',
    'Your Google profile and your reviews stay in your name the whole time.',
    'The services I run each month, like text-back, review requests, follow-up and updates, stop when you leave.',
  ]],
  ['What I promise, and what I can’t', [
    'I do the work we agree on. If I miss the agreed launch for a reason on my side, I keep working at no extra monthly charge until it’s done.',
    'I can’t promise a number of leads, jobs, sales or a place on Google. That depends on your area, your prices, your reviews and how fast you answer.',
  ]],
  ['Your details', [
    'I use your name, number, email and business details to do this work and to contact you about it. I don’t sell them.',
    'Stripe takes your payment. I never see your card number. My customer system, HighLevel, holds your contact details.',
    'Ask me to delete your details and I will, except records I have to keep for tax.',
  ]],
];

export default function Terms() {
  useSeo({ title: 'Terms | Coach Ty Leads', description: 'What you pay, how to cancel and what you own.', robots: 'noindex' });
  return (
    <main className="mx-auto w-full max-w-[680px] flex-1">
      <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">The terms, in plain words</h1>
      <p className="mt-4 text-[17px] leading-[1.6] text-ink-2">
        These cover the Done-For-You Plan from Coach Ty Leads, run by {FOUNDER.fullName}.
      </p>
      {SECTIONS.map(([title, lines]) => (
        <section key={title} className="mt-9">
          <h2 className="font-display text-[22px] font-bold text-ink">{title}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[16px] leading-[1.6] text-ink-2">
            {lines.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </section>
      ))}
      <p className="mt-9 border-t border-ink/10 pt-6 text-[15px] leading-[1.6] text-ink-3">
        Questions: text {FOUNDER.phoneDisplay} or email {FOUNDER.email}.
      </p>
    </main>
  );
}

/**
 * "What's one job worth to you?" — sits beside the $497 on the homepage.
 *
 * The owner types an average job price and sees how many jobs a month bring in
 * the monthly fee. It compares revenue to the fee, not profit, says setup is
 * separate, and promises no jobs. /pricing has the profit version (BreakEven).
 *
 * Client-side only: per docs/PRICING.md, calculator inputs are never stored,
 * logged or sent anywhere.
 */
import { useState } from 'react';

import { PLAN_GROWTH } from './lib/pricing';

const MONTHLY = Number(PLAN_GROWTH.monthly.replace(/[^0-9.]/g, ''));

/** Jobs a month whose price adds up to the monthly fee, or null if unusable. */
export function jobsToCover(input: string, monthly: number = MONTHLY): number | null {
  const price = Number(input.replace(/,/g, ''));
  if (!input.trim() || !Number.isFinite(price) || price < 1) return null;
  return Math.ceil(monthly / price);
}

export default function JobWorth() {
  const [price, setPrice] = useState('');
  const jobs = jobsToCover(price);

  return (
    <div className="rounded-2xl border border-[#262B36] qm-panel p-5 sm:p-6">
      <label htmlFor="job-worth" className="block font-display text-[21px] font-bold leading-[1.2] tracking-[-0.015em] text-[#FFFFFF] sm:text-[24px]">
        What&rsquo;s one job worth to you?
      </label>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#3A4050] bg-[#FFFFFF] px-4 focus-within:border-[#F4D47C]">
        <span aria-hidden className="text-[18px] font-semibold text-[#5B6270]">$</span>
        <input
          id="job-worth"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={9}
          placeholder="Your average job price"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^0-9.,]/g, ''))}
          aria-describedby="job-worth-answer job-worth-note"
          className="min-h-[52px] w-full min-w-0 bg-transparent text-[18px] font-semibold text-[#16171B] outline-none placeholder:text-[16px] placeholder:font-normal placeholder:text-[#6B7280]"
        />
      </div>
      <p id="job-worth-answer" aria-live="polite" className="mt-4 min-h-[56px] text-[17px] leading-[1.5] text-[#C9CED8]">
        {jobs === null ? (
          <>Type a price to see how many jobs a month bring in the {PLAN_GROWTH.monthly}.</>
        ) : (
          <>
            <span className="font-display text-[24px] font-bold text-[#F4D47C]">
              {jobs.toLocaleString('en-US')} {jobs === 1 ? 'job' : 'jobs'} a month
            </span>{' '}
            {jobs === 1 ? 'brings' : 'bring'} in enough to cover the {PLAN_GROWTH.monthly}.
          </>
        )}
      </p>
      <p id="job-worth-note" className="mt-2 text-[13px] leading-[1.5] text-[#9AA2B1]">
        That&rsquo;s what customers pay you, before your costs, not profit. Setup, from {PLAN_GROWTH.oneTime.amount}, is
        separate and paid once. I don&rsquo;t promise a number of jobs.
      </p>
    </div>
  );
}

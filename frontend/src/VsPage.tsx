/// <reference types="vite/client" />
/**
 * Lola vs <Competitor> comparison pages — /vs/:slug.
 *
 * Single templated component, one config per competitor. Adding /vs/podium
 * later = append one entry to COMPETITORS, no new component needed.
 *
 * Design principles (Coach Ty voice: direct, faith-driven, no agency BS):
 *   1. Honest framing. "Pick them if X, pick Lola if Y" — never "they suck".
 *   2. Acknowledge what they do well — credibility beats shilling.
 *   3. Specifics over adjectives. Real prices, real models, real fit cases.
 *   4. Pricing transparency = the moat. Lola's published pricing — plans from
 *      $497/month — visible vs every
 *      competitor's "request a demo" gate.
 *   5. Two CTAs: start the plan (warm leads) + the free Growth Score (cold).
 *
 * Each page emits a FAQPage JSON-LD with switching/comparison questions —
 * targets high-intent organic ("lola vs localiq", "is brightlocal worth it",
 * "alternatives to scorpion", etc.).
 */

import { useEffect } from 'react';
import { useReveal } from './lib/useReveal';
import { SITE_ORIGIN, usePageMeta } from './lib/seo';
import { track } from './analytics';
import { startHref } from './lib/checkout';
import { GUARANTEE, PLAN } from './lib/pricing';

// ── Config types ─────────────────────────────────────────────

interface CompareRow {
  label: string;
  lola: string;
  them: string;
  lolaWin: boolean;   // visual highlight on the Lola cell
}

interface FaqEntry {
  q: string;
  a: string;
}

interface Competitor {
  slug: string;                  // URL slug: /vs/:slug
  name: string;                  // "LocalIQ"
  url: string;                   // canonical homepage for the citation link
  category: string;              // "Local Marketing Platform"
  oneLine: string;               // honest one-line description
  priceRange: string;            // displayed for the at-a-glance table
  metaTitle: string;
  metaDescription: string;
  tldr: {
    pickThemIf: string[];
    pickLolaIf: string[];
  };
  whereTheyWin: string[];        // honest list — what they're great at
  whereLolaWins: string[];       // specifics, not adjectives
  table: CompareRow[];
  faqs: FaqEntry[];
}

// ── COMPETITOR CONFIGS ───────────────────────────────────────
// Source of truth. Add new competitors by appending here.

const LOLA_PRICE = 'published plans from $497/month';
const LOLA_MODEL = 'Done for you, price published';

const LOCALIQ: Competitor = {
  slug: 'localiq',
  name: 'LocalIQ',
  url: 'https://localiq.com',
  category: 'Enterprise local marketing platform (Gannett-owned)',
  oneLine: 'A large-scale digital marketing service used by 1,000s of multi-location franchises and ad-spend-heavy local businesses.',
  priceRange: 'Quote-only (hidden)',
  metaTitle: 'Coach Ty Leads vs LocalIQ — Which Local SEO is Right for You? | Coach Ty Leads',
  metaDescription: 'Honest comparison: LocalIQ\'s quote-only enterprise model vs Coach Ty Leads\' published plans from $497/month — done-for-you local SEO and AI search visibility.',
  tldr: {
    pickThemIf: [
      'You manage 10+ locations and want a full ad-spend partner',
      'Your monthly marketing budget is $5K+ and you want a sales rep on call',
      'You\'re comfortable with a discovery call to learn pricing',
    ],
    pickLolaIf: [
      'You\'re a single-location or small-multi local business',
      'You want to know exactly what you\'ll pay before any call',
      'You want done-for-you local SEO + AI search visibility, not paid ads management',
    ],
  },
  whereTheyWin: [
    'Enormous breadth — SEO, paid search, social, display, and CRM in one vendor',
    'Industry-specific dashboards across legal, healthcare, automotive',
    'Sales + account-manager support layer for ad-spend optimization',
  ],
  whereLolaWins: [
    'Published pricing on the homepage — no demo gate to see what it costs',
    'One person does the work: your website, your Google profile, your reviews and your follow-up',
    'You text Coach Ty directly — no account-manager telephone game',
    'Launch commitment, in writing — most enterprise vendors won\'t put their deliverables on paper',
  ],
  table: [
    { label: 'Pricing',                lola: '$497/month (public)', them: 'Request a quote',          lolaWin: true  },
    { label: 'Done-for-you?',          lola: 'Yes — every stage',                them: 'Yes (enterprise tiers)',   lolaWin: false },
    { label: 'Contract',               lola: '90-day initial term, then month-to-month',          them: 'Typical annual term',      lolaWin: true  },
    { label: 'AI search visibility',   lola: 'Part of the work', them: 'Not a primary offering', lolaWin: true },
    { label: 'Free check',             lola: 'Growth Score, about a minute',  them: 'Website Grader (email-gated, 2 layers)', lolaWin: true },
    { label: 'Guarantee',              lola: 'Launch commitment (in writing)',    them: 'Not published',            lolaWin: true  },
    { label: 'Founder access',         lola: 'Text Coach Ty directly', them: 'Account manager',        lolaWin: true  },
    { label: 'Best for',               lola: '$200K–$2M/yr local service biz',  them: 'Multi-location / enterprise', lolaWin: false },
  ],
  faqs: [
    {
      q: 'Is Coach Ty Leads a real alternative to LocalIQ for a single-location local business?',
      a: 'Yes — and arguably the better fit. LocalIQ\'s strength is multi-location scale and ad-spend management. If you\'re one location running on word of mouth and Google Maps, Coach Ty Leads is built for exactly that: Ty does the work for you, from $497/month.',
    },
    {
      q: 'How does Coach Ty Leads\' pricing compare to LocalIQ\'s?',
      a: 'LocalIQ does not publish pricing — every plan is quote-only behind a sales call. Coach Ty Leads publishes its pricing up front: plans from $497/month, a 90-day initial term, then month-to-month. You can see exactly what you\'ll pay before any conversation.',
    },
    {
      q: 'Can I switch from LocalIQ to Coach Ty Leads?',
      a: "Yes. Most LocalIQ contracts run annually. Ty can start while your term runs out, then take over the rest when it ends. No call required.",
    },
    {
      q: 'Does Coach Ty Leads handle paid ads like LocalIQ?',
      a: 'No. We work on your website, Google profile, reviews and follow-up, not ads. If you need paid Google Local Service Ads, paid social, or display ads managed in the same vendor, LocalIQ is the broader pick. If you run ads with someone else, that\'s fine. We handle the website, Google profile, reviews and follow-up.',
    },
    {
      q: 'What about AI search (ChatGPT, Perplexity, Gemini)?',
      a: 'It\'s part of the work. We set up your website, Google profile and business details so AI tools can read what you do and where, and keep your reviews coming. Nobody can promise an AI recommendation. LocalIQ\'s search SEO is solid but AI-search isn\'t a primary offering today.',
    },
  ],
};

const BRIGHTLOCAL: Competitor = {
  slug: 'brightlocal',
  name: 'BrightLocal',
  url: 'https://www.brightlocal.com',
  category: 'Local SEO software platform (DIY)',
  oneLine: 'A respected local-SEO toolset used by 15,000+ businesses and SEO agencies — you do the work yourself.',
  priceRange: '$39 – $59/mo (software only)',
  metaTitle: 'Coach Ty Leads vs BrightLocal — DIY Tool or Done-for-You? | Coach Ty Leads',
  metaDescription: 'BrightLocal is a great DIY tool ($39–$59/mo). Coach Ty Leads is done-for-you at published pricing from $497/month. Which fits your business? Honest comparison.',
  tldr: {
    pickThemIf: [
      'You have an in-house marketer or SEO agency doing the work',
      'You want rank tracking, citation tools, and review monitoring software',
      'You enjoy SEO and have 4–6 hours a week to manage it',
    ],
    pickLolaIf: [
      'You\'d rather run your business than learn SEO',
      'You want the work done, not a dashboard',
      'You also want your site and profile set up so AI tools can read them',
    ],
  },
  whereTheyWin: [
    'Best-in-class local rank tracker and citation builder tooling',
    'Affordable software pricing ($39/$49/$59) — cheapest entry point in the category',
    'Trusted by SEO agencies for white-label local SEO audits',
  ],
  whereLolaWins: [
    'We do the work. BrightLocal hands you a tool. Coach Ty Leads is the person who does the job.',
    'It covers more than SEO: website, prices online, Google profile, reviews and missed-call texts',
    'Ty does it every month. No 4 hours a week from you.',
    'Launch commitment, in writing — we finish the agreed launch scope; a DIY tool has no delivery to stand behind.',
  ],
  table: [
    { label: 'Pricing',           lola: '$497/month',       them: '$39 / $49 / $59 /mo (software)',  lolaWin: false },
    { label: 'Work done for you?', lola: 'Yes — full execution',          them: 'No — you DIY',                    lolaWin: true  },
    { label: 'Your part of setup', lola: 'Send your services, prices and photos', them: 'Hours of setup + ongoing weekly', lolaWin: true  },
    { label: 'AI search included?', lola: 'Yes, part of the work',            them: 'Not a primary feature',           lolaWin: true  },
    { label: 'Guarantee',         lola: 'Launch commitment (in writing)',   them: 'Free-trial only',                 lolaWin: true  },
    { label: 'Direct founder access', lola: 'Yes — Coach Ty',              them: 'Customer support',                lolaWin: true  },
    { label: 'Best for',          lola: 'Owners who\'d rather operate',    them: 'In-house marketers + agencies',   lolaWin: false },
  ],
  faqs: [
    {
      q: 'Should I use BrightLocal or Coach Ty Leads?',
      a: 'They serve different needs. BrightLocal ($39–$59/mo) is a software tool — you do the SEO work, it gives you the dashboard. With Coach Ty Leads you pay from $497/month and the work gets done for you. If your time is worth more than the price gap, that\'s the better deal. If you have an in-house SEO already, BrightLocal is the better tool.',
    },
    {
      q: 'Is BrightLocal worth it for a small business owner?',
      a: 'Honest answer: only if you\'re going to actually use it. Running local SEO takes hours a week, and it\'s easy to buy the software and never open it. If that\'s likely you, save the time and go done-for-you.',
    },
    {
      q: 'Can I use BrightLocal alongside Coach Ty Leads?',
      a: 'Yes. If you already track things in BrightLocal, keep it. We do the work either way.',
    },
    {
      q: 'Does BrightLocal track AI search like ChatGPT and Perplexity?',
      a: 'Not as a primary feature today. BrightLocal\'s strength is Google rank tracking, citation building, and review monitoring. We work on how you show up in AI search as part of the monthly work.',
    },
    {
      q: 'Does Coach Ty Leads use software like BrightLocal behind the scenes?',
      a: 'We use software and AI behind the scenes to get the work done. You never have to log in to it or learn it. You see the work, and a report each month.',
    },
  ],
};

const SCORPION: Competitor = {
  slug: 'scorpion',
  name: 'Scorpion',
  url: 'https://www.scorpion.co',
  category: 'Enterprise local-services digital agency',
  oneLine: 'A large local-services marketing agency serving home services, legal, and franchise brands at the higher end of the spend curve.',
  priceRange: 'Quote-only (hidden)',
  metaTitle: 'Coach Ty Leads vs Scorpion — Local SEO for Service Businesses | Coach Ty Leads',
  metaDescription: 'Scorpion is a full-stack agency for $3K+/mo accounts. Coach Ty Leads is one person doing the work for you, from $497/month. Which fits your business?',
  tldr: {
    pickThemIf: [
      'Your monthly marketing budget is $3K+ and you want one vendor handling everything',
      'You\'re a large multi-location operator or franchise',
      'You want a full stack: website, paid ads, SEO, CRM, intake software',
    ],
    pickLolaIf: [
      'You want to know your price before booking a call',
      'You want your website, Google profile and follow-up handled, not a media-buying agency',
      'You want a founder on the work, not an account manager',
    ],
  },
  whereTheyWin: [
    'Broad service stack — site builds, paid ads, CRM, intake software in one vendor',
    'Industry-specific tooling for home services / legal / franchise verticals',
    'Long client tenure on multi-year retainers',
  ],
  whereLolaWins: [
    'Public pricing — see exactly what you\'ll pay before scheduling a call',
    '90-day initial term, then month-to-month — Scorpion typically runs annual retainers',
    'Website, prices online, Google profile, reviews and follow-up, all handled by one person',
    'Launch commitment, in writing',
    'You text Coach Ty directly. No agency layer between you and the work',
  ],
  table: [
    { label: 'Pricing',                 lola: '$497/month (public)', them: 'Quote-only, typically $3K+/mo',   lolaWin: true  },
    { label: 'Contract',                lola: '90-day initial term, then month-to-month',           them: 'Typically annual',                lolaWin: true  },
    { label: 'Done-for-you?',           lola: 'Yes',                              them: 'Yes',                             lolaWin: false },
    { label: 'AI search visibility',    lola: 'Part of the work',                 them: 'Not a primary offering',          lolaWin: true  },
    { label: 'Service scope',           lola: 'Site, Google, reviews, follow-up',  them: 'Full stack (site, ads, CRM, intake)', lolaWin: false },
    { label: 'Founder access',          lola: 'Direct — Coach Ty',                them: 'Account manager',                 lolaWin: true  },
    { label: 'Guarantee',               lola: 'Launch commitment (in writing)',     them: 'Not published',                   lolaWin: true  },
    { label: 'Best for',                lola: '$200K–$2M/yr local service biz',   them: 'Multi-location, large operators', lolaWin: false },
  ],
  faqs: [
    {
      q: 'Is Coach Ty Leads a real alternative to Scorpion?',
      a: 'For most independent local service businesses, yes. Scorpion is built for larger operators with $3K+/mo budgets who want a full-stack media buying + SEO + CRM partner. Coach Ty Leads is one person who builds your website, runs your Google profile and handles your follow-up from $497/month, on a 90-day initial term, then month-to-month.',
    },
    {
      q: 'Is Scorpion really $3K+ per month?',
      a: 'Their pricing isn\'t published, but reported engagements consistently run in that range for full-service work. Coach Ty Leads publishes its pricing up front — from $497/month — so you can decide before any call.',
    },
    {
      q: 'Can I move from Scorpion to Coach Ty Leads mid-contract?',
      a: "Most Scorpion contracts are annual. Ty can start while your term runs out, then take over the rest when it ends. No call required.",
    },
    {
      q: 'Does Coach Ty Leads do website builds or paid ads like Scorpion?',
      a: 'Websites yes, paid ads no. Your website is built as part of the plan, or we work on the one you have. If you need ads bought for you too, Scorpion fits better, or run ads with a specialist and let us handle the rest.',
    },
    {
      q: 'What\'s the difference in AI search?',
      a: 'It\'s part of the work here: your website, profile and business details get set up so AI tools can read them. Nobody can promise an AI recommendation. Scorpion\'s SEO is solid but AI-search isn\'t a primary offering today.',
    },
  ],
};

const PODIUM: Competitor = {
  slug: 'podium',
  name: 'Podium',
  url: 'https://www.podium.com',
  category: 'Local lead-capture + AI messaging platform',
  oneLine: 'A leading messaging + reviews platform used by 100,000+ local businesses to capture leads from website chat, SMS, and Google reviews.',
  priceRange: '$399 – $799+/mo (software)',
  metaTitle: 'Coach Ty Leads vs Podium — Lead Capture or Lead Generation? | Coach Ty Leads',
  metaDescription: 'Podium is software for the leads you already get. Coach Ty Leads is done-for-you work to help new customers find you, from $497/month. Honest comparison.',
  tldr: {
    pickThemIf: [
      'You already get a lot of inbound web/SMS traffic and need to convert it faster',
      'You want AI-powered chat + payments + reviews software in one tool',
      'You have someone who can manage the inbox and respond quickly',
    ],
    pickLolaIf: [
      'You need MORE leads, not better conversion of existing ones',
      'You want to be found on Google + recommended in ChatGPT/Perplexity/Gemini',
      'You want the work done for you, not another inbox to manage',
    ],
  },
  whereTheyWin: [
    'Best-in-class AI chat + SMS messaging that converts site visitors to leads',
    'Tight integration with Google Reviews + payments — one tool for the full conversion funnel',
    'Built-in marketing automation for review requests and follow-up',
  ],
  whereLolaWins: [
    "Ty works on getting you found. Podium works on people who already found you",
    'Website, prices online, Google profile and reviews are all in the plan',
    'Someone does the work for you. It isn\'t a tool you have to operate',
    'Transparent, published pricing from $497/month — vs Podium\'s $399+ software plus setup costs',
  ],
  table: [
    { label: 'Pricing',          lola: '$497/month (public)', them: '$399 – $799+/mo (software)',     lolaWin: true  },
    { label: 'What it does',     lola: 'Gets you found, then follows up', them: 'Converts existing traffic',    lolaWin: false },
    { label: 'Done-for-you?',    lola: 'Yes — full execution',             them: 'No — you operate the platform', lolaWin: true  },
    { label: 'AI search included?', lola: 'Yes, part of the work',             them: 'No — focused on messaging',      lolaWin: true  },
    { label: 'Lead capture chat', lola: 'Not included',                    them: 'Yes — best in class',           lolaWin: false },
    { label: 'Guarantee',        lola: 'Launch commitment (in writing)',     them: 'Trial-based',                   lolaWin: true  },
    { label: 'Founder access',   lola: 'Direct — Coach Ty',                them: 'Customer success team',         lolaWin: true  },
    { label: 'Best for',         lola: 'Owners who need MORE leads',       them: 'Owners with traffic, need conversion', lolaWin: false },
  ],
  faqs: [
    {
      q: 'Is Podium an alternative to Coach Ty Leads?',
      a: "They solve different problems. Podium is built to convert traffic you already have into leads (chat, SMS, review collection). Coach Ty Leads is a service that works on getting you found in the first place, with missed-call texts and follow-up included. You can use both.",
    },
    {
      q: 'Can I use Coach Ty Leads and Podium together?',
      a: "Yes. Ty works on getting you found, and Podium handles the chat with people who land on your site. If you already pay for Podium, keep it and we'll work around it.",
    },
    {
      q: "I don't have enough website traffic to make Podium worth it — what should I do?",
      a: "Start with getting found. If not enough people reach your site, no chat tool fixes that. Add Podium later if you still need it.",
    },
    {
      q: "Does Coach Ty Leads do AI chat like Podium?",
      a: "No — that's not our focus. We optimize what AI search engines say about you when buyers ask them, not chat on your own site. If you need both, run both.",
    },
    {
      q: "How does Coach Ty Leads' pricing compare to Podium's?",
      a: "Podium starts around $399/mo for the base tier and goes up with seats/features. Podium is software you run. Coach Ty Leads is $497/month plus setup, and the work gets done for you.",
    },
  ],
};

const YEXT: Competitor = {
  slug: 'yext',
  name: 'Yext',
  url: 'https://www.yext.com',
  category: 'Enterprise listings management + Answers platform',
  oneLine: 'A publicly-traded enterprise platform managing business listings across 200+ directories and AI Answers — used by Fortune 500 brands and multi-location operators.',
  priceRange: 'Enterprise — quote-only',
  metaTitle: 'Coach Ty Leads vs Yext — Local Listings + AI Search Compared | Coach Ty Leads',
  metaDescription: 'Yext manages listings at enterprise scale. Coach Ty Leads does the work for one business per trade in each area, from $497/month.',
  tldr: {
    pickThemIf: [
      'You have 50+ locations and need bulk listings management',
      'You\'re an enterprise brand with a marketing team and budget for SaaS+services',
      'You want Yext Answers AI for your own site search',
    ],
    pickLolaIf: [
      'You\'re a single or small-multi local service business',
      'You want done-for-you execution, not another platform license',
      'You want transparent, published pricing from $497/month — not an enterprise contract',
    ],
  },
  whereTheyWin: [
    'Industry-leading listings sync across 200+ directories and aggregators',
    'Yext Answers AI for branded-search on your own site',
    'Enterprise-grade compliance and multi-location workflows',
  ],
  whereLolaWins: [
    'We do the work. Yext is a platform you or your team run',
    "Your website, Google profile, reviews and follow-up are covered. Yext focuses on listings and on-site Answers",
    'Public, transparent pricing — Yext is quote-only enterprise',
    'You text Coach Ty. You don\'t file a ticket',
  ],
  table: [
    { label: 'Pricing',            lola: '$497/month',       them: 'Enterprise quote-only',           lolaWin: true  },
    { label: 'Done-for-you?',      lola: 'Yes',                             them: 'Platform — you operate it',       lolaWin: true  },
    { label: 'Listings coverage',  lola: 'Top 10 to 20, done for you',       them: '200+ directories',                lolaWin: false },
    { label: 'AI search visibility', lola: 'Part of the work',              them: 'Yext Answers (different focus)',   lolaWin: true  },
    { label: 'Contract',           lola: '90-day initial term, then month-to-month',          them: 'Annual enterprise term',          lolaWin: true  },
    { label: 'Guarantee',          lola: 'Launch commitment (in writing)',    them: 'Not published',                   lolaWin: true  },
    { label: 'Best for',           lola: 'Single + small-multi local biz',  them: 'Enterprise + 50+ location brands', lolaWin: false },
  ],
  faqs: [
    {
      q: 'Is Yext overkill for my single-location business?',
      a: "Honest answer: usually yes. Yext is engineered for 50+ locations with central IT. For a single service business, having the work done for you from $497/month fits better, with no platform to run.",
    },
    {
      q: 'Does Coach Ty Leads sync listings to as many directories as Yext?',
      a: "No. Yext pushes to 200+ aggregators; we focus on the 10-20 directories that actually move local rankings (the 80/20). That's a real trade-off — but for most small local businesses, the long tail of obscure directories doesn't move the needle.",
    },
    {
      q: 'Can I switch from Yext to Coach Ty Leads?',
      a: "Yes. Most Yext contracts run annual — we'll help you map the handoff so you don't lose listing coverage. Text me and I'll walk you through it — no call required.",
    },
    {
      q: 'What about Yext Answers vs what Coach Ty Leads does for AI search?',
      a: "Different products. Yext Answers powers branded search on your own website. Our work is on what's outside your site too: your Google profile, listings and reviews, which AI tools read when someone asks for a business like yours.",
    },
    {
      q: 'Is Yext expensive?',
      a: "Yext is quote-only but commonly reported in the $400/mo (base) to $2,000+/mo (enterprise) range per location. Coach Ty Leads publishes its pricing — plans from $497/month — with no per-location fees for single-location businesses.",
    },
  ],
};

const HIBU: Competitor = {
  slug: 'hibu',
  name: 'Hibu',
  url: 'https://www.hibu.com',
  category: 'Full-service local digital marketing agency',
  oneLine: 'A full-service local digital marketing agency offering websites, SEO, paid ads, social, and listings management for small businesses.',
  priceRange: 'Quote-only (typically $300 – $2,500+/mo)',
  metaTitle: 'Coach Ty Leads vs Hibu — Local SEO + AI Visibility Compared | Coach Ty Leads',
  metaDescription: 'Hibu is a full-stack local agency. Coach Ty Leads is one person doing the work for you, from $497/month. Which fits your business?',
  tldr: {
    pickThemIf: [
      'You want one vendor handling website + ads + SEO + social + listings',
      'You don\'t have time to coordinate multiple specialists',
      'You\'re comfortable with quote-only pricing and a sales conversation',
    ],
    pickLolaIf: [
      'You want your website, Google profile and follow-up handled, not a full media stack',
      'You want to see your price before a sales call',
      'You want the person doing the work, not an account manager',
    ],
  },
  whereTheyWin: [
    'One vendor for everything — websites, paid ads, SEO, social, listings under one roof',
    'Established sales + service teams across the US',
    'Mature local-business sales process',
  ],
  whereLolaWins: [
    'Focused on what gets local jobs: website, Google profile, reviews and follow-up',
    'Public, transparent pricing — Hibu is quote-only',
    'Your prices go online, so customers can price the job and pick a day',
    '90-day initial term, then month-to-month — Hibu typically runs annual contracts',
    'Coach Ty answers his own phone — no account manager layer',
  ],
  table: [
    { label: 'Pricing',                 lola: '$497/month (public)', them: 'Quote-only',                     lolaWin: true  },
    { label: 'Contract',                lola: '90-day initial term, then month-to-month',            them: 'Typically annual',                lolaWin: true  },
    { label: 'Service scope',           lola: 'Site, Google, reviews, follow-up',   them: 'Full stack (sites, ads, SEO, social)', lolaWin: false },
    { label: 'AI search visibility',    lola: 'Part of the work',                  them: 'Not a primary offering',          lolaWin: true  },
    { label: 'Guarantee',               lola: 'Launch commitment (in writing)',      them: 'Not published',                   lolaWin: true  },
    { label: 'Founder access',          lola: 'Direct — Coach Ty',                 them: 'Account manager',                 lolaWin: true  },
    { label: 'Best for',                lola: 'Owners who want it handled',     them: 'One-vendor full-stack',           lolaWin: false },
  ],
  faqs: [
    {
      q: 'Is Hibu a good fit for a single-location service business?',
      a: "Depends on what you actually need. If you need a website rebuild, paid ads, SEO, and social all from one shop, Hibu's full-stack model is convenient. If you want one person to handle your website, Google profile, reviews and follow-up at a price you can see, that's us.",
    },
    {
      q: 'How does Coach Ty Leads compare to Hibu on price?',
      a: "Hibu doesn't publish pricing — reported engagements range from ~$300/mo (basic listings) to $2,500+/mo (full stack). Coach Ty Leads publishes its pricing up front: plans from $497/month. You see exactly what you'll pay before any call.",
    },
    {
      q: 'Can I move from Hibu to Coach Ty Leads mid-contract?',
      a: "Most Hibu contracts are annual. Ty can start while your term runs out, then take over the rest when it ends. Text me and we'll plan it. No call required.",
    },
    {
      q: 'Does Coach Ty Leads do paid ads or websites like Hibu?',
      a: "Websites yes, paid ads no. Your website is built as part of the plan, or we work on the one you have. If you want ads too, use a specialist for those and let us handle the rest.",
    },
    {
      q: 'Does Hibu do AI search visibility?',
      a: "Not as a primary offering. Hibu's SEO is traditional Google-focused. Here it's part of the monthly work, though nobody can promise an AI recommendation.",
    },
  ],
};

/**
 * Google Local Service Ads / Google Guaranteed.
 *
 * The odd one out on this page, and deliberately so. Every other entry is a
 * vendor you'd pick INSTEAD of Lola. LSA is Google's own pay-per-lead product,
 * and it is the single thing local contractors ask about most — so the honest
 * answer is "run both", and this page says that plainly rather than pretending
 * an organic product beats paid placement for speed.
 *
 * Saying so costs nothing and earns the search: "are Local Service Ads worth
 * it" and "LSA vs SEO" are high-intent queries from exactly our buyer, and
 * every result ranking for them is written by someone selling one side.
 */
const LSA: Competitor = {
  slug: 'local-service-ads',
  name: 'Google Local Service Ads',
  url: 'https://www.google.com/localservices/',
  category: "Google's pay-per-lead ads + Google Guaranteed badge",
  oneLine:
    "Google's own pay-per-lead placement above the map pack, with the green Google Guaranteed badge after a background and license check.",
  priceRange: 'Pay per lead — varies by trade and market',
  metaTitle: 'Local Service Ads vs SEO — Do You Need Both? | Coach Ty Leads',
  metaDescription:
    "Straight answer on Google Local Service Ads and the Google Guaranteed badge vs organic local SEO: what each one actually buys you, what happens when you stop paying, and why most local contractors should run both. From Coach Ty Leads, Tampa Bay.",
  tldr: {
    pickThemIf: [
      'You need the phone to ring this week, not this quarter',
      'You can carry an ongoing per-lead budget every month',
      'You can pass the background check and hold current license + insurance',
    ],
    pickLolaIf: [
      "You're tired of renting your leads and want visibility you keep",
      'You want to show up in ChatGPT and Google AI answers, where LSA does not appear',
      'You want predictable pricing you can plan around, not a per-lead bill that never ends',
    ],
  },
  whereTheyWin: [
    'Speed — leads can start within days of approval, where SEO takes weeks to compound',
    'The Google Guaranteed badge is real trust, backed by Google, and organic cannot replicate it',
    'Placement sits above the map pack, at the very top of the results page',
    'You only pay for leads, not clicks, so the cost maps cleanly to jobs',
  ],
  whereLolaWins: [
    'The moment you stop paying LSA, the leads stop that day. Your website, profile and reviews stay yours',
    'LSA is an ad slot. It does nothing for your website, your reviews or your follow-up. We do that work for you',
    'Your spend does not scale with each lead — LSA charges per lead and rises with competition',
    'Your website, reviews, and content are assets you own; ad placement is rented',
  ],
  table: [
    { label: 'Cost model', lola: 'Flat monthly — from $497 + one-time setup', them: 'Per lead, ongoing, forever', lolaWin: true },
    { label: 'Speed to first lead', lola: 'Weeks — compounds', them: 'Days once approved', lolaWin: false },
    { label: 'Stops when you stop paying', lola: 'No. What we built stays yours', them: 'Yes, immediately', lolaWin: true },
    { label: 'Trust badge', lola: 'Reviews + real site', them: 'Google Guaranteed ✓', lolaWin: false },
    { label: 'Shows up in AI answers', lola: 'Worked on, never guaranteed', them: 'No', lolaWin: true },
    { label: 'Screening required', lola: 'None', them: 'Background check + license + insurance', lolaWin: false },
    { label: 'Best for', lola: 'Building visibility you keep', them: 'Filling the calendar right now', lolaWin: false },
  ],
  faqs: [
    {
      q: 'Are Google Local Service Ads worth it for a local contractor?',
      a: "Usually yes, if you can carry the budget — LSA puts you above the map pack and the Google Guaranteed badge genuinely converts. The catch is that it is rented: the day you stop paying, the leads stop. It is the fastest way to fill a slow week, and an expensive way to stay visible for years.",
    },
    {
      q: 'Should I run Local Service Ads or SEO?',
      a: "Both, in that order, if cash allows. LSA buys you leads this week while organic is still compounding; organic is what makes you less dependent on it. Anyone who tells you to pick one is selling the one they happen to offer — we sell the organic side and we still tell contractors to run LSA when they need work now.",
    },
    {
      q: 'Do Local Service Ads help me show up in ChatGPT or Google AI answers?',
      a: 'No. LSA is ad placement inside Google Search. When someone asks ChatGPT, Perplexity, or Gemini for a pressure washer in their town, the answer is built from what those models can read about your business — your site, your profile, your reviews. Paid placement does not enter into it. That gap is part of what we work on.',
    },
    {
      q: 'What does Google Guaranteed actually require?',
      a: 'Google verifies your business license and insurance and runs background checks before the badge appears. Requirements vary by trade and state, and the screening is genuinely worth passing — it is one of the few trust signals a customer recognises on sight.',
    },
    {
      q: 'What does an LSA lead cost?',
      a: 'It varies a lot by trade and market, and Google adjusts it with competition — which is why we will not quote you a number we cannot stand behind. Check the current rate for your trade and ZIP in the Local Services dashboard before you budget. The number that matters is cost per lead against your average job value; run your Growth Score and the break-even math on our pricing page uses your real ticket size.',
    },
  ],
};

const COMPETITORS: Record<string, Competitor> = {
  localiq: LOCALIQ,
  brightlocal: BRIGHTLOCAL,
  scorpion: SCORPION,
  podium: PODIUM,
  yext: YEXT,
  hibu: HIBU,
  'local-service-ads': LSA,
};

export function getCompetitorSlugs(): string[] {
  return Object.keys(COMPETITORS);
}

// ── Component ────────────────────────────────────────────────

export default function VsPage({ slug }: { slug: string }) {
  useReveal();
  usePageMeta(`/vs/${slug}`);
  const c = COMPETITORS[slug.toLowerCase()];

  // Inject route-specific FAQPage + BreadcrumbList JSON-LD on mount.
  // Cleaned up on unmount so navigating away doesn't leave stale schema.
  useEffect(() => {
    if (typeof document === 'undefined' || !c) return;
    const url = `${SITE_ORIGIN}/vs/${c.slug}`;
    const blocks: object[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: c.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Compare', item: `${SITE_ORIGIN}/vs` },
          { '@type': 'ListItem', position: 3, name: `Coach Ty Leads vs ${c.name}`, item: url },
        ],
      },
    ];
    const tags = blocks.map((b) => {
      const t = document.createElement('script');
      t.type = 'application/ld+json';
      t.dataset.lola = 'vs';
      t.textContent = JSON.stringify(b);
      document.head.appendChild(t);
      return t;
    });
    // The <title> and description are NOT set here. They come from
    // usePageMeta below, which reads the same PAGE_META table the prerenderer
    // writes into the static HTML.
    //
    // This block used to assign c.metaTitle, which meant the prerendered head
    // and the client-side head disagreed on every /vs page — and the config
    // titles run to 62-78 characters, past the 60-char limit the checker
    // enforces. The checker only reads built HTML, so it could never have
    // caught the client-side value. The metaTitle/metaDescription fields stay
    // on the config as reference copy for now.

    track('vs_page_viewed', { competitor: c.slug });

    return () => {
      tags.forEach((t) => t.parentNode?.removeChild(t));
    };
  }, [c]);

  if (!c) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center py-32 text-center">
        <h2 className="text-2xl font-semibold text-ink">Comparison not found.</h2>
        <p className="mt-3 max-w-md text-base text-ink-3">
          We compare Coach Ty Leads to a short list of direct competitors. Head back to the homepage.
        </p>
        <a href="/" className="mt-8 text-gold underline-offset-2 hover:underline">
          Back to home →
        </a>
      </main>
    );
  }

  const startCtaHref = startHref();

  return (
    <main className="flex flex-1 flex-col">
      {/* ── HERO ───────────────────────────────────────────── */}
      <section className="animate-slide-up relative pt-2 sm:pt-6">
        {/* Ambient aurora — shared premium glow across all page heroes. */}
        <div
          aria-hidden
          className="animate-aurora pointer-events-none absolute left-1/2 top-[-10%] -z-10 h-[600px] w-[min(1000px,124vw)] -translate-x-1/2 blur-[64px]"
          style={{
            background:
              'radial-gradient(38% 50% at 22% 12%, rgba(111,155,255,0.12), transparent 70%), radial-gradient(46% 56% at 82% 6%, rgba(212,175,55,0.20), transparent 70%), radial-gradient(42% 46% at 56% 36%, rgba(165,96,231,0.10), transparent 70%)',
          }}
        />

        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Honest Comparison
        </p>

        <h1
          className="mt-4 font-bold leading-[1.05] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(2.25rem, 5vw, 4rem)' }}
        >
          Coach Ty Leads{' '}
          <span className="bg-gradient-to-br from-gold-hi via-gold-bright to-gold bg-clip-text text-transparent">
            vs {c.name}
          </span>
        </h1>

        <p className="mt-5 max-w-[720px] text-[16px] leading-[1.6] text-ink-2 sm:text-[18px]">
          {c.oneLine} Here&apos;s an honest look at where {c.name} is the right pick — and where
          Coach Ty Leads is the better fit.
        </p>

        <p className="mt-3 text-[12px] text-ink-4">
          No affiliate links · No bashing · Citations below
        </p>
      </section>

      {/* ── 60-SECOND ANSWER (TL;DR) ──────────────────────── */}
      <section className="mt-10 sm:mt-14">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          The 60-second answer
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">
              Pick {c.name} if…
            </p>
            <ul className="mt-3 flex flex-col gap-2.5">
              {c.tldr.pickThemIf.map((row) => (
                <li key={row} className="flex items-start gap-2 text-[14px] leading-[1.5] text-ink-2 sm:text-[15px]">
                  <span aria-hidden className="mt-1 text-ink-3">→</span>
                  <span>{row}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[14px] border border-gold/40 bg-gradient-to-br from-gold/[0.06] via-transparent to-transparent p-5 shadow-[0_0_24px_rgba(212,175,55,0.10)] sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">
              Pick Coach Ty Leads if…
            </p>
            <ul className="mt-3 flex flex-col gap-2.5">
              {c.tldr.pickLolaIf.map((row) => (
                <li key={row} className="flex items-start gap-2 text-[14px] leading-[1.5] text-ink sm:text-[15px]">
                  <span aria-hidden className="mt-1 text-gold">✓</span>
                  <span>{row}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── AT-A-GLANCE TABLE ─────────────────────────────── */}
      <section className="mt-14 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          At a glance
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          The honest compare.
        </h2>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/[0.08]">
          <table className="w-full min-w-[600px] text-left text-[13px] sm:text-[14px]">
            <thead className="bg-white/[0.03] text-[11px] uppercase tracking-[0.14em]">
              <tr>
                <th className="px-4 py-3 text-ink-3 sm:px-5 sm:py-4"></th>
                <th className="border-l-2 border-gold/50 bg-gold/[0.06] px-4 py-3 text-gold sm:px-5 sm:py-4">
                  Coach Ty Leads
                  <span className="block text-[10px] font-normal text-gold/85">{LOLA_PRICE}</span>
                  <span className="block text-[10px] font-normal text-gold/70">{LOLA_MODEL}</span>
                </th>
                <th className="px-4 py-3 text-ink-2 sm:px-5 sm:py-4">
                  {c.name}
                  <span className="block text-[10px] font-normal text-ink-3">{c.priceRange}</span>
                  <span className="block text-[10px] font-normal text-ink-3">{c.category}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {c.table.map((row) => (
                <tr key={row.label}>
                  <td className="px-4 py-3 text-ink-2 sm:px-5 sm:py-4">{row.label}</td>
                  <td className={`border-l-2 ${row.lolaWin ? 'border-gold/50 bg-gold/[0.06] text-ink' : 'border-white/[0.06] text-ink-2'} px-4 py-3 sm:px-5 sm:py-4`}>
                    {row.lola}
                  </td>
                  <td className="px-4 py-3 text-ink-2 sm:px-5 sm:py-4">{row.them}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── WHERE THEY WIN (honest) ───────────────────────── */}
      <section className="mt-14 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Where {c.name} wins
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          Credit where it&apos;s due.
        </h2>
        <ul className="mt-6 flex flex-col gap-3">
          {c.whereTheyWin.map((row) => (
            <li
              key={row}
              className="flex items-start gap-3 rounded-[12px] border border-white/[0.06] bg-white/[0.02] px-5 py-3 text-[14px] leading-[1.55] text-ink-2 sm:text-[15px]"
            >
              <span aria-hidden className="mt-0.5 text-ink-3">→</span>
              <span>{row}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── WHERE LOLA WINS ───────────────────────────────── */}
      <section className="mt-14 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Where Coach Ty Leads wins
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          The specifics — not adjectives.
        </h2>
        <ul className="mt-6 flex flex-col gap-3">
          {c.whereLolaWins.map((row) => (
            <li
              key={row}
              className="flex items-start gap-3 rounded-[12px] border border-gold/25 bg-gold/[0.04] px-5 py-3 text-[14px] leading-[1.55] text-ink sm:text-[15px]"
            >
              <span aria-hidden className="mt-0.5 text-gold">✓</span>
              <span>{row}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── FAQ ───────────────────────────────────────────── */}
      <section className="mt-14 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Switch + compare FAQ
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          Straight answers.
        </h2>

        <div className="mt-6 flex flex-col gap-3">
          {c.faqs.map((f, i) => (
            <details
              key={i}
              className="group rounded-[12px] border border-white/[0.08] bg-white/[0.02] open:border-gold/30 open:bg-white/[0.04]"
              onToggle={(e) => {
                if ((e.currentTarget as HTMLDetailsElement).open) {
                  track('vs_faq_opened', { competitor: c.slug, question: f.q.slice(0, 40) });
                }
              }}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-[15px] font-semibold text-ink sm:p-6 sm:text-[16px] [&::-webkit-details-marker]:hidden">
                <span>{f.q}</span>
                <span aria-hidden className="shrink-0 text-[18px] text-gold transition group-open:rotate-45">+</span>
              </summary>
              <div className="border-t border-white/[0.06] px-5 pb-5 pt-4 text-[14px] leading-[1.65] text-ink-2 sm:px-6 sm:pb-6 sm:text-[15px]">
                {f.a}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* ── DUAL CTA ──────────────────────────────────────── */}
      <section className="mt-14 rounded-3xl border border-gold/40 bg-gradient-to-br from-gold/[0.10] via-gold-deep/[0.05] to-gold/[0.16] p-7 text-center shadow-[0_0_44px_rgba(212,175,55,0.15)] sm:mt-20 sm:p-12">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          The honest move
        </p>
        <h2
          className="mt-4 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.75rem, 4vw, 2.75rem)' }}
        >
          See where you actually stand.
        </h2>
        <p className="mx-auto mt-4 max-w-[560px] text-[15px] leading-[1.55] text-ink-2 sm:text-[16px]">
          Get your free Growth Score and see what needs fixing. If you want it done for you, Ty does
          the work. If {c.name} fits better, go with them.
        </p>
        <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <a
            href={startCtaHref}
            onClick={() => track('vs_cta_clicked', { competitor: c.slug, kind: 'start' })}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left px-7 text-[14px] font-bold uppercase tracking-[0.05em] text-on-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_20px_rgba(212,175,55,0.32)] transition-all hover:bg-right hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_10px_32px_rgba(212,175,55,0.55)] sm:h-16 sm:text-[15px]"
          >
            {PLAN.cta} — {PLAN.price}{PLAN.period} →
          </a>
          <a
            href="/growth-score"
            onClick={() => track('vs_cta_clicked', { competitor: c.slug, kind: 'grader' })}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-[12px] border border-white/[0.15] bg-white/[0.02] px-7 text-[14px] font-semibold uppercase tracking-[0.05em] text-gold transition hover:border-gold/40 hover:bg-gold/[0.06] sm:h-16 sm:text-[15px]"
          >
            Get your free score
          </a>
        </div>
      </section>

      {/* ── DISCLOSURE ────────────────────────────────────── */}
      <section className="mt-10 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 text-[13px] leading-[1.6] text-ink-3 sm:p-6 sm:text-[14px]">
        <p className="font-semibold text-ink">Honest disclosure.</p>
        <p className="mt-2">
          We don&apos;t take affiliate revenue from {c.name} or anyone in this category. We compete
          with them, which is exactly why we want to be fair about where they win.
          {' '}<a href={c.url} target="_blank" rel="noopener noreferrer" className="text-gold underline-offset-2 hover:underline">
            Visit {c.name} ↗
          </a>{' '}— if they&apos;re the better fit, go win with them. If we are, {GUARANTEE.short.toLowerCase()}
        </p>
      </section>

      {/* Footer */}
      <div className="mt-12 pb-10 text-center text-[12px] leading-[1.6] text-ink-4 sm:mt-16">
        <p>Ty Alexander Media · Tampa Bay</p>
        <p className="mt-1">© 2026 · Coach Ty Leads · Tampa Bay</p>
      </div>
    </main>
  );
}

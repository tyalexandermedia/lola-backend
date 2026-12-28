#!/usr/bin/env python3
"""
gen_lp.py — Lola SEO landing-page generator.

Single source of truth for the [service]-seo-[city] landing pages.
Run from the repo root:

    python3 frontend/scripts/gen_lp.py

It (re)generates, idempotently:
  - frontend/public/lp/{service}-seo-{city}.html   (8 services x 6 cities = 48)
  - frontend/public/lp/industries.html             (the hub page)
  - frontend/public/sitemap.xml
  - frontend/vercel.json

Design notes
------------
* Dependency-free: Python stdlib only (json, html, os, pathlib).
* The <style> block is copied VERBATIM from the canonical page
  (local-seo-plumbers-tampa.html) so every page shares the dark-gold aesthetic.
* Copy is varied per SERVICE (H1, intent framing, "what we do" bullets, FAQ)
  and per CITY (neighborhoods, nearby cities) so pages are not thin duplicates.
* Pricing mirrors docs/PRICING.md: a free Growth Score, then the one flagship —
  the Done-For-You Plan ($497/mo + a one-time setup from $497, website built
  in), backed by our launch commitment. Change it there first.
* Primary CTAs point at /pricing (see the plans); a secondary CTA carries the
  free Growth Score with per-page UTM attribution.
"""

import html
import json
import os
from pathlib import Path

# --------------------------------------------------------------------------- #
# Constants / brand facts (single source of truth)
# --------------------------------------------------------------------------- #

# Canonical origin. Mirrors SITE_ORIGIN in src/lib/pageMeta.ts and the
# VITE_SITE_ORIGIN the build scripts read, so the whole site moves together.
BASE_URL = os.getenv("VITE_SITE_ORIGIN", "https://www.coachtyleads.com").rstrip("/")
# The legacy $397/month Stripe Payment Link — mirrors frontend/src/lib/checkout.ts
# (rebuild at $497 before handing to a buyer; see that file's note).
# These pages used to point three gold CTAs at a Google Calendar booking link,
# which is the call path Ty removed. A Payment Link is a public URL, not a
# secret; the Stripe API keys live in Railway.
CHECKOUT_URL = "https://buy.stripe.com/00w3cu8e6g3lcLTcTD3oA0c"
PHONE = "+1-727-300-6573"
EMAIL = "ty@tyalexandermedia.com"

# One flagship plan (source of truth: docs/PRICING.md): the Done-For-You Plan
# ($497/mo + a one-time setup from $497, with a conversion-focused website built
# in), backed by our launch commitment. Plus a custom Expansion route from
# $1,497/mo.
TIERS = [
    {"name": "Done-For-You Plan", "price": "$497/month", "featured": True,
     "blurb": "Your website built and kept current, your Google Business Profile run every month, review requests sent, missed calls texted back, new leads followed up by text and email, calls and forms counted, a monthly report, and a direct line to Ty — replies within one business day. Plus a one-time setup from $497 (simple build included; complex sites quoted separately). Backed by our launch commitment."},
]
PRICE_RANGE = "$497/month"
# One published monthly price: the Done-For-You Plan ($497). Rendered into
# per-page Offer structured data below.
MONTHLY_PRICE = "497"

# Repo-root-relative output locations. Resolved against the repo root, which we
# derive from this file's location so the script works from any cwd.
REPO_ROOT = Path(__file__).resolve().parents[2]
LP_DIR = REPO_ROOT / "frontend" / "public" / "lp"
SITEMAP_PATH = REPO_ROOT / "frontend" / "public" / "sitemap.xml"
VERCEL_PATH = REPO_ROOT / "frontend" / "vercel.json"

# Verbatim style block + head meta from the canonical page.
STYLE_BLOCK = """<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{font-family:'Inter Tight',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0A0A0B;color:#E8E4D8;line-height:1.55;font-size:16px;-webkit-font-smoothing:antialiased}
img{max-width:100%;display:block}
a{color:#D4AF37;text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:760px;margin:0 auto;padding:24px 20px 96px}
.eyebrow{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.28em;color:#D4AF37}
h1{font-family:'Bebas Neue',sans-serif;font-size:clamp(2.25rem,6vw,3.75rem);line-height:1.05;letter-spacing:-0.01em;color:#F0EAD6;margin-top:16px}
h2{font-family:'Bebas Neue',sans-serif;font-size:clamp(1.6rem,4vw,2.5rem);line-height:1.1;letter-spacing:-0.005em;color:#F0EAD6;margin-top:48px}
h3{font-family:'Inter Tight',sans-serif;font-size:18px;font-weight:700;color:#F0EAD6;margin-top:20px}
p{margin-top:14px;color:#C8C0B0}
strong{color:#F0EAD6;font-weight:600}
.sub{margin-top:18px;font-size:18px;color:#C8C0B0;max-width:640px}
.cta{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 28px;margin-top:28px;background:linear-gradient(90deg,#D4AF37,#F4D47C,#D4AF37);background-size:200% 100%;background-position:left;color:#0A0A0B;font-weight:700;font-size:14px;letter-spacing:0.05em;text-transform:uppercase;border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.3),0 6px 20px rgba(212,175,55,0.32);transition:background-position 0.3s,box-shadow 0.3s}
.cta:hover{background-position:right;box-shadow:inset 0 1px 0 rgba(255,255,255,0.4),0 10px 32px rgba(212,175,55,0.55);text-decoration:none}
.cta-secondary{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 28px;margin-top:14px;background:rgba(255,255,255,0.02);border:1px solid rgba(212,175,55,0.4);color:#D4AF37;font-weight:600;font-size:14px;letter-spacing:0.05em;text-transform:uppercase;border-radius:12px}
.cta-secondary:hover{background:rgba(212,175,55,0.06);border-color:rgba(212,175,55,0.7);text-decoration:none}
.card{border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:24px;margin-top:20px;background:rgba(255,255,255,0.02)}
.card-gold{border:1.5px solid rgba(212,175,55,0.5);background:linear-gradient(135deg,rgba(212,175,55,0.06),transparent)}
.row{display:grid;grid-template-columns:1fr;gap:16px;margin-top:20px}
@media(min-width:640px){.row-2{grid-template-columns:1fr 1fr}}
ul{margin-top:14px;padding-left:0;list-style:none}
ul li{position:relative;padding-left:24px;margin-top:10px;color:#C8C0B0}
ul li::before{content:"\\2192";position:absolute;left:0;color:#D4AF37;font-weight:700}
ul.no-arrow li::before{content:"\\2713";color:#D4AF37}
.pricing{width:100%;border-collapse:collapse;margin-top:18px;font-size:14px}
.pricing th,.pricing td{padding:12px 14px;text-align:left;border-bottom:1px solid rgba(255,255,255,0.06)}
.pricing th{background:rgba(212,175,55,0.06);color:#D4AF37;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;font-size:11px}
.pricing tr.featured td{background:rgba(212,175,55,0.04);color:#F0EAD6;font-weight:600}
details{border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:16px 18px;margin-top:10px;background:rgba(255,255,255,0.02)}
details[open]{border-color:rgba(212,175,55,0.3);background:rgba(255,255,255,0.04)}
summary{cursor:pointer;font-weight:600;font-size:15px;color:#F0EAD6;list-style:none;display:flex;justify-content:space-between;gap:12px}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:#D4AF37;font-size:18px;transition:transform 0.2s}
details[open] summary::after{content:"\\2212"}
details p{margin-top:14px;font-size:14px;color:#C8C0B0}
.footer-links{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}
.footer-links a{font-size:13px;padding:6px 12px;border:1px solid rgba(212,175,55,0.2);border-radius:6px;transition:border-color .15s,background .15s}
.footer-links a:hover{border-color:rgba(212,175,55,0.55);background:rgba(212,175,55,0.06);text-decoration:none}
.footer-links-h{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.16em;color:#D4AF37;margin-top:28px}
.cross-wrap{margin-top:40px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08)}
.footer{margin-top:48px;padding:20px 0;border-top:1px solid rgba(255,255,255,0.06);text-align:center;font-size:12px;color:#5A5F68}
.divider{height:1px;background:rgba(255,255,255,0.06);margin:32px 0}
.founding{padding:24px;border-radius:14px;border:1.5px solid rgba(212,175,55,0.55);background:linear-gradient(135deg,#1A1408,rgba(212,175,55,0.04));margin-top:24px}
.founding .eyebrow{color:#D4AF37}
.spots{display:inline-block;margin-top:14px;padding:8px 16px;background:rgba(212,175,55,0.08);border:1px solid rgba(212,175,55,0.4);border-radius:999px;font-size:12px;font-weight:700;color:#D4AF37;letter-spacing:0.06em;text-transform:uppercase}
/* ── Light theme ──────────────────────────────────────────────────────────
   The main site moved to a warm light palette; these landing pages are the
   highest-traffic entry points from Google and were still dark, so a visitor
   got a jarring dark→light handoff on their first click. This block must stay
   LAST in the cascade (add new rules ABOVE it) and only re-declares colours,
   so every rule above keeps its layout, type and spacing — URLs, schema and
   copy are untouched. */
body{background:#FAF9F5;color:#33363D}
a{color:#9B781A}
.eyebrow,.founding .eyebrow,.spots,ul li::before,ul.no-arrow li::before,.pricing th,summary::after,.footer-links-h{color:#9B781A}
h1,h2,h3,strong,summary,.pricing tr.featured td{color:#1A1B1F}
p,.sub,ul li,details p{color:#33363D}
.cta-secondary{background:rgba(24,26,34,0.02);color:#9B781A}
.card,details{border-color:rgba(24,26,34,0.12);background:#FFFFFF}
.card-gold,.founding{border-color:rgba(155,120,26,0.5);background:linear-gradient(135deg,rgba(212,175,55,0.10),#FFFFFF)}
details[open]{border-color:rgba(155,120,26,0.4);background:rgba(24,26,34,0.03)}
.footer{border-top-color:rgba(24,26,34,0.10);color:#747A84}
.divider{background:rgba(24,26,34,0.10)}
</style>"""

# --------------------------------------------------------------------------- #
# CITIES — slug -> display + local color (neighborhoods, nearby service areas)
# --------------------------------------------------------------------------- #

CITIES = {
    "tampa": {
        "name": "Tampa",
        "neighborhoods": "South Tampa, Carrollwood, Brandon, and Riverview",
        "nearby": "Brandon, Riverview, and Carrollwood",
    },
    "st-petersburg": {
        "name": "St. Petersburg",
        "neighborhoods": "Downtown St. Pete, Kenwood, the Gateway, and Pinellas Point",
        "nearby": "Gulfport, Pinellas Park, and Seminole",
    },
    "clearwater": {
        "name": "Clearwater",
        "neighborhoods": "Clearwater Beach, Countryside, and Safety Harbor",
        "nearby": "Dunedin, Largo, and Safety Harbor",
    },
    "palm-harbor": {
        "name": "Palm Harbor",
        "neighborhoods": "Ozona, Crystal Beach, and the Lansbrook area",
        "nearby": "Dunedin, Tarpon Springs, and East Lake",
    },
    "brandon": {
        "name": "Brandon",
        "neighborhoods": "Bloomingdale, Valrico, and Riverview",
        "nearby": "Valrico, Riverview, and Seffner",
    },
    "sarasota": {
        "name": "Sarasota",
        "neighborhoods": "Downtown Sarasota, Siesta Key, Lakewood Ranch, and Osprey",
        "nearby": "Bradenton, Venice, and Lakewood Ranch",
    },
}

# --------------------------------------------------------------------------- #
# SERVICES — slug -> all the data needed for unique copy
#
# Each service carries:
#   name          display name
#   noun          the operator ("plumbers", "HVAC contractors", ...)
#   trade_param   value for the /audit ?trade= param
#   intent        the high-intent moment that drives the H1
#   h1(city)      headline (function of city)
#   sub(city)     sub-headline
#   not_this      list of "don't do this" bullets
#   this          list of "do this instead" bullets (what Ty does)
#   do(city)      list of (label, detail) tuples — "what we do"
#   faqs(city)    list of (question, answer) tuples used for BOTH the visible
#                 <details> and the FAQPage JSON-LD (they MUST match)
# --------------------------------------------------------------------------- #


def _svc(name, noun, trade_param, eyebrow_word, h1, sub, not_this, this_, do, faqs):
    return {
        "name": name, "noun": noun, "trade_param": trade_param,
        "eyebrow_word": eyebrow_word, "h1": h1, "sub": sub,
        "not_this": not_this, "this": this_, "do": do, "faqs": faqs,
    }


SERVICES = {
    # ---------------------------------------------------------------- #
    "pressure-washing": _svc(
        "Pressure Washing", "pressure washing pros", "Pressure Washing", "Pressure Washing",
        h1=lambda c: f'{c["name"]} pressure washing: you wash the houses. I run the marketing.',
        sub=lambda c: f'Homeowners in {c["name"]} search the second they see the green creeping up the driveway. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Buying shared leads you split with 3 other washers',
            'Boosting Facebook posts that never reach buyers ready to book',
            'A $1,800/mo agency that has never quoted a roof wash',
            'Pretty PDFs that never move your Map Pack ranking',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around soft-wash and house-wash searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for how people search", f'"soft wash {c["name"]}," "roof cleaning {c["name"]}," "driveway pressure washing near me"'),
            ("Your before-and-after photos put to work", "you send them, I get them on your site and Google profile"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Yelp, Angi, Nextdoor, BBB"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"soft wash vs pressure wash," paver-sealing cost guides, HOA roof-stain pages'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "roof cleaning {c["name"]}"?',
             "Yes. Soft-wash and roof-cleaning searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("How fast will I see new bookings?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Do you understand soft wash vs pressure wash?",
             "Yes. The first business I did this for is Sandbar Soft Wash, a soft-wash company in Holiday, FL with 15+ years in business, fully insured and Trident Master Certified for pavers. I know the difference, and your site will show it."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
            ("Can you handle a seasonal schedule?",
             f"Yes. I plan your Google posts around {c['name']}'s busy washing season and keep your profile active in the off months."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "plumber": _svc(
        "Plumbing", "plumbers", "Plumber", "Plumbing",
        h1=lambda c: f'{c["name"]} plumbers: you fix the pipes. I run the marketing.',
        sub=lambda c: f'Emergency plumbing searches in {c["name"]} happen on phones, mostly at night, mostly desperate. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            '"Pay $50/lead" services that share your leads with 3 competitors',
            '$2,500/mo plumbing agencies with 12-month contracts',
            'Generic SEO that ignores emergency-intent keywords',
            '50-page reports that never move rankings',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around emergency searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for emergency searches", f'"emergency plumber {c["name"]}," "water heater repair {c["name"]}," "drain cleaning near me"'),
            ('Your hours set up right on Google', "so a 2am burst-pipe search shows you're open, if you are"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across HomeAdvisor, Yelp, Angi, BBB"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"DIY vs call a pro," tankless vs traditional, repair cost guides'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "emergency plumber {c["name"]}"?',
             "Yes. That's exactly the kind of search I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("How fast will I see new calls?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("What if my Google profile is a mess?",
             "Then that's where I start. I clean it up, fix the categories, add your services and photos, and keep it posted to. It's part of the Done-For-You Plan, $497/month."),
            ("Do you do Google LSA (Local Service Ads)?",
             "LSA is a separate paid channel. The plan covers your website, Google profile, reviews and follow-up, not ads. If you already run LSA, keep it running while the rest gets built."),
            ("We have 10 service vans. Can you handle that?",
             "Yes. I build pages for the towns you cover and set your Google profile to match. More than one location is quoted separately."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "hvac": _svc(
        "HVAC", "HVAC contractors", "HVAC", "HVAC",
        h1=lambda c: f'{c["name"]} HVAC: you keep the AC running. I run the marketing.',
        sub=lambda c: f'When the AC dies in a {c["name"]} summer, people grab a phone and search — fast. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Lead resellers who sell the same homeowner to 4 HVAC shops',
            '$3,000/mo agencies locking you into a year',
            'Generic SEO that ignores "AC repair near me" intent',
            'Reports that look great and rank nothing',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around emergency AC-repair searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for emergency searches", f'"AC repair {c["name"]}," "emergency HVAC {c["name"]}," "AC not cooling near me"'),
            ("Your Google posts matched to the season", "emergency repair in summer, maintenance and replacement the rest of the year"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Angi, Yelp, BBB, and manufacturer locators"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"repair vs replace," SEER guides, financing pages, indoor-air-quality content'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "AC repair {c["name"]}"?',
             "Yes. Emergency AC searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("How fast will I see new calls?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Can you handle our seasonal swings?",
             f"Yes. I match your Google posts to the {c['name']} season: emergency repair in peak summer, maintenance the rest of the year."),
            ("Do you optimize for replace-vs-repair searches?",
             "Yes. I build pages and Google services for exactly those jobs."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "roofing": _svc(
        "Roofing", "roofers", "Roofing", "Roofing",
        h1=lambda c: f'{c["name"]} roofers: you put on the roofs. I run the marketing.',
        sub=lambda c: f'After a {c["name"]} storm, homeowners search "roof repair near me" and call whoever shows up first on Google. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Out-of-state storm-chasers buying your local keywords',
            '$4,000/mo agencies on 12-month contracts',
            'Generic SEO that ignores insurance + storm intent',
            'Reports that never touch your Map Pack',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around storm and insurance-claim searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for storm searches", f'"roof repair {c["name"]}," "storm damage roof {c["name"]}," "roof leak near me"'),
            ("Your Google profile ready before storm season", "posts and pages up ahead of time, not days after the storm"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Angi, Yelp, BBB, and GAF/Owens Corning locators"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"insurance claim roof," "metal vs shingle," storm-damage inspection pages'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "roof repair {c["name"]}"?',
             "Yes. Storm and repair searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("How do you beat out-of-state storm-chasers?",
             "Local trust signals: a complete Google profile, steady real reviews, and storm pages that are up before they roll into town."),
            ("How fast will I see new leads?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Do you build insurance-claim content?",
             "Yes — insurance-claim and storm-inspection pages are high-intent and I build them in."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "pool-service": _svc(
        "Pool Service", "pool service pros", "Pool Service", "Pool Service",
        h1=lambda c: f'{c["name"]} pool service: you clean the pools. I run the marketing.',
        sub=lambda c: f'In {c["name"]}, a pool that turns green sends the owner straight to Google. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Shared-lead apps that pit you against every other route',
            '$2,000/mo agencies that never sold a weekly service plan',
            'Generic SEO that ignores recurring-contract intent',
            'Reports that look nice and book nothing',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around weekly-service and green-pool searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for how people search", f'"pool service {c["name"]}," "green pool cleanup {c["name"]}," "weekly pool cleaning near me"'),
            ("Your site built to sell the weekly plan", "not only the one-time clean"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Yelp, Angi, Nextdoor, BBB"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"green pool recovery," equipment-repair guides, salt vs chlorine pages'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "pool service {c["name"]}"?',
             "Yes. Weekly-service and green-pool searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("Can you help me sell recurring contracts, not one-offs?",
             "Yes, that's the whole point. I build your site and Google profile to sell the weekly plan first, not just the single job."),
            ("How fast will I see new accounts?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Do you handle seasonal demand?",
             f"Yes — we keep {c['name']} ranking signals warm year-round so you're first in line when pool season ramps."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "lawn-care": _svc(
        "Lawn Care", "lawn care pros", "Lawn Care", "Lawn Care",
        h1=lambda c: f'{c["name"]} lawn care: you cut the grass. I run the marketing.',
        sub=lambda c: f'In {c["name"]}, "lawn care near me" searches turn into recurring weekly routes — if you show up first. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Lead apps that auction you against every mower in town',
            '$1,500/mo agencies that never built a route business',
            'Generic SEO that ignores recurring-service intent',
            'Pretty reports that grow nothing',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around weekly-service and lawn-treatment searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for how people search", f'"lawn care {c["name"]}," "lawn mowing service {c["name"]}," "lawn fertilization near me"'),
            ("Your site built to fill a weekly route", "not only the single cut"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Yelp, Angi, Nextdoor, BBB"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"lawn treatment schedule Florida," sod + weed-control guides, irrigation pages'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "lawn care {c["name"]}"?',
             "Yes. Lawn-care and lawn-treatment searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("Can you help me build recurring routes?",
             "Yes. I build your site and Google profile to sell the weekly route first, not just one mow."),
            ("How fast will I see new accounts?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Do you optimize for fertilization and treatment too?",
             "Yes — treatment and fertilization searches are higher-margin and high-intent. We target them alongside mowing."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "electrician": _svc(
        "Electrical", "electricians", "Electrician", "Electrical",
        h1=lambda c: f'{c["name"]} electricians: you do the wiring. I run the marketing.',
        sub=lambda c: f'When a panel trips or the power\'s out in {c["name"]}, people search and call the first trusted result. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Lead resellers selling the same homeowner to 4 shops',
            '$2,500/mo agencies on 12-month contracts',
            'Generic SEO that ignores emergency + permit intent',
            'Reports that never move your Map Pack',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around emergency and panel-upgrade searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for emergency searches", f'"emergency electrician {c["name"]}," "panel upgrade {c["name"]}," "electrician near me"'),
            ('Your hours set up right on Google', "so an after-hours power-outage search shows you're open, if you are"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Angi, Yelp, BBB, and licensing directories"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"panel upgrade cost," EV-charger install, generator + whole-home surge pages'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "electrician {c["name"]}"?',
             "Yes. Emergency and panel-upgrade searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("How fast will I see new calls?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Do you optimize for high-ticket jobs like panel upgrades and EV chargers?",
             "Yes. I build pages and Google services for exactly those jobs."),
            ("What if my licensing info is inconsistent online?",
             "Then I fix that first. I get your name, address, phone and license details matching everywhere they're listed."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
        ],
    ),
    # ---------------------------------------------------------------- #
    "cleaning": _svc(
        "Cleaning Services", "cleaning companies", "Cleaning", "Cleaning",
        h1=lambda c: f'{c["name"]} cleaning services: you clean the homes. I run the marketing.',
        sub=lambda c: f'In {c["name"]}, "house cleaning near me" and "move-out cleaning" searches turn into recurring clients — if you rank. I build your website, run your Google profile and make sure missed calls get a text back, so more of those people end up asking you for a price. You quote it and do the job. The marketing is my job.',
        not_this=[
            'Lead apps that auction you against every cleaner in town',
            '$1,800/mo agencies that never sold a recurring plan',
            'Generic SEO that ignores recurring + move-out intent',
            'Reports that look clean and book nothing',
        ],
        this_=[
            'A website, Google profile and reviews that stay yours',
            'Your website built and run for you, from $497/month',
            'Built around recurring and deep-clean searches',
            'You text me when something changes. I do it',
        ],
        do=lambda c: [
            ("Your pages, written for how people search", f'"house cleaning {c["name"]}," "move-out cleaning {c["name"]}," "maid service near me"'),
            ("Your site built to sell repeat cleans", "weekly and biweekly, not only one-offs"),
            ("Your Google profile set to your service area", f'{c["neighborhoods"]}'),
            ("Your listings cleaned up", "I get your name, address and phone matching across Yelp, Angi, Nextdoor, Thumbtack, BBB"),
            ("Your business set up for AI answers", "so ChatGPT and Google's AI can read what you do and where. Nobody can promise a mention"),
            ("Your customers asked for reviews", "they get a request after the job, so you don't have to remember"),
            ("Pages that answer buyers' questions", '"deep clean vs standard clean," move-out checklists, recurring-plan pages'),
        ],
        faqs=lambda c: [
            (f'Will you work on getting me found for "house cleaning {c["name"]}"?',
             "Yes. Recurring and deep-clean searches are what I build your site and Google profile around. No one can guarantee you a spot on Google, but the work gets done."),
            ("Can you help me sell recurring plans, not one-time cleans?",
             "Yes. I build your site and Google profile to sell weekly and biweekly plans first."),
            ("How fast will I see new clients?",
             "Google profile fixes and reviews usually move first. Busy searches take months, which is why the plan starts with 90 days. It depends on your competition, your reviews and how fast you answer. We agree the search terms we track in week 1, and if the agreed setup isn't finished on time for reasons on our side, we keep working at no extra management charge until it is."),
            ("Do you target commercial cleaning too?",
             "Yes — the plan can add commercial and office-cleaning keywords and service-area pages so you show up for those searches too."),
            ("Is there a contract?",
             "No long contract. The Done-For-You Plan is $497/month plus a one-time setup from $497. I build your website, run your Google profile, send your review requests and get your leads followed up. It's a 90-day initial term, then month-to-month. Backed by our launch commitment: we agree the launch scope and the search terms we track in week 1, and if we don't finish the agreed foundation within the launch window for reasons on our side, we keep working at no extra management charge until it's done."),
        ],
    ),
}

# Old slugs -> new slugs, for 301 redirects (preserve link equity).
OLD_TO_NEW = [
    ("/lp/local-seo-pressure-washing-florida", "/lp/pressure-washing-seo-tampa"),
    ("/lp/local-seo-hvac-contractors-tampa", "/lp/hvac-seo-tampa"),
    ("/lp/local-seo-roofers-florida", "/lp/roofing-seo-tampa"),
    ("/lp/local-seo-plumbers-tampa", "/lp/plumber-seo-tampa"),
    ("/lp/local-seo-pool-service-florida", "/lp/pool-service-seo-tampa"),
]

# Vanity bare-slug SEO URLs (301). Point at the matching /lp page where one
# exists, otherwise the industries hub. Not generated from a template, so kept
# here explicitly — regeneration would otherwise drop them and break inbound
# links / redirected vanity URLs already indexed and shared.
VANITY_REDIRECTS = {
    "/hvac-seo-tampa": "/lp/hvac-seo-tampa",
    "/plumber-seo-tampa": "/lp/plumber-seo-tampa",
    "/plumber-seo-clearwater": "/lp/plumber-seo-clearwater",
    "/plumber-seo-st-petersburg": "/lp/plumber-seo-st-petersburg",
    "/pressure-washing-seo-tampa": "/lp/pressure-washing-seo-tampa",
    "/roofer-seo-tampa": "/lp/roofing-seo-tampa",
    "/electrician-seo-tampa": "/lp/electrician-seo-tampa",
    "/landscaping-seo-tampa": "/lp/lawn-care-seo-tampa",
    "/auto-repair-seo-tampa": "/lp/industries",
    "/chiropractor-seo-tampa": "/lp/industries",
    "/dentist-seo-tampa": "/lp/industries",
    "/gym-seo-tampa": "/lp/industries",
    "/gym-seo-clearwater": "/lp/industries",
    "/gym-seo-st-petersburg": "/lp/industries",
    "/law-firm-seo-tampa": "/lp/industries",
    "/med-spa-seo-tampa": "/lp/industries",
    "/pet-grooming-seo-tampa": "/lp/industries",
    "/real-estate-seo-tampa": "/lp/industries",
    "/restaurant-seo-tampa": "/lp/industries",
    "/restaurant-seo-clearwater": "/lp/industries",
    "/restaurant-seo-st-petersburg": "/lp/industries",
    "/salon-seo-tampa": "/lp/industries",
    "/salon-seo-clearwater": "/lp/industries",
    "/salon-seo-st-petersburg": "/lp/industries",
}

# Routes from the retired model. Each one used to render a page that sold a
# product that no longer exists; the SPA now resolves them client-side, and
# these 301s make the server say so first.
#
# /diy is deliberately absent — it stays live (noindexed) so anyone who bought
# the old fix kit keeps their access link. Redirecting it would strand a
# customer who already paid.
RETIRED_ROUTE_REDIRECTS = {
    "/retainer": "/pricing",     # sold "The Full Build" behind calendar CTAs
    "/managed": "/pricing",      # published a $297/mo price that no longer exists
    "/build": "/start",          # old post-purchase page; step 01 was "book a call"
    "/build/start": "/start",
    # One lead magnet. These two ran the same pipeline as /growth-score, so the
    # site was competing with itself for "free local SEO check". 301 rather
    # than noindex: both have inbound links and whatever equity they carry
    # should land on the survivor.
    "/grader": "/growth-score",
    "/audit": "/growth-score",
}

# Stale hand-written files to delete after generation.
STALE_FILES = [
    "local-seo-pressure-washing-florida.html",
    "local-seo-hvac-contractors-tampa.html",
    "local-seo-roofers-florida.html",
    "local-seo-plumbers-tampa.html",
    "local-seo-pool-service-florida.html",
]


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def esc(s):
    """HTML-escape for text content / attribute values."""
    return html.escape(str(s), quote=True)


def cta_href(slug):
    """Primary CTA — the /pricing page.

    With two plans (plus one-time fees) and territory availability to confirm, a
    generic CTA must not go straight to Stripe — plan terms have to be clear
    first (docs/PRICING.md). It routes to /pricing to choose; per-page
    attribution comes from the secondary Growth Score CTA (utm_campaign={slug}).
    """
    return f"{BASE_URL}/pricing"


def jsonld(obj):
    """Render a compact, valid JSON-LD <script> block."""
    return ('<script type="application/ld+json">\n'
            + json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
            + "\n</script>")


# --------------------------------------------------------------------------- #
# Page rendering
# --------------------------------------------------------------------------- #

# The metro these pages actually cover. Named on every page so the
# canonicalisation below is honest: a reader who lands on the Tampa page from a
# Clearwater search sees Clearwater in the service area, because it is.
METRO_CITIES = "Tampa, St. Petersburg, Clearwater, Brandon, Palm Harbor and Sarasota"

# The one indexable page per trade. The other five city variants canonicalise
# into it.
CANONICAL_CITY = "tampa"


def render_page(svc_slug, svc, city_slug, city):
    """Render one trade x city page.

    ── Why the non-Tampa pages canonicalise away ─────────────────────────────
    These 48 pages come from one template with the city name swapped in.
    Measured: two pages for the same trade in different cities share 68-74% of
    their 8-word phrases, and roofing-seo-tampa vs roofing-seo-clearwater is
    929 words of which NINE differ — the city name and a neighbourhood list.

    That is the shape Google's scaled-content-abuse and doorway-page policies
    describe, and the risk is not only that these pages don't rank: ~44,000
    words of near-duplicate text can drag site-wide quality signals on a domain
    with little authority to spare.

    Canonical rather than noindex, deliberately. noindex removes a page and
    throws away whatever links point at it; a canonical tells Google these are
    the same page and CONSOLIDATES those signals into the survivor. Every URL
    stays live and nothing 404s, so inbound links, ads and printed collateral
    keep working — the reader just lands on the page Google indexes.
    """
    slug = f"{svc_slug}-seo-{city_slug}"
    url = f"{BASE_URL}/lp/{slug}"
    canonical = f"{BASE_URL}/lp/{svc_slug}-seo-{CANONICAL_CITY}"
    cname = city["name"]
    title = f'{svc["name"]} SEO {cname}, Done for You | Coach Ty Leads'
    if len(title) > 60:
        title = f'{svc["name"]} SEO {cname} | Coach Ty Leads'
    desc = (f'More {cname} customers asking you for a price. Ty builds the website, runs the '
            f'Google profile and follows up leads for {svc["noun"]}.')

    faqs = svc["faqs"](city)
    do_items = svc["do"](city)

    # ---- JSON-LD: ProfessionalService ----
    professional_service = {
        "@context": "https://schema.org",
        "@type": "ProfessionalService",
        "@id": f"{canonical}#business",
        "name": "Coach Ty Leads",
        "image": f"{BASE_URL}/coach-ty.jpg",
        "url": canonical,
        "telephone": PHONE,
        "email": EMAIL,
        "priceRange": PRICE_RANGE,
        "serviceType": f"Local SEO for {svc['name']} businesses",
        "address": {
            "@type": "PostalAddress",
            "addressLocality": "Tampa Bay",
            "addressRegion": "FL",
            "addressCountry": "US",
        },
        "geo": {"@type": "GeoCoordinates", "latitude": "27.9506", "longitude": "-82.4572"},
        "areaServed": [
            {"@type": "City", "name": cname},
            {"@type": "State", "name": "Florida"},
        ],
        "offers": [
            {
                "@type": "Offer",
                "name": "Done-For-You Plan",
                "priceCurrency": "USD",
                "price": MONTHLY_PRICE,
                "priceSpecification": {
                    "@type": "UnitPriceSpecification",
                    "price": MONTHLY_PRICE,
                    "priceCurrency": "USD",
                    "unitCode": "MON",
                    "billingIncrement": 1,
                },
                "availability": "https://schema.org/InStock",
                "url": f"{BASE_URL}/pricing",
            },
        ],
        "sameAs": ["https://www.instagram.com/tyalexandermedia"],
    }

    # ---- JSON-LD: FAQPage (must match the visible <details>) ----
    faq_page = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": q,
                "acceptedAnswer": {"@type": "Answer", "text": a},
            }
            for q, a in faqs
        ],
    }

    # ---- JSON-LD: Person (Coach Ty) ----
    person = {
        "@context": "https://schema.org",
        "@type": "Person",
        "@id": "https://tyalexandermedia.com#person",
        "name": "Coach Ty",
        "givenName": "Ty",
        "jobTitle": "Founder, Local SEO Strategist",
        "image": f"{BASE_URL}/coach-ty.jpg",
        "url": "https://tyalexandermedia.com",
        "email": EMAIL,
        "telephone": PHONE,
        "address": {"@type": "PostalAddress", "addressLocality": "Tampa Bay",
                    "addressRegion": "FL", "addressCountry": "US"},
        "sameAs": ["https://www.instagram.com/tyalexandermedia"],
        "worksFor": {"@id": f"{url}#business"},
        "knowsAbout": [
            "Local SEO", "Google Business Profile optimization",
            "Local service business marketing", "AI Search Visibility",
            "Home service contractor marketing",
        ],
    }

    # ---- JSON-LD: BreadcrumbList ----
    breadcrumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{BASE_URL}/"},
            {"@type": "ListItem", "position": 2, "name": "Industries",
             "item": f"{BASE_URL}/lp/industries"},
            {"@type": "ListItem", "position": 3, "name": f"{svc['name']} — Tampa Bay", "item": canonical},
        ],
    }

    # ---- HTML fragments ----
    not_this_li = "".join(f"<li>{esc(x)}</li>" for x in svc["not_this"])
    this_li = "".join(f"<li>{esc(x)}</li>" for x in svc["this"])
    do_li = "".join(
        f"<li><strong>{esc(label)}</strong> — {esc(detail)}</li>"
        for label, detail in do_items
    )
    faq_details = "".join(
        f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>"
        for q, a in faqs
    )

    primary_cta = cta_href(slug)

    # Footer cross-links — full internal-linking mesh for topical clustering:
    #   1. Every OTHER service in THIS city (same-location relevance)
    #   2. THIS service in every OTHER city (same-service relevance)
    #   3. Hub + funnel (free Growth Score, the roadmap) — consistent across all pages
    same_city = "".join(
        f'<a href="/lp/{s_slug}-seo-{city_slug}">{esc(s["name"])} {esc(cname)}</a>'
        for s_slug, s in SERVICES.items() if s_slug != svc_slug
    )
    other_cities = "".join(
        f'<a href="/lp/{svc_slug}-seo-{c_slug}">{esc(svc["name"])} {esc(c["name"])}</a>'
        for c_slug, c in CITIES.items() if c_slug != city_slug
    )
    footer_links = (
        '<div class="cross-wrap">'
        f'<p class="footer-links-h" style="margin-top:0">More services in {esc(cname)}</p>'
        f'<div class="footer-links">{same_city}</div>'
        f'<p class="footer-links-h">{esc(svc["name"])} in nearby cities</p>'
        f'<div class="footer-links">{other_cities}</div>'
        f'<p class="footer-links-h">Start here</p>'
        f'<div class="footer-links">'
        f'<a href="{BASE_URL}/growth-score">&#128202; Free Growth Score</a>'
        f'<a href="{BASE_URL}/roadmap">What the first 90 days look like</a>'
        f'<a href="/lp/industries">All industries &amp; cities</a>'
        f'</div>'
        '</div>'
    )

    head = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{BASE_URL}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FAF9F5">
<meta name="google-site-verification" content="T9uR-1_o17WTlgJz1zN-KPcvCn1qjrN_QmUZ11M8QNU">
<meta name="msvalidate.01" content="CD8E25FF91F5386338431014B7D68066">
<link rel="icon" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter+Tight:wght@400;500;600;700;800&display=swap" rel="stylesheet">
{jsonld(professional_service)}
{jsonld(faq_page)}
{jsonld(person)}
{jsonld(breadcrumb)}
{STYLE_BLOCK}
</head>"""

    body = f"""<body>
<main class="wrap">
<p class="eyebrow">Done for you · {esc(svc["eyebrow_word"])} · {esc(cname)}, FL</p>
<h1>{esc(svc["h1"](city))}</h1>
<p class="sub">{esc(svc["sub"](city))}</p>
<p class="sub" style="font-size:15px;opacity:.78">Serving {METRO_CITIES} &mdash; and the service areas around them.</p>
<a class="cta" href="{esc(primary_cta)}">See what I do for $497/mo &rarr;</a>
<a class="cta-secondary" href="{BASE_URL}/growth-score?utm_source=lp&utm_medium=cta&utm_campaign={slug}&trade={esc(svc['trade_param'])}">Or get your free Growth Score first &rarr;</a>

<h2>Not this. This.</h2>
<div class="row row-2">
<div class="card">
<h3>&#10060; Not this</h3>
<ul class="no-arrow">{not_this_li}</ul>
</div>
<div class="card card-gold">
<h3>&#9989; This</h3>
<ul>{this_li}</ul>
</div>
</div>

<h2>What I do for {esc(cname)} {esc(svc["noun"])}</h2>
<ul>
{do_li}
</ul>

<div class="founding">
<p class="eyebrow">&#128737;&#65039; Our launch commitment</p>
<h3 style="margin-top:8px">We agree the scope and the search terms we track before work starts — then we finish the agreed foundation, in writing.</h3>
<p>That's the deal on every plan: we agree the launch scope and the search terms we track up front, and if we don't finish the agreed foundation within the documented launch window for reasons on our side, we keep working at no extra management charge until it's done. Results still depend on competition, reviews and how fast you answer — we commit to the work, not to a specific ranking. Real proof you can verify: <strong><a href="https://www.sandbarsoftwash.com" target="_blank" rel="noopener">Sandbar Soft Wash</a></strong> — a Holiday, FL pressure-washing business, 15+ years, Trident Master Certified for pavers, and the first business I did this for. Want to be the first {esc(cname)} {esc(svc["name"])} case study?</p>
<span class="spots">One client per trade, per agreed territory · once yours is taken, it's taken</span>
</div>

<h2>One plan. All of it done for you.</h2>
<p>The <strong>Done-For-You Plan is $497/month</strong> plus a one-time setup from $497. The point is more people asking you for a price. I build your website, run your Google profile, send your review requests, get missed calls texted back and send you a monthly report. You send me your prices, your towns and a few job photos. That's your part. It's a 90-day initial term, then month-to-month, backed by our launch commitment. Not ready? Your <strong>free Growth Score</strong> shows what needs fixing first.</p>
<a class="cta" href="{esc(primary_cta)}">See what I do for $497/mo &rarr;</a>
<a class="cta-secondary" href="{BASE_URL}/growth-score?utm_source=lp&utm_medium=cta&utm_campaign={slug}&trade={esc(svc['trade_param'])}">Or get your free Growth Score first &rarr;</a>

<div class="divider"></div>

<h2>Who does the work</h2>
<p>I'm Coach Ty. I answer my own phone. &#128241; The first business I did this for, <a href="https://www.sandbarsoftwash.com" target="_blank" rel="noopener">Sandbar Soft Wash</a> in Holiday, FL, kept losing jobs to bigger competitors who weren't doing better work, just better Google. Now I do it for local service businesses across {esc(cname)} and {esc(city["nearby"])}. I use software and AI behind the scenes to get it done. You never have to log in to it, learn it or run it.</p>

<h2>FAQ</h2>
{faq_details}

<a class="cta" href="{esc(primary_cta)}" style="margin-top:40px">See what I do for $497/mo &rarr;</a>
<a class="cta-secondary" href="{BASE_URL}/growth-score?utm_source=lp&utm_medium=cta&utm_campaign={slug}&trade={esc(svc['trade_param'])}">Or get your free Growth Score first &rarr;</a>

{footer_links}

<div class="footer">
<p>Coach Ty Leads · Tampa Bay</p>
<p>&copy; 2026 Coach Ty Leads</p>
</div>
</main>
</body>
</html>"""

    return slug, head + "\n" + body + "\n"


# --------------------------------------------------------------------------- #
# Hub page (industries.html)
# --------------------------------------------------------------------------- #

def render_hub():
    url = f"{BASE_URL}/lp/industries"
    title = "Done-for-You Local SEO by Trade and City | Coach Ty Leads"
    desc = ("Pick your trade and city to see what Ty does for you: website, "
            "Google profile, reviews and lead follow-up, built and run every month.")

    # ItemList of every generated page for the CollectionPage schema.
    item_list = []
    pos = 1
    for svc_slug, svc in SERVICES.items():
        for city_slug, city in CITIES.items():
            slug = f"{svc_slug}-seo-{city_slug}"
            item_list.append({
                "@type": "ListItem", "position": pos,
                "url": f"{BASE_URL}/lp/{slug}",
                "name": f'{svc["name"]} — {city["name"]}',
            })
            pos += 1

    collection = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Local SEO by Industry & City",
        "url": url,
        "mainEntity": {"@type": "ItemList", "itemListElement": item_list},
    }
    professional_service = {
        "@context": "https://schema.org",
        "@type": "ProfessionalService",
        "@id": f"{url}#business",
        "name": "Coach Ty Leads",
        "image": f"{BASE_URL}/coach-ty.jpg",
        "url": url,
        "telephone": PHONE,
        "email": EMAIL,
        "priceRange": PRICE_RANGE,
        "address": {"@type": "PostalAddress", "addressLocality": "Tampa Bay",
                    "addressRegion": "FL", "addressCountry": "US"},
        "geo": {"@type": "GeoCoordinates", "latitude": "27.9506", "longitude": "-82.4572"},
        "areaServed": [{"@type": "State", "name": "Florida"}]
        + [{"@type": "City", "name": c["name"]} for c in CITIES.values()],
        "offers": [
            {"@type": "Offer", "name": "Done-For-You Plan", "price": MONTHLY_PRICE,
             "priceCurrency": "USD", "availability": "https://schema.org/InStock",
             "url": f"{BASE_URL}/pricing"},
        ],
        "sameAs": ["https://www.instagram.com/tyalexandermedia"],
    }
    breadcrumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{BASE_URL}/"},
            {"@type": "ListItem", "position": 2, "name": "Industries", "item": url},
        ],
    }

    # Build the grouped link sections (one block per service, listing cities).
    sections = ""
    for svc_slug, svc in SERVICES.items():
        tiles = ""
        for city_slug, city in CITIES.items():
            slug = f"{svc_slug}-seo-{city_slug}"
            tiles += (f'<a class="tile" href="/lp/{slug}">'
                      f'<h3>{esc(svc["name"])} — {esc(city["name"])}</h3>'
                      f'<p>Your website, Google profile and follow-up, run for you '
                      f'in {esc(city["name"])}.</p>'
                      f'<span class="arrow">See what I do &rarr;</span></a>')
        sections += (f'<h2>{esc(svc["name"])}</h2>'
                     f'<div class="grid">{tiles}</div>')

    hub_style = """<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{font-family:'Inter Tight',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0A0A0B;color:#E8E4D8;line-height:1.55;font-size:16px;-webkit-font-smoothing:antialiased}
img{max-width:100%;display:block}
a{color:#D4AF37;text-decoration:none}
.wrap{max-width:960px;margin:0 auto;padding:24px 20px 96px}
.eyebrow{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.28em;color:#D4AF37}
h1{font-family:'Bebas Neue',sans-serif;font-size:clamp(2.5rem,6vw,4rem);line-height:1.05;letter-spacing:-0.01em;color:#F0EAD6;margin-top:16px}
h2{font-family:'Bebas Neue',sans-serif;font-size:clamp(1.6rem,4vw,2.5rem);line-height:1.1;color:#F0EAD6;margin-top:48px}
.sub{margin-top:18px;font-size:18px;color:#C8C0B0;max-width:680px}
.grid{display:grid;grid-template-columns:1fr;gap:16px;margin-top:24px}
@media(min-width:640px){.grid{grid-template-columns:1fr 1fr 1fr}}
.tile{display:block;padding:20px;border:1px solid rgba(255,255,255,0.08);border-radius:16px;background:rgba(255,255,255,0.02);transition:border-color 0.2s,transform 0.2s}
.tile:hover{border-color:rgba(212,175,55,0.5);transform:translateY(-2px);text-decoration:none}
.tile h3{font-family:'Bebas Neue',sans-serif;font-size:22px;color:#F0EAD6;margin-top:0;letter-spacing:-0.005em}
.tile p{margin-top:8px;font-size:13px;color:#C8C0B0;line-height:1.6}
.tile .arrow{margin-top:12px;font-size:13px;font-weight:600;color:#D4AF37;display:block}
.cta{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 28px;margin-top:28px;background:linear-gradient(90deg,#D4AF37,#F4D47C,#D4AF37);background-size:200% 100%;background-position:left;color:#0A0A0B;font-weight:700;font-size:14px;letter-spacing:0.05em;text-transform:uppercase;border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.3),0 6px 20px rgba(212,175,55,0.32);transition:background-position 0.3s,box-shadow 0.3s}
.cta:hover{background-position:right;text-decoration:none}
.pricing{width:100%;border-collapse:collapse;margin-top:18px;font-size:14px}
.pricing th,.pricing td{padding:12px 14px;text-align:left;border-bottom:1px solid rgba(255,255,255,0.06)}
.pricing th{background:rgba(212,175,55,0.06);color:#D4AF37;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;font-size:11px}
.pricing tr.featured td{background:rgba(212,175,55,0.04);color:#F0EAD6;font-weight:600}
.foot{margin-top:64px;padding:20px 0;border-top:1px solid rgba(255,255,255,0.06);text-align:center;font-size:12px;color:#5A5F68}
.coachty{margin-top:40px;padding:24px;border-radius:14px;border:1px solid rgba(212,175,55,0.25);background:linear-gradient(135deg,#1A1408,rgba(212,175,55,0.04))}
.coachty p{margin-top:12px;font-size:14px;color:#C8C0B0;line-height:1.65}
</style>"""

    cta = cta_href("industries-hub")

    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE_URL}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FAF9F5">
<meta name="google-site-verification" content="T9uR-1_o17WTlgJz1zN-KPcvCn1qjrN_QmUZ11M8QNU">
<meta name="msvalidate.01" content="CD8E25FF91F5386338431014B7D68066">
<link rel="icon" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter+Tight:wght@400;500;600;700;800&display=swap" rel="stylesheet">
{jsonld(collection)}
{jsonld(professional_service)}
{jsonld(breadcrumb)}
{hub_style}
</head>
<body>
<main class="wrap">
<p class="eyebrow">Industries &amp; Cities · Coach Ty Leads</p>
<h1>Done-for-you local SEO, by trade and city.</h1>
<p class="sub">Pick your trade and your city. Each page shows what I do for a business like yours: build the website, run the Google profile, get the reviews asked for and the missed calls texted back. One plan, $497/month plus a one-time setup from $497, website included.</p>
<a class="cta" href="{esc(cta)}">See what I do for $497/mo &rarr;</a>

{sections}

<h2>Two ways in</h2>
<p>Start free with your <strong>Growth Score</strong> and see what needs fixing. Or have me start on the work: the <strong>Done-For-You Plan is $497/month</strong> plus a one-time setup from $497, website included. A 90-day initial term, then month-to-month. Backed by our launch commitment.</p>
<a class="cta" href="{esc(cta)}">See what I do for $497/mo &rarr;</a>

<div class="coachty">
<p class="eyebrow">Who does the work</p>
<p>I'm Coach Ty. I answer my own phone. &#128241; The first business I did this for, <a href="https://www.sandbarsoftwash.com" target="_blank" rel="noopener">Sandbar Soft Wash</a> (Holiday, FL, 15+ years, Trident Master Certified for pavers), kept losing jobs to bigger competitors with worse work but better Google. Now I do it for other local service businesses. On every plan we agree the search terms we track in week 1 and back the work with our launch commitment — we finish the agreed foundation or keep working at no extra management charge until it's done. Built with faith, run with hustle, and yes — there's a dog named Lola. &#128062;</p>
</div>

<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:32px;padding:24px 0;border-top:1px solid rgba(255,255,255,0.08)">
<a style="font-size:13px;padding:6px 12px;border:1px solid rgba(212,175,55,0.2);border-radius:6px" href="{esc(cta)}">See plans</a>
<a style="font-size:13px;padding:6px 12px;border:1px solid rgba(212,175,55,0.2);border-radius:6px" href="{BASE_URL}/growth-score">Get your free Growth Score</a>
<a style="font-size:13px;padding:6px 12px;border:1px solid rgba(212,175,55,0.2);border-radius:6px" href="{BASE_URL}/pricing">See pricing</a>
</div>

<div class="foot">
<p>Coach Ty Leads · Tampa Bay</p>
<p>&copy; 2026 Coach Ty Leads</p>
</div>
</main>
</body>
</html>
"""
    return page


# --------------------------------------------------------------------------- #
# sitemap.xml + vercel.json
# --------------------------------------------------------------------------- #

def render_sitemap(slugs):
    # <lastmod> = the date this sitemap is generated. Honest signal to crawlers
    # (and the AI answer engines) that the content is fresh, so the now-static
    # prerendered pages get re-crawled sooner. ISO-8601 date, no time.
    import datetime
    lastmod = datetime.date.today().isoformat()
    core = [
        ("/", "weekly", "1.0"),
        ("/start", "monthly", "0.95"),    # dead-simple texted front door
        # /grader and /audit are absent: both 301 to /growth-score now, and a
        # sitemap that submits a redirecting URL reports as "Page with
        # redirect" in Search Console rather than as coverage.
        ("/growth-score", "monthly", "0.9"),   # free Growth Score opt-in
        ("/case-studies", "monthly", "0.8"),
        ("/case-studies/sandbar", "monthly", "0.85"),   # the published proof story
        ("/pricing", "monthly", "0.9"),
        ("/roadmap", "monthly", "0.88"),   # interactive Growth Score page (static LP)
        # /diy and /retainer are deliberately absent. /diy is a noindexed access
        # page for the retired fix kit, and /retainer 301s to /pricing — listing
        # either one submits a URL Google is then told not to index, which shows
        # up in Search Console as "Submitted URL marked noindex" / "Page with
        # redirect" rather than as coverage.
        ("/work", "monthly", "0.85"),     # portfolio of real builds
        ("/apply", "monthly", "0.7"),
        ("/lp/industries", "monthly", "0.8"),
        ("/methodology", "monthly", "0.8"),
        # High-intent comparison pages — keep in sync with COMPETITORS
        # in frontend/src/VsPage.tsx.
        ("/vs", "monthly", "0.88"),
        ("/vs/local-service-ads", "monthly", "0.85"),   # highest-intent of the set
        ("/vs/localiq", "monthly", "0.85"),
        ("/vs/brightlocal", "monthly", "0.85"),
        ("/vs/scorpion", "monthly", "0.85"),
        ("/vs/podium", "monthly", "0.85"),
        ("/vs/yext", "monthly", "0.85"),
        ("/vs/hibu", "monthly", "0.85"),
    ]
    rows = ""
    for path, freq, pri in core:
        rows += (f"  <url>\n    <loc>{BASE_URL}{path}</loc>\n"
                 f"    <lastmod>{lastmod}</lastmod>\n"
                 f"    <changefreq>{freq}</changefreq>\n"
                 f"    <priority>{pri}</priority>\n  </url>\n")
    # Only the ONE indexable page per trade. The other 40 city variants
    # canonicalise into these, and listing a canonicalised-away URL reports in
    # Search Console as "Alternate page with proper canonical tag" — noise, not
    # coverage. They stay live and crawlable; they just aren't submitted.
    canonical_slugs = [sg for sg in slugs if sg.endswith(f"-seo-{CANONICAL_CITY}")]
    for slug in canonical_slugs:
        rows += (f"  <url>\n    <loc>{BASE_URL}/lp/{slug}</loc>\n"
                 f"    <lastmod>{lastmod}</lastmod>\n"
                 f"    <changefreq>monthly</changefreq>\n"
                 f"    <priority>0.9</priority>\n  </url>\n")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + rows + "</urlset>\n")


def render_vercel(slugs):
    rewrites = []
    # 1. Clean-URL rewrite for each generated LP slug.
    for slug in slugs:
        rewrites.append({"source": f"/lp/{slug}", "destination": f"/lp/{slug}.html"})
    # 2. Hub + kept HTML pages.
    rewrites.append({"source": "/lp/industries", "destination": "/lp/industries.html"})
    rewrites.append({"source": "/lp/feedback", "destination": "/lp/feedback.html"})
    rewrites.append({"source": "/lp/reviews-admin", "destination": "/lp/reviews-admin.html"})
    rewrites.append({"source": "/lp/clients-admin", "destination": "/lp/clients-admin.html"})
    rewrites.append({"source": "/lp/outreach-admin", "destination": "/lp/outreach-admin.html"})
    # 2b. Interactive Growth Score page (hand-built static page; clean + /lp URLs).
    rewrites.append({"source": "/roadmap", "destination": "/lp/roadmap.html"})
    rewrites.append({"source": "/lp/roadmap", "destination": "/lp/roadmap.html"})
    # 2c. Hand-built client micro-site (Tampa Bay Power Clean) — clean + /lp URLs.
    #     These pages are NOT generated by this script, so they must be listed
    #     explicitly or regeneration would drop them (existing inbound links break).
    for path in (
        "tampa-bay-power-clean",
        "tampa-bay-power-clean/roof-cleaning",
        "tampa-bay-power-clean/house-washing",
        "tampa-bay-power-clean/paver-sealing",
    ):
        rewrites.append({"source": f"/{path}", "destination": f"/lp/{path}.html"})
        rewrites.append({"source": f"/lp/{path}", "destination": f"/lp/{path}.html"})
    # 3. Backend proxies — reviews + tracking (/t/*) + lead-gen live on Railway.
    rewrites.append({"source": "/reviews/(.*)",
                     "destination": "https://lola-backend-production.up.railway.app/reviews/$1"})
    rewrites.append({"source": "/t/(.*)",
                     "destination": "https://lola-backend-production.up.railway.app/t/$1"})
    rewrites.append({"source": "/lead-gen/(.*)",
                     "destination": "https://lola-backend-production.up.railway.app/lead-gen/$1"})
    rewrites.append({"source": "/reporting/(.*)",
                     "destination": "https://lola-backend-production.up.railway.app/reporting/$1"})
    # Per-prospect site concepts are server-rendered on Railway.
    rewrites.append({"source": "/preview/(.*)",
                     "destination": "https://lola-backend-production.up.railway.app/preview/$1"})
    # 4. Catch-all LAST.
    rewrites.append({"source": "/(.*)", "destination": "/index.html"})

    redirects = [
        {"source": old, "destination": new, "permanent": True}
        for old, new in OLD_TO_NEW
    ]
    # Vanity bare-slug SEO URLs (301 → the matching /lp page, or the hub when no
    # dedicated page exists). Preserved here so regeneration never drops the
    # inbound link equity these earn.
    for src, dest in VANITY_REDIRECTS.items():
        redirects.append({"source": src, "destination": dest, "permanent": True})

    # Retired routes. These MUST live here rather than being hand-added to
    # vercel.json: this function rewrites that file wholesale, so anything not
    # generated is silently dropped on the next regeneration — which is exactly
    # how the /retainer and /managed 301s went missing once already.
    #
    # Without the 301 each of these still resolves client-side, which is worse
    # than a redirect: Google gets a second indexable URL serving the same page.
    for src, dest in RETIRED_ROUTE_REDIRECTS.items():
        redirects.append({"source": src, "destination": dest, "permanent": True})

    # ── Host-aware domain migration (2026-09): coachtyalexander.com → coachtyleads.com
    # Every NON-homepage path on the OLD marketing domain 301s to the SAME path on the
    # new domain, so legacy /pricing, /lp/*, /vs/*, /growth-score, tracking and
    # case-study URLs already indexed, printed, or linked keep working after the move.
    #
    # The homepage ("/") is deliberately NOT redirected here. coachtyalexander.com is
    # slated to become a separate personal-training / athletics site, and its root must
    # stay free for that. `/:path+` matches one-OR-MORE path segments, so it never
    # matches the bare "/".
    #
    # Host-scoped: these fire ONLY when the request host is the old domain, so they are
    # INERT on coachtyleads.com and on *.vercel.app previews (safe to ship in a preview).
    # During migration both domains point at THIS project. Once coachtyalexander.com is
    # moved to the future training project, port these two rules into THAT project (or
    # set a Vercel domain-level redirect) so legacy marketing paths keep resolving. The
    # TEMPORARY whole-site (incl. homepage) redirect during migration is applied at the
    # Vercel Domains level, NOT here, so it can be lifted without a code change when the
    # training site launches. See docs/DOMAIN-MIGRATION.md.
    OLD_DOMAIN_HOSTS = ["coachtyalexander.com", "www.coachtyalexander.com"]
    host_redirects = [
        {
            "source": "/:path+",
            "has": [{"type": "host", "value": h}],
            "destination": "https://www.coachtyleads.com/:path+",
            "permanent": True,
        }
        for h in OLD_DOMAIN_HOSTS
    ]
    redirects = host_redirects + redirects

    obj = {"redirects": redirects, "rewrites": rewrites}
    return json.dumps(obj, indent=2) + "\n"


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #

def main():
    LP_DIR.mkdir(parents=True, exist_ok=True)

    slugs = []
    # Stable, predictable order: services outer, cities inner.
    for svc_slug, svc in SERVICES.items():
        for city_slug, city in CITIES.items():
            slug, html_doc = render_page(svc_slug, svc, city_slug, city)
            (LP_DIR / f"{slug}.html").write_text(html_doc, encoding="utf-8")
            slugs.append(slug)

    # Hub page.
    (LP_DIR / "industries.html").write_text(render_hub(), encoding="utf-8")

    # Sitemap + Vercel config.
    SITEMAP_PATH.write_text(render_sitemap(slugs), encoding="utf-8")
    VERCEL_PATH.write_text(render_vercel(slugs), encoding="utf-8")

    # Clean up stale hand-written pages (idempotent).
    removed = []
    for fname in STALE_FILES:
        p = LP_DIR / fname
        if p.exists():
            p.unlink()
            removed.append(fname)

    print(f"Generated {len(slugs)} landing pages -> {LP_DIR}")
    print(f"Generated industries.html, sitemap.xml, vercel.json")
    if removed:
        print(f"Removed {len(removed)} stale files: {', '.join(removed)}")
    else:
        print("No stale files to remove.")


if __name__ == "__main__":
    main()

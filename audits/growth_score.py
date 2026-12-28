"""
Growth Score rules: what counts as evidence, and what it is worth.

Pure functions, no network and no framework imports, so the scoring can be
tested on its own (see test_growth_score.py).

The one idea behind everything here is that a check ends in one of three ways:

  scored      we looked at THIS business's own listing or site. Earns its value.
  missing     we looked and it isn't there (no website, no Google listing, no
              reviews). Earns 0 and stays in the total.
  unverified  we could not look (an API was down or timed out). Earns nothing
              and is left out of the average, and the result is marked partial.

Before 2026-12-28 "missing" and "unverified" were the same thing, and any
Google result counted as the business's own listing. A made-up business with no
website scored 82 on another company's listing.
"""

from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher
from typing import Iterable, Optional
from urllib.parse import urlparse

CONFIDENCE_TO_SCORE = {"high": 90, "medium": 65, "low": 35}

SCORED, MISSING, UNVERIFIED = "scored", "missing", "unverified"

# Below this share of the weight, there isn't enough to put a number on.
MIN_CHECKED_WEIGHT = 50
# With a real chunk unseen (a fifth or more), a score never reads "top tier" (80+).
PARTIAL_CAP_WEIGHT = 20
PARTIAL_SCORE_CAP = 79


# ── Website ─────────────────────────────────────────────────

# A page on someone else's platform isn't the business's website. Grading it
# would hand the owner Facebook's speed and safety results.
_NOT_OWN_SITE = (
    "facebook.com", "fb.com", "fb.me", "instagram.com", "linkedin.com",
    "tiktok.com", "youtube.com", "youtu.be", "x.com", "twitter.com",
    "nextdoor.com", "linktr.ee", "yelp.com", "thumbtack.com", "angi.com",
    "homeadvisor.com", "bbb.org", "google.com", "goo.gl", "g.page",
)


def _host(url: str) -> str:
    raw = (url or "").strip().lower()
    if not raw:
        return ""
    try:
        host = urlparse(raw if "://" in raw else f"https://{raw}").hostname or ""
    except ValueError:
        return ""
    return host[4:] if host.startswith("www.") else host


def is_own_site(url: str) -> bool:
    host = _host(url)
    if "." not in host:
        return False
    return not any(host == h or host.endswith("." + h) for h in _NOT_OWN_SITE)


def website_to_check(raw: str) -> str:
    """
    The address to run website checks on, or "" when the business has no site
    of its own: "none", "n/a", "coming soon", a Facebook page and so on.
    """
    value = (raw or "").strip()
    if not value or re.search(r"\s", value) or not is_own_site(value):
        return ""
    if re.match(r"^https?://", value, re.IGNORECASE):
        return value
    return f"https://{value}"


_NO_SUCH_HOST = (
    "name or service not known",
    "nodename nor servname",
    "no address associated with hostname",
    "getaddrinfo failed",
    "nxdomain",
)


def website_status(website: str, page_speed: dict, page_seo: Optional[dict]) -> str:
    """
    "none"        no website of their own
    "not_found"   they gave an address, but no such site exists
    "checked"     the site answered at least one of our checks
    "unverified"  the site may well be fine, we just couldn't check it
    """
    if not website:
        return "none"
    if page_speed.get("ok") or (page_seo or {}).get("ok"):
        return "checked"
    error = str((page_seo or {}).get("error") or "").lower()
    if any(marker in error for marker in _NO_SUCH_HOST):
        return "not_found"
    return "unverified"


# ── Google listing ──────────────────────────────────────────

_LEGAL = {"llc", "inc", "co", "corp", "corporation", "company", "ltd", "llp", "pllc", "pc"}
_FILLER = {"the", "and", "of", "in", "a", "my", "our"}
# Words half the listings in a trade share. They support a match, never make one.
_COMMON = _FILLER | {
    "service", "services", "solution", "solutions", "pro", "pros", "professional",
    "expert", "experts", "group", "team", "son", "sons", "bros", "brothers",
    "family", "local", "best", "home", "house", "residential", "commercial",
    "contractor", "contractors", "contracting", "construction",
    "roof", "roofing", "roofer", "roofers", "gutter", "gutters",
    "plumbing", "plumber", "plumbers", "drain", "sewer",
    "hvac", "air", "ac", "heating", "cooling", "conditioning", "mechanical",
    "electric", "electrical", "electrician", "electricians",
    "pressure", "power", "soft", "wash", "washing", "softwash", "powerwash",
    "powerwashing", "exterior", "window",
    "cleaning", "cleaner", "cleaners", "pool", "pools", "spa",
    "pest", "control", "termite", "lawn", "landscape", "landscaping",
    "tree", "care", "maintenance", "repair", "repairs", "installation",
    "restoration", "remodeling", "painting", "painters", "garage", "door", "doors",
}

_STATES = {
    "alabama": "al", "alaska": "ak", "arizona": "az", "arkansas": "ar",
    "california": "ca", "colorado": "co", "connecticut": "ct", "delaware": "de",
    "florida": "fl", "georgia": "ga", "hawaii": "hi", "idaho": "id",
    "illinois": "il", "indiana": "in", "iowa": "ia", "kansas": "ks",
    "kentucky": "ky", "louisiana": "la", "maine": "me", "maryland": "md",
    "massachusetts": "ma", "michigan": "mi", "minnesota": "mn",
    "mississippi": "ms", "missouri": "mo", "montana": "mt", "nebraska": "ne",
    "nevada": "nv", "new hampshire": "nh", "new jersey": "nj",
    "new mexico": "nm", "new york": "ny", "north carolina": "nc",
    "north dakota": "nd", "ohio": "oh", "oklahoma": "ok", "oregon": "or",
    "pennsylvania": "pa", "rhode island": "ri", "south carolina": "sc",
    "south dakota": "sd", "tennessee": "tn", "texas": "tx", "utah": "ut",
    "vermont": "vt", "virginia": "va", "washington": "wa",
    "west virginia": "wv", "wisconsin": "wi", "wyoming": "wy",
}


def _words(text: str) -> list:
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c)).lower()
    text = text.replace("&", " and ").replace("+", " and ")
    # Mike's → mike, A.C. → ac, A-1 → a1. Everything else splits words.
    text = re.sub(r"['’]s\b", "", text)
    text = re.sub(r"['’.]", "", text)
    text = re.sub(r"\b(\w{1,2})-(\w{1,2})\b", r"\1\2", text)
    return [w for w in re.split(r"[^a-z0-9]+", text) if w and w not in _LEGAL]


def _same_word(a: str, b: str) -> bool:
    if a == b:
        return True
    if min(len(a), len(b)) < 4:
        return False
    return SequenceMatcher(None, a, b).ratio() >= 0.85


def _covered(words: Iterable[str], by: Iterable[str]) -> float:
    words, by = list(words), list(by)
    if not words:
        return 0.0
    return sum(any(_same_word(w, b) for b in by) for w in words) / len(words)


def names_match(asked: str, listed: str, city: str = "") -> bool:
    """Is `listed` the same business as `asked`, going by name alone?"""
    a, b = _words(asked), _words(listed)
    if not a or not b:
        return False
    if "".join(a) == "".join(b):
        return True

    place = set(_words(city))
    own_a = [w for w in a if w not in _COMMON and w not in place]
    own_b = [w for w in b if w not in _COMMON and w not in place]
    # "Tampa Roofing" has no word of its own, so only the full name will do.
    if not own_a or not own_b:
        return False

    # "Sunstate Roofing" and "Sun State Roofer": same name, same line of work.
    # Trade words compare by their first letters, so wash matches washing.
    trade_a = {w[:4] for w in a if w in _COMMON - _FILLER}
    trade_b = {w[:4] for w in b if w in _COMMON - _FILLER}
    same_trade = not trade_a or not trade_b or bool(trade_a & trade_b)
    if "".join(own_a) == "".join(own_b):
        return same_trade

    said_a = [w for w in a if w not in _FILLER]
    said_b = [w for w in b if w not in _FILLER]
    if len(said_a) == 1:
        # One word like "Ace" fits a lot of listings. Allow only trade words more.
        return _covered(own_a, own_b) == 1 and _covered(own_b, own_a) == 1
    return (
        _covered(own_a, own_b) >= 0.6
        and _covered(own_b, own_a) >= 0.5
        and _covered(said_a, said_b) >= 0.6
    )


def _state_in(text: str) -> str:
    """Two-letter state from "Tampa, FL" or "… Tampa, FL 33605, USA", else ""."""
    t = re.sub(r"\s+", " ", (text or "").strip().lower())
    t = re.sub(r",? (usa|united states)$", "", t)
    codes = set(_STATES.values())
    # Only where a state goes: after the city, then a ZIP, a comma or the end.
    for code in reversed(re.findall(r"[,\s]([a-z]{2})(?= \d{5}|,|$)", t)):
        if code in codes:
            return code
    tail = re.sub(r" \d{5}(-\d{4})?$", "", t).rsplit(",", 1)
    for name, code in _STATES.items():
        # "Tampa, Florida" or "Tampa Florida", but not "Kansas City".
        if tail[-1].strip() == name or (len(tail) == 1 and t.endswith(" " + name)
                                        and not t.endswith("west " + name)):
            return code
    return ""


def _digits(phone: str) -> str:
    d = re.sub(r"\D", "", phone or "")
    return d[-10:] if len(d) >= 10 else ""


def listing_matches(
    listing: dict, name: str, city: str = "", website: str = "", phone: str = ""
) -> bool:
    """
    True only when a Google listing is really the business that was asked about.
    Same website or same phone settles it. Otherwise the name has to match, in
    the same state when both sides say which.
    """
    if is_own_site(website) and _host(website) == _host(listing.get("website") or ""):
        return True
    if _digits(phone) and _digits(phone) == _digits(listing.get("phone") or ""):
        return True
    wanted, found = _state_in(city), _state_in(listing.get("address") or "")
    if wanted and found and wanted != found:
        return False
    # With no address there is no state to compare, so a different website of
    # its own means a different business with the same name.
    theirs = listing.get("website") or ""
    if not listing.get("address") and is_own_site(website) and is_own_site(theirs):
        return False
    return names_match(name, listing.get("name") or "", city)


def best_listing(
    listings: Iterable[dict], name: str, city: str = "", website: str = "", phone: str = ""
) -> dict:
    """
    The listing that is this business, or {}. When several could be, the same
    website or phone wins, then the exact name. St. Petersburg has both a
    "St. Pete Pressure Washing" and a "St Pete Pressure Wash".
    """
    def rank(listing: dict) -> int:
        if is_own_site(website) and _host(website) == _host(listing.get("website") or ""):
            return 0
        if _digits(phone) and _digits(phone) == _digits(listing.get("phone") or ""):
            return 0
        return 1 if _words(name) == _words(listing.get("name") or "") else 2

    fits = [p for p in listings if listing_matches(p, name, city, website, phone)]
    return min(fits, key=rank, default={})


def listing_status(business_info: dict) -> str:
    """"matched", "not_found" (Google answered, not this business) or "unverified"."""
    if business_info.get("ok"):
        return "matched"
    return "not_found" if business_info.get("searched") else "unverified"


# ── Score ───────────────────────────────────────────────────


def compute_home_services_score(
    page_speed: dict,
    business_info: dict,
    safe_browsing: dict,
    site: str = "checked",
) -> tuple:
    """
    Returns (total_score, category_scores, signal_status).

    `site` comes from website_status(). total_score is -1 when too little could
    be checked to put a number on it.
    """
    listing = listing_status(business_info)
    no_site = site in ("none", "not_found")

    def from_listing(value: int, present: bool = True) -> tuple:
        if listing == "unverified":
            return 0, UNVERIFIED
        if listing == "not_found" or not present:
            return 0, MISSING
        return value, SCORED

    def from_page_speed(key: str) -> tuple:
        if no_site:
            return 0, MISSING
        value = page_speed.get(key)
        if not page_speed.get("ok") or value is None:
            return 0, UNVERIFIED
        return value, SCORED

    # Reviews: 60% rating, 40% count (full marks for count at 50 reviews).
    rating = float(business_info.get("rating") or 0)
    review_count = int(business_info.get("review_count") or 0)
    review_score = int(
        0.6 * (rating / 5.0) * 100 + 0.4 * min(100, (review_count / 50.0) * 100)
    )

    # A listing that only shows a service area has no address to show, by design.
    placed = business_info.get("address") or business_info.get("service_area_only")
    local_pts = 50 * bool(placed) + 50 * bool(business_info.get("phone"))

    # Safe Browsing says "no threats" about addresses that don't exist, so a
    # clean answer only earns anything for a site we actually reached.
    if no_site:
        safety = (0, MISSING)
    elif not safe_browsing.get("ok"):
        safety = (0, UNVERIFIED)
    elif not safe_browsing.get("is_safe", True):
        safety = (0, SCORED)
    elif site != "checked":
        safety = (0, UNVERIFIED)
    else:
        safety = (100, SCORED)

    confidence = business_info.get("verification_confidence", "low")
    entries = [
        ("gbp_completeness", 25, *from_listing(CONFIDENCE_TO_SCORE.get(confidence, 35))),
        ("reviews", 20, *from_listing(review_score, review_count > 0)),
        ("mobile_speed", 20, *from_page_speed("performance")),
        ("seo_basics", 10, *from_page_speed("seo")),
        ("accessibility", 10, *from_page_speed("accessibility")),
        ("local_trust", 10, *from_listing(local_pts)),
        ("safety", 5, *safety),
    ]

    categories = {name: {"score": int(v)} for name, _, v, _ in entries}
    signals = {
        name: {
            "weight": w,
            "value": int(v),
            "available": status != UNVERIFIED,
            "status": status,
        }
        for name, w, v, status in entries
    }

    checked_weight = sum(w for _, w, _, s in entries if s != UNVERIFIED)
    partial = checked_weight < 100
    nothing_seen = not any(s == SCORED for *_, s in entries)
    if checked_weight < MIN_CHECKED_WEIGHT or (partial and nothing_seen):
        return -1, categories, signals

    earned = sum(w * v for _, w, v, s in entries if s != UNVERIFIED)
    total = max(0, min(100, int(round(earned / checked_weight))))
    if 100 - checked_weight >= PARTIAL_CAP_WEIGHT:
        total = min(total, PARTIAL_SCORE_CAP)
    return total, categories, signals


def score_basis(signals: dict, site: str, business_info: dict) -> dict:
    """What the number rests on, for the report to say out loud."""
    unverified = [k for k, s in signals.items() if s["status"] == UNVERIFIED]
    return {
        "website": site,
        "listing": listing_status(business_info),
        "partial": bool(unverified),
        "unverified": unverified,
    }

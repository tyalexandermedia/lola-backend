# ============================================================
# LOLA SEO BACKEND — 2026 EDITION (Phase 1)
# Home services SEO audit engine
# ============================================================

import os
import uuid
import asyncio
import hashlib
import hmac
import json
import traceback
from pathlib import Path
from datetime import datetime, timedelta
from typing import Optional, List

# CRITICAL: load_dotenv MUST run before any project module is imported. Many
# of our modules (api_clients.google_apis, outreach.sender, etc.) read env
# vars at module-load time, so the .env values need to be in os.environ
# before those import statements execute. Reordering this caused unsubscribe
# tokens to return 403 and Google API calls to silently no-op even when keys
# were set in .env.
from dotenv import load_dotenv

dotenv_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=dotenv_path)
print(f"Loaded .env from {dotenv_path} (exists={dotenv_path.exists()})")

import httpx
from fastapi import FastAPI, HTTPException, Header, Request
from fastapi.responses import RedirectResponse, Response, PlainTextResponse, HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from db.database import (
    init_db,
    save_audit,
    get_percentile,
    get_recent_leads,
    get_audit_by_id,
    count_audits,
)
from db.leads import (
    init_leads_table,
    upsert_lead,
    get_warm_leads,
    classify_temperature,
    lead_counts,
)
from db.followups import (
    init_followups_table,
    enroll as enroll_followup,
    mark_purchased as mark_followup_purchased,
)
from followup.runner import (
    run_loop as followup_run_loop,
    process_due as followup_process_due,
    stats as followup_stats,
    followup_enabled,
    first_delay_sec as followup_first_delay,
    build_first_delay_sec as followup_build_first_delay,
)
from db.pricing import (
    init_pricing_table,
    get_founding_count,
    record_founding_signup,
    standard_price_for_count,
    FOUNDING_CAP,
)
from db.api_cache import (
    init_cache_table,
    cache_stats,
    cache_purge_expired,
    audits_today_count,
)
from db.applications import (
    init_applications_table,
    save_application,
    get_recent_applications,
)
from api_clients.google_apis import (
    API_STATUS,
    ApiBudget,
    get_page_speed,
    get_safe_browsing,
    get_business_info,
    get_competitors,
)
from db.outreach import (
    init_outreach_tables,
    suppress as suppress_email,
    mark_audit_submitted,
    mark_event,
    mark_replied,
    stats as outreach_stats,
    recent_sends as outreach_recent_sends,
)
from db.prospects import (
    init_prospect_tables,
    upsert_prospect,
    list_prospects,
    get_prospect,
    update_prospect_status,
    pipeline_stats,
    STATUSES as PROSPECT_STATUSES,
)
from db.tracking import (
    init_tracking_tables,
    log_event,
    counts_for_slug,
    counts_by_source,
    attributed_value,
    funnel_for_slug,
    trend_deltas,
    cost_per_lead,
    annualized_value,
    recent_events,
    log_call,
    update_call_status,
    call_quality_stats,
    recent_calls_admin,
    save_gsc_snapshot,
    get_gsc_snapshot,
    save_provider_snapshot,
    get_provider_snapshot,
    save_cwv,
    cwv_history,
    EVENT_TYPES,
)
from db.revenue import (
    init_revenue_tables,
    create_estimate,
    complete_action as revenue_complete_action,
    link_won_job_to_opportunity,
    list_actions as revenue_list_actions,
    list_estimates,
    list_opportunities,
    revenue_summary,
    update_estimate_status,
    update_opportunity_status,
    upsert_opportunity,
)
from agents.revenue_agent.main import run_revenue_agent
from db.reviews import review_counts_for_slug
from db.reporting import set_gbp_credentials
from agents.reporting_agent.data_fetcher import fetch_search_metrics
from api_clients.search_providers import fetch_gbp_performance, fetch_bing_webmaster
from api_clients.ghl import (
    push_growth_score_lead,
    push_application_lead,
    push_customer,
    posthog_capture,
    ghl_enabled,
)
from api_clients.stripe_checkout import (
    create_checkout_session,
    checkout_sessions_enabled,
    plan_is_chargeable,
)

# Lola personal command-center (Daily Brief) — see docs/LOLA-COMMAND-CENTER-AUDIT.md
from db.lola_items import (
    init_lola_items_table,
    create_item,
    set_status,
    set_scoreboard,
    WORKSPACES,
    WORKSPACE_LABELS,
)
from services.priority import build_brief
from services.brief_ingest import refresh_all as brief_refresh_all
from outreach.sender import make_unsub_token
from db.reviews import init_reviews_tables
from reviews.routes import router as reviews_router
from reviews.sms import send_growth_score_sms, send_sms, twilio_enabled
from db.mctb import (
    init_mctb_tables,
    get_config as mctb_get_config,
    upsert_config as mctb_upsert_config,
    already_texted as mctb_already_texted,
    record_texted as mctb_record_texted,
    is_missed as mctb_is_missed,
    render_text as mctb_render_text,
    stats as mctb_stats,
    stats_all as mctb_stats_all,
    mctb_globally_enabled,
)
from db.case_studies import (
    init_case_studies_table,
    get_latest_run,
    get_run_history,
    get_all_history_for_slug,
)
from case_studies.configs import CASE_STUDIES
from case_studies.tracker import run_case_study_snapshot, case_study_exists, _load_case_study
from db.reporting import (
    init_reporting_tables,
    get_active_clients,
    upsert_client as reporting_upsert_client,
    get_recent_sends as reporting_recent_sends,
    add_task as reporting_add_task,
    delete_task as reporting_delete_task,
    list_tasks_for_slug as reporting_list_tasks,
    get_tasks_grouped as reporting_tasks_grouped,
    TASK_CATEGORIES,
    TASK_STATUSES,
    check_lock,
    claim_lock,
    release_lock,
    locks_for_slug,
    list_all_locks,
    recent_locks_public,
    LOCK_TIER_QUOTAS,
)
from agents.reporting_agent.main import run_for_client, run_weekly_for_all_active
from agents.reporting_agent.playbooks import (
    get_playbook,
    suggest_money_keywords,
    suggest_ai_mode_prompts,
    PLAYBOOKS,
)
from db.enhancements import (
    init_enhancements_table,
    get_enhancement,
    save_enhancement,
)
from agents.enhancement_agent.enhancer import (
    generate_enhancement,
    EnhancementError,
    ANTHROPIC_MODEL as ENHANCEMENT_MODEL,
)

app = FastAPI(title="Lola SEO", version="4.0")

# CORS origins. Always union the env var with the production domain + localhost
# so a stale/whitespace-broken ALLOWED_ORIGINS env var can't take the site down.
# Each entry is .strip()'d because Starlette does exact string match — a single
# leading space ("  https://...") silently breaks the match.
_REQUIRED_ORIGINS = {
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
    # coachtyalexander.com kept live during the domain migration; remove once it
    # is handed to the future training site. coachtyleads.com is the new home.
    "https://www.coachtyalexander.com",
    "https://www.coachtyleads.com",
    "https://coachtyleads.com",
}
_env_origins = {
    o.strip()
    for o in (os.getenv("ALLOWED_ORIGINS") or "").split(",")
    if o.strip()
}
origins = sorted(_REQUIRED_ORIGINS | _env_origins)
print(f"[cors] allow_origins = {origins}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    await init_db()
    await init_leads_table()
    await init_pricing_table()
    await init_cache_table()
    await init_outreach_tables()
    await init_prospect_tables()
    await init_tracking_tables()
    await init_revenue_tables()
    await init_applications_table()
    await init_reviews_tables()
    await init_case_studies_table()
    await init_reporting_tables()
    await init_enhancements_table()
    await init_swarm_tables()
    await init_followups_table()
    await init_mctb_tables()
    await init_lola_items_table()
    await init_preview_tables()
    await cache_purge_expired()

    # Growth Score follow-up sequencer. Dormant until an email/SMS provider is
    # configured, and only ever touches leads enrolled AFTER this deploy, so
    # switching it on never retro-blasts the back catalogue.
    if followup_enabled():
        asyncio.create_task(followup_run_loop())


app.include_router(reviews_router)

from db.previews import (
    init_preview_tables,
    create_preview,
    get_preview,
    list_previews,
    bump_view,
)
from preview_site import render_preview_html

from lead_gen import router as lead_gen_router  # noqa: E402

app.include_router(lead_gen_router)

from swarm.routes import router as swarm_router  # noqa: E402
from swarm.memory import init_swarm_tables  # noqa: E402

app.include_router(swarm_router)

from audits.page_seo_checks import (  # noqa: E402
    run_page_seo_checks,
    to_recommendations as page_seo_to_recommendations,
)
from audits.schema_generator import suggested_schemas_for_audit  # noqa: E402


GOOGLE_PAGESPEED_KEY = os.getenv("GOOGLE_PAGESPEED_API_KEY", "").strip() or None
GOOGLE_PLACES_KEY = os.getenv("GOOGLE_PLACES_API_KEY", "").strip() or None
GOOGLE_SAFE_BROWSING_KEY = os.getenv("GOOGLE_SAFE_BROWSING_API_KEY", "").strip() or None
GOOGLE_CUSTOM_SEARCH_KEY = os.getenv("GOOGLE_CUSTOM_SEARCH_API_KEY", "").strip() or None
GOOGLE_CUSTOM_SEARCH_CX = os.getenv("GOOGLE_CUSTOM_SEARCH_CX", "").strip() or None
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip() or None
BREVO_LIST_ID = os.getenv("BREVO_LIST_ID", "2").strip()
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip() or None
AUDIT_FROM_EMAIL = os.getenv(
    "AUDIT_FROM_EMAIL", "Coach Ty (Lola) <ty@tyalexandermedia.com>"
).strip()
AUDIT_REPLY_TO_EMAIL = os.getenv(
    "AUDIT_REPLY_TO_EMAIL", "ty@tyalexandermedia.com"
).strip()
PUBLIC_APP_URL = os.getenv("PUBLIC_APP_URL", "https://www.coachtyleads.com").rstrip("/")

# The one live Payment Link — $397/month, matching the frontend's
# DEFAULT_MONTHLY_URL. Env-overridable so a test-mode link can be swapped in
# without a code change.
#
# Three constants were retired here: STRIPE_SPRINT_URL ($197 DIY),
# STRIPE_RETAINER_URL ($997 build) and STRIPE_DIY_URL. Their defaults were live
# Payment Links for tiers that no longer exist — quoted from inside an email
# that was still selling them to every Growth Score lead.
STRIPE_MONTHLY_URL = os.getenv(
    "STRIPE_MONTHLY_URL", "https://buy.stripe.com/00w3cu8e6g3lcLTcTD3oA0c"
).strip()

# Stripe API secret + webhook signing secret — power server-side verification
# of Checkout Sessions (so /diy can't be unlocked by guessing a URL param) and
# fulfillment on payment. Both optional: unset → verification returns
# "unconfigured" and the webhook 200s without doing anything.
STRIPE_SECRET_KEY = os.getenv("STRIPE_SECRET_KEY", "").strip()
STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET", "").strip()
# Amount (in cents) → which tier was bought, for fulfillment + gating. This is
# the FLOOR the webhook treats as "the monthly plan," independent of the display
# price. Default 39700 ($397) matches the legacy live Payment Link; the 2026-10-30
# reprice moved the published price to $497 — set STRIPE_MONTHLY_AMOUNT=49700 when
# the $497 link goes live. Anything at/above the floor already classifies as the
# monthly, so a $497 charge is recognised without a code change.
STRIPE_MONTHLY_AMOUNT = int(os.getenv("STRIPE_MONTHLY_AMOUNT", "39700"))

HOME_SERVICES_TYPES = {
    "soft wash",
    "roofing",
    "hvac",
    "plumbing",
    "pest",
    "landscaping",
    "pool service",
    "other",
}

# API_STATUS + the four Google helpers now live in api_clients/google_apis.py
# (imported above). This file keeps audit orchestration only.

# Hard cap on outbound calls per audit run — guard against accidental loops
# and to keep per-audit cost bounded. The new Places API is single-call so the
# default drops from 6 to 5: 1 PSI + 1 Places + 1 SafeBrowsing + 1 CustomSearch
# + 1 slot of headroom.
AUDIT_API_BUDGET = int(os.getenv("AUDIT_API_BUDGET", "5"))
API_TIMEOUT = float(os.getenv("API_TIMEOUT", "8.0"))

# Daily ceiling on /audit calls — prevents abuse + runaway Google bills.
AUDIT_DAILY_LIMIT = int(os.getenv("AUDIT_DAILY_LIMIT", "100"))


# ── REQUEST / RESPONSE MODELS ───────────────────────────────


class AuditRequest(BaseModel):
    business_name: str
    website: str
    city: str
    business_type: str = "soft wash"
    # Phone is the primary contact for the Growth Score (required on the form);
    # email is optional. Keep both so a phone-only lead isn't dropped.
    phone: str = ""
    email: str = ""
    sms_consent: bool = False


class AuditRevenueLeak(BaseModel):
    monthly_leak: int
    annual_leak: int
    missed_calls_per_month: int
    avg_job_value: int
    recovery_potential: int
    recovery_calls: int
    payback_months: int


class Recommendation(BaseModel):
    title: str
    detail: str
    impact: str  # critical | high | medium | low
    effort: str  # low | medium | high
    category: str


class AuditResponse(BaseModel):
    audit_id: str
    business_name: str
    website: str
    city: str
    business_type: str
    email: str
    total_score: int
    grade: str
    grade_label: str
    percentile: int
    segment: str
    lola_message: str
    revenue_leak: AuditRevenueLeak
    page_speed: dict
    safety: dict
    business_info: dict
    competitors: List[dict]
    categories: dict
    signals: dict
    recommendations: List[Recommendation]
    page_seo: Optional[dict] = None
    agent_readiness: Optional[dict] = None


class LeadItem(BaseModel):
    id: str
    email: str
    business_name: str
    website: str
    city: str
    business_type: str
    total_score: int
    grade: str
    revenue_leak: int
    segment: str
    created_at: str
    lead_score: Optional[int] = None
    temperature: Optional[str] = None


class LeadsResponse(BaseModel):
    leads: List[LeadItem]


# ── HOME SERVICES JOB VALUES ────────────────────────────────

JOB_VALUES = {
    "soft wash": 500,
    "roofing": 8000,
    "hvac": 650,
    "plumbing": 400,
    "pest": 250,
    "landscaping": 350,
    "pool service": 200,  # spec: per-service avg; recurring contracts add LTV
    "other": 400,         # default for "Other Florida home-service trade"
    "default": 500,
}


def normalize_business_type(value: str) -> str:
    v = (value or "").strip().lower()
    return v if v in HOME_SERVICES_TYPES else "default"


def calculate_revenue_leak(business_type: str, score: int) -> dict:
    job_value = JOB_VALUES.get(business_type.lower(), JOB_VALUES["default"])

    def missed_calls_for(s: int) -> int:
        if s >= 90:
            return 3
        if s >= 80:
            return 8
        if s >= 70:
            return 15
        if s >= 60:
            return 25
        if s >= 50:
            return 40
        return 60

    missed_calls = missed_calls_for(score)
    monthly_leak = missed_calls * job_value
    annual_leak = monthly_leak * 12

    improved_score = min(score + 25, 100)
    improved_leak = missed_calls_for(improved_score) * job_value
    recovery_potential = monthly_leak - improved_leak

    return {
        "monthly_leak": int(monthly_leak),
        "annual_leak": int(annual_leak),
        "missed_calls_per_month": missed_calls,
        "avg_job_value": int(job_value),
        "recovery_potential": int(recovery_potential),
        "recovery_calls": int(recovery_potential / job_value) if job_value > 0 else 0,
        "payback_months": (
            max(1, int(7200 / (recovery_potential / 12))) if recovery_potential > 0 else 0
        ),
    }


def get_grade(score: int) -> tuple:
    if score < 0:
        return "?", "Incomplete Audit"
    if score >= 90:
        return "A", "Best in Show"
    if score >= 80:
        return "B", "Solid Foundation"
    if score >= 70:
        return "C", "Needs Work"
    if score >= 60:
        return "D", "Needs Training"
    return "F", "Off the Leash"



# ── PHASE 1 HOME SERVICES SCORING ───────────────────────────
#
# Home services contractors rank on GBP completeness, reviews, mobile speed,
# and local trust. Weights below reflect that priority. Each signal is 0-100;
# missing signals are excluded from the denominator (graceful degradation, not
# a zero penalty for an unavailable API).

CONFIDENCE_TO_SCORE = {"high": 90, "medium": 65, "low": 35}


def compute_agent_readiness_score(
    page_speed: dict, business_info: dict, safe_browsing: dict
) -> dict:
    """
    Phase 1 Agent Readiness Score — how prepared is this business to be
    SURFACED by AI search agents (ChatGPT, Perplexity, Google AI Overviews,
    Gemini) when they answer "best <service> in <city>" queries.

    Computed from existing audit signals — no extra API calls. Returns:
        { "score": int 0-100, "grade": "A".."F", "categories": [...] }

    Per the spec, the five categories sum to 100:
        Entity Clarity        (25 pts)  GMB completeness + verification
        Multi-Source Presence (25 pts)  Citations + NAP consistency
        Review Velocity       (20 pts)  Rating + count
        Content Depth         (15 pts)  Lighthouse SEO + accessibility
        Technical Foundation  (15 pts)  Lighthouse performance + safety
    """
    bi_ok = bool(business_info.get("ok", False))
    confidence = business_info.get("verification_confidence", "low")
    rating = float(business_info.get("rating") or 0)
    review_count = int(business_info.get("review_count") or 0)
    ps_ok = bool(page_speed.get("ok", False))
    sb_ok = bool(safe_browsing.get("ok", False))
    is_safe = bool(safe_browsing.get("is_safe", True))

    # 1. Entity Clarity (25) — GMB completeness signal
    confidence_pts = {"high": 100, "medium": 65, "low": 35}.get(confidence, 35)
    entity_pts = int(25 * (confidence_pts / 100)) if bi_ok else 0

    # 2. Multi-Source Presence (25) — proxied by GBP presence + has-website
    has_website = bool(business_info.get("website"))
    has_phone = bool(business_info.get("phone"))
    has_address = bool(business_info.get("address"))
    nap_score = sum([has_website, has_phone, has_address]) / 3
    multi_pts = int(25 * nap_score) if bi_ok else 0

    # 3. Review Velocity & Recency (20)
    if bi_ok and review_count > 0:
        rating_pts = (rating / 5.0) if rating else 0
        # 50 reviews → full credit
        count_pts = min(1.0, review_count / 50.0)
        review_pts = int(20 * (0.6 * rating_pts + 0.4 * count_pts))
    else:
        review_pts = 0

    # 4. Content Depth (15) — Lighthouse SEO + a11y
    if ps_ok:
        content_pts = int(15 * ((page_speed.get("seo", 50) + page_speed.get("accessibility", 50)) / 200))
    else:
        content_pts = 0

    # 5. Technical Foundation (15) — Lighthouse perf + Safe Browsing clean
    if ps_ok:
        perf_component = page_speed.get("performance", 50) / 100
        safety_component = 1.0 if (not sb_ok or is_safe) else 0.0
        tech_pts = int(15 * (0.7 * perf_component + 0.3 * safety_component))
    else:
        tech_pts = 0

    raw_total = entity_pts + multi_pts + review_pts + content_pts + tech_pts
    score = max(0, min(100, raw_total))

    if score >= 85:
        grade = ("A", "Agent-Ready")
    elif score >= 70:
        grade = ("B", "Mostly Ready")
    elif score >= 55:
        grade = ("C", "Needs Work")
    elif score >= 40:
        grade = ("D", "Largely Invisible")
    else:
        grade = ("F", "Invisible to AI")

    return {
        "score": score,
        "grade": grade[0],
        "grade_label": grade[1],
        "categories": [
            {"name": "Entity Clarity", "score": int(entity_pts / 25 * 100), "weight": 25, "value": entity_pts, "available": bi_ok},
            {"name": "Multi-Source Presence", "score": int(multi_pts / 25 * 100), "weight": 25, "value": multi_pts, "available": bi_ok},
            {"name": "Review Velocity", "score": int(review_pts / 20 * 100) if review_pts else 0, "weight": 20, "value": review_pts, "available": bi_ok and review_count > 0},
            {"name": "Content Depth", "score": int(content_pts / 15 * 100), "weight": 15, "value": content_pts, "available": ps_ok},
            {"name": "Technical Foundation", "score": int(tech_pts / 15 * 100), "weight": 15, "value": tech_pts, "available": ps_ok},
        ],
    }


def compute_home_services_score(
    page_speed: dict, business_info: dict, safe_browsing: dict
) -> tuple:
    """Returns (total_score, category_scores, signal_status)."""
    entries = []

    # GBP completeness — 25%
    confidence = business_info.get("verification_confidence", "low")
    entries.append(
        (
            "gbp_completeness",
            25,
            CONFIDENCE_TO_SCORE.get(confidence, 35),
            bool(business_info.get("ok", False)),
        )
    )

    # Reviews + rating — 20%
    rating = float(business_info.get("rating") or 0)
    review_count = int(business_info.get("review_count") or 0)
    if business_info.get("ok") and review_count > 0:
        rating_pts = (rating / 5.0) * 100 if rating else 0
        count_pts = min(100, (review_count / 50.0) * 100)
        review_score = int(0.6 * rating_pts + 0.4 * count_pts)
    else:
        review_score = 0
    entries.append(
        (
            "reviews",
            20,
            review_score,
            bool(business_info.get("ok", False)) and review_count > 0,
        )
    )

    # Mobile speed — 20%
    entries.append(
        ("mobile_speed", 20, page_speed.get("performance", 50), bool(page_speed.get("ok", False)))
    )

    # SEO basics (Lighthouse SEO) — 10%
    entries.append(
        ("seo_basics", 10, page_speed.get("seo", 50), bool(page_speed.get("ok", False)))
    )

    # Accessibility — 10%
    entries.append(
        (
            "accessibility",
            10,
            page_speed.get("accessibility", 50),
            bool(page_speed.get("ok", False)),
        )
    )

    # Local trust (address + phone present) — 10%
    local_pts = 0
    if business_info.get("address"):
        local_pts += 50
    if business_info.get("phone"):
        local_pts += 50
    entries.append(("local_trust", 10, local_pts, bool(business_info.get("ok", False))))

    # Safe browsing — 5%. Only counted when the API actually responded;
    # otherwise we have no idea whether the site is safe, so we say so
    # instead of optimistically pretending it's clean.
    sb_ok = bool(safe_browsing.get("ok", False))
    entries.append(
        ("safety", 5, 100 if safe_browsing.get("is_safe", True) else 0, sb_ok)
    )

    available_weight = sum(w for _, w, _, ok in entries if ok)
    total_weight = sum(w for _, w, _, _ in entries)

    # If fewer than 30% of total weight is available, we don't have enough
    # signal to grade fairly. Return an explicit "incomplete" sentinel and let
    # the endpoint surface that to the UI.
    if available_weight < total_weight * 0.30:
        return -1, {name: {"score": int(v)} for name, _, v, _ in entries}, {
            name: {"weight": w, "value": int(v), "available": bool(ok)}
            for name, w, v, ok in entries
        }

    weighted = sum(w * v for _, w, v, ok in entries if ok)
    total_score = int(round(weighted / available_weight))
    total_score = max(0, min(100, total_score))

    category_scores = {name: {"score": int(v)} for name, _, v, _ in entries}
    signal_status = {
        name: {"weight": w, "value": int(v), "available": bool(ok)}
        for name, w, v, ok in entries
    }
    return total_score, category_scores, signal_status


# ── RECOMMENDATIONS ───────────────────────────────────────
#
# Signal-driven, ranked, capped at 5. Customers don't need 12 things to do —
# they need the next 3-5. Sort by impact desc, then effort asc, so the highest
# value / lowest effort move is always first.

_IMPACT_RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3}
_EFFORT_RANK = {"low": 0, "medium": 1, "high": 2}


def generate_recommendations(
    business_info: dict, page_speed: dict, safety: dict
) -> List[dict]:
    recs: List[dict] = []

    # Safety first — a flagged site beats every other priority.
    if not safety.get("is_safe", True):
        recs.append({
            "title": "Critical: site flagged by Safe Browsing",
            "detail": "Google may show visitors a security warning. Resolve the flagged content before anything else.",
            "impact": "critical",
            "effort": "high",
            "category": "safety",
        })

    bi_ok = bool(business_info.get("ok"))
    rating = float(business_info.get("rating") or 0)
    review_count = int(business_info.get("review_count") or 0)
    confidence = business_info.get("verification_confidence", "low")

    if bi_ok and review_count == 0:
        recs.append({
            "title": "Get your first 10 Google reviews",
            "detail": "Zero reviews kills click-through. Text the last 20 completed jobs a short ask + your GBP link. Aim for 10 in two weeks.",
            "impact": "critical",
            "effort": "low",
            "category": "reviews",
        })
    elif bi_ok and review_count < 20:
        recs.append({
            "title": f"Push past 20 reviews (you have {review_count})",
            "detail": "20+ is the credibility cliff most homeowners scan for. Ask after every paid job — text + email + a card with a QR.",
            "impact": "high",
            "effort": "low",
            "category": "reviews",
        })

    if rating > 0 and rating < 4.3:
        recs.append({
            "title": f"Lift your average rating from {rating:.1f}★",
            "detail": "Reply to every existing review (especially 1-3 stars — be calm and specific). Then ask happy customers directly. New 5s bury old 1s faster than you'd think.",
            "impact": "high",
            "effort": "low",
            "category": "reviews",
        })

    if bi_ok and confidence in ("low", "medium"):
        missing = []
        if not business_info.get("website"):
            missing.append("website link")
        if not business_info.get("phone"):
            missing.append("phone number")
        if not business_info.get("address"):
            missing.append("address")
        detail = (
            "Add: " + ", ".join(missing) + "."
            if missing
            else "Fill every field — photos, hours, services list, description, and attributes. Incomplete profiles get outranked by complete ones in the same zip code."
        )
        recs.append({
            "title": "Complete your Google Business Profile",
            "detail": detail,
            "impact": "high",
            "effort": "low",
            "category": "gbp",
        })

    ps_ok = bool(page_speed.get("ok"))
    perf = page_speed.get("performance", 100)
    seo = page_speed.get("seo", 100)
    a11y = page_speed.get("accessibility", 100)

    if ps_ok and perf < 50:
        recs.append({
            "title": f"Mobile speed is hurting you ({perf}/100)",
            "detail": "Compress every hero image to WebP under 200KB. Lazy-load below the fold. Turn off any analytics/chat scripts that block first paint. This is the #1 lever for tap-to-call rates.",
            "impact": "high",
            "effort": "medium",
            "category": "mobile_speed",
        })
    elif ps_ok and perf < 75:
        recs.append({
            "title": f"Tune up mobile speed ({perf}/100 → aim for 80+)",
            "detail": "Audit your largest two images and your slowest third-party script. Two changes usually move this 15+ points.",
            "impact": "medium",
            "effort": "low",
            "category": "mobile_speed",
        })

    if ps_ok and seo < 80:
        recs.append({
            "title": "Tighten on-page SEO basics",
            "detail": "Unique title tag and meta description per service page. Put city + service in the H1. Fix any 4xx links you have.",
            "impact": "medium",
            "effort": "low",
            "category": "seo_basics",
        })

    if ps_ok and a11y < 80:
        recs.append({
            "title": "Fix accessibility hits",
            "detail": "Add alt text to images, fix color contrast, label form inputs. Google quietly rewards accessible sites and the work doubles as conversion polish.",
            "impact": "low",
            "effort": "low",
            "category": "accessibility",
        })

    # Always-on contractor playbook moves, but only added if we have headroom.
    # We never want to push generic advice over data-driven advice.
    headroom = 5 - len(recs)
    fallback_picks = [
        {
            "title": "Post one photo to your GBP every week",
            "detail": "Before/after, crew on site, equipment shots. Google ranks fresh profiles higher and photos lift click-through by ~30%.",
            "impact": "medium",
            "effort": "low",
            "category": "general",
        },
        {
            "title": "One service-area page per city you cover",
            "detail": "Examples: /soft-wash-tampa, /soft-wash-clearwater. Each gets its own GBP-aligned title and 200-400 words specific to that area.",
            "impact": "medium",
            "effort": "medium",
            "category": "general",
        },
        {
            "title": "Click-to-call button above the fold on mobile",
            "detail": "Big, gold, sticky. If a homeowner has to scroll to find your number, the lead is already cold.",
            "impact": "medium",
            "effort": "low",
            "category": "general",
        },
    ]
    for f in fallback_picks[:headroom]:
        recs.append(f)

    recs.sort(
        key=lambda r: (
            _IMPACT_RANK.get(r["impact"], 9),
            _EFFORT_RANK.get(r["effort"], 9),
        )
    )
    return recs[:5]


# ── BREVO + RESEND ─────────────────────────────────────────


async def send_to_brevo(
    client: httpx.AsyncClient,
    email: str,
    business_name: str,
    city: str,
    business_type: str,
    total_score: int,
    revenue_leak: dict,
    grade: str,
    grade_label: str,
    temperature: str,
) -> bool:
    if not BREVO_API_KEY:
        return False
    try:
        payload = {
            "email": email,
            "attributes": {
                "BUSINESS_NAME": business_name,
                "CITY": city,
                "BUSINESS_TYPE": business_type,
                "SEO_SCORE": total_score,
                "SEO_GRADE": grade,
                "SEO_GRADE_LABEL": grade_label,
                "MONTHLY_LEAK": revenue_leak.get("monthly_leak", 0),
                "ANNUAL_LEAK": revenue_leak.get("annual_leak", 0),
                "MISSED_CALLS": revenue_leak.get("missed_calls_per_month", 0),
                "RECOVERY_POTENTIAL": revenue_leak.get("recovery_potential", 0),
                "PAYBACK_MONTHS": revenue_leak.get("payback_months", 0),
                "LOLA_TEMPERATURE": temperature,
                "AUDIT_SOURCE": "lola_seo",
                "AUDIT_DATE": datetime.now().isoformat(),
            },
            "listIds": [int(BREVO_LIST_ID)],
            "updateEnabled": True,
        }
        resp = await client.post(
            "https://api.brevo.com/v3/contacts",
            json=payload,
            headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json"},
            timeout=API_TIMEOUT,
        )
        return resp.status_code in (200, 201)
    except Exception as e:
        print(f"Brevo error: {e}")
        return False


def _derive_first_name(business_name: str, email: str) -> str:
    """
    Best-effort first name for greeting. Falls back gracefully:
      1) email local-part if it looks like a first name (single word ≤16 chars, alpha)
      2) first word of business_name if non-generic
      3) "there"
    """
    if email and "@" in email:
        local = email.split("@", 1)[0].split("+", 1)[0]
        # Strip common separators, take first chunk
        first_chunk = local.replace(".", " ").replace("_", " ").replace("-", " ").split()[0] if local else ""
        if first_chunk and first_chunk.isalpha() and len(first_chunk) <= 16:
            return first_chunk.capitalize()
    if business_name:
        return business_name.split()[0]
    return "there"


# A/B test subject — round-robined by audit_id hash so users hitting the same
# audit twice see the same subject (no inconsistency on resend).
def _pick_subject(business_name: str, monthly_leak: int, audit_id: str) -> str:
    leak_fmt = f"${monthly_leak:,}"
    variants = [
        f"{business_name} — your Growth Score's in (and there's {leak_fmt}/mo on the table)",
        f"[{business_name}] Lola sniffed out {leak_fmt}/mo leaking from your site",
    ]
    return variants[hash(audit_id) % 2]


async def send_audit_email(
    client: httpx.AsyncClient,
    to_email: str,
    business_name: str,
    total_score: int,
    grade: str,
    grade_label: str,
    monthly_leak: int,
    lola_message: str,
    audit_id: str,
) -> bool:
    if not RESEND_API_KEY:
        print("Resend skipped: RESEND_API_KEY not configured.")
        return False

    first_name = _derive_first_name(business_name, to_email)
    tier_label = f"{grade_label} ({grade} tier)"
    monthly_fmt = f"${monthly_leak:,}"
    yearly_fmt = f"${monthly_leak * 12:,}"
    report_url = f"{PUBLIC_APP_URL}/r/{audit_id}"
    pricing_url = f"{PUBLIC_APP_URL}/pricing"
    apply_url = f"{PUBLIC_APP_URL}/apply"
    subject = _pick_subject(business_name, monthly_leak, audit_id)

    # Live founding-counter for the P.S. — falls back gracefully if DB hiccups.
    try:
        founding_used = await get_founding_count("growth")
        founding_remaining = max(0, FOUNDING_CAP - founding_used)
    except Exception:
        founding_remaining = FOUNDING_CAP  # safe fallback — never says "0 left" on error
    founding_line = (
        "P.P.S. — Our launch commitment: we agree the launch scope and the search terms "
        "we track before any work starts, and if we don't finish the agreed foundation in "
        "the launch window for reasons on our side, we keep working at no extra management "
        "charge until it's done."
    )

    # Plain-text fallback (Gmail uses this for the preview pane + accessibility)
    text = f"""Hey {first_name},

Lola finished sniffing around {business_name}'s local SEO — and she's got news.

THE SCORE
{total_score}/100 — {tier_label}

You're already ahead of most contractors in Florida. That's the good news.

THE LEAK
{monthly_fmt}/month walking out the door

That's not theoretical. That's the estimated revenue slipping to competitors every 30 days because of fixable gaps Lola found in your local SEO + AI search visibility.

{yearly_fmt}/year. Every year. Until it's fixed.

VIEW YOUR FULL GROWTH SCORE REPORT:
{report_url}

Inside the report:
- Your priority fix list (ranked by revenue impact)
- AI Search Visibility score (ChatGPT + Google AI)
- GMB optimization gaps
- Citation cleanup opportunities
- The exact moves to lock in your lead

WANT ME TO FIX IT?

One plan — the Local Growth System, $497/month.

The Local Growth System is $497/month plus a one-time setup from $497 — a conversion-focused website built in, your Google Business Profile managed, reviews, missed-call text-back, automated follow-up and lead tracking. The simple build is included; complex sites and migrations are quoted separately. Everything's done for you, with a live dashboard you can open any time to check my work.

Our launch commitment: we agree the launch scope and the search terms we track before work starts, and if we don't finish the agreed foundation in the launch window for reasons on our side, we keep working at no extra management charge until it's done.

One client per trade, per agreed territory — I can't rank two soft-wash companies in the same town against each other, so I don't take the second one.

See the plans and pick what fits: {pricing_url}

Or just hit reply. Tell me what you want fixed first, and I'll walk you through the order. No pitch, no pressure.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

→ See everything included: {pricing_url}

Coach Ty
Founder, Ty Alexander Media
Tampa Bay, FL
+1-727-300-6573 · ty@tyalexandermedia.com
@tyalexandermedia on IG

P.S. — That {total_score} score means you're already doing the hard part. The next gap is where the {monthly_fmt}/mo lives. Don't leave it on the table.

{founding_line}
"""

    # Mobile-responsive HTML — single column, 600px max, inline styles (email-safe).
    # Tap targets are 48px tall minimum. Stripe links open in new tab (target=_blank).
    html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{subject}</title></head>
<body style="margin:0;padding:0;background:#0A0A0A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#E8E4D8;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0A0A0A;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#111111;border:1px solid #222222;border-radius:12px;overflow:hidden;">

<tr><td style="padding:32px 28px 8px;">
<p style="margin:0 0 18px;font-size:17px;line-height:1.55;color:#E8E4D8;">Hey {first_name},</p>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#C8C0B0;">Lola finished sniffing around <strong style="color:#F0EAD6;">{business_name}</strong>'s local SEO — and she's got news.</p>
</td></tr>

<tr><td style="padding:0 28px;"><hr style="border:0;border-top:1px solid #1F1F1F;margin:0;"></td></tr>

<tr><td style="padding:24px 28px;">
<p style="margin:0 0 6px;font-family:'DM Mono',monospace,Courier;font-size:10px;letter-spacing:0.16em;color:#A89F94;text-transform:uppercase;font-weight:600;">THE SCORE</p>
<p style="margin:0 0 8px;"><span style="font-size:38px;font-weight:700;color:#C9A84C;">{total_score}</span><span style="font-size:18px;color:#A89F94;">/100</span></p>
<p style="margin:0 0 18px;font-size:14px;color:#E8E4D8;font-weight:600;">{tier_label}</p>
<p style="margin:0;font-size:15px;line-height:1.65;color:#C8C0B0;">You're already ahead of most contractors in Florida. That's the good news.</p>
</td></tr>

<tr><td style="padding:0 28px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0A0A0A;border:1px solid #E05252;border-radius:8px;">
<tr><td style="padding:22px 24px;">
<p style="margin:0 0 6px;font-family:'DM Mono',monospace,Courier;font-size:10px;letter-spacing:0.16em;color:#E05252;text-transform:uppercase;font-weight:600;">THE LEAK</p>
<p style="margin:0 0 12px;"><span style="font-size:32px;font-weight:700;color:#F0EAD6;">{monthly_fmt}</span><span style="font-size:14px;color:#A89F94;">/month walking out the door</span></p>
<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#C8C0B0;">That's not theoretical. That's the estimated revenue slipping to competitors every 30 days because of fixable gaps Lola found in your local SEO + AI search visibility.</p>
<p style="margin:0;font-size:15px;line-height:1.65;color:#F0EAD6;font-weight:600;">{yearly_fmt}/year. Every year. Until it's fixed.</p>
</td></tr></table>
</td></tr>

<tr><td style="padding:28px 28px 12px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
<tr><td style="border-radius:8px;background:#C9A84C;">
<a href="{report_url}" target="_blank" rel="noopener" style="display:inline-block;padding:16px 32px;font-size:16px;font-weight:700;color:#0A0A0A;text-decoration:none;min-height:48px;line-height:1.2;">📊 View Your Full Growth Score Report →</a>
</td></tr></table>
<p style="margin:14px 0 0;text-align:center;font-size:12px;color:#7A7268;word-break:break-all;">{report_url}</p>
</td></tr>

<tr><td style="padding:8px 28px 24px;">
<p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#C8C0B0;">Inside the report:</p>
<ul style="margin:0 0 0 20px;padding:0;font-size:14px;line-height:1.7;color:#C8C0B0;">
<li>Your priority fix list (ranked by revenue impact)</li>
<li>AI Search Visibility score (ChatGPT + Google AI)</li>
<li>GMB optimization gaps</li>
<li>Citation cleanup opportunities</li>
<li>The exact moves to lock in your lead</li>
</ul>
</td></tr>

<tr><td style="padding:0 28px;"><hr style="border:0;border-top:1px solid #1F1F1F;margin:0;"></td></tr>

<tr><td style="padding:28px 28px 8px;">
<p style="margin:0 0 18px;font-family:'DM Mono',monospace,Courier;font-size:11px;letter-spacing:0.16em;color:#A89F94;text-transform:uppercase;font-weight:600;">WHAT NOW? YOUR CHOICE:</p>
</td></tr>

<tr><td style="padding:0 28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0A0A0A;border:1px solid #222222;border-radius:8px;">
<tr><td style="padding:20px 22px;">
<p style="margin:0 0 6px;font-size:15px;color:#F0EAD6;"><span style="font-size:18px;">🦴</span> <strong>Want to fix it yourself?</strong></p>
<p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#C8C0B0;">Everything above is yours to act on — the score, the gaps, and the order to fix them in. No charge, nothing to buy. If you'd rather I did it, that's below.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:6px;background:#222222;border:1px solid #C9A84C;">
<a href="{pricing_url}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 22px;font-size:13px;font-weight:700;color:#C9A84C;text-decoration:none;min-height:44px;line-height:1.4;">See what's included →</a>
</td></tr></table>
</td></tr></table>
</td></tr>

<tr><td style="padding:0 28px 24px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#1A1408;border:1.5px solid #C9A84C;border-radius:8px;">
<tr><td style="padding:20px 22px;">
<p style="margin:0 0 6px;font-size:15px;color:#F0EAD6;"><span style="font-size:18px;">🦴</span> <strong>Want me to fix it?</strong> <span style="color:#C9A84C;">The Local Growth System — $497/month</span></p>
<p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#C8C0B0;"><strong style="color:#F0EAD6;">Local Growth System — $497/month</strong> (+ a one-time setup from $497) is the complete done-for-you system: a conversion-focused website built in, your Google Business Profile managed, reviews, missed-call text-back, automated follow-up and lead tracking. The simple build is included; complex sites and migrations are quoted separately. Done for you, with a live dashboard you can open any time.</p>
<p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#F0EAD6;"><strong>Our launch commitment:</strong> we agree the launch scope and the search terms we track before work starts — and if we don't finish the agreed foundation in the launch window for reasons on our side, we keep working at no extra management charge until it's done.</p>
<p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#C8C0B0;"><strong style="color:#F0EAD6;">One client per trade, per agreed territory.</strong> I can't rank two soft-wash companies in the same town against each other — so I don't take the second one.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:6px;background:#C9A84C;">
<a href="{pricing_url}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 24px;font-size:14px;font-weight:700;color:#0A0A0A;text-decoration:none;min-height:48px;line-height:1.4;">See the plans →</a>
</td></tr></table>
</td></tr></table>
</td></tr>

<tr><td style="padding:0 28px;"><hr style="border:0;border-top:1px solid #1F1F1F;margin:0;"></td></tr>

<tr><td style="padding:24px 28px;">
<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#F0EAD6;font-weight:600;">OR JUST HIT REPLY.</p>
<p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#C8C0B0;">Tell me what you want fixed first, and I'll walk you through the order. No pitch, no pressure.</p>
</td></tr>

<tr><td style="padding:0 28px;"><hr style="border:0;border-top:1px solid #1F1F1F;margin:0;"></td></tr>

<tr><td style="padding:24px 28px;">
<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#F0EAD6;font-weight:600;">🦴 Want us to build it and rank it for you?</p>
<table cellpadding="0" cellspacing="0" border="0" style="margin-bottom:12px;"><tr><td style="border-radius:6px;background:#C9A84C;">
<a href="{pricing_url}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 24px;font-size:14px;font-weight:700;color:#0A0A0A;text-decoration:none;min-height:44px;line-height:1.2;">See everything included →</a>
</td></tr></table>
<p style="margin:0 0 18px;font-size:13px;line-height:1.55;color:#A89F94;"><a href="{apply_url}" target="_blank" rel="noopener" style="color:#C9A84C;text-decoration:none;font-weight:600;">Or apply first — Coach Ty reviews every application →</a></p>
<p style="margin:0;font-size:15px;color:#F0EAD6;font-weight:600;">Coach Ty</p>
<p style="margin:4px 0 0;font-size:12px;line-height:1.6;color:#A89F94;">Founder, Ty Alexander Media<br>Tampa Bay, FL<br><a href="tel:+17273006573" style="color:#C9A84C;text-decoration:none">+1-727-300-6573</a> · <a href="mailto:ty@tyalexandermedia.com" style="color:#C9A84C;text-decoration:none">ty@tyalexandermedia.com</a><br><a href="https://www.instagram.com/tyalexandermedia" target="_blank" rel="noopener" style="color:#C9A84C;text-decoration:none">@tyalexandermedia on IG</a></p>
</td></tr>

<tr><td style="padding:0 28px 14px;">
<p style="margin:0;padding:14px 18px;background:#0A0A0A;border-left:3px solid #C9A84C;border-radius:0 6px 6px 0;font-size:13px;line-height:1.6;color:#C8C0B0;font-style:italic;">P.S. — That <strong style="color:#F0EAD6;">{total_score}</strong> score means you're already doing the hard part. The next gap is where the <strong style="color:#F0EAD6;">{monthly_fmt}/mo</strong> lives. Don't leave it on the table.</p>
</td></tr>

<tr><td style="padding:0 28px 28px;">
<p style="margin:0;padding:12px 18px;background:#1A1408;border:1px solid #C9A84C;border-radius:6px;font-size:13px;line-height:1.6;color:#F0EAD6;">🦴 <strong>P.P.S.</strong> — <strong style="color:#C9A84C">Our launch commitment</strong>: we agree the launch scope and the search terms we track before work starts, and if we don't finish the agreed foundation in the launch window for reasons on our side, we keep working at no extra management charge until it's done.</p>
</td></tr>

</table>
</td></tr></table>
</body></html>"""

    try:
        resp = await client.post(
            "https://api.resend.com/emails",
            json={
                "from": AUDIT_FROM_EMAIL,
                "to": [to_email],
                "subject": subject,
                "html": html,
                "text": text,
                "reply_to": AUDIT_REPLY_TO_EMAIL,
            },
            headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
            timeout=API_TIMEOUT,
        )
        if not (200 <= resp.status_code < 300):
            print(f"Resend error {resp.status_code} for audit {audit_id}: {resp.text[:200]}")
            return False
        return True
    except Exception:
        traceback.print_exc()
        return False


# ── LOLA VOICE ─────────────────────────────────────────────
# Single source of truth lives in lola_voice.md. We keep a tiny in-memory
# subset here so the API always has a Day-0 message ready without re-parsing
# the markdown on every request.

def lola_message_for(segment: str, business_name: str) -> str:
    bn = business_name or "your business"
    if segment == "incomplete":
        return (
            f"Lola couldn't get enough signal to grade {bn} fairly — Google's APIs "
            "are quiet on this run. The playbook below is the safe-bet starting point."
        )
    if segment == "urgent":
        return (
            f"Heads up, {bn}: the leaks are real and they're loud. "
            "Three fixes get you back in the game."
        )
    if segment == "education":
        return (
            f"{bn} has solid bones. A handful of targeted moves turn this into "
            "a lead machine."
        )
    return (
        f"{bn} is already in the top tier. Now we tighten the bolts and stretch "
        "the lead."
    )


# ── MAIN ENDPOINT ──────────────────────────────────────────


@app.post("/audit", response_model=AuditResponse)
async def audit(request: AuditRequest) -> AuditResponse:
    website = (
        request.website if request.website.startswith("http") else f"https://{request.website}"
    )
    business_type = normalize_business_type(request.business_type)

    print(f"🐾 AUDIT: {request.business_name} ({request.city}) — {business_type}")

    budget = ApiBudget(AUDIT_API_BUDGET)

    try:
        async with httpx.AsyncClient() as client:
            (
                page_speed_result,
                safe_browsing_result,
                business_info_result,
                competitors,
                page_seo_result,
            ) = await asyncio.gather(
                get_page_speed(client, website, budget),
                get_safe_browsing(client, website, budget),
                get_business_info(client, request.business_name, request.city, budget),
                get_competitors(client, business_type, request.city, budget),
                run_page_seo_checks(website),
            )

            total_score, category_scores, signal_status = compute_home_services_score(
                page_speed_result, business_info_result, safe_browsing_result,
            )
            agent_readiness = compute_agent_readiness_score(
                page_speed_result, business_info_result, safe_browsing_result,
            )
            incomplete = total_score < 0

            # For percentile + revenue-leak math we need a numeric score even
            # when the audit is incomplete. Use a conservative midpoint (50)
            # so we don't paint a falsely rosy or doomy picture.
            scoring_score = 50 if incomplete else total_score

            percentile = await get_percentile(business_type, request.city, scoring_score)
            revenue_leak = calculate_revenue_leak(business_type, scoring_score)
            grade, grade_label = get_grade(total_score)
            audit_id = str(uuid.uuid4())
            if incomplete:
                segment = "incomplete"
            elif total_score < 60:
                segment = "urgent"
            elif total_score < 80:
                segment = "education"
            else:
                segment = "optimization"
            lola_message = lola_message_for(segment, request.business_name)

            lead_score, temperature = classify_temperature(
                seo_score=scoring_score,
                monthly_leak=revenue_leak["monthly_leak"],
                verification_confidence=business_info_result.get(
                    "verification_confidence", "low"
                ),
                has_website=bool(business_info_result.get("website")),
            )

            business_info_result["verification_confidence_description"] = (
                "Profile completeness signal — based on website, hours, photos, "
                "reviews, address, and phone. Not direct owner-verification by Google."
            )

            recommendations = generate_recommendations(
                business_info_result, page_speed_result, safe_browsing_result
            )
            # On-page SEO recommendations (H1, title, meta, canonical, schema)
            # adapted from JeffLi1993/seo-audit-skill — fills gaps the Google
            # APIs don't cover. Skipped silently when fetch failed so a
            # transient HTML pull doesn't poison the whole audit.
            recommendations.extend(page_seo_to_recommendations(page_seo_result))
            # Generate copy-paste JSON-LD schema blocks the contractor can
            # paste into <head>. Only attaches when Places returned a name —
            # without that we'd emit empty schema, which is worse than none.
            page_seo_result["suggested_schemas"] = suggested_schemas_for_audit(
                business_info_result, website, service_type=business_type,
            )

            audit_response = {
                "audit_id": audit_id,
                "business_name": request.business_name,
                "website": website,
                "city": request.city,
                "business_type": business_type,
                "email": request.email,
                "phone": request.phone,
                "sms_consent": request.sms_consent,
                "total_score": total_score,
                "grade": grade,
                "grade_label": grade_label,
                "revenue_leak": revenue_leak,
                "page_speed": {
                    "performance": page_speed_result.get("performance", 50),
                    "accessibility": page_speed_result.get("accessibility", 50),
                    "seo": page_speed_result.get("seo", 50),
                    "ok": page_speed_result.get("ok", False),
                },
                "safety": {
                    "is_safe": safe_browsing_result.get("is_safe", True),
                    "ok": safe_browsing_result.get("ok", False),
                },
                "business_info": business_info_result,
                "competitors": competitors,
                "percentile": percentile,
                "segment": segment,
                "lola_message": lola_message,
                "categories": category_scores,
                "signals": signal_status,
                "recommendations": recommendations,
                "page_seo": page_seo_result,
                "agent_readiness": agent_readiness,
            }

            await save_audit(
                audit_id,
                {
                    "email": request.email,
                    "phone": request.phone,
                    "business_name": request.business_name,
                    "website": website,
                    "city": request.city,
                    "business_type": business_type,
                    "total_score": total_score,
                    "grade": grade,
                    "revenue_leak_monthly": revenue_leak.get("monthly_leak", 0),
                    "biggest_bottleneck": {"title": ""},
                    "segment": segment,
                    "confidence_score": percentile,
                    "raw_result": audit_response,
                },
            )

            # Fire-and-forget AI enhancement generation. Frontend will lazily
            # fetch it via GET /audits/<id>/enhancement when the report renders.
            # Falls through gracefully if ANTHROPIC_API_KEY isn't configured.
            asyncio.create_task(
                _generate_and_cache_enhancement(audit_id, audit_response)
            )

            # Deliver the Growth Score by text (best-effort). Gated on the lead
            # giving a phone + consenting; send_growth_score_sms itself no-ops
            # when Twilio isn't enabled/configured, so this is safe either way.
            # This is how phone-only leads (email optional) get their results.
            if request.phone and request.sms_consent:
                asyncio.create_task(
                    send_growth_score_sms(
                        request.phone,
                        request.business_name,
                        f"{PUBLIC_APP_URL}/r/{audit_id}",
                    )
                )

            await upsert_lead(
                audit_id=audit_id,
                email=request.email,
                business_name=request.business_name,
                lead_score=lead_score,
                temperature=temperature,
                segment=segment,
                seo_score=total_score,
                monthly_leak=revenue_leak["monthly_leak"],
            )

            # Enroll in the Growth Score follow-up sequence (nudge → guarantee →
            # final email). Runs for phone-only and email leads; the runner
            # itself is dormant until a provider is configured.
            asyncio.create_task(
                enroll_followup(
                    audit_id=audit_id,
                    email=request.email,
                    phone=request.phone,
                    sms_consent=request.sms_consent,
                    business_name=request.business_name,
                    report_url=f"{PUBLIC_APP_URL}/r/{audit_id}",
                    first_delay_sec=followup_first_delay(),
                )
            )

            # Bridge the lead into GoHighLevel (contact + "growth-score" tag +
            # "New Growth Score Lead" stage) and log the attempt to PostHog.
            # Safe-by-default: no-ops unless GHL_INBOUND_WEBHOOK_URL is set, and
            # swallows all errors so it never breaks the flow above.
            asyncio.create_task(
                push_growth_score_lead(
                    name=request.business_name,
                    email=request.email,
                    phone=request.phone,
                    city=request.city,
                    service=business_type,
                    source="growth-score",
                    score=total_score,
                    report_url=f"{PUBLIC_APP_URL}/r/{audit_id}",
                )
            )

            # Email-only side effects. The Growth Score form makes email optional
            # (phone is the required contact), so only run these when we actually
            # have an email — otherwise we'd key on / send to an empty address.
            # Phone-only leads are still captured in the saved audit above.
            if request.email:
                # If this email was in a cold-outreach batch, mark it converted +
                # auto-suppress so Agent 4 never re-targets a customer who audited.
                await mark_audit_submitted(request.email)

                # Fire-and-forget side effects so the user doesn't wait on Brevo/Resend.
                # Phase 1 is low-volume; if the process restarts mid-send, the next
                # audit will sync this lead again.
                asyncio.create_task(
                    _followups(
                        email=request.email,
                        business_name=request.business_name,
                        city=request.city,
                        business_type=business_type,
                        total_score=total_score,
                        grade=grade,
                        grade_label=grade_label,
                        revenue_leak=revenue_leak,
                        lola_message=lola_message,
                        temperature=temperature,
                        audit_id=audit_id,
                    )
                )

            print(f"📞 API calls used: {budget.used}/{budget.cap}")
            return audit_response

    except Exception as e:
        print(f"❌ ERROR: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


async def _followups(
    email: str,
    business_name: str,
    city: str,
    business_type: str,
    total_score: int,
    grade: str,
    grade_label: str,
    revenue_leak: dict,
    lola_message: str,
    temperature: str,
    audit_id: str,
):
    try:
        async with httpx.AsyncClient() as client:
            await asyncio.gather(
                send_to_brevo(
                    client,
                    email,
                    business_name,
                    city,
                    business_type,
                    total_score,
                    revenue_leak,
                    grade,
                    grade_label,
                    temperature,
                ),
                send_audit_email(
                    client,
                    email,
                    business_name,
                    total_score,
                    grade,
                    grade_label,
                    revenue_leak.get("monthly_leak", 0),
                    lola_message,
                    audit_id,
                ),
            )
    except Exception as e:
        print(f"Followup error: {e}")


@app.get("/audits/{audit_id}")
async def get_audit(audit_id: str):
    """Public read-only fetch of a stored audit by id. Used by shareable /r/:id links."""
    payload = await get_audit_by_id(audit_id)
    if not payload:
        raise HTTPException(status_code=404, detail="Audit not found")
    # The stored payload is the same shape the original /audit endpoint returned.
    return payload


# ── AI ENHANCEMENT LAYER ──────────────────────────────────────


async def _generate_and_cache_enhancement(audit_id: str, audit_payload: dict) -> None:
    """
    Background task: generate enhancement via Claude + cache to SQLite.
    Never raises — failures get logged in the cache row with status='error'
    so the frontend can show a graceful degradation message.
    """
    try:
        payload = await generate_enhancement(audit_payload)
        await save_enhancement(audit_id, payload, status="ready", model=ENHANCEMENT_MODEL)
    except EnhancementError as e:
        await save_enhancement(audit_id, {}, status="error", error=str(e),
                               model=ENHANCEMENT_MODEL)
    except Exception as e:
        # Defensive — any unexpected failure still leaves a queryable row
        await save_enhancement(audit_id, {}, status="error",
                               error=f"{type(e).__name__}: {str(e)[:200]}",
                               model=ENHANCEMENT_MODEL)


@app.get("/audits/{audit_id}/enhancement")
async def get_audit_enhancement(audit_id: str):
    """
    Public read of the AI enhancement layer for an audit.

    Returns:
      - 200 with the cached enhancement payload + status if it exists
      - 404 if the audit itself doesn't exist
      - 202 with status='pending' if the audit exists but enhancement hasn't
        been generated yet (frontend can poll or trigger via POST)
    """
    audit = await get_audit_by_id(audit_id)
    if not audit:
        raise HTTPException(status_code=404, detail="Audit not found")
    cached = await get_enhancement(audit_id)
    if not cached:
        return {
            "audit_id": audit_id,
            "status": "pending",
            "message": "Enhancement not yet generated. POST /audits/<id>/enhance to trigger.",
        }
    return cached


@app.post("/audits/{audit_id}/enhance")
async def trigger_audit_enhancement(audit_id: str, force: bool = False):
    """
    Public trigger — generates the enhancement on-demand. Idempotent unless
    `force=true` is passed (in which case re-spends a Claude call and
    overwrites the cached row).

    Returns the freshly-generated payload (synchronous so the frontend can
    show the result immediately rather than polling).
    """
    audit = await get_audit_by_id(audit_id)
    if not audit:
        raise HTTPException(status_code=404, detail="Audit not found")

    if not force:
        cached = await get_enhancement(audit_id)
        if cached and cached.get("status") == "ready":
            return cached

    try:
        payload = await generate_enhancement(audit)
        await save_enhancement(audit_id, payload, status="ready", model=ENHANCEMENT_MODEL)
        return {"audit_id": audit_id, "status": "ready", "payload": payload,
                "model": ENHANCEMENT_MODEL}
    except EnhancementError as e:
        await save_enhancement(audit_id, {}, status="error", error=str(e),
                               model=ENHANCEMENT_MODEL)
        # Return 200 with error so the frontend can show a graceful degraded message
        return {"audit_id": audit_id, "status": "error", "error": str(e), "payload": {}}


@app.get("/grader/lookup")
async def grader_lookup(name: str = "", city: str = ""):
    """
    PUBLIC lookup that powers Grader auto-fill. Visitor types their business
    name on the Homepage → lands at /grader?biz=<name> → this endpoint hits
    Google Places once and returns website + city + (where available) phone +
    rating so the Grader form goes from 5 fields to 2.

    Open endpoint (no admin gate) because the Grader is a public lead-magnet.
    The Places API has its own budget cap (1 call here), which caps abuse.
    """
    n = (name or "").strip()
    if len(n) < 2:
        return {"ok": False, "error": "name required (min 2 chars)"}
    async with httpx.AsyncClient() as client:
        budget = ApiBudget(1)
        info = await get_business_info(client, n, (city or "").strip(), budget)
    if not info.get("ok"):
        return {"ok": False, "matched": False}
    return {
        "ok": True,
        "matched": True,
        "name": info.get("name") or n,
        "website": info.get("website") or "",
        "address": info.get("address") or "",
        "phone": info.get("phone") or "",
        "primary_category": info.get("primary_category") or "",
        "rating": info.get("rating", 0),
        "review_count": info.get("review_count", 0),
    }


@app.get("/health")
async def health():
    """
    Health endpoint surfaces both key presence AND last-known live status per
    Google API. The live status is populated by real audit traffic, not by
    extra probe calls, so this view is free quota-wise.
    """
    return {
        "status": "ok",
        "has_keys": {
            "google_pagespeed": bool(GOOGLE_PAGESPEED_KEY),
            "google_places": bool(GOOGLE_PLACES_KEY),
            "google_safe_browsing": bool(GOOGLE_SAFE_BROWSING_KEY),
            "google_custom_search": bool(
                GOOGLE_CUSTOM_SEARCH_KEY and GOOGLE_CUSTOM_SEARCH_CX
            ),
            "brevo": bool(BREVO_API_KEY),
            "resend": bool(RESEND_API_KEY),
            "ai_visibility_anthropic": bool((os.getenv("ANTHROPIC_API_KEY") or "").strip()),
            "ai_visibility_openai": bool((os.getenv("OPENAI_API_KEY") or "").strip()),
            "ai_visibility_perplexity": bool((os.getenv("PERPLEXITY_API_KEY") or "").strip()),
            "ai_visibility_gemini": bool((os.getenv("GEMINI_API_KEY") or "").strip()),
        },
        "api_status": API_STATUS,
        "audit_api_budget": AUDIT_API_BUDGET,
    }


@app.get("/leads", response_model=LeadsResponse)
async def leads(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
    limit: int = 50,
    temperature: Optional[str] = None,
) -> LeadsResponse:
    if x_admin_key != os.getenv("LOLA_SECRET_ADMIN_KEY", ""):
        raise HTTPException(status_code=401, detail="Unauthorized")
    if temperature in ("hot", "warm"):
        return {"leads": await get_warm_leads(limit, only_hot=(temperature == "hot"))}
    return {"leads": await get_recent_leads(limit)}


@app.get("/pricing")
async def pricing():
    """
    Live pricing for the report page. Frontend uses `founding_active` to
    drive the Standard tier label/strikethrough; counter is real and stored
    in `founding_signups` (see db/pricing.py).
    """
    count = await get_founding_count("build")
    _price, founding_active = standard_price_for_count(count)
    slots_remaining = max(0, FOUNDING_CAP - count)
    return {
        "founding_active": founding_active,
        "founding_slots_remaining": slots_remaining,
        "founding_cap": FOUNDING_CAP,
        # One flagship plan + a custom Expansion route (source of truth:
        # docs/PRICING.md). Nothing in the frontend reads this today (it reads
        # lib/pricing.ts), but it's kept truthful so a scraped public price is
        # never a retired one.
        "tiers": {
            "growth": {"recurring_monthly": 497, "one_time_setup_from": 497},
            "expansion": {"recurring_monthly_from": 1497},
        },
    }


class ApplicationRequest(BaseModel):
    first_name: str
    last_name: str
    email: str
    business_name: str
    website: str
    monthly_revenue: str   # under_20k | 20k_50k | 50k_100k | 100k_plus
    trade: str
    frustration: Optional[str] = ""
    tier: str              # retainer | pro | both


REVENUE_LABELS = {
    "under_20k": "Under $20K",
    "20k_50k": "$20K-$50K",
    "50k_100k": "$50K-$100K",
    "100k_plus": "$100K+",
}

# These strings go out in the confirmation email the applicant receives, so a
# stale key here quotes a retired product back to a live lead. Every retired
# key now resolves to the one plan rather than to "$997 one-time · Half-Back
# Guarantee" — the apply form posts "monthly", which wasn't even in this map, so
# it silently fell through to the bare string.
# The /apply form posts one of the current plan values (visibility / growth /
# expansion). Older cached bundles may still post retired values (monthly, diy,
# build, …); those fall back to a neutral label rather than a stale price.
_LEGACY_LABEL = "A Coach Ty Leads plan (details in the application)"
TIER_LABELS = {
    # Current plans — must match ApplyPage TIER_OPTIONS values.
    "growth": "Local Growth System — $497/month + setup from $497",
    "expansion": "Expansion — custom, from $1,497/month",
    "both": "Tell me which fits better",
    # Back-compat for older/retired inbound payloads (stale cached bundles). The
    # retired "visibility" tier resolves here so an old ?plan=visibility link that
    # still posts validates rather than erroring.
    "visibility": _LEGACY_LABEL,
    "monthly": _LEGACY_LABEL,
    "diy": _LEGACY_LABEL,
    "build": _LEGACY_LABEL,
    "foundation": _LEGACY_LABEL,
    "scale": _LEGACY_LABEL,
    "retainer": _LEGACY_LABEL,
    "pro": _LEGACY_LABEL,
}


async def _send_application_notification(client: httpx.AsyncClient, app_id: int, body: ApplicationRequest) -> None:
    """Email the applicant (confirmation) AND ty@ (lead notification)."""
    if not RESEND_API_KEY:
        return
    rev_label = REVENUE_LABELS.get(body.monthly_revenue, body.monthly_revenue)
    tier_label = TIER_LABELS.get(body.tier, body.tier)
    # 1) Confirmation to the applicant
    try:
        await client.post(
            "https://api.resend.com/emails",
            json={
                "from": AUDIT_FROM_EMAIL,
                "to": [body.email],
                "reply_to": AUDIT_REPLY_TO_EMAIL,
                "subject": f"Got it, {body.first_name} — Coach Ty's reviewing your application",
                "text": (
                    f"Hey {body.first_name},\n\n"
                    f"Your Lola application's in. I review every single one personally and "
                    f"will reach out within 24 hours.\n\n"
                    f"What you sent me:\n"
                    f"  Business: {body.business_name} ({body.website})\n"
                    f"  Trade: {body.trade}\n"
                    f"  Monthly revenue: {rev_label}\n"
                    f"  Interested in: {tier_label}\n\n"
                    f"Talk soon,\nCoach Ty\nFounder, Lola | Ty Alexander Media | Tampa"
                ),
            },
            headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
            timeout=API_TIMEOUT,
        )
    except Exception:
        traceback.print_exc()

    # 2) Internal notification to ty@
    try:
        await client.post(
            "https://api.resend.com/emails",
            json={
                "from": AUDIT_FROM_EMAIL,
                "to": [AUDIT_REPLY_TO_EMAIL],
                "reply_to": body.email,
                "subject": f"[Lola Application #{app_id}] {body.business_name} — {tier_label}",
                "text": (
                    f"New application from {body.first_name} {body.last_name}.\n\n"
                    f"Email: {body.email}\n"
                    f"Business: {body.business_name}\n"
                    f"Website: {body.website}\n"
                    f"Trade: {body.trade}\n"
                    f"Monthly revenue: {rev_label}\n"
                    f"Tier: {tier_label}\n\n"
                    f"Frustration:\n{body.frustration or '(none)'}\n\n"
                    f"--\nApplication ID: {app_id}\n"
                    f"Reply directly to this email to respond to the applicant."
                ),
            },
            headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
            timeout=API_TIMEOUT,
        )
    except Exception:
        traceback.print_exc()


@app.post("/applications")
async def submit_application(body: ApplicationRequest):
    """Public endpoint — no auth. Backed by SQLite + Resend notifications."""
    # Minimal validation; frontend already validates shape
    if not body.email or "@" not in body.email:
        raise HTTPException(status_code=400, detail="Valid email required")
    if body.monthly_revenue not in REVENUE_LABELS:
        raise HTTPException(status_code=400, detail="Invalid monthly_revenue")
    if body.tier not in TIER_LABELS:
        raise HTTPException(status_code=400, detail="Invalid tier")

    app_id = await save_application(
        first_name=body.first_name.strip(),
        last_name=body.last_name.strip(),
        email=body.email.strip(),
        business_name=body.business_name.strip(),
        website=body.website.strip(),
        monthly_revenue=body.monthly_revenue,
        trade=body.trade,
        frustration=(body.frustration or "").strip(),
        tier=body.tier,
    )

    # Bridge the applicant into GoHighLevel as a hot lead (opt-in; dormant unless
    # GHL_BRIDGE_APPLICATIONS=true). Fire-and-forget — never blocks the response.
    asyncio.create_task(
        push_application_lead(
            first_name=body.first_name,
            last_name=body.last_name,
            email=body.email,
            business_name=body.business_name,
            website=body.website,
            trade=body.trade,
            monthly_revenue=body.monthly_revenue,
            tier=body.tier,
            frustration=body.frustration or "",
        )
    )

    async with httpx.AsyncClient() as client:
        await _send_application_notification(client, app_id, body)

    return {"ok": True, "id": app_id}


@app.get("/applications")
async def list_applications(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
    limit: int = 50,
):
    """Admin-only — list recent applications. Uses same admin key as /leads."""
    expected = os.getenv("LOLA_SECRET_ADMIN_KEY", "")
    if not expected or x_admin_key != expected:
        raise HTTPException(status_code=403, detail="Forbidden")
    rows = await get_recent_applications(limit=max(1, min(limit, 200)))
    return {"applications": rows}


class CheckoutLinkRequest(BaseModel):
    plan: str                       # visibility | growth (expansion/both stay manual)
    email: Optional[str] = ""
    application_id: Optional[int] = None


@app.post("/admin/checkout-link")
async def admin_checkout_link(
    body: CheckoutLinkRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """
    Admin-only — mint a Stripe Checkout Session link for an APPROVED applicant,
    once Ty has confirmed territory + scope. There is no public self-serve route
    (territory exclusivity). Returns {url} for Ty to send to the buyer.

    Dormant unless STRIPE_CHECKOUT_SESSIONS=true and the plan's price IDs are set
    in Railway; expansion / "both" have no self-serve price and 400 (stay manual).
    """
    _check_admin(x_admin_key)
    if not checkout_sessions_enabled():
        raise HTTPException(status_code=503, detail="checkout_sessions_disabled")
    if not plan_is_chargeable(body.plan):
        raise HTTPException(
            status_code=400,
            detail=f"plan '{body.plan}' has no self-serve checkout — scope it manually",
        )
    result = await create_checkout_session(
        plan=body.plan, email=(body.email or "").strip(), application_id=body.application_id
    )
    if result.get("error") or not result.get("url"):
        raise HTTPException(status_code=502, detail=result.get("error") or "checkout_session_failed")
    return {"url": result["url"], "id": result.get("id")}


# ── CASE STUDY RANKING TRACKER ────────────────────────────────


def _check_admin(key: str) -> None:
    expected = os.getenv("LOLA_SECRET_ADMIN_KEY", "").strip()
    if not expected:
        # No key configured on the server → every request 403s with no clue why.
        # Return a distinct signal so the UI can say "set LOLA_SECRET_ADMIN_KEY".
        raise HTTPException(status_code=503, detail="admin_key_unset")
    if key != expected:
        raise HTTPException(status_code=403, detail="Forbidden")


@app.get("/followups/stats")
async def followups_stats_endpoint(x_admin_key: str = Header(..., alias="X-Admin-Key")):
    """Admin — counts for the Growth Score follow-up sequence."""
    _check_admin(x_admin_key)
    return {"enabled": followup_enabled(), **(await followup_stats())}


@app.post("/followups/run")
async def followups_run_endpoint(x_admin_key: str = Header(..., alias="X-Admin-Key")):
    """Admin — process any currently-due follow-ups now (for testing the cadence)."""
    _check_admin(x_admin_key)
    return await followup_process_due()


class MctbConfigBody(BaseModel):
    enabled: bool = True
    template: Optional[str] = None   # supports {business} and {quote} placeholders
    quote_url: Optional[str] = None  # overrides the client's site_url in the text


@app.post("/mctb/config/{slug}")
async def mctb_set_config(
    slug: str,
    body: MctbConfigBody,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Admin — turn Missed-Call Text-Back on/off for a client + set the message."""
    _check_admin(x_admin_key)
    await mctb_upsert_config(
        slug, enabled=body.enabled, template=body.template, quote_url=body.quote_url
    )
    return {"ok": True, **(await mctb_stats(slug))}


@app.get("/mctb/stats/{slug}")
async def mctb_get_stats(slug: str, x_admin_key: str = Header(..., alias="X-Admin-Key")):
    """Admin — texts-sent count + current config for a client."""
    _check_admin(x_admin_key)
    return await mctb_stats(slug)


# ── Per-prospect site previews ("here's a concept of your new site") ───────
# A shareable CONCEPT of a prospect's future website, built only from real
# facts. Mint one after a prospect replies; the link routes them back to a
# 15-min call. It never fabricates reviews, ratings, testimonials, stats or
# credentials — honesty guard lives in preview_site.py.

class PreviewCreate(BaseModel):
    business_name: str = ""
    city: str = ""
    niche: str = ""
    services: str = ""          # real services, comma/newline separated (optional)
    website: str = ""           # their CURRENT site, for reference only
    phone: str = ""             # real phone if known; blank → no fake number
    rating: Optional[float] = None       # real Google rating only
    review_count: Optional[int] = None   # real Google review count only
    headline: str = ""
    tagline: str = ""
    accent: str = ""            # #hex brand accent (validated in renderer)
    prospect_id: Optional[int] = None    # pull real facts from a graded prospect


@app.post("/admin/preview")
async def admin_create_preview(
    body: PreviewCreate,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Mint a shareable site-concept link for a prospect. Admin-only.

    Pass explicit fields, or a `prospect_id` to pull real data straight from a
    graded prospect (prospect_leads). Explicit fields win over prospect data.
    """
    _check_admin(x_admin_key)

    data = {
        "business_name": body.business_name.strip(),
        "city": body.city.strip(),
        "niche": body.niche.strip(),
        "services": body.services.strip(),
        "website": body.website.strip(),
        "phone": body.phone.strip(),
        "rating": body.rating,
        "review_count": body.review_count,
        "headline": body.headline.strip(),
        "tagline": body.tagline.strip(),
        "accent": body.accent.strip(),
        "source_prospect_id": body.prospect_id,
    }

    if body.prospect_id:
        pr = await get_prospect(body.prospect_id)
        if not pr:
            raise HTTPException(status_code=404, detail="prospect not found")
        data["business_name"] = data["business_name"] or (pr.get("business_name") or "")
        data["city"] = data["city"] or (pr.get("city") or "")
        data["niche"] = data["niche"] or (pr.get("niche") or "")
        data["website"] = data["website"] or (pr.get("website") or "")

    if not data["business_name"]:
        raise HTTPException(
            status_code=422, detail="business_name (or a prospect_id) is required"
        )

    token = await create_preview(**data)
    return {"token": token, "url": f"{PUBLIC_APP_URL}/preview/{token}"}


@app.get("/admin/previews")
async def admin_list_previews(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
    limit: int = 100,
):
    _check_admin(x_admin_key)
    rows = await list_previews(limit=limit)
    for r in rows:
        r["url"] = f"{PUBLIC_APP_URL}/preview/{r['token']}"
    return {"previews": rows, "count": len(rows)}


@app.get("/preview/{token}", response_class=HTMLResponse)
async def view_preview(token: str):
    """Public, shareable site concept. No auth — the token is unguessable."""
    row = await get_preview(token)
    if not row:
        return HTMLResponse(
            "<!doctype html><meta charset=utf-8><title>Not found</title>"
            "<body style='font-family:sans-serif;text-align:center;padding:64px 20px;color:#333'>"
            "<h1>This preview link has expired</h1>"
            "<p>Ask Coach Ty for a fresh one, or reply to his email.</p></body>",
            status_code=404,
        )
    await bump_view(token)
    return HTMLResponse(render_preview_html(row, book_url=f"{PUBLIC_APP_URL}/book"))


@app.get("/admin/hq")
async def admin_hq(x_admin_key: str = Header(..., alias="X-Admin-Key")):
    """
    Lola HQ — one aggregated snapshot of the whole funnel + automation health
    for the owner dashboard. Read-only; everything gathered concurrently.
    """
    _check_admin(x_admin_key)
    scores, leads, follow, mctb_all, clients, recent = await asyncio.gather(
        count_audits(),
        lead_counts(),
        followup_stats(),
        mctb_stats_all(),
        get_active_clients(),
        get_recent_leads(10),
    )
    client_list = [
        {"slug": c.get("slug"), "name": c.get("client_name"), "site": c.get("site_url")}
        for c in (clients or [])
    ]
    return {
        "scores_run": scores,               # top-of-funnel volume
        "leads": leads,                     # {total,hot,warm,cool,cold}
        "nurture": follow,                  # {total,active,purchased,done}
        "mctb": mctb_all,                   # {texts_sent,clients_enabled}
        "clients": {"active": len(client_list), "list": client_list},
        "recent_leads": recent,
        "automation": {
            "email": bool(RESEND_API_KEY),
            "sms": twilio_enabled(),
            "followups_on": followup_enabled(),
            "mctb_on": mctb_globally_enabled(),
        },
        # Live launch-readiness — which integrations are actually configured.
        "ready": {
            "stripe": bool(STRIPE_SECRET_KEY),
            "stripe_webhook": bool(STRIPE_WEBHOOK_SECRET),
            "email": bool(RESEND_API_KEY),
            "sms": twilio_enabled(),
            "ai_visibility": bool(os.getenv("ANTHROPIC_API_KEY", "").strip()),
            "ghl": ghl_enabled(),
        },
    }


# ── LOLA DAILY BRIEF (personal command center) ────────────────────────────
# The cross-business "what should I do next?" view. Deterministic priority
# engine over one lola_items table; revenue action ranks above speculative
# build. Admin-key gated, same key as the rest of /admin. Read model only —
# it never messages customers or changes CRM records.

class BriefCapture(BaseModel):
    workspace: str
    title: str
    detail: str = ""
    type: str = "task"
    status: str = "inbox"
    revenue_estimate: float = 0
    revenue_recurring: bool = False
    effort: str = "medium"
    confidence: float = 0.6
    due_at: str | None = None
    waiting_on: str = ""
    system_critical: bool = False


class BriefStatus(BaseModel):
    status: str


class ScoreboardEntry(BaseModel):
    workspace: str
    period: str          # 'YYYY-MM'
    amount: float
    note: str = ""


@app.get("/brief")
async def get_brief(x_admin_key: str = Header(..., alias="X-Admin-Key")):
    """The Daily Command Center payload: most-important-next-step + sections."""
    _check_admin(x_admin_key)
    brief = await build_brief()
    brief["workspaces"] = [
        {"slug": w, "label": WORKSPACE_LABELS[w]} for w in WORKSPACES
    ]
    return brief


@app.post("/brief/refresh")
async def refresh_brief(x_admin_key: str = Header(..., alias="X-Admin-Key")):
    """Pull the latest revenue signals (product + GHL) into the brief."""
    _check_admin(x_admin_key)
    counts = await brief_refresh_all()
    return {"ok": True, "ingested": counts}


@app.post("/brief/capture")
async def capture_brief_item(
    body: BriefCapture,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Inbox capture — one box for an idea/task/opportunity/problem."""
    _check_admin(x_admin_key)
    if body.workspace not in WORKSPACES:
        raise HTTPException(status_code=400, detail="Unknown workspace")
    if not body.title.strip():
        raise HTTPException(status_code=400, detail="Title required")
    try:
        item = await create_item(
            workspace=body.workspace,
            title=body.title.strip(),
            detail=body.detail.strip(),
            type=body.type,
            status=body.status,
            revenue_estimate=body.revenue_estimate,
            revenue_recurring=body.revenue_recurring,
            effort=body.effort,
            confidence=body.confidence,
            due_at=body.due_at,
            waiting_on=body.waiting_on.strip(),
            system_critical=body.system_critical,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"ok": True, "item": item}


@app.post("/brief/items/{item_id}/status")
async def set_brief_item_status(
    item_id: int,
    body: BriefStatus,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Move an item: done / today / active / waiting / ignored / inbox."""
    _check_admin(x_admin_key)
    try:
        item = await set_status(item_id, body.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return {"ok": True, "item": item}


@app.post("/brief/scoreboard")
async def set_brief_scoreboard(
    body: ScoreboardEntry,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Manual predictable-monthly-revenue entry per business (toward $4k/mo)."""
    _check_admin(x_admin_key)
    if body.workspace not in WORKSPACES:
        raise HTTPException(status_code=400, detail="Unknown workspace")
    try:
        row = await set_scoreboard(body.workspace, body.period.strip(), body.amount, body.note.strip())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"ok": True, "entry": row}


@app.post("/admin/case-study/{slug}/run")
async def admin_case_study_run(
    slug: str,
    notes: str = "",
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """
    Captures a fresh ranking snapshot for the named case study. Admin only.
    Idempotent — each call stores a new row per (query, source) with the
    current timestamp. Safe to run on a cron schedule (cron-job.org etc).

    Example:
      curl -X POST -H "X-Admin-Key: $KEY" \
        https://lola-backend-production.up.railway.app/admin/case-study/sandbar-roof-cleaning/run?notes=day-0
    """
    _check_admin(x_admin_key)
    if not await case_study_exists(slug):
        raise HTTPException(status_code=404, detail=f"Unknown case study: {slug}")
    summary = await run_case_study_snapshot(slug, notes=notes)
    return summary


@app.get("/admin/case-study/{slug}")
async def admin_case_study_latest(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Returns the most recent ranking row per (query, source) for a case study."""
    _check_admin(x_admin_key)
    cs = await _load_case_study(slug)
    if not cs:
        raise HTTPException(status_code=404, detail=f"Unknown case study: {slug}")
    rows = await get_latest_run(slug)
    return {
        "slug": slug,
        "client_name": cs.client_name,
        "target_url": cs.target_url,
        "latest": rows,
    }


@app.get("/admin/case-study/{slug}/history")
async def admin_case_study_history(
    slug: str,
    query: str,
    source: str = "google_organic",
    limit: int = 20,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Time-series for a single (slug, query, source) — used for δ charts."""
    _check_admin(x_admin_key)
    if not await case_study_exists(slug):
        raise HTTPException(status_code=404, detail=f"Unknown case study: {slug}")
    rows = await get_run_history(slug, query, source, limit=max(1, min(limit, 100)))
    return {"slug": slug, "query": query, "source": source, "history": rows}


# ── PUBLIC CLIENT DASHBOARD ───────────────────────────────────
# Read-only, no auth. Slug is the URL identifier. Rankings are public info
# (anyone can search Google themselves), but raw_excerpt + found_url are
# stripped server-side in get_all_history_for_slug so we don't accidentally
# leak competitor copy or weird URLs. If a client wants secrecy later,
# swap to a random public_token column on reporting_clients.


@app.get("/reporting/public/{slug}")
async def public_client_dashboard(slug: str):
    """
    Public retainer dashboard payload. The client shares /r/client/<slug>
    with their team — they see ranking history per tracked keyword and
    AI-mode mention rate, no login. Safe fields only.
    """
    # Hardened: any individual DB or downstream call that fails returns its
    # empty default rather than 500ing the entire dashboard. As long as the
    # case study config exists in code, the dashboard renders.
    async def _safe(coro, default):
        try:
            return await coro
        except Exception as e:
            print(f"[public_dashboard:{slug}] sub-call failed → using default: {type(e).__name__}: {e}")
            return default

    cs = await _load_case_study(slug)
    if not cs:
        raise HTTPException(status_code=404, detail="No such client dashboard")
    series = await _safe(get_all_history_for_slug(slug), [])
    # Filter to ONLY queries/prompts currently in the case study config so
    # stale rows from a prior keyword set don't pollute the dashboard.
    # Comparison is case-insensitive + trimmed since CallRail / config /
    # operator-entered queries occasionally drift on casing.
    _current_queries = {(q or "").strip().lower() for q in (cs.google_queries or [])}
    _current_prompts = {(p or "").strip().lower() for p in (cs.ai_mode_prompts or [])}
    def _query_matches(s: dict, allowed: set) -> bool:
        if not allowed:
            return True  # no config = no filter
        return (s.get("query") or "").strip().lower() in allowed
    google_series = [
        s for s in series
        if s["source"] == "google_organic" and _query_matches(s, _current_queries)
    ]
    # Aggregate every AI Mode provider (Claude, ChatGPT, future Gemini, etc.)
    # so Share of Voice represents AI search visibility as a whole, not just one.
    ai_series = [
        s for s in series
        if str(s.get("source", "")).endswith("_ai_mode") and _query_matches(s, _current_prompts)
    ]
    # Work-delivered feed — proves the retainer is doing the work between
    # ranking snapshots. Empty/absent until tasks are logged for this slug.
    implementation = await _safe(
        reporting_tasks_grouped(slug),
        {"done": [], "in_progress": [], "next_up": [], "counts": {}},
    )

    # ── Share of Voice (the killer Profound-style metric) ──────
    # SoV = % of (query, run) pairs in claude_ai_mode where the client
    # was mentioned by the AI. Computed across two windows:
    #   - lifetime: every snapshot ever taken
    #   - 30d: last 30 days only (the deltas that matter to a retainer client)
    # We also compute the delta vs the prior 30-day window so the dashboard
    # can show "↑ +12 pts vs last month" without recomputing on the FE.
    from datetime import timezone

    def _to_dt(iso: str):
        # SQLite's datetime('now') returns "YYYY-MM-DD HH:MM:SS" (naive). The
        # CallRail backfill writes ISO 8601 with "Z" (aware). Normalize both to
        # timezone-aware UTC so window comparisons don't TypeError when a slug
        # has a mix of webhook and backfilled rows.
        try:
            dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            return None
        return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt

    now = datetime.now(timezone.utc)
    cutoff_30 = now - timedelta(days=30)
    cutoff_60 = now - timedelta(days=60)

    def _sov(history_points: list, since=None, until=None):
        """Returns (mentions, total) across all AI series within the window."""
        mentions = 0
        total = 0
        for h in history_points:
            dt = _to_dt(h.get("run_at") or "")
            if dt is None:
                continue
            if since and dt < since:
                continue
            if until and dt >= until:
                continue
            total += 1
            if h.get("mentioned"):
                mentions += 1
        return mentions, total

    # Flatten every AI-mode history point so the window math is one pass.
    flat_ai_history: list = []
    for s in ai_series:
        for h in s.get("history") or []:
            flat_ai_history.append(h)

    life_m, life_t = _sov(flat_ai_history)
    cur_m, cur_t = _sov(flat_ai_history, since=cutoff_30)
    prev_m, prev_t = _sov(flat_ai_history, since=cutoff_60, until=cutoff_30)

    def _pct(m: int, t: int) -> float:
        return round(100 * m / t, 1) if t else 0.0

    share_of_voice = {
        "lifetime": {"pct": _pct(life_m, life_t), "mentions": life_m, "total": life_t},
        "last_30d": {"pct": _pct(cur_m, cur_t), "mentions": cur_m, "total": cur_t},
        "prev_30d": {"pct": _pct(prev_m, prev_t), "mentions": prev_m, "total": prev_t},
        "delta_pts": round(_pct(cur_m, cur_t) - _pct(prev_m, prev_t), 1),
        "queries_tracked": len(ai_series),
    }

    # Call / lead / click attribution — the billing-proof row.
    # Every downstream call wrapped in _safe so one broken table or missing
    # snapshot can't cascade into a 500. Empty defaults gracefully degrade.
    tracking = await _safe(counts_for_slug(slug), {})
    tracking_sources = await _safe(counts_by_source(slug), {})
    funnel = await _safe(funnel_for_slug(slug), {"view": 0, "click": 0, "call": 0, "lead": 0, "click_rate": 0, "call_rate": 0, "lead_rate": 0, "overall": 0})
    trends = await _safe(trend_deltas(slug), {})
    reviews = await _safe(review_counts_for_slug(slug), {"month": 0, "lifetime": 0, "google_routed_month": 0})
    # Pull per-client avg_job_value from reporting_clients (operator-set).
    # Falls back to 400 (matches the leak-calc default) when the slug isn't
    # in the reporting table yet.
    from db.tracking import won_jobs_stats as _won_jobs_stats
    won_jobs = await _safe(_won_jobs_stats(slug), {"month": 0, "lifetime": 0, "revenue_month": 0, "revenue_lifetime": 0, "jobs": []})
    # Prefer LIVE GoHighLevel opportunities when GHL read is configured for this
    # slug, so the dashboard reflects the real CRM pipeline + won revenue instead
    # of the local tracking tables (which only fill from on-site call/form events).
    # Falls back to the local revenue tables when GHL isn't wired for the slug —
    # safe-by-default, no change in behavior for unmapped clients.
    from api_clients.ghl_read import fetch_revenue_summary as _ghl_revenue_summary
    revenue_agent_summary = await _safe(_ghl_revenue_summary(slug), None) or await _safe(
        revenue_summary(slug),
        {
            "contacts": 0,
            "pipeline_value": 0,
            "won_revenue": 0,
            "open_actions": 0,
            "opportunities": {},
            "estimates": {},
        },
    )
    from db.reporting import get_client_by_slug as _get_client
    rc = await _safe(_get_client(slug), None)
    avg_job_value = int((rc or {}).get("avg_job_value") or 400)
    attributed = attributed_value(tracking, avg_job_value=avg_job_value)
    # Map any active client → the monthly $ basis for CPL math. Ongoing clients
    # are on the optional $297/mo management retainer; the one-time DIY guide has
    # no recurring spend. Legacy roadmap/tier names still resolve for older records.
    held = await _safe(locks_for_slug(slug, active_only=True), [])
    tier = (held[0]["tier"] if held else "build").lower()
    retainer = {
        "diy": 0, "build": 299,
        # back-compat with retired roadmap / tier names
        "foundation": 0, "growth": 299, "scale": 299,
        "starter": 0, "pro": 299,
    }.get(tier, 299)
    cpl = cost_per_lead(tracking, monthly_retainer=retainer)
    annual = annualized_value(attributed)

    # Feature gating: call tracking + GSC are for done-for-you clients (Full
    # Build / ongoing). The DIY guide gets clicks/leads/rankings/AI — the
    # upgrade carrot. Legacy tier names still resolve for older records.
    call_tracking_on = tier in ("build", "growth", "scale", "pro")
    premium = tier in ("build", "growth", "scale", "pro")
    call_quality = await _safe(call_quality_stats(slug), None) if call_tracking_on else None
    gsc = await _safe(get_gsc_snapshot(slug), None) if premium else None
    gbp = await _safe(get_provider_snapshot(slug, "gbp"), None) if premium else None
    bing = await _safe(get_provider_snapshot(slug, "bing"), None) if premium else None
    cwv = await _safe(cwv_history(slug), [])
    # Lead-source rollup: collapse this-month source counts across call+lead
    # into a single 'where contacts came from' map for the pie.
    lead_sources: dict = {}
    for et in ("call", "lead"):
        for src, n in (tracking_sources.get(et) or {}).items():
            lead_sources[src] = lead_sources.get(src, 0) + n

    # Live integration status — drives the "✓ connected" chips in the empty
    # state so we never lie green when CallRail/GA4 env vars aren't set on
    # this Railway service. Booleans only; no secret values leave the server.
    integrations = {
        "callrail": bool(
            (os.getenv("CALLRAIL_API_KEY") or "").strip()
            and (os.getenv("CALLRAIL_ACCOUNT_ID") or "").strip()
        ),
        "ga4_measurement_protocol": bool(
            (os.getenv("GA4_MEASUREMENT_ID") or "").strip()
            and (os.getenv("GA4_API_SECRET") or "").strip()
        ),
        "rankings_tracker": bool(
            (os.getenv("GOOGLE_CUSTOM_SEARCH_API_KEY") or "").strip()
            and (os.getenv("GOOGLE_CUSTOM_SEARCH_CX") or "").strip()
        ),
        "gbp": bool((rc or {}).get("gbp_refresh_token")),
        "bing": bool((os.getenv("BING_WEBMASTER_API_KEY") or "").strip()),
    }

    return {
        "slug": slug,
        "client_name": cs.client_name,
        "target_url": cs.target_url,
        "tier": tier,
        "features": {"call_tracking": call_tracking_on, "search_console": tier in ("growth", "scale", "pro")},
        "google": google_series,
        "ai_mode": ai_series,
        "verified_wins": {
            "organic": list(getattr(cs, "verified_organic_wins", []) or []),
            "map_pack": list(getattr(cs, "verified_map_pack_wins", []) or []),
        },
        "implementation": implementation,
        "share_of_voice": share_of_voice,
        "tracking": tracking,
        "tracking_sources": tracking_sources,
        "tracking_trends": trends,
        "funnel": funnel,
        "reviews": reviews,
        "call_quality": call_quality,
        "search_console": gsc,
        "gbp_performance": gbp if (gbp and not gbp.get("error")) else None,
        "bing": bing if (bing and not bing.get("error")) else None,
        "cwv_trend": cwv,
        "lead_sources": lead_sources,
        "attributed_value": attributed,
        "annualized": annual,
        "cost_per_lead": cpl,
        "integrations": integrations,
        "won_jobs": won_jobs,
        "revenue_agent": {
            "contacts": int(revenue_agent_summary.get("contacts") or 0),
            "pipeline_value": int(revenue_agent_summary.get("pipeline_value") or 0),
            "won_revenue": int(revenue_agent_summary.get("won_revenue") or 0),
            "open_actions": int(revenue_agent_summary.get("open_actions") or 0),
            "opportunities": {
                status: int((data or {}).get("count") or 0)
                for status, data in (revenue_agent_summary.get("opportunities") or {}).items()
            },
            "estimates": {
                status: int((data or {}).get("count") or 0)
                for status, data in (revenue_agent_summary.get("estimates") or {}).items()
            },
        },
        "generated_at": datetime.utcnow().isoformat() + "Z",
    }


# ── AGENT TWO — WEEKLY REPORTING ──────────────────────────────


class ReportingClientUpsert(BaseModel):
    slug: str
    client_name: str
    client_email: str
    site_url: str
    money_keywords: List[str]
    conversion_rate: float = 0.03
    avg_job_value: int = 400
    brevo_template_id: Optional[int] = None
    gsc_property: Optional[str] = None
    ga_property_id: Optional[str] = None
    active: bool = True
    # New: lets the same row drive the case-study ranking tracker so adding
    # a retainer client doesn't need a code change in case_studies/configs.py.
    target_url: Optional[str] = None
    ai_mode_prompts: Optional[List[str]] = None


@app.post("/admin/reporting/clients")
async def admin_upsert_reporting_client(
    body: ReportingClientUpsert,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Create or update a weekly-reporting client. Idempotent by slug."""
    _check_admin(x_admin_key)
    cid = await reporting_upsert_client(
        slug=body.slug,
        client_name=body.client_name,
        client_email=body.client_email,
        site_url=body.site_url,
        money_keywords=body.money_keywords,
        conversion_rate=body.conversion_rate,
        avg_job_value=body.avg_job_value,
        brevo_template_id=body.brevo_template_id,
        gsc_property=body.gsc_property,
        ga_property_id=body.ga_property_id,
        active=body.active,
        target_url=body.target_url,
        ai_mode_prompts=body.ai_mode_prompts,
    )
    return {"ok": True, "id": cid, "slug": body.slug}


@app.get("/admin/reporting/clients")
async def admin_list_reporting_clients(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {"clients": await get_active_clients()}


@app.post("/admin/reporting/run/{slug}")
async def admin_run_reporting_one(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Trigger Agent Two for a single client. Use for testing before cron goes live."""
    _check_admin(x_admin_key)
    return await run_for_client(slug)


# ── IMPLEMENTATION TRACKER (work-delivered feed) ──────────────


class ReportingTaskCreate(BaseModel):
    slug: str
    title: str
    category: str = "other"       # content | citation | review | gbp | fix | other
    status: str = "done"          # done | in_progress | next_up
    detail: Optional[str] = None
    url: Optional[str] = None
    week_of: Optional[str] = None  # ISO date of the Monday; optional


@app.post("/admin/reporting/tasks")
async def admin_add_reporting_task(
    body: ReportingTaskCreate,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Log a work item for a client — surfaces on /r/client/<slug> + weekly email."""
    _check_admin(x_admin_key)
    if not body.title.strip():
        raise HTTPException(status_code=400, detail="title is required")
    if body.category not in TASK_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"category must be one of {TASK_CATEGORIES}")
    if body.status not in TASK_STATUSES:
        raise HTTPException(status_code=400, detail=f"status must be one of {TASK_STATUSES}")
    tid = await reporting_add_task(
        slug=body.slug,
        title=body.title,
        category=body.category,
        status=body.status,
        detail=body.detail,
        url=body.url,
        week_of=body.week_of,
    )
    return {"ok": True, "id": tid, "slug": body.slug}


@app.get("/admin/reporting/tasks/{slug}")
async def admin_list_reporting_tasks(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {"slug": slug, "tasks": await reporting_list_tasks(slug)}


@app.delete("/admin/reporting/tasks/{task_id}")
async def admin_delete_reporting_task(
    task_id: int,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    ok = await reporting_delete_task(task_id)
    if not ok:
        raise HTTPException(status_code=404, detail="No such task")
    return {"ok": True, "deleted": task_id}


@app.post("/admin/reporting/run-weekly")
async def admin_run_reporting_weekly(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Endpoint cron-job.org hits every Monday 7am ET. Runs ALL active clients."""
    _check_admin(x_admin_key)
    return await run_weekly_for_all_active()


@app.get("/admin/reporting/sends")
async def admin_reporting_recent_sends(
    slug: Optional[str] = None,
    limit: int = 50,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {"sends": await reporting_recent_sends(slug=slug, limit=max(1, min(limit, 200)))}


# ── PLAYBOOKS — duplicate-a-workflow onboarding ──────────────


@app.get("/admin/reporting/playbooks")
async def admin_list_playbooks(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
    service: Optional[str] = None,
    city: Optional[str] = None,
):
    """
    Preview every tier playbook (task list + suggested keywords/prompts when
    service+city are given). Used by the admin UI to render a "what will be
    created" block before the operator clicks Onboard.
    """
    _check_admin(x_admin_key)
    return {
        "playbooks": {tier: get_playbook(tier) for tier in PLAYBOOKS.keys()},
        "suggested_money_keywords": suggest_money_keywords(service or "", city or ""),
        "suggested_ai_mode_prompts": suggest_ai_mode_prompts(service or "", city or ""),
    }


class SeedPlaybookRequest(BaseModel):
    slug: str
    tier: str  # starter | growth | pro


@app.post("/admin/reporting/seed-playbook")
async def admin_seed_playbook(
    body: SeedPlaybookRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Append a tier playbook's task list to an existing client. Idempotent
    by intent — calling twice will duplicate tasks, so the UI guards this."""
    _check_admin(x_admin_key)
    tasks = get_playbook(body.tier)
    if not tasks:
        raise HTTPException(status_code=400, detail=f"Unknown tier '{body.tier}'")
    created: List[int] = []
    for t in tasks:
        tid = await reporting_add_task(
            slug=body.slug,
            title=t["title"],
            category=t["category"],
            status=t["status"],
        )
        created.append(tid)
    return {"ok": True, "slug": body.slug, "tier": body.tier, "count": len(created)}


class OnboardClientRequest(BaseModel):
    slug: str
    client_name: str
    client_email: str
    site_url: str
    tier: str = "growth"               # starter | growth | pro
    service: Optional[str] = None      # e.g. "soft wash" — for keyword/prompt seeding
    city: Optional[str] = None         # e.g. "Palm Harbor, FL"
    money_keywords: Optional[List[str]] = None     # override the suggestion
    ai_mode_prompts: Optional[List[str]] = None    # override the suggestion
    target_url: Optional[str] = None
    gsc_property: Optional[str] = None
    ga_property_id: Optional[str] = None
    forward_number: Optional[str] = None  # client's real phone for call-tracking forward (Growth/Pro)
    conversion_rate: float = 0.03
    avg_job_value: int = 400
    seed_tasks: bool = True            # seed the tier playbook into reporting_tasks


@app.post("/admin/reporting/onboard")
async def admin_onboard_client(
    body: OnboardClientRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """
    One-shot new-client setup: upserts the reporting_clients row + seeds
    the tier playbook into reporting_tasks. Returns the dashboard URL the
    operator can hand the client.

    Keywords + prompts default to (service, city) suggestions when the
    caller doesn't override — so the operator can onboard with just the
    business name, email, site, service, and city.
    """
    _check_admin(x_admin_key)
    if body.tier not in PLAYBOOKS:
        raise HTTPException(status_code=400, detail=f"tier must be one of {list(PLAYBOOKS)}")

    # ── Local Lock guardrail ─────────────────────────────────
    # If service + city are provided, claim the Lock atomically. If a different
    # client already holds the (niche, city) lock, refuse — this is the system
    # constraint that makes the Lock promise true (visibility exclusivity, not
    # sales exclusivity). Same client re-onboarding the same market is a no-op.
    lock_id: Optional[int] = None
    if body.service and body.city:
        claim = await claim_lock(
            slug=body.slug,
            niche=body.service,
            city=body.city,
            tier=body.tier,
            notes=f"onboard via {body.client_name}",
        )
        if not claim.get("ok"):
            holder = claim.get("holder") or {}
            raise HTTPException(
                status_code=409,
                detail={
                    "error": "lock_conflict",
                    "message": f"The {body.service} Lock for {body.city} is already held by client '{holder.get('slug')}'. Pick a different city, a different niche, or release the existing lock first.",
                    "holder": holder,
                },
            )
        lock_id = claim.get("lock_id")

    keywords = body.money_keywords or suggest_money_keywords(body.service or "", body.city or "")
    prompts = body.ai_mode_prompts or suggest_ai_mode_prompts(body.service or "", body.city or "")

    cid = await reporting_upsert_client(
        slug=body.slug,
        client_name=body.client_name,
        client_email=body.client_email,
        site_url=body.site_url,
        money_keywords=keywords,
        conversion_rate=body.conversion_rate,
        avg_job_value=body.avg_job_value,
        gsc_property=body.gsc_property,
        ga_property_id=body.ga_property_id,
        active=True,
        target_url=body.target_url or body.site_url,
        ai_mode_prompts=prompts,
        forward_number=body.forward_number,
    )

    seeded = 0
    if body.seed_tasks:
        for t in get_playbook(body.tier):
            await reporting_add_task(
                slug=body.slug,
                title=t["title"],
                category=t["category"],
                status=t["status"],
            )
            seeded += 1

    return {
        "ok": True,
        "client_id": cid,
        "slug": body.slug,
        "tier": body.tier,
        "tasks_seeded": seeded,
        "money_keywords": keywords[:5],
        "ai_mode_prompts": prompts,
        "lock_id": lock_id,
        "dashboard_url": f"/r/client/{body.slug}",
    }


# ── Local Lock — visibility-exclusivity enforcement ─────────


@app.get("/locks/check")
async def public_check_lock(niche: str, city: str):
    """
    Public availability check. Used by the front-end to honestly say
    'Tampa plumber Lock is available' or 'already locked' — without
    exposing the holder's identity to the public. Operator-side details
    (slug, claimed_at) only return on the admin endpoint.
    """
    held = await check_lock(niche, city)
    return {
        "niche": niche,
        "city": city,
        "available": held is None,
        "tier": (held or {}).get("tier") if held else None,
    }


@app.get("/locks/recent")
async def public_recent_locks(limit: int = 8):
    """Anonymized recent locks for the homepage social-proof ticker.
    No client identities — just niche + city + tier. Empty list when no
    locks exist yet (front-end hides the ticker)."""
    return {"locks": await recent_locks_public(limit)}


@app.get("/admin/locks")
async def admin_list_locks(
    active_only: bool = True,
    slug: Optional[str] = None,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    if slug:
        return {"locks": await locks_for_slug(slug, active_only=active_only)}
    return {"locks": await list_all_locks(active_only=active_only)}


class LockClaimRequest(BaseModel):
    slug: str
    niche: str
    city: str
    tier: str = "foundation"
    notes: Optional[str] = None


@app.post("/admin/locks/claim")
async def admin_claim_lock(
    body: LockClaimRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Manual lock claim (separate from onboard, in case the operator wants
    to reserve a (niche, city) before the client has a slug yet)."""
    _check_admin(x_admin_key)
    if body.tier not in ("starter", "growth", "pro"):
        raise HTTPException(status_code=400, detail="tier must be starter | growth | pro")
    # Soft-warn (don't block) when slug exceeds tier quota.
    held = await locks_for_slug(body.slug, active_only=True)
    quota = LOCK_TIER_QUOTAS.get(body.tier, 1)
    quota_warning = None
    if len(held) >= quota:
        quota_warning = f"{body.slug} already holds {len(held)} locks at tier '{body.tier}' (quota {quota}). Allowing, but flag for review."
    claim = await claim_lock(
        slug=body.slug,
        niche=body.niche,
        city=body.city,
        tier=body.tier,
        notes=body.notes,
    )
    if not claim.get("ok"):
        raise HTTPException(status_code=409, detail=claim)
    return {**claim, "quota_warning": quota_warning}


@app.delete("/admin/locks/{lock_id}")
async def admin_release_lock(
    lock_id: int,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    ok = await release_lock(lock_id)
    if not ok:
        raise HTTPException(status_code=404, detail="No active lock with that id")
    return {"ok": True, "released": lock_id}


# ── PROSPECT PIPELINE — the sprint engine ───────────────────
#
# Batch-grade a list of local businesses with the real audit scoring (no
# side effects — does NOT email the prospect or save a public audit), then
# store each with a ready-to-send draft cold email. Work the hottest leads
# (biggest revenue leak) first via /lp/outreach-admin.


async def grade_prospect(
    business_name: str, city: str, website: str, niche: str,
) -> dict:
    """
    Side-effect-free grade of one prospect. Reuses the same Google-data
    scoring as /audit but skips save_audit, the follow-up emails, and the
    lead upsert — this is prospecting, not a customer audit. Skips the
    competitors + on-page HTML pulls to keep the per-prospect API cost to
    ~3 calls so a batch of 15 stays well under the daily ceiling.
    """
    bt = normalize_business_type(niche)
    site = website.strip() if website and website.strip() else ""
    site_url = site if site.startswith("http") else (f"https://{site}" if site else "")
    budget = ApiBudget(4)

    async with httpx.AsyncClient() as client:
        page_speed_result, safe_browsing_result, business_info_result = await asyncio.gather(
            get_page_speed(client, site_url, budget) if site_url else _noop_dict(),
            get_safe_browsing(client, site_url, budget) if site_url else _noop_dict(),
            get_business_info(client, business_name, city, budget),
        )

    total_score, _cats, _sigs = compute_home_services_score(
        page_speed_result, business_info_result, safe_browsing_result,
    )
    incomplete = total_score < 0
    scoring_score = 50 if incomplete else total_score
    monthly_leak = calculate_revenue_leak(bt, scoring_score).get("monthly_leak", 0)
    grade, _label = get_grade(total_score)
    recs = generate_recommendations(business_info_result, page_speed_result, safe_browsing_result)
    top = recs[0] if recs else None
    found = bool(business_info_result.get("website") or business_info_result.get("place_id"))
    resolved_site = site_url or (business_info_result.get("website") or "")

    return {
        "score": None if incomplete else total_score,
        "grade": grade,
        "monthly_leak": monthly_leak,
        "top_fix": (top or {}).get("title") if isinstance(top, dict) else getattr(top, "title", None),
        "top_fix_detail": (top or {}).get("detail") if isinstance(top, dict) else getattr(top, "detail", None),
        "found_on_google": found,
        "website": resolved_site,
    }


async def _noop_dict() -> dict:
    return {"ok": False}


def draft_outreach_email(
    business_name: str, city: str, niche: str, score, monthly_leak: int,
    top_fix: Optional[str],
) -> tuple:
    """Templated cold email from real audit data. Coach Ty voice — short,
    specific, one ask. Returns (subject, body). No fabricated numbers; every
    figure comes from the grade we just ran."""
    niche_label = (niche or "local").strip()
    score_line = f"a {score}/100 Growth Score" if score is not None else "some gaps in your AI visibility"
    leak_line = (
        f"about ${monthly_leak:,}/mo in jobs slipping to competitors"
        if monthly_leak else "jobs slipping to competitors who show up first"
    )
    fix_line = f"The #1 fix: {top_fix}." if top_fix else "There's a clear #1 fix we'd start with."

    subject = f"{business_name} — invisible when people ask AI for a {niche_label} in {city}?"
    body = (
        f"Hey — Coach Ty here, Tampa.\n\n"
        f"I ran {business_name} through our free Growth Score and you came back with "
        f"{score_line}. When someone asks Google, ChatGPT, or Gemini for a {niche_label} in "
        f"{city}, you're getting skipped — that's {leak_line}.\n\n"
        f"{fix_line}\n\n"
        f"I do this done-for-you for one {niche_label} per agreed territory (so I'd never take "
        f"your competitor here). Want me to send your full scorecard + the 3 fixes worth the most? "
        f"Just reply. Or see the plan — $497/month, backed by my launch commitment: "
        f"{PUBLIC_APP_URL}/pricing\n\n"
        f"— Coach Ty\nLola — AI Leads Expert · Ty Alexander Media"
    )
    return subject, body


class ProspectInput(BaseModel):
    business_name: str
    city: str
    website: Optional[str] = None
    niche: Optional[str] = None
    email: Optional[str] = None


class GradeBatchRequest(BaseModel):
    businesses: List[ProspectInput]
    default_niche: Optional[str] = None


@app.post("/admin/prospects/grade-batch")
async def admin_grade_batch(
    body: GradeBatchRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Grade up to 15 prospects (real Google data, no side effects) and store
    each with a draft cold email. Bounded concurrency keeps Google spend sane."""
    _check_admin(x_admin_key)
    items = body.businesses[:15]
    if not items:
        raise HTTPException(status_code=400, detail="Provide 1–15 businesses")

    sem = asyncio.Semaphore(3)

    async def _one(p: ProspectInput) -> dict:
        niche = (p.niche or body.default_niche or "other").strip()
        async with sem:
            try:
                g = await grade_prospect(p.business_name, p.city, p.website or "", niche)
            except Exception as e:  # one bad prospect can't kill the batch
                return {"business_name": p.business_name, "city": p.city, "ok": False, "error": str(e)}
        subject, email_body = draft_outreach_email(
            p.business_name, p.city, niche, g["score"], g["monthly_leak"], g["top_fix"],
        )
        pid = await upsert_prospect(
            business_name=p.business_name, city=p.city, website=g["website"], niche=niche,
            score=g["score"], grade=g["grade"], monthly_leak=g["monthly_leak"],
            top_fix=g["top_fix"], top_fix_detail=g["top_fix_detail"],
            draft_subject=subject, draft_body=email_body, found_on_google=g["found_on_google"],
            email=(p.email or None),
        )
        return {
            "id": pid, "business_name": p.business_name, "city": p.city, "ok": True,
            "score": g["score"], "monthly_leak": g["monthly_leak"], "found_on_google": g["found_on_google"],
        }

    results = await asyncio.gather(*[_one(p) for p in items])
    graded = [r for r in results if r.get("ok")]
    return {"ok": True, "graded": len(graded), "results": results}


@app.get("/admin/prospects")
async def admin_list_prospects(
    status: Optional[str] = None,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {
        "stats": await pipeline_stats(),
        "prospects": await list_prospects(status=status),
    }


class ProspectStatusUpdate(BaseModel):
    status: str
    notes: Optional[str] = None


@app.post("/admin/prospects/{prospect_id}/status")
async def admin_update_prospect(
    prospect_id: int,
    body: ProspectStatusUpdate,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    if body.status not in PROSPECT_STATUSES:
        raise HTTPException(status_code=400, detail=f"status must be one of {list(PROSPECT_STATUSES)}")
    ok = await update_prospect_status(prospect_id, body.status, body.notes)
    if not ok:
        raise HTTPException(status_code=404, detail="No such prospect")
    return {"ok": True, "id": prospect_id, "status": body.status}


# ── CALL / LEAD / CLICK TRACKING — the billing-proof layer ──
#
# First-party tracked links the client puts on their GBP + site. Each hit
# logs an event tied to the client slug, then redirects/responds so the
# user never notices. Counts surface on /r/client/<slug> as the ROI proof
# that justifies (and raises) the retainer. No 3rd-party call-tracking
# vendor needed for v1 — these are click-to-call + tracked-link + form-post.

_PIXEL_GIF = bytes.fromhex(
    "47494638396101000100800000000000ffffff21f90401000000002c"
    "00000000010001000002024401003b"
)


def _client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for", "")
    return xff.split(",")[0].strip() if xff else (request.client.host if request.client else "")


@app.get("/t/c/{slug}")
async def track_call(slug: str, request: Request, to: str = "", source: str = "gbp"):
    """Click-to-call tracker. Put https://www.coachtyleads.com/t/c/<slug>?to=tel:+1727...
    behind the client's 'Call' button. Logs a call event, 302s to the tel: link."""
    await log_event(slug, "call", source=source, ip=_client_ip(request),
                    meta={"to": to[:64]})
    target = to if to.startswith("tel:") else (f"tel:{to}" if to else "/")
    return RedirectResponse(url=target, status_code=302)


@app.get("/t/go/{slug}")
async def track_click(slug: str, request: Request, to: str = "", source: str = "website"):
    """Tracked outbound/website link. Logs a click, 302s to ?to= URL."""
    await log_event(slug, "click", source=source, ip=_client_ip(request),
                    meta={"to": to[:200]})
    target = to if to.startswith("http") else "/"
    return RedirectResponse(url=target, status_code=302)


@app.get("/t/pixel/{slug}.gif")
async def track_pixel(slug: str, request: Request, source: str = "page"):
    """1x1 view pixel. Embed <img src=".../t/pixel/<slug>.gif"> on the client page."""
    await log_event(slug, "view", source=source, ip=_client_ip(request))
    return Response(content=_PIXEL_GIF, media_type="image/gif",
                    headers={"Cache-Control": "no-store, max-age=0"})


class LeadEvent(BaseModel):
    source: Optional[str] = "form"
    name: Optional[str] = None
    contact: Optional[str] = None
    note: Optional[str] = None


@app.post("/t/lead/{slug}")
async def track_lead(slug: str, body: LeadEvent, request: Request):
    """Form-submission tracker. Client's form posts here (CORS-open) to log
    a lead. Stores only light metadata — never sensitive PII beyond contact."""
    await log_event(slug, "lead", source=body.source or "form", ip=_client_ip(request),
                    meta={"name": (body.name or "")[:80], "contact": (body.contact or "")[:120],
                          "note": (body.note or "")[:200]})
    return {"ok": True}


@app.get("/t/lead/{slug}")
async def track_lead_beacon(slug: str, request: Request, source: str = "form"):
    """CORS-free lead beacon for cross-site embedding. Client's form fires
    a fetch(..., {mode:'no-cors'}) or an <img> to this URL on submit. Returns
    the 1x1 pixel so it doubles as an image beacon."""
    await log_event(slug, "lead", source=source, ip=_client_ip(request))
    return Response(content=_PIXEL_GIF, media_type="image/gif",
                    headers={"Cache-Control": "no-store, max-age=0"})


# ── CALL TRACKING — caller ID + duration via Twilio ─────────
#
# CallRail-grade: a Lola-provisioned Twilio number forwards to the client's
# real phone and logs caller ID + duration + recording. Setup per client:
#   1. Buy a Twilio number near the client's area code.
#   2. Set its Voice webhook (A CALL COMES IN) to:
#        https://<api>/twilio/voice/<slug>?source=gbp
#   3. Set the call-status callback to /twilio/status/<slug>.
#   4. Store the client's REAL number as forward_number (onboard or admin).
#   5. Put the Twilio number on the client's GBP "Call" field.
# Now every call is logged with the actual caller's number + how long they
# talked — the undeniable proof. Caller numbers are PII: admin-only surface.


def _twiml(xml_body: str) -> PlainTextResponse:
    return PlainTextResponse(
        content=f'<?xml version="1.0" encoding="UTF-8"?><Response>{xml_body}</Response>',
        media_type="text/xml",
    )


@app.post("/twilio/voice/{slug}")
async def twilio_voice(slug: str, request: Request, source: str = "gbp"):
    """Twilio hits this when a call comes in to the tracking number. We log
    the caller, then return TwiML that forwards to the client's real line +
    records. Forwarding number comes from reporting_clients.forward_number."""
    form = await request.form()
    call_sid = str(form.get("CallSid") or "")
    caller = str(form.get("From") or "")
    tracking_number = str(form.get("To") or "")
    caller_city = str(form.get("FromCity") or "") or None
    caller_state = str(form.get("FromState") or "") or None

    rc = await get_reporting_client_by_slug(slug)
    forward = (rc or {}).get("forward_number")

    if call_sid:
        await log_call(
            slug, call_sid=call_sid, caller_number=caller, tracking_number=tracking_number,
            forwarded_to=forward, source=source, caller_city=caller_city, caller_state=caller_state,
        )
        # Also tick the generic 'call' event so the public counters move.
        await log_event(slug, "call", source=source, meta={"sid": call_sid})

    status_cb = f"{_public_api_base(request)}/twilio/status/{slug}"
    if forward:
        dial = (
            f'<Dial record="record-from-answer-dual" '
            f'recordingStatusCallback="{status_cb}" '
            f'action="{status_cb}" method="POST" callerId="{tracking_number}">'
            f"{_xml_escape(forward)}</Dial>"
        )
        return _twiml(dial)
    # No forward set — don't drop the customer; say a graceful line.
    return _twiml(
        '<Say voice="alice">Thanks for calling. Please hold while we connect you, '
        'or call back shortly.</Say>'
    )


@app.post("/twilio/status/{slug}")
async def twilio_status(slug: str, request: Request):
    """Call-status + recording callback. Stamps final duration + recording,
    and — if the call was missed — fires Missed-Call Text-Back."""
    form = await request.form()
    call_sid = str(form.get("CallSid") or "")
    status = str(form.get("DialCallStatus") or form.get("CallStatus") or "completed")
    duration = int(form.get("DialCallDuration") or form.get("CallDuration") or 0)
    recording = str(form.get("RecordingUrl") or "") or None
    if call_sid:
        await update_call_status(call_sid, status=status, duration_sec=duration, recording_url=recording)

    caller = str(form.get("From") or "")
    tracking = str(form.get("To") or form.get("Called") or "")
    try:
        await _maybe_text_back(
            slug, call_sid=call_sid, status=status, duration=duration,
            caller=caller, tracking=tracking,
        )
    except Exception as e:  # never break the call flow on a text-back hiccup
        print(f"MCTB error: {e}")
    return _twiml("")


async def _maybe_text_back(
    slug: str, *, call_sid: str, status: str, duration: int, caller: str, tracking: str,
) -> None:
    """Instantly text a caller back when their forwarded call went unanswered.

    Opt-in per client (needs an mctb_config row with enabled=1) and gated on
    MCTB_ENABLED + Twilio. Dedup is atomic on call_sid, so Twilio's duplicate
    status callbacks can't double-text.
    """
    if not (mctb_globally_enabled() and twilio_enabled()):
        return
    if not caller or not mctb_is_missed(status, duration):
        return
    cfg = await mctb_get_config(slug)
    if not cfg or not cfg.get("enabled"):
        return  # opt-in only
    if await mctb_already_texted(call_sid):
        return
    rc = await get_reporting_client_by_slug(slug)
    business = (rc or {}).get("client_name") or slug.replace("-", " ").title()
    quote_url = cfg.get("quote_url") or (rc or {}).get("site_url")
    body = mctb_render_text(cfg.get("template"), business=business, quote_url=quote_url)
    # Reserve the call_sid FIRST — if a duplicate callback already claimed it,
    # bail without sending a second text.
    if not await mctb_record_texted(call_sid, slug, caller):
        return
    ok = await send_sms(caller, body, from_number=tracking)
    print(f"📲 MCTB {'sent' if ok else 'attempted'} for {slug} → {caller}")


def _xml_escape(s: str) -> str:
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _public_api_base(request: Request) -> str:
    """Best-effort public base URL for building callback URLs."""
    env = os.getenv("PUBLIC_API_BASE")
    if env:
        return env.rstrip("/")
    return str(request.base_url).rstrip("/")


@app.post("/admin/gsc/{slug}/run")
async def admin_gsc_run(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Pull a fresh Search Console + Analytics snapshot for a client and
    cache it. Run weekly via cron (same cadence as ranking snapshots). The
    public dashboard reads the cached blob — never hits Google live."""
    _check_admin(x_admin_key)
    rc = await get_reporting_client_by_slug(slug)
    if not rc:
        raise HTTPException(status_code=404, detail="Onboard the client first (no reporting_clients row)")
    data = await fetch_search_metrics(
        site_url=rc.get("site_url") or rc.get("target_url") or "",
        gsc_property=rc.get("gsc_property"),
        ga_property_id=rc.get("ga_property_id"),
        money_keywords=rc.get("money_keywords") or [],
    )
    await save_gsc_snapshot(slug, data)
    return {"ok": True, "slug": slug, "snapshot": data}


class GbpTokenRequest(BaseModel):
    location_id: str   # 'locations/123…' or the bare numeric id
    refresh_token: str


@app.post("/admin/gbp/{slug}/token")
async def admin_gbp_token(
    slug: str,
    body: GbpTokenRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Store the client's GBP OAuth refresh token + location id (one-time
    after the owner grants consent). Enables GBP Performance pulls."""
    _check_admin(x_admin_key)
    ok = await set_gbp_credentials(slug, body.location_id.strip(), body.refresh_token.strip())
    if not ok:
        raise HTTPException(status_code=404, detail="Onboard the client first")
    return {"ok": True, "slug": slug, "gbp_connected": True}


# ── GBP OAuth helper flow ──────────────────────────────────────────────────
# Removes the manual consent-dance friction. After the env vars
# GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are set on Railway,
# the operator opens /admin/gbp/oauth/url?slug=X (admin-keyed), pastes the
# returned URL into a browser as the GBP owner, and is redirected back to
# /admin/gbp/oauth/callback. The callback does the code→refresh_token
# exchange, lists the connected locations, persists everything, and returns
# the picked location_id so the operator can confirm.

_GBP_OAUTH_SCOPES = "https://www.googleapis.com/auth/business.manage"
# Google's OAuth redirect must match the Cloud Console "Authorized redirect URIs"
# list exactly. We default to the Railway domain but allow override.
_GBP_OAUTH_REDIRECT = (
    os.getenv("GBP_OAUTH_REDIRECT_URI")
    or "https://lola-backend-production.up.railway.app/admin/gbp/oauth/callback"
).strip()

# In-memory holding pen for refresh tokens returned by the OAuth callback,
# keyed by slug. Lets the operator finish the multi-location case via a
# second admin-keyed call without ever exposing the raw token in a URL or
# response body. Cleared on every successful POST /admin/gbp/{slug}/pick.
_GBP_PENDING_TOKENS: dict[str, str] = {}


@app.get("/admin/gbp/oauth/url")
async def admin_gbp_oauth_url(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Returns the Google consent URL to open as the GBP owner. After they
    approve, Google redirects to /admin/gbp/oauth/callback?code=...&state=...
    which finishes the exchange."""
    _check_admin(x_admin_key)
    from urllib.parse import urlencode
    client_id = (os.getenv("GOOGLE_OAUTH_CLIENT_ID") or "").strip()
    if not client_id:
        raise HTTPException(
            status_code=503,
            detail="GOOGLE_OAUTH_CLIENT_ID not set on Railway",
        )
    qs = urlencode({
        "client_id": client_id,
        "redirect_uri": _GBP_OAUTH_REDIRECT,
        "response_type": "code",
        "scope": _GBP_OAUTH_SCOPES,
        # access_type=offline + prompt=consent guarantees a refresh_token even
        # for accounts that have previously authorized this app.
        "access_type": "offline",
        "prompt": "consent",
        "include_granted_scopes": "true",
        "state": slug,
    })
    return {
        "consent_url": f"https://accounts.google.com/o/oauth2/v2/auth?{qs}",
        "redirect_uri": _GBP_OAUTH_REDIRECT,
        "slug": slug,
        "note": "Open consent_url in a browser signed in as the GBP owner.",
    }


@app.get("/admin/gbp/oauth/callback")
async def admin_gbp_oauth_callback(code: str = "", state: str = "", error: str = ""):
    """Google redirects here after the owner grants consent. Exchanges the
    auth code for a refresh_token, lists the owner's GBP accounts +
    locations, stores everything against `state` (the slug) if a single
    location is obvious, and returns the full picker payload so the
    operator can confirm which location_id to keep."""
    if error:
        raise HTTPException(status_code=400, detail=f"Google OAuth error: {error}")
    if not code or not state:
        raise HTTPException(status_code=400, detail="Missing code or state")

    client_id = (os.getenv("GOOGLE_OAUTH_CLIENT_ID") or "").strip()
    client_secret = (os.getenv("GOOGLE_OAUTH_CLIENT_SECRET") or "").strip()
    if not (client_id and client_secret):
        raise HTTPException(
            status_code=503,
            detail="GOOGLE_OAUTH_CLIENT_ID/SECRET not set on Railway",
        )

    async with httpx.AsyncClient(timeout=15.0) as http:
        tok = await http.post("https://oauth2.googleapis.com/token", data={
            "code": code,
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": _GBP_OAUTH_REDIRECT,
            "grant_type": "authorization_code",
        })
        if tok.status_code != 200:
            raise HTTPException(status_code=502, detail=f"token exchange failed: {tok.text[:200]}")
        tok_body = tok.json()
        refresh_token = tok_body.get("refresh_token")
        access_token = tok_body.get("access_token")
        if not refresh_token:
            raise HTTPException(
                status_code=400,
                detail="Google did not return a refresh_token — revoke the app at "
                       "myaccount.google.com/permissions and retry.",
            )

        # List accounts → locations. Some GBP owners only manage one location,
        # in which case we auto-pick it and store everything.
        accounts: list = []
        try:
            a = await http.get(
                "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if a.status_code == 200:
                accounts = a.json().get("accounts", []) or []
        except Exception:
            pass

        locations: list = []
        for acct in accounts:
            try:
                l = await http.get(
                    f"https://mybusinessbusinessinformation.googleapis.com/v1/{acct.get('name')}/locations",
                    params={"readMask": "name,title,storefrontAddress,phoneNumbers"},
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                if l.status_code == 200:
                    for loc in (l.json().get("locations", []) or []):
                        locations.append({
                            "account": acct.get("name"),
                            "location_id": loc.get("name"),  # 'locations/123…'
                            "title": loc.get("title"),
                            "phone": ((loc.get("phoneNumbers") or {}).get("primaryPhone")),
                        })
            except Exception:
                continue

    saved_location = None
    if len(locations) == 1:
        saved_location = locations[0]["location_id"]
        await set_gbp_credentials(state, saved_location, refresh_token)
        _GBP_PENDING_TOKENS.pop(state, None)
    else:
        # Multi-location case: stash the token by slug so the operator can
        # finish via POST /admin/gbp/{slug}/pick without re-doing OAuth.
        _GBP_PENDING_TOKENS[state] = refresh_token

    return {
        "ok": True,
        "slug": state,
        "refresh_token_captured": True,
        "auto_saved_location_id": saved_location,
        "locations": locations,
        "next_step": (
            f"Single location auto-saved — try POST /admin/metrics/{state}/run."
            if saved_location
            else f"Multiple locations — POST /admin/gbp/{state}/pick "
                 "with {\"location_id\": \"locations/...\"} to finish."
        ),
    }


class GbpPickRequest(BaseModel):
    location_id: str


@app.post("/admin/gbp/{slug}/pick")
async def admin_gbp_pick(
    slug: str,
    body: GbpPickRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Finish the multi-location OAuth flow: pulls the stashed refresh
    token from the prior /admin/gbp/oauth/callback hit and saves it
    against the chosen location_id."""
    _check_admin(x_admin_key)
    refresh_token = _GBP_PENDING_TOKENS.get(slug)
    if not refresh_token:
        raise HTTPException(
            status_code=409,
            detail=f"No pending OAuth session for slug={slug}. Re-run /admin/gbp/oauth/url first.",
        )
    ok = await set_gbp_credentials(slug, body.location_id.strip(), refresh_token)
    if not ok:
        raise HTTPException(status_code=404, detail="Onboard the client first")
    _GBP_PENDING_TOKENS.pop(slug, None)
    return {"ok": True, "slug": slug, "gbp_connected": True, "location_id": body.location_id}


class WonJobRequest(BaseModel):
    job_value: int               # dollars, e.g. 650
    service_type: Optional[str] = None   # "roof cleaning", "soft wash", etc.
    source: Optional[str] = None         # gbp / callrail / website / ai_search
    call_sid: Optional[str] = None       # link to specific tracked_calls row
    opportunity_id: Optional[int] = None # link to Revenue Agent opportunity
    notes: Optional[str] = None


@app.post("/admin/won-jobs/{slug}")
async def admin_log_won_job(
    slug: str,
    body: WonJobRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Record a confirmed won/closed job for a client. Use this to track
    ACTUAL revenue separately from the estimated attribution model.

    Example — log a $750 roof cleaning that came from a CallRail call:
        POST /admin/won-jobs/sandbar
        { "job_value": 750, "service_type": "roof cleaning", "source": "callrail" }

    The dashboard's Won Jobs card shows real vs estimated revenue so the
    client (and operator) can see the actual ROI, not just a model estimate.
    """
    _check_admin(x_admin_key)
    if body.job_value <= 0:
        raise HTTPException(status_code=400, detail="job_value must be > 0")
    from db.tracking import won_jobs_stats
    import aiosqlite
    db_path = os.getenv("DB_PATH", "lola.db")
    async with aiosqlite.connect(db_path) as db:
        if body.opportunity_id:
            async with db.execute(
                "SELECT id FROM revenue_opportunities WHERE id = ? AND slug = ?",
                (body.opportunity_id, slug.strip().lower()),
            ) as cur:
                if not await cur.fetchone():
                    raise HTTPException(status_code=404, detail="opportunity_id not found")
        await db.execute(
            """INSERT INTO won_jobs (slug, call_sid, opportunity_id, job_value, service_type, source, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                slug.strip().lower(),
                (body.call_sid or "").strip() or None,
                body.opportunity_id,
                body.job_value,
                (body.service_type or "").strip() or None,
                (body.source or "").strip() or None,
                (body.notes or "").strip() or None,
            ),
        )
        await db.commit()
    if body.opportunity_id:
        await link_won_job_to_opportunity(body.opportunity_id, body.job_value)
    stats = await won_jobs_stats(slug)
    return {
        "ok": True,
        "slug": slug,
        "jobs_this_month": stats["month"],
        "revenue_this_month": stats["revenue_month"],
        "lifetime_jobs": stats["lifetime"],
        "lifetime_revenue": stats["revenue_lifetime"],
    }


@app.get("/admin/won-jobs/{slug}")
async def admin_list_won_jobs(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """List all recorded won jobs for a slug."""
    _check_admin(x_admin_key)
    from db.tracking import won_jobs_stats
    return await won_jobs_stats(slug)


# ── REVENUE AGENT ADMIN API ───────────────────────────────────

class OpportunityRequest(BaseModel):
    title: str
    contact_id: Optional[int] = None
    source: Optional[str] = None
    source_id: Optional[str] = None
    status: str = "new"
    estimated_value: int = 0
    notes: Optional[str] = None


class OpportunityStatusRequest(BaseModel):
    status: str
    won_value: Optional[int] = None
    notes: Optional[str] = None


class EstimateRequest(BaseModel):
    opportunity_id: Optional[int] = None
    contact_id: Optional[int] = None
    amount: int
    status: str = "sent"
    description: Optional[str] = None


class EstimateStatusRequest(BaseModel):
    status: str


class RevenueActionRequest(BaseModel):
    status: str = "completed"


@app.post("/admin/revenue/{slug}/run")
async def admin_run_revenue_agent(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return await run_revenue_agent(slug)


@app.get("/admin/revenue/{slug}/summary")
async def admin_revenue_summary(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return await revenue_summary(slug)


@app.post("/admin/opportunities/{slug}")
async def admin_create_opportunity(
    slug: str,
    body: OpportunityRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="title is required")
    if body.estimated_value < 0:
        raise HTTPException(status_code=400, detail="estimated_value must be >= 0")
    try:
        oid = await upsert_opportunity(
            slug=slug,
            title=title,
            contact_id=body.contact_id,
            source=(body.source or "").strip() or None,
            source_id=(body.source_id or "").strip() or None,
            status=body.status,
            estimated_value=body.estimated_value,
            notes=(body.notes or "").strip() or None,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"ok": True, "id": oid}


@app.get("/admin/opportunities/{slug}")
async def admin_list_opportunities(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {"opportunities": await list_opportunities(slug)}


@app.post("/admin/opportunities/{opportunity_id}/status")
async def admin_update_opportunity_status(
    opportunity_id: int,
    body: OpportunityStatusRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    try:
        updated = await update_opportunity_status(
            opportunity_id,
            body.status,
            won_value=body.won_value,
            notes=body.notes,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not updated:
        raise HTTPException(status_code=404, detail="opportunity not found")
    return {"ok": True, "opportunity": updated}


@app.post("/admin/estimates/{slug}")
async def admin_create_estimate(
    slug: str,
    body: EstimateRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    if body.amount < 0:
        raise HTTPException(status_code=400, detail="amount must be >= 0")
    try:
        eid = await create_estimate(
            slug=slug,
            opportunity_id=body.opportunity_id,
            contact_id=body.contact_id,
            amount=body.amount,
            status=body.status,
            description=(body.description or "").strip() or None,
        )
    except ValueError as e:
        message = str(e)
        status = 404 if "not found" in message else 400
        raise HTTPException(status_code=status, detail=message)
    return {"ok": True, "id": eid}


@app.get("/admin/estimates/{slug}")
async def admin_list_estimates(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {"estimates": await list_estimates(slug)}


@app.post("/admin/estimates/{estimate_id}/status")
async def admin_update_estimate_status(
    estimate_id: int,
    body: EstimateStatusRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    try:
        updated = await update_estimate_status(estimate_id, body.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not updated:
        raise HTTPException(status_code=404, detail="estimate not found")
    return {"ok": True, "estimate": updated}


@app.get("/admin/revenue/{slug}/actions")
async def admin_list_revenue_actions(
    slug: str,
    include_done: bool = False,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    return {"actions": await revenue_list_actions(slug, include_done=include_done)}


@app.post("/admin/revenue/actions/{action_id}/complete")
async def admin_complete_revenue_action(
    action_id: int,
    body: RevenueActionRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    _check_admin(x_admin_key)
    try:
        updated = await revenue_complete_action(action_id, body.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not updated:
        raise HTTPException(status_code=404, detail="action not found")
    return {"ok": True, "action": updated}


@app.get("/admin/calls/{slug}")
async def admin_list_calls(
    slug: str,
    days: int = 30,
    limit: int = 100,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """
    Operator-only call log — returns every tracked call for the slug with
    full caller info (number, name, city/state, duration, recording, first-
    call flag, source) so the operator can identify who called and decide
    whether it became a paying job.

    Pair with POST /admin/won-jobs/{slug} — pass the call_sid from this
    response so the won-job revenue ties back to the specific call that
    earned it. Then the dashboard's WonJobsCard shows actual vs estimated
    revenue with attribution down to the originating call.

    Caller info is PII so this is admin-keyed and NEVER surfaced on the
    public dashboard.

    Example:
        curl https://lola-backend-production.up.railway.app/admin/calls/sandbar?days=30 \
          -H "X-Admin-Key: <key>"

    Returns:
        {
          "total": <count of calls in window>,
          "window_days": 30,
          "calls": [
            {
              "call_sid": "CR-1234567890",
              "created_at": "2026-06-19T14:32:11",
              "caller_number": "+17275550142",
              "customer_name": "John Smith",
              "caller_city": "Palm Harbor",
              "caller_state": "FL",
              "duration_sec": 240,
              "answered": true,
              "first_call": true,
              "recording_url": "https://...",
              "source": "gbp",
              "tracking_number": "+17275559999",
              "won_job_logged": false  # whether a won_jobs row links to this call_sid
            },
            ...
          ]
        }
    """
    _check_admin(x_admin_key)
    import aiosqlite, json as _json
    db_path = os.getenv("DB_PATH", "lola.db")
    slug_l = slug.strip().lower()
    days_clamped = max(1, min(days, 365))
    limit_clamped = max(1, min(limit, 500))

    out: dict = {"slug": slug_l, "window_days": days_clamped, "total": 0, "calls": []}

    async with aiosqlite.connect(db_path) as db:
        db.row_factory = aiosqlite.Row
        # 1. Pull call rows from tracked_calls (basic call metadata).
        async with db.execute(
            f"""SELECT call_sid, caller_number, caller_city, caller_state,
                       tracking_number, forwarded_to, source, status,
                       duration_sec, recording_url, created_at
                FROM tracked_calls
                WHERE slug = ? AND created_at >= datetime('now', '-{days_clamped} days')
                ORDER BY created_at DESC
                LIMIT ?""",
            (slug_l, limit_clamped),
        ) as cur:
            call_rows = [dict(r) for r in await cur.fetchall()]

        if not call_rows:
            return out

        # 2. Pull matching tracked_events 'call' rows to extract customer_name +
        #    answered + first_call from meta_json (the webhook stores these in
        #    the event meta, not on the call row itself).
        sids = [c["call_sid"] for c in call_rows]
        placeholders = ",".join("?" * len(sids))
        meta_by_sid: dict = {}
        try:
            async with db.execute(
                f"""SELECT meta_json FROM tracked_events
                    WHERE slug = ? AND event_type = 'call'
                      AND meta_json LIKE '%call_sid%'""",
                (slug_l,),
            ) as cur:
                for r in await cur.fetchall():
                    try:
                        m = _json.loads(r["meta_json"] or "{}")
                        sid = m.get("call_sid")
                        if sid in sids:
                            meta_by_sid[sid] = m
                    except Exception:
                        continue
        except Exception:
            pass  # event meta is enrichment — never block the response

        # 3. Pull won_jobs.call_sid set so we can flag which calls have
        #    already been logged as paying jobs (avoid double-attribution).
        won_call_sids: set = set()
        try:
            async with db.execute(
                f"""SELECT DISTINCT call_sid FROM won_jobs
                    WHERE slug = ? AND call_sid IS NOT NULL
                      AND call_sid IN ({placeholders})""",
                (slug_l, *sids),
            ) as cur:
                won_call_sids = {r["call_sid"] for r in await cur.fetchall()}
        except Exception:
            pass

    # Merge everything into one operator-friendly row per call.
    for c in call_rows:
        sid = c["call_sid"]
        meta = meta_by_sid.get(sid, {})
        out["calls"].append({
            "call_sid": sid,
            "created_at": c.get("created_at"),
            "caller_number": c.get("caller_number"),
            "customer_name": meta.get("customer_name"),
            "caller_city": c.get("caller_city"),
            "caller_state": c.get("caller_state"),
            "duration_sec": c.get("duration_sec") or 0,
            "answered": meta.get("answered"),
            "first_call": meta.get("first_call"),
            "recording_url": c.get("recording_url") or meta.get("recording_url"),
            "source": c.get("source") or meta.get("source"),
            "tracking_number": c.get("tracking_number"),
            "forwarded_to": c.get("forwarded_to"),
            "won_job_logged": sid in won_call_sids,
        })
    out["total"] = len(out["calls"])
    return out


@app.post("/admin/metrics/{slug}/run")
async def admin_metrics_run(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """One-shot weekly refresh of ALL external metrics for a client:
    Search Console + Analytics, GBP Performance, Bing Webmaster, and Core
    Web Vitals. Cron this once a week per client. Each source degrades
    gracefully (missing creds → that card just hides)."""
    _check_admin(x_admin_key)
    rc = await get_reporting_client_by_slug(slug)
    if not rc:
        raise HTTPException(status_code=404, detail="Onboard the client first")
    return {"ok": True, "slug": slug, "results": await _refresh_client_metrics(slug, rc)}


async def _refresh_client_metrics(slug: str, rc: dict) -> dict:
    """Pull + cache every external metric source for one client. Each source
    is independently try/except'd so one failure never blocks the others.
    Shared by the per-client and run-all endpoints + the weekly cron."""
    site = rc.get("site_url") or rc.get("target_url") or ""
    out: dict = {}

    # GSC + GA
    try:
        gsc = await fetch_search_metrics(site_url=site, gsc_property=rc.get("gsc_property"),
                                         ga_property_id=rc.get("ga_property_id"),
                                         money_keywords=rc.get("money_keywords") or [])
        await save_gsc_snapshot(slug, gsc)
        out["gsc"] = "ok" if (gsc.get("gsc") and not gsc["gsc"].get("error")) else "skipped"
    except Exception as e:
        out["gsc"] = f"error: {str(e)[:80]}"

    # GBP Performance
    try:
        gbp = await fetch_gbp_performance(rc.get("gbp_location_id") or "", rc.get("gbp_refresh_token") or "")
        await save_provider_snapshot(slug, "gbp", gbp)
        out["gbp"] = "ok" if not gbp.get("error") else f"skipped: {gbp.get('error','')[:60]}"
    except Exception as e:
        out["gbp"] = f"error: {str(e)[:80]}"

    # Bing Webmaster
    try:
        bing = await fetch_bing_webmaster(site)
        await save_provider_snapshot(slug, "bing", bing)
        out["bing"] = "ok" if not bing.get("error") else f"skipped: {bing.get('error','')[:60]}"
    except Exception as e:
        out["bing"] = f"error: {str(e)[:80]}"

    # Core Web Vitals (reuse the audit's PageSpeed call)
    try:
        if site:
            async with httpx.AsyncClient() as client:
                ps = await get_page_speed(client, site if site.startswith("http") else f"https://{site}", ApiBudget(1))
            await save_cwv(slug, int(ps.get("performance", 0)), int(ps.get("accessibility", 0)), int(ps.get("seo", 0)))
            out["cwv"] = "ok" if ps.get("ok") else "skipped"
        else:
            out["cwv"] = "skipped: no site"
    except Exception as e:
        out["cwv"] = f"error: {str(e)[:80]}"

    return out


@app.post("/admin/metrics/run-all")
async def admin_metrics_run_all(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Refresh metrics for EVERY active client. This is the single URL the
    weekly cron hits — also pulls a fresh ranking + AI-mode snapshot per
    client so the whole dashboard stays live without per-client cron jobs."""
    _check_admin(x_admin_key)
    clients = await get_active_clients()
    results: dict = {}
    for rc in clients:
        slug = rc.get("slug")
        if not slug:
            continue
        metrics = await _refresh_client_metrics(slug, rc)
        # Also refresh rankings + AI Share of Voice (same cadence).
        try:
            await run_case_study_snapshot(slug, notes="weekly cron")
            metrics["rankings"] = "ok"
        except Exception as e:
            metrics["rankings"] = f"error: {str(e)[:60]}"
        results[slug] = metrics
    return {"ok": True, "clients": len(clients), "results": results}


@app.get("/admin/tracking/{slug}")
async def admin_tracking(
    slug: str,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Per-client event counts + recent events for billing/QA."""
    _check_admin(x_admin_key)
    return {"slug": slug, "counts": await counts_for_slug(slug), "recent": await recent_events(slug)}


@app.get("/admin/health/keys")
async def admin_health_keys(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """One-glance check of which API keys are configured on this server.
    Removes the #1 'why is the grader/snapshot empty' failure mode. Never
    returns the key values — only configured true/false."""
    _check_admin(x_admin_key)
    keys = [
        "GOOGLE_PLACES_API_KEY",
        "GOOGLE_PAGESPEED_API_KEY",
        "GOOGLE_SAFE_BROWSING_API_KEY",
        "GOOGLE_CUSTOM_SEARCH_API_KEY",
        "GOOGLE_CUSTOM_SEARCH_CX",
        "ANTHROPIC_API_KEY",
        "RESEND_API_KEY",
        "BREVO_API_KEY",
        "LOLA_SECRET_ADMIN_KEY",
    ]
    status = {k: bool(os.getenv(k, "").strip()) for k in keys}
    # The two that gate the Grader + Sandbar snapshot — call them out.
    grader_ready = status["GOOGLE_PLACES_API_KEY"]
    snapshot_ready = status["GOOGLE_PLACES_API_KEY"] and status["GOOGLE_CUSTOM_SEARCH_API_KEY"] and status["ANTHROPIC_API_KEY"]
    return {
        "keys": status,
        "grader_ready": grader_ready,
        "ai_snapshot_ready": snapshot_ready,
        "missing": [k for k, v in status.items() if not v],
    }


class FoundingSignupRequest(BaseModel):
    email: str
    tier: str = "build"  # signup counter tracks the $997 Full Build


@app.post("/admin/founding-signup")
async def admin_record_founding(
    body: FoundingSignupRequest,
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
):
    """Manual hook: bump the founding-member counter when you onboard a client."""
    if x_admin_key != os.getenv("LOLA_SECRET_ADMIN_KEY", ""):
        raise HTTPException(status_code=401, detail="Unauthorized")
    new_count = await record_founding_signup(body.email, body.tier)
    _, founding_active = standard_price_for_count(new_count)
    return {
        "ok": True,
        "tier": body.tier,
        "count": new_count,
        "founding_active": founding_active,
        "slots_remaining": max(0, FOUNDING_CAP - new_count),
    }


@app.get("/unsubscribe")
async def unsubscribe(email: str, token: str):
    """One-click unsubscribe from cold-outreach emails (CAN-SPAM)."""
    expected = make_unsub_token(email)
    if not expected or token != expected:
        raise HTTPException(status_code=403, detail="Invalid unsubscribe token.")
    await suppress_email(email, reason="unsubscribed")
    return {"ok": True, "email": email, "message": "Unsubscribed. No more emails."}


# ── AI Visibility: what an AI assistant would say about this business ──
# Powers the "what AI actually says about you" proof block on the results page.
# One Claude call per unique (business, city, trade), cached in-process to keep
# cost near zero. Gated on ANTHROPIC_API_KEY — unset → {available: false} and
# the UI hides the block. Framed to avoid inventing competitor names.
_AI_VIS_CACHE: dict = {}


@app.get("/ai-visibility")
async def ai_visibility(business: str = "", city: str = "", trade: str = ""):
    business = business.strip()
    city = city.strip()
    trade = (trade or "").strip() or "local service business"
    if not business or not city:
        return {"available": True, "names_you": False, "summary": "", "skipped": True}

    api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not api_key:
        return {"available": False}

    cache_key = f"{business}|{city}|{trade}".lower()
    if cache_key in _AI_VIS_CACHE:
        return _AI_VIS_CACHE[cache_key]

    prompt = (
        f'Simulate how a general AI assistant (like ChatGPT) would answer if a user asked '
        f'"What\'s the best {trade} in {city}?". Based only on what such an assistant would '
        f'plausibly already know today, would it name "{business}" as a recommendation?\n\n'
        f'Respond with ONLY a JSON object, no prose:\n'
        f'{{"names_you": true or false, "summary": "one honest, plain-language sentence on '
        f'whether an AI assistant would currently recommend {business} for {trade} in {city}"}}\n'
        f'Do not invent specific competitor business names.'
    )
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                "https://api.anthropic.com/v1/messages",
                json={
                    "model": ENHANCEMENT_MODEL,
                    "max_tokens": 300,
                    "messages": [{"role": "user", "content": prompt}],
                },
                headers={
                    "x-api-key": api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
            )
        if resp.status_code != 200:
            print(f"❌ ai-visibility HTTP {resp.status_code}: {resp.text[:160]}")
            return {"available": False}
        data = resp.json()
        text = "".join(
            b.get("text", "") for b in data.get("content", []) if b.get("type") == "text"
        ).strip()
        start, end = text.find("{"), text.rfind("}")
        parsed = json.loads(text[start : end + 1]) if 0 <= start < end else {}
        result = {
            "available": True,
            "names_you": bool(parsed.get("names_you", False)),
            "summary": str(parsed.get("summary", "")).strip(),
        }
        _AI_VIS_CACHE[cache_key] = result
        return result
    except Exception as e:
        print(f"❌ ai-visibility error: {e}")
        return {"available": False}


# ── Stripe checkout: server-side verification + fulfillment webhook ───
def _verify_stripe_sig(secret: str, header: str, body: bytes) -> bool:
    """Verify a Stripe-Signature header (t=...,v1=...) via HMAC-SHA256."""
    if not (secret and header):
        return False
    parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
    t, v1 = parts.get("t", ""), parts.get("v1", "")
    if not (t and v1):
        return False
    signed = f"{t}.".encode() + body
    expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, v1)


async def _stripe_get_session(session_id: str) -> Optional[dict]:
    if not (STRIPE_SECRET_KEY and session_id):
        return None
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.get(
                f"https://api.stripe.com/v1/checkout/sessions/{session_id}",
                headers={"Authorization": f"Bearer {STRIPE_SECRET_KEY}"},
            )
        if r.status_code == 200:
            return r.json()
        print(f"❌ Stripe session {session_id} → HTTP {r.status_code}")
    except Exception as e:
        print(f"❌ Stripe session fetch error: {e}")
    return None


def _tier_for_amount(amount_cents: int) -> Optional[str]:
    """
    There is one paid offer: the monthly Local Growth System (published at
    $497/month; the legacy live link is $397 until it's rebuilt).

    This used to map an amount onto the retired DIY ($197) / Full Build ($997)
    tiers, and the fall-through was live-fire wrong: 39700 cents is under the
    build threshold but over the DIY one, so a customer paying $397/MONTH was
    classified "diy", emailed "Here's your DIY guide", and sent to /diy — a
    retired page — instead of the intake. Paid the most, told they bought the
    cheapest thing that no longer exists.

    Anything at or above the monthly amount is the monthly. Below it is not a
    recognised purchase, so fulfillment is skipped rather than guessed at.
    """
    if amount_cents >= STRIPE_MONTHLY_AMOUNT:
        return "monthly"
    return None


@app.get("/checkout/verify")
async def checkout_verify(session_id: str = ""):
    """
    Confirm a Checkout Session was actually PAID before the frontend unlocks a
    paid deliverable (the DIY guide). Never trusts a bare URL param.

    Returns {configured, paid, tier}. When STRIPE_SECRET_KEY is unset we report
    configured=false so the frontend stays locked rather than unlocking blind.
    """
    if not STRIPE_SECRET_KEY:
        return {"configured": False, "paid": False, "tier": None}
    sess = await _stripe_get_session(session_id.strip())
    if not sess:
        return {"configured": True, "paid": False, "tier": None}
    paid = sess.get("payment_status") == "paid"
    tier = _tier_for_amount(int(sess.get("amount_total") or 0))
    return {"configured": True, "paid": paid, "tier": tier}


async def _send_purchase_email(to_email: str, tier: str, link: str) -> None:
    """
    The buyer's copy of the next step.

    This matters more than a receipt: Stripe's redirect to /start only helps if
    the tab stays open. Someone who pays on a phone and closes it would
    otherwise be a paying customer with no intake on file and no prompt to
    complete one. Sent from Lola to Lola's own customer, so it is unaffected by
    OUTBOUND_VIA_GHL, which governs messaging to CLIENTS' customers.
    """
    label = "Coach Ty Leads Monthly"
    cta = "Do the 2-minute intake"
    html = (
        f'<div style="font-family:sans-serif;max-width:520px;margin:0 auto">'
        f"<h2>You're in! 🐾</h2>"
        f"<p>Thanks for starting {label}. One thing before I get going — "
        f"a 2-minute intake so I know your trade, your town and the jobs you want:</p>"
        f'<p><a href="{link}" style="display:inline-block;padding:12px 22px;'
        f"background:#D4AF37;color:#0A0A0B;font-weight:700;border-radius:8px;"
        f'text-decoration:none">{cta} →</a></p>'
        f'<p style="color:#888;font-size:13px">No call needed. Save this email — '
        f'it\'s your link back in.</p>'
        f"</div>"
    )
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
                json={
                    "from": os.getenv("AUDIT_FROM_EMAIL", "Lola <ty@tyalexandermedia.com>"),
                    "to": [to_email],
                    "subject": "You're in 🐾 — one 2-minute step",
                    "html": html,
                },
            )
    except Exception as e:
        print(f"❌ purchase email error: {e}")


@app.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    """
    Stripe fulfillment. FAILS CLOSED: if STRIPE_WEBHOOK_SECRET is unset the
    endpoint rejects every request (503) rather than skipping verification —
    an unauthenticated fulfillment path could otherwise be forged to trigger
    access-granting side effects. When the secret is set, the Stripe-Signature
    header is verified with a constant-time HMAC-SHA256 compare. On a paid
    checkout.session.completed it converts the lead and best-effort texts +
    emails the buyer their access link. Always returns 200 on business-logic
    hiccups so Stripe doesn't retry forever.
    """
    body_bytes = await request.body()
    # Fail closed: without a signing secret we cannot verify authenticity, so
    # refuse to do any work instead of trusting the payload. (Set
    # STRIPE_WEBHOOK_SECRET in Railway — it's required to go live anyway.)
    if not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(
            status_code=503, detail="Stripe webhook not configured"
        )
    sig = request.headers.get("stripe-signature", "")
    if not _verify_stripe_sig(STRIPE_WEBHOOK_SECRET, sig, body_bytes):
        raise HTTPException(status_code=401, detail="Invalid Stripe signature")
    try:
        event = json.loads(body_bytes)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    if event.get("type") != "checkout.session.completed":
        return {"received": True, "ignored": event.get("type")}

    sess = event.get("data", {}).get("object", {}) or {}
    if sess.get("payment_status") != "paid":
        return {"received": True, "unpaid": True}

    details = sess.get("customer_details") or {}
    email = (details.get("email") or "").strip()
    phone = (details.get("phone") or "").strip()
    sid = sess.get("id", "")
    # Fulfill by the plan recorded on the session — server-created Checkout
    # Sessions (F4) carry metadata.plan ("growth"/"visibility"). Fall back to the
    # amount for the legacy $397 Payment Link. Unknown → skip, never guess.
    meta_plan = ((sess.get("metadata") or {}).get("plan") or "").strip().lower()
    tier = meta_plan or _tier_for_amount(int(sess.get("amount_total") or 0))
    if not tier:
        # Unrecognised — do not guess a fulfillment path. The old code defaulted
        # to "diy" here, which is how a $397 subscriber got sent a DIY guide.
        print(f"⚠️  Stripe paid but plan/amount unrecognised: meta={meta_plan!r} amount={sess.get('amount_total')}")
        return {"received": True, "unrecognised": True}

    # Idempotency: Stripe retries a webhook until it gets a 2xx, so the same paid
    # session can arrive twice. Claim it once; a duplicate delivery short-circuits
    # so the buyer isn't emailed / texted / CRM-bridged twice.
    from db.billing import claim_checkout_session
    if not await claim_checkout_session(sid):
        print(f"↩️  Stripe session already fulfilled, skipping duplicate: {sid}")
        return {"received": True, "duplicate": True}
    # /start reads session_id and shows "You're in" plus the 2-minute intake —
    # the same page the Payment Link redirects to, so the emailed link and the
    # browser redirect land in exactly the same place.
    link = f"{PUBLIC_APP_URL}/start?session_id={sid}"
    print(f"💳 Stripe paid: {tier} · {email or phone or 'no-contact'}")

    # Converted — stop the prospect ('score') follow-up sequence for this buyer.
    asyncio.create_task(mark_followup_purchased(email=email, phone=phone))

    # Bridge the paid customer into GoHighLevel (opt-in; dormant unless
    # GHL_BRIDGE_PURCHASES=true) and log a server-side purchase event to PostHog.
    # Both are fire-and-forget side effects AFTER signature + paid verification —
    # they can never affect fulfillment or the 200 returned to Stripe.
    amount_total = int(sess.get("amount_total") or 0)
    asyncio.create_task(
        push_customer(email=email, phone=phone, tier=tier, amount=amount_total, session_id=sid)
    )
    asyncio.create_task(
        posthog_capture(
            "purchase",
            distinct_id=email or phone or "anonymous",
            properties={"tier": tier, "amount": amount_total, "currency": sess.get("currency") or "usd"},
        )
    )

    # The post-build → $297/mo continuity enrollment that sat here went with the
    # Full Build tier and the $297 price, neither of which exists. A monthly
    # subscriber has nothing to be upsold to.

    if email:
        try:
            await mark_audit_submitted(email)
        except Exception:
            pass
        if RESEND_API_KEY:
            asyncio.create_task(_send_purchase_email(email, tier, link))
    if phone:
        asyncio.create_task(
            send_sms(phone, f"You're in! 🐾 Two-minute intake and I get started: {link}")
        )
    return {"received": True, "tier": tier}


# ── Tier 2: Resend event webhook (opens/clicks/bounces/complaints) ────


def _verify_svix(secret: str, msg_id: str, timestamp: str, body: bytes, header_sig: str) -> bool:
    """Resend uses Svix signing. Header format: 'v1,<base64-sig> [v1,<...>]'."""
    import base64

    if not secret.startswith("whsec_"):
        return False
    try:
        secret_bytes = base64.b64decode(secret[len("whsec_") :])
    except Exception:
        return False
    expected = base64.b64encode(
        hmac.new(
            secret_bytes, f"{msg_id}.{timestamp}.".encode() + body, hashlib.sha256
        ).digest()
    ).decode()
    for token in header_sig.split(" "):
        if "," in token:
            _, sig = token.split(",", 1)
            if hmac.compare_digest(sig, expected):
                return True
    return False


@app.post("/webhooks/resend")
async def resend_webhook(request: Request):
    """
    Resend event webhook. Updates open/click/bounce/complaint timestamps on
    the matching cold_outreach_log row. Idempotent (re-deliveries are no-ops).
    """
    body_bytes = await request.body()
    secret = os.getenv("RESEND_WEBHOOK_SECRET", "").strip()

    # Only enforce signature verification if a secret is configured. Lets you
    # test locally without one, but production should always set it.
    if secret:
        msg_id = request.headers.get("svix-id", "")
        ts = request.headers.get("svix-timestamp", "")
        sig = request.headers.get("svix-signature", "")
        if not _verify_svix(secret, msg_id, ts, body_bytes, sig):
            raise HTTPException(status_code=401, detail="Invalid webhook signature")

    try:
        payload = json.loads(body_bytes)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    event_type = payload.get("type", "")
    data = payload.get("data", {}) or {}
    resend_message_id = data.get("email_id") or data.get("id")
    if not resend_message_id:
        return {"ok": False, "reason": "missing_message_id"}

    updated = await mark_event(resend_message_id, event_type)
    return {"ok": True, "event": event_type, "updated": updated}


# ── Tier 4: Reply webhook (auto-suppress on reply) ────────────────────


@app.post("/webhooks/reply")
async def reply_webhook(request: Request):
    """
    Inbound-reply webhook. Configure your email provider (Cloudflare Email
    Routing / Mailgun / etc.) to POST inbound replies here.

    Accepts either:
      {"to": "reply+<token>@<domain>", "from": "..."}        — Tier 4 alias match
      {"email": "person@example.com"}                        — plain email match
    Auth: shared secret in `X-Reply-Webhook-Secret` header.
    """
    expected_secret = os.getenv("REPLY_WEBHOOK_SECRET", "").strip()
    if expected_secret:
        provided = request.headers.get("X-Reply-Webhook-Secret", "")
        if not hmac.compare_digest(provided, expected_secret):
            raise HTTPException(status_code=401, detail="Invalid webhook secret")

    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    to_field = (payload.get("to") or "").lower()
    from_field = (payload.get("from") or payload.get("email") or "").lower()

    reply_alias = None
    if "reply+" in to_field:
        # extract just the addr-spec
        reply_alias = to_field.split("<")[-1].rstrip(">").strip()

    matched = await mark_replied(email=from_field or None, reply_alias=reply_alias)
    return {"ok": True, "matched": matched, "from": from_field, "alias": reply_alias}


@app.get("/outreach/stats")
async def outreach_stats_endpoint(
    x_admin_key: str = Header(..., alias="X-Admin-Key"),
    days: int = 7,
    verbose: bool = False,
):
    if x_admin_key != os.getenv("LOLA_SECRET_ADMIN_KEY", ""):
        raise HTTPException(status_code=401, detail="Unauthorized")
    payload = await outreach_stats(days=days)
    if verbose:
        payload["recent"] = await outreach_recent_sends(limit=25)
    return payload


@app.get("/")
async def root():
    return {"name": "Lola SEO", "version": "4.0", "status": "running"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)

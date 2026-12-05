"""
Lola — per-prospect SITE PREVIEWS ("here's a concept of your new site").

The warm-lead asset. After a cold prospect replies or shows interest, the
operator mints one of these: a shareable link to a polished CONCEPT of the
prospect's future website, built only from real facts about their business
(name, city, trade, and their real Google rating/review count when known).

Honesty is the whole point (DECISIONS.md non-negotiable):
  • It is clearly labelled a design mockup, not a live site.
  • No fabricated reviews, testimonials, ratings, stats or credentials. Where
    we don't have a real number, the page shows a labelled placeholder, never
    an invented one.
  • The only claim-free job of the page is to show LAYOUT + what's possible,
    then route the prospect back to Ty to build the real thing.

One row per preview. The public token is `<slug>-<random>` so the link both
reads nicely (the prospect sees their own name) and is unguessable.
"""

import os
import re
import uuid
from typing import List, Optional

import aiosqlite

DB_PATH = os.getenv("DB_PATH", "lola.db")

CREATE_PREVIEWS = """
CREATE TABLE IF NOT EXISTS site_previews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token TEXT NOT NULL UNIQUE,
    business_name TEXT NOT NULL,
    city TEXT,
    niche TEXT,
    services TEXT,
    website TEXT,
    phone TEXT,
    rating REAL,
    review_count INTEGER,
    headline TEXT,
    tagline TEXT,
    accent TEXT,
    source_prospect_id INTEGER,
    status TEXT NOT NULL DEFAULT 'active',
    view_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT
);
"""

CREATE_PREVIEWS_IDX = """
CREATE INDEX IF NOT EXISTS idx_preview_status ON site_previews(status);
CREATE INDEX IF NOT EXISTS idx_preview_created ON site_previews(created_at);
"""


async def init_preview_tables() -> None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(CREATE_PREVIEWS)
        for stmt in CREATE_PREVIEWS_IDX.strip().split(";"):
            if stmt.strip():
                await db.execute(stmt)
        await db.commit()
    print(f"✅ Site-preview table ready at {DB_PATH}")


def slugify(name: str) -> str:
    """Business name -> url-safe slug. Blank/garbage falls back to 'site'."""
    s = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    return (s or "site")[:40]


async def create_preview(
    business_name: str,
    city: str = "",
    niche: str = "",
    services: str = "",
    website: str = "",
    phone: str = "",
    rating: Optional[float] = None,
    review_count: Optional[int] = None,
    headline: str = "",
    tagline: str = "",
    accent: str = "",
    source_prospect_id: Optional[int] = None,
) -> str:
    """Insert a preview and return its public token (`<slug>-<random>`)."""
    token = f"{slugify(business_name)}-{uuid.uuid4().hex[:10]}"
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT INTO site_previews
                 (token, business_name, city, niche, services, website, phone,
                  rating, review_count, headline, tagline, accent,
                  source_prospect_id, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))""",
            (
                token,
                (business_name or "").strip(),
                (city or "").strip(),
                (niche or "").strip(),
                (services or "").strip(),
                (website or "").strip(),
                (phone or "").strip(),
                rating,
                review_count,
                (headline or "").strip(),
                (tagline or "").strip(),
                (accent or "").strip(),
                source_prospect_id,
            ),
        )
        await db.commit()
    return token


async def get_preview(token: str) -> Optional[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM site_previews WHERE token = ? AND status = 'active'",
            (token,),
        ) as cur:
            row = await cur.fetchone()
            return dict(row) if row else None


async def list_previews(limit: int = 100) -> List[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM site_previews ORDER BY created_at DESC LIMIT ?",
            (max(1, min(limit, 500)),),
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]


async def bump_view(token: str) -> None:
    """Best-effort view counter. Never raises into the request path."""
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            await db.execute(
                "UPDATE site_previews SET view_count = view_count + 1 WHERE token = ?",
                (token,),
            )
            await db.commit()
    except Exception:
        pass


async def deactivate_preview(token: str) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute(
            "UPDATE site_previews SET status = 'inactive', updated_at = datetime('now') WHERE token = ?",
            (token,),
        )
        await db.commit()
        return (cur.rowcount or 0) > 0

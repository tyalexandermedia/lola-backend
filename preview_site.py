"""
Render a per-prospect CONCEPT website from real facts only.

This is the warm-lead "here's a concept of your new site" asset. It is a
design mockup, labelled as one, served at a shareable link. It never invents
reviews, ratings, testimonials, credentials or stats — where a real number
isn't known, the page shows a labelled placeholder, and the page routes the
prospect back to Ty to build the real thing.

Pure + dependency-free: `render_preview_html(preview_row, book_url=...)`.
Every dynamic value is HTML-escaped. The page is marked noindex so a concept
can never compete with or be mistaken for the prospect's real site.
"""

from html import escape
from typing import List, Optional

# Typical services per trade — a LAYOUT aid, not a claim about the business.
# The operator can override by passing explicit `services`.
_NICHE_SERVICES = {
    "roof": ["Roof Repair", "Roof Replacement", "Free Inspections", "Storm Damage"],
    "soft wash": ["Soft Washing", "Roof Cleaning", "House Washing", "Driveway & Paver Cleaning"],
    "pressure": ["Pressure Washing", "Roof Cleaning", "House Washing", "Driveway Cleaning"],
    "wash": ["Soft Washing", "Pressure Washing", "Roof Cleaning", "Driveway Cleaning"],
    "hvac": ["AC Repair", "AC Installation", "Heating", "Maintenance Plans"],
    "air": ["AC Repair", "AC Installation", "Indoor Air Quality", "Maintenance Plans"],
    "plumb": ["Leak Repair", "Water Heaters", "Drain Cleaning", "Repiping"],
    "pest": ["General Pest Control", "Termite Treatment", "Mosquito Control", "Rodent Removal"],
    "landscap": ["Landscaping", "Lawn Care", "Irrigation", "Seasonal Cleanups"],
    "lawn": ["Lawn Care", "Landscaping", "Irrigation", "Fertilization"],
    "electric": ["Panel Upgrades", "Lighting", "Wiring & Repairs", "EV Chargers"],
    "concrete": ["Driveways", "Patios", "Sidewalks", "Repairs & Resurfacing"],
    "paint": ["Interior Painting", "Exterior Painting", "Cabinet Refinishing", "Pressure Washing"],
    "clean": ["Regular Cleaning", "Deep Cleaning", "Move-In / Move-Out", "Recurring Plans"],
    "fence": ["Fence Installation", "Fence Repair", "Gates", "Free Estimates"],
    "tree": ["Tree Removal", "Trimming & Pruning", "Stump Grinding", "Storm Cleanup"],
    "pool": ["Pool Cleaning", "Maintenance Plans", "Repairs", "Green-to-Clean"],
    "garage": ["Door Repair", "Door Installation", "Spring Replacement", "Openers"],
}


def _services_for(niche: str, services: str) -> List[str]:
    """Explicit operator services win; else typical-for-trade; else generic."""
    if services:
        parts = [s.strip() for s in services.replace("\n", ",").split(",") if s.strip()]
        if parts:
            return parts[:6]
    n = (niche or "").lower()
    for key, vals in _NICHE_SERVICES.items():
        if key in n:
            return vals
    return ["Our Services", "What We Do", "How We Help", "Get Started"]


def _stars(rating: Optional[float]) -> str:
    try:
        r = int(round(float(rating)))
    except (TypeError, ValueError):
        r = 5
    r = max(1, min(5, r))
    return "★" * r + "☆" * (5 - r)


def render_preview_html(p: dict, book_url: str = "https://www.coachtyleads.com/book") -> str:
    name = escape((p.get("business_name") or "Your Business").strip())
    city = escape((p.get("city") or "").strip())
    niche = (p.get("niche") or "").strip()
    accent = (p.get("accent") or "").strip() or "#1657d6"
    # Guard the accent so it can only ever be a color, never injected markup.
    if not _is_safe_color(accent):
        accent = "#1657d6"
    phone = escape((p.get("phone") or "").strip())
    website = (p.get("website") or "").strip()
    rating = p.get("rating")
    review_count = p.get("review_count")

    trade_word = escape(niche.split(",")[0].strip().title()) if niche else "Home Services"

    headline = escape((p.get("headline") or "").strip()) or (
        f"{trade_word} in {city} You Can Count On" if city
        else f"{trade_word} Done Right"
    )
    tagline = escape((p.get("tagline") or "").strip()) or (
        f"Fast, friendly service and clear pricing. Request your free estimate today."
    )

    services = _services_for(niche, p.get("services") or "")
    service_cards = "\n".join(
        f'<div class="card"><div class="ci">✦</div><h3>{escape(s)}</h3>'
        f'<p>Professional {escape(s.lower())} for homeowners in {area_esc(city)}.</p></div>'
        for s in services
    )

    # Trust chips — only real / offer-furniture, never invented.
    chips = []
    if city:
        chips.append(f"Serving {city}")
    chips.append("Free Estimates")
    has_real_reviews = rating is not None and review_count
    if has_real_reviews:
        chips.append(f"{_fmt_rating(rating)}★ · {int(review_count)} Google reviews")
    chips_html = "".join(f'<span class="chip">{escape(c)}</span>' for c in chips)

    # Reviews block — real aggregate if we have it, honest placeholder otherwise.
    if has_real_reviews:
        reviews_html = f"""
        <div class="rev-real">
          <div class="rev-score">{_fmt_rating(rating)}<span>/5</span></div>
          <div>
            <div class="rev-stars">{_stars(rating)}</div>
            <p class="rev-sub">Your real average from <strong>{int(review_count)} Google reviews</strong>. On your live site, your latest reviews display here automatically — pulled from your Google Business Profile.</p>
          </div>
        </div>"""
    else:
        reviews_html = f"""
        <div class="rev-ph">
          <div class="rev-stars big">★★★★★</div>
          <p class="rev-sub">Your real Google reviews display here, pulled live from your Business Profile. <strong>No reviews are invented in this concept</strong> — this is where your genuine 5-star feedback will show once it's connected.</p>
        </div>"""

    # Hero CTA: a real phone button if we have one, else a concept estimate CTA.
    if phone:
        primary_cta = f'<a class="btn btn-lg" href="tel:{_tel(phone)}">📞 Call {phone}</a>'
    else:
        primary_cta = '<a class="btn btn-lg" href="#contact">Get a Free Estimate</a>'

    current_site = ""
    if website:
        href = website if website.startswith("http") else f"https://{website}"
        current_site = f'<a class="muted-link" href="{escape(href)}" target="_blank" rel="noopener nofollow">your current site</a>'

    year = "2026"

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>{name} — Website Concept</title>
<style>
  :root {{ --accent: {accent}; }}
  * {{ box-sizing: border-box; }}
  body {{ margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif; color:#15181d; background:#fff; line-height:1.55; }}
  a {{ color:inherit; }}
  .wrap {{ max-width:1060px; margin:0 auto; padding:0 20px; }}
  .ribbon {{ background:#0b0d12; color:#fbd36b; font-size:13px; text-align:center; padding:9px 16px; font-weight:600; position:sticky; top:0; z-index:50; }}
  header {{ display:flex; align-items:center; justify-content:space-between; padding:16px 0; }}
  .logo {{ font-weight:800; font-size:20px; letter-spacing:-.02em; }}
  .logo span {{ color:var(--accent); }}
  .btn {{ display:inline-block; background:var(--accent); color:#fff; text-decoration:none; font-weight:700; padding:11px 18px; border-radius:10px; font-size:15px; border:0; cursor:pointer; }}
  .btn-ghost {{ background:transparent; color:var(--accent); border:2px solid var(--accent); }}
  .btn-lg {{ padding:15px 26px; font-size:17px; }}
  .hero {{ background:linear-gradient(135deg, var(--accent) 0%, #0b0d12 160%); color:#fff; border-radius:22px; padding:52px 30px; margin:8px 0 34px; }}
  .hero h1 {{ font-size:clamp(28px,5vw,46px); line-height:1.1; margin:0 0 14px; letter-spacing:-.02em; }}
  .hero p.sub {{ font-size:clamp(16px,2.4vw,20px); opacity:.94; margin:0 0 26px; max-width:620px; }}
  .cta-row {{ display:flex; gap:12px; flex-wrap:wrap; }}
  .cta-row .btn {{ background:#fff; color:var(--accent); }}
  .cta-row .btn-ghost {{ background:transparent; color:#fff; border-color:rgba(255,255,255,.6); }}
  .chips {{ display:flex; gap:10px; flex-wrap:wrap; margin-top:26px; }}
  .chip {{ background:rgba(255,255,255,.16); color:#fff; padding:7px 13px; border-radius:999px; font-size:13px; font-weight:600; }}
  section {{ margin:40px 0; }}
  h2 {{ font-size:clamp(22px,3.4vw,30px); letter-spacing:-.02em; margin:0 0 6px; }}
  .lead {{ color:#5b636e; margin:0 0 22px; }}
  .grid {{ display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:16px; }}
  .card {{ border:1px solid #e7e9ee; border-radius:16px; padding:22px; background:#fcfcfd; }}
  .card .ci {{ width:38px; height:38px; border-radius:10px; background:color-mix(in srgb, var(--accent) 14%, #fff); color:var(--accent); display:flex; align-items:center; justify-content:center; font-size:18px; margin-bottom:12px; }}
  .card h3 {{ margin:0 0 6px; font-size:17px; }}
  .card p {{ margin:0; color:#5b636e; font-size:14px; }}
  .values {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:14px; }}
  .value {{ padding:18px 20px; border-radius:14px; background:#f6f7f9; }}
  .value b {{ display:block; font-size:16px; margin-bottom:3px; }}
  .value span {{ color:#5b636e; font-size:14px; }}
  .rev-real,.rev-ph {{ display:flex; gap:20px; align-items:center; border:1px solid #e7e9ee; border-radius:18px; padding:24px; background:#fcfcfd; flex-wrap:wrap; }}
  .rev-score {{ font-size:54px; font-weight:800; color:var(--accent); line-height:1; }}
  .rev-score span {{ font-size:22px; color:#9aa1ab; }}
  .rev-stars {{ color:#f5a623; font-size:22px; letter-spacing:3px; }}
  .rev-stars.big {{ font-size:30px; }}
  .rev-sub {{ margin:8px 0 0; color:#5b636e; font-size:14px; max-width:620px; }}
  .band {{ background:#0b0d12; color:#fff; border-radius:20px; padding:40px 30px; text-align:center; }}
  .band h2 {{ color:#fff; }}
  .band p {{ color:#c7ccd4; max-width:560px; margin:6px auto 22px; }}
  .coach {{ border:2px dashed var(--accent); border-radius:20px; padding:28px 26px; background:color-mix(in srgb, var(--accent) 6%, #fff); display:flex; gap:20px; align-items:center; flex-wrap:wrap; justify-content:space-between; }}
  .coach .msg {{ max-width:620px; }}
  .coach h3 {{ margin:0 0 6px; font-size:19px; }}
  .coach p {{ margin:0; color:#434a54; font-size:15px; }}
  footer {{ color:#9aa1ab; font-size:13px; text-align:center; padding:30px 0 50px; }}
  .muted-link {{ color:#9aa1ab; text-decoration:underline; }}
  @media (max-width:560px) {{
    .hero {{ padding:38px 22px; }}
    .cta-row .btn {{ width:100%; text-align:center; }}
    .coach {{ flex-direction:column; align-items:flex-start; }}
  }}
</style>
</head>
<body>
<div class="ribbon">◆ Website concept for {name} — a design mockup by Coach Ty Leads. Not a live website.</div>
<div class="wrap">
  <header>
    <div class="logo">{name}<span>.</span></div>
    {primary_cta if phone else '<a class="btn" href="#contact">Free Estimate</a>'}
  </header>

  <div class="hero">
    <h1>{headline}</h1>
    <p class="sub">{tagline}</p>
    <div class="cta-row">
      {primary_cta}
      <a class="btn btn-ghost" href="#services">See Our Services</a>
    </div>
    <div class="chips">{chips_html}</div>
  </div>

  <section id="services">
    <h2>What We Do</h2>
    <p class="lead">Serving {area_esc(city)} with reliable, professional work.</p>
    <div class="grid">
      {service_cards}
    </div>
  </section>

  <section>
    <h2>Why Homeowners Choose Us</h2>
    <p class="lead">The things that actually matter when you're hiring.</p>
    <div class="values">
      <div class="value"><b>Fast, friendly service</b><span>Quick to respond and easy to work with, start to finish.</span></div>
      <div class="value"><b>Clear, upfront pricing</b><span>You know the price before any work begins — no surprises.</span></div>
      <div class="value"><b>Local & dependable</b><span>We show up when we say we will and stand behind the work.</span></div>
    </div>
  </section>

  <section>
    <h2>Reviews</h2>
    {reviews_html}
  </section>

  <section id="contact" class="band">
    <h2>Get Your Free Estimate</h2>
    <p>Tell us what you need and we'll get right back to you. Serving {area_esc(city)}.</p>
    {primary_cta}
  </section>

  <section class="coach">
    <div class="msg">
      <h3>👋 Like what you see? I built this concept for you.</h3>
      <p>This is a mockup of what your new site could look like — your name, your trade, your town. The real build uses your photos, your services and your genuine reviews. Reply to my email, or book a quick 15-minute call and I'll make it real. — Coach Ty, Coach Ty Leads</p>
    </div>
    <a class="btn btn-lg" href="{escape(book_url)}" target="_blank" rel="noopener">Book a 15-min call →</a>
  </section>

  <footer>
    {name} · {area_esc(city)}<br>
    Website concept designed by Coach Ty Leads · a mockup, not a live site · {year}
    {(" · based on " + current_site) if current_site else ""}
  </footer>
</div>
</body>
</html>"""


# ── helpers ──────────────────────────────────────────────────────────────

def _is_safe_color(c: str) -> bool:
    """Allow only #hex or simple rgb()/hsl() — never arbitrary CSS/markup."""
    import re
    return bool(re.fullmatch(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})", c or ""))


def _fmt_rating(rating) -> str:
    try:
        return f"{float(rating):.1f}".rstrip("0").rstrip(".")
    except (TypeError, ValueError):
        return ""


def _tel(phone: str) -> str:
    import re
    return re.sub(r"[^0-9+]", "", phone or "")


def area_esc(city: str) -> str:
    # `city` is already HTML-escaped by the caller; escape only the literal.
    return f"{city} &amp; surrounding areas" if city else "your local area"

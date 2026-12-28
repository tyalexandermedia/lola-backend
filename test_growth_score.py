"""
Growth Score rules (audits/growth_score.py). No network, nothing to install.

The case that started it: a made-up business with no website scored 82 and was
told it was "already in the top tier", on another company's Google listing.

Run:  python3 test_growth_score.py
"""

from audits.growth_score import (
    compute_home_services_score as score,
    best_listing,
    listing_matches,
    names_match,
    website_status,
    website_to_check,
)

SPEED_OK = {"ok": True, "performance": 92, "accessibility": 95, "seo": 100}
SPEED_WEAK = {"ok": True, "performance": 28, "accessibility": 71, "seo": 69}
SPEED_DOWN = {"ok": False, "performance": None, "accessibility": None, "seo": None}
SAFE, SAFE_DOWN = {"ok": True, "is_safe": True}, {"ok": False, "is_safe": True}
FLAGGED = {"ok": True, "is_safe": False}
STRONG = {"ok": True, "searched": True, "verification_confidence": "high", "rating": 4.9,
          "review_count": 212, "address": "1 Main St, Tampa, FL 33602, USA", "phone": "(813) 555-0100"}
NO_REVIEWS = {**STRONG, "rating": 0, "review_count": 0, "verification_confidence": "medium"}
NOT_FOUND = {"ok": False, "searched": True, "verification_confidence": "low"}
LOOKUP_DOWN = {"ok": False, "searched": False, "verification_confidence": "low"}


def total(*args) -> int:
    return score(*args)[0]


def test_scores() -> None:
    # The original bug: nothing exists, so nothing is earned.
    assert total(SPEED_DOWN, NOT_FOUND, SAFE, "none") == 0
    # On Google with no website: the listing half only, never a passing grade.
    assert total(SPEED_DOWN, STRONG, SAFE, "none") == 52
    assert total(SPEED_DOWN, STRONG, SAFE, "none") == total(SPEED_DOWN, STRONG, SAFE, "not_found")
    # A good site with no matching listing can't lean on the site alone.
    assert total(SPEED_OK, NOT_FOUND, SAFE, "checked") < 50
    # Both strong is still top tier, and a weak site still pulls it down.
    assert total(SPEED_OK, STRONG, SAFE, "checked") >= 90
    assert total(SPEED_WEAK, STRONG, SAFE, "checked") < 80
    # No reviews is a real gap, not missing data.
    _, _, signals = score(SPEED_OK, NO_REVIEWS, SAFE, "checked")
    assert signals["reviews"] == {"weight": 20, "value": 0, "available": True, "status": "missing"}
    # A flagged site loses the safety points even if we couldn't load it.
    assert score(SPEED_DOWN, STRONG, FLAGGED, "unverified")[2]["safety"]["status"] == "scored"


def test_couldnt_check() -> None:
    # PageSpeed down on a real business: a number, but never "top tier".
    value, _, signals = score(SPEED_DOWN, STRONG, SAFE, "unverified")
    assert value == 79
    assert signals["mobile_speed"]["status"] == "unverified"
    assert signals["mobile_speed"]["value"] == 0  # used to report a made-up 50
    # "No threats" on a site we never reached is not a clean bill of health.
    assert signals["safety"]["status"] == "unverified"
    # Only the 5-point safety check down: small enough not to cap a strong score.
    assert total(SPEED_OK, STRONG, SAFE_DOWN, "checked") >= 90
    # Google listing lookup down, or everything down: no number at all.
    assert total(SPEED_OK, LOOKUP_DOWN, SAFE, "checked") == -1
    assert total(SPEED_DOWN, LOOKUP_DOWN, SAFE_DOWN, "unverified") == -1
    # No listing and the site couldn't be checked: unknown, not zero.
    assert total(SPEED_DOWN, NOT_FOUND, SAFE, "unverified") == -1
    # One Lighthouse category without a reading isn't a 50, and isn't a 0.
    one_gap = score({**SPEED_OK, "seo": None}, STRONG, SAFE, "checked")[2]
    assert one_gap["seo_basics"]["status"] == "unverified"


def test_website() -> None:
    for none in ("none", "None", "n/a", "", "  ", "no", "don't have one", "coming soon",
                 "facebook.com/mikesplumbing", "https://www.facebook.com/x", "https://none"):
        assert website_to_check(none) == "", none
    assert website_to_check("acmeroofing.com") == "https://acmeroofing.com"
    assert website_to_check(" http://acme.net/home ") == "http://acme.net/home"
    assert website_to_check("https://notfacebook.com") == "https://notfacebook.com"

    gone = {"ok": False, "error": "httpx error: [Errno -2] Name or service not known"}
    blocked = {"ok": False, "error": "Page returned HTTP 403"}
    assert website_status("", SPEED_DOWN, gone) == "none"
    assert website_status("https://gone.example", SPEED_DOWN, gone) == "not_found"
    assert website_status("https://a.com", SPEED_DOWN, blocked) == "unverified"
    assert website_status("https://a.com", SPEED_OK, blocked) == "checked"
    assert website_status("https://a.com", SPEED_DOWN, {"ok": True}) == "checked"


def test_names() -> None:
    same = [
        ("Mike's Plumbing", "Mike's Plumbing LLC"),
        ("Mikes Plumbing", "Mike's Plumbing & Drain"),
        ("A-1 Air", "A1 Air Conditioning & Heating"),
        ("Smith Jones Roofing", "Smith-Jones Roofing, Inc."),
        ("Smith Roofing", "Smith & Sons Roofing"),
        ("Sunstate Roofing of Tampa", "Sun State Roofing"),
        ("Tampa Roofing", "Tampa Roofing Co."),
        ("Bluewave Pressure Washing", "Blue Wave Pressure Washing"),
        ("Joe's Soft Wash", "Joe's Pressure Washing"),
        ("Sandbar", "Sandbar Soft Wash"),
        ("Gulf Coast Pools", "Gulf Coast Pool Service"),
        ("The Lead Consulting Firm", "The Lead Consulting Firm LLC"),
    ]
    different = [
        ("Claude Test Lead - delete me", "The Lead Consulting Firm LLC"),
        ("Smith Roofing", "Smith Plumbing"),
        ("Smith Roofing", "Jones Roofing"),
        ("Tampa Roofing", "Roofing Pros of Tampa"),
        ("Ace", "Ace Hardware"),
        ("Lead", "The Lead Consulting Firm LLC"),
        ("Best Plumbing", "Best Buy"),
        ("Quality Plumbing", "Plumbing Pros"),
        ("Zzyx Imaginary Soft Wash", "Tampa Bay Soft Wash"),
        ("Zzyx Imaginary Soft Wash", "Imaginary Friends Daycare"),
        ("Zzyx Imaginary Soft Wash", "Wild West Washing"),
        ("Sandbar Soft Wash", "Sutherland Softwash"),
        ("", "Anything"),
    ]
    for a, b in same:
        assert names_match(a, b, "Tampa, FL"), (a, b)
    for a, b in different:
        assert not names_match(a, b, "Tampa, FL"), (a, b)


def test_listings() -> None:
    texas = {"name": "Elite Roofing", "address": "9 Elm St, Dallas, TX 75201, USA",
             "website": "https://eliteroofingtx.com/", "phone": "(214) 555-0100"}
    # Same name in another state is another business…
    assert not listing_matches(texas, "Elite Roofing", "Tampa, FL")
    assert not listing_matches(texas, "Elite Roofing", "Tampa, Florida")
    assert listing_matches(texas, "Elite Roofing", "Dallas TX")
    assert listing_matches(texas, "Elite Roofing", "Dallas")
    # …unless the website or phone is theirs, whatever name they typed.
    assert listing_matches(texas, "Elite", "Tampa, FL", website="http://www.eliteroofingtx.com/x")
    assert listing_matches(texas, "E.R. Holdings", "Tampa, FL", phone="+1 214-555-0100")
    # A shared Facebook domain proves nothing.
    fb = {**texas, "website": "https://facebook.com/elite"}
    assert not listing_matches(fb, "Other Co", "Tampa, FL", website="facebook.com/other")
    # Street and city names that look like states don't count as one.
    va = {"name": "Elite Roofing", "address": "5 Virginia Ave, Tampa, FL 33605, USA"}
    assert listing_matches(va, "Elite Roofing", "Tampa, FL")
    kc = {"name": "Elite Roofing", "address": "5 Oak St, Kansas City, MO 64101, USA"}
    assert listing_matches(kc, "Elite Roofing", "Kansas City")


def test_service_area_only() -> None:
    # Sandbar, Dec 28 2026: 5.0 stars, 70 reviews, address hidden. The live score
    # said it wasn't on Google and gave it 44.
    hidden = {"ok": True, "searched": True, "name": "Sandbar Soft Wash", "address": "",
              "service_area_only": True, "website": "https://www.sandbarsoftwash.com/locations/holiday",
              "phone": "(727) 555-0100", "verification_confidence": "high",
              "rating": 5.0, "review_count": 70}
    assert listing_matches(hidden, "Sandbar Soft Wash", "Holiday, FL")
    assert listing_matches(hidden, "Sandbar Soft Wash", "Holiday, FL", website="sandbarsoftwash.com")
    # Hiding the address costs nothing…
    shown = {**hidden, "address": "1 Main St, Holiday, FL 34691, USA", "service_area_only": False}
    assert total(SPEED_OK, hidden, SAFE, "checked") == total(SPEED_OK, shown, SAFE, "checked") >= 90
    # …but a listing that shows neither still loses the points.
    blank = {**hidden, "service_area_only": False}
    assert total(SPEED_OK, blank, SAFE, "checked") < total(SPEED_OK, hidden, SAFE, "checked")
    # Same name, different website of its own: another company, address or not.
    assert not listing_matches(hidden, "Sandbar Soft Wash", "Mobile, AL", website="sandbarwashal.com")


def test_best_listing_with_near_twins() -> None:
    # Two real companies in the same city, both with the address hidden, in the
    # order Google returned them on Dec 28 2026.
    wash = {"name": "St Pete Pressure Wash", "address": "", "phone": "(727) 555-0101",
            "website": "http://stpetewash.com/"}
    washing = {"name": "St. Pete Pressure Washing", "address": "", "phone": "(727) 555-0102",
               "website": "http://stpetepressurewashingfl.com/"}
    found, city = [wash, washing], "St. Petersburg, FL"
    assert best_listing(found, "St. Pete Pressure Washing", city) is washing
    assert best_listing(found, "St. Pete Pressure Washing") is washing
    assert best_listing(found, "St Pete Pressure Wash", city) is wash
    # What they tell us about themselves beats the name.
    assert best_listing(found, "St. Pete Pressure Washing", city, website="stpetewash.com") is wash
    assert best_listing(found, "St Pete Pressure Wash", city, phone="727-555-0102") is washing
    assert best_listing(found, "Sandbar Soft Wash", city) == {}
    assert best_listing([], "Sandbar Soft Wash", city) == {}


if __name__ == "__main__":
    for name, check in list(globals().items()):
        if name.startswith("test_") and callable(check):
            check()
            print(f"✅ {name}")
    print("ALL OK")

# Research notes

Collected 2026-12-13 with Playwright (external Chromium) from the links provided. Raw captures live in
`research/` (screenshots in `research/screens/`, downloaded media in `research/downloads/`).

---

## 1. Gunter Sports Center (GSC): business facts

| Field | Value | Source |
|---|---|---|
| Name | Gunter Sports Center (GSC) · legal entity *Gunter Sports Center, LLC* (TX, reg. 2024-05-31) | Facebook, Google, City-Data |
| Category | Sports complex · Cricket ground · Sports league | Facebook, Google |
| Intro | "Youth cricket on natural turf. Focused on discipline, decision-making, and character through long-format cricket." | Facebook intro |
| Address | 1394 Pike Rd, Gunter, TX 75058 (Grayson County) · Plus code F7GM+X9 | Google Maps |
| Coordinates | 33.4773909, -96.7165657 | Google Maps |
| Phone | (309) 533-2275 | Facebook, Instagram location |
| Email | guntersportscenter@gmail.com | Facebook |
| Hours | Not published. Instagram location shows "Closed until 3:00 PM". **Prototype uses placeholder hours.** | Instagram |
| Google rating | **4.7 ★ · 31 reviews** | Google Maps / Search |
| Facebook | facebook.com/p/Gunter-Sports-Center-61585631943138 (39 followers, not yet rated) | Facebook |
| Instagram | @gsc.cricket (127 followers, 22 posts) | Instagram |
| Other | CricClubs league page (cricclubs.com/GunterSportsCenter), listed by Dallas Cricket League as "Gunter Sports Complex GSC G1"; home of Tracers Institute of Cricket (TIC) sessions; YouTube "GSC Turf Inauguration Match" | Google Search |

### Brand
* Logo is a navy shield ("GUNTER SPORTS / CENTER" + star) topped by a table-tennis paddle, cricket bat and ball,
  soccer ball and pickleball paddle. The multi-sport mark already fits the lanes → ground → pickleball roadmap.
* Palette taken from the logo: deep navy `#0B1B45`, white, plus turf green (the natural-turf ground) and accent
  colours from the sports items (cricket-ball red, pickleball orange, lime).
* Their own voice (from posts): *"Real cricket, played the way it's meant to be played."* ·
  *"Different pitches. Different weather. One mindset — learn the game."*

### Facility (from photos)
* A natural-turf **oval cricket ground** with a centre turf square (aerial cover photo), boundary rope, shaded seating.
* Outdoor **practice nets / lanes** on natural turf with red-framed netting, **bowling machine** in use, portable light tower.
* Youth academy and coaching sessions; hosted the **1st GSC Winter Cup (U-13), Dec 20–28 2025** with Crickingdom,
  CMCE (Chicago) and Dallas Hub. Winners: **CMCE Chicago**.

### Reviews (Google, public)
Highlights shown by Google: *"Kudos to the owners for creating such an amazing experience for the kids."* ·
*"One of the best-quality cricket grounds in the DFW metroplex for turf cricket."* ·
*"Amazing pitch, well maintained and rolled after every inning."*

Google's summary: *excellent turf pitches, well-maintained practice nets, fast well-groomed outfield, friendly staff,
excellent coaching environment.*

| Reviewer | Stars | When (rel. to Dec 2026) | Excerpt |
|---|---|---|---|
| Ashok R (Local Guide) | 5 | 7 months ago | One of the best-quality cricket grounds in the DFW metroplex for turf cricket… |
| Saravanan Devan (on behalf of DYCC) | 5 | a month ago | …hosting our U15 kids for practice net sessions… even after the rain… perfect with an even bounce… |
| Shiva Madipadiga (Local Guide) | 5 | a year ago | Great cricket ground… Practice nets are also available and in good condition… |
| Abrar Ahmad | 4 | a month ago | Very nice cricket grounds plus practice nets, with proper players sitting area with shade… |
| Dipak Kumar | 5 | 3 months ago | Great cricket facility with excellent pitches and well-maintained practice nets… |

Only 5 of 31 reviews are visible without a Google sign-in; all 5 are used verbatim in `site/assets/js/config/content.js`.

### Media used in the prototype
`site/assets/img/gallery/` holds 35 images: 15 from Facebook (cover, photos, video thumbnails), 12 from Instagram,
8 public Google Maps photos (resized to 1400 px). Video items link out to the original Facebook/Instagram posts.

---

## 2. Reference sites: what we borrowed

| Site | Booking platform | Pricing seen | Patterns worth copying |
|---|---|---|---|
| **22 Yards Dallas** (indoor, Lewisville) | Velohubs | Practice lane **$60/h**, machine lane **$65/h**, box **$100/h**, + 3.8% booking & processing fee, $0 tax | 2-step flow (*Select lane & time → Confirm & book*); **date strip**; **duration chips**; **lane × time grid** with Open/Busy cells; AM/PM collapsible bands; live **reservation summary** with fee breakdown; required **facility agreements** (waiver) in checkout; promo code; member pricing. Policy: no refunds on lane rentals. |
| **Pad & Paddle** (pickleball + cricket, Lewisville) | CourtReserve | n/a (login required) | One brand, several sports. **Experience first** (Cricket lanes · Lane w/ bowling machine · Box · Pickleball) → court type → players → duration → date & time. This resource-type-first model is what GSC needs. |
| **NextGen Cricket** (Liberty Hill) | Swift (runswiftapp) | Single session **$49/h** (≤4 players), +bowling machine **$59/h**; monthly plans $129–$299 | Plain pricing tables; add-ons and amenities list; FAQ ("book 48 h ahead", walk-ins); **full refund for cancellations 24 h+ before the session**. |
| **Lords Indoor Sports** (Plano) | Spawtz + Smartwaiver | Lane **$65/h**; 10-h pack $450; 20-h pack $800; bowling machine **+$10/h**; kit **+$20/h**; speed gun **+$10/h** | Bookings split by **resource type** (Cricket fields · Soccer fields · Batting lanes); add-on price list; prepaid hour packs; separate waiver flow. |
| **DFW Badminton Center** (Irving) | Square (pro shop) | n/a | **Peak / non-peak** hours published on the homepage; court map; coupon specials (e.g. `10WINTER26`); club policies. |

### Decisions taken from the research
1. **Resource-type-first engine** (Pad & Paddle, Lords): `Lanes` today; `Ground` and `Pickleball` exist in config
   as *coming soon* and can be switched on without code changes.
2. **Velohubs-style picker**: date strip + duration chips + lane × time grid + sticky summary.
3. **Peak / off-peak pricing** (DFW Badminton) with add-ons priced per hour or per booking (Lords, NextGen).
4. **Waiver acceptance inside checkout** (22 Yards, Lords).
5. **Tiered refund policy**. GSC wants refunds on cancellation, unlike 22 Yards. We follow NextGen's
   "24 h = full refund" and add a 50 % middle tier, plus a **rain-out guarantee** because GSC is outdoors.
6. **Placeholder prices** for an outdoor natural-turf facility in Grayson County, below indoor DFW rates:
   $35/h off-peak, $45/h peak, bowling machine +$10/h. These need the owner's confirmation (see PLAN §10).

# Gunter Sports Center: booking website prototype

A static, clickable prototype of an online booking site for **Gunter Sports Center (GSC)**, a natural-turf
cricket facility at 1394 Pike Rd, Gunter, TX. Players can create an account, book cricket practice lanes,
pay through a Stripe-style test gateway (including 3-D Secure and declines), manage saved cards, and cancel
with automatic tiered refunds. The booking engine is generic: the **cricket ground** and **pickleball courts**
are already modelled as *coming soon* and can be turned on from config.

![Home](docs/screenshots/01-home-desktop.jpg)

---

## Run it

No build step and no dependencies. Pick one option:

| Option | Command |
|---|---|
| macOS double-click | `start.command` |
| Python 3 (recommended) | `python3 serve.py`, then open http://localhost:5173 |
| Any static server | `npx serve site` or `python3 -m http.server -d site 5173` |

> Opening `site/index.html` straight from Finder (`file://`) won't work, because browsers block ES modules
> on `file://`. Use one of the servers above. `serve.py` disables caching, so edits show on refresh.

**Demo account:** `demo@gsc.test` / `Cricket@2026` (or tap **Use demo** on the login form)

**Test cards:** any future expiry, any CVC, any ZIP. Or tap **"Use a test card"** in any card form.

| Card | Result |
|---|---|
| 4242 4242 4242 4242 | Visa, succeeds |
| 5555 5555 5555 4444 | Mastercard, succeeds |
| 3782 822463 10005 | Amex, succeeds |
| 4000 0025 0000 3155 | Asks for 3-D Secure (approve or fail) |
| 4000 0000 0000 9995 | Declined: insufficient funds |
| 4000 0000 0000 0002 | Declined: generic |

**Promo codes:** `GSC5` ($5 off $40+), `WINTERCUP` (15% off), `WELCOME10` (first booking only)

---

## What's in the prototype

| Requirement | Where to try it |
|---|---|
| 1. Create an account | **Create account**, with live password strength, phone formatting, terms + facility waiver |
| 2. Log in | **Log in**, with "keep me signed in", forgot/reset password (the demo shows the emailed code) |
| 3. Manage profile | **Account → Profile** (personal details, player profile, emergency contact, photo upload) · **Security** (change password, waiver, delete account) · **Notifications** |
| 4. Add payment methods | **Account → Payment methods** (add card with live card preview, set default, remove, GSC credit wallet) or add a card at checkout |
| 5. Manage bookings | **Book**: facility tabs, 30-day date strip, duration/players/time-of-day, lane × time grid with peak/off-peak prices, add-ons, 10-minute slot hold. **My bookings**: upcoming / past / cancelled, QR check-in pass, calendar export, receipt |
| 6. Payment gateway | Stripe-shaped mock in `services/gateway.js`: tokenized cards, payment intents, 3-D Secure challenge, decline codes, refunds, webhook-style event log (**Prototype tools**) |
| 7. Charge on booking, refund on cancellation | Checkout charges GSC credit first, then the card. Cancelling previews the refund: **≥24 h → 100%**, **6–24 h → 50%**, **<6 h → 0%** (the $1.50 booking fee is kept). The refund goes to the card (5–10 business days) or to instant GSC credit. **Rain-outs refund 100%**, fee included |

Also included: home page with GSC's real photos, reviews, Winter Cup story, map and FAQ; Facilities; Pricing;
Gallery with lightbox; Contact form; Policies and waiver; in-app notifications (bell); responsive mobile layout
with a bottom-sheet booking bar; and accessibility work (focus management, keyboard support, ARIA live regions,
reduced motion).

### Prototype tools (`#/demo`, linked in the footer)

* **Preview coming-soon facilities:** makes Cricket Ground and Pickleball bookable end to end (30-minute
  pickleball steps, paddle rental, umpire add-ons…), driven only by `config/catalog.js`.
* **Simulate a rain-out**, **grant GSC credit**, see the **gateway event log**, export or reset data,
  and **run the logic tests**.

---

## Project structure

```
.
├── README.md                 ← you are here
├── serve.py · start.command  ← local server (no-cache) / macOS launcher
├── docs/
│   ├── PLAN.md               ← product & technical plan, data model, roadmap, open questions
│   ├── RESEARCH.md           ← GSC facts + competitor analysis (22 Yards, Pad & Paddle, NextGen, Lords, DFW Badminton)
│   └── screenshots/          ← desktop + mobile captures of the finished prototype
├── research/                 ← raw research: reference-site screenshots, downloaded GSC media, Google reviews JSON
└── site/                     ← the deployable static website
    ├── index.html
    ├── tests/                ← in-browser logic test suite (44 checks)
    └── assets/
        ├── css/              ← tokens · base · components · pages
        ├── img/              ← brand/ (logo, icons) · gallery/ (35 GSC photos)
        └── js/
            ├── config/       ← facility.js · catalog.js · policies.js · content.js   ← edit business data here
            ├── services/     ← mock backend: auth, availability, pricing, bookings, payments, gateway, …
            ├── ui/           ← header, footer, modal, toast, card form, lightbox, booking widgets
            ├── views/        ← one module per page
            └── lib/          ← router, templating, time/format/validation helpers, icons
```

### Add the ground or pickleball later (no framework change)

1. Open `site/assets/js/config/catalog.js`.
2. Set the type's `status: 'active'` and confirm its `resources`, `pricing`, `addOns`, `booking.durations` and `hours`.
3. Reload. The booking page, pricing, checkout, refunds and account pages pick it up automatically.

---

## Data & testing

* All data (accounts, bookings, cards, transactions) lives in **your browser's localStorage**. Nothing is
  sent to a server and **no real payments happen**. Use **Prototype tools → Reset** to restore the demo data.
* **Logic tests:** open http://localhost:5173/tests/ (or *Prototype tools → Run logic tests*). They exercise
  pricing bands, promo rules, closures, the checkout charge, refund tiers and splits, rain-outs, every
  test-card outcome, 3-D Secure and account security. They use a throwaway dataset and restore yours after.
* Verified in Chromium at 1440 px, 1280 px, 390 px and 375 px widths.

## Content sources

Name, logo, address, phone, email, rating (4.7★, 31 reviews), reviews and photos come from GSC's public
[Facebook](https://www.facebook.com/p/Gunter-Sports-Center-61585631943138/),
[Instagram](https://www.instagram.com/gsc.cricket/) and Google Maps listing. Gallery items credit their source,
and video tiles link to the original posts. Reviewer names are shortened to first name + initial.

## Before going live

Prices, opening hours, the lane count, the 8.25% tax and the waiver text are **placeholders** for GSC to
confirm (see `docs/PLAN.md` §10). Phase 2 swaps the mock services for a real backend and **Stripe**. The service
functions were written with the same signatures a REST API would have, so the pages don't need to change.

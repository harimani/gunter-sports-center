# Gunter Sports Center: booking website plan

**Status:** Phase 1 (clickable static prototype) delivered in `site/`, 44/44 logic tests passing.
Run it with `python3 serve.py` (see README).
**Scope of Phase 1:** cricket practice **lanes**, built on a booking framework that already models the
**cricket ground** and **pickleball courts** as *coming soon* resource types.

---

## 1. Goals

| # | Requirement | Where it lives in the prototype |
|---|---|---|
| 1 | Create an account | `#/signup` (also inline during checkout) |
| 2 | Log in | `#/login`, demo account, "remember me", forgot/reset password |
| 3 | Manage profile | `#/account/profile` (personal, player profile, emergency contact, avatar), `#/account/security`, `#/account/notifications` |
| 4 | Add payment methods | `#/account/payments` (add / set default / remove cards; GSC credit) and inline at checkout |
| 5 | Manage bookings | `#/book` → `#/checkout` → `#/booking/:id`; `#/account/bookings` (upcoming / past / cancelled), cancel with refund preview |
| 6 | Payment gateway | `services/gateway.js`: Stripe-shaped mock (payment methods, payment intents, 3-D Secure, declines, refunds, event log) |
| 7 | Charge on booking, refund on cancellation | `services/payments.js` + `services/bookings.js`: charge at checkout; tiered refunds by policy; refund to card or instant GSC credit; facility (rain-out) cancellations refund 100 % |

Non-functional: modern, clean and responsive (mobile-first). Accessible (keyboard, focus, ARIA live
toasts, reduced motion). Fast: no build step, no framework runtime, lazy images. Content comes only from
GSC's public channels.

---

## 2. Sitemap

```
Public                       Auth                Account (signed in)            Utility
──────                       ────                ───────────────────            ───────
#/            Home           #/login             #/account          Overview     #/demo   Prototype tools
#/book        Book (engine)  #/signup            #/account/bookings My bookings  tests/   Logic test suite
#/checkout    Checkout       #/forgot (+ reset)  #/booking/:id      Booking detail (?confirmed=1 = confirmation)
                                                 #/account/payments Payment methods + credit
#/facilities  Lanes · Ground · Pickleball        #/account/billing  Billing history (charges/refunds)
#/pricing     Rates, add-ons, policy             #/account/profile  Profile
#/gallery     Photos & videos                    #/account/security Password, sessions, delete
#/contact     Map, hours, form, FAQ              #/account/notifications Preferences
#/policies    Cancellation, rules, waiver, terms
```

---

## 3. Key flows

### 3.1 Book and pay
```mermaid
flowchart LR
  A[Pick facility type] --> B[Pick date] --> C[Pick duration and players] --> D[Tap an open lane and time]
  D --> E[Add-ons and live price] --> F{Signed in?}
  F -- no --> G[Inline log in or sign up<br/>draft and hold are kept] --> H
  F -- yes --> H[Checkout: waiver, promo, GSC credit, card]
  H --> I[Gateway: create and confirm PaymentIntent]
  I -- requires_action --> J[3-D Secure challenge] --> I
  I -- declined --> H
  I -- succeeded --> K[Booking confirmed<br/>receipt, QR pass, calendar, notification]
```
* The chosen slot is **held for 10 minutes** (countdown in checkout). Availability is re-checked at payment time.
* Signing in mid-flow keeps the draft (sessionStorage) and returns the player to checkout.

### 3.2 Cancel and refund
```mermaid
flowchart LR
  A[Booking detail] --> B[Cancel] --> C[Policy engine:<br/>hours before start → refund %]
  C --> D[Refund preview<br/>amount, fee kept, destination]
  D --> E{Destination}
  E -- Original card --> F[gateway.refund → re_…<br/>arrives in 5-10 business days]
  E -- GSC credit --> G[Wallet ledger +amount<br/>instant]
  F & G --> H[Booking cancelled, billing history, notification]
```

| Time before start | Refund of rental + add-ons + tax | Booking fee |
|---|---|---|
| 24 h or more | **100 %** | kept |
| 6–24 h | **50 %** | kept |
| under 6 h | 0 % (cancelling still frees the lane) | kept |
| After start | cannot cancel | n/a |
| **Facility cancels** (rain-out, maintenance) | **100 %** | **refunded** |

Refund split: a payment can be part credit and part card. Refunds return to each source in proportion,
or all of it goes to GSC credit if the player picks that option.

---

## 4. Architecture

```
serve.py · start.command      ← local no-cache server / macOS double-click launcher
site/                         ← deployable static root (any static host / CDN)
  index.html                  ← shell: header, <main id="view">, footer, modal and toast roots
  tests/index.html            ← in-browser logic tests (pricing, availability, checkout, refunds, gateway, auth)
  assets/css/                 ← tokens.css · base.css · components.css · pages.css
  assets/img/                 ← brand/ (logo, icons) · gallery/ (35 photos)
  assets/js/
    main.js                   ← boot: seed DB, mount chrome, start router
    lib/                      ← framework-free helpers
      html.js   (auto-escaping html`` templates)   router.js (hash router, guards, layouts)
      bus.js    (pub/sub)       storage.js (namespaced localStorage)   dom.js
      time.js   (facility-timezone clock)   format.js (money, dates)   validate.js (Luhn, brands, password)
      id.js     (ids, codes, seeded RNG, hashing)   icons.js (inline SVG set)
    config/                   ← THE ONLY PLACE TO EDIT BUSINESS DATA
      facility.js  (name, address, hours, socials, timezone)
      catalog.js   (resource types → resources, durations, pricing bands, add-ons)
      policies.js  (cancellation tiers, fee, tax, promo codes, waiver text)
      content.js   (reviews, gallery, FAQs, features, events)
    services/                 ← "backend": async API with the same shape a server would expose
      db.js · seed.js · auth.js · availability.js · pricing.js · bookings.js
      gateway.js (mock payment processor) · payments.js (methods, charges, refunds, credit)
      notifications.js · drafts.js · flags.js
    ui/                       ← header, footer, modal, toast, card form, lightbox, QR, shared widgets
    views/                    ← one module per page: render(ctx) → html, mount(root, ctx) → cleanup
```

**Why vanilla ES modules?** There is no build step or dependency to install, and the prototype runs from
any static host. Views follow a component contract (`render` / `mount` / cleanup) and services expose async,
REST-shaped functions. Phase 2 can move to React/Next or Vue by porting `views/` one page at a time, and to
a real backend by replacing `services/*` with `fetch` calls. Pages call services, so their callers don't change.

### Service layer (the API contract for Phase 2)

| Service | Functions (all async) | Future REST endpoint |
|---|---|---|
| auth | `signUp`, `logIn`, `logOut`, `currentUser`, `updateProfile`, `changePassword`, `requestReset`, `resetPassword`, `deleteAccount` | `/auth/*`, `/me` |
| availability | `getDay(typeId, date, {duration})`, `getDateSummary(typeId, from, days)` | `GET /availability` |
| pricing | `quote(selection, {promoCode, user})` | `POST /quotes` |
| bookings | `create(draft, payment)`, `list(userId)`, `get(id)`, `cancelPreview(id)`, `cancel(id, {destination, reason})`, `facilityCancel(id)` | `/bookings` |
| payments | `listMethods`, `addCard`, `setDefault`, `removeMethod`, `walletBalance`, `transactions` | `/payment-methods`, `/transactions` |
| gateway | `createPaymentMethod`, `createPaymentIntent`, `confirmPaymentIntent`, `handleNextAction`, `refund`, `events` | Stripe API (server-side) |

---

## 5. The booking framework (how Grounds and Pickleball plug in)

Everything bookable is described by data:

```
Facility ─┬─ ResourceType "cricket-lanes"   (active)        unit "Lane",  60-min step, 1–3 h, 1–6 players
          │     ├─ Resource lane-1 … lane-4                 tags: Natural turf · Full run-up · Machine bay
          │     ├─ PricingBands  off-peak $35/h · peak $45/h (weekday 6–10 PM, weekend 9 AM–9 PM)
          │     └─ AddOns  bowling machine $10/h (lanes 3–4) · coach $50/h · kit $10/set (qty)
          ├─ ResourceType "cricket-ground"  (coming soon)   unit "Ground", 3/4/8 h, up to 30 players, umpire/scorer add-ons
          └─ ResourceType "pickleball"      (coming soon)   unit "Court",  30-min step, 1–2 h, 2–4 players, paddle rental
```

`views/book.js` renders labels ("Lane" / "Court" / "Ground"), durations, the player range, add-ons, grid
step and prices **from config only**. To launch a new facility type:

1. In `config/catalog.js`, set the type's `status: 'active'` (or add a new type object).
2. Set its `resources`, `pricing.bands`, `addOns`, `booking.durations`, and `hours` if they differ from the facility's.
3. Add photos to `content.js`. No view or service code changes.

The prototype proves this: **Prototype tools → "Preview coming-soon facilities"** makes Ground and
Pickleball fully bookable (payment and refunds included) without touching code.

Engine rules (in `availability.js`): opening hours per weekday (per type override), closures/holidays,
30-minute lead time, 30-day booking horizon, consecutive free steps for the chosen duration, add-on
availability per resource, and seeded "other customers'" bookings so the grid looks real.

---

## 6. Payment gateway design

`gateway.js` mirrors Stripe objects and statuses, so wiring real Stripe means implementing the same interface
on a server and confirming with Stripe.js on the client.

| Mock object | Stripe equivalent | Notes |
|---|---|---|
| `pm_…` PaymentMethod | `PaymentMethod` (card) | Only brand, last4, expiry and a fingerprint are stored, never the full PAN or the CVC |
| `pi_…` PaymentIntent | `PaymentIntent` | `requires_confirmation → processing → requires_action? → succeeded / requires_payment_method` |
| `ch_…` Charge | `Charge` | Receipt number `GSC-R-…` |
| `re_…` Refund | `Refund` | Card refunds: `succeeded` with an estimated arrival of +5–10 business days |
| `evt_…` Event | Webhook event | Visible in Prototype tools → Gateway log |

**Test cards** (any future expiry, any CVC, any ZIP):

| Number | Result |
|---|---|
| 4242 4242 4242 4242 | Visa, succeeds |
| 5555 5555 5555 4444 | Mastercard, succeeds |
| 3782 822463 10005 | Amex, succeeds |
| 6011 1111 1111 1117 | Discover, succeeds |
| 4000 0025 0000 3155 | Requires 3-D Secure (approve or fail in the challenge) |
| 4000 0000 0000 9995 | Declined: insufficient funds |
| 4000 0000 0000 0002 | Declined: generic |
| 4000 0000 0000 0069 | Declined: expired card |
| 4000 0000 0000 0127 | Declined: incorrect CVC |
| 4000 0000 0000 0119 | Processing error |

Money is stored in **integer cents**. Every charge and refund is written to the billing history.

---

## 7. Data model (localStorage now; relational tables later)

```
users            id, email, passwordHash, salt, firstName, lastName, phone, avatar, player{role,battingHand,bowlingStyle,level,club},
                 emergencyContact{name,phone}, address{line1,city,state,zip}, prefs{…}, waiver{version,signedAt}, defaultPaymentMethodId, createdAt
paymentMethods   id(pm_), userId, brand, last4, expMonth, expYear, holderName, postalCode, fingerprint, createdAt
bookings         id, code(GSC-XXXXXX), userId, typeId, resourceId, date, start, end, durationMin, players, addOns[], notes,
                 price{lines[], subtotal, discount, promoCode, fee, tax, total}, payment{intentId, chargeId, methodId, brand, last4, cardAmount, creditAmount},
                 status(confirmed|cancelled), cancellation{at, by, reason, hoursBefore, percent, refundAmount, destination, refunds[]}, createdAt
transactions     id, userId, bookingId, kind(charge|refund|credit|credit_spend), amount, method{type,brand,last4}, status, gatewayRef, description, createdAt, expectedAt
walletLedger     id, userId, amount(±), reason, bookingId, createdAt
notifications    id, userId, kind, title, body, link, read, createdAt
gatewayEvents    id(evt_), type, objectId, amount, createdAt
waitlist, contactMessages, flags
```

---

## 8. Design system

* **Colours:** brand navy `#0B1B45 → #1D449E`, turf green `#15803D` (primary actions and "available"),
  cricket-ball red (destructive), amber (ratings, peak), pickleball orange (coming soon), slate neutrals.
* **Type:** *Barlow Condensed* for display (echoes the logo's athletic lettering) + *Plus Jakarta Sans* for
  UI and body; both fall back to system fonts when offline.
* **Components:** buttons (primary, secondary, ghost, danger, loading), chips, badges, cards, date strip, slot
  grid, stepper, segmented controls, modal and dialog, toast, drawer, tabs, accordion, skeletons, empty states,
  card form with live card preview, receipt, timeline.
* **Responsive:** mobile-first with breakpoints at 640, 960 and 1200 px. The booking summary becomes a
  bottom sheet, the account sidebar becomes scrollable tabs, and the grid keeps all 4 lanes visible at 360 px.

---

## 9. Roadmap

| Phase | Deliverable |
|---|---|
| **1 · Prototype** (this) | Static SPA, mock gateway, lanes bookable, ground and pickleball modelled as coming soon |
| 2 · Production lanes | Backend (Node/NestJS or Supabase/Postgres), real auth (email verification, OAuth), **Stripe** (PaymentIntents, SetupIntents, webhooks, refunds), transactional email/SMS (Postmark/Twilio), admin dashboard (calendar, closures, refunds), real e-signature waivers |
| 3 · Grounds | Switch on `cricket-ground`; match packages (T20 / 40-over / full day), deposits, umpire/scorer add-ons, CricClubs fixture links |
| 4 · Pickleball and more | Switch on `pickleball`; open-play sessions (per-person pricing), memberships and prepaid hour packs, reschedule, recurring bookings, waitlists for full slots |

---

## 10. Open questions for the owner (placeholders in `config/`)

1. **Hours:** prototype uses Mon–Fri 3–10 PM and Sat–Sun 7 AM–9 PM. Are evening sessions floodlit year-round?
2. **Lanes:** prototype assumes 4 natural-turf lanes, with bowling machines on lanes 3–4. What's the real count and setup?
3. **Prices:** $35/h off-peak, $45/h peak, bowling machine $10/h, coach $50/h, kit $10. Please confirm.
4. **Policy:** keep the 24 h / 6 h tiers and rain-out guarantee? Is the $1.50 booking fee non-refundable?
5. **Sales tax:** prototype applies 8.25 %. Confirm taxability of lane rental with your CPA.
6. **Waiver:** use the prototype text or your attorney's waiver? Do minors require a guardian signature?
7. **Brand:** is the Facebook logo the master artwork? A vector (SVG) file would sharpen the header and favicon.

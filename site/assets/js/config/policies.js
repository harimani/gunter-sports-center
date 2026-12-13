/** Billing, cancellation/refund policy, promo codes and the facility waiver. PLACEHOLDERS for owner review. */

export const billing = {
  currency: 'USD',
  taxRate: 0.0825,
  taxLabel: 'Sales tax (8.25%)',
  bookingFee: {
    amount: 150,
    label: 'Booking fee',
    description: 'Covers secure online payment processing. Refunded only if GSC cancels.',
  },
};

export const cancellationPolicy = {
  /** Evaluated top-down against hours remaining before the session starts. */
  tiers: [
    { minHours: 24, percent: 100, label: 'Full refund', when: '24 hours or more before start' },
    { minHours: 6, percent: 50, label: '50% refund', when: '6 to 24 hours before start' },
    { minHours: 0, percent: 0, label: 'No refund', when: 'Less than 6 hours before start' },
  ],
  feeRefundable: false,
  facilityCancelPercent: 100, // rain-outs / maintenance: everything back, fee included
  cardRefundBusinessDays: [5, 10],
  summary:
    'Free cancellation up to 24 hours before your session (booking fee excluded). 50% back between 6 and 24 hours. Rained out? We refund 100%, fee included.',
};

export const refundDestinations = [
  {
    id: 'original',
    label: 'Original payment method',
    hint: 'Card refunds arrive in 5–10 business days.',
    icon: 'credit-card',
  },
  {
    id: 'credit',
    label: 'GSC credit (instant)',
    hint: 'Available immediately for your next booking.',
    icon: 'wallet',
  },
];

export const promoCodes = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    maxDiscount: 1000,
    firstBookingOnly: true,
    description: '10% off your first booking (up to $10).',
  },
  {
    code: 'WINTERCUP',
    type: 'percent',
    value: 15,
    expires: '2027-01-31',
    description: '15% off, celebrating the GSC Winter Cup.',
  },
  {
    code: 'GSC5',
    type: 'amount',
    value: 500,
    minSubtotal: 4000,
    description: '$5 off bookings of $40 or more.',
  },
];

export const waiver = {
  version: '2026.12',
  title: 'Assumption of Risk, Release of Liability & Facility Rules',
  short: 'Assumption of risk & release of liability, facility rules and code of conduct.',
  sections: [
    {
      heading: 'Assumption of risk',
      body:
        'Cricket and other sports played at Gunter Sports Center involve inherent risks, including being struck by a ball or bat, collisions, slips on natural turf and exposure to outdoor weather. I voluntarily accept these risks for myself and any minor I book for.',
    },
    {
      heading: 'Release of liability',
      body:
        'To the fullest extent permitted by Texas law, I release Gunter Sports Center, LLC, its owners, staff and volunteers from claims arising from ordinary negligence related to my use of the facility.',
    },
    {
      heading: 'Protective equipment & minors',
      body:
        'Helmets are required when batting against a bowling machine or a hard ball. Players under 18 must have a parent or guardian accept this agreement, and players under 12 must be supervised by an adult at all times.',
    },
    {
      heading: 'Facility rules & code of conduct',
      body:
        'Arrive on time, stay within your booked lane, use only soft-coated balls in the bowling machine, no metal spikes on the turf square, and respect staff, neighbours and fellow players. GSC may end a session without refund for unsafe behaviour.',
    },
    {
      heading: 'Weather & facility closures',
      body:
        'For safety GSC may close lanes for lightning, heavy rain or unplayable turf. Sessions cancelled by GSC are refunded in full, including the booking fee.',
    },
    {
      heading: 'Damage & media',
      body:
        'I am responsible for damage I cause beyond normal wear. GSC may photograph sessions for its social channels; tell staff if you prefer not to appear.',
    },
  ],
  disclaimer: 'Prototype text for review only. Not legal advice. Replace with counsel-approved language before launch.',
};

export const facilityRules = [
  { icon: 'clock', text: 'Arrive 10 minutes early; sessions start and end on time.' },
  { icon: 'shield-check', text: 'Helmets required when facing the machine or hard balls.' },
  { icon: 'sprout', text: 'Rubber soles or soft spikes only on natural turf.' },
  { icon: 'machine', text: 'Bowling machines use soft-coated balls supplied by GSC.' },
  { icon: 'rain', text: 'Lightning or heavy rain? We pause play and refund cancelled sessions.' },
  { icon: 'users', text: 'Under-12s must be supervised by an adult.' },
];

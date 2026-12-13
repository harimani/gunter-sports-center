/**
 * BOOKABLE CATALOG: the heart of the booking framework.
 *
 * Every bookable thing is a ResourceType (Lanes, Ground, Pickleball…) holding Resources (Lane 1, Court 2…).
 * The booking UI, availability engine, pricing and refunds read ONLY from this file, so launching
 * the ground or pickleball means flipping `status` to 'active' (and refining the numbers). No code changes.
 *
 * Money is in integer cents. Times are facility wall-clock 'HH:MM'. Days: 0 = Sunday … 6 = Saturday.
 * Prices here are PLACEHOLDERS benchmarked against DFW facilities (see docs/RESEARCH.md).
 */
export const catalog = {
  types: [
    {
      id: 'cricket-lanes',
      sport: 'Cricket',
      name: 'Cricket Practice Lanes',
      shortName: 'Cricket Lanes',
      unit: 'Lane',
      unitPlural: 'Lanes',
      icon: 'lane',
      status: 'active',
      accent: 'turf',
      tagline: 'Natural-turf nets with full run-ups.',
      description:
        'Outdoor practice lanes on natural turf, the same surface you play matches on. Book nets for your squad or add a bowling machine for focused batting work.',
      image: 'assets/img/gallery/lanes-nets-cage.jpg',
      highlights: [
        { icon: 'sprout', text: 'Natural turf wickets' },
        { icon: 'activity', text: 'Full bowling run-ups' },
        { icon: 'machine', text: 'Bowling machines on Lanes 3–4' },
        { icon: 'umbrella', text: 'Shaded player seating' },
      ],
      booking: {
        stepMinutes: 60,
        durations: [60, 120, 180],
        defaultDuration: 60,
        players: { min: 1, max: 6, default: 2 },
      },
      hours: null, // null → inherit facility hours
      pricing: {
        per: 'hour',
        baseRate: 3500,
        baseLabel: 'Off-peak',
        bands: [
          { id: 'peak-weekday', label: 'Peak', rate: 4500, days: [1, 2, 3, 4, 5], from: '18:00', to: '22:00' },
          { id: 'peak-weekend', label: 'Peak', rate: 4500, days: [0, 6], from: '09:00', to: '21:00' },
        ],
        summary: [
          { label: 'Off-peak', when: 'Weekdays 3–6 PM · Weekends before 9 AM', rate: 3500 },
          { label: 'Peak', when: 'Weekdays 6–10 PM · Weekends 9 AM–9 PM', rate: 4500 },
        ],
      },
      addOns: [
        {
          id: 'bowling-machine',
          name: 'Bowling machine',
          icon: 'machine',
          description: 'Programmable pace & spin, balls included.',
          price: 1000,
          per: 'hour',
          resources: ['lane-3', 'lane-4'],
        },
        {
          id: 'coach',
          name: 'Private coach',
          icon: 'graduation',
          description: 'Session with a GSC coach. Batting, bowling or keeping.',
          price: 5000,
          per: 'hour',
        },
        {
          id: 'kit',
          name: 'Kit rental',
          icon: 'shirt',
          description: 'Bat, pads, gloves & helmet. Priced per set.',
          price: 1000,
          per: 'booking',
          maxQty: 4,
          unitLabel: 'set',
        },
      ],
      resources: [
        { id: 'lane-1', name: 'Lane 1', short: 'L1', features: ['Natural turf', 'Full run-up'] },
        { id: 'lane-2', name: 'Lane 2', short: 'L2', features: ['Natural turf', 'Full run-up'] },
        { id: 'lane-3', name: 'Lane 3', short: 'L3', features: ['Natural turf', 'Bowling machine'], badge: 'Machine' },
        { id: 'lane-4', name: 'Lane 4', short: 'L4', features: ['Natural turf', 'Bowling machine'], badge: 'Machine' },
      ],
      demand: { base: 0.26, peak: 0.42 }, // prototype only: simulated occupancy by other players
    },

    {
      id: 'cricket-ground',
      sport: 'Cricket',
      name: 'Cricket Ground',
      shortName: 'Cricket Ground',
      unit: 'Ground',
      unitPlural: 'Grounds',
      icon: 'ground',
      status: 'coming-soon',
      accent: 'navy',
      tagline: 'Natural-turf oval for matches & tournaments.',
      description:
        'Host T20s, long-format matches and tournaments on our natural-turf oval: fast outfield, rolled turf wicket and shaded seating. Home of the GSC Winter Cup.',
      image: 'assets/img/gallery/ground-aerial.jpg',
      highlights: [
        { icon: 'ground', text: 'Full-size natural-turf oval' },
        { icon: 'target', text: 'Rolled turf wicket' },
        { icon: 'flag', text: 'Umpire & scorer add-ons' },
        { icon: 'trophy', text: 'Tournament hosting' },
      ],
      booking: {
        stepMinutes: 60,
        durations: [180, 240, 480],
        durationLabels: { 180: 'T20 · 3 hrs', 240: '4 hrs', 480: 'Full day' },
        defaultDuration: 240,
        players: { min: 2, max: 30, default: 22 },
      },
      hours: {
        0: { open: '08:00', close: '19:00' },
        1: { open: '15:00', close: '19:00' },
        2: { open: '15:00', close: '19:00' },
        3: { open: '15:00', close: '19:00' },
        4: { open: '15:00', close: '19:00' },
        5: { open: '15:00', close: '19:00' },
        6: { open: '08:00', close: '19:00' },
      },
      pricing: {
        per: 'hour',
        baseRate: 12000,
        baseLabel: 'Weekday',
        bands: [{ id: 'weekend', label: 'Weekend', rate: 15000, days: [0, 6], from: '08:00', to: '19:00' }],
        summary: [
          { label: 'Weekday', when: 'Mon–Fri 3–7 PM', rate: 12000 },
          { label: 'Weekend', when: 'Sat–Sun 8 AM–7 PM', rate: 15000 },
        ],
      },
      addOns: [
        { id: 'umpires', name: 'Certified umpires (2)', icon: 'flag', description: 'Two certified umpires for your match.', price: 12000, per: 'booking' },
        { id: 'scorer', name: 'Scorer & live scoring', icon: 'clipboard', description: 'Official scorer with CricClubs live scoring.', price: 4000, per: 'booking' },
        { id: 'match-balls', name: 'Match balls', icon: 'circle-dot', description: 'New leather match balls (per pair).', price: 3000, per: 'booking', maxQty: 3, unitLabel: 'pair' },
      ],
      resources: [{ id: 'main-ground', name: 'Main Ground', short: 'G1', features: ['Natural-turf oval', 'Turf wicket'] }],
      demand: { base: 0.2, peak: 0.4 },
    },

    {
      id: 'pickleball',
      sport: 'Pickleball',
      name: 'Pickleball Courts',
      shortName: 'Pickleball',
      unit: 'Court',
      unitPlural: 'Courts',
      icon: 'pickleball',
      status: 'coming-soon',
      accent: 'orange',
      tagline: 'Fast, social and fun for every age.',
      description:
        'Dedicated pickleball courts are next on the GSC roadmap, making Gunter a true multi-sport destination. Join the waitlist to hear first.',
      image: null,
      highlights: [
        { icon: 'pickleball', text: '4 dedicated courts' },
        { icon: 'users', text: 'Doubles & singles' },
        { icon: 'shirt', text: 'Paddle rental' },
        { icon: 'clock', text: '30-minute booking steps' },
      ],
      booking: {
        stepMinutes: 30,
        durations: [60, 90, 120],
        defaultDuration: 60,
        players: { min: 2, max: 4, default: 4 },
      },
      hours: null,
      pricing: {
        per: 'hour',
        baseRate: 2400,
        baseLabel: 'Off-peak',
        bands: [
          { id: 'peak-weekday', label: 'Peak', rate: 3200, days: [1, 2, 3, 4, 5], from: '17:00', to: '22:00' },
          { id: 'peak-weekend', label: 'Peak', rate: 3200, days: [0, 6], from: '08:00', to: '21:00' },
        ],
        summary: [
          { label: 'Off-peak', when: 'Weekdays 3–5 PM · Weekends before 8 AM', rate: 2400 },
          { label: 'Peak', when: 'Weekdays 5–10 PM · Weekends 8 AM–9 PM', rate: 3200 },
        ],
      },
      addOns: [
        { id: 'paddles', name: 'Paddle rental', icon: 'pickleball', description: 'Composite paddles (per paddle).', price: 300, per: 'booking', maxQty: 4, unitLabel: 'paddle' },
        { id: 'pb-balls', name: 'Ball pack', icon: 'circle-dot', description: '3 outdoor pickleballs to keep.', price: 600, per: 'booking' },
      ],
      resources: [
        { id: 'court-1', name: 'Court 1', short: 'C1', features: ['Outdoor', 'Cushioned surface'] },
        { id: 'court-2', name: 'Court 2', short: 'C2', features: ['Outdoor', 'Cushioned surface'] },
        { id: 'court-3', name: 'Court 3', short: 'C3', features: ['Outdoor', 'Cushioned surface'] },
        { id: 'court-4', name: 'Court 4', short: 'C4', features: ['Outdoor', 'Cushioned surface'] },
      ],
      demand: { base: 0.3, peak: 0.5 },
    },
  ],
};

export const getType = (id) => catalog.types.find((t) => t.id === id);
export const getResource = (type, resourceId) => type?.resources.find((r) => r.id === resourceId);
export const defaultTypeId = () => catalog.types.find((t) => t.status === 'active')?.id || catalog.types[0].id;

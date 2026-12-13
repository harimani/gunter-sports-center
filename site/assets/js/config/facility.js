/**
 * Facility profile. Business facts come from GSC's public Facebook, Instagram and Google listings
 * (see docs/RESEARCH.md). Anything marked PLACEHOLDER must be confirmed by the owner.
 */
export const facility = {
  id: 'gsc',
  name: 'Gunter Sports Center',
  shortName: 'GSC',
  legalName: 'Gunter Sports Center, LLC',
  tagline: 'Real turf. Real cricket.',
  intro:
    'Youth cricket on natural turf. Focused on discipline, decision-making, and character through long-format cricket.',
  motto: 'Real cricket, played the way it’s meant to be played.',
  timezone: 'America/Chicago',
  tzLabel: 'CT',
  currency: 'USD',

  address: {
    line1: '1394 Pike Rd',
    city: 'Gunter',
    state: 'TX',
    zip: '75058',
    county: 'Grayson County',
    country: 'United States',
  },
  geo: { lat: 33.4773909, lng: -96.7165657, plusCode: 'F7GM+X9 Gunter, Texas' },
  phone: '(309) 533-2275',
  phoneE164: '+13095332275',
  email: 'guntersportscenter@gmail.com',

  rating: { value: 4.7, count: 31, source: 'Google' },

  links: {
    maps: 'https://www.google.com/maps/place/Gunter+Sports+Center/@33.4773909,-96.7165657,17z/data=!4m6!3m5!1s0x864c67c520bbff11:0x6185b09d8b1edc84!8m2!3d33.4773909!4d-96.7165657',
    reviews: 'https://www.google.com/maps/place/Gunter+Sports+Center/@33.4773909,-96.7165657,17z/data=!4m8!3m7!1s0x864c67c520bbff11:0x6185b09d8b1edc84!8m2!3d33.4773909!4d-96.7165657!9m1!1b1',
    directions: 'https://www.google.com/maps/dir/?api=1&destination=Gunter+Sports+Center%2C+1394+Pike+Rd%2C+Gunter%2C+TX+75058',
    mapEmbed: 'https://www.google.com/maps?q=Gunter+Sports+Center@33.4773909,-96.7165657&z=15&output=embed',
    facebook: 'https://www.facebook.com/p/Gunter-Sports-Center-61585631943138/',
    facebookVideos: 'https://www.facebook.com/61585631943138/videos/',
    instagram: 'https://www.instagram.com/gsc.cricket/',
    cricclubs: 'https://cricclubs.com/GunterSportsCenter',
  },

  /** PLACEHOLDER opening hours, keyed by weekday (0 = Sunday). Resource types may override. */
  hours: {
    0: { open: '07:00', close: '21:00' },
    1: { open: '15:00', close: '22:00' },
    2: { open: '15:00', close: '22:00' },
    3: { open: '15:00', close: '22:00' },
    4: { open: '15:00', close: '22:00' },
    5: { open: '15:00', close: '22:00' },
    6: { open: '07:00', close: '21:00' },
  },
  hoursNote: 'Hours shown are placeholders for the prototype.',

  /** Full-day closures (holidays, maintenance). */
  closures: [
    { date: '2026-12-25', reason: 'Christmas Day' },
    { date: '2027-01-01', reason: 'New Year’s Day' },
  ],

  bookingRules: {
    leadMinutes: 30, // earliest start = now + lead
    horizonDays: 30, // how far ahead players can book
    holdMinutes: 10, // slot hold while checking out
  },
};

export const fullAddress = (a = facility.address) => `${a.line1}, ${a.city}, ${a.state} ${a.zip}`;

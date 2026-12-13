/**
 * Marketing content sourced from GSC's public channels (Google, Facebook, Instagram), Dec 2026.
 * Reviews are verbatim public Google reviews; reviewer names are shortened to first name + initial.
 */
const IG = 'https://www.instagram.com/gsc.cricket/';
const FB_PHOTOS = 'https://www.facebook.com/profile.php?id=61585631943138&sk=photos';
const FB_VIDEOS = 'https://www.facebook.com/profile.php?id=61585631943138&sk=videos';
const GMAPS = 'https://www.google.com/maps/place/Gunter+Sports+Center/@33.4773909,-96.7165657,17z';

export const reviewHighlights = [
  'Kudos to the owners for creating such an amazing experience for the kids.',
  'One of the best-quality cricket grounds in the DFW metroplex for turf cricket.',
  'Amazing pitch, well maintained and rolled after every inning.',
];

export const reviewSummary =
  'People say this cricket facility offers excellent turf pitches and well-maintained practice nets, with a fast and well-groomed outfield.';

export const reviews = [
  {
    name: 'Saravanan D.',
    meta: 'on behalf of DYCC',
    rating: 5,
    when: 'a month ago',
    tags: ['Practice nets', 'Youth'],
    text:
      'On behalf of DYCC, I want to sincerely thank Gunter Sports Center for hosting our U15 kids for practice net sessions at GSC. The pitch was very well prepared in advance. Even after the rain on Tuesday, it was perfect with an even bounce, which is a real credit to your ground staff. We strongly believe our kids need more practice on turf to level up with players across the US. Kudos to the owners for creating such an amazing experience for the kids.',
  },
  {
    name: 'Ashok R.',
    meta: 'Local Guide · 44 reviews',
    rating: 5,
    when: '7 months ago',
    tags: ['Turf', 'Outfield'],
    text:
      'One of the best-quality cricket grounds in the DFW metroplex for turf cricket. The outfield is exceptionally well maintained—kudos to the curator team for their outstanding work. The effort put into achieving a fast, professional-level outfield really shows. I haven’t seen any other ground in the DFW area, especially where hub leagues are played, that matches this level of speed and quality.',
  },
  {
    name: 'Dipak K.',
    meta: '4 reviews',
    rating: 5,
    when: '3 months ago',
    tags: ['Coaching', 'Practice nets'],
    text:
      'Great cricket facility with excellent pitches and well-maintained practice nets. The ground is clean, the facilities are good, and the staff are very friendly and helpful. The coaching environment is also excellent, especially for young players. Overall, a great place for cricket practice, training, and matches. Highly recommended!',
  },
  {
    name: 'Shiva M.',
    meta: 'Local Guide · 131 reviews',
    rating: 5,
    when: 'a year ago',
    tags: ['Turf pitch', 'Practice nets'],
    text:
      'Great cricket ground with a well-maintained outfield and excellent turf pitch. The bounce and quality of the wicket make it perfect for competitive matches. Practice nets are also available and in good condition, making it convenient for both training and games. Overall, a fantastic place for cricket enthusiasts!',
  },
  {
    name: 'Abrar A.',
    meta: '3 reviews',
    rating: 4,
    when: 'a month ago',
    tags: ['Practice nets', 'Seating'],
    text:
      'Very nice cricket grounds plus practice nets, with proper players sitting area with shade. Out field is well groomed and quiet fast. Turf pitches are bit on the lower side when it comes to the bounce, but overall a great facility!!!',
  },
];

const img = (file) => `assets/img/gallery/${file}`;

/** kind: 'photo' | 'video'; category drives gallery filters. */
export const gallery = [
  { src: img('lanes-nets-cage.jpg'), w: 1400, h: 1050, category: 'lanes', caption: 'Practice net lanes', source: 'Google Maps', href: GMAPS },
  { src: img('lanes-batting-2.jpg'), w: 480, h: 480, category: 'lanes', kind: 'video', caption: 'Machine work in the nets', source: 'Instagram', href: `${IG}reel/DNuPcvDQD4Y/` },
  { src: img('ground-aerial.jpg'), w: 680, h: 382, category: 'ground', caption: 'Aerial view of the natural-turf oval', source: 'Facebook', href: FB_PHOTOS },
  { src: img('academy-sunset-session.jpg'), w: 480, h: 640, category: 'academy', caption: 'Sunset coaching session', source: 'Instagram', href: `${IG}p/DNRyixlMn6W/` },
  { src: img('events-winter-cup-winners.jpg'), w: 315, h: 315, category: 'events', caption: 'CMCE Chicago: U-13 GSC Winter Cup 2025 winners', source: 'Facebook', href: FB_PHOTOS },
  { src: img('lanes-batting-3.jpg'), w: 480, h: 480, category: 'lanes', kind: 'video', caption: 'Batting against the bowling machine', source: 'Instagram', href: `${IG}reel/DNuNnxowIR9/` },
  { src: img('ground-match-1.jpg'), w: 1400, h: 787, category: 'ground', caption: 'Match day on the main ground', source: 'Google Maps', href: GMAPS },
  { src: img('academy-huddle.jpg'), w: 640, h: 480, category: 'academy', caption: 'Evening team huddle', source: 'Instagram', href: `${IG}p/DNjbsiah9Cf/` },
  { src: img('lanes-nets-light-tower.jpg'), w: 1050, h: 1400, category: 'lanes', caption: 'Nets and evening light tower', source: 'Google Maps', href: GMAPS },
  { src: img('events-winter-cup-poster.jpg'), w: 315, h: 315, category: 'events', caption: 'GSC Winter Cup · U-13 · Dec 20–28, 2025', source: 'Facebook', href: FB_PHOTOS },
  { src: img('lanes-batting-1.jpg'), w: 360, h: 640, category: 'lanes', kind: 'video', caption: 'Net session on natural turf', source: 'Instagram', href: `${IG}reel/DNuQqWPQDUj/` },
  { src: img('ground-boundary.jpg'), w: 1400, h: 787, category: 'ground', caption: 'Fast, well-groomed outfield', source: 'Google Maps', href: GMAPS },
  { src: img('academy-coach.jpg'), w: 640, h: 480, category: 'academy', caption: 'Coaching on the square', source: 'Instagram', href: `${IG}p/DN4A6m_gXAb/` },
  { src: img('events-winter-cup-thanks.jpg'), w: 315, h: 315, category: 'events', caption: 'Thank you, Crickingdom, CMCE & Dallas Hub', source: 'Facebook', href: FB_PHOTOS },
  { src: img('lanes-batting-4.jpg'), w: 480, h: 480, category: 'lanes', kind: 'video', caption: 'Front-foot drills', source: 'Instagram', href: `${IG}reel/DNuM9x4wB0F/` },
  { src: img('ground-outfield-evening.jpg'), w: 1050, h: 1400, category: 'ground', caption: 'Golden hour at GSC', source: 'Google Maps', href: GMAPS },
  { src: img('academy-players.jpg'), w: 640, h: 640, category: 'academy', caption: 'Young players in match kit', source: 'Instagram', href: `${IG}p/DNuTT0k2FUo/` },
  { src: img('video-fb-1.jpg'), w: 832, h: 464, category: 'events', kind: 'video', caption: 'Player voices: Winter Cup', source: 'Facebook', href: FB_VIDEOS },
  { src: img('ground-match-2.jpg'), w: 1400, h: 787, category: 'ground', caption: 'Weekend league match', source: 'Google Maps', href: GMAPS },
  { src: img('academy-bowler.jpg'), w: 315, h: 315, category: 'academy', caption: 'Bowling on natural turf', source: 'Facebook', href: FB_PHOTOS },
  { src: img('events-awards-1.jpg'), w: 315, h: 315, category: 'events', caption: 'Winter Cup award presentation', source: 'Facebook', href: FB_PHOTOS },
  { src: img('ground-outfield-drills.jpg'), w: 480, h: 636, category: 'ground', caption: 'Fielding drills on the outfield', source: 'Instagram', href: `${IG}p/DNUb8kZMyMA/` },
  { src: img('academy-young-batter.jpg'), w: 480, h: 640, category: 'academy', caption: 'Ready to bat', source: 'Instagram', href: `${IG}p/DNQnL1FO8xk/` },
  { src: img('video-fb-2.jpg'), w: 832, h: 464, category: 'events', kind: 'video', caption: 'Player voices: Winter Cup', source: 'Facebook', href: FB_VIDEOS },
  { src: img('ground-outfield-2.jpg'), w: 1400, h: 787, category: 'ground', caption: 'Outfield and boundary rope', source: 'Google Maps', href: GMAPS },
  { src: img('events-awards-2.jpg'), w: 315, h: 315, category: 'events', caption: 'Player award', source: 'Facebook', href: FB_PHOTOS },
  { src: img('events-celebration-1.jpg'), w: 640, h: 362, category: 'events', kind: 'video', caption: 'Celebration night', source: 'Instagram', href: `${IG}reel/DNZdquCsDg7/` },
  { src: img('ground-pitch-prep.jpg'), w: 315, h: 315, category: 'ground', caption: 'Pitch preparation', source: 'Facebook', href: FB_PHOTOS },
  { src: img('events-awards-3.jpg'), w: 315, h: 315, category: 'events', caption: 'Jersey presentation', source: 'Facebook', href: FB_PHOTOS },
  { src: img('video-fb-3.jpg'), w: 832, h: 464, category: 'events', kind: 'video', caption: 'Player voices: Winter Cup', source: 'Facebook', href: FB_VIDEOS },
  { src: img('ground-outfield-3.jpg'), w: 1400, h: 1050, category: 'ground', caption: 'Afternoon on the outfield', source: 'Google Maps', href: GMAPS },
  { src: img('events-celebration-2.jpg'), w: 640, h: 335, category: 'events', caption: 'Team celebration', source: 'Instagram', href: `${IG}p/DNZL-w7BN5H/` },
  { src: img('events-awards-4.jpg'), w: 315, h: 315, category: 'events', caption: 'Player of the match', source: 'Facebook', href: FB_PHOTOS },
  { src: img('video-fb-4.jpg'), w: 832, h: 464, category: 'events', kind: 'video', caption: 'Player voices: Winter Cup', source: 'Facebook', href: FB_VIDEOS },
  { src: img('video-fb-5.jpg'), w: 832, h: 464, category: 'events', kind: 'video', caption: 'Player voices: Winter Cup', source: 'Facebook', href: FB_VIDEOS },
];

export const galleryFilters = [
  { id: 'all', label: 'All' },
  { id: 'lanes', label: 'Lanes & nets' },
  { id: 'ground', label: 'Ground' },
  { id: 'academy', label: 'Coaching' },
  { id: 'events', label: 'Events' },
  { id: 'video', label: 'Videos' },
];

export const features = [
  { icon: 'sprout', title: 'Natural turf, not mats', text: 'Train on real turf wickets with true bounce, skid and seam, the surface you play matches on.' },
  { icon: 'refresh', title: 'Rolled & cared for', text: 'A dedicated ground team keeps pitches prepared and rolled. Players notice the even bounce.' },
  { icon: 'machine', title: 'Bowling machines', text: 'Programmable pace and spin on Lanes 3–4. Add one to any booking for $10/hr.' },
  { icon: 'graduation', title: 'Coaching culture', text: 'Home to youth academies and coaches focused on discipline, decision-making and character.' },
  { icon: 'umbrella', title: 'Shaded seating', text: 'Proper player seating with shade for parents, teammates and the next batter in.' },
  { icon: 'rain', title: 'Rain-out guarantee', text: 'If weather closes the lanes, you get 100% back, booking fee included.' },
];

export const steps = [
  { icon: 'calendar', title: 'Pick a lane & time', text: 'Live availability for every lane. Choose a date, duration and an open slot.' },
  { icon: 'shield-check', title: 'Pay securely', text: 'Save a card or use GSC credit. Instant confirmation by email.' },
  { icon: 'ticket', title: 'Show up & play', text: 'Check in with your QR pass. Cancel or get refunds from your account.' },
];

export const community = ['DYCC', 'Tracers Institute of Cricket', 'CMCE Chicago', 'Crickingdom', 'Dallas Hub', 'Dallas Cricket League'];

export const events = [
  {
    id: 'winter-cup-2025',
    title: '1st GSC Winter Cup',
    subtitle: 'U-13 tournament · Dec 20–28, 2025',
    body:
      'Crickingdom, CMCE and Dallas Hub battled it out on natural turf in our first tournament, “the beginning of something special: real cricket, played the way it’s meant to be played.” CMCE Chicago lifted the trophy.',
    image: img('events-winter-cup-winners.jpg'),
    poster: img('events-winter-cup-poster.jpg'),
    href: FB_PHOTOS,
  },
];

export const faqs = [
  {
    q: 'How do I book a lane?',
    a: 'Pick a date, duration and an open lane on the booking page, add extras like a bowling machine, then pay securely. You’ll get an instant confirmation and a QR check-in pass in your account.',
  },
  {
    q: 'What is the cancellation policy?',
    a: 'Cancel 24 hours or more before your session for a full refund of the lane, extras and tax. Between 6 and 24 hours you get 50% back. Under 6 hours isn’t refundable. The $1.50 booking fee is kept unless GSC cancels.',
  },
  {
    q: 'What happens if it rains?',
    a: 'Our lanes are outdoors on natural turf. If we close for lightning, heavy rain or unplayable turf, we cancel your session and refund 100%, booking fee included, to your card or as instant GSC credit.',
  },
  {
    q: 'How many players can share a lane?',
    a: 'Up to 6 players per lane. Book longer sessions (2–3 hours) for squads that rotate batting and bowling.',
  },
  {
    q: 'Do you have bowling machines?',
    a: 'Yes. Lanes 3 and 4 are machine bays. Add a bowling machine to your booking for $10/hr; soft-coated balls are supplied.',
  },
  {
    q: 'Do I need my own equipment?',
    a: 'Bring your own kit if you have it. Kit rental (bat, pads, gloves & helmet) is $10 per set. Helmets are required against the machine and hard balls.',
  },
  {
    q: 'Can I book the ground for a match or tournament?',
    a: 'Online ground bookings are coming soon. In the meantime, call or email us to host matches, league fixtures or tournaments like the GSC Winter Cup.',
  },
  {
    q: 'Why do I need an account?',
    a: 'Your account keeps your bookings, receipts, saved cards, GSC credit and waiver in one place, so you can cancel, get refunds or re-book in a couple of taps.',
  },
  {
    q: 'Is my payment secure?',
    a: 'This prototype runs a test-mode payment gateway, so no real money moves. In production, payments are processed by a PCI-DSS Level 1 provider and GSC never stores your full card number.',
  },
];

// Shared sample data and helpers for the mockups. "Today" is Tuesday 8 December 2026.
const TODAY = new Date('2026-12-08T12:00:00');

const STAGES = [
  { key: 'New', prob: 10, color: '#06D6A0', text: '#037A5B' },
  { key: 'Qualified', prob: 25, color: '#FFC145', text: '#8A5A00' },
  { key: 'Proposal', prob: 50, color: '#F78C6B', text: '#A84A2C' },
  { key: 'Negotiation', prob: 75, color: '#118AB2', text: '#0E7699' },
  { key: 'Won', prob: 100, color: '#073B4C', text: '#073B4C' },
  { key: 'Lost', prob: 0, color: '#CDD8DB', text: '#4F6B74' },
];
const OPEN = ['New', 'Qualified', 'Proposal', 'Negotiation'];

const DEALS = [
  ['New', 'POS rollout', 'Harbor Lane Bakery', 'Tom Becker', 18000, '2027-02-20'],
  ['New', 'Annual support', 'Northwind Clinics', 'Ana Ruiz', 42000, '2027-03-15'],
  ['New', 'Fleet tracking pilot', 'Ridgeway Logistics', 'Sam Oduya', 26500, '2027-02-05'],
  ['New', 'Brand site rebuild', 'Copperleaf Studio', 'Mia Lund', 12000, '2027-01-30'],
  ['New', 'Document workflow', 'Alder & Finch Law', 'Grace Alder', 31000, null],
  ['Qualified', 'Service contracts', 'Bluewater Marine', 'Owen Price', 54000, '2027-01-22'],
  ['Qualified', 'Warehouse scanners', 'Meridian Foods', 'Rosa Diaz', 38500, '2026-12-30'],
  ['Qualified', 'Guest Wi-Fi upgrade', 'Saltbox Hotels', 'Leo Hart', 47000, '2027-02-12'],
  ['Qualified', 'CAD licences', 'Kestrel Engineering', 'Jun Park', 22000, '2026-12-01'],
  ['Proposal', 'Device leasing', 'Pinecrest Schools', 'Helen Shaw', 96000, '2027-01-15'],
  ['Proposal', 'Patient portal', 'Orchard Health', 'Priya Nair', 71000, '2026-12-19'],
  ['Proposal', 'E-commerce replatform', 'Granite Peak Outfitters', 'Marcus Lee', 58000, '2026-11-28'],
  ['Proposal', 'Branch kiosks', 'Tidewater Credit Union', 'Ben Cole', 64500, '2027-01-08'],
  ['Negotiation', 'Data warehouse', 'Lumen Analytics', 'Iris Moreau', 118000, '2026-12-22'],
  ['Negotiation', 'Multi-site rollout', 'Fairhaven Dental Group', 'Dana Okafor', 83000, '2026-12-04'],
  ['Negotiation', 'Route optimisation', 'Silverline Freight', 'Raj Mehta', 49000, '2027-01-12'],
  ['Won', 'Phase 1 rollout', 'Northwind Clinics', 'Ana Ruiz', 64000, '2026-12-03'],
  ['Won', 'Inventory audit', 'Meridian Foods', 'Rosa Diaz', 21500, '2026-11-26'],
  ['Won', 'Booking engine', 'Saltbox Hotels', 'Leo Hart', 88000, '2026-11-14'],
  ['Won', 'Retainer 2027', 'Copperleaf Studio', 'Mia Lund', 15000, '2026-11-05'],
  ['Lost', 'Telematics bid', 'Ridgeway Logistics', 'Sam Oduya', 44000, '2026-10-21'],
  ['Lost', 'Billing audit', 'Orchard Health', 'Priya Nair', 18000, '2026-11-09'],
].map(([stage, name, org, contact, value, close]) => {
  const prob = STAGES.find((s) => s.key === stage).prob;
  const late = OPEN.includes(stage) && close && new Date(close) < TODAY;
  return { stage, name, org, contact, value, close, prob, late };
});

// Revenue and deals won, January to December 2026, by close date.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REVENUE_WON = [42000, 38000, 61000, 55000, 74000, 68000, 52000, 81000, 96000, 88000, 124500, 64000];
const DEALS_WON = [2, 2, 3, 2, 3, 3, 2, 3, 4, 3, 3, 1];

const FOLLOW_UPS = [
  { due: '2026-12-02', text: 'Call Dana about the contract redlines', link: 'Multi-site rollout' },
  { due: '2026-12-05', text: 'Send revised quote for 12 seats', link: 'CAD licences' },
  { due: '2026-12-07', text: 'Agree e-commerce scope with Marcus', link: 'Marcus Lee' },
  { due: '2026-12-09', text: 'Demo for the Lumen data team', link: 'Data warehouse' },
  { due: '2026-12-10', text: 'Follow up on portal proposal', link: 'Priya Nair' },
  { due: '2026-12-11', text: 'Confirm kiosk count per branch', link: 'Branch kiosks' },
  { due: '2026-12-14', text: 'Book onsite visit at Pinecrest', link: 'Device leasing' },
];

const ACTIVITY = [
  { type: 'stage', text: 'Moved from Proposal to Negotiation', link: 'Data warehouse', when: '2 hours ago' },
  { type: 'call', text: 'Priya wants single sign-on in phase 1', link: 'Patient portal', when: '4 hours ago' },
  { type: 'email', text: 'Sent signed order form to Ana', link: 'Northwind Clinics', when: 'Yesterday' },
  { type: 'note', text: 'Leo prefers quarterly billing', link: 'Leo Hart', when: '2 days ago' },
  { type: 'stage', text: 'Moved from Negotiation to Won', link: 'Phase 1 rollout', when: '5 days ago' },
  { type: 'call', text: 'Owen asked for a second site in Q2', link: 'Service contracts', when: '6 days ago' },
];

const sum = (a) => a.reduce((x, y) => x + y, 0);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const short = (n) => (n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : '$' + Math.round(n / 1000) + 'k');
const fmtDate = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const daysFrom = (d) => Math.round((new Date(d + 'T12:00:00') - TODAY) / 864e5);
const stage = (k) => STAGES.find((s) => s.key === k);
const dealsIn = (k) => DEALS.filter((d) => d.stage === k);
const valueOf = (ds) => sum(ds.map((d) => d.value));
const expectedOf = (ds) => sum(ds.map((d) => (d.value * d.prob) / 100));
const openDeals = DEALS.filter((d) => OPEN.includes(d.stage));
// Cumulative funnel: each deal counts in its stage and every stage before it; Won counts in all; Lost left out.
const FUNNEL = [...OPEN, 'Won'].map((k, i, arr) => ({
  key: k,
  value: sum(arr.slice(i).map((s) => (s === 'Won' ? sum(REVENUE_WON) : valueOf(dealsIn(s))))),
}));

const ICONS = {
  dashboard: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
  orgs: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18zM6 12H4a2 2 0 0 0-2 2v8h4M18 9h2a2 2 0 0 1 2 2v11h-4M10 6h4M10 10h4M10 14h4M10 18h4"/>',
  contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  deals: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  pipeline: '<path d="M3 3h18v18H3zM9 3v18M15 3v18"/>',
  call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  email: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8"/>',
  stage: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35"/>',
};
const icon = (k, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

const NAV = [
  ['dashboard', 'Dashboard'],
  ['orgs', 'Organizations'],
  ['contacts', 'Contacts'],
  ['deals', 'Deals'],
  ['pipeline', 'Pipeline'],
];

// Line chart path helper: returns {line, area, points} for values in a w×h box.
function linePath(values, w, h, pad = 0) {
  const max = Math.max(...values) * 1.15;
  const pts = values.map((v, i) => [pad + (i * (w - 2 * pad)) / (values.length - 1), h - (v / max) * h]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return { line, area: `${line} L${pts.at(-1)[0]} ${h} L${pts[0][0]} ${h} Z`, points: pts, max };
}

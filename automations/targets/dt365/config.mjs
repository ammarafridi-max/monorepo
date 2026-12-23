import { defineTarget } from '../../src/define-target.mjs';

const SITE = 'https://www.dummyticket365.com';
const page = (path) => (path === '/' ? SITE : `${SITE}${path}`);

const PRIMARY_LINKS = {
  '/hotel-booking': {
    anchor_hint: "varied: e.g. 'a hotel reservation for your visa', 'a confirmed hotel booking for the file'",
    context:
      'A confirmed hotel reservation in the applicant’s name, booked by our team by hand to match the flight dates and emailed, usually within a few hours. From USD 13 per reservation.',
  },
  '/dummy-ticket-schengen-visa': {
    anchor_hint: "varied: e.g. 'a dummy ticket for a Schengen visa', 'a flight reservation for your Schengen file'",
    context:
      'Article 14 of the EU Visa Code lists a flight reservation among the supporting documents, not a paid ticket. Our reservation answers it from USD 13 and goes in at VFS Global, BLS International or TLScontact.',
  },
  '/dummy-ticket-japan-visa': {
    anchor_hint: "varied: e.g. 'a dummy ticket for a Japan visa', 'a flight reservation for your Japanese visa file'",
    context:
      'Japanese embassies and consulates ask for a flight reservation showing dates and route, not a paid ticket. Ours carries a verifiable PNR, from USD 13.',
  },
  '/dummy-ticket-uk-visa': {
    anchor_hint: "varied: e.g. 'a dummy ticket for a UK visa', 'a flight reservation for a Standard Visitor application'",
    context:
      'UKVI does not require a flight booking for a Standard Visitor visa, but an itinerary helps a caseworker see the plan. Our reservation shows it without buying a fare, from USD 13.',
  },
  '/dummy-ticket-14-days': {
    anchor_hint: "varied: e.g. 'a dummy ticket valid for 14 days', 'the 14 day validity tier'",
    context:
      'Validity runs from delivery: 2 days for USD 13, 7 days for USD 19, 14 days for USD 21. The reservation is identical in each tier; the price is how long the PNR stays live.',
  },
  '/dummy-ticket-for-visa': {
    anchor_hint: "varied: e.g. 'a dummy ticket for visa applications', 'a flight reservation for your visa'",
    context:
      'What consulates ask for, by visa type, and the unticketed reservation with a verifiable PNR that satisfies it. From USD 13.',
  },
  '/verifiable-dummy-ticket': {
    anchor_hint: "varied: e.g. 'a verifiable dummy ticket', 'a reservation with a live PNR'",
    context:
      'A live six-character PNR held on Amadeus, Sabre or Travelport that a consulate or any IATA-accredited agent can retrieve, not a PDF mock-up. From USD 13.',
  },
  '/onward-ticket': {
    anchor_hint: "varied: e.g. 'an onward ticket', 'proof of onward travel'",
    context:
      'The same verifiable reservation shown at airline check-in or immigration to prove the traveller will leave. From USD 13 for 2 days.',
  },
  '/ph': {
    anchor_hint: "varied: e.g. 'a dummy ticket priced in pesos', 'our Philippines page'",
    context: 'The reservation priced and charged in Philippine pesos, from PHP 849.',
  },
};

export const TARGET = defineTarget({
  key: 'dt365',
  jobs: ['affiliate-payouts', 'meta-audiences', 'blog-generate'],
  name: 'Dummy Ticket 365',
  backendUrl: 'https://api.dummyticket365.com',
  siteUrl: SITE,

  adminEmailEnv: 'DT365_ADMIN_EMAIL',
  adminPasswordEnv: 'DT365_ADMIN_PASSWORD',

  ctaClass: 'dt365-cta',

  citationDomains: [
    'europa.eu',
    'gov.uk',
    'state.gov',
    'usembassy.gov',
    'ustraveldocs.com',
    'canada.ca',
    'gc.ca',
    'vfsglobal.com',
    'blsinternational.com',
    'tlscontact.com',
    'mofa.go.jp',
    'emb-japan.go.jp',
    'immigration.go.th',
    'mfa.go.th',
    'thaiembassy.com',
    'dfa.gov.ph',
    'immigration.gov.ph',
    'dha.gov.za',
    'dirco.gov.za',
    'mfa.gov.tr',
    'gov.qa',
    'moi.gov.qa',
    'homeaffairs.gov.au',
    'gov.ae',
    'u.ae',
    'iata.org',
    'icao.int',
    'gouv.fr',
    'diplo.de',
    'auswaertiges-amt.de',
    'esteri.it',
    'exteriores.gob.es',
    'netherlandsworldwide.nl',
    'government.nl',
    'amadeus.com',
    'sabre.com',
    'travelport.com',
    'emirates.com',
  ],

  allowedLinkPrefixes: [SITE, 'https://dummyticket365.com'],

  forbiddenLinkPatterns: [
    {
      pattern: /dummyticket365\.com\/(flight-itinerary|hotel-booking\/)/i,
      message: '/flight-itinerary was removed and the /hotel-booking/ funnel steps are not indexable: link /dummy-ticket-for-visa or /hotel-booking instead',
    },
    {
      pattern: /dummyticket365\.com\/blog\/what-is-a-pnr-in-flight-reservations/i,
      message: 'that post redirects away: link /verifiable-dummy-ticket instead',
    },
    {
      pattern: /(thedummyticket\.ae|mydummyticket\.ae|travl\.ae|visawadi\.com|emirateslimo|airportrides|travelr|onward365|picturesk)/i,
      message: 'never link a sister brand: this site speaks only for itself',
    },
  ],

  contentChecks: [
    {
      pattern: /\b(?:The Dummy Ticket AE|My Dummy Ticket|VisaWadi|Travl|Emirates Limo|Airport Rides|Travelr|Onward365|Picturesk)\b/,
      message: 'never name a sister brand',
    },
    {
      pattern: /\bguarantee(?:s|d)?\b[^.]{0,40}\b(?:visa|approval|approved|entry)\b/i,
      message: 'never suggest a document guarantees a visa or entry',
    },
    {
      pattern: /\b(?:we|Dummy Ticket 365)\s+(?:offer|provide|handle|file|prepare|submit)s?\b[^.]{0,60}\b(?:visa application|visa assistance|your visa)\b/i,
      message: 'we do not file visa applications: we sell the documents that go into one',
    },
    {
      pattern: /\binsurance\b[^.]{0,50}\b(?:from|for|costs?)\s+(?:USD|AED|GBP|INR|\$|£|₹)\s*\d/i,
      message: 'travel insurance is arranged by email on request and never priced on the site: do not quote an insurance price',
    },
    {
      pattern: /\b(?:buy|purchase|book|order)\b[^.]{0,30}\btravel insurance\b[^.]{0,30}\b(?:online|on (?:our|the) site|at checkout)\b/i,
      message: 'travel insurance is not sold online: it is arranged on request by email',
    },
    {
      pattern: /\b(?:whatsapp|call us|phone us|\+1\s?555)\b/i,
      message: 'there is no phone or WhatsApp support line: support is by email only',
    },
    {
      pattern: /\bfree of charge\b[^.]{0,40}\b(?:dummy ticket|reservation)\b|\bfree (?:dummy ticket|reservation)s? from us\b/i,
      message: 'we do not give reservations away free',
    },
  ],

  adminBlogUrl: (id) => `${SITE}/admin/blogs/${id}`,

  writerIdentity:
    'You are an expert travel documentation writer for Dummy Ticket 365, an online service issuing verifiable flight reservations (dummy tickets) and confirmed hotel reservations for visa applications, airline check-in and proof of onward travel. Prices are set per currency in 17 currencies. You write SEO-optimised blog posts for travellers worldwide, with the largest readerships in India, the US, the UK, the UAE, Canada, Australia, Saudi Arabia and the Philippines.',

  internalLinkingRule:
    "- Naturally weave in links to Dummy Ticket 365's own service pages (see Internal Linking Priority in the context)",
  linkFormatRule:
    '- Internal links: use the full URL (https://www.dummyticket365.com/...) in <a href> attributes. No outbound links except the official sources listed under Sourcing Rules',

  ctaRules: `- Outer element must be <div class="dt365-cta">
- Must contain an <h3> headline and at least one <p> with a clear next-step link
- Use plain HTML only: no inline styles, no <script>, no <style>
- The next step is booking on the relevant service page. There is a self-serve checkout for both dummy tickets and hotel reservations, so "book" is the right instruction. Travel insurance is the only thing arranged by email.
- Match the article's primary intent:
  * Proof of onward travel, check-in, or a border requirement → https://www.dummyticket365.com/onward-ticket
  * A Schengen visa file → https://www.dummyticket365.com/dummy-ticket-schengen-visa
  * A Japan visa file → https://www.dummyticket365.com/dummy-ticket-japan-visa
  * A UK visa file → https://www.dummyticket365.com/dummy-ticket-uk-visa
  * Accommodation proof → https://www.dummyticket365.com/hotel-booking
  * PNR checks or whether a reservation is real → https://www.dummyticket365.com/verifiable-dummy-ticket
  * Any other visa file → https://www.dummyticket365.com/dummy-ticket-for-visa
- Quote a price only where it belongs: dummy tickets from USD 13, hotel reservations from USD 13. Never invent a price for anything else, and never price insurance.

Example shape (write your own copy, do not reuse this wording verbatim):

<div class="dt365-cta">
  <h3>Need a flight reservation for your visa file?</h3>
  <p>We issue a real reservation under a live PNR that the consulate can look up. <a href="https://www.dummyticket365.com/dummy-ticket-for-visa">Book your dummy ticket from USD 13</a> and it reaches your inbox in minutes.</p>
</div>`,

  imagePrompt(title) {
    const t = title.toLowerCase();
    const scenes = [
      [/hotel|accommodation/, 'a hotel reception desk with a traveller holding a passport and a printed booking confirmation, warm lobby light'],
      [/japan/, 'a quiet Tokyo street at dusk with a traveller holding a passport, soft lantern light'],
      [/thailand|onward/, 'a sunlit Southeast Asian airport check-in counter, a ground agent facing a waiting passenger'],
      [/uk|ukvi/, 'a London airport arrivals hall, travellers with luggage, soft overcast light'],
      [/pnr|amadeus|sabre|travelport|generator|verify|check/, 'a laptop on a desk showing a flight booking screen beside a passport and coffee, over-the-shoulder view'],
      [/philippines|qatar|turkey|south africa|schengen/, 'a visa application centre waiting area, numbered seating, a folder of documents on a lap'],
      [/us visa|interview/, 'an embassy waiting room with a traveller holding a document folder, morning light'],
      [/emirates/, 'a modern airport departure gate with a wide-body aircraft outside the window, a traveller with a passport'],
    ];
    const scene = scenes.find(([re]) => re.test(t))?.[1]
      ?? 'a traveller at an airport departure gate with a passport and documents, editorial travel photography';
    return `Professional editorial travel photography, ${scene}, natural light, shallow depth of field, no text, no words, no letters, no watermarks, no labels, no signage`;
  },

  getRequiredLinks(topic) {
    const paths = topic.links?.length ? topic.links : ['/dummy-ticket-for-visa'];
    return paths.map((path) => ({
      url: page(path),
      anchor_hint: PRIMARY_LINKS[path]?.anchor_hint ?? "varied, natural anchor text",
      context: PRIMARY_LINKS[path]?.context ?? 'A relevant Dummy Ticket 365 service page.',
      required: true,
    }));
  },
});

export const BRAND = TARGET;
export default TARGET;

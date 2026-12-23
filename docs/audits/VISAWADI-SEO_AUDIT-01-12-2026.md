# VisaWadi SEO / AEO / GEO Audit, 01-12-2026

## Environment and instruments

| Item | Value |
|---|---|
| Date | 1 December 2026 |
| Branch / commit | `master` @ `8f95b45a`, with uncommitted changes in `apps/visawadi-frontend` (working tree was audited) |
| Local frontend | `http://localhost:1700` (Next 16.3.0, `next dev`) |
| Local backend | `http://localhost:1701` (`visawadi-backend`, `pnpm dev`) |
| Production | `https://www.visawadi.com`, reachable; spot-checked against local |
| Real browser | Yes. Chrome via DevTools MCP (Lighthouse, performance trace) and Chrome via the extension (Search Console) |
| GSC | Yes. Read directly from the user's Search Console, property `sc-domain:visawadi.com`, last 90 days (30 Aug to 29 Nov 2026) |
| Database | **Dev and production share one MongoDB** (identical connection string fingerprint in `.env.development` and `.env.production`). Every local read was a production read. Any follow-up fix script has no safe rehearsal environment. |

What was checked: all 152 sitemap URLs crawled locally (status, title, description, canonical, robots, H1/H2, main-content word count, internal links, JSON-LD types and validity, image alt); all 83 published posts read from the API for content facts; 10 visa products and their packages; robots, redirects and 404 behaviour; GSC performance (queries, pages, countries, daily), page indexing and sitemaps; a mobile Lighthouse run and a throttled mobile performance trace on `/uae/visa/schengen` (live).

What was not checked: Core Web Vitals field data (CrUX has no data for this origin); performance of any page other than `/uae/visa/schengen`; tap targets and visual rendering beyond Lighthouse; GSC "Soft 404", "Page with redirect" and "Alternative canonical" URL lists (only the counts); full GSC query list beyond the top 1,000 rows; AI-assistant citation behaviour (no way to measure it from here). The skill's `references/` folder (`inputs-template.md`, `phases.md`, `migration-audit.md`) does not exist in the repo, so phases follow the outline in `SKILL.md`.

**House facts** were not supplied by the user. They were taken from the codebase and the live product API and are listed in the Inputs section so they can be corrected.

## Inputs (inferred, please correct)

| Field | Value | Source |
|---|---|---|
| Brand | VisaWadi, visa assistance for UAE residents | `packages/shared/config/src/brands/visawadi.js` |
| Domain | `www.visawadi.com` (apex 308s to www) | `next.config.mjs`, live check |
| Market | UAE (59% of impressions, 60% of clicks) | GSC countries |
| Products and prices | Schengen, France, Germany, Italy, Spain, Greece: AED 299 / 599 / 699. UK: 699 / 1,299 / 2,499. US: 799 / 1,499 / 2,799. Canada: 699 / 1,199 / 2,299. Saudi tourist eVisa for GCC residents: AED 700 | `/api/visas` |
| Schengen package inclusions | Every tier, including Basic at AED 299, includes a dummy return flight, hotel reservation, 9 days travel insurance and a day-by-day itinerary | `/api/visas`, app `CLAUDE.md` |
| Not sold | Standalone insurance, itineraries, flight reservations, transfers | app `CLAUDE.md` |
| Sister-brand links | Travl insurance (may be linked), Dummy Ticket 365 flight reservations in USD (13 / 20 / 23) | app `CLAUDE.md` |
| Known symptom | None given. Treated as an open audit. |

## Executive summary

VisaWadi is a three-month-old search presence that is growing fast: weekly clicks went from 1 (week of 30 Aug) to 171 to 175 in each of the last two weeks, and weekly impressions from 137 to 16,463. The technical base is clean. The problem is where the traffic lands. The blog takes 95% of clicks (923 of 971 in the page table), while the ten pages that sell something sit at average positions 20 to 48 and earned 26 clicks between them in 90 days. The homepage has 123 impressions. No branded query appears in the top 1,000.

The single biggest credibility and conversion issue is self-inflicted: the Schengen packages include the flight reservation, hotel, insurance and itinerary from AED 299, but 21 Schengen-family posts list insurance (Travl, from AED 30) and the flight reservation (Dummy Ticket 365, from USD 13) as separate costs with no mention that VisaWadi's package already covers them. The posts that carry the traffic are teaching readers that the offer is smaller than it is.

This is a young domain. Low absolute traffic is not scored as failure.

### Scores

| Bucket | Weight | Score | Why |
|---|---|---|---|
| Technical SEO | 25% | 80 | 152/152 sitemap URLs return 200 with self-canonicals, valid JSON-LD on every page, legacy `/visa/*` 308s correctly, live mobile LCP 1.5 s and CLS 0 in lab on `/uae/visa/schengen`. Docked for 35 near-duplicate `/visa-check/*` pages (94% shingle overlap; 18 of them sit in "Discovered, not indexed"), an empty `/blog/tags/travel-insurance` in the sitemap, all 13 homepage images still `loading="lazy"` with no priority hint, and a handful of legacy 404s still being crawled. |
| On-page SEO | 20% | 70 | Every page has one H1, unique title and description. Docked for a live "2024" in a 2026 title on a top-5 traffic post, 66 of 83 post titles over 60 characters, em dashes and an unbacked approval claim in three money-page H1s, and a 187-word About page. |
| Content and Blog | 20% | 72 | 83 posts, every one with a quick answer and FAQ, 81 citing an official source, fees consistent across posts (EUR 90 / AED 385 in all 26 mentions; VisaWadi prices match the API in every post checked). Docked for the package-inclusion contradiction in 21 posts, 6 posts still recommending Travl's USD 13 itinerary that the package already includes, no new post since 21 Oct, and one author byline on everything. |
| AEO / GEO | 20% | 70 | Strong extractable structure: 40 to 73 word quick answers, FAQPage + BlogPosting + Breadcrumb schema, primary sources cited inline. Docked for thin entity signals (About page, no street address, no `llms.txt`), a schema `legalName` ("City Tours LLC") that matches neither the brand config ("TRAVL Technologies") nor anything on the legal pages, and money pages that offer an AI system nothing quotable beyond packages. |
| Internal Linking | 15% | 60 | 76 of 83 posts link to a visa page. But the Saudi page links to no guides although Saudi is the second-largest traffic cluster, the US page links to a Schengen bank-statement post, Greece posts route to the Schengen page instead of the Greece page, and money pages carry 2 to 7 contextual links each. |
| **Overall** | | **71** | Weighted. Measured, not projected. Revised down from 73 after the comparison with the 08-09-2026 audit turned up three unfixed items this run had missed (see the comparison section). |

### Top 10 fixes

1. Rewrite the cost tables in 21 Schengen-family posts to say the package already includes flight, hotel, insurance and itinerary.
2. Fix the "2024" title on `/blog/us-visa-appointment-wait-times-dubai` (6,249 impressions, position 8.3).
3. Add a guides block to `/uae/visa/saudi-arabia` linking the ten Saudi posts.
4. Retitle the VFS/BLS appointment posts to match the head queries (`vfs france dubai`, `bls spain dubai`): 6,886 impressions, 23 clicks in that cluster.
5. Noindex or differentiate the 27 Schengen-member `/visa-check/*` pages.
6. Remove em dashes and the "That Gets Approvals" claim from the UK, US and Canada H1s.
7. Fix `blogOffers.js` routing: Greece to `/uae/visa/greece-visa`, Saudi to `/uae/visa/saudi-arabia`.
8. Replace the Schengen bank-statement guide on `/uae/visa/usa` with a US guide.
9. Expand `/about` into a real entity page (team, credentials, address, how the service works).
10. Shorten the 66 post meta titles that truncate, starting with the ten highest-impression posts.

---

## Phase 0: Stack and routes

Next.js 16 App Router, `output: 'standalone'`, no middleware. ISR with `revalidate = 300` on home and visa pages, 3600 on the sitemap. Data from the Express backend through `frontend-shared` services.

| Group | URLs in sitemap | Template |
|---|---|---|
| Static (`/`, `/uae`, `/blog`, `/blog/tags`, `/visa-check`, `/faq`, `/about`, `/contact`, legal) | 10 | hand-written pages |
| Visa product pages `/uae/visa/<slug>` | 10 | `[country]/visa/[slug]` |
| Blog posts | 83 | `blog/[slug]` |
| Tag pages | 13 (+ `/blog/tags`) | `blog/tags/[slug]` |
| Visa checker `/visa-check/<iso>` | 35 | `visa-check/[destination]` |
| Author | 1 | `authors/[slug]` |
| **Total** | **152** | matches GSC "Discovered pages" for both submitted sitemaps |

Disallowed: `/admin`, `/apply` (correct, the apply flow is magic-link only).

## Phase 1: Technical SEO

### Indexability and crawl (GSC, measured)

| Status | Count | Notes |
|---|---|---|
| Indexed | 132 | |
| Discovered, not indexed | 20 | 18 are `/visa-check/*` (bg, cz, es, fi, gb, gr, hr, is, li, lt, lu, no, ro, sa, se, si, sk, xs), plus `canada-super-visa-visitor-visa` and `uk-visa-indian-passport-holders-living` |
| Crawled, not indexed | 15 | 9 blog posts including `schengen-visa-documents-checklist-for-uae-residents`, `schengen-visa-interview-questions-...`, `dummy-ticket-providers-compared-...`, `uk-visa-refusal-reasons-uae-reapply`; plus `/blog/tags/schengen-visa` and its page 2, `/authors/ammar-afridi`, `manifest.json`, `favicon.ico`, a font file |
| Not found (404) | 10 | `/login`, `/signup`, `/terms`, `/privacy`, `/claims`, `/quote`, `api.visawadi.com/`, two junk paths, a font file |
| Page with redirect | 10 | not drilled |
| Alternative canonical | 2 | not drilled |
| Soft 404 | 1 | not drilled |

Reading: the 404 list is leftover from an earlier site on this domain (`/claims`, `/quote` are insurance paths) and is harmless except `/terms` and `/privacy`, which have obvious targets. The "Discovered, not indexed" cluster is Google declining to spend crawl on near-duplicate checker pages, which is the right call on its part (see below).

### Sitemap and robots

Both `https://www.visawadi.com/sitemap.xml` and the apex `https://visawadi.com/sitemap.xml` are submitted, both read successfully with 152 URLs. The apex submission is redundant (it 308s) but harmless. robots.txt allows everything except `/admin` and `/apply` and points to the www sitemap. AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) are not blocked.

### Canonicals and rendering

All 152 pages: status 200, exactly one H1, a self-referencing absolute canonical, `index, follow`. Content is server-rendered (word counts measured from raw HTML: posts average 2,390 words, visa pages 1,672). Unknown visa slugs and checker codes return a real 404 with `noindex`. Paginated `/blog?page=N` self-canonicalises, which is correct.

### Duplicate templates: `/visa-check/*`

Belgium and Bulgaria share 94% of their five-word shingles. Every Schengen-member checker opens with the same "92 nationalities enter X without a visa" line and links to the same three URLs. 27 of the 35 checker pages are Schengen members and differ only by country name. GSC shows 22 impressions for `/visa-check/nl` at position 68.9 and single digits elsewhere. These pages are spending crawl budget on a domain that has 15 real posts it has crawled and declined to index.

### Performance (measured, live, one page)

`/uae/visa/schengen`, mobile emulation, 4x CPU, Slow 4G: LCP 1,531 ms (TTFB 339 ms, load duration 1,036 ms on the hero image), CLS 0.00. Lighthouse mobile: SEO 100, Accessibility 100, Best Practices 77 (third-party cookies, a DevTools issue). Image delivery could save about 28 kB. Unthrottled live TTFB from curl: 0.6 to 1.1 s across five pages. No field data exists. Other templates were not traced.

### Structured data

Every page emits a single `@graph` that parses cleanly. Types present: Organization, WebSite, WebPage, Service + Offer + PriceSpecification (home and visa pages), FAQPage (home, visa, every post, every checker), BlogPosting + Person (posts), BreadcrumbList, CollectionPage + ItemList (blog, tags), AboutPage, ContactPage, ProfilePage. Organization address has locality only, no street, although the brand config holds `Abraj Al Mamzar, Al Mamzar, Dubai`.

## Phase 1.5: Migration integrity (light)

Signals: the legacy `/visa/<slug>` to `/uae/visa/<slug>` move, and 35 posts migrated from Travl in August.

| Old URL | GSC impressions (90 d) | Position | Behaviour now |
|---|---|---|---|
| `/visa/usa` | 37 (1 click) | 18.4 | 308 to `/uae/visa/usa` |
| `/visa/canada` | 49 | 90.7 | 308 to `/uae/visa/canada` |
| `/visa/italy-visa` | 40 | 70.5 | 308 |
| `/visa/united-kingdom` | 24 | 81.1 | 308 |
| `/visa/france-visa`, `/visa/spain-visa`, `/visa/schengen` | 15 / 4 / 4 | 74 to 95 | 308 |

The redirects work and the old URLs are decaying as expected. No action needed. No migrated post slug was found returning 404.

## Phase 2: On-page SEO

### Money pages

| URL | Title | H1 | Words | Contextual links out | GSC imp / clicks / pos |
|---|---|---|---|---|---|
| `/` | Schengen, UK, US & Canada Visa Help for UAE Residents | Visa assistance for UAE residents, made simple | 1,247 | 17 | 123 / 21 / 3.8 |
| `/uae` | Visa Services in Dubai for UAE Residents \| VisaWadi | Visa services in Dubai for UAE residents | 220 | 12 | 83 / 2 / 26.9 |
| `/uae/visa/schengen` | Schengen Visa from UAE \| Visa Assistance \| VisaWadi | Schengen Visa Assistance From UAE | 1,766 | 7 | 113 / 2 / 30.0 |
| `/uae/visa/france-visa` | France Visa from UAE \| France-Visas and VFS \| VisaWadi | France Visa from the UAE, Filed Through France-Visas | 1,715 | 7 | 1,650 / 3 / 26.4 |
| `/uae/visa/united-kingdom` | UK Visa from UAE \| Visa Assistance \| VisaWadi | UK Visa from UAE — Expert Guidance, No Guesswork | 1,566 | 5 | 1,482 / 3 / 48.2 |
| `/uae/visa/saudi-arabia` | Saudi Tourist eVisa for UAE Residents \| VisaWadi | Saudi Tourist Visa for UAE Residents | 1,560 | **2** | 854 / 7 / 26.6 |
| `/uae/visa/canada` | Canada Visa from UAE \| TRV Visa Assistance \| VisaWadi | Canada Visa from UAE — Strong Applications, Faster Decisions | 1,644 | 4 | 678 / 2 / 37.4 |
| `/uae/visa/italy-visa` | Italy Visa from UAE \| VFS Booking and Documents \| VisaWadi | Italy Visa from the UAE, Prepared for the Counter | 1,712 | 7 | 623 / 1 / 20.0 |
| `/uae/visa/greece-visa` | Greece Visa from UAE \| VFS Wafi Booking \| VisaWadi | Greece Visa from the UAE, Filed at Wafi | 1,689 | 7 | 591 / 2 / 23.3 |
| `/uae/visa/germany-visa` | Germany Visa from UAE \| VIDEX and VFS Booking \| VisaWadi | Germany Visa from the UAE, Decided in Dubai | 1,709 | 7 | 505 / 0 / 22.6 |
| `/uae/visa/spain-visa` | Spain Visa from UAE \| BLS Account and Annex A \| VisaWadi | Spain Visa from the UAE, Filed Through BLS | 1,732 | 7 | 266 / 2 / 22.9 |
| `/uae/visa/usa` | US Visa from UAE \| B1/B2 Visa Assistance \| VisaWadi | US Visa from UAE — Interview Preparation That Gets Approvals | 1,630 | 5 | 138 / 1 / 24.7 |

Issues:

- **Em dashes in three H1s** (UK, US, Canada), against house style. The Schengen-family H1s already use the comma pattern.
- **"Interview Preparation That Gets Approvals"** is an outcome claim nothing on the page substantiates. It is the kind of line that hurts both trust and AI citation. Replace it.
- `/uae` is 220 words and is the hub every "Visa assistance" offer card points to. It ranks at 26.9 for its own impressions.
- The homepage title has no brand suffix (it sets `title` directly, bypassing the template). Fine for SEO, but branded SERPs show no "VisaWadi" in the title.
- Homepage description says "Schengen, UK, US and Canada visas from AED 299". UK starts at 699, US at 799, Canada at 699. Read literally it is true ("from"), but a UK reader who clicks through will see 699. Say "Schengen from AED 299".

### Blog posts (top 12 by GSC impressions)

| Post | Imp | Clicks | Pos | Title (rendered) | Len | Note |
|---|---|---|---|---|---|---|
| schengen-visa-fees-in-2026-... | 11,577 | 154 | 3.9 | Schengen Visa Cost from UAE 2026: EUR 90 + VFS Charges \| VisaWadi | 65 | CTR 1.3% at position 3.9 |
| us-visa-appointment-wait-times-dubai | 6,249 | 58 | 8.3 | US Visa Wait Times in Dubai and Abu Dhabi **2024** \| VisaWadi | 57 | **stale year, live** |
| driving-to-saudi-arabia-from-uae-visa-rules | 4,925 | 92 | 5.1 | Driving to Saudi Arabia from the UAE: Visa and Border Rules \| VisaWadi | 70 | truncates |
| saudi-tourist-visa-length-of-stay | 4,605 | 60 | 5.2 | How Long Can You Stay in Saudi Arabia on a Tourist Visa? \| VisaWadi | 67 | |
| pnr-codes-explained-... | 4,352 | 31 | 6.8 | What Is a PNR Code and How Do Visa Officers Verify It? \| VisaWadi | 65 | |
| saudi-evisa-documents-from-uae | 3,492 | 49 | 9.0 | Saudi eVisa Documents for UAE Residents: Full Checklist \| VisaWadi | 66 | |
| spain-visa-appointment-dubai-book-through | 3,440 | 23 | 10.3 | Spain Visa Appointment in Dubai: How to Book Through BLS \| VisaWadi | 67 | misses "bls spain dubai" phrasing |
| france-visa-appointment-vfs-global-dubai | 3,358 | 13 | 10.8 | France Visa Appointment at VFS Global Dubai: How to Book \| VisaWadi | 67 | misses "vfs france dubai" phrasing |
| schengen-visa-bank-statement-... | 3,260 | 24 | 5.8 | Schengen Bank Statement: 3 Months and Balance \| VisaWadi | 56 | |
| us-visa-photo-requirements-exact-specs | 2,971 | 11 | 8.0 | US Visa Photo Requirements: Exact Specs and Rejections \| VisaWadi | 65 | |
| uk-visitor-visa-sponsorship-letter-include | 2,369 | 26 | 11.3 | UK Visitor Visa Sponsorship Letter: What to Include \| VisaWadi | 62 | |
| canada-visa-biometrics-uae | 2,219 | 8 | 6.2 | Canada Visa Biometrics in the UAE: Where and When \| VisaWadi | 60 | |

Collection-level: 66 of 83 post titles exceed 60 characters once the `| VisaWadi` suffix is added. All 83 have a custom meta title and description, none duplicated. No description over 160. All post images have alt text; 87 images on static pages and 160 on tag pages render without alt (card thumbnails), worth fixing for accessibility rather than rankings.

## Phase 3: Content and blog

### Collection

| Measure | Value |
|---|---|
| Published posts | 83 (all one author, Ammar Afridi) |
| Publishing by month | Apr 4, May 5, Jun 3, Jul 12, Aug 13, Sep 25, Oct 21, **Nov 0** |
| Last published | 21 Oct 2026 |
| Posts with quick answer | 83 / 83 (41 to 73 words on the top posts) |
| Posts with FAQ block and FAQPage schema | 83 / 83 |
| Posts updated more than 7 days after publishing | 35 |
| Posts linking to a VisaWadi visa page | 76 / 83 |
| Posts containing em dashes | 24 (heaviest: dummy-ticket-vs-real-flight-booking 24, south-korea-visa 18, india-visa 10) |

### Factual consistency (checked across all 83 posts)

| Fact | Result |
|---|---|
| Schengen visa fee | EUR 90 adult, EUR 45 child in every mention (26 posts). AED equivalent AED 385 in every mention (22). Consistent. |
| VisaWadi prices quoted in posts | Schengen family "from AED 299", UK/Canada "from AED 699", Saudi "AED 700" in every instance found. Match the API. |
| Dummy Ticket 365 pricing | USD only. No dirham pricing found. Correct per house rules. |
| Travl itinerary links | No links found, which is correct per house rules. But 6 posts still recommend "Travl's travel itinerary generator" for USD 13 in plain text: `dummy-ticket-providers-compared-what-to-look-for-before-you-buy`, `what-to-do-if-your-schengen-visa-is-delayed-past-your-travel-date`, `are-dummy-tickets-legal-what-uae-visa-applicants-should-know`, `dummy-ticket-vs-real-flight-booking-which-one-does-your-visa-need`, `what-is-a-dummy-ticket-and-when-do-you-need-one`, `schengen-visa-for-first-time-applicants-how-to-prove-strong-ties-to-the-uae`. Every Schengen package already includes the itinerary. |
| `visawadi.ae` | None found. |
| "2025" references | 9 posts, all dated regulatory events ("since 1 October 2025") or cited sources. Not stale. |
| **Schengen package inclusions** | **Contradicted.** See below. |

### The package-inclusion contradiction

Every Schengen-family package, Basic at AED 299 included, contains a dummy return flight, a hotel reservation, 9 days of travel insurance and a day-by-day itinerary (`/api/visas`).

Of 34 Schengen-family posts (Schengen, France, Germany, Italy, Spain, Greece, Netherlands, Switzerland, VFS, BLS), 33 link to both Dummy Ticket 365 and Travl. Only 12 say anywhere that VisaWadi's package includes any of those items. The other 21 present them as separate purchases in their cost tables, for example in `schengen-visa-travel-insurance-requirements-minimum`:

| Item | Cost | Paid to |
|---|---|---|
| Schengen visa application assistance | From AED 299 | VisaWadi |
| Schengen travel insurance | From AED 30 | Travl |
| Flight reservation / dummy ticket | From USD 13 | ... |

A reader adds these up and concludes the VisaWadi route costs more and covers less than it does. The 21 posts:

`applying-schengen-visa-salary-certificate`, `spain-visa-refusal-reasons-reapply`, `schengen-visa-salary-requirements-much-enough`, `schengen-visa-new-job-applying-probation`, `spain-visa-appointment-dubai-book-through`, `schengen-visa-freelancers-business-owners-uae`, `italy-visa-appointment-dubai-booking-through`, `germany-visa-appointment-booking-uae`, `france-visa-appointment-vfs-global-dubai`, `schengen-visa-travel-insurance-requirements-minimum`, `spain-visa-uae-bls-international-process`, `greece-visa-from-uae-how-to-apply-and-what-to-expect`, `italy-visa-from-uae-requirements-and-application-process`, `germany-visa-from-uae-step-by-step-application-guide`, `proof-of-onward-travel-for-schengen-visa-why-dummy-tickets-work`, `proof-of-accommodation-for-schengen-visa-what-uae-applicants-need`, `bls-international-uae-schengen-visa-application-guide`, `schengen-visa-interview-questions-how-to-prepare-from-the-uae`, `single-entry-vs-multiple-entry-schengen-visa-which-one-should-you-get`, `schengen-visa-rejection-top-10-reasons-and-how-to-avoid-them`, `schengen-visa-documents-checklist-for-uae-residents`.

The Travl and Dummy Ticket 365 links are intentional per the app's `CLAUDE.md` and should stay. The fix is to put the inclusion first and the sister brands second (copy in the fix list).

The UK, US and Canada families are correctly different: their packages offer guidance on the flight reservation, and the posts do not need this change.

## Phase 4: AEO / GEO

| Signal | State |
|---|---|
| Answer-first structure | Yes. Every post opens with a 40 to 75 word quick answer under the H1; the top post's answer leads with "EUR 90 for adults, roughly AED 385". |
| Question headings and FAQ | Yes, on every post and visa page, with FAQPage schema that matches visible content. |
| Primary-source citations inline | Yes. Posts cite GOV.UK, State Department, IRCC, EEAS, VFS pages by name and link. |
| Entity clarity | Weak. `/about` is 187 words. Organization schema has no street address although the config has one. One author with a ProfilePage that GSC crawled and did not index. |
| Money pages quotable | Partly. Visa pages have FAQs and a cost breakdown, but their H1 taglines ("No Guesswork", "Gets Approvals") are marketing lines an AI answer will not lift. |
| AI crawler access | Open. No `llms.txt` (404). Optional, low value on its own. |
| Branded demand | None visible. Zero queries containing "visawadi" in the top 1,000. AI systems recommending a provider will lean on third-party mentions (Trustpilot, directories) the site cannot provide by itself. |

The schengen-fees post sits at position 2.7 for "schengen visa fee" (438 imp) with 2.7% CTR and 2.8 for "schengen visa cost" (415 imp) with 1.9%. GSC's own banner points to AI features on these queries. A low CTR at position 3 on a fact query is consistent with the answer being consumed in an AI Overview or snippet, but this audit could not observe the SERP, so that is a hypothesis, not a finding. If it holds, this post is already being used as a source; the job is to make the VisaWadi package the obvious next step from it (fix 1).

## Phase 5: Internal linking

Inbound contextual links (from `<main>` only, footer and header excluded):

| Target | Linking pages | Of which posts |
|---|---|---|
| `/uae/visa/schengen` | 61 | 34 |
| `/uae` | 46 | 33 |
| `/uae/visa/usa` | 16 | 13 |
| `/uae/visa/united-kingdom` | 14 | 11 |
| `/uae/visa/saudi-arabia` | 14 | 11 |
| `/uae/visa/canada` | 11 | 8 |
| `/uae/visa/spain-visa` | 8 | 6 |
| `/uae/visa/germany-visa` | 6 | 3 |
| `/uae/visa/france-visa` | 5 | 3 |
| `/uae/visa/italy-visa` | 5 | 3 |
| `/uae/visa/greece-visa` | 3 | 1 |

Problems:

1. **Saudi page links out to nothing but `/` and `/uae`.** Saudi posts are the second-largest traffic cluster (driving-to-saudi 92 clicks, length-of-stay 60, documents 49, processing-time 36, entry-requirements 27, plus umrah, refused-reasons, profession-rules, do-gcc-residents). The page does not return the favour.
2. **`/uae/visa/usa` links to the Schengen bank-statement guide** as one of its three guides.
3. **`src/config/blogOffers.js`** maps the `greece` token to `/uae/visa/schengen` although `/uae/visa/greece-visa` exists, and has no `saudi` token, so Saudi posts' offer card goes to the generic `/uae`.
4. France, Germany, Italy and Greece pages each get three or fewer post links, while their appointment posts carry 2,000 to 3,400 impressions each.
5. `/blog/schengen-visa-interview-questions-how-to-prepare-from-the-uae` has zero inbound contextual links and is in "Crawled, not indexed". Five more posts have one inbound link; two of those (`schengen-visa-for-first-time-applicants-...`, and the interview post) are in the not-indexed list.

## Phase 6: GSC opportunities

Totals, 90 days: 969 clicks, 94.2k impressions, CTR 1.0%, average position 9.4. UAE 577 clicks / 55.5k impressions; Saudi Arabia 60 / 3.9k; India 42 / 5.0k.

Weekly trend (clicks / impressions): 30 Aug 1 / 137, 13 Sep 18 / 1,216, 27 Sep 56 / 7,409, 25 Oct 76 / 7,388, 15 Nov 80 / 9,480, 22 Nov 175 / 14,801, 29 Nov 171 / 16,463. Growth roughly doubled in the last two weeks.

Query clusters (top 1,000 queries, which account for about 20k of the 94k impressions; the rest is anonymised long tail):

| Cluster | Queries | Impressions | Clicks | Weighted pos | Reading |
|---|---|---|---|---|---|
| VFS / BLS / appointment centres | 293 | 6,886 | 23 | 11.9 | Largest pool. Page-two navigational queries; title phrasing does not match ("vfs france dubai", "bls spain dubai", "vfs italy appointment dubai"). |
| Schengen cost | 80 | 3,054 | 51 | 3.7 | Won. CTR is the limit, not rank. |
| Dummy ticket / PNR | 59 | 1,811 | 9 | 8.7 | Sister brand's product. Keep as informational, route via the Schengen inclusion. |
| Saudi | 73 | 1,578 | 15 | 21.9 | Posts rank 5 to 9; the product page ranks 26.6. |
| UK | 62 | 1,320 | 3 | 49.9 | "uk visa" 292 imp at 38.1; money page at 48.2. Not winnable short term. |
| France / Germany / Italy / Spain (non-VFS) | 103 | 1,516 | 4 | 40 to 53 | Product pages are on page 3 to 5. |
| US | 57 | 859 | 2 | 11.7 | |
| Greece | 15 | 492 | 0 | 23.4 | "greece visa for uae residents" at 30.7. |

Note: the page table sums to 114k impressions against a 94.2k total because GSC aggregates by page and by property differently. It also lists 178 `/blog/...` URLs against 83 published posts; GSC counts URL variants (fragments, tag pages, query strings) separately. The full page list could not be exported in this run, so whether any of those are removed post slugs was not verified.

---

## Fix list

| # | Issue | Scope | Category | Impact | Effort | Serves | Fix summary |
|---|---|---|---|---|---|---|---|
| 1 | Schengen posts present included items as extra costs | 21 posts | Content, credibility | High | Medium | Conversion, AI trust | Replace cost-table rows and add an inclusion line (copy A) |
| 2 | "2024" in a live 2026 title | `us-visa-appointment-wait-times-dubai` (6,249 imp) | On-page, credibility | High | Low | CTR | New meta title (copy B) |
| 3 | Saudi product page links to no guides | `/uae/visa/saudi-arabia` | Internal linking | High | Low | Rankings, conversion | Add the ten Saudi posts as related guides |
| 4 | Appointment-post titles miss head-query phrasing | France, Spain, Italy and Germany appointment posts | On-page | High | Low | CTR, rankings | Retitle (copy C) |
| 5 | 27 near-duplicate checker pages | `/visa-check/<schengen member>` | Technical | Medium | Low | Crawl, quality | `noindex, follow` and drop from sitemap, or add per-country centre, fee and processing content |
| 6 | Em dashes and unbacked outcome claim in H1s | UK, US, Canada visa pages | On-page, credibility | Medium | Low | Trust, AI citation | New H1s (copy D) |
| 7 | Offer cards route Greece and Saudi posts to the wrong page | `src/config/blogOffers.js` | Internal linking | Medium | Low | Conversion | Add `greece` entry before `schengen`; add `saudi` token |
| 8 | US page links a Schengen guide | `/uae/visa/usa` | Internal linking | Medium | Low | Relevance | Swap for `us-visa-appointment-wait-times-dubai` or `ds-160-form-mistakes-delay-us-visa` |
| 9 | Thin entity page | `/about` (187 words), Organization schema | AEO/GEO, E-E-A-T | Medium | Medium | AI trust, conversion | Expand About; add street address to schema (copy E) |
| 10 | Post titles truncate | 66 posts | On-page | Medium | Medium | CTR | Keep `metaTitle` to 50 characters so the suffix fits; start with the top 10 table above |
| 11 | Publishing stopped | Blog | Content | Medium | Ongoing | Rankings | Resume; prioritise Saudi (strongest cluster) and VFS/BLS centre posts for Italy, Germany, Greece |
| 12 | Weak links into France/Germany/Italy/Greece pages | 4 product pages | Internal linking | Medium | Low | Rankings | Link each country's appointment post to its product page in the first screen, and back |
| 13 | Homepage description overstates the floor price for UK/US/Canada | `/` | On-page | Low | Low | Conversion | "Schengen visas from AED 299, UK, US and Canada from AED 699. ..." |
| 14 | `/uae` hub is 220 words | `/uae` | On-page | Low | Medium | Rankings | Add a short comparison of the ten visas (price from, processing, centre) |
| 15 | Legacy 404s with obvious targets | `/terms`, `/privacy` | Technical | Low | Low | Crawl hygiene | 308 to `/terms-and-conditions`, `/privacy-policy` in `next.config.mjs` |
| 16 | Em dashes in post bodies | 24 posts | House style | Low | Medium | Brand | Replace with commas or colons |
| 17 | Card images without alt | home, tags, static pages | Accessibility | Low | Low | a11y | Pass post title as alt in `PostCard` |
| 18 | Redundant apex sitemap submission | GSC | Technical | Low | Low | Hygiene | Remove `https://visawadi.com/sitemap.xml` from GSC |
| 19 | Schema `legalName` is "City Tours LLC"; brand config says "TRAVL Technologies"; Terms and Privacy name no entity | `src/config/contact.js`, every page's Organization node | Legal, AI trust | Medium | Low once decided | AI trust, conversion | Decide which entity trades as VisaWadi, then use that name in `LEGAL_NAME`, the brand config, Terms and Privacy. The 08-09 audit noted the City Tours LLC licence expired 17/05/2026; that was not re-verified here |
| 20 | 6 posts recommend Travl's USD 13 itinerary generator | 6 posts listed in Phase 3 | Content, conversion | Medium | Low | Conversion | Replace with: "Every VisaWadi Schengen package includes a day-by-day itinerary formatted for the embassy." |
| 21 | Empty tag page in the sitemap | `/blog/tags/travel-insurance` (45 words, 0 posts) | Technical | Low | Low | Crawl hygiene | Delete the tag, or filter tags with no posts out of `sitemap.js` and noindex them |
| 22 | All homepage images lazy, no priority hint | `/` (13 lazy images, 0 `fetchpriority="high"`) | Performance | Low | Low | Rankings | Set `priority` on the hero image. The homepage was not traced in this run, so the LCP cost is unmeasured |

### Copy

**A. Schengen cost tables (21 posts).** Add above the table:

> Every VisaWadi Schengen package, from AED 299, already includes the return flight reservation, a hotel reservation, 9 days of Schengen-compliant travel insurance and a day-by-day itinerary. If you apply with us, the only other costs are the embassy fee and the visa centre charge.

Replace the insurance and flight rows with one row:

| Item | Cost | Paid to |
|---|---|---|
| Flight reservation, hotel reservation, 9 days travel insurance, itinerary | Included | VisaWadi package |

Then, below the table:

> Applying on your own? You can buy Schengen insurance from Travl from AED 30 and a flight reservation from Dummy Ticket 365 from USD 13.

**B. US wait times meta title:** `US Visa Appointment Wait Times in Dubai, 2026` (45 characters, 56 with suffix).

**C. Appointment titles** (meta title, suffix added by template):

| Post | New meta title | Target query (imp, pos) |
|---|---|---|
| france-visa-appointment-vfs-global-dubai | VFS France Dubai: Book a France Visa Appointment | vfs france dubai (614, 9.6) |
| spain-visa-appointment-dubai-book-through | BLS Spain Dubai: Book a Spain Visa Appointment | bls spain dubai (578, 8.0) |
| italy-visa-appointment-dubai-booking-through | VFS Italy Dubai: Book an Italy Visa Appointment | vfs italy appointment dubai (144, 8.9) |
| germany-visa-appointment-booking-uae | Germany Visa Appointment in Dubai: VFS Booking Guide | germany visa appointment dubai (73, 14.5) |

**D. H1s:**

- UK: `UK Visa from the UAE, Prepared Before You Apply`
- US: `US Visa from the UAE, with Interview Preparation`
- Canada: `Canada Visa from the UAE, Filed Through IRCC`

**E. Organization schema** (`apps/visawadi-frontend/src/lib/schema.js`, `address`):

```js
address: {
  streetAddress: 'Abraj Al Mamzar',
  addressLocality: 'Al Mamzar',
  addressRegion: 'Dubai',
  addressCountry: 'AE',
},
```

These values are already in the brand config's `legal.postalAddress`. Confirm the address is the public business address before shipping it.

## Top 10 highest-leverage fixes

1. Fix the package-inclusion contradiction in 21 Schengen posts (copy A).
2. Replace "2024" in the US wait-times title (copy B).
3. Link the ten Saudi posts from `/uae/visa/saudi-arabia`.
4. Retitle the four VFS/BLS appointment posts (copy C).
5. Noindex or differentiate the 27 Schengen-member checker pages.
6. New H1s for UK, US and Canada (copy D).
7. Fix Greece and Saudi routing in `blogOffers.js`.
8. Swap the Schengen guide on `/uae/visa/usa` for a US guide.
9. Expand `/about` and add the street address to Organization schema.
10. Trim meta titles to 50 characters on the ten highest-impression posts.

---

## Comparison with the 08-09-2026 audit

Previous report: `docs/audits/VisaWadi-SEO_AUDIT-08-09-2026.md` (commit `73c0470`, GSC export covering about four weeks).

### Method differences

| | 08-09-2026 | 01-12-2026 |
|---|---|---|
| Real browser | No (DevTools MCP failed). Performance scored on proxies | Yes. Lighthouse and a mobile trace on one page |
| GSC | CSV export, about 4 weeks of data | Read live from Search Console, 90 days |
| Buckets and weights | Six buckets including Migration Integrity (15%) | Five buckets; migration checked lightly, not scored |
| Sitemap URLs | 73 | 152 |
| Published posts | 40 | 83 |

The overall scores are not directly comparable because the weights changed. Re-weighting the previous sub-scores with today's weights (dropping Migration Integrity) gives **67**, against **71** today.

### Scores side by side

| Bucket | 08-09 | 01-12 | Change |
|---|---|---|---|
| Technical SEO | 78 | 80 | +2 |
| On-page SEO | 72 | 70 | -2 |
| Content and Blog | 62 | 72 | +10 |
| AEO / GEO | 58 | 70 | +12 |
| Internal Linking | 60 | 60 | 0 |
| Migration Integrity | 71 | not scored | |
| Overall, previous weights | 68 | | |
| Overall, today's weights | 67 | 71 | +4 |

On-page dipped because the post count doubled and the new posts brought the title-length and em-dash problems with them, and because the "2024" title appeared. Internal linking stayed flat: the footer gaps were fixed, but money pages still barely link out to guides.

### Search Console, then and now

| Metric | 08-09 (about 4 weeks) | 01-12 (90 days) |
|---|---|---|
| Clicks | 25 | 969 |
| Impressions | 7,481 | 94,200 |
| Latest weekly clicks | not comparable | 171 to 175 |
| `/blog/schengen-visa-fees-...` | 22 striking-distance fee queries, about 2 clicks | 154 clicks, 11,577 impressions, position 3.9 |
| `/visa/france-visa` (legacy) | 226 impressions | 15 impressions, position 83.6 |
| `/visa/canada` (legacy) | 190 impressions | 49 impressions, position 90.7 |
| `/about` | position 3.77, CTR 7.69% | 23 impressions, 1 click, position 3.5 |

The fee-post rewrite (previous fix #4) is the clearest win: it went from a near-zero-click page to the site's top traffic page. The legacy `/visa/*` URLs are dropping out as expected now that internal links point to the canonicals (previous fix #7).

### Status of the 39 previous fixes

Verified against the live site, the local crawl and the API on 01-12-2026.

| # | Previous issue | Status | Evidence now |
|---|---|---|---|
| 1 | `/about` and Terms said VisaWadi does not sell what the packages include | **Fixed** | Both now say the items are arranged on the customer's behalf and not sold standalone |
| 2 | EUR 90 quoted as AED 350 / 355-370 / 360 / 385 | **Fixed** | AED 385 in all 22 instances; no other figure |
| 3 | Spain post quoted EUR 80 / EUR 40 | **Fixed** | EUR 80 appears only as the pre-June 2024 rate, explicitly labelled |
| 4 | Fee post title and H2s | **Fixed** | Title leads with "EUR 90"; page now earns 154 clicks |
| 5 | Unsourced success-rate claim | **Fixed** | Not in any visa record |
| 6 | `servicedSlugs` missing Greece and Saudi | **Fixed** | Both present in `visawadi-backend/src/routes/index.js` |
| 7 | 40 CTAs to legacy `/visa/*` | **Fixed** | 0 posts link to `/visa/*` |
| 8 | No `Offer` schema | **Fixed** | Service + Offer + PriceSpecification on home and all 10 visa pages |
| 9 | 35/40 posts with no official source; no last-checked dates | **Mostly fixed** | 81/83 posts link an official source. Only 3/83 carry a last-checked line |
| 10 | `/contact` insurance copy, empty address, dead Maps link | **Fixed** | None of the three present |
| 11 | 36/40 posts shared one bulk `dateModified` | **Changed** | Largest cluster is now 19 posts on 2026-09-09 and 8 on 2026-09-08, the days the previous fixes were applied, so these are real edits |
| 12 | Checker fully client-rendered | **Fixed, with a new problem** | 35 server-rendered `/visa-check/<iso>` pages now exist. 27 are near-duplicates (fix 5 above) |
| 13 | `/about` had no inbound links | **Fixed** | Linked from the footer |
| 14 | Saudi page missing from footer | **Fixed** | Linked from the footer |
| 15 | Money pages had no contextual links to guides | **Partly fixed** | Schengen-family pages link 5 guides each. Saudi links none; US links a Schengen guide (fixes 3 and 8 above) |
| 16 | Tier names map to several prices | **Open** | "Standard" is still AED 599, 699 or 799; "Concierge" still 699, 2,299, 2,499 or 2,799 |
| 17 | "VisaWadi.ae" anchor text | **Fixed** | No `visawadi.ae` string in any post |
| 18 | 6 money-page titles over 60 characters | **Fixed** | 0 of 10 over 60 |
| 19 | Empty `/blog/tags/us-visa` in sitemap | **Fixed, but recurred** | `us-visa` now has posts. `/blog/tags/travel-insurance` is now the empty one (fix 21 above) |
| 20 | `/` and `/uae` shared title and H1 | **Fixed** | Distinct titles and H1s |
| 21 | No JSON-LD on `/about`, `/contact` | **Fixed** | AboutPage and ContactPage present |
| 22 | Legal entity "City Tours LLC" only in schema; licence expired | **Open** | Still "City Tours LLC" in schema only. The brand config now says "TRAVL Technologies", so there are two names (fix 19 above) |
| 23 | 6 posts promote Travl's itinerary generator | **Open** | Still 6 posts (fix 20 above) |
| 24 | 6 quick answers under 40 words | **Fixed** | None under 40 |
| 25 | Only 4/40 posts used tables | **Fixed** | 57/83 use tables |
| 26 | Vietnam post had zero impressions | **Open** | Now "Crawled, not indexed" in GSC |
| 27 | Money pages bury the answer | **Not re-checked** | |
| 28 | Homepage images all lazy, no priority | **Open** | 13 lazy, 0 `fetchpriority="high"` (fix 22 above) |
| 29 | 17 travel-insurance posts building authority for another domain | **Fixed** | No post carries the insurance tag; one insurance post remains (`schengen-visa-travel-insurance-requirements-minimum`), and it is Schengen-relevant |
| 30 | No apple-touch-icon, favicon, manifest | **Fixed** | All three return 200 |
| 31 | Travl stock images; Travl's `logo.webp` | **Partly fixed** | `public/logo.webp` still exists but nothing in `src` references it. Stock images not re-checked |
| 32 | 347 em dashes across 38 pages, including 3 H1s | **Partly fixed** | 228 in 24 post bodies; the same 3 H1s (UK, US, Canada) unchanged |
| 33 | 6 tag pages with generic titles | **Fixed** | All 13 have hand-written titles |
| 34 | Oversized image `sizes` | **Not re-checked** | |
| 35 | Tag pages emitted `Blog`; h1 to h3 skip | **Fixed** | CollectionPage + ItemList; 13 of 14 listing pages now have an h2 |
| 36 | Uniform checker `lastVerifiedAt` | **Not re-checked** | |
| 37 | Homepage canonical vs sitemap slash | **Fixed** | Both `https://www.visawadi.com` |
| 38 | Hardcoded sitemap `lastmod` | **Fixed** | Static entries omit `lastModified`; tags use newest post date |
| 39 | Ranking for "dummy ticket 365" | **Unchanged, accepted** | "dummy ticket 365" 157 impressions, position 5.5 |

**Tally (39):** 24 fixed (one of them creating a new problem), 4 partly fixed, 5 open, 1 fixed then recurred on a different tag, 1 changed so it is no longer a problem, 1 unchanged and accepted, 3 not re-checked.

### What is new since 08-09

These problems did not exist in September or were not visible yet:

1. The package-inclusion contradiction moved. In September it was `/about` and Terms against the money pages. Those are fixed; now it is 21 blog posts against the money pages (fix 1).
2. "2024" in a title published in September 2026 (fix 2).
3. 27 near-duplicate checker pages, created by fixing previous #12 (fix 5).
4. Saudi became the second-largest traffic cluster, which makes its lack of guide links (fix 3) matter far more than the footer gap did in September.
5. The VFS/BLS appointment cluster (6,886 impressions) did not exist in the September data (fix 4).
6. Publishing stopped after 21 October.

### Correction to the first pass of this report

The first version of this report, written earlier on 01-12-2026, said no Travl itinerary references existed, scored the site 73, and missed the empty insurance tag, the legal-name mismatch and the lazy homepage images. Checking against the previous audit surfaced all three. The scores and fix list above include them.

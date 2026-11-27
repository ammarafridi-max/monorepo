# Picturesk V4 — public page inventory and migration matrix

Written 2026-11-10, against `feature/picturesk-editorial-v4`. Every row was read
from the route file and its data file, not inferred.

## 1. What exists today

Twenty-three public routes, plus nine funnel steps per product and the account
area. They fall into six shapes.

| Shape | Routes | How it is built |
|---|---|---|
| Home | `/` | V4. Shared layer plus `home.css`. **Migrated.** |
| Product | `/ai-headshot-generator`, `/ai-dating-photos` | V4. Shared layer plus `sections/v4/*`. **Migrated (Batch A).** |
| Keyword landing | `/linkedin-headshots`, `/real-estate-agent-headshots`, `/hinge-photos`, `/tinder-photos`, `/bumble-photos`, `/dating-profile-photos-for-men` | legacy `sections/*` driven by `data/pages/<slug>.js` |
| Comparison | `/ai-headshots-vs-photographer`, `/ai-dating-photos-vs-photographer` | same, with `Comparison` in place of `HowItWorks` |
| Supporting | `/faq`, `/contact`, `/privacy`, `/terms`, `/refunds`, `/tools/linkedin-photo-analyzer` | `ContentPage` shell or a landing composition |
| Blog | `/blog`, `/blog/[slug]`, `/blog/tags`, `/blog/tags/[slug]`, `/authors/[slug]` | **shared cross-brand components** from `@travel-suite/frontend-shared` |

Not in scope for a visual redesign: the funnels (`(funnel)/*`), `/login`,
`/signup`, `/verify`, `/account`, `/success`, `/cancel`. They are product
surfaces, and two of them sit on the audit's open security findings.

## 2. The fact that shapes the whole plan

The eight keyword and comparison pages already share one data contract:

```
page.meta      = { title, description, canonical, breadcrumb }
page.sections  = { hero, process | comparison, benefits, useCases, pricing, faq, cta }
```

`landingMetadata(page)` and `landingSchema(page)` build metadata and the
schema.org graph from that contract. Nothing about the contract is tied to the
legacy look. So migrating these pages is **swapping the renderer, not rewriting
the content**: the copy, titles, descriptions, canonicals, FAQ entries,
breadcrumbs, Product schema and internal links all stay exactly as they are.

That is what makes Batch B cheap and low-risk, and it is why the shared V4
section library has to be built to accept this contract rather than a new one.

## 3. Migration matrix

Legend for "V4 components": E = EditorialHero, C = CollectionCards, G = Gallery,
BA = BeforeAfter, B = Benefits, H = HowItWorks, P = Pricing, CMP = ComparisonTable,
T = Testimonials, F = Faq, CTA = ClosingCta, BC = Breadcrumbs, L = RelatedLinks.

| Route | Intent | Sections now | Metadata / schema | V4 components | Must preserve | Batch |
|---|---|---|---|---|---|---|
| `/` | brand + routing to both products | V4 | WebPage, ItemList, FAQPage | done | — | done |
| `/ai-headshot-generator` | "ai headshot generator" | V4 | WebPage + Product $9 + FAQPage | done | — | done |
| `/ai-dating-photos` | "ai dating photos" | V4 | landingSchema, Product $19, root=dating | done | — | done |
| `/linkedin-headshots` | "linkedin headshots" | LandingHero, HowItWorks, Benefits, Showcase, UseCases, Pricing, Faq, cta | landingSchema + BreadcrumbList + FAQPage | E, H, B, G, L, P, F, CTA, BC | the circular-crop angle, 3 related links, 5 page-specific FAQs | B |
| `/real-estate-agent-headshots` | "real estate agent headshots" | same + Showcase | same | same | agent-trust angle | B |
| `/hinge-photos` | "hinge photos" | LandingHero, HowItWorks, Benefits, UseCases, Pricing, Faq, cta | same, dating root | E, H, B, P, F, CTA, BC | app-specific copy; no photography to show | B |
| `/tinder-photos` | "tinder photos" | same | same | same | same | B |
| `/bumble-photos` | "bumble profile pictures" | same | same | same | breadcrumb label differs from the slug | B |
| `/dating-profile-photos-for-men` | "dating profile photos for men" | same | same | same | audience-specific copy | B |
| `/ai-headshots-vs-photographer` | comparison intent | LandingHero, Comparison, Benefits, UseCases, Showcase, Pricing, Faq, cta | same | E, CMP, B, P, F, CTA, BC, L | the price table is the page; link to the cost blog post | C |
| `/ai-dating-photos-vs-photographer` | comparison intent | same, no Showcase | same | same | same | C |
| `/pricing` | "ai headshot pricing" | V4 | landingSchema | done | — | done (B1) |
| `/faq` | long-tail answers | ContentPage + FaqGroups | FAQPage over the full `data/faq.js` | ContentPage shell + F | grouped FAQ, full FAQPage schema | D |
| `/contact` | support | ContentPage + contact card | WebPage | ContentPage shell | mailto, response time, deletion route | D |
| `/tools/linkedin-photo-analyzer` | free tool | custom hero + LinkedInAnalyzer + checks + Faq | WebApplication + FAQPage | E (tool variant) + F | **the analyzer itself: upload, limits, results** | D |
| `/privacy`, `/terms`, `/refunds` | legal | ContentPage + Sections | WebPage | typography shell only | legal text unchanged, verbatim | D |
| `/blog`, `/blog/[slug]`, `/blog/tags`, `/blog/tags/[slug]`, `/authors/[slug]` | content | `@travel-suite/frontend-shared` client pages | Blog, BlogPosting, Breadcrumb | **none** | see constraint below | D |

### Blog constraint

The five blog and author routes render components shared by all seven travel
brands. Brand neutrality is strict in this monorepo, so those components must not
be edited for Picturesk. The only correct lever is
`app/(site)/shared-ui.css`, which already scopes overrides to
`.shared-ui.blogpage`. Batch D restyles the blog by extending that file, and by
nothing else.

## 4. Shared component architecture, as built

```
components/v4/
  Shot.js            the one image primitive (moved up from components/home)
  font.js            the Instrument Serif next/font instance, shared by every V4 page
sections/v4/
  ProductHero.js     eyebrow, h1, lede, one CTA, promises, and either a portrait
                     gallery or a swatch index when no photography exists
  Showcase.js        one person's real set: selfie filmstrip, story, results
  Steps.js           the numbered process (also used by the home page)
  Looks.js           the headshot backdrop catalogue, read from picturesk-shared
  Scenes.js          the dating scene catalogue, typographic, no photographs
  Reasons.js         benefits, hairlines and icons, never a 3-up card grid
  Cases.js           use cases as an index, with the linked ones carrying an arrow
  Rates.js           the full plan ladder, live from picturesk-shared/pricing
  Quotes.js          testimonials, no stars
  Faq.js             native <details>; `split` gives the standalone two-column form
                     (also used by the home page)
  ClosingCta.js      the dark closing card, with or without an image
                     (also used by the home page)
```

No `LandingPage.js` composition helper was built. Each page composes its own
sections in nine or ten lines, which is clearer than a helper with three named
orders, and Batch B can revisit it if the keyword pages really do all want the
same order.

Styling: `app/(site)/v4.css` holds the tokens and every shared rule, scoped to
`.pk-v4`. `home.css` was reduced to the home-only composition (hero, collection
cards, the two layout rows) and its rules were rescoped to `.pk-home .pk-thing`
so they match the shared layer's specificity and win by import order.
`app/globals.css` was not touched.

## 5. Batch A, delivered

Both product pages ship on the shared layer. Metadata, canonical, robots, Open
Graph, Twitter and the whole JSON-LD graph are byte-for-byte identical to before
on both pages, the H1s are unchanged, and the set of internal links is unchanged
(25 on each page, nothing added or removed).

Two content changes, both deliberate:

- `/ai-headshot-generator` gained one H2, "Pick the backdrops you actually need.",
  over the eleven real backdrop plates in `picturesk-shared/catalog`. Its existing
  eight H2s are all preserved; the showcase moved above the process and pricing
  moved below the benefits.
- `/ai-dating-photos` gained one H2, "Twelve scenes. Pick the ones that look like
  your life.", over the twelve real dating scenes. Its existing seven H2s are all
  preserved and in the same order.

## 6. Batch B1, delivered

`/pricing` ships on the shared layer. Title, description, canonical, robots, Open
Graph, Twitter and the whole JSON-LD graph are byte-for-byte identical, the H1 is
unchanged, all five H2s survive in the same order, and the set of internal links
is unchanged at 30.

The two products are told apart by ground, not by a label: headshots on the warm
`#F0E9E1` band, dating on the `#273027` ground already used by the home page's
dating card. Both ladders use the same card shape so the plans line up for
comparison. Every price, count, option limit and queue label is read from
`@travel-suite/picturesk-shared/pricing`; nothing is hardcoded.

Two shared components grew a variant rather than forking: `ProductHero` renders a
single column when given no `shots` or `index`, and `Rates` takes `tone="dark"`.

The three dating testimonials were removed in the same batch. They were added in
the commit that created the dating product, so no customer could have given them.

## 7. What Batch B inherits

The eight keyword and comparison pages can now be migrated by swapping the
renderer: `sections/v4/` already covers hero, steps, benefits, use cases,
pricing, FAQ and closing CTA, and all of them take the existing
`page.sections` contract. What Batch B still needs is `ComparisonTable` for the
two `vs-photographer` pages and visible `Breadcrumbs` to match the
`BreadcrumbList` those pages already emit.

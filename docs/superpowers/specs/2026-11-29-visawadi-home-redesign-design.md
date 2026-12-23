# VisaWadi home page redesign

**Date:** 29 November 2026
**Scope:** `apps/visawadi-frontend`, home page only (`/`).
**Status:** design approved in mockups. Nothing is built yet.

## Why

The owner finds the current home page too basic. The goal is a visual identity that reads as premium and trustworthy for someone about to hand over a passport file. The structure, copy and conversion path are not the problem and stay as they are, apart from the section changes listed below.

On phones the page should feel like an app, not a shrunken website.

## Approved mockups

- Canvas with every round of mockups: https://claude.ai/artifact/NbEzo5xTK3Y5XTyFUyJ6Tt
- Desktop: the frame titled "Home page · Combined".
- Phone: the frames titled "Phone · First screen" and "Phone · Full length".
- Source of both approved frames, with every colour, size and spacing value inline: `docs/superpowers/specs/2026-11-29-visawadi-home-mockups/`. `HomeCombined.dc.html` is desktop, `PhoneHome.dc.html` is phone. These are the reference for exact values. Their `/_blob/...` image addresses only resolve inside the canvas.

Where this document and a mockup disagree, this document wins, because it records decisions made after the mockups.

## Goals

- The home page matches the approved desktop and phone mockups.
- Below the desktop breakpoint it behaves like an app: slim top bar that hides on scroll down and returns on scroll up, a fixed bottom tab bar, sideways swipe rows, grouped list cards, full-width buttons.
- Nothing outside the home page changes appearance.
- No loss of search visibility: same metadata, same structured data, same heading text, same internal links.

## Non-goals

- `/uae`, the visa detail pages, the visa checker pages, the blog, static pages, `/apply`, `/lp` and admin. They keep their current look and their current header and footer. Rolling the new look out to them is a later, separate pass.
- Any change to `packages/frontend-shared` or other shared packages.
- Rewriting copy. Text is reused from the current page except where listed below.
- Backend, emails, analytics events.

## Anti-goals

- The blog changing appearance. Blog article styles read `--color-primary-*` and `--color-accent-*` from `globals.css`. Those ramps must not be edited.
- Any other brand's app being affected.
- A phone field that makes iPhones zoom the page: every input, including the search box inside the checker's dropdowns, is 16px or larger.
- Naming another brand anywhere in the app.

## Constraints

- JavaScript, Next.js App Router, Tailwind v4 configured in CSS. Server components by default; `revalidate = 300` on the page stays.
- No middleware. Redirects live in `next.config.mjs`.
- House rule: no code comments, apart from the narrow exceptions in `CLAUDE.md`.
- No tests cover this app. Verification is lint, build and looking at the page.
- `globals.css` has an unlayered `* { font-family: var(--font-outfit) }` rule that beats Tailwind font utilities. The home page's fonts have to be applied with a selector that outranks it, scoped to `[data-vw-root]`.
- `public/sw.js` serves page navigations network-first, so the new home page reaches online visitors without a version bump. It caches images by path with no expiry, so every new or replaced file in `public/` needs a new filename.
- `HomeShell` is imported by `Providers.js`, which is a client component, so the header, footer and tab bar already run on the client. The page sections under `page.js` are server components and stay that way, apart from the checker, the accordion and the testimonial "Read more".
- The checker fields are not native selects. `FieldSelect` is a custom listbox whose search input is 15px today, which already makes iPhones zoom. Raise it to 16px.
- `redesign.css` opens with a two-line comment about not redefining the primary and accent ramps. That is a real invisible constraint; keep it, cut to one line.
- Remote images are allowed from `res.cloudinary.com` only.

## Approaches considered

1. **Restyle the existing home-only files in place (chosen).** The home page already runs on its own shell (`components/layout/HomeShell.js`, mounted only for `/` by `Providers.js`), its own section components (`components/home/*`), its own primitives (`components/design-system/*`) and its own tokens (`app/redesign.css`). A search confirms nothing else imports them. Changing these files cannot reach another page or brand.
2. **Build a second parallel set of components and switch over.** Safer to compare side by side, but it leaves two home pages in the tree and the old one becomes dead code the moment the switch happens.
3. **Restyle the shared components in `frontend-shared`.** Would carry the look to other pages sooner, but those components are shared with another brand's app and with the blog, which is exactly the blast radius this project avoids.

Approach 1 was chosen because the isolation already exists and nothing is left behind.

## Visual system

All values are in the mockup sources. The essentials:

- **Colour.** Ground `#F5F7FB`, surface `#FFFFFF`, ink `#0B1530`, body text `#4C5874`, nav text `#37435F`, hairline `#D5DDEC`, soft hairline `#E4EAF5`, field border `#8494B8`, accent cobalt `#254B8E` (hover `#182C4E`), tint `#E4EAF5`. On navy surfaces: text `#FFFFFF`, secondary `#C9D3EA` or `#E4EAF5`, accent `#A9C1F5` or `#C4D5FA`. The coral `#F26B4E` appears only inside the logo.
- **Tokens.** `redesign.css` keeps its token names so components keep compiling, and the indigo `--color-brand-*` values are replaced with a cobalt ramp anchored on `#254B8E` at 700. Ink, canvas, line, radius and shadow tokens are updated to the values above. The `--color-primary-*` and `--color-accent-*` ramps in `globals.css` are not touched.
- **Type.** Manrope for everything, weights 400, 500 and 600. Instrument Serif italic for the accent phrase inside a heading ("made simple", "VisaWadi", "questions?") and for the step numerals. Both load through `next/font/google` in `layout.js` as CSS variables and are applied only inside `[data-vw-root]`. The rest of the site keeps Commissioner.
- **Shape.** Cards 28px radius, inner image frames 20 to 24px, fields and phone buttons 16px, desktop buttons and pills fully round, hero and closing banners 36px on desktop and 28px on phone.
- **Type sizes on phone.** Use the sizes in `PhoneHome.dc.html` as they are. They already include the approved reduction of 1px on body text and 2px on headings. Floor of 11px. Form inputs stay at 16px.

## Page structure

Sections in order. Text comes from the current `page.js`, `data/faqs.js` and the API exactly as today unless noted.

1. **Header**
   - Desktop: plain bar on the ground colour, logo left, links right (Destinations, Visa check, How it works, Support, Track application), cobalt pill button "Apply for a visa". Links and targets come from `config/homeNav.js` as today.
   - Phone: 56px white bar, logo left, two icon buttons right: WhatsApp (the WhatsApp logo in `#128C7E`, linking to `WHATSAPP_URL`) and Track application. It slides out of view when the user scrolls down and returns as soon as they scroll up. No menu button; the tab bar and footer carry navigation.
2. **Hero**
   - A photo banner with a navy scrim, heading and lede over it. H1 text unchanged: "Visa assistance for UAE residents, made simple", with "made simple" in the serif accent.
   - Lede: the current lede without its last sentence "Packages from AED 299."
   - No "Packages from AED 299" pill on either layout. The desktop mockup still shows one; leave it out.
   - Desktop: scrim runs left to right, two buttons ("See visa packages", "How it works").
   - Phone: scrim runs top to bottom, one full-width button ("See visa packages").
   - The "Popular:" quick links and the note under the checker are removed.
3. **Visa checker**
   - Same behaviour as today: `VisaCheckerPanel` with `useVisaCheck`, pushing to `/visa-check/<destination>` with the nationality and residence query. Loading and error states keep working.
   - The line "Checked against the issuing authority, not aggregators." is removed on both layouts. The desktop mockup still shows it; leave it out.
   - Desktop: white card overlapping the bottom edge of the hero, title "Do you need a visa?" with "Free to check. No account needed." beside it, three fields and the button in one row.
   - Phone: white card under the hero, title only, the three fields stacked inside one bordered group with small labels inside each field, full-width button, then "Free to check. No account needed."
4. **Trust strip: removed.** `TrustStrip.js` is deleted. `config/trust.js` stays because the visa detail page uses it.
5. **Visas we handle**
   - Title only, no description paragraph. Same six destinations in the same order as today, same links.
   - Desktop: photo tiles with a scrim. Schengen is the wide featured tile with its blurb; the other five show name, timeline pill and "From AED X". Two tiles beside Schengen, three in the second row. "All destinations" link below.
   - Phone: one sideways swipe row with snap. Schengen is slightly wider and keeps a one-line blurb. "See all" link beside the title.
   - Photos are each visa's `heroImageUrl`; price and timeline come from the cheapest package, as today.
6. **How it works**
   - Desktop: centred title and description, three white cards with serif numerals.
   - Phone: one grouped card with three rows and a full-width "Apply for a visa" button at the bottom.
7. **Why UAE residents choose VisaWadi**
   - Copy change, decided by the owner: the reply time is three minutes, matching the FAQ. The second point becomes "Average response time 3 minutes" with the text "Message us during business hours and you will hear back in about three minutes on average. Outside them, within the hour." The mockups still say ten.
   - Desktop: a tall photo on the left; on the right a navy card with the title and intro, and three white cards under it for the three points.
   - Phone: one navy card with the photo on top, then a grouped card with the three points, each with a tick icon.
8. **What our clients say**
   - Same source as today: featured testimonials from the API, up to three.
   - Desktop: left-aligned title; the shortest testimonial set large in a full-width card, the other two in a row below.
   - Phone: a sideways swipe row of three equal cards. Text is cut after eight lines.
   - Star ratings are not shown.
9. **Frequently asked questions**
   - Same eight questions from `homepageFaqs`.
   - Desktop: centred title and description, one white card 860px wide with the accordion, "Read all FAQs" link below.
   - Phone: title shortened to "Questions" with an "All FAQs" link beside it, accordion in a grouped card.
10. **From the blog**
    - Same three latest posts as today.
    - Desktop: three white cards with a 16:9 image, date, read time and title.
    - Phone: one grouped card with three rows: thumbnail left, title and date right. "See all" link beside the title.
11. **Still have questions?**
    - A photo banner with a navy overlay, centred heading, text, and two buttons ("Find your visa", "Chat on WhatsApp", with the existing email fallback when there is no WhatsApp URL).
    - Phone: buttons stacked full width.
12. **Footer**
    - Desktop: logo, description, email and WhatsApp links, three link columns from `FOOTER_COLUMNS`, then a bottom row with copyright and the two legal links.
    - Phone: logo, description, email and WhatsApp as a two-row grouped card, the three link groups plus a Legal group in two columns, copyright.
13. **Tab bar (phone only)**
    - The existing four tabs: Home, Check, Apply, Guides. White, 64px tall, fixed to the bottom, safe-area padding kept.

## What must not change

- `metadata` export, canonical, Open Graph and Twitter values in `page.js`.
- The JSON-LD graph: Organization, WebSite, WebPage, Service with offers, FAQPage. The FAQ text on the page has to keep matching the FAQPage data.
- Every internal link target: `/uae`, `/uae/visa/<slug>`, `/visa-check`, `/blog`, `/blog/<slug>`, `/faq`, `/contact`, `/apply/login`.
- The skip link and the `main` landmark in `HomeShell`.
- The reduced-motion rule in `redesign.css`. The hide-on-scroll bar must obey it.
- Analytics and the WhatsApp click reporting already wired into shared components.

## Decisions made by the designer, open to correction

- **Breakpoint.** App layout (top bar, tab bar, swipe rows, grouped cards) below 768px. Desktop layout from 768px, wrapping as the mockup does. The tab bar is currently shown below 1024px; it moves to below 768px to match.
- **Hero and closing photos are static files** in `public/`, not CMS images, so a CMS edit cannot change the first thing visitors see and the hero can be sized and prioritised for loading. The hero uses the Schengen landscape and the closing banner the London night photo, both already used on the live site. The builder downloads them once from the brand's own Cloudinary account, at about 2400px wide, and saves them under new filenames:
  - Hero: `https://res.cloudinary.com/dbwnuaiyj/image/upload/v1786312789/visawadi/visa/69f8943eebe7d1076791b29c/uvcmd4xdbxz7rqg3hitg.png`
  - Closing banner: `https://res.cloudinary.com/dbwnuaiyj/image/upload/v1786312791/visawadi/visa/69f8943eebe7d1076791b29d/m6z7xtuviu2ldffl5vau.png`
  - The "why" photo is the existing `public/happy-traveler1.webp`, used as it is.
- **WhatsApp clicks keep being reported on phones.** Today only the floating button reports a WhatsApp click. Because that button is hidden on phones, the top-bar WhatsApp icon and the closing banner's WhatsApp button call the same existing `reportWhatsappClick`. No new event is added.
- **Footer social links stay.** The mockups left them out by oversight. They sit under the email and WhatsApp links on both layouts.
- **The FAQ heading keeps its full text in the page.** One H2 reading "Frequently asked questions" at every width; on phones the words "Frequently asked" are hidden visually and the remaining word is capitalised, so it shows as "Questions".
- **The "why" section's short description is dropped** ("A Dubai-based team that does visa applications, and only visa applications."), as in the mockups. Its three point titles go to sentence case.
- **Hero image loads first.** `next/image` with `priority` and correct `sizes`; every other image lazy.
- **Floating WhatsApp button is hidden below 768px on the home page**, since WhatsApp is now in the top bar and the closing banner. It stays on desktop.
- **Long testimonials on phone get a "Read more" control** that expands the card in place.
- **Heading case** changes to sentence case ("Visas we handle", "How it works"), matching the mockups.
- **Swipe rows are plain CSS** (overflow scroll with snap). No carousel library, no arrows or dots.
- **The hide-on-scroll bar is a small client component.** Everything else stays a server component apart from the checker and the FAQ accordion, which already are.
- **Unused pieces are deleted**, not left behind: `TrustStrip.js`, the hero's quick links, and any design-system helper that ends up with no caller.

## Decided by the owner on 29 November 2026

1. Reply time is three minutes everywhere.
2. The "Packages from AED 299" pill is removed from the hero on desktop as well as phone.
3. The line "Checked against the issuing authority, not aggregators." is removed from the checker on desktop as well as phone.

## Left to the builder

- How the cobalt ramp steps other than 700 are derived.
- Component boundaries inside `components/home` and `components/design-system`, and whether phone and desktop variants of a section are one component with responsive classes or two.
- File names for the new static photos.
- The exact scroll thresholds for the hide-on-scroll bar.

## Verification

- `pnpm turbo lint --filter=visawadi-frontend` and `pnpm turbo build --filter=visawadi-frontend`.
- Look at `/` at 390, 768 and 1440px wide against the mockups, including the checker submitting, the accordion, both swipe rows and the bar hiding and returning.
- Look at `/uae`, one visa detail page and one blog post to confirm they are unchanged.
- Compare the page's rendered JSON-LD and `<head>` before and after.
- Starting a dev server needs the owner's go-ahead each time.

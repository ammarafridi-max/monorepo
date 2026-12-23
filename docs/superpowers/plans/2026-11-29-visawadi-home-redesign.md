# VisaWadi Home Page Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the VisaWadi home page (`/`) to the approved light-cobalt design, with an app-like layout below 768px.

**Architecture:** Every change stays inside the files only the home page uses: `src/app/page.js`, `src/app/redesign.css`, `src/components/home/*`, `src/components/layout/Home*`, `src/components/design-system/*`, `src/config/homeNav.js`, plus font loading in `src/app/layout.js` and two new photos in `public/`. Sections stay server components; client code is limited to the header, tab bar, checker, accordion, WhatsApp link and testimonial expander.

**Tech Stack:** Next.js 16 App Router, React 19, JavaScript (no TypeScript), Tailwind v4 configured in CSS, `next/font/google`, `next/image`, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-11-29-visawadi-home-redesign-design.md`. Exact colours, sizes and spacing are in `docs/superpowers/specs/2026-11-29-visawadi-home-mockups/HomeCombined.dc.html` (desktop) and `PhoneHome.dc.html` (phone). Read the spec first. Where the spec and a mockup disagree, the spec wins.

All paths below are relative to `apps/visawadi-frontend/` unless they start with `packages/` or `docs/`.

## Global Constraints

- Do not commit, push or deploy. The owner reviews the diff at the end.
- Do not start a dev server, watcher or `next start` without the owner's go-ahead in that turn.
- Write no code comments. The one allowed exception is the single-line constraint comment at the top of `redesign.css`.
- Do not edit anything under `packages/`.
- Do not edit `--color-primary-*` or `--color-accent-*` in `src/app/globals.css`, or the `.blog_post` block.
- Do not name any other brand anywhere.
- No new dependencies.
- No middleware file.
- In `src/app/page.js`, the `metadata` export, `revalidate`, and the whole `buildGraph([...])` block stay byte-for-byte unchanged.
- Internal link targets stay: `/uae`, `/uae/visa/<slug>`, `/visa-check`, `/blog`, `/blog/<slug>`, `/faq`, `/contact`, `/apply/login`.
- Layout breakpoint is Tailwind `md` (768px): app layout below, desktop layout from `md` up.
- Every form input is 16px or larger.
- New files in `public/` get new filenames; never overwrite an existing public file.
- There are no tests for this app and none are added. Each task is verified by the commands and checks it lists.

**Standard check**, run at the end of every task from the repo root:

```bash
pnpm turbo lint --filter=visawadi-frontend
pnpm turbo build --filter=visawadi-frontend
```

Expected: both exit 0 with no new warnings. A build failure caused by the backend being unreachable at build time is not a pass; report it.

## Review Focus

Conditions the spec implies that the standard check cannot catch. Each is assigned to a task below.

1. The visas API returns nothing, or fewer than six visas: the destinations section still lays out cleanly, and renders nothing at all when the list is empty. (Task 5)
2. A visa has no `heroImageUrl` or no packages: its tile shows the navy ground with the name, and omits the price or timeline it does not have. (Task 5)
3. Zero, one or two featured testimonials: zero hides the section; one shows only the large card; two shows the large card and one below. (Task 7)
4. `WHATSAPP_URL` is empty: the top-bar WhatsApp icon is not rendered, and the closing banner shows the email fallback. (Tasks 3 and 8)
5. The visitor has reduced motion turned on, or JavaScript has not loaded: the phone top bar stays visible and does not animate. (Task 3)

---

### Task 1: Tokens, fonts and primitives

**Files:**
- Modify: `src/app/layout.js`
- Modify: `src/app/redesign.css`
- Modify: `src/components/design-system/Shell.js`
- Modify: `src/components/design-system/Button.js`
- Modify: `src/components/design-system/FieldSelect.js:183,212`

**Interfaces:**
- Produces: CSS variables `--font-home` (Manrope) and `--font-home-serif` (Instrument Serif italic) on `<html>`; utility class `vw-serif` (serif italic accent, weight 400); Tailwind tokens listed in step 2; `Shell`, `Section`, `SectionHeading`, `Button` keep their current export names and props.

- [ ] **Step 1: Load the two fonts in `src/app/layout.js`.** Add `Manrope` (weights 400, 500, 600, `variable: "--font-home"`) and `Instrument_Serif` (weight 400, style `italic`, `variable: "--font-home-serif"`), both `subsets: ["latin"]`, `display: "swap"`. Add both variables to the `<html>` class list next to the existing ones. Leave Commissioner, IBM Plex Mono and Geist Mono as they are.

- [ ] **Step 2: Replace the token values in `src/app/redesign.css`.** Keep every token name. New values:

| Token | Value |
|---|---|
| `--color-brand-50` | `#F3F5FA` |
| `--color-brand-100` | `#E4EAF5` |
| `--color-brand-200` | `#C4D5FA` |
| `--color-brand-300` | `#A9C1F5` |
| `--color-brand-400` | `#8494B8` |
| `--color-brand-500` | `#3B66B5` |
| `--color-brand-600` | `#254B8E` |
| `--color-brand-700` | `#254B8E` |
| `--color-brand-800` | `#182C4E` |
| `--color-brand-900` | `#0B1530` |
| `--color-ink` | `#0B1530` |
| `--color-ink-body` | `#4C5874` |
| `--color-ink-soft` | `#37435F` |
| `--color-ink-faint` | `#4C5874` |
| `--color-canvas` | `#F5F7FB` |
| `--color-surface` | `#FFFFFF` |
| `--color-line` | `#D5DDEC` |
| `--color-line-soft` | `#E4EAF5` |
| `--radius-field` | `16px` |
| `--radius-card` | `28px` |
| `--radius-panel` | `36px` |

Add `--color-navy: #0B1530`, `--color-navy-raised: #14213F`, `--color-navy-line: #2A3A63`, `--color-on-navy: #C9D3EA`, `--color-whatsapp: #128C7E`. Leave the `--text-*`, shadow, positive and notice tokens in place; later tasks stop using the ones they do not need and Task 9 removes any that end up unused.

- [ ] **Step 3: Scope the fonts to the home page in `redesign.css`.** Under the existing `[data-vw-root]` rule add an unlayered rule that outranks the global `*` font rule:

```css
[data-vw-root],
[data-vw-root] * {
  font-family: var(--font-home), ui-sans-serif, system-ui, sans-serif;
}

[data-vw-root] .vw-serif {
  font-family: var(--font-home-serif), Georgia, serif;
  font-style: italic;
  font-weight: 400;
  letter-spacing: -0.015em;
}
```

Change `[data-vw-root]` background to `var(--color-canvas)`. Cut the two-line header comment to one line stating only that the primary and accent ramps must not be redefined here.

- [ ] **Step 4: Update `Shell.js`.** `Shell` max width becomes 1200px with 24px side padding from `md` and 12px below it; add a `wide` boolean prop for the 1344px hero and closing banners. `Section` vertical padding becomes 120px top from `md` and 40px below it, with no bottom padding and no background tone by default. `SectionHeading` renders title at 24px/600 below `md` and `clamp(32px, 3.8vw, 52px)`/500 from `md`, sentence case as passed, tracking `-0.035em`; drop the `eyebrow` prop.

- [ ] **Step 5: Update `Button.js`.** Variants: `primary` (navy `#0B1530` ground, white text), `brand` (cobalt ground, white text), `light` (white ground, navy text), `outline` (transparent, 1px `#8494B8` border, navy text), `outline-light` (transparent, 1px white border, white text). Shape: 16px radius and full width below `md`; fully round and auto width from `md`. Height 52px below `md`, 56px from `md`. Keep the existing `href`, `size`, `className` props and focus ring.

- [ ] **Step 6: Raise `FieldSelect` text to 16px.** At lines 183 and 212 replace `text-[0.9375rem]` with `text-base`.

- [ ] **Step 7: Run the standard check.** Expected: both pass. The page still renders with its old layout in the new colours and fonts; that is expected at this point.

---

### Task 2: Static photos

**Files:**
- Create: `public/home-hero-2026.jpg`
- Create: `public/home-closing-2026.jpg`

**Interfaces:**
- Produces: `/home-hero-2026.jpg` (2400×1600) and `/home-closing-2026.jpg` (2400×1600) for Tasks 4 and 8.

- [ ] **Step 1: Download both photos from the brand's Cloudinary account**, resized by Cloudinary to 2400px wide JPEG:

```bash
cd apps/visawadi-frontend/public
curl -sL "https://res.cloudinary.com/dbwnuaiyj/image/upload/f_jpg,q_80,w_2400/v1786312789/visawadi/visa/69f8943eebe7d1076791b29c/uvcmd4xdbxz7rqg3hitg" -o home-hero-2026.jpg
curl -sL "https://res.cloudinary.com/dbwnuaiyj/image/upload/f_jpg,q_80,w_2400/v1786312791/visawadi/visa/69f8943eebe7d1076791b29d/m6z7xtuviu2ldffl5vau" -o home-closing-2026.jpg
```

- [ ] **Step 2: Verify.** Run `file home-hero-2026.jpg home-closing-2026.jpg`. Expected: both report JPEG image data, each under 700 KB. Open both: the hero is a lakeside town with a church tower, the closing photo is the Houses of Parliament at dusk. If either source is smaller than 2400px wide, Cloudinary returns it at its own size; record the real dimensions and use them as the `width` and `height` in Tasks 4 and 8.

---

### Task 3: Header, tab bar, footer and shell

**Files:**
- Create: `src/components/layout/WhatsAppLink.js`
- Create: `src/components/layout/useHideOnScroll.js`
- Modify: `src/components/layout/HomeHeader.js`
- Modify: `src/components/layout/HomeTabBar.js`
- Modify: `src/components/layout/HomeFooter.js`
- Modify: `src/components/layout/HomeShell.js`

**Interfaces:**
- Consumes: tokens, `Shell`, `Button` from Task 1; `NAV_LINKS`, `PRIMARY_ACTION`, `SECONDARY_ACTION`, `FOOTER_COLUMNS`, `FOOTER_LEGAL` from `src/config/homeNav.js`; `EMAIL`, `WHATSAPP_URL`, `WHATSAPP_NUMBER`, `SOCIALS` from `src/config/contact.js`.
- Produces: `WhatsAppLink({ href, className, children, ...rest })`, a client component rendering an external `<a>` that calls `reportWhatsappClick` from `@travel-suite/frontend-shared/utils/whatsappConversion` on click (confirm the subpath is exported in `packages/frontend-shared/package.json`; it is already imported by shared components by relative path). `useHideOnScroll({ threshold = 80, delta = 6 })` returning `hidden: boolean`.

- [ ] **Step 1: Write `useHideOnScroll.js`.** Listens to `window` scroll passively. Returns `true` after the page has scrolled down more than `delta` since the last event and is past `threshold`; returns `false` as soon as it scrolls up by more than `delta` or is within 20px of the top. Always returns `false` when `window.matchMedia("(prefers-reduced-motion: reduce)")` matches. Initial value `false`, so the bar is visible before hydration.

- [ ] **Step 2: Write `WhatsAppLink.js`** per the interface above, with `target="_blank"` and `rel="noopener noreferrer"`.

- [ ] **Step 3: Rework `HomeHeader.js`.**
  - From `md`: plain bar on the canvas colour, 84px tall, inside a wide `Shell`. Logo (`/logo-dark.png`, 26px tall) left. Right: `NAV_LINKS` and `SECONDARY_ACTION` as 14.5px/500 links in `#37435F`, then `PRIMARY_ACTION` as a `brand` button 46px tall. Not sticky.
  - Below `md`: white bar 56px tall, `position: sticky; top: 0`, 1px bottom border `#E4EAF5`, logo 20px tall left, two 44px icon buttons right: a `WhatsAppLink` showing the WhatsApp logo in `var(--color-whatsapp)` with `aria-label="Chat on WhatsApp"`, rendered only when `WHATSAPP_URL` is set, and a link to `SECONDARY_ACTION.href` with a person icon and `aria-label="Track application"`, keeping its `rel="nofollow"`. The bar gets `transform: translateY(-100%)` when `useHideOnScroll()` is `true`, with a 250ms transform transition.
  - Remove the hamburger menu, its panel, and the body scroll lock.
  - The WhatsApp logo is an inline SVG; take the path from the header of `PhoneHome.dc.html`.

- [ ] **Step 4: Rework `HomeTabBar.js`.** Same four tabs and targets. Change `lg:hidden` to `md:hidden`, height to 64px, labels to 11px/600, active colour `#254B8E`, inactive `#4C5874`, top border `#D5DDEC`, solid white ground. Keep the safe-area bottom padding and `aria-current`.

- [ ] **Step 5: Rework `HomeFooter.js`** to the spec's footer section. From `md`: brand block (logo, description, email link, `WhatsAppLink`, `SocialLinks`) plus the three `FOOTER_COLUMNS`, then a bottom row with copyright and `FOOTER_LEGAL`. Below `md`: logo, description, a two-row grouped card for email and WhatsApp, `SocialLinks`, the three columns plus a "Legal" group in a two-column grid, copyright. Link rows are at least 44px tall below `md`. Keep the address block's existing conditional rendering.

- [ ] **Step 6: Update `HomeShell.js`.** Change the bottom padding breakpoint from `lg` to `md` and the reserved height from 58px to 64px. Wrap `StickyWhatsApp` in `<div className="hidden md:block">` and drop its `bottomOffset` prop. Change the skip link's focus colour class from `bg-brand-600` only if it no longer meets contrast; it does, so leave it.

- [ ] **Step 7: Run the standard check, then check Review Focus 4 and 5 by reading the code:** with `WHATSAPP_URL` forced to an empty string the header renders no WhatsApp anchor; `useHideOnScroll` returns `false` under reduced motion and before any scroll event.

---

### Task 4: Hero and visa checker

**Files:**
- Modify: `src/components/home/Hero.js`
- Modify: `src/components/home/VisaCheckerPanel.js`
- Modify: `src/app/page.js` (the `<Hero>` call only)

**Interfaces:**
- Consumes: `/home-hero-2026.jpg` from Task 2; `Shell`, `Button`, `vw-serif` from Task 1.
- Produces: `Hero({ titleLead, titleAccent, lede, primary, secondary })`. `VisaCheckerPanel({ resultPath })` unchanged in signature and behaviour.

- [ ] **Step 1: Rework `Hero.js`.**
  - A wide `Shell` holding a banner: `position: relative`, navy ground, radius 36px from `md` and 28px below, min-height 640px from `md` and 470px below.
  - `next/image` for `/home-hero-2026.jpg` with `fill`, `priority`, `alt=""`, `sizes="(min-width: 1392px) 1344px, 100vw"`, `object-cover`.
  - Scrim over the image: from `md`, `linear-gradient(90deg, rgba(11,21,48,0.92) 0%, rgba(11,21,48,0.72) 45%, rgba(11,21,48,0.15) 100%)`; below `md`, `linear-gradient(180deg, rgba(11,21,48,0.25) 0%, rgba(11,21,48,0.7) 45%, rgba(11,21,48,0.95) 100%)`.
  - Content: `<h1>` with `titleLead` then `titleAccent` in a `vw-serif` span coloured `#C4D5FA`; sizes 32px below `md`, `clamp(40px, 5.2vw, 72px)` from `md`, weight 500. Lede in `#E4EAF5`. From `md`: content vertically centred, max width 680px, bottom padding 150px to clear the checker, `light` button for `primary` and `outline-light` for `secondary`. Below `md`: content at the bottom, only the `primary` button, full width.
  - No price pill, no quick links, no note.
  - Below the banner, the checker card: white, 1px `#D5DDEC` border, radius 28px. From `md`: max width 1112px, centred, `margin-top: -96px`, shadow `0 40px 80px -40px rgba(11,21,48,0.45)`, a header row with `<h2>Do you need a visa?</h2>` left and "Free to check. No account needed." right. Below `md`: 12px side margin, 12px top margin, no overlap, heading only, and the "Free to check" line centred under the button.

- [ ] **Step 2: Restyle `VisaCheckerPanel.js`.** Keep every hook call, `onSubmit`, the loading and error states and the `aria-label`. From `md`: three fields and the submit button in one four-column row, button `brand` variant labelled "Check my visa". Below `md`: the three fields stacked inside one bordered group (1px `#C5D0E4`, radius 18px, 1px `#E4EAF5` dividers), then a full-width `brand` button. If `FieldSelect` needs a prop to drop its own border inside the group, add `grouped: boolean` to it.

- [ ] **Step 3: Update the `<Hero>` call in `page.js`:**

```jsx
<Hero
  titleLead="Visa assistance for UAE residents, "
  titleAccent="made simple"
  lede="Most refusals come from document errors that were preventable. Our Dubai specialists build your application and check every page before it goes in."
  primary={{ label: "See visa packages", href: DIRECTORY }}
  secondary={{ label: "How it works", href: "#how-it-works" }}
/>
```

- [ ] **Step 4: Run the standard check.** Then confirm by reading the built markup or the component that the page has exactly one `<h1>` whose text content is "Visa assistance for UAE residents, made simple".

---

### Task 5: Visas we handle

**Files:**
- Modify: `src/components/home/Destinations.js`
- Modify: `src/app/page.js` (the `<Destinations>` call and removal of `<TrustStrip>`)
- Delete: `src/components/home/TrustStrip.js`

**Interfaces:**
- Produces: `Destinations({ visas, basePath, allHref, heading })`.

- [ ] **Step 1: Rework `Destinations.js`.** Keep `cheapestPackage`. Each tile is one `<Link>` to `${basePath}/visa/${visa.slug}` on a navy ground with the visa's `heroImageUrl` via `next/image` (`fill`, lazy, `alt=""`), a bottom scrim `linear-gradient(180deg, rgba(11,21,48,0) 30%, rgba(11,21,48,0.9) 100%)`, a white timeline pill top left, the name, and "From AED {price}". The first tile is the featured one and also shows `visa.excerpt || visa.heroSubheadline`.
  - From `md`: a wrapping flex row with 20px gaps. Featured tile `flex: 2 1 560px`, min-height 400px, name 36px with " visa" appended. Tiles two and three `flex: 1 1 260px`, min-height 400px. Tiles four to six `flex: 1 1 300px`, min-height 320px. Names 26px. "All destinations" link below, left aligned.
  - Below `md`: one horizontal row, `overflow-x: auto`, `scroll-snap-type: x mandatory`, `scroll-padding-left: 16px`, 12px gaps, 16px side padding, scrollbar hidden. Featured tile 272px wide, others 232px, all 340px tall, `scroll-snap-align: start`. Heading row has the title left and a "See all" link right.
  - Image `sizes`: `(min-width: 768px) 50vw, 272px` for the featured tile, `(min-width: 768px) 33vw, 232px` for the rest.

- [ ] **Step 2: Handle thin data (Review Focus 1 and 2).** Return `null` when `visas` is empty. With one to five visas the same flex rules apply and no empty slot is rendered. A visa with no `heroImageUrl` renders the tile without an image. A visa with no packages renders no pill and no price line.

- [ ] **Step 3: Update `page.js`.** Remove the `<TrustStrip>` element and its import, the `TRUST_ASSURANCES` and `TRUST_SUBTITLE` import, and the `description` prop on `<Destinations>`. Change the heading to "Visas we handle". Delete `src/components/home/TrustStrip.js`. Leave `src/config/trust.js` alone.

- [ ] **Step 4: Run the standard check.** Then run `grep -rn "TrustStrip" apps/visawadi-frontend/src` from the repo root. Expected: no output.

---

### Task 6: How it works and Why VisaWadi

**Files:**
- Modify: `src/components/home/HowItWorks.js`
- Modify: `src/components/home/WhyVisaWadi.js`
- Modify: `src/app/page.js` (the `WHY_US` constant and both section calls)

**Interfaces:**
- Produces: `HowItWorks({ heading, description, steps, action })` where `action` is `{ label, href }`; `WhyVisaWadi({ titleLead, titleAccent, intro, items })`.

- [ ] **Step 1: Rework `HowItWorks.js`.** Section `id="how-it-works"` stays. From `md`: centred heading and description, then three white cards (radius 28px, 32px padding) in a three-column grid, each with a `vw-serif` numeral ("01", "02", "03") at 44px in cobalt, title 21px/600, text 15px. Below `md`: left-aligned heading and description, then one white card holding three rows (numeral 34px left, title 16px/600 and text right, `#E4EAF5` dividers) and a full-width `brand` button for `action` at the bottom. The button is not rendered from `md` up.

- [ ] **Step 2: Rework `WhyVisaWadi.js`.** Photo is `/happy-traveler1.webp` via `next/image`, lazy, `alt="A couple reviewing their application papers with a visa specialist"`, `object-position: center 20%`.
  - From `md`: two columns with a 20px gap. Left `flex: 1 1 380px`, min-height 560px, radius 28px, the photo filling it. Right `flex: 1.5 1 520px`: a navy card (radius 28px, 44px padding) with the `<h2>` (`titleLead` then `titleAccent` in `vw-serif`, `#A9C1F5`) and the intro in `#C9D3EA`; under it the three items as white cards in a three-column grid.
  - Below `md`: one navy card with the photo on top at 220px tall, then heading and intro; under it one white card with the three items as rows, each with a 36px rounded-square tick badge (`#E4EAF5` ground, cobalt tick).
  - Remove the `icon` usage and the `description` prop.

- [ ] **Step 3: Update `page.js`.** Headings: "How it works". Pass `action={{ label: "Apply for a visa", href: DIRECTORY }}`. For the why section pass `titleLead="Why UAE residents choose "` and `titleAccent="VisaWadi"`, and drop `description`. Replace `WHY_US` with:

```js
const WHY_US = [
  {
    title: "Schengen, UK, US and Canada",
    text: "Application support for the destinations UAE residents apply to most, including France, Germany, Italy and Spain individually.",
  },
  {
    title: "Average response time 3 minutes",
    text: "Message us during business hours and you will hear back in about three minutes on average. Outside them, within the hour.",
  },
  {
    title: "Embassy-accepted formats",
    text: "Everything we prepare is formatted to meet the requirements of embassies, VFS Global and BLS International.",
  },
];
```

Remove the now-unused `Globe`, `Headphones` and `MdOutlineFactCheck` imports.

- [ ] **Step 4: Run the standard check.**

---

### Task 7: Testimonials

**Files:**
- Create: `src/components/home/TestimonialText.js`
- Modify: `src/components/home/Testimonials.js`
- Modify: `src/app/page.js` (the `<Testimonials>` call)

**Interfaces:**
- Produces: `TestimonialText({ text, lines = 8 })`, a client component; `Testimonials({ heading, description, testimonials })` unchanged in signature.

- [ ] **Step 1: Write `TestimonialText.js`.** Renders the quote in a `<blockquote>` clamped to `lines` lines below `md` and unclamped from `md` up. Below `md`, when the text is actually clipped (`scrollHeight > clientHeight` after mount), it shows a "Read more" button, at least 44px tall, that removes the clamp; once expanded the button reads "Show less". From `md` up the button is never rendered.

- [ ] **Step 2: Rework `Testimonials.js`.** Remove `Stars`. Each testimonial shows the quote wrapped in typographic quote marks, an initials circle (first letters of the first two words of `name`), `name`, and the existing secondary line the component shows today.
  - From `md`: left-aligned heading and description. The featured testimonial is the one with the shortest `quote`; it renders in a full-width white card at `clamp(22px, 2.4vw, 32px)`/500. The rest render below in a grid of white cards at 15.5px.
  - Below `md`: one horizontal snap row built like the destinations row, cards 296px wide, order as received, quote via `TestimonialText`, preceded by a 48px `vw-serif` opening quote mark in cobalt.

- [ ] **Step 3: Handle thin data (Review Focus 3).** Zero testimonials: return `null`. One: only the featured card from `md`, a single card below. Two: featured card and one card in the grid below it.

- [ ] **Step 4: Update `page.js`.** Heading becomes "What our clients say".

- [ ] **Step 5: Run the standard check.**

---

### Task 8: FAQ, blog and closing banner

**Files:**
- Modify: `src/components/design-system/Accordion.js`
- Modify: `src/components/home/Faqs.js`
- Modify: `src/components/home/BlogPreview.js`
- Modify: `src/components/home/FinalCta.js`
- Modify: `src/app/page.js` (the three section calls)

**Interfaces:**
- Consumes: `WhatsAppLink` from Task 3; `/home-closing-2026.jpg` from Task 2.
- Produces: `FinalCta({ titleLead, titleAccent, text, primary, secondary })` where `secondary` keeps its `{ label, href, external }` shape.

- [ ] **Step 1: Restyle `Accordion.js`.** Keep its state and ARIA wiring. Row min-height 60px, question 17px/600 from `md` and 14.5px/600 below, a "+" glyph in cobalt that becomes "−" when open, answer 15px from `md` and 13.5px below in `#4C5874`, 1px `#E4EAF5` divider between rows.

- [ ] **Step 2: Rework `Faqs.js`.** One `<h2>` at every width whose text is "Frequently asked questions": render it as `<span className="max-md:sr-only">Frequently asked </span><span className="max-md:capitalize">questions</span>`. From `md`: section max width 860px, centred heading and description, one white card (radius 28px, 8px 32px padding) holding the rows, "Read all FAQs" link centred below. Below `md`: heading left with an "All FAQs" link right, description hidden, the same card with 4px 20px padding. Both links go to `allHref`.

- [ ] **Step 3: Rework `BlogPreview.js`.** Keep the data fetch, the `cloudinaryUrl` call and the empty-list behaviour. From `md`: heading and description left, "Read the blog" link right; three white cards (radius 28px, 10px padding) each with a 16:9 image at radius 20px, the date and read time line the component renders today, and the title at 20px/600. Below `md`: heading left with "See all" right, description hidden, one white card holding three rows: 104×80px thumbnail at radius 16px left, title 14px/600 and the date line right.

- [ ] **Step 4: Rework `FinalCta.js`.** A wide `Shell` holding a banner: navy ground, radius 36px from `md` and 28px below, `/home-closing-2026.jpg` via `next/image` (`fill`, lazy, `alt=""`, `sizes="(min-width: 1392px) 1344px, 100vw"`), overlay `rgba(11,21,48,0.8)`, centred content. `<h2>` with `titleLead` then `titleAccent` in `vw-serif` `#C4D5FA`. Text in `#E4EAF5`. `primary` as a `light` button. `secondary`: when `secondary.external` is true render it with `WhatsAppLink` styled as `outline-light`; otherwise a plain `outline-light` button. Padding 104px 32px from `md`; 36px 20px 20px below, with the buttons stacked full width.

- [ ] **Step 5: Update `page.js`.** `<Faqs heading>` is no longer read by the component for its text; remove the `heading` prop and keep `description`, `faqs`, `allHref`. Blog heading "From the blog". Closing banner: `titleLead="Still have "`, `titleAccent="questions?"`, same `text`, `primary` and `secondary` values as today.

- [ ] **Step 6: Run the standard check. Then check Review Focus 4 by reading `page.js` and `FinalCta.js`:** with no `WHATSAPP_URL`, `secondary` is the `mailto:` object without `external`, and it renders as a plain button.

---

### Task 9: Clean-up and final verification

**Files:**
- Modify: `src/app/redesign.css`, `src/components/design-system/*`, `src/config/homeNav.js` (removals only)

- [ ] **Step 1: Remove what nothing uses any more.** For each token in `redesign.css`, each export in `src/components/design-system/` and each export in `src/config/homeNav.js`, search `apps/visawadi-frontend/src` for a use. Delete those with none. Do not delete `[data-vw-root]`, the reduced-motion block, or anything in `src/config/trust.js`.

- [ ] **Step 2: Confirm the protected parts of `page.js` did not change.** From the repo root:

```bash
git diff -U0 apps/visawadi-frontend/src/app/page.js | grep -nE "^[-+].*(metadata|canonical|openGraph|twitter|revalidate|buildGraph|buildOrganization|buildWebsite|buildWebPage|buildService|buildFAQPage)"
```

Expected: no output.

- [ ] **Step 3: Confirm nothing outside the allowed files changed.**

```bash
git status --porcelain | grep -v "^?? docs/superpowers/" | grep -vE "apps/visawadi-frontend/(src/app/(page\.js|layout\.js|redesign\.css)|src/components/(home|layout|design-system)/|src/config/homeNav\.js|public/home-(hero|closing)-2026\.jpg)"
```

Expected: only the files that were already modified before this work began (`packages/frontend-shared/src/components/ui/v1/ReviewCard.js`, `packages/frontend-shared/src/hooks/dummy-tickets/useUpdateDummyTicket.js`, `packages/frontend-shared/src/pages/client/TicketReviewDetailsPage.js`, `packages/frontend-shared/src/components/shared/ticket/`). Those belong to other work; leave them alone.

- [ ] **Step 4: Confirm no comments were added.**

```bash
git diff apps/visawadi-frontend/src | grep -nE "^\+.*(//|/\*|\{/\*)" | grep -v "https\?://"
```

Expected: no output, apart from the single line at the top of `redesign.css`.

- [ ] **Step 5: Run the standard check one last time.**

- [ ] **Step 6: Ask the owner for the go-ahead to start a dev server, then look at the page.** With permission, run `pnpm turbo dev --filter=visawadi-frontend` and compare `/` with the mockups at 390, 768 and 1440px wide. Check: the checker submits and lands on `/visa-check/<destination>`; the accordion opens; both swipe rows scroll and snap at 390px; the top bar hides on scroll down and returns on scroll up at 390px; the tab bar is fixed at 390px and absent at 768px; tapping a checker field on an iPhone-sized viewport does not zoom. Then open `/uae`, one `/uae/visa/<slug>` page and one blog post and confirm they look as they did. Stop the server when done.

- [ ] **Step 7: Report.** State what changed, what was verified by command, what was verified by eye, and what was not verified. Show the owner the diff. Do not commit.

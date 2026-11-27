# Picturesk — Brand Guidelines (V4 Editorial Studio)

> Read this file before ANY design, UI, styling, layout, or copy work. No exceptions.

**Status.** V4 is the approved identity. The shared layer lives in
`app/(site)/v4.css` with the components in `components/v4/` and `sections/v4/`.
It is implemented on `/`, `/ai-headshot-generator`, `/ai-dating-photos` and
`/pricing`, and is being rolled out across the rest of the public site batch by
batch. Every other public route still renders the previous
Indigo identity from `app/globals.css`. That system is recorded in
`BRAND-indigo-legacy.md`; read it only when you are working on a route that has not
been migrated yet, and never mix the two on one page.

Every value below was read out of the shipped implementation. If you change the
implementation, change this file in the same pass.

## What we are
AI headshots that don't look AI. A studio in your browser. We sell the outcome
(a headshot you'd actually put on LinkedIn), not the technology.

## Positioning
Premium but accessible. We beat a real photographer on price and speed, and we
refuse to look cheap doing it. Every screen should feel like a modern photography
studio's site, not a generic SaaS dashboard.

## Voice
1. Verdict first. Say the outcome, then the detail.
2. No filler, no hype words, no "unleash/effortless/revolutionary".
3. No em dashes. Use short sentences or a comma.
4. Confident, plain, human. Talk like a good studio owner, not a chatbot.
5. Never claim a capability we have not shipped. Video is not built.
6. No invented statistics, ratings, review counts or delivery averages.

## Color tokens

Declared on `.pk-v4`, `.topbar--v4` and `.footer--v4` in `app/(site)/v4.css`.

| Token | Value | Use |
|---|---|---|
| `--pk-ivory` | `#F8F6F2` | the page ground, and text on the dark cards' buttons |
| `--pk-ink` | `#252421` | all primary text, and the footer ground |
| `--pk-muted` | `#68625B` | captions, answers, metadata |
| `--pk-terracotta` | `#B66A50` | decorative only, never text |
| `--pk-action` | `#9B4F35` | every accent: eyebrows, links, icons, button fills, focus |
| `--pk-stone` | `#DDD6CD` | hairlines, dividers, plan borders, selection |

Supporting values, used literally in `home.css` rather than as tokens:

| Value | Use |
|---|---|
| `#F0E9E1` | the warm band: proof band, pricing inset |
| `#EEE1D5` | the rotated shape behind the hero gallery |
| `#EFE0D2` | icon chips in the process steps |
| `#EFE6DD` | ghost button hover |
| `#F8EBDF` | the popular plan's fill |
| `#E8D9CC` | light button hover (on dark cards) |
| `#E6DFD5` | image placeholder while a shot loads |
| `#C89782` | ghost button border |
| `#D6B6A4` | the before/after label pill border |
| `#81402A` | action pressed/hover |
| `#34302A` | headshots collection card |
| `#273027` | dating ground: the collection card and the dating price band |
| `#2F3A2F` / `#38473A` / `#4A584A` | plan card, popular plan and hairline on the dating ground |
| `#B7C6B7` / `#CFD8CF` / `#E8C3B2` | ticks, quiet text and the eyebrow on the dating ground |
| `#36322D` | the closing card |
| `#D2C9BF` / `#DED6CD` / `#56514A` | footer body text / column titles / rule |

Rules. One accent. `--pk-action` carries every link, eyebrow, icon and filled
button, and it is the only accent that may sit under text: `--pk-terracotta` is
decorative and fails AA on ivory at body sizes. The ground is ivory from the nav
to the footer. Depth comes from three dark grounds (two collection cards and the
closing card) and one warm band, never from a gradient, a shadow or a tint on
body copy. No glassmorphism, no emoji in UI, no stock "AI" purple.

Contrast. Every text pairing on the home page is verified at WCAG AA or better
(133 text nodes, 0 failures, desktop and mobile). Any new pairing must be checked
the same way before it ships.

## Typography

Two faces, clearly distinct.

- **Instrument Serif**, 400, normal and italic. The display face. Loaded through
  `next/font/google` in `components/v4/font.js`, exposed as `--pk-display`, and
  applied by putting the exported `display.variable` class on the page's own
  `<main>` beside `pk-v4`. It is not in a layout, so it never reaches `/admin` or
  an unmigrated route.
- **Commissioner**, 400 to 800. Everything else. Loaded once as a stylesheet link
  in the root layout, shared with the admin dashboard.

Roles: `--pk-serif` for `.pk-display`, every `.pk-h2` and every collection
heading. `--pk-sans` for ledes, body, buttons, eyebrows, labels and the chrome.
Headings are serif, 400 weight, `letter-spacing: -0.025em`, `line-height: 1.1`.
Never bold a serif heading; size and space carry the hierarchy.

### Responsive type scale

| Role | ≥1101 | ≤1100 | 701–900 | ≤700 | ≤359 |
|---|---|---|---|---|---|
| `.pk-display` (h1) | `clamp(46px, 4.5vw, 64px)` | 50px | 42px | `clamp(36px, 9.8vw, 58px)` | 34px |
| `.pk-h2` | `clamp(28px, 2.7vw, 38px)` | — | — | 33px | — |
| Collection h2 | `clamp(30px, 2.5vw, 36px)` | 32px | — | 34px | 32px |
| Closing h2 | `clamp(32px, 2.7vw, 40px)` | 34px | — | 36px | 34px |
| FAQ / pricing h2 | 32px / 30px | — | — | — | — |
| `.pk-lede` | 17px / 1.55, max 45ch | — | 16px | 16px / 1.6 | — |
| Card body | 15px / 1.6 | — | — | — | — |
| Step body, FAQ answer | 14px / 1.5–1.65 | — | — | 15px | — |
| Eyebrow | 12px, 600, uppercase, `.09em` | — | — | 11px | — |
| Micro (credit, footer, label) | 11px | — | — | 13px in footer | — |

Body line length stays under 45ch for ledes and about 38ch inside a card.
`line-height` 1.5 to 1.65 on everything that is read rather than scanned.

## Layout

- Container: `.pk-wrap`, `width: min(100%, 1280px)`, centred.
- Gutter: 32px, 20px at ≤700, 16px at ≤359.
- Section rhythm: `--pk-section-gap` is `clamp(96px, 8vw, 112px)`, dropping to
  80px ≤1100, 72px 701–900, 56px ≤700, 48px ≤359. Sections are separated by this
  single variable, never by ad-hoc margins.
- Internal rhythm: `--pk-layout-gap` 32/24 between columns, `--pk-card-pad`
  32/24/20 inside a card, `--pk-copy-gap` 20/16 between a heading and its body,
  `--pk-hero-gap` 40/32/24.
- Composition is asymmetric on purpose. Columns are `1.15fr / 1fr`,
  `1.3fr / 1fr`, `0.65fr / 2fr`. Never a row of three equal cards.
- Text is left-aligned. One primary action per section.

### Breakpoints

`1100` (compress), `701–900` (tablet: cards go image-over-copy, rows unstack),
`700` (phone), `420` (plan rows become list rows), `359` (small phone).
There is no 768px breakpoint; do not add one.

## Buttons

All pill-shaped (`border-radius: 999px`), `600 14px` Commissioner, 14px gap,
`min-height: 48px`.

| Variant | Appearance | Where |
|---|---|---|
| `.pk-btn--primary` | `--pk-action` fill, white text, `#81402A` hover | the one main CTA per section |
| `.pk-btn--ghost` | transparent, `#C89782` border, ink text, action-coloured icon | the secondary action beside it |
| `.pk-btn--light` | ivory fill, ink text, `min-height: 44px` | on a dark card only |

`.pk-text-link` is the quiet third level: 12–14px, 500, action colour, an arrow
icon, `min-height: 44px` so it stays tappable.

## Cards and image treatment

- Card radius 18px, band radius 22px, 14px at ≤700. Plans 9px, icon chips 9px,
  loose shots 8px, proof thumbnails 7px.
- A card is told apart by its ground, not by a shadow. Shadows are not used.
- A photograph inside a card bleeds to the card edge: the image cell carries
  `border-radius: 0` and the card clips it with `overflow: hidden`.
- `Shot` (`components/home/Shot.js`) is the only image primitive. It takes
  `src`, `alt`, `ratio`, `position`, `sizes`, `priority`, and renders a
  `next/image` with `fill` inside a `.pk-shot` figure. Always pass a real
  `sizes`; never let an image default.
- Where a card's image must fill a column instead of holding a ratio, the image
  cell sets `aspect-ratio: auto !important` with `min-height: 100%`, and the
  mobile block hands it an explicit ratio again (`6 / 5`).

## The wordmark

`wordmark-v4.png` (charcoal `#252421`) and `wordmark-v4-light.png` (ivory
`#F8F6F2`) are the V4 marks, recoloured from the originals with the typography and
shape untouched. `SiteChrome` and `Footer` pick them by the same `V4_ROUTES` flag
that switches the chrome, so an unmigrated route still serves the indigo
`wordmark.png` and `wordmark-light.png`. Both files stay until the last route is
migrated. The whole mark is one colour, the `P` included; it carries no accent.

## Photography rules

- Every source asset is a 1024×1024 square; generation is fixed at 1:1. Portrait
  framing is produced by cropping with `object-position`, tuned per image and
  stored beside the image in `data/home.js`. Never stretch to fake a portrait.
- Ratios in use: `4 / 5` and `3 / 4` for portraits, `6 / 5` for a card image on
  mobile.
- The hero gallery is three shots at slight rotations (-5°, 5°, 4°) with a 3px
  ivory border, over a rotated warm shape. Rotation is removed under
  `prefers-reduced-motion`.
- Only real Picturesk output is shown. No stock photography, no fabricated
  customer faces. When a product has no real assets yet, use type and layout,
  not a placeholder person.
- Images are referenced through one data file per page so a better photograph is
  a one-line swap.

## Navigation and footer

The chrome is opt-in per route, not global. `SiteChrome` holds a `V4_ROUTES` set;
a route in it gets `topbar--v4` on the header and `v4` passed to `Footer`, which
sets `footer--v4`. Both classes redeclare the V4 tokens and override the legacy
chrome variables (`--fg-ink`, `--fg-green`, `--fg-card`, `--fg-line`,
`--fg-footer`). An unmigrated route keeps the indigo chrome untouched. Migrating a
route means adding its path to `V4_ROUTES`, not writing new chrome rules.

- Topbar: ivory, no border, 16px block padding, 27px wordmark, 22px nav gap,
  13px/500 links, action-filled CTA pill. Dropdown panels and the mobile drawer
  inherit the same ink and action colours.
- Footer: ink ground, a `0.8fr / 3fr` split of wordmark plus five link columns,
  11px body text, 13px at ≤700 where every link gets a 44px tap target, two
  columns on phones.
- When you migrate a route, add its variant class the same way. Do not move the
  V4 chrome rules into `globals.css`.

## Accessible interactions

- Focus: `2px solid var(--pk-action)`, `outline-offset: 5px`. On the dark cards
  it flips to ivory. Never remove it.
- Every interactive element is at least 44px in its smaller dimension, including
  the wordmark link, text links and footer links.
- The FAQ is a native `<details>` / `<summary>`. It works with no JavaScript;
  keep it that way. The `+` mark rotates 45° and is `aria-hidden`.
- Each section carries `aria-labelledby` pointing at its own heading, or
  `aria-label` when it has none. Heading order on the home page runs H1, H2, H3
  with no skipped level.
- Hover effects live inside `@media (hover: hover)`.
- `@media (prefers-reduced-motion: reduce)` zeroes every transition, animation
  and decorative rotation. Any new motion must be covered by it.
- Transitions are 0.18s ease and only on colour. Nothing animates on scroll.

## Reusable component conventions

- `app/(site)/v4.css` owns the tokens and every shared rule, scoped to `.pk-v4`.
  A page family may add one stylesheet of its own for composition that nothing
  else uses, the way `home.css` holds the home hero and collection cards. Both are
  imported by the page, never by a layout. Every class is prefixed `pk-`.
  `app/globals.css` gains nothing.
- A page's `<main>` carries `pk-v4`, the font variable, and optionally one
  page-family class. Page-family rules are written `.pk-home .pk-thing` so they
  match the shared layer's specificity and win by order.
- Content lives in a data file (`data/home.js`, `data/pages/*.js`), not in the
  component. A component takes props and renders; it does not hold copy.
- Prices, plan names and counts are read live from
  `@travel-suite/picturesk-shared/pricing`. Never hardcode a price in markup or
  in a data file.
- Shared section components live in `sections/v4/`, shared primitives in
  `components/v4/`. A section owns its `<section>` element, takes `headingId` so
  each page keeps unique ids, and owns its own spacing. A section used by exactly
  one page stays in that page's folder.
- Prefer a second small component over a prop that switches a layout. Do not
  grow one component with a dozen conditional branches.

## Do / Don't
- DO show real before/after and result sets as the loudest thing on the screen.
- DO keep the buy action singular and obvious.
- DO let one element per screen be the memorable one and keep the rest quiet.
- DON'T use gradients, glassmorphism, shadows, emoji in UI, or stock "AI" purple.
- DON'T build a row of three identical cards.
- DON'T put `--pk-terracotta` under text.
- DON'T mix V4 and the legacy indigo identity on the same page.

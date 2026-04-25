# CineVerse Design System

*Deep space · starlight · royal lavender · pale cyan*

A quiet, curated, gallery-like aesthetic for a cross-type media library. Cosmic through restraint rather than through ornament. Generous whitespace, elegant serif display, clean sans body, sparingly used accents.

---

## 1. Philosophy

Four principles govern every design decision:

**Restraint over ornament.** No gradients on foreground content, no drop shadows, no glows, no 3D depth, no animation flourishes beyond gentle transitions. Depth comes from layering dark-on-dark tones at carefully calibrated values.

**Elegance through typography.** The serif-sans pairing carries the emotional weight. Fraunces at display sizes brings the "royal bookish" feeling; Manrope at body sizes keeps interfaces readable without fighting the headline voice. Italic is used purposefully, not decoratively.

**Generous rhythm.** Spacing is on the larger end of the comfortable range. Cards breathe, sections have clear vertical breaks, text has comfortable line-height. The visual impression is *curated gallery*, not *information dashboard*.

**Accent is precious.** Lavender and cyan are used sparingly — primary actions, active states, rating stars, selection highlights. Never as decorative fill. Their rarity is what makes them feel expensive.

---

## 2. Color System

### 2.1 Core palette

| Token | Hex | Role |
|---|---|---|
| `--color-bg-deep` | `#0A0B14` | Page background (body, viewport) |
| `--color-bg-surface` | `#141629` | Default card and panel surfaces |
| `--color-bg-elevated` | `#1E2749` | Nested surfaces, inputs, avatars |
| `--color-bg-hover` | `#252E54` | Hover state for elevated surfaces |
| `--color-border-subtle` | `#2A2F4A` | Default card borders, dividers |
| `--color-border-muted` | `#3A3F5F` | Emphasized borders, secondary buttons |

### 2.2 Text

| Token | Hex | Role |
|---|---|---|
| `--color-text-primary` | `#E4DFFF` | Body text, work titles, primary content |
| `--color-text-secondary` | `#9D9DB8` | Metadata, dates, descriptions |
| `--color-text-tertiary` | `#6B6B85` | Section labels, eyebrows, hints |
| `--color-text-muted` | `#4D4D66` | Disabled states, zero values on tracker |

### 2.3 Accents

| Token | Hex | Role |
|---|---|---|
| `--color-lavender` | `#A98CE6` | Primary actions, active nav, focus borders |
| `--color-lavender-hover` | `#B89FEE` | Primary button hover state |
| `--color-lavender-dim` | `rgba(169, 140, 230, 0.15)` | Subtle lavender backgrounds (selected chips, hover tints) |
| `--color-cyan` | `#6BE6D9` | Rating stars, eyebrow text, featured data |
| `--color-cyan-hover` | `#8AEEE4` | Cyan interactive hover |
| `--color-cyan-dim` | `rgba(107, 230, 217, 0.12)` | Subtle cyan backgrounds |

### 2.4 Content type chips

Each content type has its own tint. Used only in workType chips on cards and detail pages.

| Token | Text | Background |
|---|---|---|
| `chip-film` | `#A98CE6` (lavender) | `rgba(169, 140, 230, 0.15)` |
| `chip-tv` | `#6BE6D9` (cyan) | `rgba(107, 230, 217, 0.12)` |
| `chip-anime` | `#D9A8E6` (soft pink) | `rgba(217, 168, 230, 0.12)` |
| `chip-book` | `#E6D19A` (pale gold) | `rgba(230, 209, 154, 0.10)` |

### 2.5 Semantic

| Token | Hex | Role |
|---|---|---|
| `--color-success` | `#8CE6B9` | Save confirmations, success states |
| `--color-warning` | `#E6C88C` | Non-blocking warnings |
| `--color-danger` | `#E68CA4` | Destructive actions, error states |

Semantic tones are muted-on-palette rather than garish. Error is soft pink, not fire-engine red. Success is muted mint, not neon green.

---

## 3. Typography

**On calibration.** The scale below reflects what was actually shipped across Phases 1 through 7B. Several originally-specced sizes were scaled down during Phase 3 review when the larger numbers felt oversized against the cosmic background and generous whitespace — the table documents production values rather than the initial speculation. Responsive pairs (`X / Y`) mean `md+ / below md`.

### 3.1 Font stacks

```css
--font-display: 'Fraunces', 'Cormorant Garamond', Georgia, serif;
--font-body: 'Manrope', system-ui, -apple-system, sans-serif;
```

**Fraunces** (display) is a variable font with optical size (`opsz` 9–144) and softness (`SOFT` 0–100) axes. Use larger `opsz` values at larger type sizes; use `SOFT` sparingly on italic-emphasis moments. Always prefer Fraunces at weight 300–500; avoid 600+.

**Manrope** (body) is a geometric sans with more personality than Inter. Use weights 400 (body), 500 (emphasis, buttons, links), 600 (navigation active states only).

### 3.2 Scale

| Name | Size | Line height | Weight | Font |
|---|---|---|---|---|
| Display XL | 72px | 1.05 | 300 | Fraunces |
| Display L | 56px / 36px | 1.05 | 300 | Fraunces |
| H1 | 44px / 32px | 1.1 | 400 | Fraunces |
| H2 | 26px | 1.2 | 400 | Fraunces |
| H3 | 22px | 1.3 | 400 (italic for subsection) | Fraunces |
| H4 | 18px | 1.35 | 400 | Fraunces |
| Body L | 17px | 1.65 | 400 | Manrope |
| Body | 15px | 1.6 | 400 | Manrope |
| Body S | 14px | 1.55 | 400 | Manrope |
| Caption | 12px | 1.5 | 500 | Manrope |
| Micro | 11px | 1.4 | 500 | Manrope |

**Usage notes:**
- **Display XL (72px / 56px mobile)** is reserved for the most expansive display moments. Currently applied on the year-in-review hero — a single year number rendering at this scale — the one place in the app where a single-beat subject earns the full weight. Home's hero stays on Display L; 72px on a multi-word phrase felt disproportionate at any viewport tested during Phase 3.
- **Display L (56px / 36px)** is Home's hero only. Category landing pages borrow the same scale (`md:text-display-l`) with a slightly taller mobile value (40px) because the one-word category titles ("Films", "Series") benefit from more weight.
- **H1 (44px / 32px)** is the detail-page and person-page hero — deliberately one step below Display L because a detail page anchors on the work it's about, not on page identity.
- **H2 (26px)** is the inline section-header scale used across Home ("Trending across CineVerse"), Stats, Watchlist, Watched, MyRatings, Search, and CategoryHomeLayout's per-section headings. The Phase 3 review found the originally-specced 34px oversized for this role in production; a `SectionHeader` component was built in Phase 2 but most surfaces ended up inlining `font-display text-[26px]` directly.
- **H3 (22px italic)** is the subsection scale — "Cast & crew", "Similar works", "Favourite quotes", and the per-section headings inside CategoryHomeLayout. Italic is the rule here, not the exception.

### 3.3 Italic usage

Fraunces italic is used purposefully:
- Hero tagline emphasis: roman start + italic lavender finish ("Your universe, *quietly curated.*")
- Section subtitles: italic Fraunces for editorial moments ("An ordinary April, beautifully spent.")
- Subsection titles on person/detail pages: italic H3 ("*Cast & crew*", "*Films*")

Do not italicise body text, button labels, metadata, or UI chrome.

### 3.4 Letter spacing

| Context | Value |
|---|---|
| Display headings | `-0.01em` (tighter) |
| Body text | default (`0`) |
| UI labels / buttons | `0.01em` (subtle positive) |
| Uppercase eyebrows / labels | `0.1em` to `0.2em` |
| Rating stars | `4px` fixed (visual spacing between glyphs) |

### 3.5 Casing

Sentence case everywhere except:
- `UPPERCASE` with `0.12em–0.2em` letter-spacing for small labels (chip type, eyebrow, role labels)
- Proper nouns and titles render as-is

---

## 4. Spacing

4px base unit, matching Tailwind's default scale. Use multiples of 4:

| Token | Value | Typical use |
|---|---|---|
| `space-1` | 4px | Tight inline gaps |
| `space-2` | 8px | Chip padding, icon gaps |
| `space-3` | 12px | Button gaps in rows |
| `space-4` | 16px | Card internal padding (sm) |
| `space-5` | 20px | Card internal padding (md) |
| `space-6` | 24px | Card internal padding (lg), grid gaps |
| `space-8` | 32px | Section header margins |
| `space-10` | 40px | Section breathing room |
| `space-12` | 48px | Detail grid gaps |
| `space-14` | 56px | Page-level rhythm |
| `space-16` | 64px | Hero padding |
| `space-20` | 80px | Page section padding |

Rule: sections get `py-14` or `py-16` vertical padding; cards get `p-5` or `p-6` internal; grids use `gap-6`.

---

## 5. Border radius

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 6px | Inline tags, small chips |
| `radius-md` | 8px | Buttons, inputs |
| `radius-lg` | 12px | Cards, nested panels |
| `radius-xl` | 16px | Elevated containers |
| `radius-2xl` | 20px | Feature panels (detail wrap, person wrap) |
| `radius-full` | 9999px | Avatars, chips, round buttons |

Never mix radii within a single composition — a card at `radius-lg` containing a button at `radius-md` is correct; a card with inconsistent corner radii on its children is wrong.

---

## 6. Depth and elevation

There are **no drop shadows** in CineVerse.

Depth is communicated through background-color layering:

| Depth | Background |
|---|---|
| Level 0 (page) | `bg-deep` |
| Level 1 (card on page) | `bg-surface` |
| Level 2 (input inside card, nested panel) | `bg-elevated` |
| Level 3 (hovered elevated surface) | `bg-hover` |

Borders (`0.5px` at `border-subtle`) further delineate boundaries. Never use more than three depth levels in a single view.

---

## 7. Components

### 7.1 Button

Four variants. All share `font-body`, weight 500, letter-spacing `0.01em`, `radius-md`, and a 200ms color/border transition.

| Variant | Background | Text | Border | Use |
|---|---|---|---|---|
| Primary | `lavender` | `bg-deep` | none | Main CTA per view (max 1) |
| Secondary | transparent | `text-primary` | `0.5px border-muted` | Alternative actions |
| Ghost | transparent | `text-secondary` → `text-primary` on hover | none | Tertiary actions, nav |
| Destructive | transparent | `danger` | `0.5px danger` | Delete / remove |

Sizes: `sm` (9px × 16px padding, 13px text), `md` (11px × 22px, 14px text, default), `lg` (13px × 28px, 15px text).

### 7.2 Card

All cards: `bg-surface`, `0.5px border-subtle`, `radius-lg`, 300ms transform-and-border transition.

Variants:
- **Default** — static content holder
- **Interactive** — adds `hover:translate-y-[-3px]` and `hover:border-muted`. Use for anything clickable (work cards, person cards, section links)
- **Elevated** — `bg-elevated` background; use for panels nested inside other cards

Padding: `p-4` (sm), `p-5` (md, default), `p-6` (lg), `p-14` (feature panels like detail wrap).

### 7.3 Input and textarea

Both share: `bg-elevated`, `0.5px border-subtle`, `radius-md`, 14px Manrope text, `text-primary` color, `text-tertiary` placeholder, 14px × 16px padding.

States:
- Default: `border-subtle`
- Focus: `border-lavender`, no outline ring (the border shift carries focus)
- Error: `border-danger`
- Disabled: `text-muted`, `border-subtle` at 0.5 opacity

Textarea adds `resize-y` and `min-height: 84px`.

Label style (above input): 12px, `text-tertiary`, uppercase, `letter-spacing: 0.1em`.

Character counter (below textarea): 11px, `text-muted`, right-aligned.

### 7.4 Chip / tag

10px Manrope weight 500, uppercase, `0.12em` letter-spacing, `3px × 9px` padding, `radius-full`.

Use:
- WorkType chips (film / tv / anime / book) — one per card or detail header
- Status chips ("IN YOUR LIBRARY", "WATCHED", "NEW") — use cyan accent, 11px uppercase text, no background (just letter-spacing 0.05em)

Do not use chips for long labels — if content exceeds ~20 characters, it should be body text, not a chip.

### 7.5 Avatar

Circle, `bg-elevated`, `0.5px border-muted`, Fraunces initials in `lavender`.

Sizes: 36px (nav), 44px (inline), 80px (cast entries), 180px (person page hero).

On hover (when clickable): border shifts to `lavender` over 300ms.

### 7.6 Rating stars

5 glyphs separated by `4px` letter-spacing. Filled = `cyan`, empty = `text-muted`. Use Unicode `★` and `☆` characters rather than icons.

Sizes: 14px (cards), 18px (my-ratings row), 22px (detail page).

### 7.7 Modal

Overlay: `rgba(10, 11, 20, 0.7)` background with 10px `backdrop-filter: blur`. Fixed position, centers content.

Dialog: `bg-surface`, `0.5px border-subtle`, `radius-xl` (not 2xl — more intimate), `p-8` padding (32px), default `max-width: 480px`, `lg` variant `max-width: 640px`.

Close button: top-right of dialog, 20px × 20px, `text-tertiary` → `text-primary` on hover.

Dialog title: H3 size (22px Fraunces, 1.3 line-height, italic is optional).

### 7.8 Navbar

Sticky to top, `0.5px border-bottom border-subtle`, `rgba(10, 11, 20, 0.7)` background with 10px backdrop blur.

Brand: Fraunces 26px weight 400, `opsz: 36`. The period after the wordmark is cyan italic — that's a signature mark, don't change it.

Links: 14px Manrope, `text-secondary` default, `text-primary` hover, `text-primary` active with a 1px `lavender` underline positioned `-24px` below to sit on the navbar border.

### 7.9 Section header

Pattern: `h2` on the left, `meta` on the right, 40px bottom margin before content.

```html
<header class="section-header">
  <h2>Your month so far</h2>
  <span class="meta">April 2026</span>
</header>
```

`meta` is 13px `text-tertiary`, `letter-spacing: 0.03em`.

Eyebrow above an H1 (used on hero and some detail pages): 12px cyan uppercase, `letter-spacing: 0.2em`, weight 500, 24px bottom margin.

### 7.10 Skeleton loader

Solid `bg-surface` at 0.5 opacity, `radius-lg`. No shimmer animation — stay still, fade in content when ready.

Use ghost shapes matching final content dimensions. For a card grid, render card-shaped skeletons at the same grid dimensions.

### 7.11 Toast / inline feedback

Right-aligned, top-right of the triggering surface, 12px Manrope, `text-secondary`. Fade in 200ms, hold 1.5s, fade out 400ms. No background, no border, no icon — just text.

"Saved" for save confirmations (`text-success` color optional). "Could not save" for failures (`text-danger` color).

---

## 8. Motion

**Transition defaults:**
- Color, border, background: 200ms
- Transform: 300ms
- Opacity fades: 400ms

**Easing:** `cubic-bezier(0.2, 0, 0, 1)` — gentle in-out. Avoid bouncy or overshoot easings.

**Hover behaviours:**
- Interactive cards lift 3px on hover
- Buttons shift color only (no scale)
- Links underline gently (border-bottom color shift)
- Avatars shift border color

**No page transitions.** Route changes render instantly. The next page's loading state carries the transition.

**No scroll-triggered animations.** Content appears in place. The restraint is the aesthetic.

---

## 9. Responsive

### 9.1 Breakpoints

Aligned with Tailwind defaults:

| Name | Min width | Context |
|---|---|---|
| Mobile | 0 | Default, stacked, single column |
| `sm` | 640px | Larger phones, small tablets portrait |
| `md` | 768px | Tablets portrait, small laptops |
| `lg` | 1024px | Full desktop layout |
| `xl` | 1280px | Wide desktop, extra breathing room |

### 9.2 Responsive behavior patterns

**Card grid:** 4 columns at `lg`, 2 columns at `sm`, 1 column below. Gap stays constant at 24px desktop, 16px mobile.

**Detail view:** Two-column grid (poster 280px + content) at `md+`. Stacks vertically below `md`, with poster capped at 220px and centered.

**Navbar:** Full horizontal below `lg`, hamburger menu at mobile. Brand stays visible at all breakpoints.

**Tracker grid:** 4 columns at `md+`, 2 columns below.

**Person page works grid:** 5 columns at `xl`, 4 at `lg`, 3 at `md`, 2 at mobile.

**Typography at mobile:** Display XL becomes 44px. Display L becomes 36px. H1 becomes 32px. Body sizes stay the same (forcing down hurts readability).

**Padding at mobile:** Container padding shrinks from 32px to 20px. Card internal padding stays the same (cramming hurts the aesthetic).

### 9.3 Touch targets

Minimum 44px × 44px hit area for any tap target on mobile. Buttons already meet this at `md` size. For tight UI like close buttons or icon-only controls, wrap the icon in a padded hit area.

---

## 10. Implementation

### 10.1 Font loading

Add to `client/index.html` in `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..700&family=Manrope:wght@300;400;500;600;700&display=swap" rel="stylesheet">
```

Both fonts ship with `font-display: swap` so FOUC is handled. No additional font-loading strategy needed.

### 10.2 CSS variables

Add to `client/src/index.css` (or wherever the existing global CSS lives) inside `:root`:

```css
:root {
  /* Backgrounds */
  --color-bg-deep: #0A0B14;
  --color-bg-surface: #141629;
  --color-bg-elevated: #1E2749;
  --color-bg-hover: #252E54;

  /* Borders */
  --color-border-subtle: #2A2F4A;
  --color-border-muted: #3A3F5F;

  /* Text */
  --color-text-primary: #E4DFFF;
  --color-text-secondary: #9D9DB8;
  --color-text-tertiary: #6B6B85;
  --color-text-muted: #4D4D66;

  /* Accents */
  --color-lavender: #A98CE6;
  --color-lavender-hover: #B89FEE;
  --color-cyan: #6BE6D9;
  --color-cyan-hover: #8AEEE4;

  /* Semantic */
  --color-success: #8CE6B9;
  --color-warning: #E6C88C;
  --color-danger: #E68CA4;

  /* Fonts */
  --font-display: 'Fraunces', 'Cormorant Garamond', Georgia, serif;
  --font-body: 'Manrope', system-ui, -apple-system, sans-serif;
}

body {
  background: var(--color-bg-deep);
  color: var(--color-text-primary);
  font-family: var(--font-body);
  font-size: 15px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background-image:
    radial-gradient(ellipse 900px 600px at 10% 0%, rgba(30, 39, 73, 0.5) 0%, transparent 60%),
    radial-gradient(ellipse 800px 500px at 95% 100%, rgba(169, 140, 230, 0.06) 0%, transparent 60%);
  background-attachment: fixed;
  background-repeat: no-repeat;
}

::selection {
  background: rgba(169, 140, 230, 0.25);
  color: var(--color-text-primary);
}
```

### 10.3 Tailwind config extension

Update `client/tailwind.config.js`:

```js
module.exports = {
  content: [/* existing content glob */],
  theme: {
    extend: {
      colors: {
        // Backgrounds
        'bg-deep': 'var(--color-bg-deep)',
        'bg-surface': 'var(--color-bg-surface)',
        'bg-elevated': 'var(--color-bg-elevated)',
        'bg-hover': 'var(--color-bg-hover)',

        // Borders
        'border-subtle': 'var(--color-border-subtle)',
        'border-muted': 'var(--color-border-muted)',

        // Text (use as text-prose-primary etc.)
        'prose-primary': 'var(--color-text-primary)',
        'prose-secondary': 'var(--color-text-secondary)',
        'prose-tertiary': 'var(--color-text-tertiary)',
        'prose-muted': 'var(--color-text-muted)',

        // Accents
        'lavender': 'var(--color-lavender)',
        'lavender-hover': 'var(--color-lavender-hover)',
        'cyan-accent': 'var(--color-cyan)',
        'cyan-accent-hover': 'var(--color-cyan-hover)',

        // Semantic
        'state-success': 'var(--color-success)',
        'state-warning': 'var(--color-warning)',
        'state-danger': 'var(--color-danger)',
      },
      fontFamily: {
        display: ['Fraunces', 'Cormorant Garamond', 'Georgia', 'serif'],
        body: ['Manrope', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['72px', { lineHeight: '1.05', fontWeight: '300' }],
        'display-l':  ['56px', { lineHeight: '1.05', fontWeight: '300' }],
        'h1':         ['40px', { lineHeight: '1.1',  fontWeight: '400' }],
        'h2':         ['34px', { lineHeight: '1.15', fontWeight: '400' }],
        'h3':         ['22px', { lineHeight: '1.3',  fontWeight: '400' }],
        'h4':         ['18px', { lineHeight: '1.35', fontWeight: '400' }],
        'body-l':     ['17px', { lineHeight: '1.65', fontWeight: '400' }],
        'body':       ['15px', { lineHeight: '1.6',  fontWeight: '400' }],
        'body-s':     ['14px', { lineHeight: '1.55', fontWeight: '400' }],
        'caption':    ['12px', { lineHeight: '1.5',  fontWeight: '500' }],
        'micro':      ['11px', { lineHeight: '1.4',  fontWeight: '500' }],
      },
      borderRadius: {
        // Keep Tailwind defaults; use 'rounded-lg' for cards, 'rounded-xl' for elevated
      },
      transitionTimingFunction: {
        'gentle': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [/* existing plugins */],
};
```

Avoid prefixing tokens with `text-` or `bg-` in color keys — Tailwind generates those utility prefixes. `text-prose-primary` becomes the working utility class.

### 10.4 Class naming conventions for components

Prefer Tailwind utility classes directly in JSX. For repeating component patterns (buttons, cards, chips), extract into small React components rather than global CSS classes:

```jsx
// Good
<button className="bg-lavender text-bg-deep px-5 py-3 rounded-md font-medium font-body text-body-s transition-colors duration-200 hover:bg-lavender-hover">
  Add to watchlist
</button>

// Better — extracted
<Button variant="primary">Add to watchlist</Button>
```

The design system should live in Button, Card, Chip, Input, Avatar, StarRating, and ChipType components — one per file, each accepting a `variant` prop. These become the only place Tailwind utility sprawl happens.

---

## 11. Migration plan

Applying the design system to the existing app is done in phases. Each phase is a single commit.

**Phase 1 — Foundation (this commit).**
- Add font loading to `index.html`
- Replace existing CSS variables in `index.css` with the ones above
- Extend `tailwind.config.js` with the tokens above
- Add a global cosmic background on body
- Verify existing pages still render (they'll look wrong — that's expected)

**Phase 2 — Shared components.**
- Build `Button`, `Card`, `Chip`, `Input`, `Textarea`, `Avatar`, `StarRating`, `ChipType`, `SectionHeader` components
- Replace ad-hoc Tailwind classes with these components everywhere they're used
- This is the largest commit — touches most files, but each change is mechanical

**Phase 3 — Home page.**
- Apply the full aesthetic to Home
- This becomes the proof-of-concept that the system works
- Iterate on spacing, typography rhythm until Home feels right

**Phase 4 — Detail pages.**
- Movies, TV, anime, books — one commit each, or one large commit if they share patterns
- Apply Cast & Crew, Similar Works, Diary note, rating in new aesthetic

**Phase 5 — Supporting pages.**
- Profile, My Ratings, Watchlist, Watched, Stats, Person page
- Each gets the full treatment

**Phase 6 — Auth and edges.**
- Login, register, 404, error states, loading skeletons
- Final polish

At any point, the app stays in a working but visually-mixed state. That's acceptable for a multi-day redesign as long as we never leave a page broken.

**Migration complete.** The arc closed at Phase 7B — every user-facing page now renders on the unified aesthetic. Phase 7A brought the four category landing pages onto a shared `CategoryHomeLayout`; Phase 7B brought Search and Surprise across; this document amendment is Phase 8. The plan above is kept as historical record of how the migration was staged rather than as instruction for future work.

---

## 12. Do and don't

**Do:**
- Use Fraunces italic for editorial emphasis
- Pair cyan with numbers and data; pair lavender with actions
- Keep page padding generous even on mobile
- Use `0.5px` borders exclusively — never `1px` or thicker
- Let empty states render as short sentences in sentence case
- Test every page at 375px (iPhone SE width) before declaring done

**Don't:**
- Add drop shadows, glows, or gradients to foreground content
- Use both lavender and cyan in the same element (they compete)
- Use more than one serif-italic emphasis per screen
- Write ALL CAPS body text (only tiny labels)
- Introduce a third accent color without explicit design review
- Use font-weight 600 or 700 in Manrope (too heavy against the palette)
- Animate anything that moves more than 4px or takes longer than 400ms

---

## 13. Shared layout patterns

Three whole-page scaffolds and one semantic distinction emerged during the migration and now govern how new pages and components compose together. They belong here rather than in §7 because they describe page-level structure and cross-component meaning, not isolated primitives.

### 13.1 DetailLayout

**Location:** `client/src/components/DetailLayout.jsx` (introduced Phase 4)

The unified scaffold for the four work-detail pages (movie, TV, anime, book). Normalises hero composition, section ordering, and typographic rhythm so leaf pages only handle data shaping and provider-specific state.

**Slot API.** Named slots for parts that vary by provider:
- `workType` + `title` + `metadata` + `poster` + `synopsis` — hero essentials
- `tagline` — optional italic line below the H1
- `ratingBlock`, `actionButtons` — below the synopsis
- `trailerBlock`, `whereToBlock`, `castAndCrew`, `similarWorks`, `quotesSection` — rendered after the hero in that fixed order; any that are null are skipped silently
- `extraMetaChips`, `footerLinks`, `backdrop`, `onBack` — optional extras

**Composition.**
- Container: `max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14` — the same container the library and category pages use
- Hero: two-column grid `md:grid-cols-[240px_1fr]` with 24/40px gap — poster left, content stack right, stacks vertically below `md`
- Hero title: H1 (44px md / 32px base), one step below Home's Display L because a detail page anchors on the work, not the page identity
- Sections: `space-y-12` (48px) between each
- Optional `backdrop` image fades full-bleed behind the hero at 25% opacity before dissolving into `bg-deep`

**Usage pattern.** Leaf pages (`MovieDetails`, `TVDetails`, `AnimeDetails`, `BookDetails`) own their fetching, auth-gated interactions, and per-work state. They map provider-specific fields into the slots and pass them through. The layout renders; the leaf owns behaviour.

### 13.2 CategoryHomeLayout

**Location:** `client/src/components/CategoryHomeLayout.jsx` (introduced Phase 7A)

The unified scaffold for category landing pages (`/movies`, `/tv`, `/anime`, `/books`). Each page is an eyebrow + Fraunces title + italic tagline hero followed by one or more sections of discovery cards.

**Props.**
- `kind` — `'movie' | 'tv' | 'anime' | 'book'`, drives ChipType dispatch and detail-path routing on cards
- `eyebrow`, `title`, `tagline` — hero content
- `sections` — array of `{ heading, items, loading, error, emptyMessage }`. `items` is an already-extracted array; the layout is envelope-agnostic
- `onRetry` — called by the retry button when every section failed

**Envelope handling.** The three provider response shapes — `.data.results` (TMDB), `.data.data` (Jikan), `.data.items` (Google Books) — are parsed in the leaf pages before they construct the `sections` prop. This keeps provider-specific parsing in the pages that already import the relevant API modules rather than leaking a switch statement into the shared layout.

**Card composition.** Each card renders the same composition Home's Trending and SimilarWorks use: 2/3-aspect poster, ChipType chip, Fraunces 16px title, metadata, StarRating. The card is currently inlined inside the layout file — see §13.5.

### 13.3 Auth page three-layer composition

**Location:** `client/src/pages/Login.jsx`, `client/src/pages/Register.jsx` (introduced Phase 6)

Authentication pages use a narrow centred composition that intentionally differs from the rest of the app. Three layers separated by vertical rhythm against the cosmic body:

1. **Header** — cyan uppercase eyebrow ("Welcome back" / "Start your shelf") + Fraunces H1 + 1-line subtitle, centred, 32px bottom margin
2. **Card-wrapped form** — `Card padding="lg"` wrapping labelled Inputs, primary submit Button, an `or` divider, and a secondary Google OAuth Button
3. **Sibling-page link** — "Don't have an account? Create one" (or vice versa), centred on the cosmic body below the card

**Constraints.**
- Container: `max-w-[440px] mx-auto px-5 py-16` — narrower than the app's standard 1100px to focus attention
- Cosmic body shows through between the three layers; that layering IS the depth (per §6)
- No navbar changes; the global nav sits above

### 13.4 Pull-quote vs diary-note

Two places in the app render italic Fraunces text on a left border. They are NOT the same component and should not be conflated:

| Treatment | Where | Border | Size | Colour | Meaning |
|---|---|---|---|---|---|
| **Pull-quote** | `QuotesSection` on detail pages, Profile's aggregated quotes | `border-l-2 border-lavender` | 22px md / 18px base, Fraunces italic light | `text-prose-primary` | Canonical words from the work — favourite lines the user saved |
| **Diary note** | `MyRatings` row | `border-l-[0.5px] border-border-muted` | 15px md / 14px base, Fraunces italic | `text-prose-secondary` | The user's personal reflection on a work they rated |

The visual distinction matters. A pull-quote is a fragment of the work speaking with authority — heavier lavender border, larger type, primary text colour. A diary note is a private reflection — thin muted border, body-size type, secondary colour. A future feature that displays "memorable text from a work" should join the pull-quote family; a feature that displays "user commentary on a work" should join the diary-note family.

### 13.5 On the inlined discovery card

Four places in the app render the same 2/3-aspect-poster card composition at the className level:
- `TrendingCard` inside `Home.jsx`
- `SimilarCard` inside `SimilarWorks.jsx`
- `CategoryCard` inside `CategoryHomeLayout.jsx`
- `SearchCard` inside `Search.jsx`

Extraction into a shared `DiscoveryCard` was deliberately deferred across Phases 3, 4, 7A, and 7B to keep each redesign commit scoped to one page-shape at a time. A future cleanup phase can consolidate them. Until then: when editing any one of the four, check the others so they stay byte-for-byte consistent at the className level.

---

## 14. Editorial voice

The content style that emerged across Home, the category pages, Search, Surprise, and auth is as much a part of the design as the colour palette. These principles document what shipped so future copy can match it without guessing.

### 14.1 Positioning

CineVerse is a personal archive, not a recommendation engine or a social platform. Copy treats the user as someone who cares about what they watch and read, and treats the catalogue as a library they're adding to. Taglines draw on gallery and archive metaphors ("quiet archive of hours", "reading shelf", "four libraries, one quiet query") because those frames carry the intended gravity. Avoid language borrowed from streaming marketing ("binge", "your next watch", "trending now" as a call-to-action) — it reads as promotional when the rest of the app is restrained.

### 14.2 Grammar rules

- **Sentence case everywhere** except small uppercase eyebrow labels with `0.12em`+ letter-spacing
- **Italic Fraunces emphasis is sparing** — one taste moment per screen, usually a tagline or a mood word in a heading. Never decorative; never applied to body text or UI chrome
- **No dev-speak** in user-facing strings. Words like *mapping*, *combo*, *endpoint*, *payload*, or references to implementation details have no place in visible copy. Describe what the user sees, not what the system does. (Phase 7B fix: Surprise's empty state previously read *"the mood-to-TV mapping doesn't exist for this combo"* — the kind of sentence to reject.)
- **Content-type labels** are `Films / Series / Anime / Books` uniformly across the app. Not `Movies / TV / Anime / Books`, and not `Movie / TV Series / Anime / Book` (the pre-Phase 7A inconsistency)
- **Empty states render as short literary sentences**, not "No results" labels. They should name the absence without apologising for it
- **Error messages stay literary too** — *"Something broke while searching. Try again in a moment."* rather than *"Error 500: fetch failed"*

### 14.3 Examples

Lines currently shipped. Use them as calibration when drafting new copy.

**Category page taglines** — the richest examples of the voice, one per content family:
- Films — *A quiet archive of hours — the kind where time sits differently, and endings arrive on purpose.*
- Series — *Stories that take seasons to tell — patience, accumulation, the slow shape of a life.*
- Anime — *Frames worth returning to — drawn worlds that hold their weight in stillness and motion both.*
- Books — *Paragraphs you underlined twice — slow stories that take longer to leave than to read.*

**Signature lines elsewhere:**
- Home hero — *Stories collected, **deliberately remembered***
- Search tagline — *Films, series, anime, books — four libraries, one quiet query.*
- Surprise subtitle — *Name a feeling and we'll find a story to meet it.*

**Eyebrow conventions** (2-4 words, uppercase, cyan, `0.2em` letter-spacing):
- Home — *A library of your own*
- Films / Series / Anime / Books — *Cinema archive / Serial stories / Animated worlds / Reading shelf*
- Search — *Find what you're after*
- Surprise — *Discover something new*
- Login — *Welcome back*

### 14.4 When to break the voice

- **Navigation and UI chrome** — button labels, form fields, menu items. *"Sign in"* is a button label; it doesn't need a literary treatment. Keep these literal and functional
- **Error detail in dev tooling** — console warnings and debug output aren't user-facing copy and can speak their native language
- **Status chips and metadata** — short labels like `NEW`, `IN YOUR LIBRARY`, `WATCHED` stay utilitarian; they're signals, not prose

# DevHub design

## Identity (round 2, 2026-12-11): a patch bay

**In one line:** an equipment rack: graphite page between rack rails, brushed-aluminium 1U panels for the top bar and
footer, a patch-socket brand mark, a lit LED on the current page, and every API a rack module with its own cable colour.

Round 1 (navy dot grid, `>_` mark, mint keys) scored 4.5: a dark developer theme seen everywhere. The command-palette
Playground look stays; everything around it changed.

- **Fonts:** Archivo 600/800 for headings, card titles and the brand; IBM Plex Sans for text and IBM Plex Mono for nav,
  labels, buttons and code (next/font/google in `src/app/layout.tsx`); the self-hosted Noto Sans Thai stays as the
  Thai fallback. Archivo's shorter line box gets 2px of block padding on card title links (24px target minimum).
- **Light and dark**, following the visitor's colour scheme as before. Tokens in `src/app/globals.css` override the
  Reader shell; `src/app/reader-shell.css` stays byte-identical. The table is the dark scheme; the light scheme is the
  same rack in daylight: page #eceef1, surface #ffffff, text #15171b (15.4 on page), muted #4d545e (6.6), links #0b57b0
  (6.0), control edges #6b7380 (4.1), and amber as text, focus ring and key edge darkened to #7a4d00 (6.3); the amber
  keys and the aluminium panels are the same in both.

| Role | Value | Contrast |
|---|---|---|
| page `--rs-bg` | #15171b | — |
| surface `--rs-surface` (cards, fields) | #1e2127 | — |
| text `--rs-fg` | #e8eaee | 14.9 on page, 13.4 on surface |
| muted `--rs-muted` | #a4abb6 | 7.8 on page, 7.0 on surface |
| links `--rs-accent` | #8ec5ff | 9.9 on page |
| amber keys `--rs-button` | #ffb547 | #15171b text on it 10.2; as text 10.2 on page |
| aluminium panels (top bar, footer) | gradient #d9dde3 → #b7bdc5 | text #14171c 9.5–11.4, muted #3c434d 6.0 |
| section label plates | #d7dbe1 on #2a2f37 | 9.7 |
| control edges `--rs-field-line` | #69717d | 3.6 on page (UI needs 3:1) |
| focus ring | #ffb547 on the page, #14171c on the panels | 10.2 / 9.5+ |

Rails, screws, the LED, jacks and the five cable colours (amber, sky, pink, lime, coral) are decoration; the current
page is also bold and underlined, so the LED is never the only cue.

- **Signature:** the rack. The top bar and footer are 1U panels with a screw at each end; rack rails with mounting
  holes run down both sides from 1280px; each catalog card is a module with a coloured cable along its top and a
  matching jack in the corner; section titles are engraved label plates. The Playground form is still a command
  palette (`> POST /api/mcp` prompt line; looks only, no keyboard shortcut).
- Kept: routes, text, catalog data, behaviour (the top bar still stops being sticky on phones); 44px targets, 3px focus rings, reduced motion and forced colors.

## Earlier notes

**2026-11-19: moved onto the shared Reader shell** (see `READER.md`; `src/app/reader-shell.css`,
`src/components/reader-shell.tsx` and `tests/reader-shell.test.tsx` are byte-identical copies from content-techblog-web).
Every page (home catalog, API pages, docs, playground, 404) uses the same tokens, top bar and footer; the old
silk/brass home and slate/gradient inner pages are gone. No status, latency or result counts are shown unless
measured: the Playground shows the real HTTP status of a real request. The notes below describe the earlier look
and are kept for history.

# DevHub design direction

## Product world
DevHub is a live API/MCP routing layer for the Book ecosystem. The page should feel like pulling a physical line from a service fabric: inspect the catalog, read the contract, run the request.

## Visual direction
- Seed: 505a76e5 — assigned textile/drawcord direction.
- Material: near-black silk, warm brass, hairline cable geometry.
- Typography: editorial serif for the promise; Geist Mono for protocol labels and request data.
- Composition: a single request console leads into the API catalog. Card grids are service nodes, not generic SaaS cards.

## Interaction
- Primary CTA opens the existing playground.
- API nodes keep their existing /apis/[id] routes.
- Gold is reserved for live signal, action, and route emphasis.
- Hover lifts a service node slightly; no decorative motion is required.

## Constraints
- Keep API catalog values sourced from src/lib/api-catalog.ts.
- Do not claim uptime or performance that the product does not measure.
- Preserve docs, playground, API detail, and MCP routes.
- Maintain readable contrast and a compact mobile layout.

## Design floor (ADR-0007)

Floor 1.0.0, checked by the reusable `design-floor` CI job against `design-floor.json` (5 widths, 10 routes including the 404 page). Local result at adoption: 12/12 automated rules pass, no waivers. Checker `design-floor` v1.5.11 (`df695c12`).

## Tokens

Vendored unchanged: `src/styles/design-floor/tokens.css` (`css-vars` 1.0.0) and `src/styles/design-floor/aliases/shadcn.css` (`aliases-shadcn` 1.0.0). This app uses the shadcn aliases, not `tailwind/v4.css`. App values live in `src/styles/app-theme.css`.

| Token | Value | Note |
|---|---|---|
| `--color-bg` | `#10100f` | page ink |
| `--color-surface` | `#151514` | service cards |
| `--color-fg` | `#f4f0e7` | primary text |
| `--color-fg-muted` | `#918b81` | secondary text |
| `--color-accent` / `--color-focus` | `#d8a84e` | gold: primary action and focus ring |
| `--color-accent-fg` | `#10100f` | text on gold |
| `--color-border` | `#3b3a35` | hairlines |
| `--font-sans` | Geist, then Noto Sans Thai | Thai glyphs fall back to self-hosted Noto Sans Thai (`src/app/fonts/`, OFL) |
| `--font-serif` | Georgia | headings (not loaded from a font file) |
| `--font-mono` | Geist Mono | protocol labels |

Dark mode: the app is dark by design (single theme, no `data-theme` switch). Some older pages (`/more-projects`) still use Tailwind `dark:` utilities that follow the OS setting; they are not part of the token set.

Waivers: none.


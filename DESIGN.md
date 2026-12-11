# DevHub design

## Identity (2026-12-11): a developer portal at night

**In one line:** dark navy with a dot grid, IBM Plex type, mint keys and a command-palette Playground.

- **Fonts:** IBM Plex Sans (text, 400–700) and IBM Plex Mono (brand, nav, eyebrows, section heads, tags, buttons, code),
  from next/font/google in `src/app/layout.tsx`; the self-hosted Noto Sans Thai stays as the Thai fallback.
- **One theme on purpose:** the navy palette applies in both light and dark colour schemes (`color-scheme: dark`).
  Tokens in `src/app/globals.css` override the Reader shell; `src/app/reader-shell.css` stays byte-identical.

| Role | Value | Contrast |
|---|---|---|
| page `--rs-bg` | #0b1324 | — |
| surface `--rs-surface` (cards, fields) | #111c33 | — |
| code panels `--rs-code-bg` | #070d1a | — |
| text `--rs-fg` | #e7ecf6 | 15.7 on page, 14.3 on surface, 16.4 on code |
| muted `--rs-muted` | #9aa8c2 | 7.7 on page, 7.1 on surface, 8.1 on code |
| links `--rs-accent` | #93c5fd | 10.3 on page, 9.4 on surface |
| mint keys `--rs-button`, `--dh-mint` | #5eead4 | navy text on it 12.5; as text 12.5 on page, 11.5 on surface |
| tag text on tag | #b9c8e6 on #1a2a4a | 8.5 |
| control edges `--rs-field-line` | #5d6f94 | 3.7 on page, 3.4 on surface (UI needs 3:1) |
| focus ring | #5eead4, 3px | 12.5 on page |
| dot grid | #22304d | 1.4 (decorative) |

- **Signature:** the Playground form is a command palette: a dark panel with a `> POST /api/mcp` prompt line and
  `⌘K` / `Ctrl K` keys; the shortcut really moves focus to the API field (`components/playground.tsx`, tested), and
  the select carries `aria-keyshortcuts`. The key hints hide on phones and touch screens. Elsewhere: a `>_` brand mark,
  `#` section heads in mono, catalog cards as service panels with a mint top edge, 8px-cornered keys instead of pills.
- Kept: routes, text, catalog data, behaviour; 44px targets, 3px focus rings, reduced motion and forced colors from the shell.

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


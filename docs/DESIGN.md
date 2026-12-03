# UI design system

The app uses plain CSS with design tokens, a few React UI helpers, and lucide-react icons.

## Files
- `src/styles/tokens.css`: colours, radii, spacing, shadows, motion. Light by default; dark from the system setting or `<html data-theme="dark">`. Never hard-code colours in components; use tokens.
- `src/styles/base.css`: element defaults, type scale (`h1`, `h2`, `.lead`, `.meta`, `.num`).
- `src/styles/components.css`: shared components (below).
- `src/styles/shell.css`: app shell. Sidebar at 960px and up, bottom tab bar below that.
- `src/styles/pages/*.css`: one file per area. Page-specific rules live only there.
- `src/ui/`: `PageHeader`, `ProgressRing`, `toast()`/`Toaster`, `useTheme()`, `usePwa()`.

## Tokens
Surfaces: `--bg` (page), `--surface` (cards), `--surface-2` (hover, inset wells), `--surface-3` (tracks).
Lines: `--border`, `--border-strong`. Text: `--text`, `--text-2` (secondary), `--text-3` (tertiary).
Accent (warm orange): `--accent`, `--accent-hover`, `--accent-soft` (tinted background), `--accent-text` (accent-coloured text with good contrast), `--on-accent`.
Status: `--good`/`--good-soft`, `--bad`/`--bad-soft`, `--warn-soft`/`--warn-text`.
Radii `--r-sm 8 / md 12 / lg 16 / xl 22 / full`. Spacing `--s-1..--s-10` (4px steps). Shadows `--shadow-1..3`. Motion `--ease`, `--dur-1..3`.

## Shared classes
- Buttons: `button` / `.button` (secondary), `.primary`, `.soft`, `.ghost`, `.danger`, sizes `.big` (full width, 56px), `.block`, `.sm`, `.icon` (square). Put a lucide icon inside for an icon button and give it `aria-label`.
- Inputs: `input`, `select` styled; `label` wraps a field and shows its name; `label.check` for checkbox; `label.switch` for a toggle switch.
- Layout: `.row`, `.row.between`, `.row.two`, `.stack`, `.grid.cols-2`, `.grid.cols-3`.
- `.segmented` (pill group; selected child has `.on` or `aria-selected/aria-pressed="true"`), `.segmented.scroll`.
- `.card` (+ `.flat`, `.tight`), `a.card` lifts on hover.
- `.list` > `li` > `.list-row` (`.grow`, `.title`, `.sub`, `.chev`): grouped rows like iOS settings.
- `.badge` (`.ok`, `.now`, `.lock`), `.done`, `.tip` (accent tint), `.notice` (yellow).
- `.stat-row` > `.stat` (`b` number, `span` label), `.progress > i[style=width]`, `ProgressRing`.
- `.empty` empty state (icon + text + optional button).
- `.section-title` (h2 + right side action).

## Rules
- Each page starts with `<PageHeader>`.
- Touch targets at least 44px. Phone first; check 390px wide and 1280px wide.
- Icons from `lucide-react` only, 18–20px in buttons and rows.
- Use `toast('Saved')` for confirmations instead of changing button text.
- Motion is short (120–320ms) and uses `--ease`; `prefers-reduced-motion` is respected globally.
- Copy stays plain. Guitar explanations use guitar words only.

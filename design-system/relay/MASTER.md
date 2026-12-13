# Relay — Bento Workspace Design System (MASTER)

## Aesthetic Direction
- **Style**: Bento Workspace — crisp translucent frosted Bento cards with layered depth, hairline borders, and tactile micro-interactions.
- **Layout**: Focused Single-Column (`max-w-3xl`) with a sticky frosted top bar, Bento Composer zone, Bento Filter & Storage bar, and Bento Drop Stream.
- **Modes**: Full Light & Dark mode parity (`color-scheme: light dark`, `html.dark`).

## Color Tokens
### Light Mode
- Canvas (`--color-desk`): `oklch(96.2% 0.008 248)` (Cool atmospheric slate mist)
- Surface / Card (`--color-cotton`): `oklch(100% 0 0 / 0.86)` (Frosted crisp white)
- Surface Elevated (`--color-paper`): `oklch(98.5% 0.004 248)`
- Surface Recessed (`--color-paper-2`): `oklch(93.8% 0.010 248)`
- Surface Hover (`--color-paper-3`): `oklch(90.5% 0.014 248)`
- Primary Ink (`--color-ink`): `oklch(18% 0.024 258)` (Deep slate)
- Secondary Ink (`--color-ink-2`): `oklch(34% 0.022 256)`
- Muted Ink (`--color-muted`): `oklch(48% 0.018 254)` (WCAG AA >= 4.5:1)
- Hairline Border (`--color-rule`): `oklch(88% 0.012 248)`
- Strong Border (`--color-rule-2`): `oklch(81% 0.016 248)`
- Primary Accent (`--color-accent` / `--color-focus`): `oklch(54% 0.21 260)` (Electric Indigo-Blue)
- Accent Deep (`--color-accent-2`): `oklch(47% 0.21 260)`
- Sync / Live Accent (`--color-sync`): `oklch(58% 0.14 180)` (Vivid Teal)
- Primary Button (`--color-board` / `--color-board-type`): `oklch(18% 0.024 258)` / `oklch(98% 0.004 248)`
- Semantic: Success `oklch(52% 0.15 155)`, Warning `oklch(62% 0.16 70)`, Error `oklch(54% 0.20 25)`

### Dark Mode (`html.dark`)
- Canvas (`--color-desk`): `oklch(13.5% 0.018 258)` (Deep obsidian slate)
- Surface / Card (`--color-cotton`): `oklch(19% 0.020 258 / 0.80)` (Frosted dark slate)
- Surface Elevated (`--color-paper`): `oklch(17.5% 0.018 258)`
- Surface Recessed (`--color-paper-2`): `oklch(22.5% 0.022 258)`
- Surface Hover (`--color-paper-3`): `oklch(27% 0.024 258)`
- Primary Ink (`--color-ink`): `oklch(96% 0.006 255)`
- Secondary Ink (`--color-ink-2`): `oklch(82% 0.012 252)`
- Muted Ink (`--color-muted`): `oklch(67% 0.016 250)`
- Hairline Border (`--color-rule`): `oklch(100% 0 0 / 0.09)`
- Strong Border (`--color-rule-2`): `oklch(100% 0 0 / 0.16)`
- Primary Accent (`--color-accent` / `--color-focus`): `oklch(68% 0.17 255)`
- Accent Deep (`--color-accent-2`): `oklch(75% 0.15 252)`
- Sync / Live Accent (`--color-sync`): `oklch(72% 0.14 180)`
- Primary Button (`--color-board` / `--color-board-type`): `oklch(96% 0.006 255)` / `oklch(15% 0.018 258)`

## Typography
- Display / Body: `Plus Jakarta Sans` (`--font-jakarta`)
- Monospace / Metadata: `Geist Mono` (`--font-geist-mono`)

## Geometry & Surfaces
- `--radius-bento`: `20px` (Bento cards, composer shell, modal panels)
- `--radius-card`: `18px` (Drop cards)
- `--radius-tile`: `12px` (Inner Bento tiles, thumbnails, preview frames)
- `--radius-input`: `10px` (Inputs, buttons, chips)
- `--radius-pill`: `9999px` (Badges, segmented controls)

## Motion & Accessibility
- Crisp spring/out transitions (`150ms–260ms`, `cubic-bezier(0.22, 1, 0.36, 1)`).
- No heavy SVG displacement filters or WaterBurst animation.
- Full `prefers-reduced-motion: reduce` support.
- Minimum 44×44px touch targets on mobile, visible `:focus-visible` rings, WCAG AA contrast >= 4.5:1.

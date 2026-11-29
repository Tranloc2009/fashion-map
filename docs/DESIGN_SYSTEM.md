# LOCALFIT — Design System Foundation

**Direction:** Streetwear Editorial × Modern Map Interface

## 1. Color Tokens (60-30-10 Discipline)
Defined in `src/index.css` (`@theme`) and exported in `src/config/designTokens.ts`:
- **Canvas (60%)**: `#F7F7F5` (warm chalk neutral)
- **Structural Surfaces (30%)**: `#FFFFFF` (cards/sheets), `#EFEFEB` (muted surface), `#E3E3DD` (hairline borders)
- **Ink**: `#111111` (primary), `#575752` (secondary), `#787872` (tertiary)
- **Accent (10%)**: `#C83E2B` (vermilion editorial accent), `#1D4ED8` (cobalt utility highlight)
- **Category Map Markers**: Vintage `#B45309`, Thrift `#15803D`, Secondhand `#0F766E`, Streetwear `#111111`, Local Brand `#C83E2B`, Avant-Garde `#3730A3`

## 2. Typography (2+1 Pairing)
- **Display**: `Bricolage Grotesque` (balanced headlines, `text-wrap: balance`)
- **Body**: `Plus Jakarta Sans` (15–16px prose, readable UI controls)
- **Mono**: `JetBrains Mono` (`tabular-nums` strictly for VND price bands, coordinates, metrics, and ledger tables)

## 3. Editorial Restraint Rules
- **Zero-Pill Metadata**: Render shop category, district, verified flag, and dates as unboxed inline text separated by `·` rather than pill clusters.
- **Interactive Filter Buttons**: Category and district filters use native `<button aria-pressed>` controls with clear active inversion (`#111111` background).
- **Responsive Shell**:
  - Desktop: 3-zone sticky top bar (`64px`) + multi-column grids / split map sidebar (`400px–430px`).
  - Mobile: Compact `52px` top bar + `60px` fixed bottom nav (`112px` aggregate < 15% of 844px viewport) + draggable `BottomSheet` for map previews.

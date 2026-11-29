# LOCALFIT — High-End Visual Redesign V2 Report

**Branch:** `redesign/localfit-visual-v2` (branched cleanly from `main` at `0d019c7`; `main` untouched)  
**Creative Direction:** High-End Urban Fashion Discovery Platform — Brutalist Editorial × Streetwear Magazine × Saigon Street Culture

---

## 1. Unified V2 Visual System

Synchronized across `src/config/designTokens.ts`, `src/index.css`, shared primitives (`Button`, `Primitives`, `AppShell`, `UserMenu`, `GlobalSearch`, `ShopCard`), and all three primary discovery surfaces:

- **Color Architecture:**
  - Deep Obsidian / Charcoal: `#0A0A09` (`obsidian`), `#141413` (`obsidian-surface`), `#262623` (`obsidian-border`)
  - Warm Editorial Paper: `#F4F1EA` (`canvas`), `#FFFFFF` (`surface`), `#EAE6DC` (`surface-muted`)
  - Signal Orange-Red: `#E63B1E` (`accent`), `#C72E14` (`accent-hover`)
  - Architectural `1px` Hairlines: `#D8D3C8`
- **Typography & Editorial Framing:**
  - Monumental `Bricolage Grotesque` display headlines (`clamp(2.85rem, 8.4vw, 7.4rem)`), `Plus Jakarta Sans` editorial body, `JetBrains Mono` issue numbering (`01`, `02`, `03`), coordinates, and tabular VND price ranges.
  - Sharp architectural corners (`rounded-sm` / `rounded-none`), full-bleed photography, secondary photo hover crossfades, and honest `ILLUSTRATIVE` photography disclosure labels.
- **12/12 Unique Shop Primary Imagery:**
  - All 12 seeded Ho Chi Minh City shops in `server/data/hcmcSeed.ts` now carry 12 completely distinct editorial primary photographs (verified by automated unit test assertion `uniquePrimaryUrls.size === HCMC_SHOPS.length`).

---

## 2. Page-by-Page Redesign Summary

### Homepage (`/`)
- **Full-Bleed Cinematic Hero:** Obsidian navigation chrome (`headerTone="obsidian"`) seamlessly leading into a full-bleed Chung Cư editorial campaign hero (`saigon_cinematic_hero_wide`), oversized overlapping `SAIGON / STREET ARCHIVE` typography (`TextAnimate`), floating EN/VI search command bar, signal orange-red `ShimmerButton` (`EXPLORE SAIGON MAP`), and horizontally scrollable district jump rail.
- **Editorial Storytelling & Discovery Rhythm:** Brutalist category strip, asymmetric `BentoGrid` + `MagicCard` showcase, numbered Trending gallery (`BlurFade`), full-bleed obsidian Hidden Gems lookbook, interactive VND Budget Hunter (`Under 100K` / `Under 200K` / `Under 500K`), Collections & Walking Routes index, and Community Pulse (`AnimatedList`, `AnimatedBeam`, and desktop `Dock`).

### Discovery (`/discover` & `/shops`)
- **Obsidian Editorial Masthead:** Full-bleed dark masthead (`DISCOVER SAIGON`) with EN/VI search, autocomplete, recent searches, collapsible Filters drawer (collapsed by default), and direct Map handoff preserving active filters.
- **Variable-Scale Editorial Grid:** Sleek warm-paper category and VND budget rail above a magazine-rhythm grid pairing 2-column panoramic dark spreads (`featured` variant) with tall `4:5` portrait shop plates.

### Interactive Map (`/map`)
- **MapLibre GL JS & `mapState.ts` 100% Preserved:** Existing vector map engine, clustering, camera persistence, bounds search, and fallback logic untouched (`LocalfitMap.tsx` and `mapState.ts` preserved).
- **Editorial Atlas UI:** Obsidian `SAIGON FASHION ATLAS` sidebar header, warm-paper search & filter controls, numbered portrait-thumbnail shop rows with `#E63B1E` active indicator bar, desktop `MagicCard`-framed `ShopPreviewPanel`, and unclipped mobile half-sheet preview (`54dvh`) with floating search, obsidian/signal-red chips, and List/Map switcher.

---

## 3. Before vs. After Visual Evidence

All screenshots are stored in `docs/screenshots/redesign-v2/`:

| Surface | Viewport | Before (`main`) | After (`redesign/localfit-visual-v2`) |
| :--- | :--- | :--- | :--- |
| **Homepage** | `1440×900` | `docs/screenshots/redesign-v2/before-home-desktop.png` | `docs/screenshots/redesign-v2/after-home-desktop.png` |
| **Homepage (Bento)** | `1440×900` | — | `docs/screenshots/redesign-v2/after-home-bento-desktop.png` |
| **Homepage** | `390×844` | `docs/screenshots/redesign-v2/before-home-mobile.png` | `docs/screenshots/redesign-v2/after-home-mobile.png` |
| **Discovery** | `1440×900` | `docs/screenshots/redesign-v2/before-discover-desktop.png` | `docs/screenshots/redesign-v2/after-discover-desktop.png` |
| **Discovery** | `390×844` | `docs/screenshots/redesign-v2/before-discover-mobile.png` | `docs/screenshots/redesign-v2/after-discover-mobile.png` |
| **Map** | `1440×900` | `docs/screenshots/redesign-v2/before-map-desktop.png` | `docs/screenshots/redesign-v2/after-map-desktop.png` |
| **Map** | `390×844` | `docs/screenshots/redesign-v2/before-map-mobile.png` | `docs/screenshots/redesign-v2/after-map-mobile.png` |

---

## 4. Verification Results

- **Unit Tests (`npm test`):** `85 / 85` passing (including strict 12/12 unique primary image diversity test and all map/discovery/Vietnam diacritic search suites).
- **TypeScript (`npm run lint` / `tsc --noEmit`):** `0` errors.
- **Production Build (`npm run build`):** Succeeded cleanly.
- **Live Browser Audit (`playwright-cli` on `http://localhost:3000`):**
  - `0` console errors, `0` uncaught page errors.
  - `0` broken images across all audited routes.
  - `0px` horizontal overflow across `360px`, `390px`, `430px`, `768px`, `1024px`, and `1440px` on `/`, `/discover`, and `/map`.
  - Verified interactive Budget Hunter tabs, Vietnamese `Thảo Điền` search + Map handoff, Map shop preview selection, and mobile List/Map toggle.

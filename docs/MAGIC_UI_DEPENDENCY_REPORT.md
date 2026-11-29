# LOCALFIT — Magic UI Dependency Report

## 1. Dependency Strategy
Before installing any package, all 10 official Magic UI registry manifests (`https://magicui.design/r/<slug>.json`) were audited against LOCALFIT's existing `package.json`.

Key outcome: **All motion-driven Magic UI components natively import from `motion/react`**, matching LOCALFIT's pre-installed `motion@^12.23.24`. Zero duplicate animation libraries (`framer-motion`), icon libraries (`@radix-ui/react-icons`), or theme wrappers (`next-themes`) were installed.

## 2. Packages Added (4 Lightweight Utilities)

| Package | Installed Version | Used By | Justification |
|---|---|---|---|
| `clsx` | `^2.1.1` | `src/lib/utils.ts` (`cn`), 9 Magic UI components | Conditional class composition helper required by official Magic UI / shadcn pattern |
| `tailwind-merge` | `^3.7.1` | `src/lib/utils.ts` (`cn`), 9 Magic UI components | Safe Tailwind CSS 4 utility class conflict resolution |
| `class-variance-authority` | `^0.7.1` | `dock.tsx`, `rainbow-button.tsx` | Official variant styling API (`cva`) used directly in upstream source |
| `@radix-ui/react-slot` | `^1.5.0` | `rainbow-button.tsx` | Official polymorphic `asChild` support used directly in upstream source |

## 3. Existing Dependencies Reused (Zero Duplicates)

| Existing Package | Version in `package.json` | Reused By |
|---|---|---|
| `motion` (`motion/react`) | `^12.23.24` | `magic-card`, `text-animate`, `blur-fade`, `dock`, `animated-list`, `animated-beam`, `shimmer-button`, `rainbow-button`, `animated-grid-pattern` |
| `lucide-react` | `^0.546.0` | `bento-grid`, `MagicUiShowcasePage` (replaced `@radix-ui/react-icons`) |
| `react` / `react-dom` | `^19.0.1` | All 10 Magic UI components |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.3` | `@theme` tokens & `@theme inline` keyframes in `src/index.css` |

## 4. Deliberately Avoided Packages
- `framer-motion` — avoided; `motion` v12 already provides `motion/react`.
- `@radix-ui/react-icons` — avoided; replaced `ArrowRightIcon` in `bento-grid.tsx` with existing `lucide-react` `ArrowRight`.
- `next-themes` — avoided; LOCALFIT is a Vite React SPA with editorial daylight tokens.
- `shadcn` UI `button.tsx` — avoided; preserved existing `src/components/ui/Button.tsx` without collision.
- Package manager preserved as `npm` / `npx` (not migrated to `pnpm` or `bun`).

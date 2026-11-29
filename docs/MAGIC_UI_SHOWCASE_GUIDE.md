# LOCALFIT — Magic UI Showcase Guide

## 1. Accessing the Dev-Only Showcase
Start the local development server (`npm run dev`) and open:

```text
http://localhost:3000/__dev/magic-ui-showcase
```

> **Production Safety**: This route is mounted only when `import.meta.env.DEV` is `true` and `import.meta.env.MODE !== 'production'`. In production builds it is omitted and resolves to the standard 404 page.

## 2. Global Review Controls
The top review bench provides three Product Owner inspection controls:
1. **Desktop Preview / Mobile 390px Frame**: Constrains every component preview stage into a `390px` mobile frame on desktop monitors so you can compare responsive stacking side-by-side without resizing the browser.
2. **Reduced Motion (`System` / `Simulated ON`)**: Switches `<MotionConfig reducedMotion="always">` and `data-reduced-motion="true"` to verify every component's static, calm fallback state.
3. **Loading Skeletons (`OFF` / `ON`)**: Previews editorial loading skeletons for data-backed components (`Bento Grid`, `Magic Card`, `Blur Fade`, `Animated List`).

## 3. Component-by-Component Review Guide

| # | Component | LOCALFIT Showcase Demo | Interactive Controls | Editorial Policy |
|---|---|---|---|---|
| 01 | Bento Grid | Vintage, Thrift, Streetwear, Local Brands mosaic | Loading skeleton toggle, Desktop/Mobile frame | Core Editorial |
| 02 | Magic Card | Khu 14 Vintage Archive, Tinh Tram Studio, Monolith Atelier | `Gradient` vs `Orb` highlight mode | Core Editorial |
| 03 | Text Animate | Saigon hero headline (`Bricolage Grotesque`) | `blurInUp`, `fadeIn`, `slideUp`, `blurIn`, `Replay` | Core Editorial |
| 04 | Blur Fade | 4-card Saigon boutique lookbook grid | `Replay Stagger Reveal`, Loading skeletons | Core Editorial |
| 05 | Dock | Discover, Map, Shops, Check-ins, Saved quick switcher | `Magnification ON/OFF`, active shortcut click | Optional Desktop Only (never replaces mobile bottom nav) |
| 06 | Animated List | Verified Saigon community check-in stream | `Push New Check-in`, `Replay Feed`, Loading skeletons | Selective Enhancement |
| 07 | Animated Beam | Shoppers / Scouts / Shops -> LOCALFIT Core -> Map & Verified Index | `Direction: Forward/Reverse`, `Duration: 4.5s/2.5s` | Selective Enhancement (never overlaid on live map) |
| 08 | Shimmer Button | `Explore Saigon Map` primary discovery CTA | `Obsidian Ink` vs `Saigon Brick`, `Speed: 3.2s/1.8s` | Selective Enhancement (max 1 primary CTA per screen) |
| 09 | Rainbow Button | `Featured Editorial Drop` promotional CTA | `Default` vs `Outline` variant | Showcase Only — avoid excessive use in production |
| 10 | Animated Grid Pattern | Subtle drafting-grid backdrop behind District 1 editorial hero | `Active Squares: 32/16`, `Max Opacity: 0.24/0.14` | Selective Enhancement (never overlaid on live map) |

## 4. Next Step (Approval Gate)
No existing user-facing screens (Homepage, Discovery, Map, Shop Detail) have been redesigned yet. Once you approve which components and intensities fit LOCALFIT's Saigon editorial direction, the next phase can selectively integrate approved components into target views while keeping all map, search, and backend logic intact.

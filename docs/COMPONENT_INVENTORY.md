# LOCALFIT — Component Inventory

| Component | Path | Purpose |
| :--- | :--- | :--- |
| `Button` | `src/components/ui/Button.tsx` | Primary, secondary, ghost, danger button with loading state & 44px touch targets. |
| `FormField`, `Input`, `Select`, `Textarea` | `src/components/ui/Input.tsx` | Accessible form controls with `<label>`, error alerts, and hints. |
| `Card`, `Modal`, `BottomSheet` | `src/components/ui/Primitives.tsx` | Editorial hairline containers, accessible dialog modal, mobile bottom sheet. |
| `FilterButtonGroup` | `src/components/ui/Primitives.tsx` | Interactive category/filter toggles (`aria-pressed`). |
| `SkeletonBlock`, `ShopGridSkeleton` | `src/components/ui/Primitives.tsx` | Loading placeholders for grids and tables. |
| `EmptyState`, `ErrorState` | `src/components/ui/Primitives.tsx` | Consistent empty and retryable error states across all routes. |
| `ResilientImage` | `src/components/ui/Primitives.tsx` | Zero-broken-image wrapper with `no-referrer` and styled fallback surface. |
| `ToastProvider`, `useToast` | `src/components/ui/Toast.tsx` | Accessible `aria-live` toast notification system. |
| `AppShell` | `src/components/layout/AppShell.tsx` | 3-zone desktop header, sitemap footer, and mobile 4-tab bottom navigation. |
| `PortalLayout` | `src/components/layout/PortalLayout.tsx` | Responsive sidebar layout for User, Contributor, Admin, and Business portals. |
| `LocalfitMap` | `src/components/map/LocalfitMap.tsx` | MapLibre GL JS canvas with GeoJSON clustering, category markers, Geolocation API, and Saigon fallback. |
| `ShopCard` | `src/components/shops/ShopCard.tsx` | Editorial 4:3 shop card with zero-pill metadata and save bookmark handler. |
| `ShopPreviewPanel` | `src/components/shops/ShopPreviewPanel.tsx` | Map sidebar & mobile bottom sheet shop detail preview with external directions. |

# LOCALFIT — API Contracts

All backend endpoints are served under `/api/*` by `server.ts` and consumed via `src/services/api.ts`.

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Safe runtime diagnostics (`supabaseConfigured`, `geoapifyConfigured`, `mapProvider`, `shopCount`). Never returns secrets. |
| `GET` | `/api/taxonomy` | Public | Returns `{ categories, styles, areas }` for Ho Chi Minh City. |
| `GET` | `/api/shops` | Public | Filterable shop list (`q`, `category`, `style`, `area`, `priceTier`). |
| `GET` | `/api/shops/:slug` | Public | Full shop profile `{ shop, reviews, checkins, relatedShops }`. |
| `GET` | `/api/routes` | Public | Curated Ho Chi Minh City shopping routes. |
| `GET` | `/api/collections` | Public | Public curated shop collections. |
| `GET` | `/api/deals` | Public | Active verified in-store drops & deals. |
| `GET` | `/api/checkins` | Public | Recent community and GPS check-in feed. |
| `POST` | `/api/checkins` | Authenticated | Zod-validated (`checkinSchema`) check-in creation. |
| `GET` | `/api/submissions` | Contributor/Staff | List shop submissions. |
| `POST` | `/api/submissions` | Authenticated | Zod-validated (`shopSubmissionSchema`) shop submission intake. |
| `POST` | `/api/admin/submissions/:id/review` | Moderator/Admin | Moderates submission; returns `403` if `reviewerId === submittedBy` or insufficient role. |
| `GET` | `/api/geocode?q=` | Public | Server-side Geoapify Geocoding proxy (falls back to HCMC local index when unconfigured). |
| `GET` | `/api/reverse-geocode?lat=&lng=` | Public | Server-side Geoapify Reverse Geocoding proxy with HCMC district fallback. |
| `GET` | `/api/contributor/overview` | Contributor | Campaigns, tasks, submissions, `pointsLedger`, and `rewardLedger`. |
| `GET` | `/api/admin/overview` | Moderator/Admin | Operational counts, submission queue, campaigns, data quality issues, and ledger audit. |

# LOCALFIT — Decoupled Scout Architecture & Sync Protocol

## 1. Repository & Runtime Separation

LOCALFIT operates as **two strictly independent applications**:

| Concern | LOCALFIT Website (`Tranloc2009/fashion-map`) | LOCALFIT Scout (`Tranloc2009/scrawl-2`) |
| --- | --- | --- |
| Purpose | Lightweight public fashion discovery, search, map & staff review inbox | Private data collection, crawling, media processing & classification |
| Runtime | Cloud/VPS Node.js + Vite SPA (public HTTPS) | Personal Windows PC or independent private VPS |
| Heavy Dependencies | **None** (zero Crawlee, Playwright, SQLite, or crawler workers) | Crawlee, Playwright, Sharp/image compression, SQLite, job workers |
| Storage | Website persistent catalog + Scout inbox store + public persistent media/CDN | Local SQLite database + private raw media workspace |
| Availability | 100% operational when Scout is completely offline | Runs on demand / scheduled campaigns; queues retries if website is unreachable |

Public website traffic **never** contacts Scout at runtime. All browsing, search, shop profiles, and MapLibre map views read exclusively from LOCALFIT's own published catalog and persistent public media storage/CDN.

---

## 2. Dual Integration Modes (Local Pilot vs. Production HTTPS)

### Local Development Pilot (`LOCALFIT_SCOUT_MODE=local`)
Preserves the existing localhost-only workflow (`127.0.0.1` server binding) so local testing between `scrawl-2` and `fashion-map` works out of the box:
```env
LOCALFIT_SCOUT_MODE=local
LOCALFIT_SCOUT_DATA_FILE=./.local-data/scout-inbox.json
LOCALFIT_SCOUT_MEDIA_DIR=./.local-data/scout-media
LOCALFIT_SCOUT_IMPORT_KEY=<min-24-char-server-secret>
LOCALFIT_SCOUT_REVIEW_KEY=<distinct-min-24-char-local-key>
```
- Legacy JSON array pilot files (`Draft[]`) are migrated automatically in-place to the version-2 inbox schema without losing existing collected data.

### Secure Production Mode (`LOCALFIT_SCOUT_MODE=production`)
Designed for remote server-to-server synchronization from a Windows machine or private VPS over HTTPS:
```env
NODE_ENV=production
LOCALFIT_SCOUT_MODE=production
LOCALFIT_SCOUT_DATA_FILE=/var/lib/localfit/scout-inbox.json
LOCALFIT_SCOUT_MEDIA_DIR=/var/lib/localfit/scout-media
LOCALFIT_SCOUT_IMPORT_KEY=<min-32-char-random-secret>
LOCALFIT_SCOUT_TRUSTED_ENDPOINTS=https://api.localfit.vn,https://localfit.vn
LOCALFIT_SCOUT_TRUSTED_MEDIA_HOSTS=cdn.localfit.vn,*.supabase.co
LOCALFIT_STAFF_ADMIN_EMAIL=admin@localfit.vn
LOCALFIT_STAFF_ADMIN_PASSWORD=<strong-staff-password>
```
Security safeguards enforced automatically in `production` mode:
1. **HTTPS Mandatory**: Plain HTTP requests to Scout sync routes are rejected (`403`).
2. **Trusted Destination Endpoints**: Requests whose host does not match `LOCALFIT_SCOUT_TRUSTED_ENDPOINTS` are rejected (`403`).
3. **Dedicated Import Credential**: Verified with constant-time `timingSafeEqual`. Never accepted on admin routes and never bundled into frontend code (`VITE_*` is never used).
4. **Real Staff Authentication**: Local review keys are disabled. Staff sign in with scrypt-verified credentials (env-configured in production, with first-run claims available in the local pilot) using in-memory `Authorization: Bearer stf_...` session tokens (never persisted to `localStorage`/`sessionStorage`).
5. **No Auto-Publication**: Every synced store enters `status: "pending"` and requires explicit staff approval in `ScoutDraftInbox`.

---

## 3. Server-to-Server Synchronization Protocol (for `scrawl-2`)

All Scout -> Website requests send:
- `Authorization: Bearer <LOCALFIT_SCOUT_IMPORT_KEY>`
- `Content-Type: application/json`
- `X-Scout-Idempotency-Key: <batch-uuid>` (optional)
- `X-Scout-Version: <semver>` (optional)

### Endpoints

| Method & Path | Purpose |
| --- | --- |
| `POST /api/scout/sync/heartbeat` | Reports Scout online health & updates connection indicator |
| `POST /api/scout/media` | Uploads compressed, rights-verified JPEG/PNG/WebP (<=2MB, magic-byte verified, SHA-256 deduplicated) to persistent website storage and returns `/api/scout/media/<uuid>.<ext>` |
| `GET /api/scout/media/:filename` | Public immutable media route served directly by LOCALFIT (works while Scout is offline) |
| `POST /api/scout/drafts` | Single-shop synchronization (supports `images`, `brandGroupId`, `branchLabel`, incremental `contentHash`) |
| `POST /api/scout/sync/bulk` | Bulk, multi-branch, and incremental synchronization (`items[]`, `batchId`, `syncType`, per-item outcome & retry flags) |
| `GET /api/scout/status` | Non-secret status summary (`enabled`, `mode`, `connectionStatus`, counts) |

### Image Pipeline Rules
- Scout downloads, resizes, and compresses images locally on the Scout machine.
- Only images with explicit `usageRights` (`owner_approved`, `public_storefront`, `creative_commons`, `editorial_licensed`) and `sourceUrl` are accepted.
- Scout either uploads approved images to external persistent object storage/CDN (matching `LOCALFIT_SCOUT_TRUSTED_MEDIA_HOSTS`) or transfers them via `POST /api/scout/media`.
- URLs pointing to `localhost`, `127.0.0.1`, RFC1918 private IPs, or link-local addresses are strictly rejected so public website visitors never load images from the Scout machine.

### Duplicate Prevention & Multi-Branch Support
- Same `scoutId`, identical normalized name + street address, or <150m GPS radius with matching name, phone, or Instagram handle are flagged as duplicates and blocked from accidental publication (`409`).
- Distinct branches sharing a `brandGroupId` at separate addresses (>150m apart) with distinct `branchLabel` values sync and publish cleanly without false duplicate collisions.

---

## 4. Database Persistence & Migration

- **Built-in Persistent Store**: Atomic temporary-file writes (`0o600` + `renameSync`) persist drafts, published Scout shops, sync history, retry queues, and claimed staff hashes in `LOCALFIT_SCOUT_DATA_FILE`, with binary media files stored in `LOCALFIT_SCOUT_MEDIA_DIR`.
- **PostgreSQL / Supabase Production Schema**: See `/supabase/migrations/202611300003_scout_sync_tables.sql` for relational tables (`scout_drafts`, `scout_media_assets`, `scout_sync_runs`, `scout_retry_queue`) with staff-only Row Level Security.

---

## 5. Verification & Acceptance Tests

Run all unit tests and the 2-process end-to-end acceptance suite:
```bash
npm test
```
`server/scoutIntegration.test.ts` launches an independent Scout HTTP service and an independent LOCALFIT Website server on separate ports to verify all 10 acceptance criteria, including complete Scout shutdown while published catalog entries and images remain fully operational.

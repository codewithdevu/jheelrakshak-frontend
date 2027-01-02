# JheelRakshak

**Smart Lake Protection & Civic Grievance Management Platform**
*Report. Track. Protect.*

JheelRakshak is a Civic-Tech web platform for reporting, routing, and resolving environmental threats around Udaipur's lakes (such as Lake Pichola and Fateh Sagar Lake). Citizens submit geo-tagged photo reports, a dedicated BullMQ worker performs geospatial ward lookup, rule-based prioritization, duplicate detection, and officer assignment, and citizens, officers, and admins collaborate in real time via Socket.IO.

---

## Live Deployments

| Service | Platform | URL | Health / Readiness Endpoint |
| --- | --- | --- | --- |
| **Frontend Web App** | Vercel | https://jheelrakshak-frontend.vercel.app | `/` |
| **Backend HTTP & Socket.IO API** | Render | https://jheelrakshak-api.onrender.com | `GET /api/health`, `GET /api/health/ready` |
| **Dedicated BullMQ Worker** | Render | https://jheelrakshak-worker.onrender.com | `GET /health` |

> **Current Verification Scope:** Live HTTP liveness/readiness probes (`200`), Worker `/health` (`200`), public pages (`/`, `/map`, `/login`, `/register`), and unauthenticated API/route gating (`401` / `/login` redirect) have been verified on production. Full end-to-end complaint submission, worker triage, and authenticated Citizen/Officer/Admin portal workflows have passed automated local/offline test suites, and have **not yet been executed live against production** (`total: 0` live complaints).

---

## System Architecture

```mermaid
flowchart LR
  User["Browser Client (Next.js App Router)"]
  API["Express API + Socket.IO Server (dist/server.js)"]
  Redis["Managed Redis / Upstash (BullMQ, Pub/Sub, Rate Limiters, Locks)"]
  Worker["Dedicated BullMQ Worker + Recovery Scheduler (dist/worker.js)"]
  Mongo["MongoDB Atlas (2dsphere Geospatial + Outbox + Audit History)"]
  Cloud["Cloudinary (EXIF-Stripped Before/After Media)"]

  User -->|"HTTPS + HttpOnly Cookie (jr_token)"| API
  User <-->|"WebSocket / Socket.IO (withCredentials)"| API
  API -->|"Enqueue PROCESS_NEW_COMPLAINT"| Redis
  API -->|"Publish / Subscribe EVENTS_CHANNEL"| Redis
  API -->|"Read / Write Documents"| Mongo
  API -->|"Stream Sanitized Uploads"| Cloud
  Worker -->|"Consume PROCESS_NEW_COMPLAINT"| Redis
  Worker -->|"Triage, Assign, Recover Outbox"| Mongo
  Worker -->|"Emit Real-Time Events"| Redis
```

---

## User Roles & Portals

### 1. Citizen (`citizen`)
- Register and authenticate via `HttpOnly` cookie sessions (`jr_token`).
- Submit geo-tagged complaints with image uploads at `/citizen/report`.
- Track complaint status (`pending`, `in_progress`, `resolved`), sanitized processing timeline, and officer resolution evidence at `/citizen/dashboard`, `/citizen/complaints`, and `/citizen/complaints/[id]`.
- Manage synchronized real-time notification alerts at `/citizen/notifications`.

### 2. Municipal Ward Officer (`officer`)
- View complaints assigned to their ward at `/officer/dashboard`, `/officer/complaints`, and `/officer/map`.
- Open complaint details (`/officer/complaints/[id]`), transition work to `in_progress`, upload EXIF-stripped resolution proof (`afterImage` + `resolutionNotes`), and mark complaints `resolved`.
- Receive and manage live assignment alerts in `/officer/notifications`.

### 3. Administrator (`admin`)
- Monitor complaint metrics, queue outcomes, and demo vs. official zone breakdown at `/admin/dashboard`.
- Manage wards (`/admin/wards`) and officers with active Ward assignments (`/admin/officers`).
- Review and manually assign unmatched, deactivated-officer, or out-of-zone complaints at `/admin/manual-review`.

### Public Access
- `/` (Landing Page with live public stats and map preview)
- `/map` (Anonymized public complaint map centered on Udaipur at `[24.5854, 73.7125]`)
- `/login` and `/register`

---

## Complaint Lifecycle & BullMQ / Redis Processing

1. **Submission (`POST /api/complaints`)**: The API validates GPS coordinates and image magic bytes, strips EXIF/GPS metadata, uploads the image to Cloudinary, and stores the complaint in MongoDB with `status: "pending"`, `processingStatus: "queued"`, and `assignmentStatus: "unassigned"`, along with an outbox record.
2. **Queue Enqueue (`PROCESS_NEW_COMPLAINT`)**: The API enqueues a deterministic BullMQ job (`jobId: complaintId`, prefix `BULLMQ_QUEUE_PREFIX`) into Redis and emits `complaint.received` to the citizen and admin Socket.IO rooms.
3. **Worker Consumption (`dist/worker.js`)**: The dedicated worker (`concurrency: 5`) atomically claims queued/failed or stale (`>5m`) `processing` complaints in MongoDB and executes four pipeline steps recorded in `processingHistory`:
   - `ward_lookup`: Turf.js point-in-polygon lookup against active database `Ward` polygons (or illustrative `DEMO_WARDS` fallback when no database wards exist).
   - `priority_calculation`: Rule-based assignment (`high`, `medium`, `low`) by category.
   - `duplicate_detection`: Geospatial check for recent nearby complaints in the same category.
   - `officer_assignment`:
     - If matched to an active database ward with an active officer assigned to that ward, sets `assignmentStatus: "assigned"`, `processingStatus: "completed"`, upserts an officer notification, and emits `complaint.assigned`.
     - Otherwise, sets `assignmentStatus: "manual_review"`, `requiresManualAssignment: true`, `processingStatus: "completed"`, records `manualReviewReason`, notifies admins, and emits `complaint.manual_review_required`.
4. **Recovery & Notifications**: The worker's `startRecoveryScheduler()` (every `60s` when `ENABLE_RECOVERY_SCHEDULER` is enabled) re-enqueues pending outbox entries or stale `processing` records safely without duplicating notifications or status updates. Redis also backs fail-closed rate limiting, per-account login throttling, distributed ward locks, and cross-instance Socket.IO Pub/Sub.

---

## Demo Lake Zones vs. Official Municipal Boundaries

> **Important Geographic Disclaimer:** The default zone polygons defined in `backend/src/seeds/demoWards.ts` (`DEMO_WARDS`: `DEMO-PICHOLA`, `DEMO-FATEHSAGAR`, and `DEMO-AMBAMATA`) are **illustrative demonstration lake zones only — NOT official Udaipur municipal ward boundaries**.

- In-memory `DEMO_WARDS` fallbacks are flagged with `isDemoWardFallback: true` / `isDemoZone: true` and are routed to **Admin Manual Review** rather than automatic officer assignment.
- Production deployments intended for official civic use must supply verified municipal GeoJSON polygons via `SEED_WARDS_FILE` when running `npm run seed:prod`.

---

## Health & Readiness Endpoints

| Service | Endpoint | Expected HTTP Status | Checks Reported |
| --- | --- | --- | --- |
| **Backend API** | `GET /api/health` | `200` | Express liveness (`{ success, service, status }`) |
| **Backend API** | `GET /api/health/ready` | `200` or `503` | Bounded config validation, MongoDB `ping`, and Redis `PING` (`checks: { config, mongodb, redis }`) |
| **BullMQ Worker** | `GET /health` (or `HEAD /health`) | `200` or `503` | Worker running state and bounded Redis `PING` (`checks: { worker, redis }`, `uptimeSeconds`) |

---

## Local Setup & Environment Variables

### 1. Environment Configuration (Names Only)

Create local untracked env files from the provided example templates (`frontend/.env.local.example`, `backend/.env.example`, `backend/.env.test.example`). **Never commit real credentials.**

**Frontend (`frontend/.env.local`):**
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_SOCKET_URL`
- `ENABLE_HSTS` (optional outside Vercel when serving HTTPS)

**Backend (`backend/.env`):**
- `PORT`
- `NODE_ENV`
- `MONGODB_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `FRONTEND_URL`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_FOLDER`
- `REDIS_URL`
- `BULLMQ_QUEUE_PREFIX`
- `ENABLE_RECOVERY_SCHEDULER` (optional; defaults to `false` on HTTP server and `true` on dedicated worker)

**Production Seeding Only (`npm run seed:prod`):**
- `SEED_ADMIN_NAME`
- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `SEED_WARDS_FILE`
- `SEED_PRODUCTION_CONFIRM`

### 2. Run Locally (Three Terminals)

```bash
# Terminal 1 — Backend HTTP + Socket.IO API (port 5000)
cd backend
npm install
npm run dev

# Terminal 2 — Dedicated BullMQ Worker + Recovery Scheduler
cd backend
npm run dev:worker

# Terminal 3 — Next.js Frontend (port 3000)
cd frontend
npm install
npm run dev
```

### 3. Verification Commands

```bash
# Frontend checks
cd frontend
npm run typecheck
npm run lint
npm test
npm run build

# Backend checks (uses isolated NODE_ENV=test configuration)
cd backend
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Leaflet / React Leaflet, Socket.IO Client, Lucide React
- **Backend:** Node.js, Express 5, TypeScript, MongoDB / Mongoose, BullMQ, `ioredis`, Socket.IO, Turf.js, Cloudinary, Multer, Zod, Helmet

---

## Continuous Integration (GitHub Actions)

Workflow: [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (runs on pushes and pull requests to `main`, Node.js 22, read-only permissions, no deployments or secrets).

- **Checks:** `npm ci`, ESLint (`npm run lint`), TypeScript (`npm run typecheck`), unit tests (`npm test`), Next.js production build (`npm run build`), and dependency audit visibility (`npm audit --omit=dev --audit-level=high`).
- **Run locally:** `npm run lint && npm run typecheck && npm test && npm run build`

# Campus Lost & Found

A complete full-stack campus lost & found platform where students, faculty and administrators can report lost belongings, register found items, search campus listings, review potential matches, submit ownership claims and manage the recovery process.

The application is built with **React + Vite + Tailwind CSS** on the frontend and **FastAPI + SQLAlchemy + SQLite** on the backend. All data is persisted in SQLite, all dashboard statistics come from the API, and every button and form performs a real action.

---

## Table of contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Backend setup](#backend-setup)
- [Frontend setup](#frontend-setup)
- [Demo accounts](#demo-accounts)
- [Environment variables](#environment-variables)
- [How the workflows work](#how-the-workflows-work)
- [API documentation](#api-documentation)
- [Database design](#database-design)
- [Security notes](#security-notes)
- [Testing](#testing)
- [Manual verification checklist](#manual-verification-checklist)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

---

## Features

### Authentication and roles

- Google Sign-In via Firebase Authentication (no passwords are stored or accepted).
- Backend verifies Firebase ID tokens with the Firebase Admin SDK, then issues the app's own JWT.
- Three roles: `student`, `faculty`, `administrator`; new Google accounts default to `student`.
- Emails listed in `ADMIN_EMAILS` are automatically promoted to `administrator` on sign-in.
- Protected frontend routes and role-based backend authorization.
- Current-user endpoint used to restore sessions on page reload.
- Optional configurable college-email restriction.

### Lost and found reporting

- Dedicated report forms for lost and found items.
- Item name, category, description, campus location, item date, optional photo and private identifying details.
- Server-side image validation with Pillow, size limits, safe random filenames and WebP re-encoding.
- Admin moderation queue. New reports and edits are `pending` until approved when moderation is enabled.
- Owners can edit and delete eligible reports. Reports linked to claims are locked to protect the claim workflow.

### Search, filtering and pagination

- Keyword search by item name and description.
- Category, campus location, date range, status and sort filters.
- Separate lost and found feeds with server-side pagination.
- Meaningful loading skeletons, empty states and retryable error states.

### Potential matching

- Modular matching service that compares approved lost and found reports.
- Weighted, explainable score based on category, item-name similarity, description keywords, campus location and date proximity.
- Top matches are stored in `item_matches`; report owners are notified when a new pair is discovered.
- Results are labelled as potential matches, never confirmed ownership, and never expose private details.

### Ownership claims

- Claimants submit private proof of ownership.
- Administrators review claims with the proof visible only to them and the claimant.
- Approving a claim marks the found item as `claimed`, closes competing pending claims and notifies everyone involved.
- Rejection requires administrator remarks.
- Administrators can mark the item as `recovered` to confirm a successful return.
- Users can track claim status and administrator remarks in **My claims**.

### Notifications

- In-app notifications for new matches, claim submission, claim decisions, moderation outcomes and recovery confirmations.
- Unread counts in the sidebar and top bar.
- Mark one or all notifications as read.

### Admin dashboard

- Live statistics for users, lost/found reports, pending moderation, pending/approved/rejected claims, recovered items and matches.
- Seven-day activity chart, category breakdown, recent activity feed and pending claim queue.
- User management with search, role filters and account activation/deactivation.
- Listing management with approve, reject, mark recovered and delete actions.
- Claim management with proof review and approve/reject decisions.

### Interface

- Responsive layouts for desktop, tablet and mobile.
- Modern Tailwind CSS design system with cards, badges, toasts, dialogs, skeletons and empty/error states.
- Accessible labels, focus rings, keyboard-friendly dialogs and clear status messaging.

---

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, JavaScript, Tailwind CSS, React Router DOM, Axios, Lucide React |
| Backend | Python 3.10+, FastAPI, SQLAlchemy 2, Pydantic 2, PyJWT, Firebase Admin SDK, Uvicorn |
| Database | SQLite (`campus_lost_found.db`) |
| Images | Pillow, local storage under `backend/uploads` |
| Tests | pytest, FastAPI TestClient |

---

## Project structure

```text
campus-lost-found/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, lifespan, CORS, static uploads
│   │   ├── config.py               # Environment-backed settings
│   │   ├── database.py             # Engine, session factory, Base, UTC helper
│   │   ├── security.py             # App JWT helpers
│   │   ├── dependencies.py         # DB session, current user, admin guard
│   │   ├── constants.py            # Item categories
│   │   ├── models/                 # SQLAlchemy models and enums
│   │   ├── schemas/                # Pydantic request/response schemas
│   │   ├── routers/                # Auth, users, items, claims, notifications, admin
│   │   └── services/               # Firebase auth, images, matching, notifications, serializers, validation
│   ├── tests/                      # End-to-end API tests
│   ├── uploads/                    # Local uploaded images
│   ├── seed.py                     # Seed admins from ADMIN_EMAILS and optional demo data
│   ├── requirements.txt
│   ├── .env.example
│   └── campus_lost_found.db        # Created on first run / seed
├── frontend/
│   ├── src/
│   │   ├── api/                    # Axios client and service modules
│   │   ├── components/             # Reusable UI components
│   │   ├── context/                # Auth and toast providers
│   │   ├── hooks/                  # Debounce hook
│   │   ├── layouts/                # Auth, user and admin layouts
│   │   ├── lib/                    # Constants and formatting helpers
│   │   ├── pages/                  # All application pages
│   │   ├── App.jsx                 # Route definitions
│   │   ├── main.jsx                # React entry point
│   │   └── index.css               # Tailwind layers and design system
│   ├── public/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── .env.example
├── docs/
│   ├── class-diagram.md            # Mermaid source, relationships and constraints
│   └── class-diagram.png           # Rendered domain class diagram
├── README.md
└── .gitignore
```

---

## Prerequisites

- **Windows PowerShell** (commands below use PowerShell syntax)
- **Python 3.10+** — check with `py -0p`
- **Node.js 20+** and npm — check with `node --version` and `npm --version`
- **Firebase project** with Google sign-in enabled, plus a service-account key for the backend

> The commands below use `py -3.10` to create the virtual environment. Python 3.11 or 3.12 is also fine; Firebase Admin has deprecated Python 3.10 support, so 3.11+ is recommended for new setups.

---

## Backend setup

From the project root:

```powershell
cd C:\Users\yasha\OneDrive\Desktop\campus-lost-found\backend

# Create the virtual environment with Python 3.10
py -3.10 -m venv .venv

# Activate it (if PowerShell blocks scripts, see the note below)
.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip
pip install -r requirements.txt

# Create your local environment file
Copy-Item .env.example .env
```

Edit `backend/.env` and set a long random `SECRET_KEY`. Generate one with:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### Configure Firebase

1. In the [Firebase Console](https://console.firebase.google.com/), create (or open) a project and enable **Authentication → Sign-in method → Google**.
2. Add a **Web app** to the project and copy the config values into `frontend/.env` (see [Frontend setup](#frontend-setup)).
3. Go to **Project settings → Service accounts → Generate new private key** and save the JSON file as `backend/firebase-service-account.json`. This file is a **secret credential** — it is git-ignored and must never be committed, shared or exposed to the frontend. It must contain `"type": "service_account"`; the web app config snippet is **not** a service account key.
4. Set `FIREBASE_PROJECT_ID` and, if needed, `FIREBASE_CREDENTIALS` in `backend/.env`. `FIREBASE_CREDENTIALS` defaults to `./firebase-service-account.json`.
5. List administrator Google accounts in `ADMIN_EMAILS` (comma-separated, case-insensitive), for example `ADMIN_EMAILS=you@campus.edu,registrar@campus.edu`. Only add trusted accounts and enable 2FA on them.

Create the database and demo data:

```powershell
python seed.py --demo
```

Start the backend:

```powershell
python -m uvicorn app.main:app --reload --port 8000
```

- API base URL: <http://127.0.0.1:8000/api>
- Interactive API docs (Swagger UI): <http://127.0.0.1:8000/docs>
- Alternative docs: <http://127.0.0.1:8000/redoc>
- Uploaded images: <http://127.0.0.1:8000/uploads/...>

> **Important:** run backend commands from the `backend` directory. The SQLite path (`sqlite:///./campus_lost_found.db`) and upload directory (`./uploads`) are relative to the working directory.

### If PowerShell blocks activation

Use a process-scoped policy for the current terminal:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Or skip activation and call the interpreter directly:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### Administrator accounts

There is no bootstrap password. Administrators are identified by `ADMIN_EMAILS` in `backend/.env` (comma-separated, case-insensitive). When one of those emails signs in with Google for the first time, the backend creates the account with the `administrator` role. Existing accounts whose email is added to `ADMIN_EMAILS` are promoted on their next sign-in (promotion only, never demotion).

```text
ADMIN_EMAILS=admin@campus.edu,registrar@campus.edu
```

`python seed.py` pre-creates accounts for the emails in `ADMIN_EMAILS` so the admin dashboard has data even before the first Google sign-in.

---

## Frontend setup

Open a second PowerShell window:

```powershell
cd C:\Users\yasha\OneDrive\Desktop\campus-lost-found\frontend

npm install
Copy-Item .env.example .env
npm run dev
```

Open <http://localhost:5173>.

The frontend reads `VITE_API_URL` and the Firebase Web SDK config from `frontend/.env`:

```text
VITE_API_URL=http://127.0.0.1:8000/api
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Get these values from **Firebase Console → Project settings → General → Your apps → Web app**. Restart Vite after changing them. If they are missing, the login page shows a configuration notice instead of the Google button.

### Production build

```powershell
npm run build
npm run preview
```

The build output is written to `frontend/dist`.

---

## Demo accounts

`python seed.py --demo` seeds one administrator from `ADMIN_EMAILS` plus the following demo accounts and realistic sample reports, claims and matches. Passwords are not used — sign in with the matching Google account.

| Role | Email |
| --- | --- |
| Administrator | First email in `ADMIN_EMAILS` (defaults to `admin@campus.edu`) |
| Student | `student@campus.edu` |
| Faculty | `faculty@campus.edu` |
| Student | `diego@campus.edu` |

> Demo accounts only become usable after you sign in with Google using the same email address. To try the admin flow, add your own Google email to `ADMIN_EMAILS` and sign in with it.

The demo seed includes:

- Published lost and found reports, including a laptop that appears in both feeds.
- Pending reports waiting in the moderation queue.
- A pending ownership claim and an approved claim.
- Potential matches generated by the matching service.
- Welcome and claim notifications.

To seed only the administrator accounts from `ADMIN_EMAILS` without demo data:

```powershell
python seed.py
```

To start from a clean database:

```powershell
Remove-Item .\campus_lost_found.db
Remove-Item .\uploads\* -Exclude .gitkeep
python seed.py --demo
```

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `APP_NAME` | `Campus Lost & Found` | Application title |
| `ENVIRONMENT` | `development` | Environment label |
| `SECRET_KEY` | dev placeholder | JWT signing secret — replace before deployment |
| `ALGORITHM` | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Token lifetime (24 hours) |
| `DATABASE_URL` | `sqlite:///./campus_lost_found.db` | SQLAlchemy database URL |
| `UPLOAD_DIR` | `./uploads` | Local image storage directory |
| `MAX_UPLOAD_SIZE_MB` | `5` | Maximum image size |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins |
| `MODERATION_ENABLED` | `true` | New reports/edits require admin approval |
| `REQUIRE_COLLEGE_EMAIL` | `false` | Restrict Google sign-in to the college domain |
| `COLLEGE_EMAIL_DOMAIN` | `campus.edu` | Allowed email domain when enabled |
| `FIREBASE_PROJECT_ID` | — | Firebase project ID |
| `FIREBASE_CREDENTIALS` | `./firebase-service-account.json` | Path to the Firebase service-account JSON |
| `ADMIN_EMAILS` | — | Comma-separated emails auto-promoted to `administrator` |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000/api` | FastAPI API base URL |
| `VITE_FIREBASE_API_KEY` | — | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | — | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | — | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | — | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | — | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | — | Firebase Web app ID |

> Only variables prefixed with `VITE_` are exposed to the browser. Never put the backend `SECRET_KEY` or the service-account JSON in the frontend.

### Turning moderation off

Set `MODERATION_ENABLED=false` in `backend/.env` and restart the backend. New reports are then published immediately, but existing pending items can still be approved or rejected by an administrator.

---

## How the workflows work

### Report lifecycle

```text
pending ──approve──▶ approved ──claim approved──▶ claimed ──mark recovered──▶ recovered
   │
   └──reject──▶ rejected ──edit (moderation on)──▶ pending
```

- `pending` — submitted or edited; visible to the owner and administrators only.
- `approved` — published in the public lost/found feed.
- `rejected` — not published; the owner receives the administrator remarks.
- `claimed` — an ownership claim has been approved; the item is being handed over.
- `recovered` — confirmed returned to its owner.

### Claim lifecycle

1. A user opens an approved found item and selects **Claim this item**.
2. The user submits private proof of ownership.
3. Administrators and the finder are notified.
4. An administrator reviews the proof and approves or rejects the claim.
5. Approval marks the found item `claimed` and closes other pending claims for that item.
6. An administrator marks the item `recovered` after the handover.
7. The claimant and finder receive notifications at every decision point.

A user cannot claim their own found report, submit a second claim for the same item, or review their own claim. Only administrators can access the review endpoint.

### Matching algorithm

The matcher runs whenever an item becomes `approved`. It compares the item against approved items of the opposite type reported by other users.

| Signal | Weight | Method |
| --- | --- | --- |
| Category | 35% | Exact category match |
| Item name | 30% | Normalised string similarity |
| Description keywords | 20% | Jaccard similarity of meaningful tokens |
| Campus location | 10% | Normalised string similarity |
| Date proximity | 5% | Full score within 3 days, reduced up to 30 days |

- Minimum score: `0.35`
- Maximum stored matches per item: `5`
- Scores are rounded and exposed as percentages in the UI.
- Matches are labelled as suggestions. Ownership is only confirmed through the claim workflow.
- The scoring logic lives in `backend/app/services/matching.py` and can be replaced with an AI/embedding model without changing the API.

---

## API documentation

Base path: `/api`

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/firebase` | Public | Exchange a Firebase ID token for an app JWT |
| `GET` | `/auth/me` | Authenticated | Current user profile |

### Users and public data

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/users/dashboard` | Authenticated | Personal stats, recent reports, claims and notifications |
| `GET` | `/stats/public` | Public | Landing-page statistics and recent found items |

### Lost items

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/lost-items` | Authenticated | Create a lost report (`multipart/form-data`) |
| `GET` | `/lost-items` | Authenticated | Search, filter, sort and paginate lost reports |
| `GET` | `/lost-items/{id}` | Owner/admin or published | Lost report details |
| `PUT` | `/lost-items/{id}` | Owner/admin | Update a report (`multipart/form-data`) |
| `DELETE` | `/lost-items/{id}` | Owner/admin | Delete an eligible report |
| `GET` | `/lost-items/{id}/matches` | Owner/admin | Potential matches for a report |

### Found items

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/found-items` | Authenticated | Create a found report (`multipart/form-data`) |
| `GET` | `/found-items` | Authenticated | Search, filter, sort and paginate found reports |
| `GET` | `/found-items/{id}` | Owner/admin or published | Found report details with claim metadata |
| `PUT` | `/found-items/{id}` | Owner/admin | Update an eligible report |
| `DELETE` | `/found-items/{id}` | Owner/admin | Delete an eligible report |
| `GET` | `/found-items/{id}/matches` | Owner/admin | Potential matches for a report |

### Claims

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/claims` | Student/faculty | Submit an ownership claim |
| `GET` | `/claims/my-claims` | Authenticated | Paginated claims submitted by the current user |
| `GET` | `/claims/{id}` | Claimant/admin | Claim details and proof |
| `PUT` | `/claims/{id}/review` | Admin | Approve or reject a pending claim |

### Notifications

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/notifications` | Authenticated | List notifications and unread count |
| `GET` | `/notifications/unread-count` | Authenticated | Unread badge count |
| `PUT` | `/notifications/{id}/read` | Owner | Mark one notification as read |
| `PUT` | `/notifications/read-all` | Authenticated | Mark all notifications as read |

### Administration

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/admin/dashboard` | Admin | Live statistics, charts, activity and pending claims |
| `GET` | `/admin/users` | Admin | Search/filter/paginate users |
| `PATCH` | `/admin/users/{id}` | Admin | Change role, department or active status |
| `GET` | `/admin/items` | Admin | All lost/found reports with moderation data |
| `PUT` | `/admin/items/{id}/approve?item_type=lost\|found` | Admin | Publish a report |
| `PUT` | `/admin/items/{id}/reject?item_type=lost\|found` | Admin | Reject a report with optional remarks |
| `PUT` | `/admin/items/{id}/recover?item_type=lost\|found` | Admin | Mark an approved/claimed item recovered |
| `DELETE` | `/admin/items/{item_type}/{id}` | Admin | Delete a report and its related records |
| `GET` | `/admin/claims` | Admin | Search/filter/paginate all claims |

### Health

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Service metadata |
| `GET` | `/api/health` | Public | Health check |

### Example requests

Sign in with Google in the running frontend, then copy the `id_token` from the `POST /api/auth/firebase` request in the browser network tab and exchange it for an app JWT:

```powershell
$body = @{ id_token = "<firebase-id-token>" } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/auth/firebase `
  -ContentType "application/json" -Body $body
$headers = @{ Authorization = "Bearer $($login.access_token)" }
```

Create a lost report:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/lost-items `
  -Headers $headers `
  -Form @{
    item_name = "Black Dell Laptop"
    category = "Electronics"
    description = "Black laptop in a grey sleeve with a red fox sticker."
    lost_location = "Central Library, 2nd floor"
    lost_date = "2026-11-01"
    identifying_details = "Serial number ends in 7XQ."
  }
```

List found items:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/found-items?q=laptop&category=Electronics&page=1&page_size=12" `
  -Headers $headers
```

Submit a claim:

```powershell
$claim = @{
  found_item_id = 1
  proof_description = "The sleeve has a red fox sticker and the serial number ends in 7XQ."
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/claims `
  -Headers $headers -ContentType "application/json" -Body $claim
```

---

## Database design

SQLite database file: `backend/campus_lost_found.db`

| Table | Purpose | Key fields |
| --- | --- | --- |
| `users` | Accounts and roles | `email` unique, `firebase_uid` unique, `hashed_password` (unusable sentinel), `role`, `is_active` |
| `lost_items` | Lost reports | `user_id`, `category`, `lost_location`, `lost_date`, `status`, private `identifying_details` |
| `found_items` | Found reports | `user_id`, `category`, `found_location`, `found_date`, `status`, private `identifying_details` |
| `claims` | Ownership claims | `found_item_id`, `claimant_id`, private `proof_description`, `status`, `reviewed_by` |
| `notifications` | In-app notifications | `user_id`, `title`, `message`, `is_read` |
| `item_matches` | Potential matches | `lost_item_id`, `found_item_id`, `similarity_score`, unique pair constraint |

Indexes cover item status/date, categories, locations, claim status, notification read state and match scores. Foreign keys use cascade rules so deleting an item removes its matches and claims; deleting a reviewer sets `reviewed_by` to `NULL`.

### Class diagram

![Campus Lost & Found domain class diagram](docs/class-diagram.png)

The Mermaid source, relationship table, enum values and constraints are documented in
[`docs/class-diagram.md`](docs/class-diagram.md).

---

## Security notes

- **Authentication:** Google Sign-In only. The frontend obtains a Firebase ID token; the backend verifies its signature, issuer, audience and expiry with the Firebase Admin SDK.
- **No passwords:** the app never receives, hashes or stores passwords. The legacy `hashed_password` column holds an unusable sentinel (`!`) for existing rows.
- **App JWT:** issued by the backend after Firebase verification, signed with `SECRET_KEY`, and validated on every protected request.
- **Admin allow-list:** only emails in `ADMIN_EMAILS` can be promoted to `administrator`; promotion happens at sign-in and is never driven by client input.
- **Role checks:** enforced in backend dependencies, not just in the UI.
- **Private data:** `identifying_details` and `proof_description` are only serialized for owners, claimants and administrators as appropriate.
- **Record ownership:** edit/delete endpoints verify the current user owns the record (administrators may also manage records).
- **Claim integrity:** users cannot claim their own found items, duplicate claims are blocked, and administrators cannot review their own claims.
- **Image uploads:** MIME type allow-list, 5 MB limit, Pillow verification, decompression-bomb guard, EXIF orientation handling, WebP re-encoding and UUID filenames.
- **Path safety:** image deletion resolves paths inside the upload directory only.
- **CORS:** restricted to configured frontend origins.
- **Security headers:** `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy`.
- **Validation:** Pydantic schemas plus shared server-side item validation for names, categories, descriptions, locations and dates.
- **Account state:** deactivated users cannot authenticate or use protected endpoints.

### Deployment security checklist

- [ ] Replace `SECRET_KEY` with a long random value and never commit `backend/.env`.
- [ ] Set `ENVIRONMENT=production` and restrict `CORS_ORIGINS` to the real frontend origin.
- [ ] Keep `backend/firebase-service-account.json` out of git and restrict its file permissions.
- [ ] In **Firebase Console → Authentication → Settings → Authorized domains**, keep only `localhost`, `127.0.0.1` and the production domain.
- [ ] In **Authentication → Sign-in method**, keep Google only and disable Email/Password, anonymous and other unused providers.
- [ ] In **Google Cloud Console → APIs & Services → Credentials**, restrict the web API key to Firebase APIs and your HTTP referrers.
- [ ] Enable 2FA on every Google account listed in `ADMIN_EMAILS`.
- [ ] Keep `ADMIN_EMAILS` minimal and review it periodically.
- [ ] Optionally set `REQUIRE_COLLEGE_EMAIL=true` and `COLLEGE_EMAIL_DOMAIN` to limit sign-in to campus accounts.
- [ ] Enable **Firebase App Check** before public deployment.
- [ ] Serve the app over HTTPS behind a reverse proxy.
- [ ] Use PostgreSQL and object storage for production deployments.
- [ ] Rotate the service-account key or `SECRET_KEY` immediately if either leaks.
- [ ] Run `pip-audit` and `npm audit` and keep dependencies patched.
- [ ] Back up the database and uploads regularly.

The web Firebase config (`VITE_FIREBASE_*`) is public by design and safe to ship in the frontend. Treat the service-account JSON and `SECRET_KEY` as passwords.

---

## Testing

### Backend tests

The API test suite uses an isolated temporary SQLite database and upload directory, so it does not modify your development data.

```powershell
cd C:\Users\yasha\OneDrive\Desktop\campus-lost-found\backend
.\.venv\Scripts\python.exe -m pytest -q
```

Expected result:

```text
5 passed
```

Coverage includes:

- Health check and public statistics.
- Firebase token exchange, admin promotion by email and unverified-email rejection.
- Moderation visibility and approval.
- Private identifying details not exposed to other users.
- Image upload acceptance and invalid-image rejection.
- Matching generation and owner-only match access.
- Claim submission, duplicate prevention, self-claim prevention and admin-only review.
- Claim approval, competing-claim closure, item status transitions and notifications.
- Notification read and read-all behavior.
- Item recovery confirmation.
- Admin authorization guards, rejection remarks and user deactivation.

### Frontend build verification

```powershell
cd C:\Users\yasha\OneDrive\Desktop\campus-lost-found\frontend
npm run build
```

The production build should complete without errors.

### Browser end-to-end verification performed

A headless Chrome/Playwright run verified:

1. Landing page metrics and recent found items load from the API.
2. Student login, dashboard statistics and navigation.
3. Private identifying details are hidden from non-owners.
4. Found-item browsing and ownership claim submission.
5. Lost-item reporting with a pending moderation state.
6. My reports and My claims pages.
7. Admin login, dashboard statistics and management pages.
8. Admin approval of the new report.
9. Admin review of the private claim proof and claim approval.
10. Admin recovery confirmation.
11. Student notifications for report approval, claim approval and recovery.
12. Final claim and item statuses visible to the student.

The run completed with no browser console errors or uncaught page errors.

---

## Manual verification checklist

1. Start the backend and frontend.
2. Open <http://localhost:5173> and confirm the landing metrics load.
3. Sign in with Google as `student@campus.edu` (or any student email).
4. Report a lost item and confirm it appears as **Pending review** in **My reports**.
5. Open a found item and submit an ownership claim.
6. Sign out and sign in with a Google account listed in `ADMIN_EMAILS` (default `admin@campus.edu`).
7. Open **Items & reports**, approve the pending report and verify it appears in the public feed.
8. Open **Ownership claims**, expand the proof, approve the claim and verify the found item becomes **Claim in progress**.
9. Mark the found item as **Recovered**.
10. Sign back in as the student and confirm the notifications and final statuses.
11. Test search, category, location and date filters on the lost/found feeds.
12. Deactivate a user as an administrator and verify that account can no longer sign in.

---

## Troubleshooting

### “Cannot reach the Campus Lost & Found server”

- Confirm the backend is running on port 8000.
- Confirm `frontend/.env` contains `VITE_API_URL=http://127.0.0.1:8000/api`.
- Restart the Vite dev server after changing `.env`.
- Check that CORS includes `http://localhost:5173`.

### Firebase or Google sign-in errors

- Confirm **Authentication → Sign-in method → Google** is enabled in the Firebase Console.
- Confirm `frontend/.env` has all `VITE_FIREBASE_*` values and restart the Vite dev server.
- Confirm `backend/firebase-service-account.json` exists and matches the same Firebase project as `FIREBASE_PROJECT_ID`.
- Add `localhost` and `127.0.0.1` to **Authentication → Settings → Authorized domains**.
- If the backend returns `503` with `Firebase service account file not found`, download the key from **Firebase Console → Project settings → Service accounts → Generate new private key** and save it as `backend/firebase-service-account.json`.
- If the backend says the credentials file is not valid JSON or not a service account key, you saved the **web app config** instead of the private key. Download the service account JSON (it starts with `{"type": "service_account"}`) and replace the file.
- If the backend says the credentials belong to a different project, make the key's `project_id` match `FIREBASE_PROJECT_ID`.
- If the backend returns `401`, check the backend console for the exact verification error. A common cause is a stale browser bundle from an older Firebase project — hard-reload and clear the service worker/site data for `localhost:5173`.
- If a valid Google account gets a `403`, verify the email is verified and, when `REQUIRE_COLLEGE_EMAIL=true`, matches `COLLEGE_EMAIL_DOMAIN`.
- If the account should be an administrator, add the exact email to `ADMIN_EMAILS` and sign in again.

### Database or upload errors

Run commands from the `backend` directory so `sqlite:///./campus_lost_found.db` and `./uploads` resolve correctly.

### Port already in use

```powershell
# Backend on a different port
python -m uvicorn app.main:app --reload --port 8001

# Then update frontend/.env
VITE_API_URL=http://127.0.0.1:8001/api
```

For the frontend, change `server.port` in `frontend/vite.config.js` and add the new origin to `CORS_ORIGINS`.

### PowerShell cannot activate the virtual environment

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

### Reset the demo

```powershell
cd backend
Remove-Item .\campus_lost_found.db
Remove-Item .\uploads\* -Exclude .gitkeep
python seed.py --demo
```

### Check installed Python versions

```powershell
py -0p
```

Use `py -3.10` (or 3.11+) when creating the virtual environment.

---

## Known limitations

- Images are stored on the local filesystem; production deployments should use object storage and a CDN.
- SQLite is ideal for a college project and local demo, but a production deployment with concurrent writes should use PostgreSQL.
- Matching is deterministic and rule-based. It can be upgraded to embeddings or an ML model behind the existing service interface.
- Notifications are in-app only. Email/SMS delivery is not included.
- Authentication depends on Google/Firebase; there is no password or local email/password fallback. Google accounts are verified by Firebase, and the backend rejects unverified tokens.
- Tokens are stored in `localStorage` for simplicity. A production deployment should consider secure HttpOnly cookies and refresh-token rotation.
- Admin item listing combines lost and found results in application memory before pagination; a production-scale system would use a unified table or SQL union.
- No real-time WebSocket updates; notification counts refresh on navigation, actions and a periodic poll.

---

Built as a complete college-level full-stack project. Every listing, claim, notification and dashboard number is stored in SQLite and served by FastAPI.

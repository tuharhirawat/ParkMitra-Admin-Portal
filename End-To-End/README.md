# ParkMitra Admin Portal — End-to-End Verification Suite

Everything related to end-to-end verification, contract testing, anomaly logging, feature coverage, and architecture analysis lives inside this `/End-To-End` directory.

---

## Directory Structure

| File / Folder | Purpose |
| :--- | :--- |
| `run-e2e.mjs` | Master orchestrator: runs `npm test`, probes the configured real backend (`/AdminAuth/Me`), runs all Real-API Playwright suites (`01`–`04`), boots a temporary Mock-Mode Vite server (`VITE_USE_MOCKS=true` on port `3001`) for suite `05`, cleans up all browser/server processes, and writes `e2e-results.json`. |
| `tests/01-auth-routing-rbac.js` | Real-API auth cookie bootstrap (`/AdminAuth/Me`, `Login`, `Logout`), 401 expiry redirect, invalid/non-admin login flows, legacy route redirects, RBAC role preview restrictions, and theme/palette switching. |
| `tests/02-user-directory-real.js` | Real-API User Directory: 20-row fixed server pagination (no `limit`), sorting, bookings-range validation, 400ms debounced search, drawer Overview / paged Bookings / paged Parking Spots, Block/Unblock, `403 SUPER_ADMIN_PROTECTED`, and responsive filter drawer. |
| `tests/03-bookings-real.js` | Real-API User Bookings: `/admin/bookings/booking-cities`, `/available-spaces`, `/bookable-slots`, `/price-preview`, full Razorpay checkout flow (`verify` + dismiss `mark-abandoned`), active-booking warning + cancel, `409 BOOKING_NOT_CANCELLABLE`, sorting, date validation, and verification that mock-only `Reschedule` is hidden. |
| `tests/04-parking-spaces-real.js` | Real-API Parking Spaces: `/admin/parking-spaces`, `/filtered-cities`, lazy `/admin/reviews/{id}?page=1` + pagination, checklist save (`PUT /verification`), `POST /review` approve & reject, `POST /availability` disable, `/admin/verification-checklist` + `/create`, and verification that mock-only `Add Parking Space` is hidden. |
| `tests/05-mock-modules-full.js` | Mock-Mode (`VITE_USE_MOCKS=true`) full coverage of unintegrated modules & mock-only flows: Overview KPIs & Parked now, `MockNewBookingModal` + `DemoPaymentModal` + `Reschedule`, Mock `ParkingSpacesManager` + 5 generated reviews, `BannersManager`, `RevenueReports` (CSV + Tax Statement + Disburse), `AuditLogsView`, and `SettingsView` (Pricing, Team Roster, Company, Profile). |
| `e2e-results.json` | Machine-readable output from the latest `run-e2e.mjs` run (unit tests, backend probe, assertion-level results, and logged anomalies). |
| `E2E_REPORT.md` | Human-readable verification report summarizing pass/fail status, backend probe outcome, and assertion coverage across all 5 suites. |
| `ANOMALIES_AND_FINDINGS.md` | Detailed breakdown of all bugs, UX/RBAC quirks, date drift, accessibility gaps, and routing/contract findings uncovered during testing. |
| `FEATURE_ROADMAP.md` | Complete inventory of every portal feature marked as **Real**, **Partial**, or **Mocked**, with active services and endpoints. |
| `ARCHITECTURE_COMMUNICATION.md` | Technical explanation and data-flow diagrams of how components, hooks, TanStack Query, `AdminContext`, `apiClient`, Razorpay, and services communicate. |

---

## How to Run

### Prerequisites
- App dev server running in Real-API mode on **`http://localhost:3000`** (default when `VITE_USE_MOCKS` is not `'true'`).
- `playwright-cli` available on `PATH` with Chromium installed (no `package.json` changes or Playwright npm dependency required).

### Run the Complete Suite
```bash
node End-To-End/run-e2e.mjs
```

### Modes Explained
1. **Live Backend Connectivity Probe**: Before running Playwright, `run-e2e.mjs` probes `${VITE_API_BASE_URL || 'https://localhost:7111/api'}/AdminAuth/Me`. When no local `.NET` API server is listening (e.g. `ECONNREFUSED`), suites `01`–`04` execute in **Real-API Frontend Mode** (`isRealApi(...) === true`) using `page.route('**/api/**', ...)` to validate exact HTTP URLs, query parameters (such as omitted `limit`), request payloads, response envelopes, and error codes.
2. **Mock Mode Suite (`05`)**: `run-e2e.mjs` spawns an isolated Vite process on port `3001` with `VITE_USE_MOCKS=true` and tears it down cleanly inside `finally`.

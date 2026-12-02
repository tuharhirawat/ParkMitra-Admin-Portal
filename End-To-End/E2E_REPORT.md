# ParkMitra Admin Portal — End-to-End Verification Report

**Run Timestamp**: `2026-12-02T08:33:26Z` – `2026-12-02T08:35:39Z`  
**Orchestrator**: `node End-To-End/run-e2e.mjs`  
**Machine-Readable Results**: `End-To-End/e2e-results.json`

---

## 1. Executive Summary

| Verification Layer | Status | Details |
| :--- | :---: | :--- |
| **TypeScript (`npx tsc --noEmit`)** | **PASSED** | 0 type errors |
| **Unit Tests (`npm test`)** | **PASSED** | **54 / 54** passed across 7 test files (`1142 ms`) |
| **Build & Lint (`compile_applet`, `lint_applet`)** | **PASSED** | Clean Vite production build & ESLint verification |
| **Real-API E2E Suites (`01`–`04`)** | **PASSED** | **4 / 4** suites, **67 / 67** assertions passed (`6` anomalies logged) |
| **Mock-Mode E2E Suite (`05`)** | **PASSED** | **1 / 1** suite, **15 / 15** assertions passed (`5` anomalies logged) |
| **Total E2E Coverage** | **PASSED** | **5 / 5 suites (100%)**, **82 / 82 assertions (100%)**, **11 runtime anomalies** (+2 static/contract findings in `ANOMALIES_AND_FINDINGS.md`) |

### Backend Connectivity Disclosure
- Before running Playwright, `run-e2e.mjs` probed the configured ASP.NET Core backend at **`https://localhost:7111/api/AdminAuth/Me`**, which returned **`ECONNREFUSED`** (`27 ms`) because no local `.NET` API server was running in this container.
- Accordingly, Real-API E2E suites (`01`–`04`) ran against the live Vite dev server on `http://localhost:3000` (where `isRealApi(...)` is `true` for `auth`, `users`, `bookings`, and `spaces`) using Playwright `page.route('**/api/**', ...)` interceptors to verify exact HTTP methods, URL paths, omitted `limit` params, request payloads, response envelopes, TanStack Query caching/cancellation, and backend error-code handling (`401`, `403`, `404`, `409`).
- Mock-Mode E2E suite (`05`) ran against an isolated Vite dev server on `http://localhost:3001` launched with `VITE_USE_MOCKS=true`.

---

## 2. Suite-by-Suite Breakdown

| Suite | Mode | Assertions | Status | Anomalies Logged |
| :--- | :--- | :---: | :---: | :---: |
| `01-auth-routing-rbac` | Real API (`localhost:3000`) | 18 / 18 | **PASSED** | 4 |
| `02-user-directory-real` | Real API (`localhost:3000`) | 16 / 16 | **PASSED** | 2 |
| `03-bookings-real` | Real API (`localhost:3000`) | 19 / 19 | **PASSED** | 0 |
| `04-parking-spaces-real` | Real API (`localhost:3000`) | 14 / 14 | **PASSED** | 0 |
| `05-mock-modules-full` | Mock (`localhost:3001`, `VITE_USE_MOCKS=true`) | 15 / 15 | **PASSED** | 5 |

---

## 3. Detailed Assertion Results

### Suite 01 — Authentication, Routing & RBAC (`01-auth-routing-rbac.js`)
- **Passed (18/18)**:
  - Unauthenticated `/` redirects to `/login` after `GET /AdminAuth/Me` (`401`).
  - Unauthenticated unknown routes redirect to `/login`.
  - Invalid login renders backend error message.
  - Non-admin login (`role: null`) renders `UnauthorizedView`; Sign out returns to `/login`.
  - Valid `superadmin` login redirects to `/overview`.
  - Legacy `/spot-verification` and `/spots-directory` redirect cleanly to `/parking-spaces`.
  - Authenticated unknown path renders `NotFoundView` preserving URL; `"Return to Overview"` returns to `/overview`.
  - Role-restricted `/settings` displays `UnauthorizedView` when previewing as `fieldofficer`.
  - Dark mode toggle updates `<html>` class; Design System switches active theme palette to `amber`.
  - Logout calls `POST /AdminAuth/Logout` and resets to `/login`.
  - Global Axios `401` interceptor on non-`/AdminAuth/Me` calls (`/admin/users`) redirects to `/login`.
  - Zero uncaught `pageerror` or unexpected `console.error` events.

### Suite 02 — User Directory (`02-user-directory-real.js`)
- **Passed (16/16)**:
  - Initial `GET /admin/users` request omits `limit` (fixed server page size = 20) and displays `"Showing 1–20 of 25 users"`.
  - Immediate column header sort sends `sortBy=name` without 400ms debounce.
  - Client range validation blocks `minBookings > maxBookings` network calls with inline validation.
  - Search input applies 400ms debounce before sending `search="User 03"`.
  - User Detail drawer calls `GET /admin/users/{id}`.
  - Drawer Bookings tab hits `GET /admin/bookings/{id}/bookings` (no `limit`) and paginates to page 2.
  - Drawer Parking Spots tab hits `GET /admin/bookings/{id}/spots` (no `limit`) and paginates to page 2.
  - Block & Unblock call `PATCH /admin/users/{id}/status`.
  - `403 SUPER_ADMIN_PROTECTED` displays `"The Super Admin account can't be blocked."` via `formatBlockErrorMessage()`.
  - Directory page 2 displays rows `21–25`.
  - Compact viewport filter drawer (`390x844`) auto-closes on desktop resize (`1280x800`).
  - Zero uncaught `pageerror` or unexpected `console.error` events.

### Suite 03 — User Bookings (`03-bookings-real.js`)
- **Passed (19/19)**:
  - `GET /admin/bookings` omits `limit`; `GET /admin/bookings/booking-cities` (renamed endpoint) loads cities.
  - Mock-only `Reschedule` button is hidden in Real API mode.
  - Clicking `Driver` column button sends immediate `sortBy=driver`.
  - Invalid `dateFrom > dateTo` prevents API call and renders inline validation.
  - Detail modal fetches `GET /admin/bookings/{id}` with driver/host/payment breakdown.
  - New Booking lookup checks: driver search `< 3` chars skips `/admin/users`; space lookup hits `/admin/bookings/available-spaces`; vehicles lookup hits `/admin/bookings/users/{userId}/vehicles`; slots lookup hits `/admin/bookings/spaces/{spaceId}/bookable-slots`; price preview hits `/admin/bookings/price-preview`.
  - Pay & Book completes `POST /admin/bookings` $\to$ `POST /admin/payments/create-order` $\to$ Razorpay script handler $\to$ `POST /admin/payments/verify`.
  - Razorpay modal dismiss triggers `POST /admin/payments/mark-abandoned`.
  - Cancel booking calls `POST /admin/bookings/{id}/cancel` with active-session warning; `409 BOOKING_NOT_CANCELLABLE` displays inline conflict recovery message.
  - Zero uncaught `pageerror` or unexpected `console.error` events.

### Suite 04 — Parking Spaces & Verification (`04-parking-spaces-real.js`)
- **Passed (14/14)**:
  - `GET /admin/parking-spaces` omits `limit`; `GET /admin/parking-spaces/filtered-cities` populates city filter.
  - Mock-only `Add Parking Space` button is hidden in Real API mode.
  - Pending space opens on Verification tab by default and does **not** eagerly call `/admin/reviews/{id}`.
  - Switching to Reviews tab lazy-loads `GET /admin/reviews/{id}` (no `limit`) and paginates to `?page=2`.
  - Saving verification progress sends `PUT /admin/parking-spaces/{id}/verification`.
  - Approve (`action=approve`) and Reject (`action=reject`) both dispatch `POST /admin/parking-spaces/{id}/review`.
  - Live space opens on Reviews tab by default; disabling sends `POST /admin/parking-spaces/{id}/availability` with `available: false`.
  - Global checklist manager creates items via `POST /admin/verification-checklist/create`.
  - Zero uncaught `pageerror` or unexpected `console.error` events.

### Suite 05 — Mock-Only & Unintegrated Modules (`05-mock-modules-full.js`)
- **Passed (15/15)**:
  - Operations Overview loads KPIs (`Gross Bookings (Nov 2026)`) and Parked Now card (recording date-drift anomaly).
  - Sidebar navigation switches to User Bookings (`/bookings`).
  - Walk-in Mock New Booking completes end-to-end through `DemoPaymentModal` (after recording existing-user spaced phone regex anomaly).
  - `Reschedule` dialog and `Add Parking Space` button are both present and interactive in mock mode.
  - Mock Parking Space detail renders 5 generated sample reviews (`Edited` badge and `"No written review"` fallback).
  - Promotional Banners renders seeded items and Add Banner modal.
  - Revenue & Payouts switches billing months (`2026-10` / `2026-11`), opens Printable Monthly Tax Statement modal, exports a `.csv` file download, and completes single payout disbursement.
  - Audit Trail renders the newly created `PAYOUT_DISBURSED` event (while logging the duplicate-key `INITIAL_AUDIT_LOGS` mutation bug).
  - Platform Settings loads Pricing, Company & Invoices (`ParkMitra`), and Profile & Security (`Kunal Verma`) tabs, while confirming the fresh-session empty Team Roster bug.
  - Zero uncaught `pageerror` or unrelated `console.error` events.

---

## 4. Related Documentation in `/End-To-End`
- **`ANOMALIES_AND_FINDINGS.md`** — Full root-cause writeup of all **13** bugs, UX/RBAC quirks, accessibility gaps, and architectural notes discovered during verification.
- **`FEATURE_ROADMAP.md`** — Screen-by-screen matrix distinguishing **Real**, **Partial**, and **Mocked** capabilities and planned API endpoints.
- **`ARCHITECTURE_COMMUNICATION.md`** — End-to-end diagram and explanation of `integration.ts`, `apiClient`, TanStack Query hooks, Razorpay 3-step checkout, `paymentService` pub-sub, and `AdminContext`.

# ParkMitra Admin Portal — Feature Roadmap (Real vs Mocked)

This document inventories every screen, sub-feature, and capability in the ParkMitra Admin Portal, showing its current integration status (**Real**, **Partial**, or **Mocked**), active frontend services/hooks, real backend endpoints, and planned API endpoints from `docs/API_CONTRACT.md`.

Mode selection is governed centrally by `src/config/integration.ts`:
- **`INTEGRATED_MODULES = ['auth', 'users', 'bookings', 'spaces']`**
- Setting `VITE_USE_MOCKS=true` forces **all** modules into mock mode (`isRealApi(module) === false`).
- Leaving `VITE_USE_MOCKS` unset uses the **Real API** for `auth`, `users`, `bookings`, and `spaces`, and **Mocked** behavior for everything else.

---

## Summary Matrix

| Area / Feature | Integration Status | State Engine | Source Service(s) |
| :--- | :---: | :--- | :--- |
| **Authentication & Session (`/login`, `/AdminAuth/*`)** | **Real** | `AdminContext` | `authService` + `apiClient` |
| **Routing, 404, Legacy Redirects & RBAC Guards** | **Real** (frontend + role map) | `AdminContext` + `routes.ts` | `App.tsx`, `routes.ts` |
| **Role Preview Switcher (TopNav Dropdown)** | **Mocked / Demo Only** | `AdminContext` local state | `AdminContext.switchRole` |
| **Theme & Color Palette Switcher** | **Real (Local Preference)** | `AdminContext` + `localStorage` | `localStorage` |
| **User Directory (`/users`)** | **Real** | TanStack Query (`useAdminUsers`) | `usersService` + `apiClient` |
| **User Bookings — List, Detail, Create + Razorpay, Cancel (`/bookings`)** | **Real** | TanStack Query (`useAdminBookings`) | `bookingsService` + `razorpayCheckout` |
| **User Bookings — Reschedule** | **Mocked Only** *(hidden in real mode)* | `AdminContext` + `localStorage` | `bookingsService` (mock branch) |
| **Parking Spaces — List, Detail, Verification, Review, Availability, Checklist, Reviews (`/parking-spaces`)** | **Real** | TanStack Query (`useAdminSpaces`) | `spotsService` + `apiClient` |
| **Parking Spaces — Add Parking Space** | **Mocked Only** *(hidden in real mode)* | `AdminContext` + `localStorage` | `spotsService.createSpot` |
| **Operations Overview (`/overview`)** | **Mocked** | `AdminContext` + `localStorage` | `INITIAL_*` / `dashboardService` |
| **Promotional Banners (`/banners`)** | **Mocked** | Local component state + `localStorage` | `bannersService` |
| **Revenue & Financial Reports (`/revenue-reports`)** | **Mocked** | `AdminContext` + `localStorage` | `revenueService` + `utils/revenue` |
| **Audit Trail & Compliance (`/audit-logs`)** | **Mocked** | `AdminContext` + `localStorage` | `auditService` |
| **Platform Settings — Pricing, Company, Team, Profile/Password (`/settings`)** | **Mocked** | `AdminContext` + `localStorage` | `settingsService`, `locationsService` |
| **Design System Showcase (`/design`)** | **Static / Internal Tool** | Local UI Showcase | `DesignSystemShowcase.tsx` |

---

## Detailed Feature-by-Feature Roadmap

### 1. Authentication & Role-Based Access Control (RBAC)
- **Sign In (`POST /AdminAuth/Login`)**: **Real** (`src/services/authService.ts`, `src/pages/LoginView.tsx`). Sends email + password with `withCredentials: true` so the backend sets the `admin_access_token` HttpOnly cookie.
- **Session Bootstrap (`GET /AdminAuth/Me`)**: **Real**. Runs on app mount in `AdminContext`; `401` redirects unauthenticated requests to `/login`, `role === null` routes to `UnauthorizedView`.
- **Sign Out (`POST /AdminAuth/Logout`)**: **Real**. Clears backend cookie and resets `AdminContext` user state.
- **Global `401` Expiry Redirect**: **Real** (`src/services/apiClient.ts`). Any `401` on non-`/AdminAuth/Me` API calls redirects the browser to `/login`.
- **Route Guards & Legacy Redirects**: **Real** (`src/App.tsx`, `src/utils/routes.ts`). Redirects `/spot-verification` and `/spots-directory` to `/parking-spaces`; enforces role access per tab; displays `NotFoundView` for authenticated unknown routes.
- **Super Admin "Preview Role" Switcher**: **Client-side Demo Feature** (`AdminContext.switchRole`). Switches active UI role client-side without modifying the backend cookie.

### 2. User Directory (`/users`) — **REAL**
- **Allowed Roles**: `superadmin`, `admin`, `operations`.
- **Server-Driven List (`GET /admin/users`)**: Search (400ms debounced), role/status/phoneVerified/hasSpots/joinedDate/bookingsRange filters, sorting on every column, fixed 20-row server pagination (never sends `limit`), URL query param synchronization, and database-wide summary counters.
- **User Detail Drawer (`GET /admin/users/{id}`)**: Profile card, block metadata (`blockReason`, `blockedAt`, `blockedBy`).
- **User Bookings Tab (`GET /admin/bookings/{id}/bookings?page=`)**: Fixed 20-row server pagination, Previous/Next controls.
- **User Parking Spots Tab (`GET /admin/bookings/{id}/spots?page=`)**: Fixed 20-row server pagination, Previous/Next controls.
- **Block / Unblock Mutation (`PATCH /admin/users/{id}/status`)**: Reason validation, `CANNOT_BLOCK_SELF`, `SUPER_ADMIN_PROTECTED`, and `FORBIDDEN_ROLE` (admin modification protection) 403 handling.

### 3. User Bookings (`/bookings`) — **PARTIAL (Core Real / Reschedule Mocked)**
- **Allowed Roles**: `superadmin`, `admin`, `operations`.
- **Server-Driven List (`GET /admin/bookings`)**: **Real**. Search, status tabs (`all`, `upcoming`, `active`, `completed`, `cancelled` with tab-independent counts), city dropdown (`GET /admin/bookings/booking-cities`), vehicle type (`car` / `bike`), date range filter (`dateFrom`/`dateTo` validation), sorting on all 10 columns, 20-row server pagination, 60s background-paused auto-refetch.
- **Booking Detail Modal (`GET /admin/bookings/{id}`)**: **Real**. Driver/host contacts, admin-created/cancelled metadata, and payment breakdown (`payments[]`: base price, commission, GST, host payout, total payable, refund amount).
- **New Booking + Razorpay Payment Flow**: **Real** (`RealNewBookingModal.tsx` + `src/lib/razorpayCheckout.ts`).
  - Driver search (`GET /admin/users` after 3+ chars), Facility search (`GET /admin/bookings/available-spaces` with infinite paging), User vehicles (`GET /admin/bookings/users/{userId}/vehicles` flagging `isBooked`), Bookable slots (`GET /admin/bookings/spaces/{spaceId}/bookable-slots`), Price preview (`GET /admin/bookings/price-preview`).
  - Execution sequence: `POST /admin/bookings` $\to$ `POST /admin/payments/create-order` $\to$ `https://checkout.razorpay.com/v1/checkout.js` $\to$ `POST /admin/payments/verify` (or `mark-abandoned` / `mark-failed`).
  - Mock mode uses `MockNewBookingModal` + `DemoPaymentModal` via `paymentService` pub-sub.
- **Cancel Booking (`POST /admin/bookings/{id}/cancel`)**: **Real** (`RealCancelBookingDialog.tsx`). Active-vehicle warning, 10–500 char reason validation, `409 BOOKING_NOT_CANCELLABLE` inline recovery.
- **Reschedule Booking (`AdminRescheduleDialog.tsx`)**: **Mocked Only** (hidden in UI whenever `isRealApi('bookings')` is `true`). Planned endpoints: `POST /api/AdminBookings/{id}/Reschedule/Preview` & Confirm.

### 4. Parking Spaces & Verification (`/parking-spaces`) — **PARTIAL (Core Real / Add Space Mocked)**
- **Allowed Roles**:
  - View / Filter / Reviews / Availability toggle: `superadmin`, `admin`, `operations`, `fieldofficer`.
  - Checklist Verification & Approve/Reject Review: `superadmin`, `admin`, `fieldofficer` (`operations` is read-only / 403).
  - Global Checklist Template Create/Update: `superadmin`, `admin`, `operations` (`fieldofficer` is read-only / 403).
- **Spaces List & Cities (`GET /admin/parking-spaces`, `GET /admin/parking-spaces/filtered-cities`)**: **Real**. Status tabs (`all`, `pending`, `live`, `disabled`, `rejected`), city filter, search, 6 sort fields, 20-row server paging.
- **Space Detail & Inspection (`GET /admin/parking-spaces/{id}`)**: **Real**. Gallery, map coordinates, slot counts, host contact/verification status, status-dependent default tabs (`Verification` default for pending; `Reviews` default for live/disabled/rejected).
- **Verification Checklist Progress & Review**: **Real** (`PUT /admin/parking-spaces/{id}/verification`, `POST /admin/parking-spaces/{id}/review`). Supports `verified` / `pending` / `na` (with required remark), mandatory item gate before `approve`, and mandatory 10–500 char reason for `reject`.
- **Availability Toggle (`POST /admin/parking-spaces/{id}/availability`)**: **Real** (`SpaceAvailabilityDialog.tsx`). Disable requires 10–500 char internal reason and warns about `upcomingBookingsCount`.
- **Read-Only Space Reviews Tab (`GET /admin/reviews/{id}?page=1`)**: **Real** (`SpaceReviewsTab.tsx`). Lazy-loaded only when the Reviews tab is opened; renders rating summary breakdown (1–5 stars), `Edited` badge, `"No written review"` fallback, and 20-row server paging.
- **Global Checklist Manager (`ChecklistManagerDialog.tsx`)**: **Real** (`GET /admin/verification-checklist`, `POST /admin/verification-checklist/create`, `PATCH /admin/verification-checklist/update/{id}`).
- **Add Parking Space on Behalf of Host (`AddParkingSpotModal.tsx`)**: **Mocked Only** (hidden when `isRealApi('spaces')` is `true`; planned backend endpoint in `API_CONTRACT.md` §8.2).

### 5. Operations Overview (`/overview`) — **MOCKED**
- **Current State**: Reads `spots`, `bookings`, `payouts` directly from `AdminContext` (backed by `INITIAL_*` in `src/data/mockData.ts` + `localStorage`). Even when `users`, `bookings`, and `spaces` are in Real API mode, Overview still displays mock data and its `"View"` / `"Inspect"` shortcuts mutate `AdminContext` selections that real-mode `BookingsManager` / `ParkingSpacesManager` do not read.
- **Planned Endpoints**: `GET /api/AdminDashboard/*` (and `dashboardService.ts` stub `GET /admin/dashboard/overview`).

### 6. Promotional Banners (`/banners`) — **MOCKED**
- **Current State**: Managed via `bannersService.ts` in `localStorage` (`parkmitra_admin_banners`). Image uploads downscale client-side via `<canvas>` to base64 JPEG data URLs. Supports Add, Edit, Reorder up/down, Toggle Hide/Show, Delete, and date-window lifecycle (`live`, `scheduled`, `expired`, `hidden`).
- **Planned Endpoints**: `/admin/banners`, `/admin/banners/upload`, `/admin/banners/reorder` (contract §6.4 `/api/AdminBanners`).

### 7. Revenue & Financial Reports (`/revenue-reports`) — **MOCKED**
- **Current State**: `RevenueReports.tsx` uses `AdminContext` + `revenueService.ts` (`localStorage` `parkmitra_admin_payouts` + `parkmitra_admin_bookings`) and `utils/revenue.ts` to compute GBV, commission, GST, export CSV, preview Printable Monthly Tax Statement, and mark single/batch payouts as paid with synthetic `CMS_NEFT_*` / `CMS_BATCH_*` references.
- **Planned Endpoints**: `GET /api/AdminRevenue/MonthlyStatement`, `GET /admin/revenue/payouts`, `POST /admin/revenue/disburse`, `POST /api/AdminRevenue/DisburseBatch`.

### 8. Audit Trail & Compliance (`/audit-logs`) — **MOCKED**
- **Current State**: `AuditLogsView.tsx` renders `auditLogs` from `AdminContext` (`localStorage` `parkmitra_admin_audit`, capped at 200 entries). Note that real-mode mutations (`users`, `bookings`, `spaces`) are audited on the backend server rather than calling `AdminContext.addAuditLog()`, so real-mode actions do not appear in this client-side log.
- **Planned Endpoints**: `GET /admin/audit-logs`, `POST /admin/audit-logs` (`/api/AdminAudit/*`).

### 9. Platform Settings & Team Roster (`/settings`) — **MOCKED**
- **Current State**: 4 tabs:
  1. *Platform Fee & Tax Commission Rules*: Saves `defaultCommissionPercent` & `gstPercent` to `localStorage` and appends to `commissionHistory`.
  2. *Admin Team & Roles*: Reads `AdminContext.teamMembers` (currently buggy on fresh sessions—never calls `settingsService.getTeamMembers()` on mount). Allows add/role-change/remove in `localStorage` when populated, enforcing `SUPER_ADMIN_PROTECTED`.
  3. *Company & Invoices*: Saves CIN, GSTIN, address, support info to `localStorage`; uses `locationsService` (`INDIAN_STATES_AND_CITIES`).
  4. *My Profile & Security*: UI forms for profile & password update in `SettingsView.tsx` (simulated).
- **Planned Endpoints**: `/api/AdminSettings`, `/api/AdminTeam`, `/api/AdminLocations`.

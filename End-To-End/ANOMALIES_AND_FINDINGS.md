# Anomalies, Bugs & Unusual Findings Log

Every finding below was observed directly during automated E2E runs (`End-To-End/tests/01–05`) and source code verification on **2026-12-02**. Application source files were **not** modified during this test pass.

---

## Critical Bugs

### 1. Mock Mode "Existing User" Booking Creation Silently Blocked by Phone Regex Mismatch
- **Severity**: **Critical** (Mock Mode Functional Blocker)
- **Where**: `src/components/NewBookingModal.tsx:69, 78` & `src/data/mockData.ts` (`INITIAL_USERS`)
- **What Happens**:
  - `bookingFormSchema` validates `driverMobile` against `INDIAN_PHONE_REGEX = /^(\+91[\-\s]?)?[6-9]\d{9}$/`, which allows a separator after `+91` **only** and forbids spaces inside the 10-digit subscriber number.
  - However, every seeded user in `INITIAL_USERS` (`mockData.ts`) formats mobile numbers with a middle space (`"+91 98765 43210"`).
  - In `MockNewBookingModal`, selecting **Existing ParkMitra User** hides the `driverMobile` text field while populating it with the user's spaced phone number. Clicking **Create booking** fails Zod validation silently (no error banner is rendered for `driverMobile` when hidden in `existing` mode), leaving the modal stuck unless switched to **"Not an existing user"** and entered without spaces (`+919876543210`).
- **Observed In**: `05-mock-modules-full.js` (confirmed live when clicking `Create booking` for `Aarav Patel` failed to open `DemoPaymentModal`).

### 2. Settings "Admin Team & Roles" Roster Is Empty on Fresh Sessions
- **Severity**: **Critical** (Data Initialization Bug)
- **Where**: `src/context/AdminContext.tsx:375–382` vs `src/services/settingsService.ts:155–162`
- **What Happens**:
  - `AdminContext` initializes `teamMembers` from `localStorage.getItem('parkmitra_admin_team')`, defaulting to `[]` if missing, and **never calls `settingsService.getTeamMembers()`** on mount (unlike `commissionHistory`, which fetches via `useEffect` on line 346–348).
  - Consequently, on any fresh browser session or cleared storage, navigating to **Settings $\to$ Admin Team & Roles** shows 0 administrators—even the permanent `Root SuperAdmin` (`INITIAL_TEAM[0]`) is absent—until a mutation happens.
- **Observed In**: `05-mock-modules-full.js` (`Permanent Root` badge was not visible in `Admin Team & Roles`).

### 3. `auditService.addAuditLog()` Mutates `INITIAL_AUDIT_LOGS` In Place, Creating Duplicate Keys on First Mutation
- **Severity**: **Medium / High** (State Corruption & React Key Collision)
- **Where**: `src/services/auditService.ts:13, 72, 82` & `src/context/AdminContext.tsx:325, 536`
- **What Happens**:
  - On a fresh session (no `parkmitra_admin_audit` key in `localStorage`), both `AdminContext` (`auditLogs` initial state) and `auditService.getStoredLogs()` hold the **exact same array reference** to `INITIAL_AUDIT_LOGS`.
  - When the first audit event runs (e.g., `BOOKING_CREATED`), `auditService.addAuditLog()` calls `list.unshift(newLog)` directly on that shared reference—mutating `AdminContext`'s `prev` state array in place—and then `AdminContext.tsx:536` executes `setAuditLogs((prev) => [log, ...prev.slice(0, 199)])`.
  - This prepends `newLog` a **second time** with the exact same `id` (e.g. `LOG-7441`), displaying duplicate rows in **Audit Trail** and triggering React's `Encountered two children with the same key` console error on both mobile and desktop tables.
- **Observed In**: `05-mock-modules-full.js` (when navigating to `/audit-logs` after creating a booking and disbursing a payout).

---

## Medium / UX & Logic Issues

### 3. Legacy `super_admin` / `field_officer` Role Strings Cause Display & Guard Bugs
- **Severity**: **Medium**
- **Where**: `src/components/UnauthorizedView.tsx:21, 25` & `src/services/usersService.ts:204, 672`
- **What Happens**:
  - Standard API roles were updated to no-underscore lowercase (`superadmin`, `fieldofficer` in `src/types/index.ts` & `docs/API_CONTRACT.md`).
  - `UnauthorizedView.tsx` `formatRole()` still switches on `'super_admin'` and `'field_officer'`, causing restricted Field Officer views to render raw `"fieldofficer"` instead of `"Field Officer"`.
  - `usersService.ts` mock `updateUserStatus()` still checks `m.role === 'super_admin'` when enforcing `SUPER_ADMIN_PROTECTED` in local mock mode.
- **Observed In**: `01-auth-routing-rbac.js` (when previewing as Field Officer and visiting `/settings`).

### 4. `TopNav` Exposes `"Platform Settings"` to Unauthorized Roles
- **Severity**: **Medium** (RBAC UX Leak)
- **Where**: `src/components/TopNav.tsx:219–228`
- **What Happens**:
  - While `Sidebar.tsx` hides `"Settings"` for non-`superadmin` roles, the `TopNav` profile dropdown renders `"Platform Settings"` unconditionally for every role (`operations`, `fieldofficer`, `finance`). Clicking it takes the user straight to `UnauthorizedView`.
- **Observed In**: `01-auth-routing-rbac.js`.

### 5. Mock Data Date Drift Makes `"Parked now"` Empty & KPIs Stuck in Nov 2026
- **Severity**: **Medium** (Mock Data / Hardcoding)
- **Where**: `src/data/mockData.ts` (`INITIAL_BOOKINGS`), `src/context/AdminContext.tsx:350–364`, `src/components/DashboardOverview.tsx:25, 74, 90`, `src/components/RevenueReports.tsx:26`
- **What Happens**:
  - `computeBookingStatus()` evaluates seeded Oct 30–Nov 1, 2026 bookings against the live clock (`2026-12-02`), turning every seeded active booking into `completed`. As a result, Mock Mode **Overview $\to$ Parked now** shows `"No Vehicles Parked Now"` (0 active vehicles).
  - Simultaneously, `DashboardOverview.tsx` hardcodes month `'2026-11'`, `"Gross Bookings (Nov 2026)"`, and `"Platform Commission (15%)"`, ignoring dynamic pricing commission changes or later months.
- **Observed In**: `05-mock-modules-full.js`.

### 6. Overview Deep-Links Disconnected in Real API Mode
- **Severity**: **Medium** (Incomplete Cross-Screen Integration)
- **Where**: `src/components/DashboardOverview.tsx:205–208, 250–265` vs `BookingsManager.tsx` / `ParkingSpacesManager.tsx`
- **What Happens**:
  - `DashboardOverview` (still mocked) sets `AdminContext.selectedBookingForDetail` / `selectedSpotForReview` when clicking `"View"` or `"Inspect"`.
  - Because `BookingsManager` and `ParkingSpacesManager` use server IDs via TanStack Query in real mode and intentionally ignore `AdminContext` mock records, clicking `"View"`/`"Inspect"` on Overview cannot open real backend records.

### 7. Real-Mode `authService.login()` Side-Effect in `localStorage`
- **Severity**: **Low / Hygiene**
- **Where**: `src/services/authService.ts:24–26`
- **What Happens**:
  - Even when `isRealApi('auth')` is `true`, `authService.login()` writes `parkmitra_mock_session` to `localStorage` alongside the HttpOnly cookie. (`getSession()` ignores `localStorage` in real mode and `logout()` clears it, so there is no auth bypass, but it leaves unnecessary session metadata in browser storage.)
- **Observed In**: `01-auth-routing-rbac.js`.

---

## Low / Accessibility, Routing & Contract Quirks

### 8. `MockNewBookingModal` Lacks `role="dialog"` / `aria-modal="true"`
- **Where**: `src/components/NewBookingModal.tsx:518` (contrast with `RealNewBookingModal.tsx:862–864`)
- **Impact**: Screen readers and automated accessible-role queries (`getByRole('dialog')`) do not recognize the mock booking modal as a dialog.
- **Observed In**: `05-mock-modules-full.js`.

### 9. Inconsistent Keyboard Accessibility on Table Sort Headers
- **Where**: `src/components/UsersManager.tsx` (sortable `<th>` click handlers) vs `src/components/BookingsManager.tsx` (inner `<button>` elements)
- **Impact**: `BookingsManager` column sort headers are focusable `<button>` elements, whereas `UsersManager` attaches `onClick` directly to `<th>` without focusable buttons, preventing keyboard-only Tab/Enter sorting.
- **Observed In**: `02-user-directory-real.js`.

### 10. Dead Code Branch in `NotFoundView.tsx`
- **Where**: `src/App.tsx:171–179` vs `src/components/NotFoundView.tsx:69–75`
- **Impact**: `App.tsx` redirects unauthenticated unknown routes straight to `/login`, so `NotFoundView`'s `!isAuthenticated` (`"Go to Sign In"`) fallback UI can never be reached.
- **Observed In**: `01-auth-routing-rbac.js`.

### 11. Page Heading / Title Terminology Drift in User Directory
- **Where**: `src/components/UsersManager.tsx` (`"Customer & Host Directory"`) vs `src/Sidebar.tsx` & `src/App.tsx` (`"User Directory"`) vs `src/utils/routes.ts:62` (`"User & Driver Directory"`).
- **Observed In**: `02-user-directory-real.js`.

### 12. Asymmetric Endpoint Pathing & Unused Service Features
- **User Bookings/Spots Route Prefix (`src/services/usersService.ts`, `docs/API_CONTRACT.md:296, 335`)**: Endpoints for a user's bookings and spots live under `/admin/bookings/{id}/bookings` and `/admin/bookings/{id}/spots` (where `{id}` is a `userId`, not a `bookingId`), returning `USER_NOT_FOUND` on 404. Works seamlessly end-to-end, though unconventional compared to `/admin/users/{id}/...`.
- **Audit Log Filtering (`src/components/AuditLogsView.tsx` vs `src/services/auditService.ts:27–56`)**: `auditService.getAuditLogs()` implements pagination, search, and `targetType` filtering, but `AuditLogsView.tsx` reads the unpaginated `AdminContext.auditLogs` array directly with no search/filter UI.
- **Outdated `.env.example` Comment (`.env.example:7`)**: Line 7 states that integrated modules are `('auth', 'users')`, whereas `src/config/integration.ts` now enables `['auth', 'users', 'bookings', 'spaces']`.
- **Browser Extension Note**: MetaMask / wallet browser extensions in user profiles can emit unrelated console noise (`Failed to connect to MetaMask`), though none occurred in clean Chromium E2E runs.

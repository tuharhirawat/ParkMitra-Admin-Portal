# ParkMitra Admin Portal

> **Operations & Financial Management Platform**  
> Companion administrative portal for the **ParkMitra** smart parking platform ([dev.parkmitra.co.in](https://dev.parkmitra.co.in/search) / [GitHub: park-share](https://github.com/tuharhirawat/park-share)).

---

## 1. System Overview & Integration Status

The **ParkMitra Admin Portal** is a React 19 + TypeScript single-page application for managing urban parking operations, verifying parking facilities, administering customer/host accounts, publishing promotional banners, governing platform pricing & admin roles, and reconciling monthly revenue and host payouts across Indian metro cities.

### Administrative Roles
Roles are lowercase identifiers assigned in `user_roles` with strict precedence:
$$\text{superadmin} > \text{admin} > \text{operations} > \text{fieldofficer} > \text{finance} > \text{moderator} > \text{support}$$

- **Super Admin (`superadmin`)**: Permanent root administrator with unrestricted access across all modules, team governance, role preview switcher, and the Design System screen.
- **Admin (`admin`)**: Full operational, directory, booking, parking space verification, banner, pricing, and company authority; read-only access to Revenue & Payouts and the Admin Team roster.
- **Operations (`operations`)**: Manages User Bookings (list, create, cancel), User Directory (view, block/unblock non-admin users), Parking Spaces availability & global checklist, and Banners. Read-only on pending space verification.
- **Field Officer (`fieldofficer`)**: Inspects parking spaces, updates site verification checklist progress, approves/rejects pending spaces, toggles availability, and views read-only reviews.
- **Finance (`finance`)**: Full access to Revenue & Payouts (revenue metrics, CSV exports, statements, payout creation, hold/release, mark-paid, bank/UPI reveal, and processing customer cancellation refunds) as well as Pricing & Company settings.
- **Moderator (`moderator`)** & **Support (`support`)**: Can sign in, open Overview (role-scoped empty state), and manage their own profile/password/appearance in Settings.

*Customer accounts (`"user"` and `"host"`) without an administrative role cannot access the portal and see the Access Restricted screen.*

### Module Integration Status

| Module | Route | Status | Backend Endpoints / Behaviour |
| :--- | :--- | :---: | :--- |
| **Authentication** | `/login`, `/auth/callback` | **Integrated** | Configurable via `src/config/authconfig.ts` (currently Google-only in real mode). `GET /api/admin/thirdpartyauth/google/login`, `callback`, `error?key={key}`, `GET /AdminAuth/Me`, `POST /AdminAuth/Logout` (email login `POST /AdminAuth/Login` and mock/demo login preserved). |
| **Operations Overview** | `/overview` | **Integrated** | `GET /admin/dashboard` (optional `?month=yyyy-MM` in IST; role-scoped `revenue`, `operations`, `verification`). |
| **User Bookings** | `/bookings` | **Integrated** | `GET /admin/bookings`, `{id}`, `booking-cities`, creation lookups (`available-spaces`, `vehicles`, `bookable-slots`, `price-preview`), `POST /admin/bookings`, `/admin/payments/*`, `POST /admin/bookings/{id}/cancel`. |
| **Parking Spaces** | `/parking-spaces` | **Integrated** | `GET /admin/parking-spaces`, `filtered-cities`, `{id}`, `GET /admin/reviews/{id}`, `PUT /verification`, `POST /review`, `POST /availability`, `/admin/verification-checklist` (`GET`, `create`, `update/{id}`). |
| **User Directory** | `/users` | **Integrated** | `GET /admin/users`, `GET /admin/users/{id}`, `GET /admin/bookings/{id}/bookings`, `GET /admin/bookings/{id}/spots`, `PATCH /admin/users/{id}/status`. |
| **Banners** | `/banners` | **Integrated** | `GET /admin/banners`, `POST /admin/banners/create`, `PUT /admin/banners/{id}`, `PATCH /admin/banners/{id}/status` (multipart upload planned behind `BANNER_UPLOAD_ENABLED = false`). |
| **Settings & Team** | `/settings` | **Integrated** | `GET/PUT /admin/settings/pricing`, `/pricing/history`, `/company`, `/locations/states`, `/locations/cities`, `/team`, `PUT /team/{userId}/role`, `DELETE /team/{userId}`, `/profile`, `POST /profile/change-password`. |
| **Revenue & Payouts** | `/revenue-reports` | **Integrated** | `GET /admin/revenue/overview`, `statement`, `export`; `/admin/payouts/host-balances`, `create`, `/admin/payouts`, `export`, `{id}`, `{id}/items`, `{id}/account`, `mark-paid`, `hold`, `release`; `GET /admin/refunds`, `POST /admin/refunds/{paymentId}/mark-refunded`. |
| **Design System** | `/design` | **Mock-only / Static** | Client-side token & component showcase (`superadmin` only); switches palette/theme preferences in `localStorage` with no backend calls. |

---

## 2. Integration Switch & Global Rules (`src/config/integration.ts`)

- **Central Switch**:
  - `INTEGRATED_MODULES = ['auth', 'users', 'bookings', 'spaces', 'banners', 'dashboard', 'settings', 'revenue'] as const`
  - `isRealApi(module)` returns `false` for every module when `VITE_USE_MOCKS === 'true'`; otherwise returns `true` for every module in `INTEGRATED_MODULES`.
  - When `VITE_USE_MOCKS` is omitted or `'false'`, all 8 integrated modules connect to `VITE_API_BASE_URL` (default `'https://localhost:7111/api'`).
- **No Silent Mock Fallback**: In real mode, failed API requests throw immediately and display a clean inline error state with **Retry**. When `VITE_USE_MOCKS=true`, screens run against local/seeded mock data.
- **Server-Fixed Paging (`20` rows/page)**: All paginated endpoints fix `limit` at `20` on the server. The frontend never sends `limit` in real API requests.
- **Time Handling Rules**:
  - **Plain calendar dates (`"yyyy-MM-dd"`)** — e.g., `joinedDate`, `bookingDate`, `throughDate`, `eligibleThroughDate`, `oldestBookingDate`, daily chart `date` — are formatted strictly via string manipulation (`dd/MM/yyyy`) and **never** passed through `Date` or timezone conversion.
  - **Space-local wall-clock times (`"HH:mm:ss"`)** — `bookingDate`, `startTime`, `endTime` in Bookings and Overview `parkedNow` — are displayed verbatim in the parking space's own `timezone` (`HH:mm`).
  - **UTC ISO-8601 timestamps** — `createdAt`, `updatedAt`, `generatedAt`, `reviewedAt`, `disabledAt`, `paidAt`, `heldAt`, `releasedAt`, `requestedAt`, `processedAt`, `changedAt`, `sinceAt`, `accountUpdatedAt`, Banner `startDate`/`endDate` — are formatted in IST (`Asia/Kolkata`, `UTC+05:30`). Dashboard (12 months) and Revenue (24 months) month selectors run in IST, and Banner schedules convert IST inputs deterministically to/from UTC ISO-8601.

---

## 3. Architecture & File Structure

```
├── .env.example                     # Frontend Vite env template (VITE_API_BASE_URL, VITE_USE_MOCKS)
├── docs/
│   └── API_CONTRACT.md              # Full REST API specification, payloads & error codes
├── src/
│   ├── assets/images/               # Parking facility visual assets
│   ├── components/
│   │   ├── common/                  # Shared UI primitives & states
│   │   │   ├── Avatar.tsx           # Deterministic initial-based avatars (--av-1..--av-6)
│   │   │   ├── DeltaChip.tsx        # MoM positive/negative comparison chip
│   │   │   ├── EmptyState.tsx       # Empty result states & reset actions
│   │   │   ├── ErrorState.tsx       # Friendly error card with Retry action
│   │   │   ├── HatchedProgress.tsx  # Striped hero progress bar with hover share tooltip
│   │   │   ├── InfoTip.tsx          # Keyboard/hover accessible info tooltip
│   │   │   ├── LiveChip.tsx         # Live IST timestamp indicator chip
│   │   │   ├── Pagination.tsx       # Windowed page navigation bar (20 rows/page)
│   │   │   ├── SafeImage.tsx        # Image wrapper with graceful error fallback
│   │   │   ├── Skeletons.tsx        # Layout-matched loading skeletons
│   │   │   └── StatusIndicator.tsx  # Zero-pill dot + label semantic status (.pm-status)
│   │   ├── revenue/                 # Revenue & Payouts sub-components
│   │   │   ├── MarkPayoutPaidDialog.tsx
│   │   │   ├── MarkRefundedDialog.tsx
│   │   │   ├── MonthlyStatementDialog.tsx
│   │   │   ├── PayoutDetailDrawer.tsx
│   │   │   ├── PayoutsListTab.tsx
│   │   │   ├── ReadyToPayTab.tsx
│   │   │   ├── RefundsListTab.tsx
│   │   │   ├── RevenueDailyChart.tsx
│   │   │   └── RevenueOverviewTab.tsx
│   │   ├── settings/                # Settings tab sub-components
│   │   │   ├── AddAdminDialog.tsx
│   │   │   ├── CompanyTab.tsx
│   │   │   ├── PricingTab.tsx
│   │   │   ├── ProfileTab.tsx
│   │   │   └── TeamTab.tsx
│   │   ├── BannerFormDialog.tsx
│   │   ├── BannerStatusBadge.tsx
│   │   ├── BannersManager.tsx
│   │   ├── BookingsManager.tsx
│   │   ├── ChecklistManagerDialog.tsx
│   │   ├── ConfirmDialog.tsx
│   │   ├── DashboardOverview.tsx
│   │   ├── DemoPaymentModal.tsx
│   │   ├── DesignSystemShowcase.tsx
│   │   ├── NewBookingModal.tsx
│   │   ├── NotFoundView.tsx
│   │   ├── ParkingSpacesManager.tsx
│   │   ├── RealCancelBookingDialog.tsx
│   │   ├── RealNewBookingModal.tsx
│   │   ├── RevenueReports.tsx
│   │   ├── SettingsView.tsx
│   │   ├── Sidebar.tsx
│   │   ├── SpaceAvailabilityDialog.tsx
│   │   ├── SpaceDetailDialog.tsx
│   │   ├── SpaceReviewsTab.tsx
│   │   ├── SpaceStatusBadge.tsx
│   │   ├── TopNav.tsx
│   │   ├── UnauthorizedView.tsx
│   │   └── UsersManager.tsx
│   ├── config/
│   │   ├── authconfig.ts            # AUTH_CONFIG & provider mode helpers (Google-only default)
│   │   ├── authconfig.test.ts
│   │   ├── integration.ts           # INTEGRATED_MODULES & isRealApi()
│   │   └── integration.test.ts
│   ├── constants/
│   │   ├── amenities.ts
│   │   └── bookingConstants.ts      # MIN_DURATION=30, STEP_DURATION=15, banner limits
│   ├── context/
│   │   └── AdminContext.tsx         # Session state, preview role, palette & theme persistence
│   ├── data/
│   │   ├── locations.ts
│   │   └── mockData.ts
│   ├── hooks/                       # TanStack Query hooks (30s-60s staleTime, AbortSignal)
│   │   ├── useAdminBanners.ts
│   │   ├── useAdminBookings.ts
│   │   ├── useAdminDashboard.ts
│   │   ├── useAdminRevenue.ts
│   │   ├── useAdminSettings.ts
│   │   ├── useAdminSpaces.ts
│   │   └── useAdminUsers.ts
│   ├── lib/
│   │   ├── bookingHelpers.ts
│   │   ├── motion.ts
│   │   ├── razorpayCheckout.ts
│   │   └── razorpayCheckout.test.ts
│   ├── pages/
│   │   ├── AuthCallbackView.tsx     # /auth/callback OAuth session bootstrap & safe redirect
│   │   └── LoginView.tsx
│   ├── services/                    # Axios apiClient + per-module REST & mock services
│   │   ├── apiClient.ts
│   │   ├── authService.ts
│   │   ├── bannersService.ts
│   │   ├── bookingsService.ts
│   │   ├── dashboardService.ts
│   │   ├── index.ts
│   │   ├── locationsService.ts
│   │   ├── paymentService.ts
│   │   ├── revenueService.ts
│   │   ├── settingsService.ts
│   │   ├── spotsService.ts
│   │   └── usersService.ts
│   ├── types/
│   │   ├── api.ts
│   │   └── index.ts
│   ├── utils/                       # Pure normalization, formatting, validation, RBAC & tests
│   │   ├── adminAuth.ts             # OAuth URL builder (no duplicate /api) & safe returnTo validation
│   │   ├── appearance.ts / appearance.test.ts
│   │   ├── banners.ts / banners.test.ts
│   │   ├── bookings.ts / bookings.test.ts
│   │   ├── dashboard.ts / dashboard.test.ts
│   │   ├── errorMessages.ts
│   │   ├── revenue.ts / revenue.test.ts
│   │   ├── routes.ts / routes.test.ts
│   │   ├── settings.ts / settings.test.ts
│   │   ├── spaces.ts / spaces.test.ts
│   │   ├── spots.ts / spots.test.ts
│   │   ├── theme.ts / theme.test.ts
│   │   ├── users.ts / users.test.ts
│   │   └── verification.ts
│   ├── App.tsx
│   ├── index.css                    # Design token CSS variables & .pm-* utilities
│   └── main.tsx
```

- **Stack**: React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query v5, React Hook Form + Zod, Axios, Lucide React, Motion.

---

## 4. Module Guide

### 4.0. Authentication & Google OAuth (`/login`, `/auth/callback`)
- **Configuration (`src/config/authconfig.ts`)**: Mirrors the User Portal `authconfig` pattern with `AUTH_CONFIG` and helpers (`getEnabledAuthProviders`, `isAuthProviderEnabled`, `hasAnyAuthProvider`, `validateAuthConfig`, `hasEmailAuth`, `hasPhoneAuth`, `hasSocialAuth`, `hasAlternativeAuth`, `isDirectAuthMode`, `isMixedAuthMode`, `isEmailOnlyMode`, `getLoginRoute`).
  - **Current real-mode configuration**: `google` is enabled (`"Continue with Google"`); `email`, `github`, `apple`, and `phone` are disabled.
  - **To enable/disable providers**: Toggle the `enabled` boolean in `AUTH_CONFIG` and keep it aligned with the backend `OAuth.AdminAllowedProviders` and `LoginMethods.Admin` settings. Phone login is only rendered when both enabled and supported.
  - **Preserved email & mock/demo login**: The existing email/password form (`POST /AdminAuth/Login`) remains intact for future activation. When `VITE_USE_MOCKS=true` (`!isRealApi('auth')`), mock/demo email sign-in remains active even while `AUTH_CONFIG.email.enabled` is `false`.
- **OAuth Flow & Endpoints**:
  - `GET /api/admin/thirdpartyauth/google/login` — Initiated via full-page browser navigation (`window.location.assign`), never AJAX. Appends `?redirectTo=...` (validated via `safeRedirect`) only when a return path is present. Path resolution checks whether `VITE_API_BASE_URL` already ends with `/api` to avoid duplicate `/api/api`.
  - `GET /api/admin/thirdpartyauth/callback` — Backend OAuth callback sets the `HttpOnly` `admin_access_token` cookie and redirects to `/auth/callback` (optional `?redirectTo=...`) or `/login?error_key={key}` on failure.
  - `GET /api/admin/thirdpartyauth/error?key={key}` — Called by `/login` with no credentials (`withCredentials: false`) when `error_key` is present; displays the backend message as plain text (or `"Google sign-in failed. Please try again."`) and strips `error_key` from the URL via `history.replaceState`.
  - `GET /AdminAuth/Me` — Called by the public `/auth/callback` route and on app bootstrap (`withCredentials: true`) to restore the admin session. After success, navigates (replace) to `safeRedirect(redirectTo)` or `/overview`; on failure, navigates to `/login` and displays `getErrorMessage(error)`.
- **Admin Authorization Requirement**: Google sign-in never auto-creates admin accounts or grants privileges. Only existing authorized ParkMitra admins whose Google account matches their registered admin email are permitted access by the backend.
- **Required Backend Configuration**:
  ```json
  {
    "OAuth": {
      "AdminAllowedProviders": ["google"]
    },
    "LoginMethods": {
      "Admin": {
        "EmailLoginEnabled": false,
        "GoogleLoginEnabled": true
      }
    }
  }
  ```

### 4.1. Operations Overview (`/overview`)
- **Endpoints**: `GET /admin/dashboard` (optional `?month=yyyy-MM` in IST).
- **Features**:
  - 4 toned KPI cards (`--tint-1`..`--tint-4`) including Gross bookings, Platform commission, Parked now (with 56px bay utilisation ring), and Verification queue.
  - Hero Top Cities card (`--hero`) with hatched bars and share-of-total hover tooltips.
  - Live Parked Now list linking to `/bookings?status=active&search=...` and Verification queue linking to `/parking-spaces?status=pending&search=...`, plus a top-bar `● N parked now` live chip sharing the same React Query cache key for `superadmin`, `admin`, and `operations`.
  - Role-scoped rendering: omits sections returned as `null` and shows a friendly role notice if all sections are `null`.

### 4.2. User Bookings (`/bookings`)
- **Endpoints**: `GET /admin/bookings`, `GET /admin/bookings/{id}`, `GET /admin/bookings/booking-cities`, creation lookups (`GET /admin/users`, `/admin/bookings/available-spaces`, `/admin/bookings/users/{userId}/vehicles`, `/admin/bookings/spaces/{spaceId}/bookable-slots`, `/admin/bookings/price-preview`), `POST /admin/bookings`, `/admin/payments/create-order|verify|mark-failed|mark-abandoned`, and `POST /admin/bookings/{id}/cancel`.
- **Features**:
  - Segmented status tabs (`All Bookings`, `Parked Now`, `Upcoming`, `Completed`, `Cancelled`) with server counts, 400ms debounced search, city/vehicle/date filters, column sorting, URL query sync, and 20-row server pagination.
  - **Create New Booking (`RealNewBookingModal.tsx`)**: Selects active registered user, approved live space, date/time window in space timezone (`MIN_DURATION = 30`, `STEP_DURATION = 15`, ends by `23:59`), non-conflicting vehicle, bookable slot, server price preview, and Razorpay Checkout payment.
  - **Cancel Booking (`RealCancelBookingDialog.tsx`)**: Cancels `upcoming` or `active` bookings with a mandatory 10–500 character reason and an optional full-refund override checkbox (for host/ParkMitra-caused cancellations). **A cancelled booking earns the host nothing.** Cancellation and refund policy: working draft, to be decided (see TODO.md). Queued refunds are recorded by finance by hand in **Refunds** (`/revenue-reports?tab=refunds`).
  - **Error Codes**: `BOOKING_NOT_FOUND`, `BOOKING_NOT_CANCELLABLE`, `USER_NOT_FOUND`, `USER_BLOCKED`, `SPACE_NOT_AVAILABLE`, `SPACE_OWNED_BY_USER`, `VEHICLE_NOT_FOUND`, `VEHICLE_TYPE_NOT_SUPPORTED`, `INVALID_DURATION`, `PAST_TIME_NOT_ALLOWED`, `SLOT_REQUIRED`, `SLOT_INVALID`, `VEHICLE_CONFLICT`, `SLOT_CONFLICT`, `BOOKING_FAILED`, `INVALID_INPUT`.

### 4.3. Parking Spaces (`/parking-spaces`)
*(Legacy `/spot-verification` and `/spots-directory` redirect to `/parking-spaces`.)*
- **Endpoints**: `GET /admin/parking-spaces`, `GET /admin/parking-spaces/filtered-cities`, `GET /admin/parking-spaces/{id}`, `PUT /admin/parking-spaces/{id}/verification`, `POST /admin/parking-spaces/{id}/review`, `POST /admin/parking-spaces/{id}/availability`, `GET/POST/PATCH /admin/verification-checklist*`, and `GET /admin/reviews/{id}`.
- **Features**:
  - Unified queue with status tabs (`All`, `Pending Review`, `Live`, `Disabled`, `Rejected`), 400ms debounced search, city filter, sorting, and 20-row server pagination.
  - **Space Detail Dialog (`SpaceDetailDialog.tsx`)**: Photo gallery, coordinates, tariffs, amenities, host profile, grouped verification checklist (`verified` / `pending` / `na` with remark up to 300 chars), `Approve & Publish Live` / `Reject` (10–500 char reason), and read-only driver reviews (`SpaceReviewsTab.tsx`).
  - **Availability Toggle (`SpaceAvailabilityDialog.tsx`)**: Disables live spaces with upcoming-booking warning and 10–500 char internal reason, or re-enables disabled spaces.
  - **Global Checklist (`ChecklistManagerDialog.tsx`)**: Add criteria or edit description/mandatory/active flags (`superadmin`, `admin`, `operations`).
  - **Error Codes**: `SPACE_NOT_FOUND`, `ITEM_NOT_FOUND`, `SPACE_NOT_PENDING`, `SPACE_NOT_APPROVED`, `MANDATORY_ITEMS_PENDING`, `INVALID_ACTION`, `INVALID_INPUT`.

### 4.4. User Directory (`/users`)
- **Endpoints**: `GET /admin/users`, `GET /admin/users/{id}`, `GET /admin/bookings/{id}/bookings`, `GET /admin/bookings/{id}/spots`, `PATCH /admin/users/{id}/status`.
- **Features**:
  - Search by name, email, mobile, or 36-char GUID; filters for role (`user` | `host`), status (`active` | `blocked`), owns spaces, phone verified, joined date range, and bookings count; sorting; 20-row pagination.
  - Detail drawer with **Overview**, **Bookings**, and **Parking Spots** tabs (`rating` is weighted host review average, or `null` when unreviewed/non-host).
  - Block/unblock accounts (mandatory reason `<= 500` chars when blocking).
  - **Error Codes**: `USER_NOT_FOUND`, `CANNOT_BLOCK_SELF`, `SUPER_ADMIN_PROTECTED`, `FORBIDDEN_ROLE`, `INVALID_INPUT`.

### 4.5. Banners (`/banners`)
- **Endpoints**: `GET /admin/banners`, `POST /admin/banners/create`, `PUT /admin/banners/{id}`, `PATCH /admin/banners/{id}/status`.
- **Features**:
  - Lifecycle tabs (`All`, `Live`, `Scheduled`, `Hidden`, `Expired`), 400ms debounced search, sorting, 20-row pagination, IST schedule pickers converted to UTC ISO-8601, live preview, and duplicate flow.
  - Supports `offer`, `announcement`, and text-only `maintenance` banners. Real-mode banners are hidden rather than deleted; `expired` banners are immutable (`409 BANNER_EXPIRED`).
  - **Error Codes**: `BANNER_NOT_FOUND`, `BANNER_EXPIRED`, `INVALID_INPUT`.

### 4.6. Revenue & Payouts (`/revenue-reports`)
- **Endpoints**: `GET /admin/revenue/overview`, `GET /admin/revenue/statement`, `GET /admin/revenue/export`, `GET /admin/payouts/host-balances`, `POST /admin/payouts/create`, `GET /admin/payouts`, `GET /admin/payouts/export`, `GET /admin/payouts/{id}`, `GET /admin/payouts/{id}/items`, `GET /admin/payouts/{id}/account`, `POST /admin/payouts/{id}/mark-paid`, `POST /admin/payouts/{id}/hold`, `POST /admin/payouts/{id}/release`, `GET /admin/refunds`, `POST /admin/refunds/{paymentId}/mark-refunded`.
- **Features**:
  - **Revenue Tab (`?tab=revenue&month=yyyy-MM`)**: 24-month IST selector, monthly CSV export, printable Company Statement modal, 3 tinted KPI cards (with `Refunded {amount}` shown in Gross bookings when above zero), interactive 31-day GBV bar chart (with accessible table toggle), and 6 Payout Position cards including **Refunds to process** linking to the Refunds tab. **A cancelled booking earns the host nothing.**
  - **Ready to Pay Tab (`?tab=ready`)**: 400ms debounced search, multi-column sort, missing payout-account indicators, and single-host or batch `Create payout` actions.
  - **Payouts Tab (`?tab=payouts&status=`)**: 3 payout statuses (`All`, `Pending`, `On hold`, `Paid`), pending transfer sheet CSV export, UTR/UPI `Mark as paid` validation, `Put on hold` (10–500 char reason), `Resolved: release to pending` (returns payout to Pending; does not pay it), and `PayoutDetailDrawer` with uncached 60-second auto-hiding bank/UPI reveal and paginated payment lines.
  - **Refunds Tab (`?tab=refunds&status=`)**: Status tabs (`All`, `Pending`, `Refunded` with counts), 400ms debounced search, sort dropdown (default oldest requested first), `To refund` banner, copyable Razorpay payment ID/amount, and `Mark as refunded` recording workflow with confirmation dialog.
  - **Error Codes**: `TOO_MANY_LINES`, `TOO_MANY_ROWS`, `NO_ELIGIBLE_LINES`, `NO_PAYOUT_ACCOUNT`, `PAYOUT_CONFLICT`, `PAYOUT_CHANGED`, `PAYOUT_NOT_PENDING`, `PAYOUT_NOT_ON_HOLD`, `PAYOUT_ON_HOLD`, `PAYOUT_NOT_FOUND`, `DUPLICATE_REFERENCE`, `REFUND_NOT_FOUND`, `REFUND_NOT_PENDING`, `INVALID_INPUT`.

### 4.7. Settings & Team (`/settings`)
- **Endpoints**: `GET/PUT /admin/settings/pricing`, `GET /admin/settings/pricing/history`, `GET/PUT /admin/settings/company`, `GET /admin/settings/locations/states|cities`, `GET /admin/settings/team`, `PUT /admin/settings/team/{userId}/role`, `DELETE /admin/settings/team/{userId}`, `GET/PUT /admin/settings/profile`, `POST /admin/settings/profile/change-password`.
- **Tabs (`?tab=pricing|company|team|profile`)**:
  - **Pricing & Commission**: Host commission %, Service fee toggle + %, GST on service fee toggle + %, mandatory 10–500 char change reason, delta confirmation dialog, and 20-row paged change history.
  - **Company & Invoices**: Legal name, auto-uppercased 21-char CIN & 15-char GSTIN, searchable State/City selects, 6-digit PIN, support email/phone, optional `https://` website.
  - **Admin Team & Roles**: 20-row paged roster, permanent `superadmin` lock, `Add admin` user lookup (`superadmin` only), role change & revoke dialogs.
  - **My Profile & Security**: Editable full name, read-only verified email/mobile, password update, and client-side palette/theme controls.
  - **Error Codes**: `PRICING_NOT_CONFIGURED`, `NO_CHANGES`, `INVALID_INPUT`, `INVALID_CURRENT_PASSWORD`, `PASSWORD_UPDATE_FAILED`, `SUPER_ADMIN_PROTECTED`, `CANNOT_CHANGE_OWN_ROLE`, `USER_BLOCKED`, `USER_NOT_FOUND`.

### 4.8. Design System (`/design`, Mock-Only / Static)
- Accessible exclusively to `superadmin`. Contains no API requests; renders live UI tokens, contrast-verified status indicators, tinted KPI cards, segmented tabs, avatars, and interactive `Sage` / `Ocean` / `Mono` + `Light` / `Dark` / `System` controls.

---

## 5. Roles and Permissions Matrix (Screens & Actions)

| Screen / Action | superadmin | admin | operations | fieldofficer | finance | moderator | support | `role: null` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Top Bar Live Chip (`● N parked now`)** | Yes | Yes | Yes | No | No | No | No | No |
| **Top Bar "Preview as role" Switcher** | Yes | No | No | No | No | No | No | No |
| **Overview (`/overview`)** | All 3 sections | All 3 sections | Ops + Verification | Verification only | Revenue only | Empty notice | Empty notice | Unauthorized |
| **User Bookings (`/bookings`) — View, Create, Cancel** | Yes | Yes | Yes | 403 | 403 | 403 | 403 | Unauthorized |
| **Parking Spaces (`/parking-spaces`) — View List, Detail & Reviews** | Yes | Yes | Yes | Yes | 403 | 403 | 403 | Unauthorized |
| **Parking Spaces — Edit Checklist & Approve / Reject Pending** | Yes | Yes | Read-only | Yes | 403 | 403 | 403 | Unauthorized |
| **Parking Spaces — Disable / Enable Live Space** | Yes | Yes | Yes | Yes | 403 | 403 | 403 | Unauthorized |
| **Parking Spaces — Manage Global Checklist** | Yes | Yes | Yes | Read-only | 403 | 403 | 403 | Unauthorized |
| **User Directory (`/users`) — View & Block/Unblock Users/Hosts** | Yes | Yes | Yes | 403 | 403 | 403 | 403 | Unauthorized |
| **User Directory — Block/Unblock Other Admins** | Yes (not self/superadmin) | No | No | No | No | No | No | Unauthorized |
| **Banners (`/banners`) — View, Create, Edit, Duplicate, Show/Hide** | Yes | Yes | Yes | 403 | 403 | 403 | 403 | Unauthorized |
| **Revenue & Payouts (`/revenue-reports`) — View, Statement & Revenue CSV** | Yes | Yes (read-only) | 403 | 403 | Yes | 403 | 403 | Unauthorized |
| **Revenue & Payouts — Create, Mark Paid, Hold, Release, Pending CSV, Reveal Bank/UPI, Mark Refunded** | Yes | No | No | No | Yes | No | No | Unauthorized |
| **Settings — Pricing & Company (`?tab=pricing\|company`)** | Yes | Yes | 403 | 403 | Yes | 403 | 403 | Unauthorized |
| **Settings — Admin Team View (`?tab=team`)** | Yes | Yes (read-only) | 403 | 403 | 403 | 403 | 403 | Unauthorized |
| **Settings — Add Admin, Change Role, Remove Access** | Yes | No | No | No | No | No | No | Unauthorized |
| **Settings — My Profile, Change Password & Appearance (`?tab=profile`)** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Unauthorized |
| **Design System (`/design`, Static)** | Yes | 403 | 403 | 403 | 403 | 403 | 403 | Unauthorized |

---

## 6. Palettes, Design Tokens & Contrast Rules

The styling system (`src/index.css`, `src/utils/theme.ts`, `src/utils/appearance.ts`) supports **three palettes** (`sage` default, `ocean`, `mono`) in **Light**, **Dark** (`html.dark`), and **System** modes. Legacy `"teal"` and `"amber"` values normalize automatically to `"sage"`. Preferences persist client-side in `localStorage` under `parkmitra_palette` and `parkmitra_theme`.

### Core CSS Tokens
- **Canvas & Surfaces**: `--bg-from`, `--bg-to`, `--glow-1`, `--glow-2`, `--card` (frosted glass `.pm-card`, 24px radius), `--card-solid` (opaque tables/dialogs `.pm-card-solid`), `--input`, `--hairline`, `--shadow-card`, `--shadow-float`.
- **Typography & Ink**: `--ink`, `--on-ink`, `--text`, `--text-muted`, `--text-subtle`, `--accent`, `--accent-text`.
- **Tinted KPIs & Hero**: `--tint-1`..`--tint-4`, `--on-tint-1`, `--on-tint`, `--on-tint-muted`, `--on-tint-1-muted`, `--hero`, `--on-hero`, `--on-hero-muted`, `--hero-bar-from`, `--hero-bar-to`, `--live`, `--on-live`, `--ramp-1`..`--ramp-3`.
- **Segmented Tabs**: `--track`, `--tab-idle`, `--pill-active`, `--tab-pill-shadow`.
- **Semantic Status & Dots (`.pm-status`)**: `--ok`/`--ok-bg`/`--dot-ok`, `--warn`/`--warn-bg`/`--dot-warn`, `--bad`/`--bad-bg`/`--dot-bad`, `--info`/`--info-bg`/`--dot-info`, `--dot-idle`.
- **Sidebar & Avatars**: `--sidebar-bg`, `--sidebar-fg`, `--sidebar-muted`, `--sidebar-active`, `--av-1`..`--av-6`, `--av-1-fg`..`--av-6-fg`.

### Enforced Contrast Rules (WCAG AA across all 6 palette/mode pairs)
1. **Tab Tracks (`--tab-idle` on `--track`)**: Idle tab labels and idle count pills inside every segmented tab bar must use `--tab-idle` (`#3E4D48` sage light, `#3A4A55` ocean light, `#3C3C3C` mono light; `var(--text-muted)` in all dark modes). Never place `--text-muted` or `--text-subtle` directly on `--track`.
2. **Subtle Text (`--text-subtle`)**: Reserved strictly for placeholders, captions, and timestamps on `--card`, `--card-solid`, or the page canvas (`#58655F` sage light, `#4F5F6B` ocean light, `#5F5F5F` mono light).
3. **Tinted KPI Cards**: Secondary labels and captions on `--tint-1..4` use `--on-tint-muted` (and `--on-tint-1-muted` on card 1 in `mono`).
4. **Design System Header**: The `"DEV / DESIGN ROUTE"` badge uses `background: var(--track)` with `color: var(--ink)`, and the subtitle caption uses `var(--text-muted)`.

---

## 7. Financial Calculations Reference

Server pricing and booking totals follow the Settings Pricing rules (`src/components/settings/PricingTab.tsx` & `GET /admin/bookings/price-preview`):

| Metric | Formula | Source |
| :--- | :--- | :--- |
| **Base Parking Tariff (`basePrice`)** | $\text{Duration} \times \text{Facility Rate}$ (hourly or full-day rate) | Facility rate & booking duration |
| **Service Fee (`serviceFee`)** | `serviceFeeEnabled ? basePrice * (serviceFeePercent / 100) : 0` | Settings: `serviceFeeEnabled`, `serviceFeePercent` |
| **GST on Service Fee (`gst`)** | `gstEnabled ? serviceFee * (gstPercent / 100) : 0` | Settings: `gstEnabled`, `gstPercent` (e.g. 18%) |
| **Host Commission (`hostCommission`)** | `basePrice * (hostCommissionPercent / 100)` | Settings: `hostCommissionPercent` |
| **Host Payout (`hostPayout`)** | `basePrice - hostCommission` | Credited to host after settlement delay |
| **Driver Total Payable (`totalPayable`)** | `basePrice + serviceFee + gst` | Total Razorpay checkout charge |

---

## 8. Security Notes

- **HttpOnly Cookie Session**: Authentication uses the `admin_access_token` `HttpOnly` cookie with `apiClient` configured for `withCredentials: true`. The frontend never sends an `Authorization` header and never accesses JWTs.
- **No Frontend Secrets**: No API secrets, Razorpay key secrets, or private credentials are stored in the SPA or `VITE_*` variables.
- **Uncached Bank & UPI Details**: In `Revenue & Payouts`, `GET /admin/payouts/{id}/account` is fetched imperatively into local component state in `PayoutDetailDrawer.tsx`—never stored in TanStack Query cache, `localStorage`, or `sessionStorage`—and is cleared automatically when the drawer closes or after 60 seconds.
- **Account & Role Safeguards**: Admins cannot block themselves (`CANNOT_BLOCK_SELF`), cannot change their own role (`CANNOT_CHANGE_OWN_ROLE`), and cannot block/demote/remove `superadmin` (`SUPER_ADMIN_PROTECTED`).

---

## 9. Local Development & Testing

### Environment Setup
Copy `.env.example` to `.env.local` (Vite does not read `.env.example`):
```bash
cp .env.example .env.local
```
Variables read by the frontend:
- `VITE_API_BASE_URL` — Backend API root (default `https://localhost:7111/api`).
- `VITE_USE_MOCKS` — Set `'true'` for mock mode across all modules; `'false'` or omit to use the real API for all 8 integrated modules.

### Commands
```bash
npm install      # Install dependencies
npm run dev      # Start Vite dev server on http://localhost:3000
npm test         # Run all 93 automated unit tests (13 test files via tsx --test)
npm run lint     # Type-check with tsc --noEmit
npm run build    # Produce production static bundle in dist/
```

### Automated Unit Test Suite (`npm test`)
Runs **93 tests across 13 `*.test.ts` files**:
- `src/config/integration.test.ts`
- `src/lib/razorpayCheckout.test.ts`
- `src/utils/appearance.test.ts`, `banners.test.ts`, `bookings.test.ts`, `dashboard.test.ts`, `revenue.test.ts`, `routes.test.ts`, `settings.test.ts`, `spaces.test.ts`, `spots.test.ts`, `theme.test.ts`, `users.test.ts`

### Local ASP.NET Core & Cross-Origin Cookie Notes
Run the ASP.NET Core API with its HTTPS profile, matching Google OAuth redirect URI / backend `OAuth.AdminAllowedProviders` + `LoginMethods.Admin` settings, and `AllowCredentials()` CORS matching the portal origin (`http://localhost:3000` or your Dev Tunnel / preview domain). In cloud preview iframes where the SPA origin differs from `localhost`, browsers treat `admin_access_token` as a third-party cookie—allow third-party cookies for the preview origin or run locally on `http://localhost:3000` / HTTPS Dev Tunnel. Ensure `/auth/callback` and `/login` are allowed redirect origins on the backend.

---

## 10. Deployment

The portal compiles to a static SPA in `dist/` via `npm run build` (`vite build`).

1. **Static Host SPA Rewrite**: Configure your static host (Nginx, Cloudflare Pages, Netlify, Vercel, S3/CloudFront) to rewrite all non-file routes to `/index.html` (`200 OK`) so clean URLs (`/overview`, `/bookings`, `/parking-spaces`, `/users`, `/banners`, `/revenue-reports`, `/settings`, `/design`, `/login`, `/auth/callback`) work directly on deep-links and browser refreshes. Unknown routes still render `NotFoundView` client-side while preserving the URL.
2. **Build-Time Environment Variables**:
   - `VITE_API_BASE_URL` — Public HTTPS URL of your production API (e.g. `https://api.parkmitra.in/api`).
   - `VITE_USE_MOCKS` — `false` (or omitted) for production.
3. **CORS & Cookie Configuration (Backend)**:
   - Configure ASP.NET Core CORS with explicit origin(s) matching the deployed admin SPA origin (wildcard `*` is invalid with credentials) and `.AllowCredentials()`.
   - When the portal and API sit on different origins/subdomains, deploy both over **HTTPS** and ensure the API issues `admin_access_token` with `HttpOnly; Secure; SameSite=None; Path=/`.

# ParkMitra Admin Portal

> **Enterprise Operations & Financial Management Platform**  
> Companion admin system for the **ParkMitra** smart parking ecosystem ([dev.parkmitra.co.in](https://dev.parkmitra.co.in/search) / [GitHub: park-share](https://github.com/tuharhirawat/park-share)).

---

## 1. System Overview

The **ParkMitra Admin Portal** provides a centralized command center for managing urban parking operations, reviewing and onboarding property hosts, resolving driver disputes, and processing monthly revenue settlements across Indian metro hubs (Bengaluru, Mumbai, Delhi NCR, Pune, and Hyderabad).

### Target Personas & Real Administrative Roles
- **Super Admin (`superadmin`)**: Permanent root administrator assigned directly in the database (`user_roles`). Holds unrestricted permissions across all operational modules, team governance, and configuration settings.
- **Admin (`admin`)**: Comprehensive administrative authority managing the User Directory, reservations, parking inventory, spot verification queues, promotional campaigns, and platform rules.
- **Operations (`operations`)**: Day-to-day operations leads managing the User Directory, scheduling, and cancelling bookings, parking facility statuses, and promotional banners.
- **Field Officer (`fieldofficer`)**: Onboarding inspection of parking facilities, review of safety evidence, and execution of site verification checklists.
- **Finance (`finance`)**: Monthly Gross Booking Value (GBV) accounting, platform commission tracking, 18% GST settlement, and host payout disbursements.
- **Moderator (`moderator`)**: Community content and reviews monitoring, moderation oversight, and user inquiry triaging.
- **Support (`support`)**: Operational customer service assistance, reservation status lookups, and account troubleshooting.

*Customer roles (`"user"` and `"host"`) never grant administrative portal access.*

---

## 2. Architecture & Tech Stack

```
├── docs/
│   └── API_CONTRACT.md              # Complete REST API Contract with JSON request/response examples
├── src/
│   ├── assets/images/               # Parking facility visual assets
│   │   ├── spot_commercial_plot_1793550064251.jpg
│   │   ├── spot_ev_charging_hub_1793550064999.jpg
│   │   ├── spot_gated_society_1793550063664.jpg
│   │   └── spot_underground_basement_1793550063256.jpg
│   ├── components/
│   │   ├── settings/                # Real-mode Settings tab modules (Pricing, Company, Team, Profile)
│   │   │   ├── AddAdminDialog.tsx   # Debounced ParkMitra user search and role assignment modal
│   │   │   ├── CompanyTab.tsx       # Legal entity details, CIN/GSTIN validation, state/city selects
│   │   │   ├── PricingTab.tsx       # Platform commission, service fee, GST rules & change history
│   │   │   ├── ProfileTab.tsx       # Staff profile update, password security & appearance switcher
│   │   │   └── TeamTab.tsx          # Paginated admin team roster and role permissions governance
│   │   ├── common/                  # Shared accessible state components
│   │   │   ├── EmptyState.tsx       # Contextual empty state illustrations and clear actions
│   │   │   ├── ErrorState.tsx       # Friendly service-code mapped errors with Retry
│   │   │   ├── SafeImage.tsx        # Resilient image component with fallback handling
│   │   │   └── Skeletons.tsx        # High-fidelity layout-matching skeleton loaders
│   │   ├── AddParkingSpotModal.tsx  # Host parking space creation modal
│   │   ├── AdminRescheduleDialog.tsx # Booking rescheduling dialog
│   │   ├── AdminReschedulePriceSummary.tsx # Delta price breakdown for reschedule requests
│   │   ├── BannerFormDialog.tsx     # Create/edit/view/duplicate promotional & notice banner dialog
│   │   ├── BannersManager.tsx       # Promotional banners & notice manager (real API + mock)
│   │   ├── BannerStatusBadge.tsx    # Accessible status badge for Banners
│   │   ├── BookingsManager.tsx      # Reservation data grid, status tabs, and cancel/reschedule
│   │   ├── ChecklistManagerDialog.tsx # Global verification checklist add/edit/toggle dialog
│   │   ├── ConfirmDialog.tsx        # Standard accessible confirmation modal
│   │   ├── DashboardOverview.tsx    # Live operational KPIs and facility metrics
│   │   ├── DemoPaymentModal.tsx     # Isolated checkout settlement dialog
│   │   ├── DesignSystemShowcase.tsx # Design system token audit (Super Admin only)
│   │   ├── LoginView.tsx            # /login authentication screen with persona credentials
│   │   ├── NewBookingModal.tsx      # Mode switcher for real vs mock New Booking modal
│   │   ├── NotFoundView.tsx         # Simple token-compliant 404 page
│   │   ├── ParkingSpacesManager.tsx # Unified Parking Spaces queue, filters, review, and availability
│   │   ├── RealCancelBookingDialog.tsx # Real-mode booking cancellation confirmation modal
│   │   ├── RealNewBookingModal.tsx  # Real-mode admin booking flow with Razorpay Checkout
│   │   ├── ReduceTimeConfirmation.tsx # Warning prompt when curtailing reserved windows
│   │   ├── RevenueReports.tsx       # Financial statements, CSV export, and host disbursements
│   │   ├── SettingsView.tsx         # Platform commission, company profile, and team roster
│   │   ├── Sidebar.tsx              # Viewport-pinned navigation sidebar with active indicator
│   │   ├── SpaceAvailabilityDialog.tsx # Disable/enable parking space confirmation dialog
│   │   ├── SpaceDetailDialog.tsx    # 2-column parking space inspection, verification & reviews dialog
│   │   ├── SpaceReviewsTab.tsx      # Read-only parking space rating summary and reviews list
│   │   ├── SpaceStatusBadge.tsx     # Accessible status badge for Parking Spaces
│   │   ├── TopNav.tsx               # Contextual breadcrumb, live IST clock, and profile menu
│   │   ├── UnauthorizedView.tsx     # 403 Access Restricted view with Logout action
│   │   └── UsersManager.tsx         # User Directory (table, responsive cards, filters, and drawer)
│   ├── config/
│   │   ├── integration.ts           # Central real/mock integration switch & startup logger
│   │   └── integration.test.ts      # Automated unit tests for module integration switch
│   ├── constants/
│   │   ├── amenities.ts             # Standard parking amenities and facility features
│   │   └── bookingConstants.ts      # Duration step constants (MIN=30, STEP=15) and scheduling constraints
│   ├── context/
│   │   └── AdminContext.tsx         # Global session state, preview role, and UI themes
│   ├── data/
│   │   ├── locations.ts             # Indian states and major cities lookup table
│   │   └── mockData.ts              # Seed dataset for mock-mode modules
│   ├── hooks/
│   │   ├── useAdminBanners.ts       # TanStack Query hooks for Banners list/create/update/status
│   │   ├── useAdminBookings.ts      # TanStack Query hooks for User Bookings list/detail/filters
│   │   ├── useAdminDashboard.ts     # TanStack Query hook for Overview metrics & live queues
│   │   ├── useAdminSettings.ts      # TanStack Query hooks for Settings pricing, company, team & profile
│   │   ├── useAdminSpaces.ts        # TanStack Query hooks for Parking Spaces & Checklist
│   │   └── useAdminUsers.ts         # TanStack Query hooks for User Directory
│   ├── lib/
│   │   ├── bookingHelpers.ts        # Timezone, DB time formatting, and duration math helpers
│   │   ├── motion.ts                # Standard motion transitions (150-250ms, ease-out)
│   │   ├── razorpayCheckout.test.ts # Exact-once callback unit tests for Razorpay wrapper
│   │   └── razorpayCheckout.ts      # Lazy Razorpay script loader and checkout wrapper
│   ├── services/
│   │   ├── apiClient.ts             # Axios instance with withCredentials: true for cookie auth
│   │   ├── authService.ts           # Authentication service switching via isRealApi('auth')
│   │   ├── bannersService.ts        # Mock promotional banners management
│   │   ├── bookingsService.ts       # Bookings list/detail (isRealApi('bookings')) + mock write helpers
│   │   ├── dashboardService.ts      # Overview endpoint client (isRealApi('dashboard')) + mock metrics
│   │   ├── index.ts                 # Service layer barrel exports
│   │   ├── locationsService.ts      # Indian state and city queries
│   │   ├── paymentService.ts        # Isolated payment collection abstraction
│   │   ├── revenueService.ts        # Mock monthly financials and host payout batches
│   │   ├── settingsService.ts       # Mock platform commission, company info, and team roster
│   │   ├── spotsService.ts          # Mock parking facilities and 5-point verification checklist
│   │   └── usersService.ts          # User Directory service switching via isRealApi('users')
│   ├── types/
│   │   ├── api.ts                   # Backend contract envelopes and directory/booking DTOs
│   │   └── index.ts                 # Domain entity types
│   ├── utils/
│   │   ├── banners.test.ts          # Unit tests for banner query normalization, IST helpers, and validation
│   │   ├── banners.ts               # Banner query normalization, IST↔UTC conversion, and validation
│   │   ├── bookings.test.ts         # Unit tests for bookings normalization, sorting, and formatters
│   │   ├── bookings.ts              # Query normalization, param builder, and wall-clock/IST formatters
│   │   ├── dashboard.test.ts        # Unit tests for IST month options, growth formatting, and error map
│   │   ├── dashboard.ts             # Overview IST month helpers, growth/bay formatters, and error mapping
│   │   ├── errorMessages.ts         # User-friendly error code mapping
│   │   ├── revenue.ts               # Commission, tax formulas, and CSV generator
│   │   ├── revenue.test.ts          # Pure logic financial unit tests
│   │   ├── routes.ts                # Route normalization and access validation
│   │   ├── routes.test.ts           # Unit tests for routing rules
│   │   ├── settings.ts              # Settings RBAC, pricing/company/password validation & IST helpers
│   │   ├── settings.test.ts         # Unit tests for Settings validation and role tab rules
│   │   ├── spots.ts                 # Slot code generators and coordinate validators
│   │   ├── spots.test.ts            # Unit tests for spot helpers
│   │   ├── spaces.ts                # Parking Spaces normalization, checklist draft, and RBAC helpers
│   │   ├── spaces.test.ts           # Unit tests for Parking Spaces helpers
│   │   ├── users.ts                 # Query param serializers for /admin/users
│   │   ├── users.test.ts            # Unit tests for directory query serialization
│   │   └── verification.ts          # Spot verification rules
│   ├── App.tsx                      # Root router, clean URL routing, and layout frame
│   ├── index.css                    # Design token CSS variables and Tailwind CSS v4 styling
│   └── main.tsx                     # React 19 application entry point
```

- **Frontend Framework**: React 19 (SPA on Vite 8) with TypeScript.
- **Form Management**: `react-hook-form` paired with `zod` and `@hookform/resolvers` for dirty-state tracking and client-side validation.
- **Styling & Design Tokens**: Tailwind CSS v4 design tokens (`data-palette="teal"` / `"amber"`), Plus Jakarta Sans, JetBrains Mono.
- **Unit Testing**: 23 automated unit tests executed using Node's test runner (`node:test` via `tsx`).

---

## 3. Backend Integration Status & Local Development

### 3.1. Integration Status Table

| Module | Integration Status | Active Endpoints / Implementation Mode |
| :--- | :---: | :--- |
| **Authentication** | **Integrated (Real API)** | `POST /AdminAuth/Login`, `GET /AdminAuth/Me`, `POST /AdminAuth/Logout` using `admin_access_token` cookie. |
| **User Directory** | **Integrated (Real API)** | `GET /admin/users`, `GET /admin/users/{id}`, `Bookings`, `Spots`, `PATCH /status`. |
| **Bookings Management** | **Bookings: read, create and cancel integrated; reschedule planned** | `GET /admin/bookings`, `GET /admin/bookings/{id}`, `GET /admin/bookings/booking-cities`, lookups (`available-spaces`, `vehicles`, `bookable-slots`, `price-preview`), `POST /admin/bookings`, `/admin/payments/*`, `POST /admin/bookings/{id}/cancel` (reschedule planned). |
| **Parking Spaces** | **Parking Spaces: list, detail, verification, review, availability, checklist integrated; Parking Spaces: reviews (read-only) integrated; admin-created spaces planned** | `GET /admin/parking-spaces`, `filtered-cities`, `{id}`, `reviews/{id}`, `PUT /verification`, `POST /review`, `POST /availability`, `/admin/verification-checklist` (`GET`, `create`, `update`). |
| **Revenue & Payouts** | *Mock Mode* | Planned `/api/AdminRevenue` endpoints. |
| **Promotional Banners** | **Banners: list, create, edit and show/hide integrated; image upload planned** | `GET /admin/banners`, `POST /admin/banners/create`, `PUT /admin/banners/{id}`, `PATCH /admin/banners/{id}/status` (multipart upload planned behind `BANNER_UPLOAD_ENABLED`). |
| **Platform Settings & Team** | **Settings: pricing, company, team and profile integrated** | `GET`/`PUT` `/admin/settings/pricing`, `/pricing/history`, `/company`, `/locations/states`, `/locations/cities`, `/team`, `PUT /team/{userId}/role`, `DELETE /team/{userId}`, `/profile`, `POST /profile/change-password`. |
| **Dashboard Overview** | **Overview: integrated** | `GET /admin/dashboard` (optional `?month=yyyy-MM` in IST; role-scoped `revenue`, `operations`, `verification`). |
| **Locations** | **Integrated within Company Settings** | `GET /admin/settings/locations/states`, `GET /admin/settings/locations/cities?state=...`. |

### 3.2. Integration Switch (`src/config/integration.ts`)
- Central switch exports `INTEGRATED_MODULES = ['auth', 'dashboard', 'users', 'bookings', 'spaces', 'banners', 'settings'] as const` and `isRealApi(module)`.
- **Rules**:
  - If `VITE_USE_MOCKS === 'true'`, returns `false` for every module.
  - Otherwise returns `true` only for modules listed in `INTEGRATED_MODULES`, and `false` for the rest.
  - An undefined `VITE_USE_MOCKS` defaults to real API for integrated modules (AI Studio does not load `.env` files).
- **No Silent Fallback**: In real mode, a failed request throws immediately so the screen shows its error/retry state. In mock mode, the User Directory displays a neutral `"Demo data"` badge next to the title.
- **Startup Mode Log**: In development mode (`import.meta.env.DEV`), the app logs the API base URL and active mode for each module on startup.

### 3.3. Local Development with the Real Backend
1. **Environment Setup**:
   Copy `.env.example` to `.env.local` (Vite does not load `.env.example`):
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_API_BASE_URL` (e.g. `https://localhost:7111/api` or a Dev Tunnel URL) and `VITE_USE_MOCKS=false`.
2. **Backend ASP.NET Core Setup**:
   Run the backend with its HTTPS profile. Ensure CORS allows the portal's origin with credentials (`AllowCredentials()`). In development, `Cors:AllowedOriginPatterns` can match the AI Studio preview origin.
3. **Third-Party Cookie Limitation in Cloud Previews**:
   Because the AI Studio preview origin differs from `localhost`, browsers (e.g. Chrome) classify the `admin_access_token` cookie as a third-party cookie and may block it.
   - *Symptom*: Login succeeds with HTTP 200, but subsequent calls (`/AdminAuth/Me`, `/admin/users`) return 401, redirecting back to `/login`.
   - *Resolution*: Allow third-party cookies for the preview origin via the eye/lock icon in the browser address bar, expose the backend via a Visual Studio Dev Tunnel, or run the portal locally using `npm run dev`.

---

## 4. Core Modules & Feature Walkthrough

### 4.1. Executive Dashboard (`DashboardOverview.tsx`, `/overview`)
- **Backend Integration (`isRealApi('dashboard') === true`)**:
  - Reads solely from `GET /admin/dashboard?month=yyyy-MM` (omits `month` for the current IST month) via `useAdminDashboard` with 60s `staleTime`, 60s active-tab auto-refresh, `keepPreviousData` transitions, and URL `?month=yyyy-MM` sync across the last 12 IST months.
  - **Role-Scoped Sections**: Automatically hides `revenue`, `operations`, or `verification` widgets returned as `null` without leaving grid gaps, or renders an empty-role state when all three are `null`.
  - **Widgets**: Verification action banner, Gross bookings (with info tooltip & MoM growth direction), Platform commission, Parked now count & live list (linking to `/bookings?status=active&search=...`), Verification queue count & preview (linking to `/parking-spaces?status=pending&search=...`), and Top cities this month.
- **Mock Mode (`VITE_USE_MOCKS=true`)**: Retains existing simulated dashboard metrics without audit data.

### 4.2. User Bookings Management (`BookingsManager.tsx`)
- **Backend Integration (List & Detail)**:
  - Connects to `GET /admin/bookings`, `GET /admin/bookings/{id}`, and `GET /admin/bookings/booking-cities` via TanStack Query hooks with `AbortSignal` cancellation, 400ms debounced search/filter updates, URL query-string sync, and 60s background refresh (paused while mobile draft filters are open).
  - Supports sorting on every column (`createdAt`, `vehicle`, `driver`, `space`, `owner`, `slot`, `startTime`, `amount`, `status`, plus `city` in the Sort by dropdown).
  - Displays parking space wall-clock `bookingDate`/`startTime`/`endTime` as `dd/MM/yyyy` and `HH:mm`, and UTC `createdAt` in IST (`Asia/Kolkata`).
  - Status tabs: `All Bookings`, `Parked Now`, `Upcoming`, `Completed`, `Cancelled`.
- **Write Actions (Real API & Mock Mode)**:
  - **Real Mode (`isRealApi('bookings') === true`)**:
    - `New Booking` creates a booking for an existing registered ParkMitra user (`GET /admin/users`), selects facility (`GET /admin/bookings/available-spaces` with infinite paging), date/time/Full day in space timezone (`MIN_DURATION = 30`, `STEP_DURATION = 15`), compatible non-conflicting vehicle, available slot (`bookable-slots`), and server-side price preview, then collects payment via Razorpay Checkout (`/admin/payments/create-order` $\to$ Razorpay $\to$ `verify` / `mark-failed` / `mark-abandoned`).
    - `Cancel` / `Cancel booking` cancels `upcoming` and `active` ("Parked Now") bookings for `superadmin`, `admin`, and `operations` with a mandatory 10–500 character reason via `POST /admin/bookings/{id}/cancel`.
    - `Reschedule` remains hidden in real mode while reschedule endpoints are planned.
  - **Mock Mode (`VITE_USE_MOCKS=true`)**: Displays a `"Demo data"` badge and preserves the existing mock `New Booking` (with `DemoPaymentModal`), `Reschedule`, and `Cancel booking` flows.

### 4.3. Parking Spaces (`ParkingSpacesManager.tsx`, `/parking-spaces`)
- **Unified Screen**: Merges listing inventory, site verification, review decisions, and live/disabled availability management into `/parking-spaces` (legacy `/spot-verification` and `/spots-directory` routes redirect automatically).
- **Server-Side Queue & Filters**: Status tabs (`All`, `Pending Review`, `Live`, `Disabled`, `Rejected`), 400ms debounced search and city filter, sorting on `createdAt`, `title`, `host`, `city`, `price`, `status`, URL query synchronization, and fixed 20-item pagination.
- **2-Column Detail, Verification & Reviews Dialog (`SpaceDetailDialog.tsx`)**: Photo gallery, location & coordinates, hourly/daily tariffs, amenities, host contact & phone verification badge, review/disabled history, and keyboard-accessible `Verification` and `Reviews` tabs (defaulting to `Verification` for pending spaces and `Reviews` for live/disabled/rejected spaces), with grouped verification checklist + `Save progress`, `Approve & Publish Live`, `Reject`, and read-only paginated driver reviews (`SpaceReviewsTab.tsx`).
- **Availability Toggle (`SpaceAvailabilityDialog.tsx`)**: Disable live spaces with upcoming booking count warning and mandatory 10–500 character internal reason; re-enable disabled spaces.
- **Global Verification Checklist (`ChecklistManagerDialog.tsx`)**: Manage active/inactive checklist criteria for `superadmin`, `admin`, and `operations` (add items, edit description/mandatory/active with read-only labels). Admin-created spaces remain mock-only until the real create endpoint is ready.

### 4.5. Revenue & Host Settlement Reports (`RevenueReports.tsx`)
- **Platform Financial Totals**: Gross Booking Value (GBV), ParkMitra Net Commission, 18% GST collected on service charges, and host disbursements.
- **Host Settlement Ledger**: Payout IDs, host contact details, masked bank account/IFSC/UPI ID, and individual or batch disbursement actions.
- **CSV Data Exporter**: Exports monthly accounting statement CSV files.
- **Printable Tax Statement**: Official summary under Section 9(5) of the CGST Act and TDS Section 194-O.

### 4.6. User Directory Management (`UsersManager.tsx`)
- **Direct Backend Integration**: Connects to `/api/admin/users` using `apiClient`.
- **Customer & Host Entities**: Roles are `User` or `Host` (`profiles.is_host`). Statuses are `Active` or `Blocked`.
- **Verification & Host Rating**:
  - Phone verification status displayed prominently with accessible text (`Verified` / `Not verified`).
  - Host rating calculated as review average across the host's parking spaces (1 decimal place; `null` for non-hosts or unreviewed hosts). Never defaults to 5.0.
  - No city filter, no KYC, no Pending status, and no Driver/Both roles in the directory.
- **Server-Side Filters, Sorting & Pagination**:
  - Full-width search bar matching name, email, mobile, or exact GUID.
  - Responsive filter grid (1 col <480px, 2 cols <900px, 4 cols >=900px) and mobile filter drawer.
  - Filter chips and URL search parameter synchronization.
  - Sorting on `name`, `status`, `totalBookings`, and `joinedDate`.
  - Fixed server-side pagination (20 rows per page; client cannot change the page size).
- **Detail Drawer Tabs**:
  - **Overview**: Contact details, phone verification badge, host rating tile, bookings count, and spots owned.
  - **Bookings**: User's past and active reservations.
  - **Parking Spots**: Parking spaces registered by the host.
- **Account Actions**:
  - **Block User**: Outlined danger button opening a modal with mandatory reason ($\le 500$ characters).
  - **Unblock User**: Quick confirmation dialog to restore access.
  - **Governance Rules**: Admins cannot block themselves (`CANNOT_BLOCK_SELF`), Super Admin accounts cannot be blocked (`SUPER_ADMIN_PROTECTED`), and only Super Admins can block/unblock admin accounts (`FORBIDDEN_ROLE`).

### 4.7. Platform Settings & Team Management (`SettingsView.tsx`, `/settings`)
- **Backend Integration (`isRealApi('settings') === true`)**:
  - Role-based tab visibility synced cleanly via `?tab=pricing|company|team|profile` (`pricing`/`company` for `superadmin`, `admin`, `finance`; `team` for `superadmin` and read-only `admin`; `profile` for every admin role).
  - **Pricing & Commission**: Host commission %, Service fee toggle + %, GST on service fee toggle + %, version chip (e.g. `s3`), mandatory 10–500 character reason, `ConfirmDialog` delta preview, and paged Change history (`20/page`).
  - **Company & Invoices**: Legal entity name, auto-uppercased 21-char CIN & 15-char GSTIN, searchable State/City selects (`/admin/settings/locations/*`), 6-digit PIN, support email/phone, optional `https://` website, and `ConfirmDialog` verification.
  - **Admin Team & Roles**: Paginated roster (`20/page`), permanent Super Admin lock indicator, `Add admin` dialog (`superadmin` only) with 300ms debounced `GET /admin/users` search, role reassignment & access removal with `ConfirmDialog`, and role capability summary.
  - **My Profile & Security**: Editable Full name, read-only email & mobile with verification chip, password update with visibility toggles, and device Appearance preferences.

### 4.8. Banners Screen (`BannersManager.tsx`, `/banners`)
- **Backend Integration (`isRealApi('banners') === true`)**:
  - Connects to `GET /admin/banners`, `POST /admin/banners`, `PUT /admin/banners/{id}`, and `PATCH /admin/banners/{id}/status` for `superadmin`, `admin`, and `operations`.
  - Lifecycle tabs (`All`, `Live`, `Scheduled`, `Hidden`, `Expired`) with server counts, 400ms debounced search, URL query sync, multi-column sorting (`createdAt`, `title`, `type`, `order`, `startDate`, `endDate`, `status`), fixed 20-row paging, and Refresh action.
  - Supports `Offer`, `Announcement`, and text-only `Maintenance notice` banner types with live plain-text card/alert preview and IST (`Asia/Kolkata`) schedule pickers converted cleanly to/from UTC ISO-8601.
  - Banners are never deleted in real mode (`Hide`/`Show` toggle with confirmation; `Expired` banners are immutable and support read-only `View` and `Duplicate`).
- **Mock Mode (`VITE_USE_MOCKS=true`)**: Retains the existing seeded localStorage carousel manager, reordering controls, `"Demo data"` badge, and delete flow.

### 4.9. Access Model & Route Protection
- **No Signup**: Registration is omitted from the portal. Authentication uses existing ParkMitra user credentials.
- **Admin Session Cookie**: Uses HttpOnly `admin_access_token` cookie. Expired sessions return 401 and redirect to `/login`.
- **RBAC Enforcement**: Users authenticated with `role: null` view the Unauthorized Access page with a Logout option.

---

## 5. Financial Calculations Reference

| Metric | Formula | Configurable Source |
| :--- | :--- | :--- |
| **Base Parking Tariff** | $\text{Duration (Hours)} \times \text{Spot Hourly Rate}$ | Facility hourly rate |
| **ParkMitra Commission** | $\text{Base Tariff} \times \frac{\text{Commission \%}}{100}$ | Settings: `defaultCommissionPercent` (0%–100%) |
| **GST (Indian Tax)** | $\text{Platform Commission} \times \frac{\text{GST \%}}{100}$ | Settings: `gstPercent` (default 18%) |
| **Host Net Earnings** | $\text{Base Tariff} - \text{Platform Commission}$ | Net earnings credited to host |
| **Driver Total Paid** | $\text{Base Tariff} + \text{GST}$ | Total checkout tariff |

*Notes:*
- Platform commission is snapshotted upon booking creation.
- Refunds: not processed yet (configured later).

---

## 6. Verification & Automated Tests

### 6.1. Unit Test Suite
Run all automated tests across pure logic modules:
```bash
npm test
```
Covers:
1. Integration module switches and environment fallbacks (`src/config/integration.test.ts`).
2. Financial commission splits, GST calculations, and INR formatting (`src/utils/revenue.test.ts`).
3. Routing paths, route validation, and tab mappings (`src/utils/routes.test.ts`).
4. Slot code generation, amenity validation, coordinates, and masking (`src/utils/spots.test.ts`).
5. User directory query parameter construction and error formatting (`src/utils/users.test.ts`).
6. Bookings normalization, sorting, constants, DB time formatting, and error mapping (`src/utils/bookings.test.ts`).
7. Razorpay checkout exact-once callback dispatcher (`src/lib/razorpayCheckout.test.ts`).
8. Banners query normalization, IST↔UTC schedule helpers, validation, and error mapping (`src/utils/banners.test.ts`).
9. Dashboard IST month helpers, growth/bay formatters, city bar calculation, and error mapping (`src/utils/dashboard.test.ts`).
10. Settings tab visibility, pricing/company/password validation, version/date helpers, and error mapping (`src/utils/settings.test.ts`).

### 6.2. Compilation & Linting
```bash
npm run lint
```
Executes `tsc --noEmit` to verify type safety across all components and services.

### 6.3. Development Server
```bash
npm run dev
```
Serves the application locally on `http://localhost:3000`.

---

## 7. Design Token System & Clean URLs

### 7.1. Design Tokens & Styling Principles
- Uses design tokens defined in `src/index.css` (`--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--accent`).
- Dark Ink sidebar anchor (`--sidebar-bg: #0C0F12`) across both Light and Dark themes.
- Accent pixel budget strictly restricted to $<5\%$ of total screen area for primary actions.
- Semantic status badges always pair color with an icon and explicit text label.

### 7.2. Clean Route URLs & 404 Resolution
- `/login` — Sign-in portal
- `/overview` — Operations Overview & Live KPIs
- `/bookings` — Vehicle Bookings Management
- `/parking-spaces` — Unified Parking Spaces & Verification Queue (`/spot-verification` and `/spots-directory` redirect here)
- `/users` — Customer & Host Directory
- `/banners` — Promotional Hero Banners
- `/revenue-reports` — Revenue & Financial Statements
- `/settings` — Platform Settings & Team Management
- `/design` — Design System Audit (Super Admin only)

**Routing Rules**:
1. **Invalid / Unknown URLs**: Rendering a simple, token-compliant **404 Not Found** page directly, preserving the path in the address bar (no redirect to `/overview`).
2. **Valid but Unauthorized URLs**: When an admin navigates to a route forbidden for their role, the **Unauthorized Page** is displayed while keeping the URL intact.
3. **Session with `role: null`**: Active ParkMitra users without administrative privileges see the Access Restricted screen with a Logout action.

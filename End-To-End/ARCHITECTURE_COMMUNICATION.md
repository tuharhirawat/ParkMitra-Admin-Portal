# Service & Component Communication Architecture

The ParkMitra Admin Portal operates a **dual-track architecture**:
1. **Integrated Real-API Track (`auth`, `users`, `bookings`, `spaces`)**: Driven by TanStack Query (`QueryClient`), typed services over `axios` (`apiClient`), and URL-synchronized server queries.
2. **Legacy / Mock Track (`overview`, `banners`, `revenue-reports`, `audit-logs`, `settings`)**: Driven by `AdminContext` React state + `localStorage` persistence + simulated async delays.

Both tracks coexist cleanly via `src/config/integration.ts`.

---

## 1. Module Switching Layer (`src/config/integration.ts`)

```
VITE_USE_MOCKS === 'true'  ──▶ isRealApi(module) === false  (All screens use local mock data)
VITE_USE_MOCKS unset/false ──▶ isRealApi(module) === true   (Only if module ∈ ['auth','users','bookings','spaces'])
```

- Components and services check `isRealApi('<module>')` before choosing either the Axios HTTP path or the `localStorage` fallback.
- Real-integrated screens (`UsersManager`, `BookingsManager`, `ParkingSpacesManager`) render different components or hide unimplemented actions when `isRealApi(...)` is `true`:
  - `NewBookingModal` delegates to `<RealNewBookingModal />` (Razorpay flow) when `isRealApi('bookings')` is true, or `<MockNewBookingModal />` (`paymentService` + `DemoPaymentModal`) when false.
  - `BookingsManager` renders `<RealCancelBookingDialog />` in real mode and hides the mocked `Reschedule` button.
  - `ParkingSpacesManager` hides the mocked `Add Parking Space` button in real mode.

---

## 2. Transport & Authentication Pipeline (`apiClient` + `authService`)

```
LoginView ──▶ AdminContext.login() ──▶ authService.login() ──▶ POST /AdminAuth/Login
                                                                  │
                                             HttpOnly Cookie: admin_access_token
                                                                  │
Every API Call ◀── apiClient (axios, withCredentials: true) ◀────┘
       │
       ├── HTTP 401 (except URL containing /AdminAuth/Me) ──▶ window.location.href = '/login'
       └── HTTP 403 / 404 / 409 / 400 ──▶ Propagates AxiosError to TanStack Query / UI handler
```

- **Base URL**: `import.meta.env.VITE_API_BASE_URL || 'https://localhost:7111/api'`.
- **No token in JS**: `apiClient` attaches cookies automatically via `withCredentials: true` and never reads/writes Authorization headers.
- **Session Boot**: `AdminProvider` mounts $\to$ calls `authService.getSession()` (`GET /AdminAuth/Me`) $\to$ sets `currentUser`, `actualAdminRole`, and `isAuthenticated` $\to$ `RootRouter` in `src/App.tsx` decides whether to show `LoginView`, `UnauthorizedView`, `NotFoundView`, or `AdminLayout`.

---

## 3. Real-API Data Flow (Users, Bookings, Parking Spaces)

All three real-integrated directory/management screens share an identical **Component $\to$ Query Normalization $\to$ TanStack Query Hook $\to$ Service $\to$ `apiClient`** pipeline:

```
┌───────────────────────────┐
│  React Screen Component   │  (UsersManager / BookingsManager / ParkingSpacesManager)
│  - URL Query Param Sync   │
│  - 400ms Shared Debounce  │  (search & filters debounced; sort/tab/page immediate)
│  - Client Range Validation│  (blocks invalid min>max or dateFrom>dateTo before fetch)
└─────────────┬─────────────┘
              │ raw query object
              ▼
┌───────────────────────────┐
│ Pure Query Normalizers    │  src/utils/users.ts, bookings.ts, spaces.ts
│ normalize*Query()         │  (trims strings, drops empty/defaults, stabilizes queryKey)
└─────────────┬─────────────┘
              │ normalized queryKey
              ▼
┌───────────────────────────┐
│ TanStack Query Hooks      │  src/hooks/useAdminUsers.ts, useAdminBookings.ts, useAdminSpaces.ts
│ - staleTime: 30_000 ms    │  (static option lists like cities use staleTime: Infinity)
│ - placeholderData:        │  keepPreviousData (dims table with aria-busy instead of skeleton)
│   keepPreviousData        │
│ - AbortSignal cancellation│  passes { signal } down to axios
│ - Targeted Retry (main.tsx│  no retry on 401 / 403 / 404; max 1 retry otherwise
│ - Auto-refetch (Bookings) │  60s interval paused when backgrounded or mobile draft open
└─────────────┬─────────────┘
              │ service call (signal)
              ▼
┌───────────────────────────┐
│ Domain Service            │  usersService / bookingsService / spotsService
│ buildAdmin*Params()       │  omits `limit` (fixed 20 rows decided by server)
│ apiClient.get/post/put/...│
└─────────────┬─────────────┘
              │ HTTP JSON Envelope
              ▼
┌───────────────────────────┐
│ UI Feedback & Cache Sync  │
│ - Mutations (useMutation) │  write updated detail into cache via setQueryData() &
│   invalidate list queries │  queryClient.invalidateQueries({ queryKey: [...] })
│ - Error Mapping           │  errorMessages.ts / bookings.ts / spaces.ts map error codes
│                           │  (e.g. SUPER_ADMIN_PROTECTED, BOOKING_NOT_CANCELLABLE)
└───────────────────────────┘
```

### Lazy Sub-Queries & Dialog Communication
- **Users Drawer (`UsersManager.tsx`)**: Detail (`useAdminUser`), Bookings tab (`useAdminUserBookings`), and Spots tab (`useAdminUserSpots`) only enable fetching when the drawer is open and the corresponding tab is active, resetting `page` to `1` when switching users.
- **Space Detail Dialog (`SpaceDetailDialog.tsx` + `SpaceReviewsTab.tsx`)**:
  - Pending spaces default to `Verification` tab; `live`/`disabled`/`rejected` spaces default to `Reviews` tab.
  - `useAdminSpaceReviews(spaceId, page, isReviewsTabOpen)` stays disabled until the user selects (or lands on) the `Reviews` tab, preventing wasted requests on initial open of pending spaces.
  - Verification saves (`useUpdateSpaceVerification`), reviews (`useReviewSpace`), availability toggles (`useToggleSpaceAvailability`), and checklist edits (`useCreateChecklistItem` / `useUpdateChecklistItem`) update detail cache and invalidate `['adminSpaces']` / `['adminChecklist']`.

---

## 4. Booking Creation & Payment Communication

### A. Real Mode (`RealNewBookingModal.tsx` + `razorpayCheckout.ts`)
1. `RealNewBookingModal` orchestrates sequential dependent lookups:
   - Driver search (`bookingsService.searchBookingUsers`, gated on `search.trim().length >= 3`).
   - Facility lookup (`useInfiniteBookingSpaces` infinite scroll over `/admin/bookings/available-spaces`).
   - Vehicles lookup (`GET /admin/bookings/users/{userId}/vehicles`, passing slot window to detect `isBooked`).
   - Available slots (`GET /admin/bookings/spaces/{spaceId}/bookable-slots`) & Price preview (`GET /admin/bookings/price-preview`).
2. Clicking **Pay & book** executes a guarded 3-step transactional sequence:
   1. `POST /admin/bookings` $\to$ returns `{ bookingId, paymentId, totalPayable }`.
   2. `POST /admin/payments/create-order` $\to$ returns `{ orderId, keyId, amountInPaise }` (failure calls `mark-abandoned`).
   3. `openRazorpayCheckout()` injects `https://checkout.razorpay.com/v1/checkout.js` and uses `createRazorpayOutcomeDispatcher` so **exactly one** outcome settles:
      - `handler` $\to$ `POST /admin/payments/verify` $\to$ invalidates `['adminBookings']`, closes modal, notifies `App.tsx` (`onBookingConfirmed`) which passes `confirmedBooking` down to `BookingsManager` to auto-open the newly created booking detail modal.
      - `payment.failed` $\to$ `POST /admin/payments/mark-failed`.
      - `modal.ondismiss` $\to$ `POST /admin/payments/mark-abandoned`.

### B. Mock Mode (`NewBookingModal.tsx` + `paymentService.ts` + `DemoPaymentModal.tsx`)
Uses an **in-memory pub-sub Promise bridge**:
1. `MockNewBookingModal` validates the form via Zod (`bookingFormSchema`).
2. It then calls `paymentService.collectPayment(amount, draft)` **before** persisting the booking, returning a pending `Promise<PaymentResult>` and notifying subscribed listeners.
3. `<DemoPaymentModal />` (mounted alongside `<NewBookingModal />` in `App.tsx`) subscribes via `paymentService.subscribe()`, opens the verification UI, and resolves the Promise on **Mark as fully paid** (`confirmPayment()`) or **Cancel** (`cancelPayment()`).
4. Once resolved `{ paid: true }`, `MockNewBookingModal` calls `AdminContext.createBooking()`, which writes to `localStorage`, prepends to `AdminContext.bookings`, and calls `addAuditLog()`.

---

## 5. Legacy / Mock State Hub (`AdminContext.tsx`)

Screens not yet migrated to TanStack Query communicate directly through `useAdmin()`:
- `AdminProvider` loads `INITIAL_SPOTS`, `INITIAL_BOOKINGS`, `INITIAL_PAYOUTS`, `INITIAL_AUDIT_LOGS`, `INITIAL_USERS`, `INITIAL_COMPANY_DETAILS` from `localStorage` (falling back to `src/data/mockData.ts`).
- `DashboardOverview` reads `spots`, `bookings`, `payouts` from `AdminContext`; clicking `"View"` or `"Inspect"` sets `selectedBookingForDetail` / `selectedSpotForReview` on `AdminContext`. (Note: in Real API mode, `BookingsManager` and `ParkingSpacesManager` use TanStack Query IDs rather than reading those mock objects.)
- `BannersManager` bypasses `AdminContext` state for data storage and talks directly to `bannersService` (which manages `localStorage`), calling `AdminContext.logAudit` after mutations.
- `RevenueReports` & `SettingsView` invoke `AdminContext` action wrappers (`disbursePayout`, `updatePricingSettings`, `addTeamMember`, etc.), which delegate to `revenueService` / `settingsService` and log to `auditService`.

# ParkMitra Admin REST API Contract

> **Specification & Interface Reference**  
> Companion REST API contract for the ParkMitra Admin Portal. Integrated backend modules use these HTTP endpoints, query parameters, request payloads, and JSON response envelopes.

---

## 1. Global Conventions

### 1.1. Base URL & Route Patterns
- **Base URL**: Configured via `VITE_API_BASE_URL` (defaults to `https://localhost:7111/api` when omitted).
- **ASP.NET Core Routing**: Routes follow `/api/<Controller>/<Action>`, documented below as paths relative to `/api` (e.g. `/AdminAuth/Login`, `/admin/users`).

### 1.2. Admin Session Cookie & Security Rules
Authentication uses an **HttpOnly cookie** named `admin_access_token`:
- **Cookie Attributes**: `HttpOnly; Secure; SameSite=None; Path=/` on HTTPS deployments (including cross-origin SPA + API setups), and `HttpOnly; SameSite=Lax; Path=/` on plain HTTP local environments.
- **Session Isolation**: `admin_access_token` is separate from customer-app cookies so admin and customer sessions never overlap.
- **No Frontend Token Storage or Secrets**: The frontend never reads, decodes, or stores auth tokens, and contains no API keys or secrets. Requests include credentials automatically via Axios `withCredentials: true`. No `Authorization` header is sent.
- **No Refresh Token**: When `admin_access_token` expires, the server returns `401 Unauthorized` with an empty body and clears the cookie; the frontend clears session state and redirects to `/login`.
- **Bank & UPI Confidentiality**: Host payout bank/UPI account details are never returned on list or payout-detail responses and are never cached in TanStack Query or browser storage. They are fetched on demand from `GET /admin/payouts/{id}/account` into ephemeral component state and cleared immediately when the drawer closes or after 60 seconds.

### 1.3. Common Data Formats & Time Handling
- **JSON Casing**: Standard `camelCase` for all request and response properties.
- **Plain Calendar Dates (`"yyyy-MM-dd"`)**: Fields such as `joinedDate`, `bookingDate`, `throughDate`, `eligibleThroughDate`, `oldestBookingDate`, and daily chart `date` represent calendar dates without a time zone. The frontend formats them strictly via string manipulation (`dd/MM/yyyy`) and **never** passes them through `Date` or timezone conversion.
- **Space-Local Wall-Clock Values (`"HH:mm:ss"`)**: In Bookings and Operations Overview (`parkedNow`), `bookingDate`, `startTime`, and `endTime` are stored and displayed verbatim in the parking space's own `timezone` (`HH:mm`). No browser timezone conversion is applied.
- **UTC ISO-8601 Timestamps (`"yyyy-MM-ddTHH:mm:ssZ"`)**: Instant timestamps (`createdAt`, `updatedAt`, `generatedAt`, `reviewedAt`, `disabledAt`, `paidAt`, `heldAt`, `releasedAt`, `requestedAt`, `processedAt`, `changedAt`, `sinceAt`, `accountUpdatedAt`, Banner `startDate`/`endDate`) are exchanged in UTC ISO-8601 and displayed in IST (`Asia/Kolkata`, `UTC+05:30`).
- **IST Month Selectors & Schedules**: Dashboard Overview (last 12 months) and Revenue & Payouts (last 24 months) compute `"yyyy-MM"` selectors in IST (`Asia/Kolkata`). Banner schedule pickers collect IST date-times and convert deterministically to UTC ISO-8601 before submission.

### 1.4. Standard Envelopes & Paging Rule
- **Fixed Server-Side Page Size (`20` rows/page)**: Every paginated admin endpoint fixes `limit` at `20` rows per page on the server. The client only sends `page` (1-based integer, default `1`) and **never sends `limit`**.

#### Success Envelope (Commands)
```json
{
  "success": true,
  "message": "Operation completed successfully"
}
```

#### Paginated Envelope
```json
{
  "data": [],
  "page": 1,
  "limit": 20,
  "total": 45,
  "totalPages": 3
}
```
*(Note: Some endpoints such as Revenue host balances, Payouts, and Payout items omit `limit` in the JSON payload while still returning `20` rows per page from the server.)*

#### Error Envelope & Client Handling
All non-401 error responses (`400`, `403`, `404`, `409`, `500`) return:
```json
{
  "success": false,
  "error": "FORBIDDEN_ROLE",
  "message": "Your assigned administrative role does not have permission to access this resource."
}
```
- **Server-Message-Only Rule**: The admin portal always displays `response.data.message` verbatim via `getErrorMessage(error)` in `src/services/apiClient.ts` and **never reads or branches on error codes**. On any failed mutation, the portal displays the server message and unconditionally invalidates related list/detail queries so the UI stays current.
- **401 Handling**: If a `401` response includes a `message`, it is stored transiently and shown once on the `/login` screen after redirect.
- **Single Status Source of Truth**: Real-mode payout, refund, and booking statuses, labels, tones, and tab order live exclusively in `src/constants/statuses.ts` (`PayoutStatus`, `RefundStatus`, `BookingStatus`, `payoutStatusMeta`, `refundStatusMeta`, `bookingStatusMeta`, `statusMeta`). Unknown statuses from the server render safely with a neutral fallback instead of crashing or dropping rows. When the `"All"` tab is active, the `status` query parameter is omitted (never sent as `"all"`).
*(Some endpoints also emit `errorCode`; client error extractors inspect `errorCode` and `error`.)*

### 1.5. Global Access Rule (`[AdminAuthorize]` Filter)
Every admin endpoint enforces `[AdminAuthorize]`:
1. **Missing or invalid cookie**: `401 Unauthorized` with an empty body (expired cookie cleared).
2. **Account not active or no admin role**: `403 Forbidden` with `NOT_AN_ADMIN`.
3. **Role not permitted for endpoint/action**: `403 Forbidden` with `FORBIDDEN_ROLE`.
4. **`superadmin`** is authorized across all administrative endpoints.

### 1.6. Integration Switch (`src/config/integration.ts`)
- `INTEGRATED_MODULES = ['auth', 'users', 'bookings', 'spaces', 'banners', 'dashboard', 'settings', 'revenue'] as const`
- `isRealApi(module)` returns `false` for all modules when `VITE_USE_MOCKS === 'true'`; otherwise returns `true` for every module in `INTEGRATED_MODULES`.
- **Environment variables read by the frontend**:
  - `VITE_API_BASE_URL` (default `'https://localhost:7111/api'`)
  - `VITE_USE_MOCKS` (`'true'` forces mock data; `'false'` or omitted uses real API for integrated modules)
- In real mode, failed API calls throw and render an inline error state with **Retry** (never silently falling back to mock data).
- The `/design` route (`DesignSystemShowcase`) is a static UI/token showcase (`superadmin` only) with no backend endpoints.

---

## 2. Roles and Permissions Matrix

Administrative roles are assigned in the database (`user_roles`) and managed by `superadmin` via **Settings -> Admin Team** (`PUT /admin/settings/team/{userId}/role` and `DELETE /admin/settings/team/{userId}`). There is no self-registration and no API to assign, change, or remove the permanent `superadmin` account.

### 2.1. Role Precedence
Lowercase role identifiers: `superadmin`, `admin`, `operations`, `fieldofficer`, `finance`, `moderator`, `support`.
$$\text{superadmin} > \text{admin} > \text{operations} > \text{fieldofficer} > \text{finance} > \text{moderator} > \text{support}$$
Customer accounts (`"user"` and `"host"`) without an admin role receive `403 NOT_AN_ADMIN` / `UnauthorizedView` (`role: null`).

### 2.2. Endpoint & Action Matrix

| Endpoint Group / Action | superadmin | admin | operations | fieldofficer | finance | moderator | support | Non-Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`POST /AdminAuth/Login`, `GET /AdminAuth/Me`, `POST /AdminAuth/Logout`** | Full | Full | Full | Full | Full | Full | Full | Login -> 403 / `Me` -> 403 |
| **`GET /admin/dashboard`** (Overview) | All sections | All sections | Ops + Verification | Verification only | Revenue only | All `null` | All `null` | 403 `NOT_AN_ADMIN` |
| **`GET /admin/users`, `GET /admin/users/{id}`, `/admin/bookings/{id}/bookings|spots`** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`PATCH /admin/users/{id}/status`** (Block/Unblock customer/host) | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`PATCH /admin/users/{id}/status`** (Block/Unblock admin user) | Full (except self / superadmin) | 403 | 403 | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET /admin/bookings*`, `POST /admin/bookings`, `/admin/payments/*`, `POST /cancel`** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET /admin/parking-spaces*`, `GET /admin/reviews/{id}`, `POST /availability`** | Full | Full | Full | Full | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`PUT /admin/parking-spaces/{id}/verification`, `POST /review`** | Full | Full | 403 (View only) | Full | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET /admin/verification-checklist`** | Full | Full | Full | Full | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`POST /admin/verification-checklist/create`, `PATCH /update/{id}`** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET /admin/banners`, `POST /create`, `PUT /{id}`, `PATCH /{id}/status`** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET /admin/revenue/*`, `GET /admin/payouts`, `host-balances`, `{id}`, `{id}/items`, `GET /admin/refunds`** | Full | Read-only | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`POST /admin/payouts/create`, `mark-paid`, `hold`, `release`, `GET /export`, `GET /{id}/account`, `POST /admin/refunds/{paymentId}/mark-refunded`** | Full | 403 | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET/PUT /admin/settings/pricing`, `GET /pricing/history`** | Full | Full | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET/PUT /admin/settings/company`, `GET /locations/states|cities`** | Full | Full | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET /admin/settings/team`** | Full | Read-only | 403 | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`PUT /admin/settings/team/{userId}/role`, `DELETE /admin/settings/team/{userId}`** | Full | 403 | 403 | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`GET/PUT /admin/settings/profile`, `POST /profile/change-password`** | Full | Full | Full | Full | Full | Full | Full | 403 `NOT_AN_ADMIN` |

---

## 3. Authentication Endpoints (`/AdminAuth`)

**Module**: `auth` (`isRealApi('auth')`) | **Portal Route**: `/login`

### 3.1. `POST /AdminAuth/Login`
Authenticates an active ParkMitra administrator and sets the `admin_access_token` HttpOnly cookie.

- **Request Body:**
```json
{
  "email": "admin@parkmitra.in",
  "password": "SecurePassword123!"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Signed in successfully",
  "admin": {
    "userId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "fullName": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "mobileNumber": "+91 98765 00001",
    "role": "superadmin"
  }
}
```
*Response Header:*
```http
Set-Cookie: admin_access_token=<jwt>; HttpOnly; Secure; SameSite=None; Path=/
```
- **Error Responses:**
  - `400 Bad Request`: Invalid credentials, unverified email, or blocked account (`{ "success": false, "message": "Invalid email or password." }`).
  - `403 Forbidden`: User has no admin role in `user_roles` (`{ "success": false, "message": "You do not have administrative privileges." }`).

### 3.2. `GET /AdminAuth/Me`
Validates the incoming `admin_access_token` cookie and returns the current admin profile.

- **Response (`200 OK`):**
```json
{
  "userId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "fullName": "Kunal Verma",
  "email": "admin@parkmitra.in",
  "mobileNumber": "+91 98765 00001",
  "role": "superadmin"
}
```
- **Error Responses:**
  - `401 Unauthorized`: Empty body; expired cookie cleared.
  - `403 Forbidden`: `NOT_AN_ADMIN` (blocked or role removed).

### 3.3. `POST /AdminAuth/Logout`
Clears the `admin_access_token` cookie.

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### 3.4. Admin Third-Party OAuth Endpoints (`/api/admin/thirdpartyauth`)
**Portal Routes**: `/login` (provider buttons & `?error_key={key}` handling), `/auth/callback` (session restoration & safe redirect).

**Frontend Configuration (`src/config/authconfig.ts`)**: Mirrors the User Portal `authconfig` structure. Initially `google` is enabled (`"Continue with Google"`) and `email`, `github`, `apple`, and `phone` are disabled. Toggle `enabled` in `AUTH_CONFIG` to activate/deactivate providers while keeping it consistent with backend configuration. Email login (`POST /AdminAuth/Login`) and mock/demo login (`VITE_USE_MOCKS=true`) remain preserved.

**URL Resolution**: Frontend helpers check whether `VITE_API_BASE_URL` already ends with `/api` before appending `/admin/thirdpartyauth/...` so `/api/api/...` is never produced.

| Purpose | Method & Path | Behaviour |
| :--- | :--- | :--- |
| **Start Google OAuth** | `GET /api/admin/thirdpartyauth/google/login` | Initiated with full-page browser navigation (`window.location.assign`), never AJAX. Appends `?redirectTo=...` (validated via `safeRedirect`) only when a return path is present. |
| **OAuth Callback** | `GET /api/admin/thirdpartyauth/callback` | Backend validates provider response and admin authorization, sets `HttpOnly` `admin_access_token` cookie, and redirects to `/auth/callback` (optional `?redirectTo=...`) or `/login?error_key={key}` on failure. |
| **OAuth Error Lookup** | `GET /api/admin/thirdpartyauth/error?key={key}` | Called from `/login` with `withCredentials: false` when `error_key` is present; returns `{ "message": "..." }`. Frontend displays the message as plain text (or `"Google sign-in failed. Please try again."`) and removes `error_key` with `history.replaceState`. |

**Frontend `/auth/callback` Flow**:
1. Public route (outside `authLoading` and signed-in guards) shows `"Signing you in..."`.
2. Calls `GET /AdminAuth/Me` with `withCredentials: true` to restore the admin session without reading cookies in JavaScript or storing access tokens in storage.
3. On success, navigates (replace) to `safeRedirect(redirectTo)` (must start with `/`, not `//`, no backslash or control chars, `<= 500` chars; otherwise `/overview`). On failure, redirects to `/login` and displays `getErrorMessage(error)`.

**Authorization Rule**: Google OAuth never auto-creates admin accounts or grants privileges. Only existing authorized ParkMitra admins whose Google account matches their registered admin email are permitted access.

**Required Backend Configuration**:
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

---

## 4. Operations Overview Endpoint (`/admin/dashboard`)

**Module**: `dashboard` (`isRealApi('dashboard')`) | **Portal Route**: `/overview`  
**Allowed Roles**: All 7 admin roles (`superadmin`, `admin`, `operations`, `fieldofficer`, `finance`, `moderator`, `support`). Sections are scoped by role (`revenue`, `operations`, `verification`); disallowed sections are returned as `null`.  
**Time Handling**: `month` query parameter is `"yyyy-MM"` in IST (`Asia/Kolkata`, restricted on the UI to the current IST month and previous 11 months). `operations.parkedNow[].bookingDate` (`yyyy-MM-dd`) and `endTime` (`HH:mm:ss`) are space wall-clock strings displayed verbatim (`HH:mm`). `generatedAt` and `verification.pendingSpaces[].createdAt` are UTC ISO-8601 strings formatted in IST.

### 4.1. `GET /admin/dashboard`
- **Query Parameters:**
  - `month` *(optional)*: `"yyyy-MM"` in IST (`Asia/Kolkata`). Omit for current IST month.
- **Response (`200 OK`):**
```json
{
  "month": "2026-12",
  "generatedAt": "2026-12-02T14:30:00Z",
  "revenue": {
    "gbv": 148500,
    "previousMonthGbv": 119000,
    "gbvGrowthPercent": 24.8,
    "platformCommission": 22275,
    "hostPayouts": 120000,
    "serviceFee": 4000,
    "gst": 2225,
    "bookingsCount": 312,
    "topCities": [
      { "city": "Bengaluru", "bookings": 142, "gbv": 68500 },
      { "city": "Mumbai", "bookings": 89, "gbv": 44200 }
    ]
  },
  "operations": {
    "parkedNowCount": 14,
    "liveSpaces": 38,
    "totalBays": 620,
    "parkedNow": [
      {
        "bookingId": "bkg_101",
        "reference": "PM-2026-101",
        "vehicleNumber": "KA 01 MG 4521",
        "vehicleType": "car",
        "driverName": "Rohan Sharma",
        "spaceTitle": "Indiranagar Metro Basement",
        "spaceCity": "Bengaluru",
        "slotLabel": "C-04",
        "bookingDate": "2026-12-02",
        "endTime": "22:00:00"
      }
    ]
  },
  "verification": {
    "pendingCount": 4,
    "pendingSpaces": [
      {
        "id": "spc_205",
        "reference": "SPC-205",
        "title": "Koramangala 4th Block Covered Lot",
        "city": "Bengaluru",
        "hostName": "Anita Rao",
        "carSlots": 12,
        "bikeSlots": 6,
        "imageUrl": "https://cdn.parkmitra.co.in/spaces/spc_205.jpg",
        "createdAt": "2026-12-01T09:15:00Z"
      }
    ]
  }
}
```
- **Error Responses:** `401 Unauthorized`, `400 INVALID_INPUT` (invalid `month`), `403 FORBIDDEN_ROLE` / `NOT_AN_ADMIN`.

---

## 5. User Directory Endpoints (`/admin/users`)

**Module**: `users` (`isRealApi('users')`) | **Portal Route**: `/users`  
**Allowed Roles**: `superadmin`, `admin`, `operations` (`403 FORBIDDEN_ROLE` for others).  
**Paging Rule**: Server-fixed at `20` rows per page; client never sends `limit`.  
**Time Handling**: `joinedDate` and `bookingDate` are plain `"yyyy-MM-dd"` dates formatted without timezone conversion; `blockedAt` and `createdAt` are UTC ISO-8601 formatted in IST.

### 5.1. `GET /admin/users`
- **Query Parameters:** `search` (name, email, mobile, or 36-char GUID), `roles` (`user`, `host`), `statuses` (`active`, `blocked`), `hasSpots` (`any|yes|no`), `phoneVerified` (`any|yes|no`), `joinedFrom` (`yyyy-MM-dd`), `joinedTo` (`yyyy-MM-dd`), `minBookings`, `maxBookings`, `sortBy` (`name|status|totalBookings|joinedDate`, default `joinedDate`), `sortOrder` (`asc|desc`, default `desc`), `page` (default `1`).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "e4b1c2d3-8890-4e12-b5f6-778899aabbcc",
      "name": "Rajesh Kumar",
      "email": "rajesh.kumar@gmail.com",
      "mobile": "+91 98765 43210",
      "role": "host",
      "phoneVerified": true,
      "rating": 4.8,
      "status": "active",
      "joinedDate": "2025-02-14",
      "totalBookings": 32,
      "totalSpotsOwned": 2
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1,
  "summary": {
    "total": 128,
    "active": 122,
    "blocked": 6
  }
}
```
*Notes:* `rating` is the weighted review average across the host's parking spaces (`null` if no reviews or non-host). `summary` reflects total users ignoring active filters.

### 5.2. `GET /admin/users/{id}`
- **Response (`200 OK`):**
```json
{
  "id": "e4b1c2d3-8890-4e12-b5f6-778899aabbcc",
  "name": "Rajesh Kumar",
  "email": "rajesh.kumar@gmail.com",
  "mobile": "+91 98765 43210",
  "role": "host",
  "phoneVerified": true,
  "rating": 4.8,
  "status": "blocked",
  "joinedDate": "2025-02-14",
  "totalBookings": 32,
  "totalSpotsOwned": 2,
  "blockReason": "Repeated unauthorized gate lockouts reported by drivers.",
  "blockedAt": "2026-11-02T14:20:00Z",
  "blockedBy": "Kunal Verma"
}
```
- **Errors:** `404 USER_NOT_FOUND`.

### 5.3. `GET /admin/bookings/{id}/bookings`
Lists a customer's bookings (`20` rows/page, query: `page`).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "bkg_77218392",
      "spotId": "spt_indira_01",
      "spotTitle": "Indiranagar 100ft Road Metro Hub",
      "vehicleNumber": "KA-01-MJ-5021",
      "bookingDate": "2026-11-08",
      "startTime": "09:00:00",
      "endTime": "13:00:00",
      "totalAmount": 320,
      "status": "completed"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```
- **Errors:** `404 USER_NOT_FOUND`.

### 5.4. `GET /admin/bookings/{id}/spots`
Lists parking spaces owned by a host (`20` rows/page, query: `page`).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "spt_indira_01",
      "title": "Indiranagar 100ft Road Metro Hub",
      "address": "12, 100 Feet Rd, HAL 2nd Stage",
      "city": "Bengaluru",
      "pricePerHour": 80,
      "verificationStatus": "approved",
      "isLive": true,
      "createdAt": "2025-06-15T11:30:00Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```
- **Errors:** `404 USER_NOT_FOUND`.

### 5.5. `PATCH /admin/users/{id}/status`
Updates a user's status (`active` or `blocked`).
- **Request Body:**
```json
{
  "status": "blocked",
  "reason": "Repeated unauthorized gate lockouts reported by drivers."
}
```
*(Reason is mandatory when blocking, max 500 chars; ignored when unblocking.)*
- **Response (`200 OK`):** Updated `AdminDirectoryUserDetail` (same shape as `GET /admin/users/{id}`).
- **Errors:** `403 CANNOT_BLOCK_SELF`, `403 SUPER_ADMIN_PROTECTED`, `403 FORBIDDEN_ROLE` (only `superadmin` can block/unblock an admin account), `400 INVALID_INPUT`, `404 USER_NOT_FOUND`.

---

## 6. User Bookings Endpoints (`/admin/bookings` & `/admin/payments`)

**Module**: `bookings` (`isRealApi('bookings')`) | **Portal Route**: `/bookings`  
**Allowed Roles**: `superadmin`, `admin`, `operations`.  
**Paging Rule**: Server-fixed at `20` rows per page; client never sends `limit`.  
**Time Handling**: `bookingDate` (`yyyy-MM-dd`), `startTime` (`HH:mm:ss`), and `endTime` (`HH:mm:ss`) are space-local wall-clock values displayed verbatim (`dd/MM/yyyy` and `HH:mm`). `createdAt`, `verifiedAt`, and `cancelledAt` are UTC ISO-8601 timestamps formatted in IST (`Asia/Kolkata`).

### 6.1. `GET /admin/bookings`
- **Query Parameters:** `search`, `status` (`upcoming|active|completed|cancelled|refunded`; omit for all), `city`, `vehicleType` (`car|bike`), `dateFrom` (`yyyy-MM-dd`), `dateTo` (`yyyy-MM-dd`), `sortBy` (`createdAt|driver|vehicle|space|owner|city|slot|startTime|amount|status`, default `startTime`), `sortOrder` (`asc|desc`, default `desc`), `page` (default `1`).
- **Status Rule**: `refunded` represents a cancelled booking whose refund has already been paid back. A cancelled booking with a pending refund remains in `cancelled` (list rows and cards display `Refund pending {amount}` when `refundStatus === "pending"` and `refundAmount` is present).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "b1f2c3d4-1122-4a3b-9c8d-001122334455",
      "bookingReference": "PM-2026-9801",
      "driverName": "Aarav Sharma",
      "driverMobile": "+91 98765 43210",
      "vehicleNumber": "KA-01-MJ-5021",
      "vehicleType": "car",
      "spaceId": "spt_01",
      "spaceTitle": "Nexus Mall Adjacent Basement Park",
      "city": "Bengaluru",
      "ownerName": "Sunil Rao",
      "slotLabel": "B1-04",
      "bookingDate": "2026-11-08",
      "startTime": "09:00:00",
      "endTime": "13:00:00",
      "durationMinutes": 240,
      "totalAmount": 308,
      "status": "active",
      "refundStatus": null,
      "refundAmount": null,
      "createdAt": "2026-11-08T03:15:00Z",
      "isCreatedByAdmin": true
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1,
  "counts": {
    "all": 27,
    "upcoming": 6,
    "active": 4,
    "completed": 12,
    "cancelled": 2,
    "refunded": 3
  }
}
```
*Note:* `counts` reflects totals across all statuses regardless of the active `status` tab filter.

### 6.2. `GET /admin/bookings/{id}`
- **Response (`200 OK`):**
```json
{
  "id": "b1f2c3d4-1122-4a3b-9c8d-001122334455",
  "bookingReference": "PM-2026-9801",
  "driverName": "Aarav Sharma",
  "driverMobile": "+91 98765 43210",
  "driverEmail": "aarav.sharma@gmail.com",
  "vehicleNumber": "KA-01-MJ-5021",
  "vehicleType": "car",
  "spaceId": "spt_01",
  "spaceTitle": "Nexus Mall Adjacent Basement Park",
  "spaceAddress": "Plot 42, 7th Block, Koramangala, Bengaluru",
  "city": "Bengaluru",
  "ownerName": "Sunil Rao",
  "ownerMobile": "+91 98450 12345",
  "ownerEmail": "sunil.rao@parkhost.in",
  "slotLabel": "B1-04",
  "bookingDate": "2026-11-08",
  "startTime": "09:00:00",
  "endTime": "13:00:00",
  "durationMinutes": 240,
  "totalAmount": 308,
  "status": "active",
  "createdAt": "2026-11-08T03:15:00Z",
  "isCreatedByAdmin": true,
  "createdByAdminName": "Kunal Verma",
  "cancelledAt": null,
  "isCancelledByAdmin": false,
  "cancelledByAdminName": null,
  "cancellationReason": null,
  "payments": [
    {
      "id": "pay_99887766",
      "type": "booking",
      "status": "paid",
      "basePrice": 300,
      "hostCommission": 45,
      "platformFee": 45,
      "gst": 8.1,
      "hostPayout": 255,
      "totalPayable": 308.1,
      "refundAmount": null,
      "createdAt": "2026-11-08T03:15:10Z",
      "verifiedAt": "2026-11-08T03:15:18Z"
    }
  ]
}
```
- **Errors:** `404 BOOKING_NOT_FOUND`.

### 6.3. `GET /admin/bookings/booking-cities`
- **Response (`200 OK`):** `{ "cities": ["Bengaluru", "Delhi NCR", "Hyderabad", "Mumbai", "Pune"] }`.

### 6.4. Booking Creation Lookups
- **`GET /admin/users?search=&statuses=active&sortBy=name&sortOrder=asc&page=1`** — Active user search (3+ chars, 20/page).
- **`GET /admin/bookings/available-spaces?search=&page=1`** — Paged (20/page) live spaces with active slots:
  ```json
  {
    "data": [
      {
        "id": "spt_01",
        "title": "Nexus Mall Adjacent Basement Park",
        "address": "Plot 42, Koramangala",
        "city": "Bengaluru",
        "timezone": "Asia/Kolkata",
        "pricePerHour": 80,
        "pricePerDay": 450,
        "vehicleTypes": ["car", "bike"]
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
  ```
- **`GET /admin/bookings/users/{userId}/vehicles?spaceId=&date=&startTime=&endTime=`** — Returns `[{ "id": "veh_01", "vehicleType": "car", "brandModel": "Tata Nexon", "registrationNumber": "KA-01-MJ-5021", "isBooked": false }]`.
- **`GET /admin/bookings/spaces/{spaceId}/bookable-slots?date=&startTime=&endTime=&vehicleType=car|bike`** — Returns `[{ "id": "slt_01", "label": "B1-04", "vehicleType": "car" }]`.
- **`GET /admin/bookings/price-preview?spaceId=&date=&startTime=&endTime=&isFullDay=`** — Returns:
  ```json
  {
    "durationMinutes": 60,
    "basePrice": 80,
    "serviceFee": 12,
    "gst": 2.16,
    "hostCommission": 12,
    "hostPayout": 68,
    "totalPayable": 94.16
  }
  ```

### 6.5. `POST /admin/bookings` & Razorpay Payment Flow
1. **`POST /admin/bookings`**
   - **Request:** `{ "userId", "spaceId", "bookingDate", "startTime", "endTime", "isFullDay", "vehicleId", "slotId" }` (`MIN_DURATION = 30`, `STEP_DURATION = 15`, ends by `23:59:00`).
   - **Response (`200 OK`):** `{ "success": true, "bookingId": "...", "paymentId": "...", "totalPayable": 94.16 }`.
   - **Errors:** `404 USER_NOT_FOUND`, `400 USER_BLOCKED`, `400 SPACE_NOT_AVAILABLE`, `400 SPACE_OWNED_BY_USER`, `404 VEHICLE_NOT_FOUND`, `400 VEHICLE_TYPE_NOT_SUPPORTED`, `400 INVALID_DURATION`, `400 PAST_TIME_NOT_ALLOWED`, `400 SLOT_REQUIRED`, `400 SLOT_INVALID`, `409 VEHICLE_CONFLICT`, `409 SLOT_CONFLICT`, `400/500 BOOKING_FAILED`.
2. **`POST /admin/payments/create-order`** — Request `{ "paymentId" }` -> `{ "success": true, "orderId": "order_...", "keyId": "rzp_...", "amountInPaise": 9416 }`.
3. **Razorpay Checkout (`https://checkout.razorpay.com/v1/checkout.js`)**:
   - Success -> `POST /admin/payments/verify` with `{ bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature }`.
   - Failure -> `POST /admin/payments/mark-failed` with `{ bookingId }`.
   - Dismiss / order error -> `POST /admin/payments/mark-abandoned` with `{ bookingId }`.

### 6.6. `POST /admin/bookings/{id}/cancel`
Cancels an `upcoming` or `active` booking (`reason`: 10–500 chars; optional `fullRefund` boolean, default `false`). **Business rule:** a cancelled booking earns the host nothing.

Cancellation and refund policy: working draft, to be decided (see TODO.md). Refunds are recorded by finance by hand via the Refunds queue (`/admin/refunds`).

- **Request:** `{ "reason": "Severe waterlogging at property.", "fullRefund": false }`
- **Response (`200 OK`):** `{ "bookingId": "...", "status": "cancelled", "refundPercent": 100, "refundAmount": 308.1, "refundStatus": "pending", "message": "Booking cancelled. A refund of ₹308.10 has been queued." }` (`refundStatus` is `"pending"` when a refund is queued, or `null` when no refund is due.)
- **Errors:** `404 BOOKING_NOT_FOUND`, `409 BOOKING_NOT_CANCELLABLE`, `400 INVALID_INPUT`.

---

## 7. Parking Spaces, Checklist & Reviews Endpoints (`/admin/parking-spaces`, `/admin/verification-checklist`, `/admin/reviews`)

**Module**: `spaces` (`isRealApi('spaces')`) | **Portal Route**: `/parking-spaces` (legacy `/spot-verification` & `/spots-directory` redirect here)  
**Allowed Roles**:
- List, cities, detail, reviews, availability toggle, checklist read: `superadmin`, `admin`, `operations`, `fieldofficer`.
- Checklist progress save (`PUT /verification`) & Approve/Reject (`POST /review`): `superadmin`, `admin`, `fieldofficer` (`operations` is read-only / `403`).
- Global checklist create/update: `superadmin`, `admin`, `operations` (`fieldofficer` is `403`).

**Paging Rule**: Server-fixed at `20` rows per page; client never sends `limit`.  
**Time Handling**: `createdAt`, `reviewedAt`, `disabledAt`, and `updatedAt` are UTC ISO-8601 timestamps formatted in IST (`Asia/Kolkata`).

### 7.1. `GET /admin/parking-spaces`
- **Query Parameters:** `search`, `status` (`pending|live|disabled|rejected`), `city`, `sortBy` (`createdAt|title|host|city|price|status`, default `createdAt`), `sortOrder` (`asc|desc`, default `desc`), `page` (default `1`).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "b1f2c3d4-...",
      "spaceReference": "SP-849201",
      "title": "Indiranagar Metro Covered Plaza",
      "address": "100 Feet Road, HAL 2nd Stage, Indiranagar",
      "city": "Bengaluru",
      "imageUrl": "https://cdn.parkmitra.co.in/spaces/indiranagar-1.jpg",
      "imageCount": 4,
      "hostName": "Suresh Menon",
      "hostMobile": "+91 98450 22110",
      "carSlots": 14,
      "bikeSlots": 22,
      "pricePerHour": 50,
      "pricePerDay": 320,
      "features": ["CCTV", "Covered"],
      "status": "pending",
      "available": true,
      "reapplyCount": 0,
      "createdAt": "2026-11-28T09:15:00Z",
      "reviewedAt": null
    }
  ],
  "counts": {
    "all": 18,
    "pending": 4,
    "live": 11,
    "disabled": 2,
    "rejected": 1
  },
  "page": 1,
  "limit": 20,
  "total": 18,
  "totalPages": 1
}
```

### 7.2. `GET /admin/parking-spaces/filtered-cities`
- **Response (`200 OK`):** `{ "cities": ["Bengaluru", "Delhi NCR", "Hyderabad", "Mumbai", "Pune"] }`.

### 7.3. `GET /admin/parking-spaces/{id}`
- **Response (`200 OK`):** Returns full `AdminSpaceDetail` (list fields plus `description`, `lat`, `lng`, `timezone`, `imageUrls`, `hostEmail`, `hostPhoneVerified`, `reviewedByName`, `rejectionReason`, `disabledReason`, `disabledAt`, `disabledByName`, `upcomingBookingsCount`, and `checklist`).
- **Errors:** `404 SPACE_NOT_FOUND`.

### 7.4. `PUT /admin/parking-spaces/{id}/verification`
*(Roles: `superadmin`, `admin`, `fieldofficer`)*
- **Request:** `{ "items": [{ "itemId": "chk_01", "state": "verified", "remark": null }, { "itemId": "chk_05", "state": "na", "remark": "Open courtyard without boom barrier" }] }` (`state`: `"pending" | "verified" | "na"`; `"na"` requires `remark` up to 300 chars).
- **Response (`200 OK`):** Updated `AdminSpaceDetail`.
- **Errors:** `404 SPACE_NOT_FOUND`, `409 SPACE_NOT_PENDING`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 7.5. `POST /admin/parking-spaces/{id}/review`
*(Roles: `superadmin`, `admin`, `fieldofficer`)*
- **Request:** `{ "action": "approve" }` or `{ "action": "reject", "reason": "10–500 character reason" }`.
- **Response (`200 OK`):** Updated `AdminSpaceDetail`.
- **Errors:** `404 SPACE_NOT_FOUND`, `409 SPACE_NOT_PENDING`, `400 MANDATORY_ITEMS_PENDING`, `400 INVALID_ACTION`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 7.6. `POST /admin/parking-spaces/{id}/availability`
*(Roles: `superadmin`, `admin`, `operations`, `fieldofficer`)*
- **Request:** `{ "available": false, "reason": "10–500 character internal reason" }` or `{ "available": true }`.
- **Response (`200 OK`):** Updated `AdminSpaceDetail`.
- **Errors:** `404 SPACE_NOT_FOUND`, `409 SPACE_NOT_APPROVED`, `400 INVALID_INPUT`.

### 7.7. Global Verification Checklist
- **`GET /admin/verification-checklist`** *(Roles: `superadmin`, `admin`, `operations`, `fieldofficer`)* -> `AdminChecklistItem[]` (`id`, `label`, `description`, `category`, `mandatory`, `active`, `order`).
- **`POST /admin/verification-checklist/create`** *(Roles: `superadmin`, `admin`, `operations`)* -> Request `{ "label", "description?", "category", "mandatory" }` -> `AdminChecklistItem`.
- **`PATCH /admin/verification-checklist/update/{id}`** *(Roles: `superadmin`, `admin`, `operations`)* -> Request `{ "description?", "mandatory?", "active?" }` -> `AdminChecklistItem`.
- **Errors:** `404 ITEM_NOT_FOUND`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 7.8. `GET /admin/reviews/{id}?page=1`
*(Read-only; Roles: `superadmin`, `admin`, `operations`, `fieldofficer`; 20 rows/page)*
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "rev_01",
      "userId": "usr_guid",
      "reviewerName": "Aarav Sharma",
      "bookingId": "bkg_guid",
      "rating": 5,
      "reviewText": "Smooth entry and clean covered parking.",
      "createdAt": "2026-12-01T14:20:00Z",
      "updatedAt": "2026-12-01T16:10:00Z",
      "isEdited": true
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1,
  "summary": {
    "reviewCount": 1,
    "averageRating": 5.0,
    "fiveStar": 1,
    "fourStar": 0,
    "threeStar": 0,
    "twoStar": 0,
    "oneStar": 0,
    "latestReviewAt": "2026-12-01T14:20:00Z"
  }
}
```
- **Errors:** `404 SPACE_NOT_FOUND`, `403 FORBIDDEN_ROLE`.

---

## 8. Promotional Banners Endpoints (`/admin/banners`)

**Module**: `banners` (`isRealApi('banners')`) | **Portal Route**: `/banners`  
**Allowed Roles**: `superadmin`, `admin`, `operations`.  
**Paging Rule**: Server-fixed at `20` rows per page; client never sends `limit`.  
**Time Handling**: `startDate`, `endDate`, `createdAt`, and `updatedAt` are UTC ISO-8601 strings; the portal accepts and displays schedules in IST (`Asia/Kolkata`).  
**Lifecycle Rule**: Banners are never deleted in real mode. Visibility toggles via `PATCH /status`; expired banners (`status: "expired"`) are immutable (`409 BANNER_EXPIRED`).

### 8.1. `GET /admin/banners`
- **Query Parameters:** `search` (`title` or `linkUrl`), `status` (`live|scheduled|hidden|expired`; omit for all), `sortBy` (`createdAt|title|type|order|startDate|endDate|status`, default `createdAt`), `sortOrder` (`asc|desc`, default `desc`), `page` (default `1`).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "id": "bnr_01",
      "title": "Weekend Metro Saver - Flat 20% Off",
      "bannerType": "offer",
      "altText": "20 percent off weekend metro hub parking bookings",
      "imageUrl": "https://cdn.parkmitra.co.in/banners/weekend-saver.jpg",
      "linkUrl": "/search?city=bengaluru",
      "displayOrder": 1,
      "isActive": true,
      "status": "live",
      "startDate": "2026-11-01T00:00:00Z",
      "endDate": "2026-12-31T18:29:00Z",
      "createdBy": "usr_admin_01",
      "createdByName": "Kunal Verma",
      "createdAt": "2026-10-31T10:15:00Z",
      "updatedBy": null,
      "updatedByName": null,
      "updatedAt": null
    }
  ],
  "counts": { "all": 8, "live": 3, "scheduled": 2, "hidden": 2, "expired": 1 },
  "page": 1,
  "limit": 20,
  "total": 8,
  "totalPages": 1
}
```

### 8.2. `POST /admin/banners/create` & `PUT /admin/banners/{id}`
- **Request Body:**
```json
{
  "title": "Weekend Metro Saver - Flat 20% Off",
  "bannerType": "offer",
  "altText": "20 percent off weekend metro hub parking bookings",
  "imageUrl": "https://cdn.parkmitra.co.in/banners/weekend-saver.jpg",
  "linkUrl": "/search?city=bengaluru",
  "displayOrder": 1,
  "isActive": true,
  "startDate": "2026-12-01T03:30:00Z",
  "endDate": "2026-12-31T18:29:00Z"
}
```
  - `bannerType`: `"offer" | "announcement" | "maintenance"` (`maintenance` uses `imageUrl: null`, `altText: null`).
- **Response (`200 OK` / `201 Created`):** `AdminBanner`.
- **Errors:** `400 INVALID_INPUT`, `404 BANNER_NOT_FOUND`, `409 BANNER_EXPIRED`, `403 FORBIDDEN_ROLE`.

### 8.3. `PATCH /admin/banners/{id}/status`
- **Request:** `{ "isActive": false }` -> **Response (`200 OK`):** Updated `AdminBanner`.
- **Errors:** `404 BANNER_NOT_FOUND`, `409 BANNER_EXPIRED`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

---

## 9. Settings & Team Governance Endpoints (`/admin/settings`)

**Module**: `settings` (`isRealApi('settings')`) | **Portal Route**: `/settings` (`?tab=pricing|company|team|profile`)  
**Paging Rule**: `pricing/history` and `team` fix `limit: 20` on the server; client never sends `limit`.  
**Time Handling**: `updatedAt`, `changedAt`, and `sinceAt` are UTC ISO-8601 strings formatted in IST (`Asia/Kolkata`).

### 9.1. Pricing & Commission (`pricing`)
*(Roles: `superadmin`, `admin`, `finance`)*

- **`GET /admin/settings/pricing`**
```json
{
  "hostCommissionPercent": 15,
  "serviceFeeEnabled": true,
  "serviceFeePercent": 5,
  "gstEnabled": true,
  "gstPercent": 18,
  "version": "s3",
  "updatedAt": "2026-12-01T10:30:00Z",
  "updatedByName": "Kunal Verma"
}
```
- **`PUT /admin/settings/pricing`** — Body `{ "hostCommissionPercent", "serviceFeeEnabled", "serviceFeePercent", "gstEnabled", "gstPercent", "reason" }` (`0–100`, max 2 decimals; `reason` 10–500 chars) -> updated `AdminPricing`. Errors: `400 INVALID_INPUT`, `400 NO_CHANGES`, `409 PRICING_NOT_CONFIGURED`, `403 FORBIDDEN_ROLE`.
- **`GET /admin/settings/pricing/history?page=1`** — Returns `{ "data": [{ "id", "version", "values", "previous", "reason", "changedBy", "changedByName", "changedAt" }], "page": 1, "limit": 20, "total": 2, "totalPages": 1 }`.

### 9.2. Company, Invoices & Locations (`company`)
*(Roles: `superadmin`, `admin`, `finance`)*

- **`GET /admin/settings/company`**
```json
{
  "isConfigured": true,
  "legalName": "ParkMitra Urban Mobility Private Limited",
  "cin": "U63090KA2024PTC184920",
  "gstin": "29AAACP1234M1Z5",
  "address": "42, 100 Feet Road, Indiranagar, Bengaluru",
  "state": "Karnataka",
  "city": "Bengaluru",
  "pincode": "560038",
  "supportEmail": "support@parkmitra.in",
  "supportPhone": "+91 80 4123 4567",
  "website": "https://parkmitra.in",
  "updatedAt": "2026-12-01T11:00:00Z",
  "updatedByName": "Kunal Verma"
}
```
- **`PUT /admin/settings/company`** — Updates legal entity and support details -> returns `AdminCompany`. Errors: `400 INVALID_INPUT`, `400 NO_CHANGES`, `403 FORBIDDEN_ROLE`.
- **`GET /admin/settings/locations/states`** -> `string[]`.
- **`GET /admin/settings/locations/cities?state=Karnataka`** -> `string[]`.

### 9.3. Admin Team & Roles (`team`)
*(Read: `superadmin`, `admin`; Mutations: `superadmin` only)*

- **`GET /admin/settings/team?page=1`**
```json
{
  "data": [
    {
      "userId": "usr_admin_01",
      "name": "Kunal Verma",
      "email": "admin@parkmitra.in",
      "mobile": "+91 98765 00001",
      "role": "superadmin",
      "status": "active",
      "sinceAt": "2025-01-10T09:00:00Z",
      "addedByName": null
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1,
  "assignableRoles": ["admin", "operations", "fieldofficer", "finance", "moderator", "support"]
}
```
- **`PUT /admin/settings/team/{userId}/role`** — Body `{ "role": "finance" }` -> `{ "success": true }`.
- **`DELETE /admin/settings/team/{userId}`** -> `{ "success": true }`.
- **Errors:** `403 FORBIDDEN_ROLE`, `403 SUPER_ADMIN_PROTECTED`, `403 CANNOT_CHANGE_OWN_ROLE`, `400 USER_BLOCKED`, `404 USER_NOT_FOUND`, `400 INVALID_INPUT`.

### 9.4. My Profile & Security (`profile`)
*(Roles: all 7 authenticated admin roles)*

- **`GET /admin/settings/profile`** -> `{ "userId", "fullName", "email", "mobileNumber", "phoneVerified", "role" }`.
- **`PUT /admin/settings/profile`** — Body `{ "fullName" }` (2–100 chars) -> updated `AdminProfile`.
- **`POST /admin/settings/profile/change-password`** — Body `{ "currentPassword", "newPassword" }` (8–72 chars, >=1 letter and >=1 number) -> `{ "success": true }`.
- **Errors:** `400 INVALID_INPUT`, `400 NO_CHANGES`, `400 INVALID_CURRENT_PASSWORD`, `400/500 PASSWORD_UPDATE_FAILED`.

---

## 10. Revenue, Payouts & Refunds Endpoints (`/admin/revenue`, `/admin/payouts`, `/admin/refunds`)

**Module**: `revenue` (`isRealApi('revenue')`) | **Portal Route**: `/revenue-reports` (`?tab=revenue|ready|payouts|refunds`)  
**Allowed Roles**:
- Read endpoints (`overview`, `statement`, `revenue/export`, `host-balances`, `payouts`, `payouts/{id}`, `payouts/{id}/items`, `refunds`): `superadmin`, `admin`, `finance` (`admin` is strictly read-only).
- Action & sensitive endpoints (`payouts/create`, `payouts/export`, `payouts/{id}/account`, `mark-paid`, `hold`, `release`, `refunds/{paymentId}/mark-refunded`): `superadmin` and `finance` only (`403 FORBIDDEN_ROLE` for `admin`).

**Paging Rule**: Server-fixed at `20` rows per page; client never sends `limit`.  
**Time Handling**: Plain dates (`eligibleThroughDate`, `oldestBookingDate`, `throughDate`, `bookingDate`, daily `date`) are `"yyyy-MM-dd"` calendar dates formatted verbatim as `dd/MM/yyyy` without timezone conversion. `generatedAt`, `createdAt`, `heldAt`, `releasedAt`, `paidAt`, `requestedAt`, `processedAt`, and `accountUpdatedAt` are UTC ISO-8601 strings formatted in IST (`Asia/Kolkata`).

### 10.1. `GET /admin/revenue/overview?month=yyyy-MM`
Omit `month` for the current IST month. **Note:** a cancelled booking earns the host nothing; `totals.gbv` counts total paid by customers in the IST month, while `platformCommission`, `hostPayouts`, `serviceFee`, and `gst` count only bookings that were not cancelled. `totals.refunded` reports refunds given back in the month.
- **Response (`200 OK`):**
```json
{
  "month": "2026-12",
  "generatedAt": "2026-12-12T08:00:00Z",
  "totals": {
    "gbv": 148500,
    "previousMonthGbv": 119000,
    "gbvGrowthPercent": 24.8,
    "platformCommission": 22275,
    "serviceFee": 7425,
    "gst": 1336.5,
    "hostPayouts": 117463.5,
    "bookingsCount": 312,
    "refunded": 1200
  },
  "daily": [
    { "date": "2026-12-01", "gbv": 4800, "bookings": 11 },
    { "date": "2026-12-02", "gbv": 6120, "bookings": 14 }
  ],
  "position": {
    "eligibleThroughDate": "2026-12-09",
    "settlementDelayDays": 3,
    "readyToPay": { "amount": 42500, "count": 96, "hosts": 8 },
    "pendingPayouts": { "amount": 18400, "count": 3 },
    "onHoldPayouts": { "amount": 4200, "count": 1 },
    "paidInMonth": { "amount": 52363.5, "count": 9 },
    "notYetEligible": { "amount": 12400, "count": 28 },
    "refundsPending": { "amount": 1800, "count": 4 }
  }
}
```

### 10.2. `GET /admin/revenue/statement?month=yyyy-MM`
- **Response (`200 OK`):**
```json
{
  "month": "2026-12",
  "generatedAt": "2026-12-12T08:00:00Z",
  "company": {
    "isConfigured": true,
    "legalName": "ParkMitra Urban Mobility Private Limited",
    "cin": "U63090KA2024PTC184920",
    "gstin": "29AAACP1234M1Z5",
    "address": "42, 100 Feet Road, Indiranagar, Bengaluru",
    "state": "Karnataka",
    "city": "Bengaluru",
    "pincode": "560038",
    "supportEmail": "support@parkmitra.in",
    "supportPhone": "+91 80 4123 4567",
    "website": "https://parkmitra.in"
  },
  "totals": {
    "gbv": 148500,
    "previousMonthGbv": 119000,
    "gbvGrowthPercent": 24.8,
    "platformCommission": 22275,
    "serviceFee": 7425,
    "gst": 1336.5,
    "hostPayouts": 117463.5,
    "bookingsCount": 312
  },
  "hosts": [
    {
      "hostId": "hst_01",
      "hostName": "Rajesh Kumar",
      "bookings": 38,
      "baseTotal": 18000,
      "commissionTotal": 2700,
      "payoutTotal": 15300
    }
  ],
  "hostsTruncated": false
}
```

### 10.3. `GET /admin/revenue/export?month=yyyy-MM`
- **Response (`200 OK`):** `text/csv` attachment (`parkmitra-revenue-yyyy-MM.csv`).
- **Errors:** `400 TOO_MANY_ROWS`, `403 FORBIDDEN_ROLE`.

### 10.4. `GET /admin/payouts/host-balances`
- **Query Parameters:** `search`, `sortBy` (`payout|host|lines|oldest`, default `payout`), `sortOrder` (`asc|desc`, default `desc`), `page` (default `1`).
- **Response (`200 OK`):**
```json
{
  "data": [
    {
      "hostId": "hst_01",
      "hostName": "Rajesh Kumar",
      "hostMobile": "+91 98765 43210",
      "hostEmail": "rajesh.kumar@gmail.com",
      "lines": 18,
      "baseTotal": 12000,
      "commissionTotal": 1800,
      "payoutTotal": 10200,
      "oldestBookingDate": "2026-12-01",
      "hasPayoutAccount": true
    }
  ],
  "page": 1,
  "total": 1,
  "totalPages": 1,
  "summary": {
    "totalHosts": 8,
    "totalLines": 96,
    "totalPayout": 42500,
    "eligibleThroughDate": "2026-12-09",
    "settlementDelayDays": 3,
    "hostsWithoutAccount": 1
  }
}
```

### 10.5. Payout Builder: `GET /admin/payouts/host-balances/{hostId}/lines` & `POST /admin/payouts/create`
*(Roles: `superadmin`, `finance` for creation; bulk `"Create payouts for all hosts"` has been removed.)*

- **`GET /admin/payouts/host-balances/{hostId}/lines?throughDate=yyyy-MM-dd&page=1`**
  - Returns unpaid eligible payment lines for a single host, ordered oldest first, server-fixed at `20` rows/page (client never sends `limit`). Omit `throughDate` to default to `eligibleThroughDate`.
  - **Response (`200 OK`):**
  ```json
  {
    "hostId": "hst_01",
    "hostName": "Rajesh Kumar",
    "hostMobile": "+91 98765 43210",
    "hasPayoutAccount": true,
    "eligibleThroughDate": "2026-12-09",
    "throughDate": "2026-12-09",
    "totalLines": 18,
    "totalBase": 12000,
    "totalCommission": 1800,
    "totalPayout": 10200,
    "page": 1,
    "limit": 20,
    "total": 18,
    "totalPages": 1,
    "data": [
      {
        "paymentId": "pay_01",
        "bookingId": "b1f2c3d4-1122-4a3b-9c8d-001122334455",
        "bookingReference": "PM-2026-9801",
        "bookingDate": "2026-12-01",
        "spaceTitle": "Indiranagar 100ft Road Metro Hub",
        "paymentType": "booking",
        "basePrice": 300,
        "hostCommission": 45,
        "hostPayout": 255
      }
    ]
  }
  ```

- **`POST /admin/payouts/create`** *(Roles: `superadmin`, `finance`)*
  - **Request Body:**
  ```json
  {
    "hostId": "hst_01",
    "throughDate": "2026-12-09",
    "excludedPaymentIds": ["pay_07"],
    "expectedAmount": 9945.0
  }
  ```
  *(Omit `throughDate` to use the server's `eligibleThroughDate`; `excludedPaymentIds` lists any deselected payment IDs; `expectedAmount` protects against concurrent balance changes.)*
  - **Response (`200 OK`):**
  ```json
  {
    "payoutId": "pay_batch_01",
    "reference": "PO-2026-0142",
    "lines": 17,
    "totalPayout": 9945.0,
    "throughDate": "2026-12-09"
  }
  ```
  - *(Note: the portal displays `response.data.message` on failure and never reads error codes.)*

### 10.6. `GET /admin/payouts` & `GET /admin/payouts/export`
- **`GET /admin/payouts`** — Query: `status` (`pending|onhold|paid`), `search`, `sortBy` (`createdAt|host|amount|status|paidAt`, default `createdAt`), `sortOrder` (`asc|desc`, default `desc`), `page` (default `1`). Never includes bank account numbers, IFSC codes, or UPI IDs. Payout statuses are strictly `pending`, `onhold`, and `paid`.
  ```json
  {
    "data": [
      {
        "id": "pay_batch_01",
        "reference": "PO-2026-0142",
        "hostId": "hst_01",
        "hostName": "Rajesh Kumar",
        "hostMobile": "+91 98765 43210",
        "hostEmail": "rajesh.kumar@gmail.com",
        "throughDate": "2026-12-09",
        "linesCount": 18,
        "payoutTotal": 10200,
        "status": "pending",
        "holdReason": null,
        "heldAt": null,
        "paymentMethod": null,
        "paymentReference": null,
        "createdAt": "2026-12-12T08:05:00Z",
        "paidAt": null
      }
    ],
    "counts": { "all": 13, "pending": 3, "onHold": 1, "paid": 9, "pendingAmount": 18400 },
    "page": 1,
    "limit": 20,
    "total": 13,
    "totalPages": 1
  }
  ```
- **`GET /admin/payouts/export`** *(Roles: `superadmin`, `finance`)* — Returns `text/csv` pending transfer sheet (`parkmitra-pending-payouts-yyyy-MM-dd.csv`). Errors: `400 TOO_MANY_ROWS`, `403 FORBIDDEN_ROLE`.

### 10.7. `GET /admin/payouts/{id}`, `GET /admin/payouts/{id}/items`, `GET /admin/payouts/{id}/account`
- **`GET /admin/payouts/{id}`**:
  ```json
  {
    "id": "pay_batch_01",
    "reference": "PO-2026-0142",
    "hostId": "hst_01",
    "hostName": "Rajesh Kumar",
    "hostMobile": "+91 98765 43210",
    "hostEmail": "rajesh.kumar@gmail.com",
    "throughDate": "2026-12-09",
    "linesCount": 18,
    "baseTotal": 12000,
    "commissionTotal": 1800,
    "payoutTotal": 10200,
    "status": "pending",
    "holdReason": null,
    "heldAt": null,
    "heldByName": null,
    "releaseNote": null,
    "releasedAt": null,
    "releasedByName": null,
    "paymentMethod": null,
    "paymentReference": null,
    "paymentNote": null,
    "hasCancelledBookings": false,
    "cancelledBookingsCount": 0,
    "hasPayoutAccount": true,
    "accountUpdatedAt": "2026-11-10T09:00:00Z",
    "createdAt": "2026-12-12T08:05:00Z",
    "createdByName": "Kunal Verma",
    "paidAt": null,
    "paidByName": null
  }
  ```
- **`GET /admin/payouts/{id}/items?page=1`** *(20 rows/page)*:
  ```json
  {
    "data": [
      {
        "id": "pit_01",
        "paymentType": "booking",
        "bookingId": "b1f2c3d4-1122-4a3b-9c8d-001122334455",
        "bookingReference": "PM-2026-9801",
        "bookingDate": "2026-12-05",
        "spaceTitle": "Indiranagar 100ft Road Metro Hub",
        "baseAmount": 300,
        "commissionPercent": 15,
        "commissionAmount": 45,
        "hostPayoutAmount": 255,
        "isBookingCancelled": false,
        "createdAt": "2026-12-05T04:10:00Z"
      }
    ],
    "page": 1,
    "total": 18,
    "totalPages": 1
  }
  ```
  *(Note: `paymentType` `"booking"` displays as `"Booking"`; extension payment codes display as `"Time extension"`.)*
- **`GET /admin/payouts/{id}/account`** *(Roles: `superadmin`, `finance`; uncached on client, auto-clears after 60s)*:
  ```json
  {
    "payoutId": "pay_batch_01",
    "payoutReference": "PO-2026-0142",
    "hostId": "hst_01",
    "hostName": "Rajesh Kumar",
    "hasAccount": true,
    "accountType": "bank",
    "accountHolderName": "Rajesh Kumar",
    "bankName": "HDFC Bank",
    "accountNumber": "50100234567890",
    "ifscCode": "HDFC0000142",
    "upiId": null,
    "accountUpdatedAt": "2026-11-10T09:00:00Z"
  }
  ```
- **Errors:** `404 PAYOUT_NOT_FOUND`, `403 FORBIDDEN_ROLE`.

### 10.8. Payout Lifecycle Actions
*(Roles: `superadmin`, `finance`)*

- **`POST /admin/payouts/{id}/mark-paid`**
  - **Request:** `{ "paymentMethod": "bank_transfer", "paymentReference": "UTR43519820411", "paymentNote": "Settled via NEFT" }` (`paymentMethod`: `"bank_transfer" | "upi" | "other"`, `paymentReference`: 5–64 chars matching `[A-Za-z0-9\-_/\s]+`, `paymentNote`: optional `<= 300` chars).
  - **Response (`200 OK`):** Updated `AdminPayoutDetail` (`status: "paid"`).
  - **Errors:** `400 INVALID_INPUT`, `409 PAYOUT_NOT_PENDING`, `409 PAYOUT_ON_HOLD`, `409 PAYOUT_CHANGED`, `409 DUPLICATE_REFERENCE`, `404 PAYOUT_NOT_FOUND`.
- **`POST /admin/payouts/{id}/hold`**
  - **Request:** `{ "reason": "Verify updated beneficiary bank details with host." }` (10–500 chars).
  - **Response (`200 OK`):** Updated `AdminPayoutDetail` (`status: "onhold"`).
  - **Errors:** `400 INVALID_INPUT`, `409 PAYOUT_NOT_PENDING`, `404 PAYOUT_NOT_FOUND`.
- **`POST /admin/payouts/{id}/release`**
  - **Request:** No body. Transitions `onhold` -> `pending` (`"Release hold"`). Does not pay the payout.
  - **Response (`200 OK`):** Updated `AdminPayoutDetail` (`status: "pending"`).
  - **Errors:** `409 PAYOUT_NOT_ON_HOLD`, `404 PAYOUT_NOT_FOUND`.

### 10.9. Refunds Queue (`/admin/refunds`)
- **`GET /admin/refunds`** *(Roles: `superadmin`, `admin`, `finance`; server fixes 20 rows/page; never send `limit`)*
  - **Query Parameters:** `search`, `status` (`pending|refunded`; omit for all), `sortBy` (`requestedAt|amount|customer|status`, default `requestedAt`), `sortOrder` (`asc|desc`, default `asc`), `page` (default `1`). Counts follow `search`.
  - **Response (`200 OK`):**
  ```json
  {
    "data": [
      {
        "paymentId": "pay_01",
        "reference": "RF-9A2B1C3D",
        "status": "pending",
        "bookingId": "bkg_01",
        "bookingReference": "BK-AA1587A9",
        "customerId": "usr_01",
        "customerName": "Ananya Sharma",
        "customerMobile": "9876543210",
        "customerEmail": "ananya@example.com",
        "spaceTitle": "Indiranagar Metro Hub",
        "refundPercent": 100,
        "amountPaid": 308.1,
        "amount": 308.1,
        "razorpayPaymentId": "pay_PqR123456789",
        "cancelledByAdmin": true,
        "cancellationReason": "Host closed parking lot for maintenance.",
        "requestedAt": "2026-12-18T10:15:00Z",
        "processedAt": null,
        "processedByName": null,
        "gatewayRefundId": null,
        "note": null
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1,
    "counts": {
      "all": 1,
      "pending": 1,
      "refunded": 0,
      "pendingAmount": 308.1
    }
  }
  ```
- **`POST /admin/refunds/{paymentId}/mark-refunded`** *(Roles: `superadmin`, `finance`)*
  - **Request:** `{ "reference": "rfnd_PqR123456789", "note": "Processed in Razorpay dashboard" }` (`reference`: 5–64 chars matching `[A-Za-z0-9\-_/\s]+`, `note`: optional `<= 300` chars).
  - **Response (`200 OK`):** Updated `AdminRefundItem` (`status: "refunded"`).
  - **Errors:** `400 INVALID_INPUT`, `404 REFUND_NOT_FOUND`, `409 REFUND_NOT_PENDING`, `409 DUPLICATE_REFERENCE`, `403 FORBIDDEN_ROLE`.

---

## 11. Error Codes Reference Table

| Error Code | HTTP Status | Meaning / Trigger Condition |
| :--- | :---: | :--- |
| `UNAUTHORIZED` | `401` | Session cookie missing, invalid, or expired (empty body). |
| `NOT_AN_ADMIN` | `403` | User account is blocked or lacks an administrative role in `user_roles`. |
| `FORBIDDEN_ROLE` | `403` | Assigned admin role lacks permission for the requested screen or action. |
| `CANNOT_BLOCK_SELF` | `403` | Administrator attempted to block their own account. |
| `CANNOT_CHANGE_OWN_ROLE` | `403` | Super Admin attempted to change their own role. |
| `SUPER_ADMIN_PROTECTED` | `403` | Attempted to block, modify, reassign, or remove the permanent Super Admin account. |
| `USER_NOT_FOUND` | `404` | Specified user GUID does not exist. |
| `USER_BLOCKED` | `400` | Selected user account is blocked and cannot create bookings or receive an admin role. |
| `SPACE_NOT_FOUND` | `404` | Specified parking space does not exist. |
| `ITEM_NOT_FOUND` | `404` | Specified verification checklist item does not exist. |
| `SPACE_NOT_PENDING` | `409` | Verification or review attempted on a space that is not in `pending` status. |
| `SPACE_NOT_APPROVED` | `409` | Availability toggle attempted on a space that is neither `live` nor `disabled`. |
| `MANDATORY_ITEMS_PENDING` | `400` | Space approval attempted before all active mandatory checklist items are `verified`. |
| `INVALID_ACTION` | `400` | Invalid review action (must be `approve` or `reject`). |
| `SPACE_NOT_AVAILABLE` | `400` | Selected parking space is unavailable or has no active slots. |
| `SPACE_OWNED_BY_USER` | `400` | A host cannot book their own parking space. |
| `VEHICLE_NOT_FOUND` | `404` | Selected vehicle was not found for the user. |
| `VEHICLE_TYPE_NOT_SUPPORTED` | `400` | Selected vehicle type is not supported at the chosen space. |
| `INVALID_DURATION` | `400` | Booking duration is under 30 minutes or extends past `23:59`. |
| `PAST_TIME_NOT_ALLOWED` | `400` | Booking start time is in the past for the space's timezone. |
| `SLOT_REQUIRED` | `400` | No slot ID provided on booking creation. |
| `SLOT_INVALID` | `400` | Selected slot does not belong to the facility or match the vehicle type. |
| `VEHICLE_CONFLICT` | `409` | Selected vehicle has an overlapping reservation in the chosen time window. |
| `SLOT_CONFLICT` | `409` | Selected bay was reserved by another driver in the same window. |
| `BOOKING_FAILED` | `400`/`500` | Booking creation failed due to server validation or processing error. |
| `BOOKING_NOT_FOUND` | `404` | Specified booking ID does not exist. |
| `BOOKING_NOT_CANCELLABLE` | `409` | Booking has already ended or is already cancelled. |
| `BANNER_NOT_FOUND` | `404` | Specified banner ID does not exist. |
| `BANNER_EXPIRED` | `409` | Attempted to edit or toggle an expired banner. |
| `INVALID_INPUT` | `400` | Malformed request body, invalid dates/CIN/GSTIN/reference, or reason length violation. |
| `NO_CHANGES` | `400` | Submitted update matches existing stored settings or profile values. |
| `PRICING_NOT_CONFIGURED` | `409` | Server pricing rules have not been seeded yet. |
| `INVALID_CURRENT_PASSWORD` | `400` | Current password does not match the administrator account. |
| `PASSWORD_UPDATE_FAILED` | `400`/`500` | Password change rejected by identity provider. |
| `TOO_MANY_LINES` | `400` | Batch payout creation exceeded line limit; create per host instead. |
| `TOO_MANY_ROWS` | `400` | CSV export exceeded maximum allowed row count. |
| `NO_ELIGIBLE_LINES` | `400` | No eligible unpaid booking lines are ready for payout. |
| `NO_PAYOUT_ACCOUNT` | `400` | Host has not configured bank or UPI payout details. |
| `PAYOUT_CONFLICT` | `409` | Concurrent payout creation conflict; refresh ready balances and retry. |
| `PAYOUT_CHANGED` | `409` | Payout changed concurrently; refresh payout details. |
| `PAYOUT_NOT_PENDING` | `409` | Action requires payout to be in `pending` status. |
| `PAYOUT_NOT_ON_HOLD` | `409` | Release action requires payout to be in `onhold` status. |
| `PAYOUT_ON_HOLD` | `409` | Payout is on hold; release hold before marking as paid. |
| `PAYOUT_NOT_FOUND` | `404` | Specified payout ID does not exist. |
| `DUPLICATE_REFERENCE` | `409` | Bank UTR/UPI reference or Razorpay refund ID is already recorded on another paid payout or refund. |
| `REFUND_NOT_FOUND` | `404` | Specified refund payment record no longer exists. |
| `REFUND_NOT_PENDING` | `409` | Refund was already recorded as refunded. |

---

## 12. Planned & Static Capabilities

- **Banner Image Upload (`POST /api/admin/banners/upload-image`)**: Multipart upload endpoint for banner artwork (`superadmin`, `admin`, `operations`) is planned and currently gated behind `BANNER_UPLOAD_ENABLED = false` in `src/utils/banners.ts`. Real-mode banner creation currently accepts `https://` image URLs.
- **Design System (`/design`)**: Static client-side token & component review screen (`superadmin` only) with no backend API calls.

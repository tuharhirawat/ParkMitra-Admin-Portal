# ParkMitra Admin REST API Contract

> **Specification & Interface Reference**  
> Companion API contract for the ParkMitra Admin Portal. All backend services comply with these standard HTTP endpoints, query parameters, request payloads, and JSON response envelopes.

---

## 1. Global Conventions

### 1.1. Base URL & Route Patterns
- **Base URL**: Configured via `VITE_API_BASE_URL` (for example, `https://localhost:7111/api` in local development or a production gateway URL).
- **ASP.NET Core Routing**: Routes follow `/api/<Controller>/<Action>`, documented below as paths relative to `/api` (e.g. `/AdminAuth/Login`, `/admin/users`).

### 1.2. Admin Session Cookie (No Refresh Token)
Authentication uses an **HttpOnly cookie** named `admin_access_token`:
- **Cookie Security**: `HttpOnly; Secure; SameSite=None` on HTTPS environments, and `SameSite=Lax` on plain HTTP.
- **Session Isolation**: `admin_access_token` is separate from the customer app's `access_token` and `refresh_token`, so admin and customer sessions never overlap or conflict.
- **No Token Storage**: The frontend never reads, decodes, or stores the token. Requests include credentials automatically via `withCredentials: true`. No `Authorization` bearer header is sent.
- **No Refresh Token**: When the admin session cookie expires, the admin must re-authenticate. A `401 Unauthorized` response with an empty body clears the session state and redirects to `/login`.

### 1.3. Common Data Formats
- **JSON Casing**: Standard `camelCase` for all request and response properties.
- **Dates**: Calendar dates format as `"yyyy-MM-dd"`.
- **Times**: Time of day formats as `"HH:mm:ss"`.
- **Timestamps**: Date-time values format as ISO-8601 UTC strings (`"yyyy-MM-ddTHH:mm:ssZ"`).

### 1.4. Standard Response & Error Envelopes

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
  "limit": 10,
  "total": 45,
  "totalPages": 5
}
```

#### Error Envelope
All error responses (400, 403, 404, 409, 500) follow a standardized structure, except 401 unauthenticated which returns an empty body:
```json
{
  "success": false,
  "error": "FORBIDDEN_ROLE",
  "message": "Your assigned administrative role does not have permission to access this resource."
}
```

### 1.5. Global Access Rule ([AdminAuthorize] Filter)
Every admin endpoint is protected by an `[AdminAuthorize]` server filter:
1. **Missing or invalid cookie**: Returns HTTP `401 Unauthorized` with an empty body (expired cookie is cleared).
2. **Account not ACTIVE or no admin role**: Returns HTTP `403 Forbidden` with error code `NOT_AN_ADMIN`.
3. **Role not allowed for the endpoint**: Returns HTTP `403 Forbidden` with error code `FORBIDDEN_ROLE`.
4. **`superadmin`** is always authorized across all administrative endpoints.

---

## 2. Roles and Permissions Matrix

Administrative roles are assigned directly in the database (`user_roles`). There is **NO signup, NO claim flow, NO bootstrap endpoint**, and no API to assign, change, or remove the `superadmin` root role.

### 2.1. Admin Role Precedence
Roles are strictly lowercase: `superadmin`, `admin`, `operations`, `fieldofficer`, `finance`, `moderator`, `support`.  
If a user account holds multiple roles, the highest role takes precedence in this order:
$$\text{superadmin} > \text{admin} > \text{operations} > \text{fieldofficer} > \text{finance} > \text{moderator} > \text{support}$$

Customer roles (`"user"` and `"host"`) never grant admin portal access.

### 2.2. Permissions Matrix

| Endpoint Group | Status | superadmin | admin | operations | fieldofficer | finance | moderator | support | Non-Admin / User |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`/AdminAuth/*`** (`Login`, `Me`, `Logout`) | **Implemented** | Full | Full | Full | Full | Full | Full | Full | Login allowed (`Me` $\to$ 403) |
| **`/admin/users`** (Directory, Status) | **Implemented** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminBookings/*`** | *Planned* | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminSpots/*`** (Inventory) | *Planned* | Full | Full | Full | View | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminSpotVerification/*`** | *Planned* | Full | Full | 403 | Full | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminRevenue/*`** (Payouts & Ledger) | *Planned* | Full | 403 | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminBanners/*`** | *Planned* | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminSettings/*`** (Rules, Company) | *Planned* | Full | Full | Full | 403 | View | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminTeam/*`** (Team Roster Changes) | *Planned* | Full | 403 | 403 | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminDashboard/*`** | *Planned* | Full | Full | Full | Full | Full | Full | Full | 403 `NOT_AN_ADMIN` |
| **`/AdminAudit/*`** | *Planned* | Full | View | View | 403 | View | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminLocations/*`** | *Planned* | Full | Full | Full | Full | Full | Full | Full | 403 `NOT_AN_ADMIN` |

---

## 3. Authentication Endpoints

### 3.1. `POST /AdminAuth/Login`
Authenticates a user and establishes the administrative session cookie.

- **Request Body:**
```json
{
  "email": "admin@parkmitra.in",
  "password": "SecurePassword123!"
}
```

- **Response (200 OK):**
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
*Headers:*
```http
Set-Cookie: admin_access_token=<token>; HttpOnly; Secure; SameSite=None; Path=/
```

- **Error Responses:**
  - `400 Bad Request`: Wrong credentials, unverified email, or blocked account:
    ```json
    {
      "success": false,
      "message": "Invalid email or password."
    }
    ```
  - `403 Forbidden`: Account is active but has no administrative role assigned in `user_roles`:
    ```json
    {
      "success": false,
      "message": "You do not have administrative privileges."
    }
    ```

*Customer-side note: A user with status `BLOCKED` cannot log in with password anymore. Blocking other customer flows (Google sign-in, refresh, existing sessions) is a documented TODO.*

---

### 3.2. `GET /AdminAuth/Me`
Retrieves current admin profile based on the incoming `admin_access_token` cookie.

- **Response (200 OK):**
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
  - `401 Unauthorized`: Empty body. Cookie is missing, expired, or invalid. The expired cookie is cleared by the server.
  - `403 Forbidden`: Account is blocked or user has no admin role:
    ```json
    {
      "success": false,
      "error": "NOT_AN_ADMIN",
      "message": "Account is not active or has no administrative role assigned."
    }
    ```

---

### 3.3. `POST /AdminAuth/Logout`
Terminates the administrative session and clears `admin_access_token`.

- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```
*Headers:*
```http
Set-Cookie: admin_access_token=; HttpOnly; Secure; SameSite=None; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT
```

---

## 4. User Directory Endpoints

**Allowed Roles**: `superadmin`, `admin`, `operations`. All other roles receive `403 FORBIDDEN_ROLE`.  
*Note: There is no city, KYC, Pending status, or Driver/Both role in the directory. Phone verification is the only user verification attribute; parking spaces are verified separately via Spot Verification.*

### 4.1. `GET /admin/users`
Search, filter, sort, and paginate the platform user directory.

- **Query Parameters:**
  - `search`: string (optional). Case-insensitive "contains" search across `name`, `email`, and `mobile`. A full 36-char GUID matches `id`.
  - `roles`: comma-separated (`user`, `host`). Role is `"host"` if `profiles.is_host` is true, otherwise `"user"`.
  - `statuses`: comma-separated (`active`, `blocked`). Stored as `ACTIVE` / `BLOCKED`.
  - `hasSpots`: `"any"` | `"yes"` | `"no"` (optional).
  - `phoneVerified`: `"any"` | `"yes"` | `"no"` (optional). Sourced from `profiles.is_phone_verified`.
  - `joinedFrom`: date `"yyyy-MM-dd"` (optional).
  - `joinedTo`: date `"yyyy-MM-dd"` (optional).
  - `minBookings`: integer (optional).
  - `maxBookings`: integer (optional).
  - `sortBy`: `"name"` | `"status"` | `"totalBookings"` | `"joinedDate"` (default: `"joinedDate"`).
  - `sortOrder`: `"asc"` | `"desc"` (default: `"desc"`). Stable sort.
  - `page`: integer $\ge 1$ (default: `1`).
  - `limit`: integer clamped to `1`–`50` (default: `10`).

- **Response (200 OK):**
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
  "limit": 10,
  "total": 1,
  "totalPages": 1,
  "summary": {
    "total": 128,
    "active": 122,
    "blocked": 6
  }
}
```
*Notes on fields:*
- `totalBookings` counts all Confirmed and Cancelled bookings.
- `totalSpotsOwned` counts the user's parking facilities.
- `rating`: Average review score calculated as $\sum(\text{space.rating} \times \text{space.review\_count}) / \sum(\text{space.review\_count})$ across the host's parking spaces, rounded to 1 decimal place; `null` when there are no reviews (always `null` for non-hosts).
- `summary`: Counts all users across the entire database, ignoring active filter parameters.

- **Error Responses:**
  - `401 Unauthorized`: Empty body.
  - `403 Forbidden`: `FORBIDDEN_ROLE` or `NOT_AN_ADMIN`.

---

### 4.2. `GET /admin/users/{id}`
Retrieves detailed profile information for a single user, including moderation audit history.

- **Response (200 OK):**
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
*Note: `blockReason`, `blockedAt`, and `blockedBy` are filled from the latest `BLOCKED` entry in `user_status_history` (`blockedBy` is the admin's full name), or `null` if the user is active or was never blocked.*

- **Error Responses:**
  - `404 Not Found`:
    ```json
    {
      "success": false,
      "error": "USER_NOT_FOUND",
      "message": "User not found."
    }
    ```

---

### 4.3. `GET /admin/bookings/{id}/bookings`
Lists bookings associated with this customer account.

- **Query Parameters:**
  - `page`: integer $\ge 1$ (default: `1`).
  - `limit`: integer clamped to `1`–`50` (default: `10`).

- **Response (200 OK):**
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
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```
*Notes:*
- Returns stored Confirmed and Cancelled bookings only.
- `status` is evaluated dynamically based on date, time, and the facility timezone: `upcoming` | `active` | `completed` | `cancelled`.
- `vehicleNumber` may be `null`.

- **Error Responses:**
  - `404 Not Found`: `USER_NOT_FOUND`

---

### 4.4. `GET /admin/bookings/{id}/spots`
Lists parking spaces registered by this host account.

- **Response (200 OK):**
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
  ]
}
```
*Notes:*
- `verificationStatus`: `pending` | `approved` | `rejected`.
- `isLive`: `true` if approved and toggled available by host; `false` otherwise.
- `city`: The parking space's own city.

- **Error Responses:**
  - `404 Not Found`: `USER_NOT_FOUND`

---

### 4.5. `PATCH /admin/users/{id}/status`
Updates user status (`active` or `blocked`).

- **Request Body:**
```json
{
  "status": "blocked",
  "reason": "Repeated unauthorized gate lockouts reported by drivers."
}
```

- **Response (200 OK):** Returns the updated detail object (same shape as `GET /admin/users/{id}`).

- **Business Rules & Error Handling:**
  - **Reason requirement**: Blocking requires a reason ($\le 500$ characters). Unblocking ignores `reason`.
  - **Idempotency**: Setting a status the user already holds performs no update and returns the user object.
  - **Audit history**: Every change writes a `user_status_history` record (`status`, `reason`, `changed_by`, `created_at`) and updates `profiles.current_status`.
  - **Cannot Block Self**:
    ```json
    {
      "success": false,
      "error": "CANNOT_BLOCK_SELF",
      "message": "Administrators cannot suspend their own account."
    }
    ```
  - **Super Admin Protected**:
    ```json
    {
      "success": false,
      "error": "SUPER_ADMIN_PROTECTED",
      "message": "Super Admin accounts are permanently protected and cannot be blocked."
    }
    ```
  - **Role Protection**: Only `superadmin` can block or unblock accounts with an administrative role:
    ```json
    {
      "success": false,
      "error": "FORBIDDEN_ROLE",
      "message": "Only Super Administrators can modify the status of an administrative account."
    }
    ```
  - **Invalid Input**:
    ```json
    {
      "success": false,
      "error": "INVALID_INPUT",
      "message": "A reason is mandatory when blocking an account (maximum 500 characters)."
    }
    ```
  - **User Not Found**:
    ```json
    {
      "success": false,
      "error": "USER_NOT_FOUND",
      "message": "User not found."
    }
    ```

---

## 5. Error Codes Reference Table

| Error Code | HTTP Status | Meaning / Trigger Condition |
| :--- | :---: | :--- |
| `UNAUTHORIZED` | `401` | Session cookie is missing, invalid, or expired (empty body response). |
| `NOT_AN_ADMIN` | `403` | User account is not active or has no administrative role in `user_roles`. |
| `FORBIDDEN_ROLE` | `403` | Administrative role does not have permission for the endpoint, or non-superadmin attempted to modify an admin account. |
| `CANNOT_BLOCK_SELF` | `403` | An administrator attempted to suspend their own account. |
| `SUPER_ADMIN_PROTECTED` | `403` | Attempted to block or revoke the permanent Super Admin root account. |
| `USER_NOT_FOUND` | `404` | Specified user GUID does not exist in the database. |
| `INVALID_INPUT` | `400` | Malformed request body, invalid dates, or missing required reason. |

---

## 6. Planned Modules (Draft Shapes, Not Implemented)

> **Implementation Note**:  
> All endpoints below are currently mocked in the frontend via simulated latency services. When real backend endpoints are developed, their routes will follow `/api/Admin<Module>/...` conventions and enforce `[AdminAuthorize]` with the roles specified below.

### 6.1. Bookings Management (`/api/AdminBookings`)
*Planned Roles: `superadmin`, `admin`, `operations`*

#### `GET /api/AdminBookings`
Query parameters: `page`, `limit`, `status` (`parked_now`, `upcoming`, `completed`, `cancelled`), `search`, `spotId`, `startDate`, `endDate`.
```json
{
  "data": [
    {
      "id": "bkg_001",
      "spotId": "spt_01",
      "spotTitle": "Indiranagar 100ft Road Metro Hub",
      "slotCode": "Slot A-04",
      "driverName": "Vikram Malhotra",
      "driverPhone": "+91 98765 43210",
      "vehicleNumber": "KA-01-MJ-5021",
      "vehicleCategory": "4_wheeler",
      "bookingDate": "2026-11-08",
      "startTime": "09:00:00",
      "endTime": "13:00:00",
      "baseAmount": 280,
      "commissionAmount": 42,
      "gstAmount": 7.56,
      "hostEarnings": 238,
      "totalAmount": 287.56,
      "status": "completed",
      "paymentStatus": "paid",
      "paymentMethod": "upi"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

#### `POST /api/AdminBookings/{id}/Reschedule/Preview`
Calculates delta for customer rescheduling. If delta $> 0$, returns `409 PAYMENT_REQUIRED_NOT_SUPPORTED`.

#### `POST /api/AdminBookings/{id}/Cancel`
Mandatory payload: `{ "reason": "Severe waterlogging at property." }`.

---

### 6.2. Parking Inventory & Spot Verification (`/api/AdminSpots`)
*Planned Roles: Inventory: `superadmin`, `admin`, `operations`; Verification: `superadmin`, `fieldofficer` (and `admin`)*

#### `GET /api/AdminSpots`
Returns registered facilities with multi-vehicle capacities and live toggle.

#### `POST /api/AdminSpots/{id}/Verification`
Payload: `{ "status": "approved" | "rejected" | "clarification_needed", "commissionPercent": 15.0, "remarks": "Clear signboards and CCTV verified." }`.

---

### 6.3. Revenue & Settlement (`/api/AdminRevenue`)
*Planned Roles: `superadmin`, `finance`*

#### `GET /api/AdminRevenue/MonthlyStatement?period=2026-11`
Returns aggregated Gross Booking Value (GBV), commission fee revenue, 18% GST collected, and host net payable.

#### `POST /api/AdminRevenue/DisburseBatch`
Payload: `{ "payoutIds": ["pay_001", "pay_002"] }`.

---

### 6.4. Promotional Banners (`/api/AdminBanners`)
*Planned Roles: `superadmin`, `admin`, `operations`*

#### `GET /api/AdminBanners`
Returns active marketing banners for the driver app carousel.

#### `POST /api/AdminBanners`
Creates a promotional hero banner with schedule window.

---

### 6.5. Settings & Team Governance (`/api/AdminSettings`)
*Planned Roles: Pricing & Company: `superadmin`, `admin`, `operations`; Team Roster: `superadmin` only*

#### `GET /api/AdminSettings`
Returns platform commission %, GST rate (18%), and legal entity registration details.

#### `POST /api/AdminTeam`
Assigns an administrative role (`admin`, `operations`, `fieldofficer`, `finance`, `moderator`, `support`) to an existing ParkMitra user. Super Admin is permanent and cannot be assigned or revoked via API.

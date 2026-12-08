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
All admin lists return 20 rows per page; the client cannot change the page size.
```json
{
  "data": [],
  "page": 1,
  "limit": 20,
  "total": 45,
  "totalPages": 3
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
| **`/admin/bookings` & `/admin/payments/*`** (List, Detail, Lookups, Create, Razorpay Payment, Cancel) | **Implemented** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminBookings/*`** (Reschedule) | *Planned* | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/parking-spaces`** (List, Cities, Detail, Availability) | **Implemented** | Full | Full | Full | Full | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/parking-spaces/{id}/verification` & `/review`** | **Implemented** | Full | Full | 403 (View only) | Full | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/verification-checklist`** (List, Create, Update) | **Implemented** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/AdminRevenue/*`** (Payouts & Ledger) | *Planned* | Full | 403 | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/banners/*`** (List, Create, Edit, Show/Hide; upload planned) | **Implemented** | Full | Full | Full | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/settings/pricing` & `/pricing/history`** | **Implemented** | Full | Full | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/settings/company` & `/locations/*`** | **Implemented** | Full | Full | 403 | 403 | Full | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/settings/team`** (`GET`, `PUT /role`, `DELETE`) | **Implemented** | Full | Read-only | 403 | 403 | 403 | 403 | 403 | 403 `NOT_AN_ADMIN` |
| **`/admin/settings/profile`** (`GET`, `PUT`, `change-password`) | **Implemented** | Full | Full | Full | Full | Full | Full | Full | 403 `NOT_AN_ADMIN` |
| **`/admin/dashboard`** (Operations Overview KPIs & Queues) | **Implemented** | Full | Full | Ops + Verification | Verification only | Revenue only | Null sections | Null sections | 403 `NOT_AN_ADMIN` |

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
  *(All admin lists return 20 rows per page; the client cannot change the page size.)*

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
  *(All admin lists return 20 rows per page; the client cannot change the page size.)*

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
  "limit": 20,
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

- **Query Parameters:**
  - `page`: integer $\ge 1$ (default: `1`).
  *(All admin lists return 20 rows per page; the client cannot change the page size.)*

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
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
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

## 5. User Bookings Endpoints (Read, Create, Payment & Cancel)

**Allowed Roles**: `superadmin`, `admin`, `operations`. All other roles receive `403 FORBIDDEN_ROLE`.  
*Note: `bookingDate`, `startTime`, and `endTime` are parking space local wall-clock values. `createdAt` and `verifiedAt` are UTC ISO-8601 timestamps formatted in IST (`Asia/Kolkata`) in the portal.*

### 5.1. `GET /admin/bookings`
Search, filter, sort, and paginate platform bookings.

- **Query Parameters:**
  - `search`: string (optional). Matches booking reference/ID, driver name, driver mobile, vehicle number, host name, or parking hub title.
  - `status`: `"all"` | `"upcoming"` | `"active"` | `"completed"` | `"cancelled"` (optional; omit for `"all"`). `"active"` is labelled `"Parked Now"`.
  - `city`: string (optional; omit for all cities).
  - `vehicleType`: `"car"` | `"bike"` (optional; omit for all vehicle types).
  - `dateFrom`: date `"yyyy-MM-dd"` (optional).
  - `dateTo`: date `"yyyy-MM-dd"` (optional).
  - `sortBy`: `"createdAt"` | `"driver"` | `"vehicle"` | `"space"` | `"owner"` | `"city"` | `"slot"` | `"startTime"` | `"amount"` | `"status"` (default: `"startTime"`).
  - `sortOrder`: `"asc"` | `"desc"` (default: `"desc"`).
  - `page`: integer $\ge 1$ (default: `1`).
  *(All admin lists return 20 rows per page; the client cannot change the page size.)*

- **Response (200 OK):**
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
      "createdAt": "2026-11-08T03:15:00Z",
      "isCreatedByAdmin": true
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1,
  "counts": {
    "all": 24,
    "upcoming": 6,
    "active": 4,
    "completed": 12,
    "cancelled": 2
  }
}
```
*Note: `counts` ignores the active `status` tab filter so tab counters remain consistent across status switches.*

- **Error Responses:**
  - `401 Unauthorized`: Empty body.
  - `403 Forbidden`: `FORBIDDEN_ROLE` or `NOT_AN_ADMIN`.

---

### 5.2. `GET /admin/bookings/{id}`
Retrieves full details for a single booking, including driver/host contact fields and payment breakdown records.

- **Response (200 OK):**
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
  "spaceAddress": "Plot 42, 7th Block, Koramangala Industrial Layout, Bengaluru",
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

- **Error Responses:**
  - `401 Unauthorized`: Empty body.
  - `403 Forbidden`: `FORBIDDEN_ROLE` or `NOT_AN_ADMIN`.
  - `404 Not Found`:
    ```json
    {
      "success": false,
      "error": "BOOKING_NOT_FOUND",
      "message": "Booking not found."
    }
    ```

---

### 5.3. `GET /admin/bookings/booking-cities`
Returns distinct filter option values (cities) for the User Bookings filter bar.

- **Response (200 OK):**
```json
{
  "cities": ["Bengaluru", "Delhi NCR", "Hyderabad", "Mumbai", "Pune"]
}
```

- **Error Responses:**
  - `401 Unauthorized`: Empty body.
  - `403 Forbidden`: `FORBIDDEN_ROLE` or `NOT_AN_ADMIN`.

---

### 5.4. Booking Creation Lookups

- **`GET /admin/users?search=&statuses=active&sortBy=name&sortOrder=asc`**  
  Used to search active registered ParkMitra drivers once 3+ characters are typed (returns 20 rows per page).

- **`GET /admin/bookings/available-spaces?search=&page=1`**  
  Returns paged (20 rows per page) approved, available parking spaces with active slots:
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

- **`GET /admin/bookings/users/{userId}/vehicles?spaceId=&date=&startTime=&endTime=`**  
  Returns vehicles registered for the selected user. Once facility, date, and window are selected, passes optional `spaceId`, `date` (`yyyy-MM-dd`), `startTime` (`HH:mm:ss`), and `endTime` (`HH:mm:ss`) so conflicting vehicles return `"isBooked": true`:
  ```json
  [
    {
      "id": "veh_01",
      "vehicleType": "car",
      "brandModel": "Tata Nexon EV",
      "registrationNumber": "KA-01-MJ-5021",
      "isBooked": false
    }
  ]
  ```

- **`GET /admin/bookings/spaces/{spaceId}/bookable-slots?date=&startTime=&endTime=&vehicleType=car|bike`**  
  Returns active slots free during the requested window (`[{ "id": "...", "label": "B1-04", "vehicleType": "car" }]`).

- **`GET /admin/bookings/price-preview?spaceId=&date=&startTime=&endTime=&isFullDay=`**  
  Calculates server-authoritative tariff breakdown:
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

---

### 5.5. `POST /admin/bookings` & Razorpay Payment Sequence

Creates an admin-assisted booking for an existing ParkMitra user and settles payment via Razorpay Checkout:

1. **`POST /admin/bookings`**
   - **Request Body:**
     ```json
     {
       "userId": "usr_guid",
       "spaceId": "spt_01",
       "bookingDate": "2026-11-18",
       "startTime": "09:00:00",
       "endTime": "10:00:00",
       "isFullDay": false,
       "vehicleId": "veh_01",
       "slotId": "slt_01"
     }
     ```
   - **Response (200 OK):** `{ "success": true, "bookingId": "...", "paymentId": "...", "totalPayable": 94.16 }`
   - **Constraints:** `MIN_DURATION = 30`, `STEP_DURATION = 15`, `END_OF_DAY_MINUTES = 1439` (`23:59`), `LATEST_VALID_START = 1409` (`23:29`). All times are `"HH:mm:ss"`.
2. **`POST /admin/payments/create-order`**
   - **Request Body:** `{ "paymentId": "..." }`
   - **Response (200 OK):** `{ "success": true, "orderId": "order_...", "keyId": "rzp_test_...", "amountInPaise": 9416 }`
   - If `create-order` fails, the frontend calls `POST /admin/payments/mark-abandoned` with `{ "bookingId": "..." }`.
3. **Razorpay Checkout (`https://checkout.razorpay.com/v1/checkout.js`)**:
   - **On payment success**: `POST /admin/payments/verify` with `{ bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature }` $\to$ `{ "success": true, "message": "...", "errorCode": "..." }`.
   - **On payment failure**: `POST /admin/payments/mark-failed` with `{ "bookingId": "..." }`.
   - **On modal dismiss**: `POST /admin/payments/mark-abandoned` with `{ "bookingId": "..." }`.

---

### 5.6. `POST /admin/bookings/{id}/cancel`
Cancels an `upcoming` or `active` booking with an audit reason (no automatic refund is processed yet).

- **Request Body:**
  ```json
  {
    "reason": "Severe waterlogging at property."
  }
  ```
  *(Mandatory reason: 10–500 characters.)*
- **Response (200 OK):**
  ```json
  {
    "bookingId": "b1f2c3d4-1122-4a3b-9c8d-001122334455",
    "status": "cancelled",
    "refundStatus": "pending_manual_review",
    "message": "Booking cancelled"
  }
  ```
- **Error Responses:** `404 BOOKING_NOT_FOUND`, `409 BOOKING_NOT_CANCELLABLE`, `400 INVALID_INPUT`.

---

## 6. Parking Spaces & Verification Checklist Endpoints (`/admin/parking-spaces`, `/admin/verification-checklist`)

> **Implemented Endpoints**  
> Enforces `[AdminAuthorize]`. Fixed server-side page size of 20 rows (`limit: 20`). Client never passes `limit`.
> - **Spaces List / Cities / Detail / Availability**: `superadmin`, `admin`, `operations`, `fieldofficer`.
> - **Space Verification & Review (Approve / Reject)**: `superadmin`, `admin`, `fieldofficer` (`operations` is read-only / 403).
> - **Global Checklist Read (`GET`)**: `superadmin`, `admin`, `operations`, `fieldofficer`.
> - **Global Checklist Management (`POST create`, `PATCH update/{id}`)**: `superadmin`, `admin`, `operations` (`fieldofficer` is 403).

### 6.1. List Parking Spaces
**`GET /api/admin/parking-spaces`**

- **Query Parameters:**
  - `search` *(optional)*: Matches space name, address, city, host name, or `SP-` reference.
  - `status` *(optional)*: `pending` | `live` | `disabled` | `rejected`
  - `city` *(optional)*: City name filter.
  - `sortBy` *(default `createdAt`)*: `createdAt` | `title` | `host` | `city` | `price` | `status`
  - `sortOrder` *(default `desc`)*: `asc` | `desc`
  - `page` *(default `1`)*: 1-based page index.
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

### 6.2. Filtered Space Cities
**`GET /api/admin/parking-spaces/filtered-cities`**

- **Response (`200 OK`):**
  ```json
  {
    "cities": ["Bengaluru", "Delhi NCR", "Hyderabad", "Mumbai", "Pune"]
  }
  ```

### 6.3. Space Detail
**`GET /api/admin/parking-spaces/{id}`**

- **Response (`200 OK`):** Returns full `AdminSpaceDetail` including `description`, `lat`, `lng`, `timezone`, `features`, `imageUrls`, `hostEmail`, `hostPhoneVerified`, `reviewedByName`, `rejectionReason`, `reapplyCount`, `disabledReason`, `disabledAt`, `disabledByName`, `upcomingBookingsCount`, and `checklist` (`AdminSpaceChecklistEntry[]`).
- **Errors:** `404 SPACE_NOT_FOUND`.

### 6.4. Save Verification Checklist Progress
**`PUT /api/admin/parking-spaces/{id}/verification`** *(Roles: `superadmin`, `admin`, `fieldofficer`)*

- **Request Body:**
  ```json
  {
    "items": [
      {
        "itemId": "chk_01",
        "state": "verified",
        "remark": null
      },
      {
        "itemId": "chk_05",
        "state": "na",
        "remark": "Open courtyard lot without boom barrier"
      }
    ]
  }
  ```
- **Rules:** `state` is `"pending" | "verified" | "na"`. Setting `"na"` requires a non-empty `remark` (max 300 characters). Returns updated `AdminSpaceDetail`.
- **Errors:** `404 SPACE_NOT_FOUND`, `409 SPACE_NOT_PENDING`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 6.5. Review Space (Approve or Reject)
**`POST /api/admin/parking-spaces/{id}/review`** *(Roles: `superadmin`, `admin`, `fieldofficer`)*

- **Request Body:**
  - Approve: `{ "action": "approve" }` (all active mandatory items must be `verified`).
  - Reject: `{ "action": "reject", "reason": "Clear 10–500 character reason" }`.
- **Response (`200 OK`):** Updated `AdminSpaceDetail`.
- **Errors:** `404 SPACE_NOT_FOUND`, `409 SPACE_NOT_PENDING`, `400 MANDATORY_ITEMS_PENDING`, `400 INVALID_ACTION`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 6.6. Toggle Space Availability (Disable / Enable)
**`POST /api/admin/parking-spaces/{id}/availability`** *(Roles: `superadmin`, `admin`, `operations`, `fieldofficer`)*

- **Request Body:**
  - Disable: `{ "available": false, "reason": "10–500 character internal staff reason" }`
  - Enable: `{ "available": true }`
- **Response (`200 OK`):** Updated `AdminSpaceDetail`.
- **Errors:** `404 SPACE_NOT_FOUND`, `409 SPACE_NOT_APPROVED`, `400 INVALID_INPUT`.

### 6.7. Global Verification Checklist
- **`GET /api/admin/verification-checklist`** *(Roles: `superadmin`, `admin`, `operations`, `fieldofficer`)* — Returns `AdminChecklistItem[]` ordered by `order`.
- **`POST /api/admin/verification-checklist/create`** *(Roles: `superadmin`, `admin`, `operations`)* — Body: `{ "label", "description?", "category", "mandatory" }`. `label` 3–200 chars, `description` max 500 chars.
- **`PATCH /api/admin/verification-checklist/update/{id}`** *(Roles: `superadmin`, `admin`, `operations`)* — Body: `{ "description?", "mandatory?", "active?" }` (`label` cannot be renamed). Returns updated `AdminChecklistItem`. Errors: `404 ITEM_NOT_FOUND`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 6.8. Space Reviews (Read-Only)
**`GET /api/admin/reviews/{id}?page=1`** *(Roles: `superadmin`, `admin`, `operations`, `fieldofficer`)*

- **Query Parameters:**
  - `page` *(default `1`)*: 1-based page index. *(Server fixes `limit` at `20`; client never passes `limit`.)*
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
- **Errors:**
  - `401 Unauthorized`: Empty body.
  - `403 Forbidden`: `FORBIDDEN_ROLE` or `NOT_AN_ADMIN` (*"You don't have permission to view reviews"*).
  - `404 Not Found`: `SPACE_NOT_FOUND` (*"This parking space no longer exists"*).

---

## 7. Promotional Banners Endpoints (`/admin/banners`)

> **Implemented Endpoints**  
> Enforces `[AdminAuthorize]`. Allowed roles: `superadmin`, `admin`, `operations` (all other roles receive `403 FORBIDDEN_ROLE`). Fixed server-side page size of 20 rows (`limit: 20`). Client never passes `limit`.
> - **Banners are never deleted**: Past or unwanted banners are hidden via `PATCH /status` or expire automatically when `endDate` passes.
> - **Timezone rule**: `startDate`, `endDate`, `createdAt`, and `updatedAt` are stored/returned as UTC ISO-8601 timestamps; the portal collects and displays schedule windows in IST (`Asia/Kolkata`, `UTC+05:30`).
> - **Expired immutability**: Expired banners (`status: "expired"`) cannot be edited or toggled via `PUT` or `PATCH /status` (returns `409 BANNER_EXPIRED`). Admins inspect them read-only or duplicate them into a new banner.
> - **Customer caching note**: Customer-facing home carousel caches active banners for up to ~3 minutes.

### 7.1. List Banners
**`GET /api/admin/banners`**

- **Query Parameters:**
  - `search` *(optional)*: Matches banner `title` or `linkUrl`.
  - `status` *(optional)*: `all` | `live` | `scheduled` | `hidden` | `expired` (omit for `all`).
  - `sortBy` *(default `createdAt`)*: `createdAt` | `title` | `type` | `order` | `startDate` | `endDate` | `status`
  - `sortOrder` *(default `desc`)*: `asc` | `desc`
  - `page` *(default `1`)*: 1-based page index.
- **Response (`200 OK`):**
  ```json
  {
    "data": [
      {
        "id": "bnr_01",
        "title": "Monsoon EV Supercharge Pass - Flat 20% Off",
        "bannerType": "offer",
        "altText": "20 percent off monthly EV charging subscriptions",
        "imageUrl": "https://cdn.parkmitra.co.in/banners/monsoon-ev.jpg",
        "linkUrl": "/search?tag=ev",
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
    "counts": {
      "all": 8,
      "live": 3,
      "scheduled": 2,
      "hidden": 2,
      "expired": 1
    },
    "page": 1,
    "limit": 20,
    "total": 8,
    "totalPages": 1
  }
  ```
  *Note: `counts` reflects global banner counts per lifecycle state across the table, unaffected by the `status` filter.*

### 7.2. Create Banner
**`POST /api/admin/banners/create`**

- **Request Body:**
  ```json
  {
    "title": "Monsoon EV Supercharge Pass - Flat 20% Off",
    "bannerType": "offer",
    "altText": "20 percent off monthly EV charging subscriptions",
    "imageUrl": "https://cdn.parkmitra.co.in/banners/monsoon-ev.jpg",
    "linkUrl": "/search?tag=ev",
    "displayOrder": 1,
    "isActive": true,
    "startDate": "2026-12-01T03:30:00Z",
    "endDate": "2026-12-31T18:29:00Z"
  }
  ```
  - `bannerType`: `"offer"` | `"announcement"` | `"maintenance"`.
  - For `"offer"` and `"announcement"`: `imageUrl` (https URL) and `altText` (3–200 chars) are required.
  - For `"maintenance"`: `imageUrl` and `altText` are `null`.
  - `linkUrl`: optional internal path starting with `/` (not `//`) or `https://` URL.
  - `startDate`: optional UTC ISO-8601 timestamp (omit to default to immediate start on creation); `endDate` is mandatory and must be in the future and after `startDate`.
- **Response (`200 OK` / `201 Created`):** Full `AdminBanner` object.
- **Errors:** `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 7.3. Update Banner
**`PUT /api/admin/banners/{id}`**

- **Request Body:** Same payload schema as `POST /api/admin/banners`.
- **Response (`200 OK`):** Updated `AdminBanner` object.
- **Errors:** `404 BANNER_NOT_FOUND`, `409 BANNER_EXPIRED`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

### 7.4. Show / Hide Banner
**`PATCH /api/admin/banners/{id}/status`**

- **Request Body:**
  ```json
  {
    "isActive": false
  }
  ```
- **Response (`200 OK`):** Updated `AdminBanner` object.
- **Errors:** `404 BANNER_NOT_FOUND`, `409 BANNER_EXPIRED`, `400 INVALID_INPUT`, `403 FORBIDDEN_ROLE`.

*(Note: `POST /api/admin/banners/upload-image` for multipart image uploads is planned and currently gated behind `BANNER_UPLOAD_ENABLED = false` on the frontend.)*

---

## 8. Operations Overview Endpoint (`/admin/dashboard`)

> **Implemented Endpoint**  
> Enforces `[AdminAuthorize]`. Returns role-scoped overview metrics for the selected IST (`Asia/Kolkata`) calendar month.
> - **Sections-by-role rule**:
>   - `revenue`: populated for `superadmin`, `admin`, and `finance`; `null` for other roles.
>   - `operations`: populated for `superadmin`, `admin`, and `operations`; `null` for other roles.
>   - `verification`: populated for `superadmin`, `admin`, `operations`, and `fieldofficer`; `null` for other roles.
>   - When all three sections are `null` (e.g., `moderator`, `support`), the overview displays `"There is nothing to show on the overview for your role yet."`.
> - **Revenue definitions**:
>   - `gbv`: Total paid by customers in the selected IST month (all verified customer payments in that IST calendar month, including fees and taxes). Bookings cancelled later are not deducted until refunds are processed.
>   - `platformCommission`: Host commission stored on each paid payment in that IST month.
>   - `previousMonthGbv` and `gbvGrowthPercent`: Month-over-month comparison against the previous IST month (`gbvGrowthPercent` is `null` when previous month has no baseline data).
> - **Wall-clock & IST formatting**: `operations.parkedNow[].bookingDate` and `endTime` are parking-space wall-clock strings displayed verbatim (`HH:mm`). `generatedAt` and `verification.pendingSpaces[].createdAt` are UTC ISO-8601 timestamps formatted in IST (`Asia/Kolkata`).

### 8.1. Get Dashboard Overview
**`GET /api/admin/dashboard`**

- **Query Parameters:**
  - `month` *(optional)*: `"yyyy-MM"` in IST (`Asia/Kolkata`). Omit for the current IST month. Client restricts selection to the current IST month and previous 11 months.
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
          "title": "Koramangala 4th Block EV Lot",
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
- **Errors:**
  - `401 Unauthorized`: Empty body.
  - `400 Bad Request`: `INVALID_INPUT` (invalid `month` format or value).
  - `403 Forbidden`: `FORBIDDEN_ROLE` or `NOT_AN_ADMIN` (*"You don't have permission to view the overview"*).

---

## 9. Settings & Team Governance Endpoints (`/admin/settings`)

> **Implemented Endpoints**  
> Enforces `[AdminAuthorize]` via the `admin_access_token` cookie. All paged endpoints fix `limit: 20` on the server (the client never sends `limit`).
> - **Tab visibility & endpoint RBAC**:
>   - **Pricing & Commission (`pricing`)**: `superadmin`, `admin`, `finance`
>   - **Company & Invoices (`company`)**: `superadmin`, `admin`, `finance`
>   - **Admin Team & Roles (`team`)**: View for `superadmin`, `admin` (`admin` is read-only); changes (`PUT /role`, `DELETE`) restricted to `superadmin` only
>   - **My Profile & Security (`profile`)**: Every authenticated admin role

### 9.1. Pricing & Commission Rules

- **`GET /api/admin/settings/pricing`** *(Roles: `superadmin`, `admin`, `finance`)*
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
  - **Errors:** `409 PRICING_NOT_CONFIGURED` (pricing rules seed has not been run on the server), `403 FORBIDDEN_ROLE`.

- **`PUT /api/admin/settings/pricing`** *(Roles: `superadmin`, `admin`, `finance`)*
  - **Request Body:** `{ "hostCommissionPercent", "serviceFeeEnabled", "serviceFeePercent", "gstEnabled", "gstPercent", "reason" }` (`0–100` with max 2 decimals; `reason` mandatory 10–500 characters).
  - **Response (`200 OK`):** Same shape as `GET /admin/settings/pricing`.
  - **Errors:** `400 INVALID_INPUT`, `400 NO_CHANGES`, `403 FORBIDDEN_ROLE`, `409 PRICING_NOT_CONFIGURED`.

- **`GET /api/admin/settings/pricing/history?page=1`** *(Roles: `superadmin`, `admin`, `finance`)*
  ```json
  {
    "data": [
      {
        "id": "prs_03",
        "version": "s3",
        "values": {
          "hostCommissionPercent": 16,
          "serviceFeeEnabled": true,
          "serviceFeePercent": 5,
          "gstEnabled": true,
          "gstPercent": 18
        },
        "previous": {
          "hostCommissionPercent": 15,
          "serviceFeeEnabled": true,
          "serviceFeePercent": 5,
          "gstEnabled": true,
          "gstPercent": 18
        },
        "reason": "Updated standard host commission for Q4",
        "changedBy": "usr_admin_01",
        "changedByName": "Kunal Verma",
        "changedAt": "2026-12-01T10:30:00Z"
      },
      {
        "id": "prs_01",
        "version": "s1",
        "values": {
          "hostCommissionPercent": 15,
          "serviceFeeEnabled": true,
          "serviceFeePercent": 5,
          "gstEnabled": true,
          "gstPercent": 18
        },
        "previous": null,
        "reason": "Initial pricing seed",
        "changedBy": null,
        "changedByName": null,
        "changedAt": "2026-11-01T00:00:00Z"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 2,
    "totalPages": 1
  }
  ```
  *Note: `previous` is `null` on the initial recorded history entry (displayed as "Initial values"), and `changedBy` / `changedByName` may be `null` for system-seeded entries (displayed as "System").*

### 9.2. Company & Invoice Details + Locations

- **`GET /api/admin/settings/company`** *(Roles: `superadmin`, `admin`, `finance`)*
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
- **`PUT /api/admin/settings/company`** *(Roles: `superadmin`, `admin`, `finance`)*
  - **Request Body:** `{ "legalName", "cin", "gstin", "address", "state", "city", "pincode", "supportEmail", "supportPhone", "website" }` (`website` optional `https://` URL or `null`; CIN 21 chars; GSTIN 15 chars; PIN 6 digits not starting with `0`; phone 8–18 digits).
  - **Response (`200 OK`):** Same shape as `GET /admin/settings/company`.
  - **Errors:** `400 INVALID_INPUT`, `400 NO_CHANGES`, `403 FORBIDDEN_ROLE`.
- **`GET /api/admin/settings/locations/states`** *(Roles: `superadmin`, `admin`, `finance`)* — Returns `string[]`.
- **`GET /api/admin/settings/locations/cities?state=Karnataka`** *(Roles: `superadmin`, `admin`, `finance`)* — Returns `string[]`.

### 9.3. Admin Team & Roles

- **`GET /api/admin/settings/team?page=1`** *(Roles: `superadmin`, `admin`)*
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
- **`PUT /api/admin/settings/team/{userId}/role`** *(Roles: `superadmin` only)* — Body `{ "role" }` $\to$ `{ "success": true }`. Used both to assign an admin role to an existing ParkMitra user (found via `GET /admin/users?search=&statuses=active&page=1`) and to change an admin's role.
- **`DELETE /api/admin/settings/team/{userId}`** *(Roles: `superadmin` only)* — Removes administrative access $\to$ `{ "success": true }`.
- **Errors:** `403 FORBIDDEN_ROLE`, `403 SUPER_ADMIN_PROTECTED`, `403 CANNOT_CHANGE_OWN_ROLE`, `400 USER_BLOCKED`, `404 USER_NOT_FOUND`, `400 INVALID_INPUT`.

### 9.4. My Profile & Security

- **`GET /api/admin/settings/profile`** *(Roles: all authenticated admin roles)*
  ```json
  {
    "userId": "usr_admin_01",
    "fullName": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "mobileNumber": "+91 98765 00001",
    "phoneVerified": true,
    "role": "superadmin"
  }
  ```
- **`PUT /api/admin/settings/profile`** *(Roles: all admin roles)* — Body `{ "fullName" }` (2–100 chars) $\to$ returns same shape as `GET /admin/settings/profile`.
- **`POST /api/admin/settings/profile/change-password`** *(Roles: all admin roles)* — Body `{ "currentPassword", "newPassword" }` (new password 8–72 characters with at least one letter and one number) $\to$ `{ "success": true }`.
- **Errors:** `400 INVALID_INPUT`, `400 NO_CHANGES`, `400 INVALID_CURRENT_PASSWORD`, `400/500 PASSWORD_UPDATE_FAILED`.

---

## 10. Error Codes Reference Table

| Error Code | HTTP Status | Meaning / Trigger Condition |
| :--- | :---: | :--- |
| `UNAUTHORIZED` | `401` | Session cookie is missing, invalid, or expired (empty body response). |
| `NOT_AN_ADMIN` | `403` | User account is not active or has no administrative role in `user_roles`. |
| `FORBIDDEN_ROLE` | `403` | Administrative role does not have permission for the endpoint, or non-superadmin attempted to modify an admin account or team role. |
| `CANNOT_BLOCK_SELF` | `403` | An administrator attempted to suspend their own account. |
| `CANNOT_CHANGE_OWN_ROLE` | `403` | A Super Admin attempted to modify their own administrative role. |
| `SUPER_ADMIN_PROTECTED` | `403` | Attempted to block, reassign, or revoke the permanent Super Admin root account. |
| `USER_NOT_FOUND` | `404` | Specified user GUID does not exist in the database. |
| `USER_BLOCKED` | `400` | Selected user account is blocked and cannot create bookings or be assigned an admin role. |
| `SPACE_NOT_FOUND` | `404` | Specified parking space does not exist. |
| `ITEM_NOT_FOUND` | `404` | Specified verification checklist item does not exist. |
| `SPACE_NOT_PENDING` | `409` | Verification or review attempted on a space that is no longer pending review. |
| `SPACE_NOT_APPROVED` | `409` | Availability toggle attempted on a space that is neither live nor disabled. |
| `MANDATORY_ITEMS_PENDING` | `400` | Approval attempted before all active mandatory checklist items are marked verified. |
| `INVALID_ACTION` | `400` | Invalid review action provided (must be `approve` or `reject`). |
| `SPACE_NOT_AVAILABLE` | `400` | Parking space is not approved/live or has no active slots. |
| `SPACE_OWNED_BY_USER` | `400` | Host cannot book their own parking space. |
| `VEHICLE_NOT_FOUND` | `404` | Selected vehicle was not found for the user. |
| `VEHICLE_TYPE_NOT_SUPPORTED` | `400` | Vehicle type is not supported by the selected parking space. |
| `INVALID_DURATION` | `400` | Duration is below 30 minutes or extends past `23:59`. |
| `PAST_TIME_NOT_ALLOWED` | `400` | Start date/time is in the past in the facility's timezone. |
| `SLOT_REQUIRED` | `400` | No slot ID provided on booking creation. |
| `SLOT_INVALID` | `400` | Slot does not belong to the facility or does not match vehicle type. |
| `VEHICLE_CONFLICT` | `409` | Vehicle already has an overlapping booking in the requested time window. |
| `SLOT_CONFLICT` | `409` | Parking slot was booked by another reservation in the same window. |
| `BOOKING_FAILED` | `400`/`500` | Booking creation failed due to validation or processing error. |
| `BOOKING_NOT_FOUND` | `404` | Specified booking ID does not exist in the database. |
| `BOOKING_NOT_CANCELLABLE` | `409` | Booking has already ended or is already cancelled. |
| `BANNER_NOT_FOUND` | `404` | Specified promotional banner ID no longer exists. |
| `BANNER_EXPIRED` | `409` | Attempted to edit or toggle visibility of an expired banner. |
| `INVALID_INPUT` | `400` | Malformed request body, invalid dates, invalid tax/CIN/GSTIN fields, or invalid reason length. |
| `NO_CHANGES` | `400` | Submitted update matches existing stored settings or profile values. |
| `PRICING_NOT_CONFIGURED` | `409` | Pricing rules have not been configured/seeded on the server yet. |
| `INVALID_CURRENT_PASSWORD` | `400` | Provided current password does not match the administrator account. |
| `PASSWORD_UPDATE_FAILED` | `400`/`500` | Password update was rejected by the identity provider. |

---

## 11. Planned Modules (Draft Shapes, Not Implemented)

> **Implementation Note**:  
> All endpoints below remain mocked in the frontend via simulated latency services (while Auth, Overview Dashboard, User Directory, User Bookings read/create/cancel, Parking Spaces list/detail/verification/review/availability/checklist/reviews, Promotional Banners list/create/edit/show-hide, and Settings pricing/company/team/profile are integrated). When remaining endpoints are developed, they will enforce `[AdminAuthorize]` with the roles specified below.

### 11.1. Bookings Reschedule Actions (`/api/AdminBookings`, Planned)
*Planned Roles: `superadmin`, `admin`, `operations`*  
*Note: Read, create, Razorpay payment, and cancel endpoints under `/admin/bookings` are implemented in Section 5. Reschedule remains planned.*

#### `POST /api/AdminBookings/{id}/Reschedule/Preview`
Calculates delta for customer rescheduling. If delta $> 0$, returns `409 PAYMENT_REQUIRED_NOT_SUPPORTED`.

---

### 11.2. Admin-Created Parking Spaces (`/api/admin/parking-spaces`, Planned)
*Planned Roles: `superadmin`, `operations`*  
*Note: List, detail, verification, review, availability, checklist, and reviews endpoints are implemented in Section 6. Creating a new space on behalf of a host remains planned.*

---

### 11.3. Revenue & Settlement (`/api/AdminRevenue`)
*Planned Roles: `superadmin`, `finance`*

#### `GET /api/AdminRevenue/MonthlyStatement?period=2026-11`
Returns aggregated Gross Booking Value (GBV), commission fee revenue, 18% GST collected, and host net payable.

#### `POST /api/AdminRevenue/DisburseBatch`
Payload: `{ "payoutIds": ["pay_001", "pay_002"] }`.

---

### 11.4. Banner Image Upload (`/api/admin/banners/upload-image`, Planned)
*Planned Roles: `superadmin`, `admin`, `operations`*  
*Note: Banner list, create, update, and status toggling are implemented in Section 7. Multipart image file upload (`POST /api/admin/banners/upload-image`) is planned and gated behind `BANNER_UPLOAD_ENABLED = false` until storage is wired.*

# ParkMitra Admin REST API Contract

> **Specification & Interface Reference**  
> Companion API contract for the ParkMitra Admin Portal. All backend services comply with these standard HTTP endpoints, query parameters, request payloads, and JSON response envelopes.

---

## 1. Global Conventions

### 1.1. Base URL
```
https://api.parkmitra.co.in/api/v1
```
Environment configurable via `VITE_API_BASE_URL`.

### 1.2. Cookie-Based Authentication
Authentication uses an **HttpOnly, Secure cookie** named `admin_access_token` (matching ParkMitra's secure session architecture).
- The browser automatically attaches this cookie on all requests via `withCredentials: true`.
- The frontend never reads, manipulates, or stores the token in local storage or session storage.
- Authorization header (`Bearer <token>`) is **not** used.
- A `401 Unauthorized` response indicates an expired or missing session, triggering the frontend to clear session state and redirect to `/login`.
- When the cookie expires, the user must re-authenticate. There is no refresh token mechanism.

### 1.3. Standard Response Envelopes

#### Success Envelope
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { }
}
```

#### Standard Paginated Envelope
```json
{
  "data": [ ],
  "page": 1,
  "limit": 10,
  "total": 45,
  "totalPages": 5
}
```

#### Error Envelope
```json
{
  "success": false,
  "error": "FORBIDDEN_ROLE",
  "message": "Your assigned administrative role does not have permission to access this resource."
}
```

---

## 2. Authentication, Access Control & Admin Profile

> **Super Admin Provisioning Notice**:  
> The Super Admin role is assigned directly in the database. No API endpoint can create, assign, change, transfer, or remove it.

### 2.1. Role-Permission Matrix
The portal enforces strict server-side Role-Based Access Control (RBAC). Non-admin users (`role: null`) receive `403 NOT_AN_ADMIN` on operational endpoints. Admins attempting to access unauthorized modules receive `403 FORBIDDEN_ROLE`.

| Endpoint Group | Super Admin (`super_admin`) | Operations (`operations`) | Field Officer (`field_officer`) | Finance (`finance`) | Non-Admin (`role: null`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`/admin/auth/*`** (`login`, `me`, `logout`) | ✅ Full Access | ✅ Full Access | ✅ Full Access | ✅ Full Access | ✅ Allowed (`me` returns `role: null`) |
| **`/admin/dashboard`** | ✅ Full Access | ✅ Full Access | ✅ Full Access | ✅ Full Access | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/bookings`** (List, Details, New Booking) | ✅ Full Access | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/bookings/preview-reschedule`** & Cancel | ✅ Full Access | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/spots`** (Inventory, Live Toggle, Create Space) | ✅ Full Access | ✅ Full Access | ✅ View Only (Cannot create) | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/spots/:id/verify`** & Checklist | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/users`** (Directory, Block/Unblock) | ✅ Full Access | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/banners`** (Campaigns, Upload, Order) | ✅ Full Access | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/revenue/*`** (Stats, Payouts, Disburse) | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ✅ Full Access | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/audit-logs`** | ✅ Full Access | ✅ View Only | ❌ `403 FORBIDDEN_ROLE` | ✅ View Only | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/settings/pricing`** & Commission | ✅ Full Access | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/settings/company`** | ✅ Full Access | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ✅ Full Access | ❌ `403 NOT_AN_ADMIN` |
| **`/admin/team`** (Assign/Modify/Revoke Roles) | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |
| **Design System Token Audit** | ✅ Full Access | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 FORBIDDEN_ROLE` | ❌ `403 NOT_AN_ADMIN` |

---

### 2.2. `POST /admin/auth/login`
Authenticates any active ParkMitra user. Sets the `admin_access_token` HttpOnly cookie.
- If the user exists and has an assigned administrative role, `admin.role` returns `"super_admin" | "operations" | "field_officer" | "finance"`.
- If the user exists but has no admin role assigned in the database, `admin.role` returns `null`. The client renders the Unauthorized view with a Logout button.
- If the user account is blocked, returns `403 ACCOUNT_BLOCKED`.
- If the user is not found, returns `404 USER_NOT_FOUND`.

**Request Body:**
```json
{
  "email": "admin@parkmitra.in",
  "password": "SecurePassword123!"
}
```

**Response (200 OK - Admin User):**
```json
{
  "admin": {
    "id": "ADM-001",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "phone": "+91 98765 00001",
    "status": "active",
    "lastLoginAt": "2026-11-01T10:30:00Z",
    "createdAt": "2024-01-15T09:00:00Z"
  }
}
```

**Response (200 OK - Non-Admin Active User):**
```json
{
  "admin": {
    "id": "USR-IN-001",
    "name": "Aarav Patel",
    "email": "aarav.patel@gmail.com",
    "role": null,
    "title": "ParkMitra Driver",
    "phone": "+91 98765 43210",
    "status": "active",
    "lastLoginAt": "2026-11-06T12:00:00Z",
    "createdAt": "2025-04-12T00:00:00Z"
  }
}
```

**Headers:**
```
Set-Cookie: admin_access_token=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/
```

---

### 2.3. `POST /admin/auth/logout`
Terminates current session and clears the `admin_access_token` cookie.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

**Headers:**
```
Set-Cookie: admin_access_token=; Max-Age=0; HttpOnly; Secure; SameSite=Lax; Path=/
```

---

### 2.4. `GET /admin/auth/me`
Reads the `admin_access_token` cookie and returns the active authenticated admin profile. Called on application startup.
- **No Session (401)**: Returns `401 UNAUTHORIZED`. The frontend redirects to `/login`.
- **Session with `role: null`**: Returns user profile with `role: null`. The frontend shows the Unauthorized view ("You don't have access to the admin portal") with a Logout button.
- **Session with valid admin role**: Returns profile with assigned role. The frontend loads the admin workspace.

**Response (200 OK):**
```json
{
  "admin": {
    "id": "ADM-001",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "phone": "+91 98765 00001",
    "status": "active",
    "lastLoginAt": "2026-11-01T10:30:00Z",
    "createdAt": "2024-01-15T09:00:00Z"
  }
}
```

**Error Response (401 Unauthorized):**
```json
{
  "success": false,
  "error": "UNAUTHORIZED",
  "message": "Authentication required. Please sign in to the operations console."
}
```

---

### 2.5. `GET /admin/profile`
Fetches current admin personal profile information.

**Response (200 OK):**
```json
{
  "admin": {
    "id": "ADM-001",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "phone": "+91 98765 00001",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "status": "active"
  }
}
```

---

### 2.6. `PATCH /admin/profile`
Updates current admin personal profile details.

**Request Body:**
```json
{
  "name": "Kunal Verma",
  "email": "admin@parkmitra.in",
  "phone": "+91 98765 00001"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "admin": {
    "id": "ADM-001",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "phone": "+91 98765 00001",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "status": "active"
  }
}
```

---

### 2.7. `POST /admin/profile/change-password`
Updates current administrator's credentials. Minimum 8 characters.

**Request Body:**
```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewSecurePassword2026!",
  "confirmPassword": "NewSecurePassword2026!"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Password updated successfully"
}
```

---

## 3. Users Management (Drivers & Hosts)

### 3.1. `GET /admin/users`
Advanced multi-criteria filtering, search, sorting, and pagination across all registered ParkMitra drivers and parking hosts.

**Query Parameters:**
- `page` (integer, default: 1)
- `limit` (integer, default: 10)
- `search` (string, case-insensitive match on name, email, mobile phone, and user ID)
- `roles` (string array: `driver`, `host`, `both`)
- `statuses` (string array: `active`, `blocked`, `pending`)
- `cities` (string array)
- `kyc` (`any` | `verified` | `unverified`)
- `hasSpots` (`any` | `yes` | `no`)
- `minBookings` (integer)
- `maxBookings` (integer)
- `sortBy` (`name` | `joinedDate` | `totalBookings` | `city` | `status`)
- `sortOrder` (`asc` | `desc`)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "USR-IN-001",
      "name": "Aarav Patel",
      "email": "aarav.patel@gmail.com",
      "mobile": "+91 98765 43210",
      "role": "driver",
      "city": "Bengaluru",
      "status": "active",
      "joinedDate": "2025-04-12",
      "totalBookings": 34,
      "totalSpotsOwned": 0,
      "rating": 4.9,
      "kycVerified": true
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

---

### 3.2. `GET /admin/users/:id`
Retrieves comprehensive details for a specific driver or host, including vehicles and owned parking hubs.

**Response (200 OK):**
```json
{
  "id": "USR-IN-001",
  "name": "Aarav Patel",
  "email": "aarav.patel@gmail.com",
  "mobile": "+91 98765 43210",
  "role": "driver",
  "city": "Bengaluru",
  "status": "active",
  "joinedDate": "2025-04-12",
  "totalBookings": 34,
  "rating": 4.9,
  "kycVerified": true,
  "vehicles": [
    {
      "id": "VEH-001-1",
      "plate": "KA 01 AB 1234",
      "name": "Hyundai Creta 1.5 SX",
      "category": "4_wheeler"
    }
  ]
}
```

---

### 3.3. `PATCH /admin/users/:id/status`
Updates account status (`active` or `blocked`). Blocking requires a mandatory explanation for compliance audit trails.

**Request Body:**
```json
{
  "status": "blocked",
  "reason": "Repeated unauthorized bay overstay disputes reported by multiple host facilities."
}
```

**Response (200 OK):**
```json
{
  "id": "USR-IN-001",
  "status": "blocked",
  "blockReason": "Repeated unauthorized bay overstay disputes reported by multiple host facilities.",
  "blockedAt": "2026-11-06T12:00:00Z",
  "blockedBy": "Rohit Kulkarni"
}
```

---

## 4. Platform Settings & Administration

### 4.1. `GET /admin/settings/pricing`
Retrieves platform pricing configuration: platform commission percentage and GST percentage.

**Response (200 OK):**
```json
{
  "defaultCommissionPercent": 15.00,
  "gstPercent": 18.00
}
```

---

### 4.2. `PUT /admin/settings/pricing`
Updates default platform commission rate (0–100, up to 2 decimal places) and GST percentage. Commission updates apply strictly to new bookings created after the update; existing bookings maintain their snapshot rate.

**Request Body:**
```json
{
  "defaultCommissionPercent": 12.50,
  "gstPercent": 18.00
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "defaultCommissionPercent": 12.50,
    "gstPercent": 18.00
  }
}
```

---

### 4.3. `GET /admin/settings/commission-history`
Returns chronological audit trail of all platform commission rate changes.

**Response (200 OK):**
```json
[
  {
    "id": "COM-HIST-01",
    "oldValue": 15.00,
    "newValue": 12.50,
    "changedBy": "Kunal Verma (Super Admin)",
    "timestamp": "2026-11-06T10:00:00Z",
    "reason": "Festive season promotional incentive for onboarding commercial mall basement hubs"
  }
]
```

---

### 4.4. `GET /admin/settings/company`
Retrieves legal entity details displayed on driver tax invoices and monthly host settlement statements.

**Response (200 OK):**
```json
{
  "legalName": "ParkMitra Urban Mobility Private Limited",
  "cin": "U63090KA2024PTC184920",
  "gstin": "29AAACP1234M1Z5",
  "address": "Suite 401, Salarpuria Towers, Indiranagar",
  "city": "Bengaluru",
  "state": "Karnataka",
  "pincode": "560038",
  "supportEmail": "help@parkmitra.in",
  "supportPhone": "+91 80 4912 3456",
  "website": "https://dev.parkmitra.co.in"
}
```

---

### 4.5. `PUT /admin/settings/company`
Updates company details. Pincode must be 6 numeric digits; state and city must match standardized Indian geography.

**Request Body:**
```json
{
  "legalName": "ParkMitra Urban Mobility Private Limited",
  "cin": "U63090KA2024PTC184920",
  "gstin": "29AAACP1234M1Z5",
  "address": "Suite 401, Salarpuria Towers, Indiranagar",
  "city": "Bengaluru",
  "state": "Karnataka",
  "pincode": "560038",
  "supportEmail": "help@parkmitra.in",
  "supportPhone": "+91 80 4912 3456",
  "website": "https://dev.parkmitra.co.in"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Company details updated successfully"
}
```

---

### 4.6. `GET /admin/team`
Retrieves administrative roster. The Super Admin row contains permanent root authority (`role: "super_admin"`).

**Response (200 OK):**
```json
[
  {
    "id": "ADM-001",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "phone": "+91 98765 00001",
    "status": "active",
    "lastLoginAt": "2026-11-01T10:30:00Z",
    "createdAt": "2024-01-15T09:00:00Z"
  },
  {
    "id": "ADM-002",
    "name": "Rohit Kulkarni",
    "email": "rohit.ops@parkmitra.in",
    "role": "operations",
    "title": "Lead Operations Manager",
    "phone": "+91 98765 00002",
    "status": "active",
    "lastLoginAt": "2026-11-01T08:15:00Z",
    "createdAt": "2024-03-10T10:00:00Z"
  }
]
```

---

### 4.7. `POST /admin/team`
Assigns an operational admin role (`operations`, `field_officer`, `finance`) to an existing registered ParkMitra user.
- Assigning `role: "super_admin"` is forbidden and returns `403 SUPER_ADMIN_PROTECTED`.

**Request Body:**
```json
{
  "userId": "USR-IN-001",
  "role": "operations"
}
```

**Response (201 Created):**
```json
{
  "id": "USR-IN-001",
  "name": "Aarav Patel",
  "email": "aarav.patel@gmail.com",
  "role": "operations",
  "title": "Operations Lead",
  "status": "active",
  "createdAt": "2026-11-06T12:00:00Z"
}
```

**Error Response (403 Forbidden):**
```json
{
  "success": false,
  "error": "SUPER_ADMIN_PROTECTED",
  "message": "Super Admin role is assigned directly in the database. No API endpoint can create, assign, change, transfer, or remove it."
}
```

---

### 4.8. `PATCH /admin/team/:userId`
Updates an admin user's assigned role (`operations`, `field_officer`, `finance`).
- Modifying the Super Admin row is forbidden and returns `403 SUPER_ADMIN_PROTECTED`.

**Request Body:**
```json
{
  "role": "finance"
}
```

**Response (200 OK):**
```json
{
  "id": "ADM-002",
  "role": "finance",
  "status": "active"
}
```

**Error Response (403 Forbidden):**
```json
{
  "success": false,
  "error": "SUPER_ADMIN_PROTECTED",
  "message": "Super Administrator root account cannot be modified via API."
}
```

---

### 4.9. `DELETE /admin/team/:userId`
Revokes an administrative staff assignment.
- Deleting or revoking the Super Admin account is forbidden and returns `403 SUPER_ADMIN_PROTECTED`.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Administrative privileges revoked successfully."
}
```

**Error Response (403 Forbidden):**
```json
{
  "success": false,
  "error": "SUPER_ADMIN_PROTECTED",
  "message": "Super Administrator root account cannot be removed via API."
}
```

---

## 5. Operations & Bookings Endpoints

### 5.1. `GET /admin/bookings`
Retrieves bookings list with filtering by search, computed status (`upcoming`, `active`, `completed`, `cancelled`), city, and spotId. Status is dynamically derived on every fetch based on the parking space's timezone.

**Query Parameters:**
- `page` (integer, default: 1)
- `limit` (integer, default: 10)
- `search` (string, matches booking ID, customer name, mobile phone, vehicle plate, spot title, and slot number)
- `status` (`all` | `upcoming` | `active` | `completed` | `cancelled`)
- `city` (string, optional)
- `spotId` (string, optional)
- `paymentMethod` (string, optional)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "BK-2026-9801",
      "spotId": "SPT-BLR-01",
      "spotTitle": "Nexus Mall Adjacent Basement Park",
      "spotArea": "Koramangala",
      "spotCity": "Bengaluru",
      "customerName": "Aarav Patel",
      "customerPhone": "+91 98765 43210",
      "customerEmail": "aarav.patel@gmail.com",
      "vehicleNumber": "KA 01 AB 1234",
      "vehicleModel": "Hyundai Creta",
      "vehicleType": "4_wheeler",
      "slotNumber": "A-01",
      "startTime": "2026-11-06T09:00:00.000Z",
      "endTime": "2026-11-06T12:00:00.000Z",
      "bookingType": "hourly",
      "baseAmount": 150,
      "taxAmount": 4,
      "platformFee": 23,
      "hostEarnings": 127,
      "totalAmount": 154,
      "paymentMethod": "demo",
      "paymentStatus": "paid",
      "paymentReference": "DEMO-1730894400000",
      "status": "active",
      "createdAt": "2026-11-06T08:30:00.000Z"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

---

### 5.2. `GET /admin/bookings/:id`
Retrieves read-only details of a booking reservation.

**Response (200 OK):**
```json
{
  "id": "BK-2026-9801",
  "spotId": "SPT-BLR-01",
  "spotTitle": "Nexus Mall Adjacent Basement Park",
  "spotArea": "Koramangala",
  "spotCity": "Bengaluru",
  "customerName": "Aarav Patel",
  "customerPhone": "+91 98765 43210",
  "customerEmail": "aarav.patel@gmail.com",
  "vehicleNumber": "KA 01 AB 1234",
  "vehicleModel": "Hyundai Creta",
  "vehicleType": "4_wheeler",
  "slotNumber": "A-01",
  "startTime": "2026-11-06T09:00:00.000Z",
  "endTime": "2026-11-06T12:00:00.000Z",
  "bookingType": "hourly",
  "baseAmount": 150,
  "taxAmount": 4,
  "platformFee": 23,
  "hostEarnings": 127,
  "totalAmount": 154,
  "paymentMethod": "demo",
  "paymentStatus": "paid",
  "paymentReference": "DEMO-1730894400000",
  "status": "active",
  "createdAt": "2026-11-06T08:30:00.000Z"
}
```

---

### 5.3. `GET /admin/bookings/available-slots`
Finds available slots for a given facility, time window, and vehicle category. Returns slot identifiers formatted as `spaceId-slotCode` (e.g., `SPT-BLR-01-A-01`).

**Query Parameters:**
- `spaceId` (string, required)
- `start` (ISO 8601 string, required)
- `end` (ISO 8601 string, required)
- `vehicleCategory` (`4_wheeler` | `2_wheeler` | `ev_charging`, required)

**Response (200 OK):**
```json
[
  {
    "slotId": "SPT-BLR-01-A-01",
    "code": "A-01",
    "category": "4_wheeler"
  },
  {
    "slotId": "SPT-BLR-01-A-02",
    "code": "A-02",
    "category": "4_wheeler"
  }
]
```

---

### 5.4. `POST /admin/bookings`
Creates a manual reservation on behalf of a driver.
- `slotId` is the full slot identifier returned by available-slots (e.g. `"SPT-BLR-01-A-01"`).
- For registered drivers, `driver.userId` is included.
- For guest drivers not on ParkMitra, `driver.userId` is omitted and `driver.name`, `driver.mobile`, `vehicle.plate`, `vehicle.name`, `vehicle.category` are required.
- `paymentReference`: Demo payment modal sends `"DEMO-<timestamp>"` which is recorded and returned in the response.

**Request Body (Registered Driver):**
```json
{
  "driver": {
    "userId": "USR-IN-001",
    "name": "Aarav Patel",
    "mobile": "+91 98765 43210"
  },
  "vehicle": {
    "vehicleId": "VEH-001-1",
    "plate": "KA 01 AB 1234",
    "name": "Hyundai Creta 1.5",
    "category": "4_wheeler"
  },
  "spaceId": "SPT-BLR-01",
  "slotId": "SPT-BLR-01-A-01",
  "start": "2026-11-06T14:00:00.000Z",
  "end": "2026-11-06T17:00:00.000Z",
  "paymentMethod": "demo",
  "paymentReference": "DEMO-1730895600000"
}
```

**Request Body (Guest Driver - No ParkMitra Account):**
```json
{
  "driver": {
    "name": "Suresh Raina",
    "mobile": "+91 98450 99887"
  },
  "vehicle": {
    "plate": "MH 12 CD 5678",
    "name": "Honda City ZX",
    "category": "4_wheeler"
  },
  "spaceId": "SPT-BLR-01",
  "slotId": "SPT-BLR-01-A-02",
  "start": "2026-11-06T15:00:00.000Z",
  "end": "2026-11-06T18:00:00.000Z",
  "paymentMethod": "demo",
  "paymentReference": "DEMO-1730895650000"
}
```

**Response (201 Created):**
```json
{
  "id": "BK-2026-4402",
  "spotId": "SPT-BLR-01",
  "spotTitle": "Nexus Mall Adjacent Basement Park",
  "spotArea": "Koramangala",
  "spotCity": "Bengaluru",
  "customerName": "Suresh Raina",
  "customerPhone": "+91 98450 99887",
  "customerEmail": "sureshraina@parkmitra.co.in",
  "vehicleNumber": "MH 12 CD 5678",
  "vehicleModel": "Honda City ZX",
  "vehicleType": "4_wheeler",
  "slotNumber": "A-02",
  "startTime": "2026-11-06T15:00:00.000Z",
  "endTime": "2026-11-06T18:00:00.000Z",
  "bookingType": "hourly",
  "baseAmount": 150,
  "taxAmount": 4,
  "platformFee": 23,
  "hostEarnings": 127,
  "totalAmount": 154,
  "paymentMethod": "demo",
  "paymentStatus": "paid",
  "paymentReference": "DEMO-1730895650000",
  "status": "upcoming",
  "createdAt": "2026-11-06T14:30:00.000Z"
}
```

**Error Responses:**
- `409 Conflict`: `SLOT_UNAVAILABLE` — Slot is already reserved during the requested time window.
- `400 Bad Request`: `PAST_TIME_NOT_ALLOWED` — Cannot reserve slots in the past.
- `400 Bad Request`: `INVALID_DURATION` — Duration must be at least 30 minutes and within the same calendar day.

---

### 5.5. `POST /admin/bookings/preview-reschedule`
Simulates a booking reschedule using the exact contract schema of the ParkMitra customer backend. Calculates duration deltas, parking extension costs, GST, and determines whether additional customer payment is required.

**Request Body:**
```json
{
  "bookingId": "BK-2026-9801",
  "bookingDate": "2026-11-06",
  "startTime": "10:00:00",
  "endTime": "13:00:00",
  "applyGraceExtension": false
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Reschedule preview generated successfully.",
  "paymentRequired": false,
  "extraMinutes": 0,
  "currentBookingPrice": 154,
  "parkingExtensionCost": 0,
  "graceApplied": false,
  "graceDiscount": 0,
  "serviceFee": 0,
  "gst": 0,
  "totalPayable": 0,
  "newBookingTotal": 154,
  "canUseFreeExtension": false,
  "nextHasUsedFreeExtension": false
}
```

**Error Responses:**
- `404 Not Found`: `BOOKING_NOT_FOUND`
- `400 Bad Request`: Only confirmed bookings can be rescheduled
- `400 Bad Request`: Cannot reschedule reservation to a past date or time
- `409 Conflict`: `SLOT_CONFLICT` — Slot already booked for this time window
- `409 Conflict`: `VEHICLE_CONFLICT` — Vehicle has an overlapping reservation

---

### 5.6. `POST /admin/bookings/confirm-reschedule`
Confirms the reschedule request on the server. If `paymentRequired` is true, admin reschedule returns `409 PAYMENT_REQUIRED_NOT_SUPPORTED` because customer payment is not collected via the admin portal.

**Request Body:**
```json
{
  "bookingId": "BK-2026-9801",
  "bookingDate": "2026-11-06",
  "startTime": "10:00:00",
  "endTime": "13:00:00",
  "applyGraceExtension": false,
  "reason": "Administrative reschedule requested by customer due to delayed arrival"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Booking BK-2026-9801 was successfully rescheduled.",
  "paymentRequired": false,
  "extraMinutes": 0,
  "currentBookingPrice": 154,
  "parkingExtensionCost": 0,
  "graceApplied": false,
  "graceDiscount": 0,
  "serviceFee": 0,
  "gst": 0,
  "totalPayable": 0,
  "newBookingTotal": 154,
  "canUseFreeExtension": false,
  "nextHasUsedFreeExtension": false,
  "booking": {
    "id": "BK-2026-9801",
    "startTime": "2026-11-06T10:00:00.000Z",
    "endTime": "2026-11-06T13:00:00.000Z",
    "status": "confirmed"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Reschedule reason must be at least 10 characters long
- `409 Conflict`: `PAYMENT_REQUIRED_NOT_SUPPORTED` — When `paymentRequired` is true. Customer must perform paid extensions via the ParkMitra mobile app.

---

### 5.7. `POST /admin/bookings/:id/cancel`
Cancels an upcoming or parked booking. Requires a mandatory audit reason (minimum 10 characters).

**Request Body:**
```json
{
  "reason": "Customer vehicle broke down on highway; cancellation requested."
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Booking BK-2026-9801 was successfully cancelled.",
  "refundAmount": 0,
  "refundStatus": "unconfigured"
}
```

---

### 5.8. `GET /admin/locations/states` & `GET /admin/locations/states/:stateId/cities`
Standardized Indian states, union territories, and district cities for company addresses and invoicing.

**Response (`GET /admin/locations/states`):**
```json
[
  { "id": "KA", "name": "Karnataka" },
  { "id": "MH", "name": "Maharashtra" },
  { "id": "DL", "name": "Delhi" }
]
```

**Response (`GET /admin/locations/states/:stateId/cities`):**
```json
[
  { "id": "bengaluru", "name": "Bengaluru" },
  { "id": "mysuru", "name": "Mysuru" },
  { "id": "hubballi", "name": "Hubballi" },
  { "id": "mangaluru", "name": "Mangaluru" },
  { "id": "belagavi", "name": "Belagavi" }
]
```

---

## 6. Dashboard & Analytics

### 6.1. `GET /admin/dashboard`
Fetches the consolidated dashboard KPIs, live occupancy metrics, spot verification backlog preview, hub booking volumes, and payment mode distribution matching the exact fields rendered on the Operations Overview screen.

**Query Parameters:**
- `month` (string, optional, e.g. `2026-11` or `ALL`)

**Response (200 OK):**
```json
{
  "gbv": 48250,
  "platformCommission": 7237,
  "gstCollected": 1303,
  "gbvGrowthPercent": 24.8,
  "parkedNowCount": 14,
  "totalSlots": 145,
  "spotVerificationBacklog": 3,
  "parkedNowList": [
    {
      "bookingId": "BK-2026-9801",
      "plate": "KA 01 AB 1234",
      "driver": "Aarav Patel",
      "facility": "Nexus Mall Adjacent Basement Park",
      "slot": "A-01",
      "endTime": "2026-11-06T12:00:00.000Z"
    }
  ],
  "pendingSpotsPreview": [
    {
      "id": "SPT-BLR-02",
      "title": "Brigade Metropolis Gated Society Parking",
      "city": "Bengaluru",
      "bays": 8,
      "host": "Sunil Rao",
      "thumbnailUrl": "/src/assets/images/spot_underground_basement_1793550063256.jpg"
    }
  ],
  "hubVolumes": [
    {
      "city": "Bengaluru",
      "bookings": 42,
      "gbv": 24800
    },
    {
      "city": "Pune",
      "bookings": 28,
      "gbv": 14200
    },
    {
      "city": "Mumbai",
      "bookings": 18,
      "gbv": 9250
    }
  ],
  "paymentMethodDistribution": [
    { "method": "upi", "percent": 54 },
    { "method": "card", "percent": 24 },
    { "method": "netbanking", "percent": 12 },
    { "method": "wallet", "percent": 7 },
    { "method": "demo", "percent": 3 }
  ]
}
```

---

## 7. Parking Spots & Verification Endpoints

### 7.1. `GET /admin/spots`
Retrieves list of parking spots with verification filter, debounced search query, and pagination.

**Query Parameters:**
- `status` (`pending` | `clarification_needed` | `approved` | `rejected` | `all`)
- `search` (string, filters space title, ID, locality, city, host name)
- `page` (integer, default: 1)
- `limit` (integer, default: 10)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "SPT-BLR-01",
      "title": "Nexus Mall Adjacent Basement Park",
      "city": "Bengaluru",
      "area": "Koramangala",
      "hourlyRate": 50,
      "dailyRate": 350,
      "commissionPercent": 15,
      "verificationStatus": "approved",
      "isLive": true,
      "capacity": { "fourWheeler": 16, "twoWheeler": 25, "evCharging": 4 }
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

---

### 7.2. `GET /admin/spots/:id`
Retrieves comprehensive details of a single spot, including active `verificationRecords`, immutable `verificationSnapshot` (on approved spots), and attached documents.

**Response (200 OK):**
```json
{
  "id": "SPT-BLR-01",
  "title": "Nexus Mall Adjacent Basement Park",
  "hostId": "HST-101",
  "hostName": "Sunil Rao",
  "hostPhone": "+91 98450 12345",
  "hostEmail": "sunil.rao@parkhost.in",
  "address": "Plot 42, 7th Block, Koramangala Industrial Layout",
  "city": "Bengaluru",
  "area": "Koramangala",
  "pincode": "560095",
  "spotType": "basement_lot",
  "hourlyRate": 50,
  "commissionPercent": 15,
  "verificationStatus": "approved",
  "isLive": true,
  "capacity": { "fourWheeler": 16, "twoWheeler": 25, "evCharging": 4 },
  "verificationRecords": {
    "CHK-01": { "state": "verified", "remark": "Clear signage posted", "verifiedBy": "Devendra Rao", "verifiedAt": "2026-11-02T14:30:00Z" },
    "CHK-02": { "state": "verified", "remark": "Electric sub-meter verified", "verifiedBy": "Devendra Rao", "verifiedAt": "2026-11-02T14:35:00Z" }
  },
  "verificationSnapshot": {
    "verifiedAt": "2026-11-02T15:00:00Z",
    "verifiedBy": "Devendra Rao",
    "items": [
      {
        "itemId": "CHK-01",
        "itemLabel": "Ownership proof verified via Property Tax Receipt",
        "category": "Documents",
        "mandatory": true,
        "state": "verified",
        "verifiedBy": "Devendra Rao",
        "verifiedAt": "2026-11-02T14:30:00Z"
      }
    ]
  },
  "documents": [
    {
      "id": "DOC-101-1",
      "name": "Bescom Electricity Bill (Aug 2026)",
      "type": "electricity_bill",
      "url": "https://cdn.parkmitra.co.in/docs/bescom.pdf",
      "verified": true,
      "uploadedAt": "2026-08-12T10:00:00Z"
    }
  ]
}
```

---

### 7.3. `PUT /admin/spots/:id/verification`
Saves or updates verification item review states for a specific spot. Admins inspect spaces and record results without requiring file uploads.

**Request Body:**
```json
{
  "items": [
    {
      "itemId": "CHK-01",
      "state": "verified",
      "remark": "Property tax challan verified with municipal portal"
    },
    {
      "itemId": "CHK-02",
      "state": "pending",
      "remark": "Site inspection pending daylight visit"
    }
  ]
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "spot": {
    "id": "SPT-BLR-01",
    "verificationRecords": {
      "CHK-01": { "state": "verified", "remark": "Property tax challan verified with municipal portal", "verifiedBy": "Devendra Rao", "verifiedAt": "2026-11-06T12:00:00Z" },
      "CHK-02": { "state": "pending", "remark": "Site inspection pending daylight visit" }
    }
  }
}
```

---

### 7.4. `POST /admin/spots/:id/verify`
Transitions the overall verification status of a parking spot.
- **Approved**: Request body `{}` (or optional `{ "verificationNotes": "..." }`). All active mandatory checklist items must be in `verified` state.
- **Rejected**: Request body requires `{ "reason": "..." }` explaining policy violation.
- **Clarification Needed**: Request body requires `{ "message": "..." }` outlining corrective actions requested from the host.

**Request Body (Approve):**
```json
{}
```

**Request Body (Reject):**
```json
{
  "reason": "Fire clearance certificate missing; basement access ramp too narrow for fire engine ingress."
}
```

**Request Body (Clarification Needed):**
```json
{
  "message": "Please provide the latest 2026 society NOC reflecting commercial tenant parking permission."
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "spot": {
    "id": "SPT-BLR-01",
    "verificationStatus": "approved",
    "isLive": true,
    "verifiedAt": "2026-11-06T12:00:00Z",
    "verifiedBy": "Devendra Rao"
  }
}
```

**Error Response (409 Conflict - Incomplete Mandatory Items):**
```json
{
  "success": false,
  "error": "MANDATORY_ITEMS_PENDING",
  "message": "Cannot approve spot: 2 mandatory verification item(s) are still pending inspection.",
  "missingItemIds": ["CHK-01", "CHK-04"]
}
```

---

### 7.5. `PATCH /admin/spots/:id/live-status`
Toggles whether a verified spot is visible to drivers on the customer mobile app.

**Request Body:**
```json
{
  "isLive": false
}
```

**Response (200 OK):**
```json
{
  "id": "SPT-BLR-01",
  "isLive": false
}
```

---

### 7.6. `PATCH /admin/spots/:id/commission`
Updates platform commission rate for a specific parking facility.

**Request Body:**
```json
{
  "commissionPercent": 18
}
```

**Response (200 OK):**
```json
{
  "id": "SPT-BLR-01",
  "commissionPercent": 18
}
```

---

### 7.7. Global Verification Checklist Management

#### `GET /admin/verification-checklist`
Retrieves the global verification checklist shared across all spaces.

**Response (200 OK):**
```json
[
  {
    "id": "CHK-01",
    "label": "Ownership proof verified via Property Tax Receipt",
    "category": "Documents",
    "mandatory": true,
    "active": true,
    "order": 1
  },
  {
    "id": "CHK-02",
    "label": "Boom barrier and entry/exit boom operational",
    "category": "Site inspection",
    "mandatory": true,
    "active": true,
    "order": 2
  }
]
```

#### `POST /admin/verification-checklist`
Creates a new checklist item.
```json
{
  "label": "EV fast charger earthing and surge protection certified",
  "category": "Site inspection",
  "mandatory": false
}
```

#### `PATCH /admin/verification-checklist/:id`
Updates label, mandatory flag, or active/deactivated state.
```json
{
  "mandatory": true,
  "active": true
}
```

#### `PATCH /admin/verification-checklist/reorder`
Updates display order.
```json
{
  "orderedIds": ["CHK-02", "CHK-01", "CHK-03"]
}
```

---

### 7.8. `POST /admin/spots`
Allows an authorized administrator (`superadmin`, `operations`) to register a new parking facility on behalf of an existing ParkMitra user. The spot is created in `pending` verification status (`isLive: false`), slots are generated canonically according to bay capacities, and the platform default commission rate is applied.

**Headers:**
`Content-Type: application/json`

**Request Body:**
```json
{
  "hostId": "USR-101",
  "title": "Koramangala 5th Block Secure Covered Parking",
  "description": "Gated basement parking with 24/7 security guard and EV fast charging points.",
  "address": "128, 1st Cross, 5th Block, Koramangala",
  "state": "Karnataka",
  "city": "Bengaluru",
  "cityId": "bengaluru",
  "coordinates": {
    "lat": 12.9352,
    "lng": 77.6245
  },
  "capacity": {
    "fourWheeler": 16,
    "twoWheeler": 25,
    "evCharging": 4
  },
  "hourlyRate": 60,
  "dailyRate": 400,
  "features": ["CCTV", "Covered", "Gated", "Guard", "Well-Lit", "24/7 Access"],
  "photos": [
    "https://storage.parkmitra.co.in/spots/SPT-BLR-01/cover.webp",
    "https://storage.parkmitra.co.in/spots/SPT-BLR-01/entrance.webp"
  ]
}
```

**Response (201 Created):**
```json
{
  "id": "SPT-BLR-03",
  "title": "Koramangala 5th Block Secure Covered Parking",
  "description": "Gated basement parking with 24/7 security guard and EV fast charging points.",
  "hostId": "USR-101",
  "hostName": "Arjun Sharma",
  "hostPhone": "+91 98105 •••••",
  "hostEmail": "arjun.sharma@example.com",
  "address": "128, 1st Cross, 5th Block, Koramangala",
  "city": "Bengaluru",
  "cityId": "bengaluru",
  "area": "128, 1st Cross, 5th Block, Koramangala",
  "pincode": "560095",
  "coordinates": {
    "lat": 12.9352,
    "lng": 77.6245
  },
  "timezone": "Asia/Kolkata",
  "spotType": "covered",
  "allowedVehicles": ["car", "bike"],
  "capacity": {
    "fourWheeler": 16,
    "twoWheeler": 25,
    "evCharging": 4
  },
  "occupiedSlots": {
    "fourWheeler": 0,
    "twoWheeler": 0,
    "evCharging": 0
  },
  "hourlyRate": 60,
  "dailyRate": 400,
  "monthlyPassRate": 5400,
  "commissionPercent": 15,
  "features": ["CCTV", "Covered", "Gated", "Guard", "Well-Lit", "24/7 Access"],
  "photos": [
    "https://storage.parkmitra.co.in/spots/SPT-BLR-01/cover.webp",
    "https://storage.parkmitra.co.in/spots/SPT-BLR-01/entrance.webp"
  ],
  "slots": [
    { "id": "A-01", "name": "Bay A-01", "vehicleType": "car", "category": "regular" },
    { "id": "A-16", "name": "Bay A-16", "vehicleType": "car", "category": "regular" },
    { "id": "TW-01", "name": "Two-Wheeler TW-01", "vehicleType": "bike", "category": "regular" },
    { "id": "TW-25", "name": "Two-Wheeler TW-25", "vehicleType": "bike", "category": "regular" },
    { "id": "EV-01", "name": "EV Fast Bay EV-01", "vehicleType": "car", "category": "ev_charging" },
    { "id": "EV-04", "name": "EV Fast Bay EV-04", "vehicleType": "car", "category": "ev_charging" }
  ],
  "verificationStatus": "pending",
  "isLive": false,
  "submittedAt": "2026-11-07T12:00:00Z",
  "rating": 0,
  "reviewCount": 0,
  "totalBookingsCompleted": 0,
  "totalEarningsINR": 0
}
```

**Error Responses:**
- `400 INVALID_INPUT`: Missing required fields, capacity out of range (total bays must be 1–500), hourly rate <= 0, daily rate < hourly rate, invalid coordinates, or invalid amenity values.
- `403 FORBIDDEN_ROLE`: User is not a Super Admin or Operations personnel.
- `403 ACCOUNT_BLOCKED`: The specified host account is blocked and cannot register parking spaces.
- `404 USER_NOT_FOUND`: The selected `hostId` does not exist in ParkMitra.

---

### 7.9. `POST /admin/spots/upload-image`
Uploads a parking facility photograph (JPG, PNG, or WebP up to 2MB). Returns the hosted image URL.

**Request:** `multipart/form-data` with `file`

**Response (200 OK):**
```json
{
  "url": "https://storage.parkmitra.co.in/spots/SPT-TMP/img-17935500.webp"
}
```

**Error Responses:**
- `400 INVALID_FILE_TYPE`: Only JPG, PNG, or WebP images are permitted.
- `413 FILE_TOO_LARGE`: Image file exceeds 2MB limit.

---

### 7.10. Parking Space Amenities Specification
The ParkMitra platform recognizes a standardized canonical list of amenities verified during spot inspection:

| Value | Display Label | Description |
| :--- | :--- | :--- |
| `"CCTV"` | CCTV | Continuous closed-circuit surveillance |
| `"Covered"` | Covered | Overhead roof or basement shelter protecting vehicles from weather |
| `"Gated"` | Gated | Controlled boundary access or automated boom barrier |
| `"Guard"` | Guard | On-site security personnel / attendant present |
| `"Well-Lit"` | Well-Lit | Night illumination throughout driveways and bays |
| `"24/7 Access"` | 24/7 Access | Unrestricted entry and exit around the clock |

Any amenity passed to `POST /admin/spots` must belong to this allowed set.

---

## 8. Revenue & Settlements Endpoints

### 8.1. `GET /admin/revenue/stats`
Retrieves aggregated monthly revenue metrics, platform commission, GST liability, and category breakdowns.

**Query Parameters:**
- `month` (string, e.g. `2026-11` or `ALL`)

**Response (200 OK):**
```json
{
  "month": "2026-11",
  "grossBookingValueINR": 48250,
  "platformCommissionINR": 7237.5,
  "gstCollectedINR": 1302.75,
  "hostPayoutsTotalINR": 39710,
  "paidPayoutsINR": 24500,
  "pendingPayoutsINR": 15210,
  "totalBookingsCount": 128,
  "completedBookingsCount": 94,
  "activeSpotsCount": 18,
  "averageBookingValueINR": 376.95,
  "paymentBreakdown": {
    "UPI": 26055,
    "Card": 11580,
    "Fastag": 5790,
    "NetBanking": 3375,
    "Wallet": 1450,
    "demo": 0
  },
  "cityBreakdown": {
    "Bengaluru": { "bookings": 74, "revenue": 28400 },
    "Pune": { "bookings": 32, "revenue": 12100 },
    "Mumbai": { "bookings": 22, "revenue": 7750 }
  },
  "categoryBreakdown": {
    "hourly": 86,
    "daily": 32,
    "monthly_pass": 10
  }
}
```

---

### 8.2. `GET /admin/revenue/payouts`
Retrieves paginated host settlement payouts for a billing month.

**Query Parameters:**
- `month` (string, e.g. `2026-11` or `ALL`)
- `status` (`pending` | `processing` | `paid` | `on_hold` | `all`)
- `page` (integer, default: 1)
- `limit` (integer, default: 10)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "PAY-2026-11-001",
      "hostId": "HST-101",
      "hostName": "Sunil Rao",
      "hostEmail": "sunil.rao@parkhost.in",
      "hostPhone": "+91 98450 12345",
      "bankAccountMasked": "•••• •••• 4892",
      "ifscCode": "HDFC0001234",
      "upiId": "sunil.rao@okaxis",
      "month": "2026-11",
      "grossBookingsINR": 18200,
      "commissionDeductedINR": 2730,
      "netPayoutINR": 15470,
      "bookingsCount": 42,
      "status": "pending"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

---

### 8.3. `POST /admin/revenue/payouts/:id/disburse`
Disburses a single host payout via banking integration. Idempotent: repeated attempts on already paid payouts return `409 ALREADY_PAID`.

**Response (200 OK):**
```json
{
  "id": "PAY-2026-11-001",
  "status": "paid",
  "paidAt": "2026-11-06T12:00:00Z",
  "transactionRef": "CMS_NEFT_9821458921"
}
```

**Error Response (409 Conflict):**
```json
{
  "success": false,
  "error": "ALREADY_PAID",
  "message": "This host payout has already been processed and disbursed."
}
```

---

### 8.4. `POST /admin/revenue/payouts/bulk-disburse`
Batch settles all pending host payouts for a billing month. Idempotent: returns `409 ALREADY_PAID` if all payouts for the month are already settled.

**Request Body:**
```json
{
  "month": "2026-11"
}
```

**Response (200 OK):**
```json
{
  "count": 8,
  "totalAmount": 124500,
  "message": "Disbursed 8 pending payout(s) totaling ₹1,24,500."
}
```

**Error Response (409 Conflict):**
```json
{
  "success": false,
  "error": "ALREADY_PAID",
  "message": "All host payouts for billing month 2026-11 are already settled."
}
```

---

### 8.5. `GET /admin/revenue/export`
Exports revenue and booking transaction data for accounting reconciliation.

**Query Parameters:**
- `month` (string, required, e.g. `2026-11` or `ALL`)
- `format` (`csv` | `json`, default: `csv`)

**Response (200 OK):**
- When `format=csv`: `Content-Type: text/csv` with `Content-Disposition: attachment; filename="parkmitra_revenue_2026-11.csv"`
- When `format=json`: standard JSON payload.

---

### 8.6. `GET /admin/revenue/statement`
Retrieves consolidated monthly financial statement used by Revenue > Monthly Statement print and export view.

**Query Parameters:**
- `month` (string, required, e.g. `2026-11`)

**Response (200 OK):**
```json
{
  "statementMonth": "2026-11",
  "generatedAt": "2026-11-06T12:00:00Z",
  "company": {
    "legalName": "ParkMitra Urban Mobility Private Limited",
    "cin": "U63090KA2024PTC184920",
    "gstin": "29AAACP1234M1Z5",
    "address": "Suite 401, Salarpuria Towers, Indiranagar, Bengaluru, Karnataka 560038"
  },
  "summary": {
    "grossBookingValueINR": 48250,
    "platformCommissionINR": 7237.5,
    "gstCollectedINR": 1302.75,
    "hostDisbursementsINR": 39710,
    "totalBookings": 128
  }
}
```

---

## 9. Audit Logs

### 9.1. `GET /admin/audit-logs`
Retrieves immutable administrative audit logs with pagination and action filtering.

**Query Parameters:**
- `page` (integer, default: 1)
- `limit` (integer, default: 20)
- `action` (string, optional)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "AUD-991",
      "action": "BOOKING_RESCHEDULED",
      "targetType": "booking",
      "targetId": "BK-2026-9801",
      "details": "Rescheduled to 2026-11-06 10:00:00-13:00:00. Reason: Customer delayed in traffic",
      "adminName": "Rohit Kulkarni",
      "timestamp": "2026-11-06T09:30:00Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```

### 9.2. Complete Audit Action Inventory
The portal logs administrative actions across four target types (`spot`, `booking`, `payout`, `system`):

| Action Code | Target Type | Details Format |
| :--- | :--- | :--- |
| `SPOT_APPROVED` | `spot` | `Spot <title> status updated to approved` |
| `SPOT_REJECTED` | `spot` | `Spot <title> status updated to rejected (Reason: <reason>)` |
| `SPOT_VERIFICATION_STATUS` | `spot` | `Spot <title> status updated to <status> (Notes: <notes>)` |
| `SPOT_VERIFICATION_ITEMS_UPDATED` | `spot` | `Updated <N> verification item state(s) for <title>` |
| `SPOT_CREATED_BY_ADMIN` | `spot` | `Created parking space "<title>" for <host name> (<email>) with <N> amenities` |
| `COMMISSION_UPDATED` | `spot` | `Commission updated to <commissionPercent>%` |
| `SPOT_LIVE_TOGGLED` | `spot` | `Spot live status changed to: <true\|false>` |
| `CHECKLIST_ITEM_ADDED` | `system` | `Added global checklist item "<label>"` |
| `CHECKLIST_ITEM_EDITED` | `system` | `Checklist item "<label>" updated: active=<bool>, mandatory=<bool>` |
| `CHECKLIST_ITEM_DEACTIVATED` | `system` | `Checklist item "<label>" deactivated` |
| `CHECKLIST_ITEM_REACTIVATED` | `system` | `Checklist item "<label>" reactivated` |
| `CHECKLIST_REORDERED` | `system` | `Reordered verification checklist items (<N> items)` |
| `BOOKING_CANCELLED` | `booking` | `Cancelled. Reason: <reason>` |
| `BOOKING_RESCHEDULED` | `booking` | `Rescheduled to <date> <startTime>-<endTime>. Reason: <reason>` |
| `PAYOUT_DISBURSED` | `payout` | `Disbursed ₹<amount> to <hostName>` |
| `BULK_PAYOUT_DISBURSED` | `payout` | `Settled <count> pending payouts totaling ₹<totalAmount>` |
| `PRICING_UPDATED` | `system` | `Platform commission changed from <old>% to <new>%. Reason: <reason>` |
| `COMPANY_DETAILS_UPDATED` | `system` | `Company details updated: Legal Name="<legalName>", GSTIN="<gstin>"` |
| `ADMIN_ROLE_ASSIGNED` | `system` | `Assigned role <role> to <name> (<email>)` |
| `ADMIN_ROLE_UPDATED` | `system` | `Updated admin role for <name> (<email>) to <role>` |
| `ADMIN_ROLE_REVOKED` | `system` | `Revoked admin privileges for <name> (<email>)` |
| `USER_BLOCKED` | `system` | `User account blocked for <name> (<email>). Reason: <reason>` |
| `USER_UNBLOCKED` | `system` | `User account unblocked for <name> (<email>)` |

---

## 10. Promotional Banners Endpoints

### 10.1. `GET /admin/banners`
Retrieves promotional hero banners for customer application display.

**Response (200 OK):**
```json
[
  {
    "id": "BNR-001",
    "title": "Koramangala Flat 30% Festive Discount",
    "imageUrl": "https://cdn.parkmitra.co.in/banners/bnr-001.webp",
    "linkUrl": "https://dev.parkmitra.co.in/search?area=Koramangala",
    "isActive": true,
    "startDate": "2026-11-01T00:00:00Z",
    "endDate": "2026-11-30T23:59:59Z",
    "altText": "Diwali Special: Up to 30% off on all Koramangala commercial parking",
    "status": "live"
  }
]
```

### 10.2. `POST /admin/banners/upload`
Uploads a promotional banner image file (`multipart/form-data`: JPG, PNG, WebP <= 2MB). Returns the hosted image URL.

**Response (201 Created):**
```json
{
  "url": "https://cdn.parkmitra.co.in/banners/upload_20261105_77fa.webp"
}
```

### 10.3. `POST /admin/banners`
Creates a new promotional banner record.
```json
{
  "title": "Weekend EV Supercharging Pass",
  "imageUrl": "https://cdn.parkmitra.co.in/banners/ev_pass.webp",
  "altText": "Weekend unlimited EV charging at all Nexus parking facilities",
  "linkUrl": "https://dev.parkmitra.co.in/ev-pass",
  "startDate": "2026-11-05T00:00:00Z",
  "endDate": "2026-12-15T23:59:59Z",
  "isActive": true
}
```

### 10.4. `PATCH /admin/banners/:id`
Updates banner attributes, schedule dates, or visibility toggle.

### 10.5. `PATCH /admin/banners/reorder`
Updates sequential display order across promotional banners.

### 10.6. `DELETE /admin/banners/:id`
Permanently deletes a promotional banner.

---

## 11. Error Codes Reference

The following table documents every error code used across the ParkMitra API contract and service layer:

| Error Code | HTTP Status | Meaning | User-Facing Action |
| :--- | :---: | :--- | :--- |
| `UNAUTHORIZED` | 401 | Missing or invalid `admin_access_token` cookie | Redirects to `/login` to sign in |
| `NOT_AN_ADMIN` | 403 | User is an active ParkMitra user, but has no assigned admin role (`role: null`) | Renders Unauthorized View with Logout button |
| `FORBIDDEN_ROLE` | 403 | Administrator lacks sufficient permissions for this specific endpoint group | Access denied notification; redirect to permitted tab |
| `SUPER_ADMIN_PROTECTED` | 403 | Super Admin root account cannot be assigned, altered, or deleted via API | Action disabled; root authority managed directly in database |
| `ACCOUNT_BLOCKED` | 403 | User account is blocked due to policy violations | Access blocked message with reason display |
| `CANNOT_DEACTIVATE_SELF` | 403 | Logged-in admin cannot deactivate their own active administrative account | Self-deactivation forbidden |
| `CANNOT_REMOVE_SUPER_ADMIN` | 403 | Platform requires at least one active root Super Admin in team roster | Deletion blocked |
| `BOOKING_NOT_FOUND` | 404 | The requested booking ID does not exist | Record may have been cancelled or purged |
| `SPOT_NOT_FOUND` | 404 | The requested parking facility ID does not exist | Verify facility identifier |
| `USER_NOT_FOUND` | 404 | User account with specified email or ID does not exist on ParkMitra | Register user via customer portal first |
| `PAYOUT_NOT_FOUND` | 404 | The requested payout transaction ID does not exist | Verify payout identifier |
| `SLOT_UNAVAILABLE` | 409 | Selected parking bay is already occupied or reserved during time window | Select an alternate slot or change time window |
| `SLOT_CONFLICT` | 409 | Reschedule time overlaps with an existing reservation on the slot | Choose another slot or adjust reschedule time |
| `VEHICLE_CONFLICT` | 409 | Vehicle already has another overlapping reservation at this facility | Select an alternate vehicle or adjust time window |
| `PAYMENT_REQUIRED_NOT_SUPPORTED`| 409 | Reschedule duration extension requires additional customer payment | Driver must execute paid extensions via customer app |
| `MANDATORY_ITEMS_PENDING` | 409 | Approval attempted while mandatory inspection items are pending | Complete physical & document verification items first |
| `ALREADY_PAID` | 409 | Host payout has already been disbursed and settled (idempotency safeguard) | Payout marked as settled; duplicate disbursement prevented |
| `INVALID_DURATION` | 400 | Duration must be at least 30 minutes and within the same calendar day | Adjust start and end times |
| `PAST_TIME_NOT_ALLOWED` | 400 | Start time is in the past relative to facility timezone | Select future time window |
| `INVALID_INPUT` | 400 | Request body failed schema validation (e.g., reason under 10 chars, negative rate)| Correct field inputs |

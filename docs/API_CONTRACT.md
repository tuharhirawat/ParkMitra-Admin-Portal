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
Authentication uses an **HttpOnly, Secure cookie** named `access_token` (the same cookie mechanism used by the ParkMitra customer application).
- The browser automatically attaches this cookie on all requests via `withCredentials: true`.
- The frontend never reads, manipulates, or stores the token in local/session storage.
- Authorization header (`Bearer <token>`) is **not** used.
- A `401 Unauthorized` response indicates an expired or missing session, triggering the frontend to clear session state and redirect to `/login`.
- **Note**: There is currently no token refresh endpoint. When the cookie expires, the user must re-authenticate.

### 1.3. Standard Response Envelopes

#### Success Envelope
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

#### Standard Paginated Envelope
```json
{
  "data": [ ... ],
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
  "error": "UNAUTHORIZED_ACCESS",
  "message": "Session expired or invalid credentials provided"
}
```

---

## 2. Authentication, Bootstrap & Admin Profile

### 2.1. `GET /admin/auth/bootstrap-status`
Returns whether a permanent Super Admin has already been initialized on the platform.

**Response (200 OK):**
```json
{
  "superAdminExists": false
}
```

Or when claimed:
```json
{
  "superAdminExists": true,
  "superAdminEmail": "admin@parkmitra.in",
  "superAdminName": "Kunal Verma"
}
```

### 2.2. `POST /admin/auth/claim-super-admin`
One-time atomic claim for the logged-in user to assume permanent Super Admin root authority. Requires a valid one-time setup code. Sets the `access_token` HttpOnly cookie.

**Request Body:**
```json
{
  "setupCode": "PARKMITRA-ROOT-2026"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Super Admin successfully claimed and assigned permanently.",
  "admin": {
    "id": "USR-IN-000",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "status": "active"
  }
}
```

**Error Responses:**
- `409 Conflict`: `SUPER_ADMIN_ALREADY_ASSIGNED`
- `400 Bad Request`: `INVALID_SETUP_CODE`

### 2.3. `POST /admin/auth/login`
Authenticates an existing ParkMitra user using ParkMitra credentials. Sets the `access_token` cookie (`Set-Cookie: access_token=...; HttpOnly; Secure; SameSite=Lax`). Only existing registered ParkMitra users with assigned operational roles can access the console.

**Request Body:**
```json
{
  "email": "admin@parkmitra.in",
  "password": "SecurePassword123!"
}
```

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

### 2.4. `POST /admin/auth/logout`
Terminates current session and clears the `access_token` cookie (`Set-Cookie: access_token=; Max-Age=0`).

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### 2.5. `GET /admin/auth/me`
Checks current session from the HttpOnly cookie and returns the active admin identity and role. Called on app initialization.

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
  "message": "No active authentication cookie found."
}
```

### 2.6. `GET /admin/profile`
Fetches current admin personal profile information.

**Response (200 OK):**
```json
{
  "id": "ADM-001",
  "name": "Kunal Verma",
  "email": "admin@parkmitra.in",
  "role": "super_admin",
  "title": "Head of Operations & Technology",
  "phone": "+91 98765 00001",
  "status": "active"
}
```

### 2.7. `PATCH /admin/profile`
Updates current admin personal profile details.

**Request Body:**
```json
{
  "name": "Kunal Verma",
  "email": "admin@parkmitra.in",
  "phone": "+91 98765 11223"
}
```

**Response (200 OK):**
```json
{
  "id": "ADM-001",
  "name": "Kunal Verma",
  "email": "admin@parkmitra.in",
  "role": "super_admin",
  "phone": "+91 98765 11223",
  "status": "active"
}
```

### 2.8. `POST /admin/profile/change-password`
Changes current admin's password with strength validation (minimum 8 characters).

**Request Body:**
```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewStrongPassword2026!",
  "confirmPassword": "NewStrongPassword2026!"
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
Retrieves paginated list of drivers, hosts, and combined users with multi-parameter combinable filtering and sorting.

**Query Parameters:**
- `page` (integer, default: 1)
- `limit` (integer, default: 10)
- `search` (string, searches name, email, mobile, ID, debounced)
- `roles` (string, comma-separated e.g. `driver,host,both`)
- `statuses` (string, comma-separated e.g. `active,blocked,pending`)
- `cities` (string, comma-separated e.g. `Bengaluru,Mumbai`)
- `kyc` (enum: `any`, `verified`, `unverified`, default: `any`)
- `hasSpots` (enum: `any`, `yes`, `no`, default: `any`)
- `joinedFrom` (ISO date string, e.g. `2025-01-01`)
- `joinedTo` (ISO date string, e.g. `2026-12-31`)
- `minBookings` (integer, minimum completed bookings)
- `maxBookings` (integer, maximum completed bookings)
- `sortBy` (enum: `name`, `city`, `status`, `totalBookings`, `joinedDate`, default: `joinedDate`)
- `sortOrder` (enum: `asc`, `desc`, default: `desc`)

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
      "rating": 4.9,
      "kycVerified": true
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 28,
  "totalPages": 3
}
```

### 3.2. `GET /admin/users/search`
Debounced user directory lookup matching name, mobile, email, user ID, or registered vehicle license plate numbers. Placed before `GET /admin/users/:id` to prevent route masking. Requires a minimum search string length of 3 characters.

**Query Parameters:**
- `q` (string, required, min length: 3)
- `limit` (integer, default: 10)

**Response (200 OK):**
```json
[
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
    "kycVerified": true
  }
]
```

### 3.3. `GET /admin/users/:id`
Retrieves single user profile with KYC status and linked entity counts.

**Response (200 OK):**
```json
{
  "id": "HST-101",
  "name": "Sunil Rao",
  "email": "sunil.rao@parkhost.in",
  "mobile": "+91 98450 12345",
  "role": "host",
  "city": "Bengaluru",
  "status": "active",
  "joinedDate": "2024-09-01",
  "totalBookings": 142,
  "totalSpotsOwned": 2,
  "rating": 4.95,
  "kycVerified": true
}
```

### 3.4. `PATCH /admin/users/:id/status`
Blocks or unblocks a user account with mandatory legal/operational reason.

**Request Body:**
```json
{
  "status": "blocked",
  "reason": "Repeated gate evasion and unauthorized vehicle plate swapping."
}
```

**Response (200 OK):**
```json
{
  "id": "USR-IN-014",
  "name": "Suresh Menon",
  "status": "blocked",
  "blockReason": "Repeated gate evasion and unauthorized vehicle plate swapping.",
  "blockedAt": "2026-11-01T12:00:00Z",
  "blockedBy": "Kunal Verma (Super Admin)"
}
```

### 3.5. `GET /admin/users/:id/bookings`
Retrieves all bookings made by or associated with a user.

**Response (200 OK):**
```json
[
  {
    "id": "BK-2026-9801",
    "spotId": "SPT-BLR-01",
    "spotTitle": "Nexus Mall Adjacent Basement Park",
    "vehicleNumber": "KA 01 AB 1234",
    "customerName": "Aarav Patel",
    "startTime": "2026-11-01T08:00:00Z",
    "endTime": "2026-11-01T14:00:00Z",
    "totalAmount": 308,
    "paymentMethod": "Fastag",
    "status": "completed"
  }
]
```

### 3.6. `GET /admin/users/:id/spots`
Retrieves parking facilities owned by a host.

**Response (200 OK):**
```json
[
  {
    "id": "SPT-BLR-01",
    "title": "Nexus Mall Adjacent Basement Park",
    "city": "Bengaluru",
    "area": "Koramangala",
    "hourlyRate": 50,
    "capacity": { "fourWheeler": 16, "twoWheeler": 25, "evCharging": 4 },
    "verificationStatus": "approved",
    "isLive": true
  }
]
```

### 3.7. `GET /admin/users/:id/vehicles`
Retrieves registered vehicles on file for a user.

**Response (200 OK):**
```json
[
  {
    "id": "VEH-001-1",
    "plate": "KA 01 AB 1234",
    "name": "Hyundai Creta 1.5",
    "category": "4_wheeler"
  }
]
```

---

## 4. Settings & Configuration

### 4.1. `GET /admin/settings/pricing`
Fetches global platform pricing: default platform commission percentage and GST rate.

**Response (200 OK):**
```json
{
  "defaultCommissionPercent": 15,
  "gstPercent": 18
}
```

### 4.2. `PUT /admin/settings/pricing`
Updates platform-wide default commission and GST rate. Validates `defaultCommissionPercent` as numeric (0-100, up to 2 decimal places). Automatically records a commission history entry.
> **Note**: Applies to new bookings only. Existing bookings retain their snapshot commission. The server must snapshot the commission on each booking creation.

**Request Body:**
```json
{
  "defaultCommissionPercent": 17.5,
  "gstPercent": 18
}
```

**Response (200 OK):**
```json
{
  "defaultCommissionPercent": 17.5,
  "gstPercent": 18
}
```

### 4.3. `GET /admin/settings/commission-history`
Returns audit history of platform commission percentage adjustments.

**Response (200 OK):**
```json
[
  {
    "id": "COMM-001",
    "oldValue": 15,
    "newValue": 17.5,
    "changedBy": "Kunal Verma (Super Admin)",
    "timestamp": "2026-11-04T12:00:00Z"
  }
]
```

### 4.4. `GET /admin/settings/company`
Fetches official legal entity registration, CIN, GSTIN, address, and support contacts.

**Response (200 OK):**
```json
{
  "legalName": "ParkMitra Urban Mobility Private Limited",
  "cin": "U63090KA2024PTC184920",
  "gstin": "29AAACP1234M1Z5",
  "address": "7th Floor, Koramangala Hub, 80 Feet Road",
  "city": "Bengaluru",
  "state": "Karnataka",
  "pincode": "560034",
  "supportEmail": "support@parkmitra.in",
  "supportPhone": "+91 80 4912 3456",
  "website": "https://dev.parkmitra.co.in"
}
```

### 4.5. `PUT /admin/settings/company`
Updates company details displayed on invoices and statements. Pincode must be 6 numeric digits; state and city must match standardized Indian geography.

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
  "data": { ... }
}
```

### 4.6. `GET /admin/team`
Retrieves internal administrative staff and their functional roles.

**Response (200 OK):**
```json
[
  {
    "id": "ADM-001",
    "name": "Kunal Verma",
    "email": "admin@parkmitra.in",
    "role": "super_admin",
    "title": "Head of Operations & Technology",
    "status": "active"
  }
]
```

### 4.7. `POST /admin/team`
Assigns an admin role (`operations`, `field_officer`, `finance`) to an existing registered user.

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
  "title": "Operations Officer",
  "status": "active"
}
```

### 4.8. `PATCH /admin/team/:userId`
Updates an admin user's functional role. Super Admin cannot be modified.

**Request Body:**
```json
{
  "role": "finance"
}
```

### 4.9. `DELETE /admin/team/:userId`
Revokes an admin staff assignment. Super Admin cannot be removed.

---

## 5. Operations & Bookings Endpoints

### 5.1. `GET /admin/bookings`
Retrieves bookings list with filtering by search, computed status (`upcoming`, `active`, `completed`, `cancelled`), city, and spotId.

> **Automatic Lifecycle Computation (`computeBookingStatus`)**:
> - Status is dynamically computed from `startTime`, `endTime`, `status === 'cancelled'`, and space timezone (`Asia/Kolkata`):
>   - `upcoming`: current time < start time
>   - `active` ("Parked Now"): start time <= current time < end time
>   - `completed`: current time >= end time
>   - `cancelled`: user/admin cancelled
> - Only bookings with stored status `confirmed` or `cancelled` appear in the admin portal.
> - Overstay fees are handled on the ground by hosts and are excluded from portal metrics.
> - Client re-evaluates statuses every 60 seconds automatically.

**Query Parameters:** `page`, `limit`, `search`, `status`, `city`, `spotId`  
**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "BK-2026-9801",
      "spotId": "SPT-BLR-01",
      "spotTitle": "Nexus Mall Adjacent Basement Park",
      "vehicleNumber": "KA 01 AB 1234",
      "customerName": "Aarav Patel",
      "startTime": "2026-11-05T09:00:00.000Z",
      "endTime": "2026-11-05T12:00:00.000Z",
      "slotNumber": "A-01",
      "baseAmount": 150,
      "platformFee": 23,
      "taxAmount": 4,
      "totalAmount": 154,
      "status": "active",
      "paymentStatus": "paid",
      "paymentMethod": "demo"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

### 5.2. `GET /admin/bookings/:id`
Retrieves detailed information for a single booking reservation.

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
  "startTime": "2026-11-05T09:00:00.000Z",
  "endTime": "2026-11-05T12:00:00.000Z",
  "bookingType": "hourly",
  "baseAmount": 150,
  "taxAmount": 4,
  "platformFee": 23,
  "hostEarnings": 127,
  "totalAmount": 154,
  "paymentMethod": "demo",
  "paymentStatus": "paid",
  "status": "active",
  "createdAt": "2026-11-05T07:30:00.000Z"
}
```

### 5.3. `GET /admin/parking-spaces/:id/available-slots`
Fetches available bays for a given parking facility, time window, and vehicle category.

**Query Parameters:**
- `start` (ISO timestamp)
- `end` (ISO timestamp)
- `vehicleCategory` (`2_wheeler` | `4_wheeler` | `ev_charging`)

**Response (200 OK):**
```json
[
  {
    "slotId": "SPT-BLR-01-A-01",
    "code": "A-01",
    "category": "4_wheeler"
  }
]
```

### 5.4. `POST /admin/bookings`
Creates a confirmed parking reservation.
> **Payment Flow Note**: In production, the server creates the booking only after payment verification via the payment gateway and may return a payment order. In demo mode, the demo payment modal intercepts the flow and sets `paymentMethod: 'demo'` and `paymentStatus: 'paid'`. `paymentChannel` is not collected on the form.

**Request Body:**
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
  "slotId": "A-01",
  "start": "2026-11-05T10:00:00.000Z",
  "end": "2026-11-05T13:00:00.000Z"
}
```

**Response (201 Created):**
```json
{
  "id": "BK-2026-4402",
  "spotId": "SPT-BLR-01",
  "spotTitle": "Nexus Mall Adjacent Basement Park",
  "vehicleNumber": "KA 01 AB 1234",
  "customerName": "Aarav Patel",
  "slotNumber": "A-01",
  "startTime": "2026-11-05T10:00:00.000Z",
  "endTime": "2026-11-05T13:00:00.000Z",
  "baseAmount": 150,
  "taxAmount": 4,
  "platformFee": 23,
  "hostEarnings": 127,
  "totalAmount": 154,
  "paymentMethod": "demo",
  "paymentStatus": "paid",
  "status": "confirmed",
  "createdAt": "2026-11-05T08:00:00.000Z"
}
```

### 5.5. `POST /admin/bookings/preview-reschedule`
Simulates a booking reschedule using the exact contract schema of the ParkMitra customer backend. Calculates duration deltas, parking extension costs, GST, and determines whether additional customer payment is required.

**Request Body:**
```json
{
  "bookingId": "BK-2026-9801",
  "bookingDate": "2026-11-05",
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
- `404 Not Found`: Booking not found
- `400 Bad Request`: Only confirmed bookings can be rescheduled
- `400 Bad Request`: Cannot reschedule reservation to a past date or time
- `400 Bad Request`: Invalid duration: End time must be after start time (min 30 mins)
- `409 Conflict`: Slot conflict: Slot already booked for this time window (`SLOT_CONFLICT`)
- `409 Conflict`: Vehicle conflict: Vehicle has an active reservation for this time window (`VEHICLE_CONFLICT`)

### 5.6. `POST /admin/bookings/confirm-reschedule`
Confirms the reschedule request on the server. If `paymentRequired` is true, admin reschedule returns `409 PAYMENT_REQUIRED_NOT_SUPPORTED` because customer payment is not collected via the admin portal.

**Request Body:**
```json
{
  "bookingId": "BK-2026-9801",
  "bookingDate": "2026-11-05",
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
    "startTime": "2026-11-05T10:00:00.000Z",
    "endTime": "2026-11-05T13:00:00.000Z",
    "status": "confirmed"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Reschedule reason must be at least 10 characters long
- `409 Conflict`: `PAYMENT_REQUIRED_NOT_SUPPORTED` — When `paymentRequired` is true. Customer must perform paid extensions via the ParkMitra mobile app.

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

**Response (`GET /admin/locations/states/KA/cities`):**
```json
["Bengaluru", "Mysuru", "Hubballi", "Mangaluru", "Belagavi"]
```

---

## 6. Dashboard & Analytics

### 6.1. `GET /admin/dashboard`
Fetches consolidated dashboard KPIs, live occupancy metrics, operational alerts, and monthly trends.

**Query Parameters:**
- `month` (string, optional, e.g. `2026-11` or `ALL`)

**Response (200 OK):**
```json
{
  "stats": {
    "totalBookings": 128,
    "activeBookings": 14,
    "parkedNow": 14,
    "pendingVerifications": 3,
    "monthlyRevenueINR": 48250,
    "pendingPayoutsINR": 34100,
    "liveFacilities": 18
  },
  "occupancyByCity": [
    { "city": "Bengaluru", "occupied": 42, "total": 60, "percentage": 70 },
    { "city": "Mumbai", "occupied": 28, "total": 45, "percentage": 62 }
  ],
  "recentActivity": [
    {
      "id": "ACT-01",
      "type": "booking_confirmed",
      "timestamp": "2026-11-05T08:30:00Z",
      "message": "Booking #BK-2026-4402 created at Nexus Mall"
    }
  ]
}
```

---

## 7. Parking Spots & Verification Endpoints

### 7.1. `GET /admin/spots`
Retrieves list of parking spots with verification filter, search query, and pagination.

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
      "hostName": "Sunil Rao",
      "city": "Bengaluru",
      "area": "Koramangala",
      "hourlyRate": 50,
      "verificationStatus": "approved",
      "isLive": true,
      "commissionPercent": 15
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

### 7.2. `GET /admin/spots/:id`
Retrieves detailed information for a single parking spot including slot inventory and inspection records.

**Response (200 OK):**
```json
{
  "id": "SPT-BLR-01",
  "title": "Nexus Mall Adjacent Basement Park",
  "hostId": "HST-101",
  "hostName": "Sunil Rao",
  "hostPhone": "+91 98450 12345",
  "address": "Koramangala 5th Block, Near Nexus Mall",
  "city": "Bengaluru",
  "area": "Koramangala",
  "hourlyRate": 50,
  "capacity": { "fourWheeler": 16, "twoWheeler": 25, "evCharging": 4 },
  "verificationStatus": "approved",
  "isLive": true,
  "commissionPercent": 15,
  "inspectionRecords": []
}
```

### 7.3. `GET /admin/verification-checklist`
Retrieves global verification checklist items shared across all parking spaces.

**Response (200 OK):**
```json
[
  {
    "id": "CHK-001",
    "label": "Proof of Ownership or Lease Agreement",
    "description": "Electricity bill, property tax receipt, registered lease or society NOC",
    "category": "Documents",
    "mandatory": true,
    "active": true,
    "order": 1
  }
]
```

### 7.4. `POST /admin/verification-checklist`
Creates a new verification checklist item. Restricted to Super Admin and Operations roles.

**Request Body:**
```json
{
  "label": "Fire extinguisher coverage",
  "description": "Certified class A/B/C extinguisher within 15 meters",
  "category": "Site inspection",
  "mandatory": true
}
```

### 7.5. `PATCH /admin/verification-checklist/:id`
Updates checklist item label, mandatory flag, or active state.

### 7.6. `PATCH /admin/verification-checklist/reorder`
Updates sort order of global checklist items.

**Request Body:**
```json
{
  "orderedIds": ["CHK-002", "CHK-001", "CHK-003"]
}
```

### 7.7. `PUT /admin/spots/:id/verification`
Updates item review states (`pending`, `verified`, `na`) and auditor remarks for a spot.

**Request Body:**
```json
{
  "items": [
    {
      "itemId": "CHK-001",
      "state": "verified"
    }
  ]
}
```

### 7.8. `POST /admin/spots/:id/verify`
Approves, rejects, or requests clarification for a parking spot.

**Request Body:**
```json
{
  "status": "approved",
  "verificationNotes": "On-site inspection completed. All mandatory safety checks verified."
}
```

### 7.9. `PATCH /admin/spots/:id/commission`
Updates spot-specific platform commission percentage (0–100).

**Request Body:**
```json
{
  "commissionPercent": 15.5
}
```

### 7.10. `PATCH /admin/spots/:id/live-status`
Toggles whether an approved spot is live and visible to customers.

**Request Body:**
```json
{
  "isLive": true
}
```

---

## 8. Revenue & Settlements Endpoints

### 8.1. `GET /admin/revenue/stats`
**Query Parameters:** `month` (e.g. `2026-11` or `ALL`)  
**Response (200 OK):** Returns monthly platform revenue, host earnings, and GST liability.

### 8.2. `GET /admin/revenue/payouts`
**Query Parameters:** `month`, `status`, `page`, `limit`  
**Response (200 OK):** Returns paginated host settlement payouts.

### 8.3. `POST /admin/revenue/payouts/:id/disburse`
Disburses a single host payout with transaction reference.

### 8.4. `POST /admin/revenue/payouts/bulk-disburse`
Batch settles all pending host payouts for a given billing month.

---

## 9. Audit Logs

### 9.1. `GET /admin/audit-logs`
Retrieves immutable administrative audit logs with pagination and action filtering.

**Query Parameters:**
- `page` (integer, default: 1)
- `limit` (integer, default: 20)
- `action` (string, optional, e.g. `BOOKING_RESCHEDULED`, `PRICING_UPDATED`)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "AUD-991",
      "action": "BOOKING_RESCHEDULED",
      "targetType": "booking",
      "targetId": "BK-2026-9801",
      "details": "Rescheduled reservation to 2026-11-05T10:00:00.000Z",
      "adminName": "Kunal Verma (Super Admin)",
      "timestamp": "2026-11-05T08:35:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```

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
Uploads a promotional banner image file (multipart/form-data: JPG, PNG, WebP <= 2MB). Returns the hosted image URL.

**Request:** `multipart/form-data` with `file` field.

**Response (201 Created):**
```json
{
  "url": "https://cdn.parkmitra.co.in/banners/upload_20261105_77fa.webp"
}
```

### 10.3. `POST /admin/banners`
Creates a new promotional banner record.

**Request Body:**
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

**Response (201 Created):**
```json
{
  "id": "BNR-004",
  "title": "Weekend EV Supercharging Pass",
  "isActive": true,
  "status": "scheduled"
}
```

### 10.4. `PATCH /admin/banners/:id`
Updates banner attributes, schedule dates, or visibility toggle.

### 10.5. `PATCH /admin/banners/reorder`
Updates sequential display order across promotional banners.

### 10.6. `DELETE /admin/banners/:id`
Permanently deletes a promotional banner.

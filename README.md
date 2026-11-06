# ParkMitra Admin Portal

> **Enterprise Operations & Financial Management Platform**  
> Companion admin system for the **ParkMitra** smart parking ecosystem ([dev.parkmitra.co.in](https://dev.parkmitra.co.in/search) / [GitHub: park-share](https://github.com/tuharhirawat/park-share)).

---

## 1. System Overview

The **ParkMitra Admin Portal** provides a centralized command center for managing urban parking operations, reviewing and onboarding property hosts, resolving driver disputes, and processing monthly revenue settlements across Indian metro hubs (Bengaluru, Mumbai, Delhi NCR, Pune, and Hyderabad).

### Target Personas & Use Cases
- **Operations Leads & Kiosk Staff**: Monitor live slot occupancies, check-in and check-out vehicles, manage overstays, and issue manual walk-in parking passes.
- **Field & Onboarding Officers**: Inspect photographic evidence and property deeds, execute mandatory safety checklists, and approve parking spots to go live.
- **Finance & Accounts Team**: Track Gross Booking Value (GBV), calculate ParkMitra platform commission splits (10%–20%), compute 18% GST on service fees, disburse host payouts via NEFT/UPI, and export monthly audit CSVs and tax statements.

---

## 2. Architecture & Tech Stack

```
├── docs/
│   └── API_CONTRACT.md      # Complete REST API Contract with JSON request/response examples
├── src/
│   ├── assets/images/       # High-fidelity parking facility visual assets
│   ├── components/          # Modular UI views, data tables, and modal dialogs
│   │   ├── Sidebar.tsx              # Role-aware operations navigation & real-time alerts
│   │   ├── TopNav.tsx               # Contextual breadcrumb, live IST clock, admin profile & logout
│   │   ├── DashboardOverview.tsx    # Live KPIs, active vehicles & revenue metrics
│   │   ├── BookingsManager.tsx      # Booking data grid, lifecycle & overstay engine
│   │   ├── SpotVerificationQueue.tsx# Host KYC, document review & 5-point checklist
│   │   ├── SpotsDirectory.tsx       # Parking facility inventory & live/pause switches
│   │   ├── UsersManager.tsx         # User directory (28+ users), KYC, block/unblock & admin notes
│   │   ├── RevenueReports.tsx       # Monthly statements, CSV export & host settlements
│   │   ├── SettingsView.tsx         # react-hook-form + zod pricing, company, team & profile settings
│   │   ├── LoginView.tsx            # /login mock auth screen with route protection & persona login
│   │   ├── ReceiptModal.tsx         # Digital parking pass & tax invoice with dynamic company info
│   │   ├── ManualBookingModal.tsx   # Walk-in reservation & kiosk pass issuer
│   │   └── AuditLogsView.tsx        # Security & event audit trail
│   ├── context/
│   │   └── AdminContext.tsx         # Global state & RBAC auth using async services
│   ├── data/
│   │   └── mockData.ts              # Domain dataset (Indian metro parking hubs, 28 users, 5 team members)
│   ├── services/                    # Async service layer with ~300ms delay & TODO(API) contract comments
│   │   ├── apiClient.ts             # Axios instance with withCredentials: true for HttpOnly cookie auth
│   │   ├── authService.ts           # Login, logout, getSession (/admin/auth/me) & profile
│   │   ├── dashboardService.ts      # Aggregated metrics, active vehicles & hub distribution
│   │   ├── bookingsService.ts       # Paginated bookings, automatic status, preview/confirm reschedule
│   │   ├── paymentService.ts        # collectPayment abstraction isolating demo payment from booking form
│   │   ├── spotsService.ts          # Spot verification, checklist, document KYC & live switches
│   │   ├── revenueService.ts        # Monthly financials, host payouts & CSV generator
│   │   ├── auditService.ts          # Immutable security event log
│   │   ├── usersService.ts          # Paginated users, block/unblock & staff notes
│   │   └── settingsService.ts       # Pricing rules, company registration & team roster
│   ├── types/
│   │   ├── index.ts                 # Domain entity types
│   │   └── api.ts                   # PaginatedResponse<T>, Request & Response envelopes
│   ├── utils/
│   │   ├── revenue.ts               # Settings-driven commission, financial formulas & CSV export
│   │   ├── revenue.test.ts          # Node test suite (5 pure logic tests passing via node:test)
│   │   └── verification.ts          # Spot verification rules & compliance checks
│   ├── App.tsx                      # Root admin layout, route protection & screen router
│   ├── index.css                    # Design token CSS variables & Tailwind CSS v4 styling
│   └── main.tsx                     # React 19 application entry point
```

- **Frontend Framework**: React 19 (SPA on Vite 8) with TypeScript.
- **Form Management & Validation**: `react-hook-form` paired with `zod` and `@hookform/resolvers` for dirty-state detection and client-side validation.
- **Styling & Design System**: Tailwind CSS v4 design tokens (`data-palette="teal"` / `"amber"`), Plus Jakarta Sans, JetBrains Mono.
- **Async Service Layer**: Dedicated services in `src/services/` wrapping `localStorage` with ~300ms simulated latency and documented via `docs/API_CONTRACT.md`.
- **Unit Testing**: Decoupled financial logic in `src/utils/revenue.ts` tested using Node's built-in test runner (`node:test`).


---

## 3. Core Modules & Feature Walkthrough

### 3.1. Executive Dashboard (Operations Command Center)
- **Top KPI Cards**:
  - **Gross Booking Value (GBV)**: Monthly financial volume with month-over-month percentage growth indicator.
  - **Platform Commission**: Net revenue generated from the standard 15% platform fee, including 18% GST collected on service charges.
  - **Active Parked Vehicles**: Real-time counter of checked-in vehicles compared against total network slot capacity (250+ bays).
  - **Spot Verification Backlog**: Real-time counter of host submissions awaiting review.
- **Live Vehicles On-Site**: Quick-action card displaying currently parked vehicles with 1-click exit check-out and full booking details.
- **Pending Spot Queue Preview**: Direct access to newly submitted spots with photo thumbnails and host contacts.
- **Metro Hub Volumes**: Visual distribution breakdown for Bengaluru, Mumbai, Delhi NCR, Pune, and Hyderabad.
- **Payment Method Distribution**: Percentage share across UPI, Fastag RFID, Debit/Credit Cards, NetBanking, and Wallets.

---

### 3.2. User Bookings Management (`BookingsManager.tsx` & `NewBookingModal.tsx`)
- **Automatic Lifecycle & View-Only Operations Architecture**:
  - Booking status is computed dynamically in `bookingsService` from start/end times and the space's timezone (`Asia/Kolkata`): `Upcoming` (now < start), `Parked Now` (start <= now < end), `Completed` (now >= end), and `Cancelled`.
  - Stored status displays only `confirmed` and `cancelled` bookings (unpaid or abandoned checkouts are omitted).
  - Status tabs, dashboard counters, and sidebar badges automatically re-evaluate every 60 seconds without a page reload.
  - Overstay has been completely removed from portal scope (hosts settle overstay on the ground).
  - Status tabs: `All Bookings`, `Parked Now`, `Upcoming`, `Completed`, `Cancelled`.
  - Table and mobile cards provide **View**, **Reschedule**, and **Cancel** action controls.
- **Reschedule & Cancellation Controls (Super Admin & Operations Only)**:
  - **Reschedule**: Matches the customer backend schema. Preserves original slot and vehicle. For active bookings, locks date and start time so only the end time can be extended. 30-minute intervals (`STEP_DURATION`). Validates slot and vehicle conflicts, past dates/times, and displays an itemized price summary. Request payload: `{ bookingId, bookingDate, startTime, endTime, applyGraceExtension, reason }`. If an extension costs extra, returns `409 PAYMENT_REQUIRED_NOT_SUPPORTED` with an alert directing the customer to pay via their ParkMitra mobile app.
  - **Cancel**: Requires entering a mandatory reason of $\ge 10$ characters, followed by a high-severity `ConfirmDialog` warning if the vehicle is currently parked.
- **Read-Only Detail Modal**:
  - Customer & driver contact details (Name, masked/full phone, email).
  - Vehicle specifications (Registration plate, vehicle name, category).
  - Assigned parking facility and slot code (e.g. `Slot A-04`).
  - Scheduled time window (Start IST, End IST, duration, booking type).
  - Itemized tariff & settlement breakdown (Base tariff, platform commission, GST on fee, host earnings, total paid, payment method, payment status).
- **Single "New Booking" Button**:
  - Replaces duplicate buttons with a single, clear **New Booking** action on the Bookings page.
  - Completely eliminates "Walk-in / Kiosk" and "Gate Pass" terminology.
- **New Booking Modal Architecture (`NewBookingModal.tsx`)**:
  - **A. Driver Information (Top of Form)**:
    - Segmented toggle: `Existing ParkMitra user` (default) or `Not an existing user`.
    - *Existing User*: Search combobox requiring $\ge 3$ characters with 300ms debouncing, live loading indicator, empty state, and results showing name, city, and masked mobile (`+91 98765 ••••0`). Selecting a user auto-fills read-only name and mobile, fetches user vehicles, and provides a **Clear** button.
    - *Not an Existing User*: Manual fields for driver name, mobile (+91 10 digits validation), vehicle plate (Indian format validation), vehicle name, and vehicle category (`2_wheeler`, `4_wheeler`, `ev_charging`).
  - **B. Vehicle Selection**:
    - *Existing User*: Dropdown listing registered vehicles by plate number. Selecting auto-fills read-only vehicle name and category.
    - *No Vehicles On File Fallback*: Displays an informative notice (`No registered vehicles found on file for this user`) and enables manual vehicle entry for that booking.
  - **C. Facility & Time Window (Customer Portal Rules)**:
    - Parking facility dropdown (active live hubs with hourly rate preview).
    - Booking date picker (`min` set to space today) and start time picker in space timezone.
    - Duration in `STEP_DURATION` (30 min) steps with `clampDurationToStart` ensuring reservations never cross midnight.
    - Past dates and times blocked using the space timezone, displaying error: "Cannot schedule a booking in the past."
  - **D. Real-Time Slot Allocation**:
    - Dropdown of **AVAILABLE slots only**, queried dynamically from `spotsService.getAvailableSlots(spaceId, { start, end, vehicleCategory })`.
    - Double-booking is strictly prevented by comparing against all existing active and confirmed bookings in the target time window.
    - Disabled until Sections A, B, and C are completed. Displays empty state message (`No slots available for this time. Try a different time or facility`) if capacity is fully booked.
  - **E. Tariff & Estimated Charges (Payment Channel Removed)**:
    - Payment channel dropdown removed from the form.
    - Real-time tariff calculation card: Base tariff, platform commission %, GST % on convenience fee, and Total Payable.
  - **Demo Payment Step (`DemoPaymentModal.tsx` & `paymentService.ts`)**:
    - Submitting the form opens `DemoPaymentModal` with summary (facility, slot, driver, vehicle, window) and fee breakdown.
    - "Cancel payment": Closes modal, creates nothing, keeps form values.
    - "Mark as fully paid & create booking": Invokes `bookingsService.createBooking` setting `status: 'confirmed'`, `paymentStatus: 'paid'`, `paymentMethod: 'demo'`. Disables both buttons while saving.
    - Encapsulated behind `paymentService.collectPayment(amount, bookingDraft)` with `TODO(API)` for clean replacement by real gateway flow.

---

### 3.3. Parking Spot Verification Queue (`SpotVerificationQueue.tsx`)
- **Status Pipeline & Live Search**:
  - `Pending Review`: Combined queue mapping newly submitted (`pending`) and in-inspection (`under_review`) spaces, with unified header count.
  - `Clarification Needed`: Spaces where the host was asked to provide additional documents or install security lighting.
  - `Approved & Live`: Verified properties searchable in the driver app.
  - `Rejected`: Properties that failed safety or documentation guidelines.
  - **Live Search Bar**: Search spaces above the tabs by name, space ID, locality, city, or host name (case-insensitive, debounced by 300ms, applied across tabs with live tab count updates and empty state with "Clear search").
- **Global Verification Checklist Architecture**:
  - Replaces hardcoded per-space checklists and document upload toggles with a unified global checklist shared by all parking spaces.
  - Seeded from the 5-point site safety inspection and standard Indian property documents (BESCOM electricity bill, Society RWA NOC, Municipal Property Tax challan, and registered Lease deed).
  - **Checklist Manager Panel**: Accessible to Super Admin and Operations leads to add, edit, reorder (accessible up/down controls), and deactivate/reactivate items without hard-deleting.
- **Categorized Inspection & Approval Flow**:
  - During space review, active checklist items are displayed grouped by category (e.g. `Site inspection`, `Documents`).
  - Item review states: `Pending`, `Verified`, or `N/A`.
  - `N/A` is strictly prohibited on mandatory items and requires an auditor remark on optional items.
  - Displays verified by and timestamp, along with a live progress counter (`x of y verified`).
  - **Approve & Publish Live** is enabled strictly when every active mandatory checklist item is marked `Verified`.
  - On approval, creates an immutable historical snapshot (`itemLabel`, `state`, `verifiedBy`, `verifiedAt`, `remark`) stored with the space record.
- **Per-Space Numeric Commission Input**:
  - Replaces fixed buttons with a numeric percentage input (0%–100%, up to 2 decimal places) defaulting to platform commission.

---

### 3.4. Parking Inventory Directory (`SpotsDirectory.tsx`)
- View all active, paused, and maintenance parking facilities.
- Multi-vehicle capacity tracking: 4-Wheeler Car bays, 2-Wheeler slots, and EV Fast Charging points.
- Instant **Live / Pause Maintenance** toggle to temporarily hide lots during renovations or community events.

---

### 3.5. Revenue & Host Settlement Reports (`RevenueReports.tsx`)
- **Billing Period Selector**: November 2026 (Current), October 2026, September 2026, or All-Time Cumulative.
- **Platform Financial Totals**:
  - Gross Booking Value (GBV).
  - ParkMitra 15% Net Commission.
  - GST 18% collected on convenience fees (compliant with Indian tax guidelines).
  - Total host net disbursements.
- **Host Settlement Ledger**:
  - Payout ID, host contact details, masked bank account number, IFSC code, and UPI ID.
  - Individual **Disburse Now** action with auto-generated NEFT transaction reference.
  - Bulk **Disburse All Pending** action for automated batch settlement.
- **CSV Data Exporter**:
  - Generates a formatted CSV file (`ParkMitra_Revenue_Report_<month>_<date>.csv`) containing all booking records, tariffs, commission splits, and payment channels for accounting ingestion.
- **Official Monthly Tax & Platform Statement**:
  - Formatted printable document under Section 9(5) of the CGST Act and TDS Section 194-O with CIN, GSTIN, and digital authorization seal.

---

### 3.6. Operational Audit Trail (`AuditLogsView.tsx`)
- Immutable historical log of all critical administrator actions (Check-in, Check-out, Spot Approved, Spot Rejected, Overstay Resolved, Commission Updated, and Payout Disbursed) with exact Indian Standard Time (IST) timestamps.

---

### 3.7. User Directory Management (`UsersManager.tsx`)
- **28+ Realistic Indian Seed Profiles**: Drivers, hosts, and combined dual-role accounts across Bengaluru, Mumbai, Delhi NCR, Pune, Hyderabad, Chennai, and Kolkata.
- **Advanced Search & Multi-Parameter Filters**:
  - Debounced search (300ms) across name, email, mobile (`+91`), and user ID.
  - Combinable multi-select roles (`driver`, `host`, `both`) and statuses (`active`, `blocked`, `pending`).
  - Multi-select cities list with instant toggle chips.
  - KYC filter (`any`, `verified`, `unverified`) and spots-owned filter (`any`, `yes`, `no`).
  - Date joined range (`joinedFrom`, `joinedTo`) and bookings count range (`minBookings`, `maxBookings`).
  - Full synchronization with URL query parameters for bookmarkable and shareable filtered views.
- **Sortable Table Columns & Mobile Controls**:
  - Clickable table headers for Name, City, Status, Bookings count, and Joined date with accessible `aria-sort` attributes.
  - Mobile sort dropdown and Ascending/Descending toggle button.
- **Active Filter Chips & Empty State**:
  - Removable filter chips displayed horizontally above the table with live match counter and "Clear all filters" action.
  - Responsive mobile bottom sheet / slide-over containing all filter controls.
- **Detail Drawer (Overview, Bookings, Parking Spots)**:
  - **Overview Tab**: Contact details, lifetime bookings, rating stars, and KYC verification status.
  - **Bookings Tab**: Filtered list of parking reservations linked to the selected user.
  - **Parking Spots Tab**: Facilities owned by the host with capacities, tariffs, and live status.
  - *Admin notes feature, notes UI, and note endpoints removed.*
- **Account Actions**:
  - **Block User**: Outlined danger button opening a modal with mandatory suspension reason and audit logging.
  - **Unblock User**: Quick confirmation dialog to restore access.

---

### 3.8. Platform Settings & RBAC Team Management (`SettingsView.tsx`)
- **Form Architecture**: Built with `react-hook-form` and `zod` schema resolvers with dirty-state detection (`formState.isDirty`), visual "Unsaved Changes" indicators, accessible `ConfirmDialog` prompts, and toast feedback.
- **4 Tabbed Configuration Modules**:
  1. **Pricing & Rules**:
     - Platform default commission percentage: Numeric input (0%–100%, up to 2 decimal places, validated with Zod) replacing legacy 10/15/20 presets.
     - Commission audit history list: Tracks historical changes (old value $\to$ new value, changed by, timestamp). Note: Applies to new bookings only; existing bookings keep their creation-time snapshot.
     - Intermediary service tax (GST 18%).
     - Cancellation & refund tiers have been removed from the UI and backend types; overstay fees are collected on the ground by hosts.
  2. **Company & Invoices**:
     - Searchable Indian State combobox, followed by searchable City combobox (disabled until a state is chosen, filtered to that state). Powered by `locationsService` with 28 states + 8 UTs.
     - Postal PIN code validated strictly as 6 digits.
     - Official legal name, CIN, GSTIN, registered office address, support email, and helpline phone.
  3. **Admin Team & Permanent Super Admin Governance**:
     - **Permanent Super Admin**: Root authority is permanent, locked, and cannot be changed, removed, deactivated, blocked, deleted, or transferred. Displayed with a lock icon and "Permanent Root" badge.
     - **Add Admin Modal**: Replaces legacy invite flow. Operators search existing ParkMitra users (minimum 3 characters before search runs, debounced by 300ms, by name, mobile, email, or user ID) and assign functional roles (`Operations`, `Field Officer`, or `Finance`). Super Admin is never an assignable option.
     - **Role Change & Removal**: Staff rows allow changing roles and revoking administrative privileges with confirmation dialogs.
     - **Role-Based Access Control (RBAC)**:
       - **Super Admin**: Complete unrestricted access across all screens, staff management, promotional banners, and exclusive access to the Design System audit tab.
       - **Operations**: Dashboard, User Bookings, Promotional Banners, Parking Inventory, User Directory, Audit Trail, and Settings.
       - **Field Officer**: Dashboard, Spot Verification, Parking Inventory, and Settings.
       - **Finance**: Dashboard, Revenue & Payouts, Audit Trail, and Settings.
  4. **My Profile & Security**:
     - Update name, email, and phone.
     - Password change form with strength validation (min 8 chars, uppercase, digit).

---

### 3.9. Promotional Banners Screen (`BannersManager.tsx`, `/banners`)
- **Promotional Hero Banner Operations**:
  - Accessible to Super Admin and Operations roles via the sidebar navigation.
  - Table list showing banner thumbnail, title, status (`Live`, `Hidden`, `Scheduled`, `Expired`), display order, schedule window, and last modified metadata.
  - Show/Hide visibility toggle (`active: true/false`).
  - Delete action protected by `ConfirmDialog` with danger styling.
  - Up/Down order controls for instant sequential priority adjustment.
- **Drag-and-Drop Image Upload & Validation**:
  - Supports JPG, PNG, and WebP files up to 2MB.
  - Client-side canvas helper downscales large images to crisp high-fidelity WebP format for fast rendering.
  - Image alt text input for accessibility and screen readers.
- **Customer App Live Preview Carousel**:
  - Embedded real-time interactive preview simulating the customer app mobile experience.
  - Automatically omits hidden or out-of-schedule banners so operators see exactly what live drivers see.

---

### 3.10. Access Model & Role-Based Access Control (`LoginView.tsx`, `UnauthorizedView.tsx`)
- **No Signup Anywhere**: Eliminates all user registration / account creation from the admin portal. Only existing ParkMitra users can sign in using their ParkMitra account credentials.
- **Database-Assigned Super Admin**: Super Admin is assigned directly in the database and never through the portal. No API endpoint can create, assign, change, transfer, or remove Super Admin root authority.
- **Application Startup Flow (`GET /admin/auth/me`)**:
  - **No Session (401)**: Directs user to the `/login` view.
  - **Session with `role: null`**: Shows the dedicated **You don't have access to the admin portal** unauthorized page with a Logout button.
  - **Session with an Active Role**: Grants immediate access to authorized sections of the operations console.
- **Permanent Super Admin Protections**:
  - In the team roster, the Super Admin row displays a lock icon and a **Permanent Root** badge with role changes and deletion permanently disabled.
  - Super Admin never appears as an assignable role in the "Add Admin" or "Change Role" dialogs (only `operations`, `field_officer`, and `finance` are assignable).
  - The Design System token audit tab under Management is restricted strictly to the Super Admin.
- **Fixed Viewport Sidebar Layout**: The navigation sidebar is fixed to the viewport (`100dvh`) with internal scrolling for navigation items while the header and footer remain pinned. Main content scrolls independently with offset matching the sidebar width.

---

## 4. Financial Calculations & Rules Reference

| Metric | Formula | Configurable Settings Source |
| :--- | :--- | :--- |
| **Base Parking Tariff** | $\text{Duration (Hours)} \times \text{Spot Hourly Rate}$ | Facility hourly rate |
| **ParkMitra Commission** | $\text{Base Tariff} \times \frac{\text{Commission \%}}{100}$ | Settings: `defaultCommissionPercent` (0%–100%, 2 decimals) |
| **GST (Indian Tax)** | $\text{Platform Commission} \times \frac{\text{GST \%}}{100}$ | Settings: `gstPercent` (default 18%) |
| **Host Net Earnings** | $\text{Base Tariff} - \text{Platform Commission}$ | Net earnings credited to host |
| **Driver Total Paid** | $\text{Base Tariff} + \text{GST}$ | Total checkout tariff |

*Note: Platform commission is snapshotted upon booking creation. Overstay penalty calculations are handled on the ground by hosts.*

---

## 5. Verification & Testing Guide

### 5.1. Pure Logic Unit Tests
Core calculation formulas and settings-driven rules are tested via Node's test runner:
```bash
npx --yes tsx --test src/utils/revenue.test.ts
```
**5/5 Passing Unit Tests Covering:**
1. Default platform commission (15%) and 18% GST tax calculation.
2. Indian Rupee currency formatting (`₹` symbol with lakh/crore grouping).
3. Multi-hub monthly aggregation and payment gateway breakdowns.
4. Settings-driven commission rate overrides (e.g. 20%) and custom GST rates (e.g. 28%).
5. Cancellation refund calculation stub for API parity.

### 5.2. API Contract Specification
Full HTTP endpoints, request payloads, query parameters, and JSON response envelopes are documented in [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).


### 5.2. Compilation & Linting
Verify TypeScript integrity:
```bash
npm run lint
# or
npx tsc --noEmit
```

### 5.3. Development Server
Run the local dev server:
```bash
npm run dev
```
Accessible at `http://localhost:3000`.

---

## 6. Design Token System & Theming Architecture

The portal employs a calm, quiet operations design token architecture defined in `src/index.css`. Hardcoded hex color values are replaced by design tokens across all views, data tables, dialogs, charts, badges, and skeletons. The visual hierarchy enforces an accent pixel budget of under ~5% to maintain a focused, enterprise-grade command interface.

### 6.1. Brand Anchoring & Universal Dark Ink Sidebar
- **Dark Ink Sidebar**: The primary navigation sidebar maintains a consistent dark ink anchor (`--sidebar-bg: #0C0F12`, `--sidebar-surface-2: #171C21`, `--sidebar-border: #20272D`, inactive text `#9AA5AF`, active text `#F1F4F5`) across both Light and Dark themes, establishing a steady structural anchor.
- **Theme Modes**: Supports `Light`, `Dark`, and `System` (auto-detects `prefers-color-scheme`). Persisted in `localStorage` (`parkmitra_theme`).
- **Zero Flash of Wrong Theme**: `index.html` includes an inline execution script that resolves theme preference and sets `.dark` class, `color-scheme`, and `<meta name="theme-color">` before the first browser paint.
- **Strict A4 Print Styling**: All printable artifacts (Digital Parking Pass, Tax Invoices, Monthly Revenue Statement) force clean black text on crisp white background (`#14181B` on `#FFFFFF`).

### 6.2. Palette Tokens Reference

The application supports two interchangeable color schemes toggled via `data-palette="teal"` (default) or `data-palette="amber"`:

| Token Name | Teal Dark | Teal Light | Amber Dark | Amber Light | Functional Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--bg` | `#0E1114` | `#F4F5F5` | `#0E1114` | `#F4F5F5` | Global page canvas background |
| `--surface` | `#151A1F` | `#FFFFFF` | `#151A1F` | `#FFFFFF` | Cards, tables, modals |
| `--surface-2` | `#1C2228` | `#F8F9F9` | `#1C2228` | `#F8F9F9` | Elevated panels, hover rows, inputs |
| `--border` | `#263039` | `#E3E6E8` | `#263039` | `#E3E6E8` | 1px hairline dividers & outlines |
| `--border-strong` | `#34414C` | `#CBD1D5` | `#34414C` | `#CBD1D5` | Emphasized outlines & chips |
| `--text` | `#E8ECEF` | `#14181B` | `#E8ECEF` | `#14181B` | Primary high-contrast typography |
| `--text-muted` | `#9AA5AF` | `#566067` | `#9AA5AF` | `#566067` | Secondary metadata & column headers |
| `--text-subtle` | `#75808A` | `#6B7680` | `#75808A` | `#6B7680` | Captions, breadcrumbs & timestamps |
| `--accent` | `#14B8A6` | `#0F766E` | `#F2B33D` | `#B45309` | Singular primary action per screen |
| `--on-accent` | `#04201C` | `#FFFFFF` | `#1A1203` | `#FFFFFF` | Accessible text on accent fills |
| `--accent-hover` | `#2DD4BF` | `#115E59` | `#F7C566` | `#92400E` | Button hover state |
| `--accent-text` | `#5EEAD4` | `#0F766E` | `#F5C461` | `#B45309` | Sparse text highlights & charts |
| `--accent-subtle` | `rgba(20,184,166,0.12)` | `rgba(15,118,110,0.08)` | `rgba(242,179,61,0.12)` | `rgba(180,83,9,0.08)` | Subtle tints |
| `--focus-ring` | `#5EEAD4` | `#0F766E` | `#F5C461` | `#B45309` | Keyboard focus indicator |

### 6.3. Visual Hierarchy & Accent Usage Rules

To avoid visual fatigue and template look, the accent color is restricted to &lt;5% of total screen pixels:
- **Permitted Accent Placements**:
  - Exactly ONE primary button per screen or dialog (e.g., `+ Walk-in Booking`, `Generate Statement`, `Issue Gate Pass`).
  - Active navigation state: Subtle tint (`--sidebar-surface-2`) with a clean 2px left accent bar and brighter text (`#F1F4F5`), NOT a solid heavy block.
  - Selected tab underline or active segment indicator.
  - Checked checkbox or active toggle state.
  - Keyboard focus rings (`--focus-ring`).
  - Highlighted series in complex multi-line charts.
- **Strictly Neutralized Elements (No Accent Permitted)**:
  - KPI numbers (must use `--text` with tabular numerals).
  - KPI icons (all use uniform `--text-subtle` across all cards, no rainbow icons).
  - Alert banners (neutral surface with 3px left border in `--status-warning`, warning icon, and neutral action buttons).
  - Table text, headings, and card outlines.
  - Repeated row actions ("Inspect", "Details", "View all") must be neutral ghost or surface buttons.
  - Tags and role badges (e.g. `ADMIN`, `SUPER ADMIN`) must use neutral outlined chips (`bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border-strong)]`).

### 6.4. Semantic Status Tokens (Always Paired with Icon + Text Label)

Semantic status tokens use calibrated tints (~12% opacity in dark mode, ~8% opacity in light mode) and guaranteed WCAG AA contrast:
- **Success** (`#3DD68C` dark / `#15803D` light): Active check-ins, approved spots, paid settlements.
- **Warning** (`#F5B83D` dark / `#A16207` light): Overstay grace periods, clarification requests, alerts.
- **Info** (`#6CB6FF` dark / `#1D4ED8` light): Under inspection, advance scheduled bookings.
- **Danger** (`#FF7A7A` dark / `#B91C1C` light): Outlined destructive actions (Reject Spot, Block User, Cancel Booking) with explicit icons and confirmation dialogs.

---

## 7. Responsive Architecture & Multi-Device QA Matrix

The portal is built mobile-first and guarantees zero horizontal scroll from 320px up to 2560px ultra-wide monitors.

| Viewport Width | Form Factor | Navigation Behavior | Data Display Layout | Action Elements |
| :--- | :--- | :--- | :--- | :--- |
| **320px – 480px** | Phones (iPhone SE, Android) | Hamburger button $\to$ off-canvas animated drawer with focus trap & Esc listener | Stacked cards with key metrics (vehicle plate, driver, tariff, status) | $\ge 44\text{px}$ touch targets, $16\text{px}$ inputs (iOS auto-zoom prevention) |
| **480px – 767px** | Large Phones & Small Tablets | Off-canvas drawer; compact top bar | Stacked card rows; bottom sheet filters dialog | Two-column KPI metric cards |
| **768px – 1023px** | Tablets (iPad Mini / Air) | Collapsed icon rail with hover tooltip flyouts | Full horizontal scrolling table with sticky headers | Compact inline table action buttons |
| **1024px – 1440px** | Laptops & Desktops | Full 280px collapsible sidebar | Complete data grid with column sorting & multi-filter toolbar | Full action buttons & detail inspectors |
| **1440px – 2560px** | Monitors & Ultra-Wide | Full sidebar with centered content frame (`max-w-[1440px]`) | 4-column KPI cards grid, dual-column analytics charts | Generous desktop padding (32px) |

### 7.1. Clean Route URLs & 404 Not Found Handling

The portal uses simple clean URLs with HTML5 History synchronization:
- `/login` — Sign-in portal
- `/overview` — Operations Overview & Live KPIs
- `/bookings` — Vehicle Bookings Management
- `/spot-verification` — Spot Verification Queue
- `/spots-directory` — Parking Inventory Directory
- `/users` — User & Driver Directory
- `/banners` — Promotional Hero Banners
- `/revenue-reports` — Revenue & Financial Statements
- `/audit-logs` — Audit Trail & Security Logs
- `/settings` — Platform Settings & Team Management
- `/design` — Dev-Only Design System Audit (Super Admin only)

**Route Resolution & Protection Rules**:
1. **Invalid / Unknown URLs**: When an address does not match any valid route (e.g. `/unknown-page`, `/random/test`), a simple, token-compliant **404 Not Found** screen is rendered directly. The browser URL is preserved without redirecting to `/overview`.
2. **Valid but Unauthorized URLs**: When a logged-in administrator visits a valid route that their role cannot access (e.g., a Field Officer accessing `/revenue-reports`), the existing **Unauthorized Page** is displayed while keeping the URL intact in the address bar.
3. **Session with Role Null**: Users authenticated without an active administrative role continue to see the dedicated Access Restricted view.

---

## 8. Ongoing Maintenance & Contribution Rules

Going forward, **this `README.md` must be updated on every subsequent change or feature addition**:
1. Whenever a new feature, screen, or route is introduced, add its description to Section 3.
2. Whenever financial calculation formulas, commission models, or tax logic change, update Section 4.
3. Whenever new test suites or modules are created, document them under Section 5.
4. Whenever design tokens, palettes, or responsive breakpoints change, update Section 6 and Section 7.
5. Ensure all code modifications pass `npm test` (`npx tsx --test src/utils/*.test.ts`, 10 tests) and `tsc --noEmit`.

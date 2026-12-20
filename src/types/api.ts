/**
 * API Contract types and interfaces for the ParkMitra Admin Portal.
 * All service functions return these structured response types.
 */

import {
  Booking,
  ParkingSpot,
  HostPayout,
  VerificationStatus,
  BookingStatus as LegacyBookingStatus,
} from './index';
import {
  BookingStatus as RealBookingStatus,
  PayoutStatus,
  RefundStatus,
} from '../constants/statuses';

// ---------------------------------------------------------------------------
// Generic Wrappers
// ---------------------------------------------------------------------------

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T = void> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

// ---------------------------------------------------------------------------
// Authentication & Team Roles
// ---------------------------------------------------------------------------

export type UserRole =
  | 'user'
  | 'host'
  | 'superadmin'
  | 'admin'
  | 'finance'
  | 'operations'
  | 'fieldofficer'
  | 'moderator'
  | 'support';

export type AssignableAdminRole = Exclude<
  UserRole,
  'user' | 'host' | 'superadmin'
>;

export type AdminRole = Exclude<
  UserRole,
  'user' | 'host'
>;

export interface AdminUser {
  userId: string;
  fullName: string;
  email: string;
  mobileNumber: string | null;
  role: AdminRole;
  // Backward compatibility fields
  id?: string;
  name?: string;
  title?: string;
  phone?: string;
  status?: 'active' | 'deactivated';
}

export interface AddAdminRequest {
  userId: string;
  role: AssignableAdminRole;
}

export interface UpdateAdminRoleRequest {
  role: AssignableAdminRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  admin: AdminUser;
}

export interface UpdateProfileRequest {
  name: string;
  email: string;
  phone?: string;
}

export interface ChangePasswordRequest {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

// ---------------------------------------------------------------------------
// Users (Drivers & Hosts)
// ---------------------------------------------------------------------------

export type UserAccountRole = 'driver' | 'host' | 'both';
export type UserAccountStatus = 'active' | 'blocked' | 'pending';

export interface User {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserAccountRole;
  city: string;
  status: UserAccountStatus;
  joinedDate: string;
  totalBookings: number;
  totalSpotsOwned?: number;
  avatar?: string;
  blockReason?: string;
  blockedAt?: string;
  blockedBy?: string;
  rating?: number | null;
  phoneVerified?: boolean;
}

export interface UsersQuery {
  page?: number;
  limit?: number;
  search?: string;
  roles?: UserAccountRole[];
  statuses?: UserAccountStatus[];
  cities?: string[];
  phoneVerified?: 'any' | 'verified' | 'unverified' | 'yes' | 'no';
  hasSpots?: 'any' | 'yes' | 'no';
  joinedFrom?: string;
  joinedTo?: string;
  minBookings?: number;
  maxBookings?: number;
  sortBy?: 'name' | 'joinedDate' | 'totalBookings' | 'city' | 'status';
  sortOrder?: 'asc' | 'desc';
  // legacy backward compat
  role?: UserAccountRole | 'all';
  status?: UserAccountStatus | 'all';
  city?: string | 'all';
}

export interface UpdateUserStatusRequest {
  status: UserAccountStatus;
  reason?: string;
}

// ---------------------------------------------------------------------------
// Global Verification Checklist Requests
// ---------------------------------------------------------------------------

export interface AddChecklistItemRequest {
  label: string;
  description?: string;
  category: string;
  mandatory: boolean;
}

export interface UpdateChecklistItemRequest {
  label?: string;
  description?: string;
  mandatory?: boolean;
  active?: boolean;
}

export interface ReorderChecklistRequest {
  orderedIds: string[];
}

export interface UpdateSpotVerificationRequest {
  items: {
    itemId: string;
    state: 'pending' | 'verified' | 'na';
    remark?: string;
  }[];
}

export interface PricingSettings {
  defaultCommissionPercent: number; // default 15
  gstPercent: number; // default 18
}

// ---------------------------------------------------------------------------
// Banners & Promotional Campaigns
// ---------------------------------------------------------------------------

export interface CreateBannerRequest {
  title: string;
  imageUrl: string;
  altText: string;
  linkUrl?: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
}

export interface UpdateBannerRequest {
  title?: string;
  imageUrl?: string;
  altText?: string;
  linkUrl?: string;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export interface ReorderBannersRequest {
  orderedIds: string[];
}

// ---------------------------------------------------------------------------
// Cancellation DTOs
// ---------------------------------------------------------------------------

export interface CancelBookingRequest {
  reason: string;
}

export interface CancelBookingResponse {
  success: boolean;
  message: string;
  refundAmount?: number;
  refundStatus?: string;
}

export interface CompanyDetails {
  legalName: string;
  cin: string;
  gstin: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  supportEmail: string;
  supportPhone: string;
  website: string;
}

export interface InviteTeamMemberRequest {
  name: string;
  email: string;
  role: AssignableAdminRole;
  title: string;
}

export interface UpdateTeamMemberRequest {
  name?: string;
  role?: AssignableAdminRole;
  title?: string;
  status?: 'active' | 'deactivated';
}

// ---------------------------------------------------------------------------
// Bookings & Spots Queries
// ---------------------------------------------------------------------------

export interface BookingsQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: LegacyBookingStatus | 'all';
  city?: string | 'all';
  spotId?: string;
  paymentMethod?: string | 'all';
}

export interface SpotsQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: VerificationStatus | 'all';
  city?: string | 'all';
  spotType?: string | 'all';
}

// ---------------------------------------------------------------------------
// New Booking & Vehicle Management Types
// ---------------------------------------------------------------------------

export type VehicleCategory = '2_wheeler' | '4_wheeler' | 'ev_charging';

export interface UserVehicle {
  id: string;
  plate: string;
  name: string;
  category: VehicleCategory;
}

export interface AvailableSlot {
  slotId: string;
  code: string;
  category: VehicleCategory;
}

export interface AvailableSlotsQuery {
  start: string;
  end: string;
  vehicleCategory: VehicleCategory;
}

export interface CreateBookingRequest {
  driver: {
    userId?: string;
    name: string;
    mobile: string;
  };
  vehicle: {
    vehicleId?: string;
    plate: string;
    name: string;
    category: VehicleCategory;
  };
  spaceId: string;
  slotId: string;
  start: string;
  end: string;
  paymentMethod?: string;
  paymentChannel?: string;
  paymentReference?: string;
}

export interface BannerUploadResponse {
  url: string;
}

export interface SpotImageUploadResponse {
  url: string;
}

// ---------------------------------------------------------------------------
// Admin Directory Types (GET /admin/users, /admin/users/{id}, etc.)
// ---------------------------------------------------------------------------

export type DirectoryUserRole = 'user' | 'host';
export type DirectoryUserStatus = 'active' | 'blocked';

export interface AdminDirectoryUser {
  id: string; // GUID
  name: string;
  email: string;
  mobile: string;
  role: DirectoryUserRole;
  status: DirectoryUserStatus;
  joinedDate: string; // "yyyy-MM-dd"
  totalBookings: number;
  totalSpotsOwned: number;
  phoneVerified: boolean;
  rating: number | null;
}

export interface AdminDirectoryUserDetail extends AdminDirectoryUser {
  blockReason: string | null;
  blockedAt: string | null;
  blockedBy: string | null;
}

export type DirectoryBookingStatus = RealBookingStatus | string;

export interface AdminDirectoryBooking {
  id: string;
  spotId: string;
  spotTitle: string;
  vehicleNumber: string | null;
  bookingDate: string; // "yyyy-MM-dd"
  startTime: string;   // "HH:mm:ss"
  endTime: string;     // "HH:mm:ss"
  totalAmount: number;
  status: DirectoryBookingStatus;
}

export type DirectorySpotVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface AdminDirectorySpot {
  id: string;
  title: string;
  address: string;
  city: string;
  pricePerHour: number;
  verificationStatus: DirectorySpotVerificationStatus;
  isLive: boolean;
  createdAt: string;
}

export interface AdminUsersQuery {
  search?: string;
  roles?: DirectoryUserRole[];
  statuses?: DirectoryUserStatus[];
  phoneVerified?: 'any' | 'yes' | 'no';
  hasSpots?: 'yes' | 'no' | 'any';
  joinedFrom?: string; // "yyyy-MM-dd"
  joinedTo?: string;   // "yyyy-MM-dd"
  minBookings?: number;
  maxBookings?: number;
  sortBy?: 'name' | 'status' | 'totalBookings' | 'joinedDate';
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminUsersListResponse {
  data: AdminDirectoryUser[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  summary: {
    total: number;
    active: number;
    blocked: number;
  };
}

export interface AdminUserBookingsResponse {
  data: AdminDirectoryBooking[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminUserSpotsResponse {
  data: AdminDirectorySpot[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UpdateDirectoryUserStatusRequest {
  status: DirectoryUserStatus;
  reason?: string;
}

// ---------------------------------------------------------------------------
// Admin Bookings Screen Types (GET /admin/bookings, /admin/bookings/{id}, etc.)
// ---------------------------------------------------------------------------

export type AdminBookingStatus = RealBookingStatus;

export type AdminBookingVehicleType = 'car' | 'bike';

export type AdminBookingSortBy =
  | 'createdAt'
  | 'driver'
  | 'vehicle'
  | 'space'
  | 'owner'
  | 'city'
  | 'slot'
  | 'startTime'
  | 'amount'
  | 'status';

export interface AdminBookingListItem {
  id: string;
  bookingReference?: string | null;
  driverName: string;
  driverMobile: string | null;
  vehicleNumber: string | null;
  vehicleType: AdminBookingVehicleType | string;
  spaceId?: string;
  spaceTitle: string;
  city: string;
  ownerName: string;
  slotLabel: string | null;
  bookingDate: string; // "yyyy-MM-dd" parking space local wall-clock
  startTime: string;   // "HH:mm:ss" parking space local wall-clock
  endTime: string;     // "HH:mm:ss" parking space local wall-clock
  durationMinutes?: number | null;
  totalAmount: number;
  status: AdminBookingStatus;
  createdAt: string;   // ISO-8601 UTC
  isCreatedByAdmin?: boolean;
  refundStatus?: RefundStatus | null;
  refundAmount?: number | null;
}

export interface AdminBookingPayment {
  id: string;
  type: string;
  status: string;
  basePrice: number | null;
  hostCommission: number | null;
  platformFee: number | null;
  gst: number | null;
  hostPayout: number | null;
  totalPayable: number | null;
  refundAmount: number | null;
  createdAt: string;
  verifiedAt: string | null;
}

export interface AdminBookingDetail extends AdminBookingListItem {
  driverEmail: string | null;
  spaceAddress: string;
  ownerMobile: string | null;
  ownerEmail: string | null;
  createdByAdminName?: string | null;
  cancelledAt?: string | null;
  isCancelledByAdmin?: boolean;
  cancelledByAdminName?: string | null;
  cancellationReason?: string | null;
  refundAmount?: number | null;
  refundStatus?: RefundStatus | null;
  payments: AdminBookingPayment[];
}

export interface AdminBookingCounts {
  all: number;
  upcoming: number;
  active: number;
  completed: number;
  cancelled: number;
  refunded: number;
}

export interface AdminBookingsQuery {
  search?: string;
  status?: AdminBookingStatus | 'all';
  city?: string;
  vehicleType?: AdminBookingVehicleType | 'all';
  dateFrom?: string; // "yyyy-MM-dd"
  dateTo?: string;   // "yyyy-MM-dd"
  sortBy?: AdminBookingSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminBookingsListResponse {
  data: AdminBookingListItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  counts: AdminBookingCounts;
}

export interface AdminBookingsFilterOptionsResponse {
  cities: string[];
}

export interface AdminBookingSpaceOption {
  id: string;
  title: string;
  address: string;
  city: string;
  timezone: string;
  pricePerHour: number;
  pricePerDay: number | null;
  vehicleTypes: AdminBookingVehicleType[];
}

export interface AdminBookingAvailableSpacesResponse {
  data: AdminBookingSpaceOption[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminBookingUserVehicleOption {
  id: string;
  vehicleType: AdminBookingVehicleType;
  brandModel: string;
  registrationNumber: string;
  isBooked: boolean;
}

export interface AdminBookingAvailableSlotOption {
  id: string;
  label: string;
  vehicleType: AdminBookingVehicleType;
}

export interface AdminBookingPricePreview {
  durationMinutes: number;
  basePrice: number;
  serviceFee: number;
  gst: number;
  hostCommission: number;
  hostPayout: number;
  totalPayable: number;
}

export interface AdminCreateBookingRequest {
  userId: string;
  spaceId: string;
  bookingDate: string; // "yyyy-MM-dd"
  startTime: string;   // "HH:mm:ss"
  endTime: string;     // "HH:mm:ss"
  isFullDay: boolean;
  vehicleId: string;
  slotId: string;
}

export interface AdminCreateBookingResponse {
  success: boolean;
  bookingId: string;
  paymentId: string;
  totalPayable: number;
}

export interface AdminCreateRazorpayOrderResponse {
  success: boolean;
  orderId: string;
  keyId: string;
  amountInPaise: number;
}

export interface AdminVerifyRazorpayPaymentRequest {
  bookingId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface AdminVerifyRazorpayPaymentResponse {
  success: boolean;
  message: string;
}

export interface AdminCancelBookingResponse {
  bookingId: string;
  status: RealBookingStatus | string;
  refundPercent?: number;
  refundAmount?: number;
  refundStatus: RefundStatus | null;
  message: string;
}

// ---------------------------------------------------------------------------
// Admin Parking Spaces & Verification Checklist Types (/admin/parking-spaces)
// ---------------------------------------------------------------------------

export type AdminSpaceStatus = 'pending' | 'live' | 'disabled' | 'rejected';

export type AdminSpaceSortBy =
  | 'createdAt'
  | 'title'
  | 'host'
  | 'city'
  | 'price'
  | 'status';

export type AdminChecklistState = 'pending' | 'verified' | 'na';

export interface AdminSpaceCounts {
  all: number;
  pending: number;
  live: number;
  disabled: number;
  rejected: number;
}

export interface AdminSpaceListItem {
  id: string;
  spaceReference: string | null;
  title: string;
  address: string;
  city: string;
  hostName: string;
  hostMobile: string | null;
  carSlots: number;
  bikeSlots: number;
  pricePerHour: number;
  pricePerDay: number | null;
  features: string[];
  status: AdminSpaceStatus;
  available: boolean;
  disabledReason?: string | null;
  imageUrl: string | null;
  imageCount: number;
  reapplyCount: number;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AdminSpaceChecklistEntry {
  itemId: string;
  label: string;
  description: string | null;
  category: string;
  mandatory: boolean;
  active: boolean;
  state: AdminChecklistState;
  remark: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
}

export interface AdminSpaceDetail extends AdminSpaceListItem {
  description: string | null;
  lat: number;
  lng: number;
  timezone: string;
  imageUrls: string[];
  hostEmail: string | null;
  hostPhoneVerified: boolean;
  reviewedByName: string | null;
  rejectionReason: string | null;
  disabledReason: string | null;
  disabledAt: string | null;
  disabledByName: string | null;
  upcomingBookingsCount: number;
  checklist: AdminSpaceChecklistEntry[];
}

export interface AdminChecklistItem {
  id: string;
  label: string;
  description: string | null;
  category: string;
  mandatory: boolean;
  active: boolean;
  order: number;
}

export interface AdminSpacesQuery {
  search?: string;
  status?: AdminSpaceStatus | 'all';
  city?: string;
  sortBy?: AdminSpaceSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminSpacesListResponse {
  data: AdminSpaceListItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  counts: AdminSpaceCounts;
}

export interface AdminSpacesCitiesResponse {
  cities: string[];
}

export interface UpdateAdminSpaceVerificationRequest {
  items: {
    itemId: string;
    state: AdminChecklistState;
    remark?: string | null;
  }[];
}

export interface ReviewAdminSpaceRequest {
  action: 'approve' | 'reject';
  reason?: string;
}

export interface SetAdminSpaceAvailabilityRequest {
  available: boolean;
  reason?: string;
}

export interface CreateAdminChecklistItemRequest {
  label: string;
  description?: string;
  category: 'Site inspection' | 'Documents';
  mandatory: boolean;
}

export interface UpdateAdminChecklistItemRequest {
  description?: string;
  mandatory?: boolean;
  active?: boolean;
}

export interface AdminSpaceReview {
  id: string;
  userId: string;
  reviewerName: string;
  bookingId: string | null;
  rating: number;
  reviewText: string | null;
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
}

export interface AdminSpaceReviewSummary {
  reviewCount: number;
  averageRating: number | null;
  fiveStar: number;
  fourStar: number;
  threeStar: number;
  twoStar: number;
  oneStar: number;
  latestReviewAt: string | null;
}

export interface AdminSpaceReviewsPage {
  data: AdminSpaceReview[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  summary: AdminSpaceReviewSummary;
}

// ---------------------------------------------------------------------------
// Admin Banners Types (/admin/banners)
// ---------------------------------------------------------------------------

export type AdminBannerType = 'offer' | 'announcement' | 'maintenance';

export type AdminBannerStatus = 'live' | 'scheduled' | 'hidden' | 'expired';

export type AdminBannerSortBy =
  | 'createdAt'
  | 'title'
  | 'type'
  | 'order'
  | 'startDate'
  | 'endDate'
  | 'status';

export interface AdminBannerCounts {
  all: number;
  live: number;
  scheduled: number;
  hidden: number;
  expired: number;
}

export interface AdminBanner {
  id: string;
  title: string;
  bannerType: AdminBannerType | string;
  altText: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  status: AdminBannerStatus;
  startDate: string; // ISO-8601 UTC
  endDate: string; // ISO-8601 UTC
  createdBy: string;
  createdByName: string | null;
  createdAt: string; // ISO-8601 UTC
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: string | null; // ISO-8601 UTC
}

export interface AdminBannersQuery {
  search?: string;
  status?: AdminBannerStatus | 'all';
  sortBy?: AdminBannerSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminBannersListResponse {
  data: AdminBanner[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  counts: AdminBannerCounts;
}

export interface AdminBannerForm {
  bannerType: AdminBannerType;
  title: string;
  imageUrl: string;
  altText: string;
  linkUrl: string;
  displayOrder: number;
  startDate: string; // IST datetime-local string "yyyy-MM-ddTHH:mm" (optional; blank => now)
  endDate: string; // IST datetime-local string "yyyy-MM-ddTHH:mm" (required)
  isActive: boolean;
}

export interface AdminBannerUpsertRequest {
  title: string;
  bannerType: AdminBannerType;
  altText: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  startDate?: string; // ISO-8601 UTC; omit when blank to default to now
  endDate: string; // ISO-8601 UTC
}

export interface UpdateAdminBannerStatusRequest {
  isActive: boolean;
}

// ---------------------------------------------------------------------------
// Admin Dashboard Overview Types (/admin/dashboard)
// ---------------------------------------------------------------------------

export interface AdminDashboardTopCity {
  city: string;
  bookings: number;
  gbv: number;
}

export interface AdminDashboardRevenue {
  gbv: number;
  previousMonthGbv: number;
  gbvGrowthPercent: number | null;
  platformCommission: number;
  serviceFee: number;
  gst: number;
  hostPayouts: number;
  bookingsCount: number;
  topCities: AdminDashboardTopCity[];
}

export interface AdminDashboardParkedItem {
  bookingId: string;
  reference: string;
  vehicleNumber: string | null;
  vehicleType: 'car' | 'bike' | string;
  driverName: string;
  spaceTitle: string;
  spaceCity: string;
  slotLabel: string | null;
  bookingDate: string; // space local "yyyy-MM-dd"
  endTime: string; // space local "HH:mm:ss" or "HH:mm"
}

export interface AdminDashboardOperations {
  parkedNowCount: number;
  liveSpaces: number;
  totalBays: number;
  parkedNow: AdminDashboardParkedItem[];
}

export interface AdminDashboardPendingSpace {
  id: string;
  reference: string;
  title: string;
  city: string;
  hostName: string;
  carSlots: number;
  bikeSlots: number;
  imageUrl: string | null;
  createdAt: string; // ISO-8601 UTC
}

export interface AdminDashboardVerification {
  pendingCount: number;
  pendingSpaces: AdminDashboardPendingSpace[];
}

export interface AdminDashboard {
  month: string; // "yyyy-MM"
  generatedAt: string; // ISO-8601 UTC
  revenue: AdminDashboardRevenue | null;
  operations: AdminDashboardOperations | null;
  verification: AdminDashboardVerification | null;
}

// ---------------------------------------------------------------------------
// Admin Settings Types (/admin/settings/*)
// ---------------------------------------------------------------------------

export interface AdminPricingValues {
  hostCommissionPercent: number;
  serviceFeeEnabled: boolean;
  serviceFeePercent: number;
  gstEnabled: boolean;
  gstPercent: number;
}

export interface AdminPricing extends AdminPricingValues {
  version: number | string;
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface UpdateAdminPricingRequest extends AdminPricingValues {
  reason: string;
}

export interface AdminPricingHistoryItem {
  id: string;
  version: number | string;
  values: AdminPricingValues;
  previous: AdminPricingValues | null;
  reason: string;
  changedBy: string | null;
  changedByName: string | null;
  changedAt: string; // ISO-8601 UTC
}

export interface AdminPricingHistoryPage {
  data: AdminPricingHistoryItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminCompany {
  isConfigured: boolean;
  legalName: string;
  cin: string;
  gstin: string;
  address: string;
  state: string;
  city: string;
  pincode: string;
  supportEmail: string;
  supportPhone: string;
  website: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface UpdateAdminCompanyRequest {
  legalName: string;
  cin: string;
  gstin: string;
  address: string;
  state: string;
  city: string;
  pincode: string;
  supportEmail: string;
  supportPhone: string;
  website: string | null;
}

export interface AdminTeamMember {
  userId: string;
  name: string;
  email: string;
  mobile: string | null;
  role: AdminRole | string;
  status: 'active' | 'blocked';
  sinceAt: string | null;
  addedByName: string | null;
}

export interface AdminTeamPage {
  data: AdminTeamMember[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  assignableRoles: string[];
}

export interface AdminProfile {
  userId: string;
  fullName: string;
  email: string;
  mobileNumber: string | null;
  phoneVerified: boolean;
  role: AdminRole | string;
}

export interface UpdateAdminProfileRequest {
  fullName: string;
}

export interface ChangeAdminPasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// ============================================================================
// Revenue & Payouts Types (/admin/revenue/* and /admin/payouts/*)
// ============================================================================

export type AdminPayoutStatus = PayoutStatus;
export type AdminPayoutPaymentMethod = 'bank_transfer' | 'upi' | 'other';
export type AdminHostBalancesSortBy = 'payout' | 'host' | 'lines' | 'oldest';
export type AdminPayoutSortBy = 'createdAt' | 'host' | 'amount' | 'status' | 'paidAt';

export interface AdminRevenueTotals {
  gbv: number;
  previousMonthGbv: number;
  gbvGrowthPercent: number | null;
  platformCommission: number;
  serviceFee: number;
  gst: number;
  hostPayouts: number;
  bookingsCount: number;
  refunded: number;
}

export interface AdminRevenueDay {
  date: string; // "yyyy-MM-dd"
  gbv: number;
  bookings: number;
}

export interface AdminPayoutPositionBucket {
  amount: number;
  count: number;
}

export interface AdminPayoutPositionReadyBucket extends AdminPayoutPositionBucket {
  hosts: number;
}

export interface AdminPayoutPosition {
  eligibleThroughDate: string; // "yyyy-MM-dd"
  settlementDelayDays: number;
  readyToPay: AdminPayoutPositionReadyBucket;
  pendingPayouts: AdminPayoutPositionBucket;
  onHoldPayouts: AdminPayoutPositionBucket;
  paidInMonth: AdminPayoutPositionBucket;
  notYetEligible: AdminPayoutPositionBucket;
  refundsPending: AdminPayoutPositionBucket;
}

export interface AdminRevenueOverview {
  month: string; // "yyyy-MM"
  generatedAt: string; // ISO UTC
  totals: AdminRevenueTotals;
  daily: AdminRevenueDay[];
  position: AdminPayoutPosition;
}

export interface AdminStatementCompany {
  isConfigured: boolean;
  legalName: string | null;
  cin: string | null;
  gstin: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  pincode: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  website: string | null;
}

export interface AdminStatementHost {
  hostId: string;
  hostName: string;
  bookings: number;
  baseTotal: number;
  commissionTotal: number;
  payoutTotal: number;
}

export interface AdminStatement {
  month: string; // "yyyy-MM"
  generatedAt: string; // ISO UTC
  company: AdminStatementCompany;
  totals: AdminRevenueTotals;
  hosts: AdminStatementHost[];
  hostsTruncated: boolean;
}

export interface AdminHostBalance {
  hostId: string;
  hostName: string;
  hostMobile: string | null;
  hostEmail: string | null;
  lines: number;
  baseTotal: number;
  commissionTotal: number;
  payoutTotal: number;
  oldestBookingDate: string; // "yyyy-MM-dd"
  hasPayoutAccount: boolean;
}

export interface AdminHostBalancesSummary {
  totalHosts: number;
  totalLines: number;
  totalPayout: number;
  eligibleThroughDate: string; // "yyyy-MM-dd"
  settlementDelayDays: number;
  hostsWithoutAccount: number;
}

export interface AdminHostBalancesPage {
  data: AdminHostBalance[];
  page: number;
  total: number;
  totalPages: number;
  summary: AdminHostBalancesSummary;
}

export interface AdminHostBalancesQuery {
  search?: string;
  sortBy?: AdminHostBalancesSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminPayoutCounts {
  all: number;
  pending: number;
  onhold: number;
  paid: number;
}

export interface AdminPayoutListItem {
  id: string;
  payoutReference: string;
  hostId: string;
  hostName: string;
  hostMobile: string | null;
  hostEmail: string | null;
  throughDate: string; // "yyyy-MM-dd"
  linesCount: number;
  baseTotal: number;
  commissionTotal: number;
  amount: number;
  status: AdminPayoutStatus;
  holdReason: string | null;
  paymentMethod: AdminPayoutPaymentMethod | string | null;
  paymentReference: string | null;
  paymentNote: string | null;
  hasCancelledBookings: boolean;
  cancelledBookingsCount: number;
  createdAt: string;
  createdByName: string | null;
  paidAt: string | null;
  paidByName: string | null;
}

export interface AdminPayoutsPage {
  data: AdminPayoutListItem[];
  counts: AdminPayoutCounts;
  pendingAmount: number;
  page: number;
  total: number;
  totalPages: number;
}

export interface AdminPayoutsQuery {
  status?: AdminPayoutStatus;
  search?: string;
  sortBy?: AdminPayoutSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminPayoutDetail {
  id: string;
  payoutReference: string;
  hostId: string;
  hostName: string;
  hostMobile: string | null;
  hostEmail: string | null;
  throughDate: string; // "yyyy-MM-dd"
  linesCount: number;
  baseTotal: number;
  commissionTotal: number;
  amount: number;
  status: AdminPayoutStatus;
  holdReason: string | null;
  heldAt: string | null;
  heldByName: string | null;
  releaseNote: string | null;
  releasedAt: string | null;
  releasedByName: string | null;
  paymentMethod: AdminPayoutPaymentMethod | string | null;
  paymentReference: string | null;
  paymentNote: string | null;
  hasCancelledBookings: boolean;
  cancelledBookingsCount: number;
  hasPayoutAccount?: boolean;
  accountUpdatedAt: string | null;
  createdAt: string;
  createdByName: string | null;
  paidAt: string | null;
  paidByName: string | null;
}

export interface AdminPayoutItem {
  id: string;
  paymentType: 'booking' | 'reschedule' | string;
  bookingId: string;
  bookingReference: string;
  bookingDate: string; // "yyyy-MM-dd"
  spaceTitle: string;
  spaceCity?: string | null;
  baseAmount: number;
  commissionPercent: number | null;
  commissionAmount: number;
  hostPayoutAmount: number;
  isBookingCancelled: boolean;
  createdAt: string;
}

export interface AdminPayoutItemsPage {
  data: AdminPayoutItem[];
  page: number;
  total: number;
  totalPages: number;
}

export interface AdminPayoutAccount {
  payoutId: string;
  payoutReference: string;
  hostId: string;
  hostName: string;
  hasAccount: boolean;
  accountType: 'bank' | 'upi' | string | null;
  accountHolderName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  upiId: string | null;
  panMasked?: string | null;
  accountUpdatedAt: string | null;
}

export interface AdminHostBalanceLine {
  paymentId: string;
  bookingId: string;
  bookingReference: string;
  bookingDate: string; // "yyyy-MM-dd"
  spaceTitle: string;
  spaceCity: string | null;
  paymentType: 'booking' | 'reschedule' | string;
  basePrice: number;
  hostCommission: number;
  hostPayout: number;
}

export interface AdminHostBalanceLinesPage {
  data: AdminHostBalanceLine[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  totalLines: number;
  totalPayout: number;
  throughDate: string; // "yyyy-MM-dd"
  eligibleThroughDate: string; // "yyyy-MM-dd"
}

export interface AdminHostBalanceLinesQuery {
  throughDate?: string;
  page?: number;
}

export interface AdminCreatePayoutRequest {
  hostId: string;
  throughDate?: string;
  excludedPaymentIds: string[];
  expectedAmount: number;
}

export interface AdminCreatePayoutResponse {
  payoutId: string;
  reference: string;
  lines: number;
  totalPayout: number;
  throughDate: string;
}

export interface AdminMarkPayoutPaidRequest {
  paymentMethod: AdminPayoutPaymentMethod;
  paymentReference: string;
  paymentNote?: string;
}

export interface AdminHoldPayoutRequest {
  reason: string;
}

// ============================================================================
// Admin Refunds Types (/admin/refunds)
// ============================================================================

export type AdminRefundStatus = RefundStatus;
export type AdminRefundSortBy = 'requestedAt' | 'amount' | 'customer' | 'status';

export interface AdminRefundItem {
  paymentId: string;
  reference: string;
  status: AdminRefundStatus;
  bookingId: string;
  bookingReference: string;
  customerId: string;
  customerName: string;
  customerMobile: string | null;
  customerEmail: string | null;
  spaceTitle: string;
  refundPercent: number;
  amountPaid: number;
  amount: number;
  razorpayPaymentId: string | null;
  cancelledByAdmin: boolean;
  cancellationReason: string | null;
  requestedAt: string; // ISO UTC
  processedAt: string | null; // ISO UTC
  processedByName: string | null;
  gatewayRefundId: string | null;
  note: string | null;
}

export interface AdminRefundCounts {
  all: number;
  pending: number;
  refunded: number;
  pendingAmount: number;
}

export interface AdminRefundsPage {
  data: AdminRefundItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  counts: AdminRefundCounts;
}

export interface AdminRefundsQuery {
  search?: string;
  status?: AdminRefundStatus | 'all';
  sortBy?: AdminRefundSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
}

export interface AdminMarkRefundedRequest {
  reference: string;
  note?: string;
}





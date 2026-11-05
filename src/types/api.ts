/**
 * API Contract types and interfaces for the ParkMitra Admin Portal.
 * All service functions return these structured response types.
 */

import {
  Booking,
  ParkingSpot,
  HostPayout,
  AuditLog,
  VerificationStatus,
  BookingStatus,
} from './index';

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

export type AdminRole = 'super_admin' | 'operations' | 'field_officer' | 'finance' | 'unassigned';
export type AssignableAdminRole = 'operations' | 'field_officer' | 'finance';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  title: string;
  avatar?: string;
  phone?: string;
  status: 'active' | 'deactivated';
  lastLoginAt?: string;
  createdAt: string;
}

export interface BootstrapStatusResponse {
  superAdminExists: boolean;
  superAdminEmail?: string;
  superAdminName?: string;
}

export interface ClaimSuperAdminRequest {
  setupCode: string;
}

export interface ClaimSuperAdminResponse {
  success: boolean;
  admin: AdminUser;
  token?: string;
  message: string;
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
  password?: string;
}

export interface LoginResponse {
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

export type UserRole = 'driver' | 'host' | 'both';
export type UserAccountStatus = 'active' | 'blocked' | 'pending';

export interface User {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  city: string;
  status: UserAccountStatus;
  joinedDate: string;
  totalBookings: number;
  totalSpotsOwned?: number;
  avatar?: string;
  blockReason?: string;
  blockedAt?: string;
  blockedBy?: string;
  rating?: number;
  kycVerified?: boolean;
}

export interface UsersQuery {
  page?: number;
  limit?: number;
  search?: string;
  roles?: UserRole[];
  statuses?: UserAccountStatus[];
  cities?: string[];
  kyc?: 'any' | 'verified' | 'unverified';
  hasSpots?: 'any' | 'yes' | 'no';
  joinedFrom?: string;
  joinedTo?: string;
  minBookings?: number;
  maxBookings?: number;
  sortBy?: 'name' | 'joinedDate' | 'totalBookings' | 'city' | 'status';
  sortOrder?: 'asc' | 'desc';
  // legacy backward compat
  role?: UserRole | 'all';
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
// Reschedule & Cancellation DTOs
// ---------------------------------------------------------------------------

export interface PreviewRescheduleRequest {
  bookingId: string;
  bookingDate: string; // "yyyy-MM-dd"
  startTime: string;   // "HH:mm:ss"
  endTime: string;     // "HH:mm:ss"
  applyGraceExtension?: boolean;
}

export interface ConfirmRescheduleRequest {
  bookingId: string;
  bookingDate: string; // "yyyy-MM-dd"
  startTime: string;   // "HH:mm:ss"
  endTime: string;     // "HH:mm:ss"
  applyGraceExtension?: boolean;
  reason: string;      // min 10 chars
}

export interface RescheduleBookingResultDto {
  success: boolean;
  message: string;
  paymentRequired: boolean;
  paymentId?: string;
  extraMinutes: number;
  currentBookingPrice: number;
  parkingExtensionCost: number;
  graceApplied: boolean;
  graceDiscount: number;
  serviceFee: number;
  gst: number;
  totalPayable: number;
  newBookingTotal: number;
  canUseFreeExtension: boolean;
  nextHasUsedFreeExtension: boolean;
  booking?: Booking;
  // UI helper aliases for components
  allowed?: boolean;
  conflictReason?: string;
  isReducedDuration?: boolean;
}

export type PreviewRescheduleResponse = RescheduleBookingResultDto;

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
  role: AdminRole;
  title: string;
}

export interface UpdateTeamMemberRequest {
  name?: string;
  role?: AdminRole;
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
  status?: BookingStatus | 'all';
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
}

export interface BannerUploadResponse {
  url: string;
}



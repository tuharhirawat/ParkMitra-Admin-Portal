import type { SpotSlot } from './api';

export type VehicleType = '4_wheeler' | '2_wheeler' | 'ev_charging';

export type ThemeMode = 'light' | 'dark' | 'system';
export type PaletteType = 'teal' | 'amber';
export type AdminTab = 
  | 'overview' 
  | 'bookings' 
  | 'spot-verification' 
  | 'spots-directory' 
  | 'users'
  | 'banners'
  | 'revenue-reports' 
  | 'audit-logs'
  | 'settings'
  | 'design';

export * from './api';

export type SpotType = 
  | 'basement_lot' 
  | 'gated_society' 
  | 'open_plot' 
  | 'commercial_mall' 
  | 'tech_park' 
  | 'metro_adjacent';

export type VerificationStatus = 
  | 'pending' 
  | 'under_review' 
  | 'approved' 
  | 'rejected' 
  | 'needs_clarification';

export interface VerificationChecklist {
  ownershipProof: boolean;
  clearAccessRoute: boolean;
  securityMeasures: boolean;
  photosMatchLocation: boolean;
  pricingCompliant: boolean;
}

export interface VerificationChecklistItem {
  id: string;
  label: string;
  description?: string;
  category: 'Site inspection' | 'Documents' | string;
  mandatory: boolean;
  active: boolean;
  order: number;
}

export type VerificationItemState = 'pending' | 'verified' | 'na';

export interface SpotVerificationItemRecord {
  itemId: string;
  itemLabel: string;
  category: string;
  mandatory: boolean;
  state: VerificationItemState;
  verifiedBy?: string;
  verifiedAt?: string;
  remark?: string;
}

export interface SpotVerificationSnapshot {
  verifiedAt: string;
  verifiedBy: string;
  items: SpotVerificationItemRecord[];
}

export interface SpotDocument {
  id: string;
  name: string;
  type: 'electricity_bill' | 'property_tax' | 'society_noc' | 'lease_agreement' | 'pan_card';
  url: string;
  verified: boolean;
  uploadedAt: string;
}

export interface ParkingSpot {
  id: string;
  title: string;
  timezone?: string;
  hostId: string;
  hostName: string;
  hostPhone: string;
  hostEmail: string;
  hostAvatar?: string;
  address: string;
  city: string;
  area: string;
  pincode: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  spotType: SpotType;
  allowedVehicles: VehicleType[];
  capacity: {
    fourWheeler: number;
    twoWheeler: number;
    evCharging: number;
  };
  occupiedSlots: {
    fourWheeler: number;
    twoWheeler: number;
    evCharging: number;
  };
  hourlyRate: number;
  dailyRate: number;
  monthlyPassRate: number;
  commissionPercent: number; // e.g., 15%
  amenities: {
    cctv: boolean;
    coveredRoof: boolean;
    securityGuard: boolean;
    boomBarrier: boolean;
    evFastCharger: boolean;
    open24x7: boolean;
    valetAvailable: boolean;
  };
  description?: string;
  cityId?: string;
  features?: string[];
  slots?: SpotSlot[];
  photos: string[];
  documents: SpotDocument[];
  verificationStatus: VerificationStatus;
  verificationChecklist: VerificationChecklist;
  verificationRecords?: Record<string, { state: VerificationItemState; remark?: string; verifiedBy?: string; verifiedAt?: string }>;
  verificationSnapshot?: SpotVerificationSnapshot;
  verificationNotes?: string;
  rejectionReason?: string;
  clarificationMessage?: string;
  submittedAt: string;
  verifiedAt?: string;
  verifiedBy?: string;
  isLive: boolean;
  totalBookingsCompleted: number;
  totalEarningsINR: number;
  rating: number;
  reviewCount?: number;
}

export type BookingStatus = 
  | 'confirmed' 
  | 'active' 
  | 'completed' 
  | 'cancelled';

export type PaymentMethod = 'UPI' | 'Card' | 'Fastag' | 'NetBanking' | 'Wallet' | 'demo';

export interface Booking {
  id: string;
  spotId: string;
  spotTitle: string;
  spotArea: string;
  spotCity: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  vehicleNumber: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  slotNumber: string;
  startTime: string; // ISO
  endTime: string; // ISO
  actualCheckIn?: string;
  actualCheckOut?: string;
  bookingType: 'hourly' | 'daily' | 'monthly_pass';
  baseAmount: number;
  taxAmount: number; // GST on platform fee
  platformFee: number;
  hostEarnings: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'paid' | 'refunded' | 'pending';
  paymentReference?: string;
  status: BookingStatus;
  cancellationReason?: string;
  refundAmount?: number;
  createdAt: string;
}

export type BannerStatus = 'live' | 'hidden' | 'scheduled' | 'expired';

export interface BannerItem {
  id: string;
  title: string;
  imageUrl: string;
  altText: string;
  linkUrl?: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  displayOrder: number;
  updatedAt: string;
  createdAt: string;
}

export interface CommissionHistoryRecord {
  id: string;
  oldValue: number;
  newValue: number;
  changedBy: string;
  timestamp: string;
  reason?: string;
}

export interface HostPayout {
  id: string;
  hostId: string;
  hostName: string;
  hostEmail: string;
  hostPhone: string;
  bankAccountMasked: string;
  ifscCode: string;
  upiId: string;
  month: string; // YYYY-MM
  grossBookingsINR: number;
  commissionDeductedINR: number;
  netPayoutINR: number;
  bookingsCount: number;
  status: 'pending' | 'processing' | 'paid' | 'on_hold';
  paidAt?: string;
  transactionRef?: string;
}

export interface MonthlyRevenueStats {
  month: string;
  grossBookingValueINR: number;
  platformCommissionINR: number;
  gstCollectedINR: number;
  hostPayoutsTotalINR: number;
  paidPayoutsINR: number;
  pendingPayoutsINR: number;
  totalBookingsCount: number;
  completedBookingsCount: number;
  activeSpotsCount: number;
  averageBookingValueINR: number;
  paymentBreakdown: {
    UPI: number;
    Fastag: number;
    Card: number;
    NetBanking: number;
    Wallet: number;
    demo?: number;
  };
  cityBreakdown: Record<string, { bookings: number; revenue: number }>;
  categoryBreakdown: {
    hourly: number;
    daily: number;
    monthly_pass: number;
  };
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  adminName: string;
  targetType: 'spot' | 'booking' | 'payout' | 'system';
  targetId: string;
  details: string;
}

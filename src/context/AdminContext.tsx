import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ParkingSpot,
  Booking,
  HostPayout,
  AuditLog,
  VerificationStatus,
  VerificationChecklist,
  BookingStatus,
  ThemeMode,
  PaletteType,
  AdminTab,
  User,
  UserAccountStatus,
  AdminUser,
  AdminRole,
  AssignableAdminRole,
  LoginRequest,
  LoginResponse,
  PricingSettings,
  CompanyDetails,
  InviteTeamMemberRequest,
  UpdateTeamMemberRequest,
  BootstrapStatusResponse,
  ClaimSuperAdminResponse,
  AddAdminRequest,
  CreateBookingRequest,
  VerificationItemState,
  CommissionHistoryRecord,
  ConfirmRescheduleRequest,
} from '../types';
import {
  INITIAL_SPOTS,
  INITIAL_BOOKINGS,
  INITIAL_PAYOUTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_USERS,
  INITIAL_TEAM,
  INITIAL_COMPANY_DETAILS,
} from '../data/mockData';
import { calculateBookingFinancials, DEFAULT_PRICING_SETTINGS } from '../utils/revenue';
import {
  authService,
  bookingsService,
  spotsService,
  revenueService,
  auditService,
  usersService,
  settingsService,
} from '../services';
import { computeBookingStatus } from '../services/bookingsService';

interface AdminContextType {
  // Navigation
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;

  // Responsive Navigation
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean) => void;

  // Theme & Palette
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  resolvedIsDark: boolean;
  palette: PaletteType;
  setPalette: (palette: PaletteType) => void;

  // Auth & Roles
  currentUser: AdminUser | null;
  setCurrentUser: (user: AdminUser | null) => void;
  switchRole: (role: AdminRole) => void;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<LoginResponse>;
  logout: () => Promise<void>;
  canAccessTab: (tab: AdminTab) => boolean;

  // Bootstrap state & Super Admin Claim
  bootstrapStatus: BootstrapStatusResponse | null;
  claimSuperAdmin: (setupCode: string) => Promise<ClaimSuperAdminResponse>;
  resetBootstrapState: () => void;

  // Core Data Collections
  spots: ParkingSpot[];
  bookings: Booking[];
  payouts: HostPayout[];
  auditLogs: AuditLog[];
  users: User[];
  pricingSettings: PricingSettings;
  companyDetails: CompanyDetails;
  teamMembers: AdminUser[];

  // Spot Verification actions
  selectedSpotForReview: ParkingSpot | null;
  setSelectedSpotForReview: (spot: ParkingSpot | null) => void;
  updateSpotChecklist: (spotId: string, update: Partial<VerificationChecklist>) => Promise<void>;
  updateSpotVerificationRecords: (
    spotId: string,
    items: { itemId: string; state: VerificationItemState; remark?: string }[]
  ) => Promise<ParkingSpot>;
  verifySpotDocument: (spotId: string, docId: string, verified: boolean) => Promise<void>;
  verifySpot: (
    spotId: string,
    status: VerificationStatus,
    notes?: string,
    clarificationMessage?: string
  ) => Promise<void>;
  toggleSpotLive: (spotId: string) => Promise<void>;
  updateSpotCommission: (spotId: string, commissionPercent: number) => Promise<void>;

  // Booking actions
  selectedBookingForDetail: Booking | null;
  setSelectedBookingForDetail: (booking: Booking | null) => void;
  checkInBooking: (bookingId: string) => Promise<void>;
  checkOutBooking: (bookingId: string) => Promise<void>;
  cancelBooking: (bookingId: string, reason: string) => Promise<void>;
  rescheduleBooking: (req: ConfirmRescheduleRequest) => Promise<Booking>;
  extendBooking: (bookingId: string, extraHours: number) => Promise<void>;
  createManualBooking: (booking: Omit<Booking, 'id' | 'createdAt' | 'platformFee' | 'taxAmount' | 'hostEarnings' | 'totalAmount'>) => Promise<Booking>;
  createBooking: (req: CreateBookingRequest) => Promise<Booking>;
  resolveOverstay: (bookingId: string, action: 'waive' | 'charge', feeAmount?: number) => Promise<void>;

  // Payout actions
  disbursePayout: (payoutId: string, txRef?: string) => Promise<void>;
  disburseAllPendingPayouts: (month: string) => Promise<void>;

  // User actions
  updateUserStatus: (id: string, status: UserAccountStatus, reason?: string) => Promise<User>;

  // Settings & Team actions
  commissionHistory: CommissionHistoryRecord[];
  updatePricingSettings: (settings: PricingSettings) => Promise<PricingSettings>;
  updateCompanyDetails: (details: CompanyDetails) => Promise<CompanyDetails>;
  addTeamMember: (data: AddAdminRequest) => Promise<AdminUser>;
  updateTeamMemberRole: (userId: string, role: AssignableAdminRole) => Promise<AdminUser>;
  removeTeamMember: (userId: string) => Promise<void>;
  inviteTeamMember: (data: InviteTeamMemberRequest) => Promise<AdminUser>;
  updateTeamMember: (id: string, data: UpdateTeamMemberRequest) => Promise<AdminUser>;

  // Global actions
  resetToDefaults: () => void;
  addAuditLog: (action: string, targetType: AuditLog['targetType'], targetId: string, details: string) => Promise<void>;
  logAudit: (action: string, targetType: AuditLog['targetType'], targetId: string, details: string) => Promise<void>;
  currentAdmin: AdminUser;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const getInitialTab = (): AdminTab => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab');
      if (
        tabParam &&
        [
          'overview',
          'bookings',
          'spot-verification',
          'spots-directory',
          'users',
          'revenue-reports',
          'audit-logs',
          'settings',
        ].includes(tabParam)
      ) {
        return tabParam as AdminTab;
      }
    }
    return 'overview';
  };

  const [activeTab, setActiveTabState] = useState<AdminTab>(getInitialTab);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Auth state
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(() => {
    try {
      const raw = localStorage.getItem('parkmitra_admin_auth_user');
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_TEAM[0]; // Default logged-in admin (Kunal Verma, Super Admin)
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem('parkmitra_admin_auth_user') !== null;
    } catch {
      return true;
    }
  });

  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatusResponse | null>(null);

  // Initial session check
  useEffect(() => {
    authService.getSession().then((session) => {
      if (session?.admin) {
        setCurrentUser(session.admin);
        setIsAuthenticated(true);
      }
    });
  }, []);

  // Theme state
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
      return 'system';
    } catch {
      return 'system';
    }
  });

  const [palette, setPaletteState] = useState<PaletteType>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_palette');
      if (saved === 'teal' || saved === 'amber') return saved;
      return 'teal';
    } catch {
      return 'teal';
    }
  });

  const [resolvedIsDark, setResolvedIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const applyTheme = useCallback((targetTheme: ThemeMode) => {
    const isDark =
      targetTheme === 'dark' ||
      (targetTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    setResolvedIsDark(isDark);

    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0E1114' : '#F4F5F5');
    }
  }, []);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    localStorage.setItem('parkmitra_theme', newTheme);
    applyTheme(newTheme);
  };

  const setPalette = (newPalette: PaletteType) => {
    setPaletteState(newPalette);
    localStorage.setItem('parkmitra_palette', newPalette);
    document.documentElement.setAttribute('data-palette', newPalette);
  };

  useEffect(() => {
    applyTheme(theme);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if (theme === 'system') {
        applyTheme('system');
      }
    };
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [theme, applyTheme]);

  // Initial palette setup
  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
  }, [palette]);

  // Initial Bootstrap check
  useEffect(() => {
    authService.getBootstrapStatus().then((status) => {
      setBootstrapStatus(status);
    });
  }, []);

  // Persistent Collections State
  const [spots, setSpots] = useState<ParkingSpot[]>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_spots');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_SPOTS;
  });

  const [bookings, setBookings] = useState<Booking[]>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_bookings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_BOOKINGS;
  });

  const [payouts, setPayouts] = useState<HostPayout[]>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_payouts');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_PAYOUTS;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_audit');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_AUDIT_LOGS;
  });

  const [users, setUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_users');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_USERS;
  });

  const [pricingSettings, setPricingSettingsState] = useState<PricingSettings>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_pricing_settings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_PRICING_SETTINGS;
  });

  const [commissionHistory, setCommissionHistory] = useState<CommissionHistoryRecord[]>([]);

  useEffect(() => {
    settingsService.getCommissionHistory().then(setCommissionHistory);
  }, []);

  // 60-second automatic re-evaluation of computed booking statuses
  useEffect(() => {
    const recompute = () => {
      setBookings((prev) =>
        prev.map((b) => ({
          ...b,
          status: computeBookingStatus(b),
        }))
      );
    };

    recompute();
    const interval = setInterval(recompute, 60000);
    return () => clearInterval(interval);
  }, []);

  const [companyDetails, setCompanyDetailsState] = useState<CompanyDetails>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_company_details');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_COMPANY_DETAILS;
  });

  const [teamMembers, setTeamMembersState] = useState<AdminUser[]>(() => {
    try {
      const saved = localStorage.getItem('parkmitra_admin_team');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_TEAM;
  });

  // Selected entities for drawers / modals
  const [selectedSpotForReview, setSelectedSpotForReview] = useState<ParkingSpot | null>(null);
  const [selectedBookingForDetail, setSelectedBookingForDetail] = useState<Booking | null>(null);

  // Sync activeTab to URL query parameters
  const setActiveTab = (tab: AdminTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (tab === 'overview') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', tab);
      }
      url.searchParams.delete('view');
      window.history.pushState({}, '', url.toString());
    }
  };

  // Role Access Checker
  const canAccessTab = useCallback(
    (tab: AdminTab): boolean => {
      if (!currentUser) return false;
      const role = currentUser.role;
      if (role === 'super_admin') return true;

      switch (tab) {
        case 'overview':
          return role !== 'unassigned';
        case 'bookings':
          return role === 'operations';
        case 'spot-verification':
          return role === 'field_officer';
        case 'spots-directory':
          return role === 'operations' || role === 'field_officer';
        case 'users':
          return role === 'operations';
        case 'banners':
          return role === 'operations';
        case 'revenue-reports':
          return role === 'finance';
        case 'audit-logs':
          return role === 'operations' || role === 'finance';
        case 'settings':
          return role !== 'unassigned';
        case 'design':
          // Section 3: Design System is restricted to Super Admin ONLY (super_admin already returned true above)
          return false;
        default:
          return false;
      }
    },
    [currentUser]
  );

  // Preview as role (for demo testing only; does NOT modify persistent stored roles)
  const switchRole = (newRole: AdminRole) => {
    if (!currentUser) return;
    const titles: Record<AdminRole, string> = {
      super_admin: 'Head of Operations & Technology',
      operations: 'Lead Operations Manager',
      field_officer: 'Senior Field Compliance Inspector',
      finance: 'Financial Controller & Tax Lead',
      unassigned: 'ParkMitra Member',
    };
    const updated: AdminUser = {
      ...currentUser,
      role: newRole,
      title: titles[newRole] || currentUser.title,
    };
    setCurrentUser(updated);

    // Redirect to overview if current tab is not accessible under previewed role
    if (!canAccessTab(activeTab)) {
      setActiveTab('overview');
    }
  };

  // Auth methods
  const login = async (credentials: LoginRequest): Promise<LoginResponse> => {
    const res = await authService.login(credentials);
    setCurrentUser(res.admin);
    setIsAuthenticated(true);
    const status = await authService.getBootstrapStatus();
    setBootstrapStatus(status);
    return res;
  };

  const logout = async (): Promise<void> => {
    await authService.logout();
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  const claimSuperAdmin = async (setupCode: string): Promise<ClaimSuperAdminResponse> => {
    const res = await authService.claimSuperAdmin({ setupCode });
    setCurrentUser(res.admin);
    setTeamMembersState((prev) => [res.admin, ...prev.filter((m) => m.id !== res.admin.id)]);
    const updatedStatus = await authService.getBootstrapStatus();
    setBootstrapStatus(updatedStatus);
    return res;
  };

  const resetBootstrapState = async () => {
    const currentlyClaimed = bootstrapStatus?.superAdminExists ?? true;
    authService.setBootstrapClaimed(!currentlyClaimed);
    const newStatus = await authService.getBootstrapStatus();
    setBootstrapStatus(newStatus);
    const updatedTeam = await settingsService.getTeamMembers();
    setTeamMembersState(updatedTeam);
    if (!currentlyClaimed) {
      setCurrentUser(INITIAL_TEAM[0]);
    }
  };

  // Audit Log helper
  const addAuditLog = async (
    action: string,
    targetType: AuditLog['targetType'],
    targetId: string,
    details: string
  ): Promise<void> => {
    const adminName = currentUser ? `${currentUser.name} (${currentUser.title})` : 'System Auto';
    const log = await auditService.addAuditLog({
      action,
      targetType,
      targetId,
      details,
      adminName,
    });
    setAuditLogs((prev) => [log, ...prev.slice(0, 199)]);
  };

  // Spot Verification Handlers
  const updateSpotChecklist = async (spotId: string, update: Partial<VerificationChecklist>) => {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    const mergedChecklist = { ...spot.verificationChecklist, ...update };
    const updated = await spotsService.updateChecklist(spotId, mergedChecklist);
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    if (selectedSpotForReview?.id === spotId) {
      setSelectedSpotForReview(updated);
    }
    await addAuditLog('CHECKLIST_UPDATED', 'spot', spotId, `Updated inspection checklist`);
  };

  const updateSpotVerificationRecords = async (
    spotId: string,
    items: { itemId: string; state: VerificationItemState; remark?: string }[]
  ): Promise<ParkingSpot> => {
    const adminName = currentUser ? currentUser.name : 'Inspector';
    const updated = await spotsService.updateSpotVerification(spotId, items, adminName);
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    if (selectedSpotForReview?.id === spotId) {
      setSelectedSpotForReview(updated);
    }
    return updated;
  };

  const verifySpotDocument = async (spotId: string, docId: string, verified: boolean) => {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    const updated = await spotsService.verifyDocument(spotId, docId, verified);
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    if (selectedSpotForReview?.id === spotId) {
      setSelectedSpotForReview(updated);
    }
    await addAuditLog('DOCUMENT_VERIFIED', 'spot', spotId, `Document ${docId} verified: ${verified}`);
  };

  const verifySpot = async (
    spotId: string,
    status: VerificationStatus,
    notes?: string,
    clarificationMessage?: string
  ) => {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    const updated = await spotsService.verifySpot(spotId, status, {
      verificationNotes: notes,
      rejectionReason: status === 'rejected' ? notes : undefined,
      clarificationMessage,
    });
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    if (selectedSpotForReview?.id === spotId) {
      setSelectedSpotForReview(updated);
    }
    await addAuditLog('SPOT_VERIFICATION_STATUS', 'spot', spotId, `Status set to ${status}. Notes: ${notes || 'None'}`);
  };

  const toggleSpotLive = async (spotId: string) => {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    const updated = await spotsService.toggleSpotLive(spotId, !spot.isLive);
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    await addAuditLog('SPOT_LIVE_TOGGLED', 'spot', spotId, `Spot live status changed to: ${updated.isLive}`);
  };

  const updateSpotCommission = async (spotId: string, commissionPercent: number) => {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    const updated = await spotsService.updateSpotCommission(spotId, commissionPercent);
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    await addAuditLog('COMMISSION_UPDATED', 'spot', spotId, `Commission updated to ${commissionPercent}%`);
  };

  // Booking Handlers
  const checkInBooking = async (bookingId: string) => {
    await addAuditLog('VEHICLE_CHECKED_IN', 'booking', bookingId, `Check-in recorded`);
  };

  const checkOutBooking = async (bookingId: string) => {
    await addAuditLog('VEHICLE_CHECKED_OUT', 'booking', bookingId, `Checked out`);
  };

  const cancelBooking = async (bookingId: string, reason: string) => {
    const res = await bookingsService.cancelBooking(bookingId, reason);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'cancelled',
              cancellationReason: reason,
              refundAmount: res.refundAmount,
            }
          : b
      )
    );
    await addAuditLog('BOOKING_CANCELLED', 'booking', bookingId, `Cancelled. Reason: ${reason}`);
  };

  const rescheduleBooking = async (req: ConfirmRescheduleRequest): Promise<Booking> => {
    const res = await bookingsService.confirmReschedule(req);
    if (!res.booking) {
      throw new Error(res.message || 'Reschedule failed');
    }
    const updatedBooking = res.booking;
    setBookings((prev) => prev.map((b) => (b.id === req.bookingId ? updatedBooking : b)));
    await addAuditLog(
      'BOOKING_RESCHEDULED',
      'booking',
      req.bookingId,
      `Rescheduled reservation to ${updatedBooking.startTime} - ${updatedBooking.endTime}`
    );
    return updatedBooking;
  };

  const extendBooking = async (bookingId: string, extraHours: number) => {
    await addAuditLog('BOOKING_EXTENDED', 'booking', bookingId, `Extended by ${extraHours}h`);
  };

  const createManualBooking = async (
    bookingData: Omit<Booking, 'id' | 'createdAt' | 'platformFee' | 'taxAmount' | 'hostEarnings' | 'totalAmount'>
  ): Promise<Booking> => {
    return createBooking({
      driver: {
        name: bookingData.customerName,
        mobile: bookingData.customerPhone,
      },
      vehicle: {
        plate: bookingData.vehicleNumber,
        name: bookingData.vehicleModel || 'Vehicle',
        category: (bookingData.vehicleType as any) || '4_wheeler',
      },
      spaceId: bookingData.spotId,
      slotId: bookingData.slotNumber,
      start: bookingData.startTime,
      end: bookingData.endTime,
      paymentChannel: (bookingData.paymentMethod as any) || 'Fastag',
    });
  };

  const createBooking = async (req: CreateBookingRequest): Promise<Booking> => {
    const newBooking = await bookingsService.createBooking(req);
    setBookings((prev) => [newBooking, ...prev]);
    await addAuditLog(
      'BOOKING_CREATED',
      'booking',
      newBooking.id,
      `New booking created for ${newBooking.vehicleNumber} at ${newBooking.spotTitle} (Slot ${newBooking.slotNumber})`
    );
    return newBooking;
  };

  const resolveOverstay = async (bookingId: string, _action: 'waive' | 'charge', _feeAmount?: number) => {
    await addAuditLog('OVERSTAY_RESOLVED', 'booking', bookingId, `Overstay resolved`);
  };

  // Payout Handlers
  const disbursePayout = async (payoutId: string) => {
    const updated = await revenueService.disbursePayout(payoutId);
    setPayouts((prev) => prev.map((p) => (p.id === payoutId ? updated : p)));
    await addAuditLog('PAYOUT_DISBURSED', 'payout', payoutId, `Disbursed ₹${updated.netPayoutINR} to ${updated.hostName}`);
  };

  const disburseAllPendingPayouts = async (month: string) => {
    const res = await revenueService.disburseAllPendingPayouts(month);
    const refreshed = await revenueService.getPayouts({ month: 'ALL', limit: 100 });
    setPayouts(refreshed.data);
    await addAuditLog('BULK_PAYOUT_DISBURSED', 'payout', month, `Settled ${res.count} pending payouts totaling ₹${res.totalAmount}`);
  };

  // User Handlers
  const updateUserStatus = async (id: string, status: UserAccountStatus, reason?: string): Promise<User> => {
    const adminName = currentUser ? currentUser.name : 'Admin';
    const updated = await usersService.updateUserStatus(id, status, reason, adminName);
    setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
    return updated;
  };

  // Settings & Team Handlers
  const updatePricingSettings = async (newSettings: PricingSettings): Promise<PricingSettings> => {
    const adminName = currentUser ? `${currentUser.name} (${currentUser.title})` : 'Super Admin';
    const oldCommission = pricingSettings.defaultCommissionPercent;
    const saved = await settingsService.updatePricingSettings(newSettings, adminName);
    setPricingSettingsState(saved);

    if (oldCommission !== newSettings.defaultCommissionPercent) {
      const record = await settingsService.recordCommissionChange(
        oldCommission,
        newSettings.defaultCommissionPercent,
        adminName,
        'Default platform commission rate adjustment'
      );
      setCommissionHistory((prev) => [record, ...prev]);
    }

    return saved;
  };

  const updateCompanyDetails = async (details: CompanyDetails): Promise<CompanyDetails> => {
    const adminName = currentUser ? currentUser.name : 'Admin';
    const saved = await settingsService.updateCompanyDetails(details, adminName);
    setCompanyDetailsState(saved);
    return saved;
  };

  const addTeamMember = async (data: AddAdminRequest): Promise<AdminUser> => {
    const adminName = currentUser ? currentUser.name : 'Admin';
    const member = await settingsService.addTeamMember(data, adminName);
    setTeamMembersState((prev) => [...prev, member]);
    return member;
  };

  const updateTeamMemberRole = async (userId: string, role: AssignableAdminRole): Promise<AdminUser> => {
    const adminName = currentUser ? currentUser.name : 'Admin';
    const updated = await settingsService.updateTeamMemberRole(userId, { role }, adminName);
    setTeamMembersState((prev) => prev.map((m) => (m.id === userId ? updated : m)));
    if (currentUser?.id === userId) {
      setCurrentUser(updated);
    }
    return updated;
  };

  const removeTeamMember = async (userId: string): Promise<void> => {
    const adminName = currentUser ? currentUser.name : 'Admin';
    await settingsService.removeTeamMember(userId, adminName);
    setTeamMembersState((prev) => prev.filter((m) => m.id !== userId));
  };

  // Compatibility aliases
  const inviteTeamMember = async (data: InviteTeamMemberRequest): Promise<AdminUser> => {
    return addTeamMember({ userId: data.email, role: data.role as AssignableAdminRole });
  };

  const updateTeamMember = async (id: string, data: UpdateTeamMemberRequest): Promise<AdminUser> => {
    if (data.role) {
      return updateTeamMemberRole(id, data.role as AssignableAdminRole);
    }
    return teamMembers.find((m) => m.id === id) || INITIAL_TEAM[0];
  };

  const resetToDefaults = () => {
    setSpots(INITIAL_SPOTS);
    setBookings(INITIAL_BOOKINGS);
    setPayouts(INITIAL_PAYOUTS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setUsers(INITIAL_USERS);
    setPricingSettingsState(DEFAULT_PRICING_SETTINGS);
    setCompanyDetailsState(INITIAL_COMPANY_DETAILS);
    setTeamMembersState(INITIAL_TEAM);
    setCurrentUser(INITIAL_TEAM[0]);
    setIsAuthenticated(true);
    authService.setBootstrapClaimed(true);

    localStorage.removeItem('parkmitra_admin_spots');
    localStorage.removeItem('parkmitra_admin_bookings');
    localStorage.removeItem('parkmitra_admin_payouts');
    localStorage.removeItem('parkmitra_admin_audit');
    localStorage.removeItem('parkmitra_admin_users');
    localStorage.removeItem('parkmitra_admin_pricing_settings');
    localStorage.removeItem('parkmitra_admin_company_details');
    localStorage.removeItem('parkmitra_admin_team');
    localStorage.removeItem('parkmitra_admin_auth_user');
    localStorage.removeItem('parkmitra_super_admin_claimed');

    addAuditLog('DATA_RESET', 'system', 'SYS', 'Reset database to demo seed state');
  };

  return (
    <AdminContext.Provider
      value={{
        activeTab,
        setActiveTab,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        theme,
        setTheme,
        resolvedIsDark,
        palette,
        setPalette,
        currentUser,
        setCurrentUser,
        switchRole,
        isAuthenticated,
        login,
        logout,
        canAccessTab,
        bootstrapStatus,
        claimSuperAdmin,
        resetBootstrapState,
        spots,
        bookings,
        payouts,
        auditLogs,
        users,
        pricingSettings,
        companyDetails,
        teamMembers,
        selectedSpotForReview,
        setSelectedSpotForReview,
        updateSpotChecklist,
        updateSpotVerificationRecords,
        verifySpotDocument,
        verifySpot,
        toggleSpotLive,
        updateSpotCommission,
        selectedBookingForDetail,
        setSelectedBookingForDetail,
        checkInBooking,
        checkOutBooking,
        cancelBooking,
        rescheduleBooking,
        extendBooking,
        createManualBooking,
        createBooking,
        resolveOverstay,
        disbursePayout,
        disburseAllPendingPayouts,
        updateUserStatus,
        commissionHistory,
        updatePricingSettings,
        updateCompanyDetails,
        addTeamMember,
        updateTeamMemberRole,
        removeTeamMember,
        inviteTeamMember,
        updateTeamMember,
        resetToDefaults,
        addAuditLog,
        logAudit: addAuditLog,
        currentAdmin: currentUser || INITIAL_TEAM[0],
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};

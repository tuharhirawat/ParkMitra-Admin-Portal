import {
  User,
  UsersQuery,
  PaginatedResponse,
  UserAccountStatus,
  Booking,
  ParkingSpot,
  UserVehicle,
  AdminDirectoryUser,
  AdminDirectoryUserDetail,
  AdminDirectoryBooking,
  AdminDirectorySpot,
  AdminUsersQuery,
  AdminUsersListResponse,
  AdminUserBookingsResponse,
  AdminUserSpotsResponse,
  DirectoryUserRole,
  DirectoryUserStatus,
  DirectoryBookingStatus,
  DirectorySpotVerificationStatus,
} from '../types';
import { INITIAL_USERS, INITIAL_BOOKINGS, INITIAL_SPOTS, MOCK_USER_VEHICLES } from '../data/mockData';
import { auditService } from './auditService';
import apiClient from './apiClient';
import { computeBookingStatus } from './bookingsService';
import { buildAdminUsersParams } from '../utils/users';
import { isRealApi } from '../config/integration';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const DEFAULT_PAGE_SIZE = 20;

const USERS_KEY = 'parkmitra_admin_users';

function getStoredUsers(): User[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_USERS;
}

function saveUsers(users: User[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export const usersService = {
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/users
   * Request: { page?: number, limit?: number, search?: string, role?: string, status?: string, city?: string }
   * Response: { data: User[], page: number, limit: number, total: number, totalPages: number }
   */
  async getUsers(query: UsersQuery = {}): Promise<PaginatedResponse<User>> {
    await delay();
    let list = [...getStoredUsers()];

    // Search
    if (query.search) {
      const q = query.search.trim().toLowerCase();
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.mobile.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
      );
    }

    // Roles (multi-select) or legacy role
    if (query.roles && query.roles.length > 0) {
      list = list.filter((u) => query.roles!.includes(u.role));
    } else if (query.role && query.role !== 'all') {
      list = list.filter((u) => u.role === query.role);
    }

    // Statuses (multi-select) or legacy status
    if (query.statuses && query.statuses.length > 0) {
      list = list.filter((u) => query.statuses!.includes(u.status));
    } else if (query.status && query.status !== 'all') {
      list = list.filter((u) => u.status === query.status);
    }

    // Cities (multi-select) or legacy city
    if (query.cities && query.cities.length > 0) {
      const lowerCities = query.cities.map((c) => c.toLowerCase());
      list = list.filter((u) => lowerCities.includes(u.city.toLowerCase()));
    } else if (query.city && query.city !== 'all') {
      list = list.filter((u) => u.city.toLowerCase() === query.city?.toLowerCase());
    }

    // Phone verification filter ('any' | 'verified' | 'unverified' | 'yes' | 'no')
    if (query.phoneVerified && query.phoneVerified !== 'any') {
      if (query.phoneVerified === 'verified' || query.phoneVerified === 'yes') {
        list = list.filter((u) => !!u.phoneVerified);
      } else if (query.phoneVerified === 'unverified' || query.phoneVerified === 'no') {
        list = list.filter((u) => !u.phoneVerified);
      }
    }

    // Has spots ('any' | 'yes' | 'no')
    if (query.hasSpots && query.hasSpots !== 'any') {
      if (query.hasSpots === 'yes') {
        list = list.filter((u) => (u.totalSpotsOwned || 0) > 0 || u.role === 'host' || u.role === 'both');
      } else if (query.hasSpots === 'no') {
        list = list.filter((u) => (u.totalSpotsOwned || 0) === 0 && u.role === 'driver');
      }
    }

    // Joined date range
    if (query.joinedFrom) {
      const fromTime = new Date(query.joinedFrom).getTime();
      list = list.filter((u) => new Date(u.joinedDate).getTime() >= fromTime);
    }
    if (query.joinedTo) {
      const toTime = new Date(query.joinedTo).getTime();
      list = list.filter((u) => new Date(u.joinedDate).getTime() <= toTime);
    }

    // Bookings range
    if (typeof query.minBookings === 'number' && !isNaN(query.minBookings)) {
      list = list.filter((u) => u.totalBookings >= query.minBookings!);
    }
    if (typeof query.maxBookings === 'number' && !isNaN(query.maxBookings)) {
      list = list.filter((u) => u.totalBookings <= query.maxBookings!);
    }

    // Sort
    const sortBy = query.sortBy || 'joinedDate';
    const sortOrder = query.sortOrder || 'desc';
    list.sort((a, b) => {
      let valA: any;
      let valB: any;
      if (sortBy === 'name') {
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
      } else if (sortBy === 'city') {
        valA = a.city.toLowerCase();
        valB = b.city.toLowerCase();
      } else if (sortBy === 'status') {
        valA = a.status;
        valB = b.status;
      } else if (sortBy === 'totalBookings') {
        valA = a.totalBookings;
        valB = b.totalBookings;
      } else {
        valA = new Date(a.joinedDate).getTime();
        valB = new Date(b.joinedDate).getTime();
      }

      if (typeof valA === 'string') {
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });

    const total = list.length;
    const page = query.page || 1;
    const limit = query.limit || 10;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = list.slice(start, start + limit);

    return { data, page, limit, total, totalPages };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/users/:id
   * Request: none (URL param: id)
   * Response: { data: User }
   */
  async getUserById(id: string): Promise<User | null> {
    await delay();
    const list = getStoredUsers();
    return list.find((u) => u.id === id) || null;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/users/:id/status
   * Request: { status: 'active' | 'blocked' | 'pending', reason?: string }
   * Response: { success: true, user: User }
   */
  async updateUserStatus(
    id: string,
    status: UserAccountStatus,
    reason?: string,
    adminName: string = 'Admin'
  ): Promise<User> {
    await delay();
    const list = getStoredUsers();
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('User not found');

    const user = list[idx];

    // Check if user is Super Admin
    try {
      const rawTeam = localStorage.getItem('parkmitra_admin_team');
      if (rawTeam) {
        const team = JSON.parse(rawTeam);
        const isSuperAdmin = team.some(
          (m: any) =>
            m.role === 'super_admin' &&
            (m.id === user.id || m.email.toLowerCase() === user.email.toLowerCase())
        );
        if (isSuperAdmin && status === 'blocked') {
          const err: any = new Error(
            'SUPER_ADMIN_PROTECTED: Super Admin account is permanent and cannot be blocked or suspended.'
          );
          err.code = 'SUPER_ADMIN_PROTECTED';
          err.status = 403;
          throw err;
        }
      }
    } catch (e: any) {
      if (e?.code === 'SUPER_ADMIN_PROTECTED') throw e;
    }

    const nowISO = new Date().toISOString();
    const updated: User = {
      ...user,
      status,
      blockReason: status === 'blocked' ? reason : undefined,
      blockedAt: status === 'blocked' ? nowISO : undefined,
      blockedBy: status === 'blocked' ? adminName : undefined,
    };
    list[idx] = updated;
    saveUsers(list);

    // Audit log
    await auditService.addAuditLog({
      action: status === 'blocked' ? 'USER_BLOCKED' : 'USER_STATUS_UPDATED',
      targetType: 'system',
      targetId: user.id,
      details: `${user.name} (${user.email}) status changed to ${status}${
        reason ? `: "${reason}"` : ''
      }`,
      adminName,
    });

    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/users/:id/bookings
   * Request: none (URL param: id)
   * Response: { data: Booking[] }
   */
  async getUserBookings(userId: string): Promise<Booking[]> {
    await delay();
    const user = (await this.getUserById(userId)) || null;
    if (!user) return [];

    let bookings = INITIAL_BOOKINGS;
    try {
      const raw = localStorage.getItem('parkmitra_admin_bookings');
      if (raw) bookings = JSON.parse(raw);
    } catch {}

    const cleanEmail = user.email.toLowerCase();
    const cleanPhone = user.mobile.replace(/\s+/g, '');

    return bookings.filter(
      (b) =>
        b.customerEmail.toLowerCase() === cleanEmail ||
        b.customerPhone.replace(/\s+/g, '') === cleanPhone ||
        b.customerName.toLowerCase() === user.name.toLowerCase()
    );
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/users/:id/spots
   * Request: none (URL param: id)
   * Response: { data: ParkingSpot[] }
   */
  async getUserSpots(userId: string): Promise<ParkingSpot[]> {
    await delay();
    let spots = INITIAL_SPOTS;
    try {
      const raw = localStorage.getItem('parkmitra_admin_spots');
      if (raw) spots = JSON.parse(raw);
    } catch {}

    const user = await this.getUserById(userId);
    if (!user) return [];

    return spots.filter(
      (s) =>
        s.hostId === userId ||
        s.hostEmail.toLowerCase() === user.email.toLowerCase() ||
        s.hostName.toLowerCase() === user.name.toLowerCase()
    );
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/users/search?q=&limit=
   * Request: { q: string, limit?: number }
   * Response: { data: User[] }
   * Error: 400 Bad Request if q is shorter than 3 characters.
   */
  async searchUsers(q: string, limit: number = 10): Promise<User[]> {
    await delay();
    const cleanQ = (q || '').trim();
    if (cleanQ.length < 3) {
      const err: any = new Error('BAD_REQUEST: Search query must be at least 3 characters.');
      err.status = 400;
      throw err;
    }

    const term = cleanQ.toLowerCase();
    const list = getStoredUsers();

    const matches = list.filter((u) => {
      // 1. Matches name, mobile, email, or user ID
      if (
        u.name.toLowerCase().includes(term) ||
        u.mobile.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        u.id.toLowerCase().includes(term)
      ) {
        return true;
      }

      // 2. Matches user's registered vehicle plate or name
      const vehicles = MOCK_USER_VEHICLES[u.id] || [];
      return vehicles.some(
        (v) =>
          v.plate.toLowerCase().includes(term) ||
          v.name.toLowerCase().includes(term)
      );
    });

    return matches.slice(0, limit);
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/users/:id/vehicles
   * Request: none (URL param: id)
   * Response: { data: UserVehicle[] }
   */
  async getUserVehicles(userId: string): Promise<UserVehicle[]> {
    await delay();
    return MOCK_USER_VEHICLES[userId] || [];
  },

  /**
   * GET /admin/users
   * Queries users with search, roles, statuses, hasSpots, joined ranges, bookings ranges, sort, page, limit.
   */
  async getDirectoryUsers(query: AdminUsersQuery = {}, signal?: AbortSignal): Promise<AdminUsersListResponse> {
    if (isRealApi('users')) {
      const params = buildAdminUsersParams(query);
      const res = await apiClient.get<AdminUsersListResponse>('/admin/users', { params, signal });
      return res.data;
    }

    await delay();
    const allUsers = getStoredUsers();
    const mappedUsers: AdminDirectoryUser[] = allUsers.map((u) => {
      const isHost = u.role === 'host' || u.role === 'both';
      const role: DirectoryUserRole = isHost ? 'host' : 'user';
      // Average across reviews of the user's parking spaces, one decimal; null when there are no reviews, which includes every non-host
      const rating: number | null =
        isHost && typeof u.rating === 'number' && !isNaN(u.rating)
          ? Number(u.rating.toFixed(1))
          : null;
      const phoneVerified: boolean =
        typeof u.phoneVerified === 'boolean' ? u.phoneVerified : true;

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        mobile: u.mobile || '-',
        role,
        status: (u.status === 'blocked' ? 'blocked' : 'active') as DirectoryUserStatus,
        joinedDate: (u.joinedDate || '').slice(0, 10),
        totalBookings: u.totalBookings || 0,
        totalSpotsOwned: u.totalSpotsOwned || 0,
        phoneVerified,
        rating,
      };
    });

    let filtered = mappedUsers.filter((u) => {
      if (query.search) {
        const q = query.search.trim().toLowerCase();
        const match =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.mobile.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q);
        if (!match) return false;
      }

      if (query.roles && query.roles.length > 0) {
        if (!query.roles.includes(u.role)) return false;
      }

      if (query.statuses && query.statuses.length > 0) {
        if (!query.statuses.includes(u.status)) return false;
      }

      if (query.phoneVerified && query.phoneVerified !== 'any') {
        if (query.phoneVerified === 'yes' && !u.phoneVerified) return false;
        if (query.phoneVerified === 'no' && u.phoneVerified) return false;
      }

      if (query.hasSpots && query.hasSpots !== 'any') {
        if (query.hasSpots === 'yes' && u.totalSpotsOwned === 0) return false;
        if (query.hasSpots === 'no' && u.totalSpotsOwned > 0) return false;
      }

      if (query.joinedFrom) {
        if (u.joinedDate < query.joinedFrom) return false;
      }
      if (query.joinedTo) {
        if (u.joinedDate > query.joinedTo) return false;
      }

      if (typeof query.minBookings === 'number' && !isNaN(query.minBookings)) {
        if (u.totalBookings < query.minBookings) return false;
      }
      if (typeof query.maxBookings === 'number' && !isNaN(query.maxBookings)) {
        if (u.totalBookings > query.maxBookings) return false;
      }

      return true;
    });

    const sortBy = query.sortBy || 'joinedDate';
    const sortOrder = query.sortOrder || 'desc';

    filtered.sort((a, b) => {
      let valA: any = a[sortBy];
      let valB: any = b[sortBy];
      if (typeof valA === 'string') {
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortOrder === 'asc' ? (valA || 0) - (valB || 0) : (valB || 0) - (valA || 0);
    });

    const total = filtered.length;
    const page = query.page || 1;
    const limit = DEFAULT_PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = filtered.slice(start, start + limit);

    return {
      data,
      page,
      limit,
      total,
      totalPages,
      summary: {
        total: mappedUsers.length,
        active: mappedUsers.filter((u) => u.status === 'active').length,
        blocked: mappedUsers.filter((u) => u.status === 'blocked').length,
      },
    };
  },

  /**
   * GET /admin/users/{id}
   */
  async getDirectoryUserById(id: string, signal?: AbortSignal): Promise<AdminDirectoryUserDetail> {
    if (isRealApi('users')) {
      const res = await apiClient.get<AdminDirectoryUserDetail>(`/admin/users/${id}`, { signal });
      return res.data;
    }

    await delay();
    const allUsers = getStoredUsers();
    const u = allUsers.find((x) => x.id === id);
    if (!u) {
      const err: any = new Error('User not found');
      err.status = 404;
      err.response = { status: 404, data: { success: false, error: 'USER_NOT_FOUND', message: 'User not found' } };
      throw err;
    }

    const isHost = u.role === 'host' || u.role === 'both';
    const role: DirectoryUserRole = isHost ? 'host' : 'user';
    const rating: number | null =
      isHost && typeof u.rating === 'number' && !isNaN(u.rating)
        ? Number(u.rating.toFixed(1))
        : null;
    const phoneVerified: boolean =
      typeof u.phoneVerified === 'boolean' ? u.phoneVerified : true;

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      mobile: u.mobile || '-',
      role,
      status: (u.status === 'blocked' ? 'blocked' : 'active') as DirectoryUserStatus,
      joinedDate: (u.joinedDate || '').slice(0, 10),
      totalBookings: u.totalBookings || 0,
      totalSpotsOwned: u.totalSpotsOwned || 0,
      phoneVerified,
      rating,
      blockReason: u.blockReason || null,
      blockedAt: u.blockedAt || null,
      blockedBy: u.blockedBy || null,
    };
  },

  /**
   * GET /admin/bookings/{id}/bookings?page=
   */
  async getDirectoryUserBookings(
    id: string,
    page: number = 1,
    signal?: AbortSignal
  ): Promise<AdminUserBookingsResponse> {
    if (isRealApi('users')) {
      const res = await apiClient.get<AdminUserBookingsResponse>(`/admin/bookings/${id}/bookings`, {
        params: { page },
        signal,
      });
      return res.data;
    }

    await delay();
    const limit = DEFAULT_PAGE_SIZE;
    const allUsers = getStoredUsers();
    const u = allUsers.find((x) => x.id === id);
    if (!u) {
      return { data: [], page: 1, limit, total: 0, totalPages: 1 };
    }

    let bookings = INITIAL_BOOKINGS;
    try {
      const raw = localStorage.getItem('parkmitra_admin_bookings');
      if (raw) bookings = JSON.parse(raw);
    } catch {}

    const cleanEmail = u.email.toLowerCase();
    const cleanPhone = (u.mobile || '').replace(/\s+/g, '');
    const matched = bookings.filter(
      (b) =>
        b.customerEmail.toLowerCase() === cleanEmail ||
        b.customerPhone.replace(/\s+/g, '') === cleanPhone ||
        b.customerName.toLowerCase() === u.name.toLowerCase()
    );

    const mapped: AdminDirectoryBooking[] = matched.map((b) => {
      const sTime = b.startTime.includes('T') ? b.startTime.split('T')[1].slice(0, 8) : b.startTime;
      const eTime = b.endTime.includes('T') ? b.endTime.split('T')[1].slice(0, 8) : b.endTime;
      const st = computeBookingStatus(b);
      return {
        id: b.id,
        spotId: b.spotId,
        spotTitle: b.spotTitle,
        vehicleNumber: b.vehicleNumber || null,
        bookingDate: b.startTime.slice(0, 10),
        startTime: sTime,
        endTime: eTime,
        totalAmount: b.totalAmount,
        status: st as DirectoryBookingStatus,
      };
    });

    const total = mapped.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = mapped.slice(start, start + limit);

    return { data, page, limit, total, totalPages };
  },

  /**
   * GET /admin/bookings/{id}/spots?page=
   */
  async getDirectoryUserSpots(
    id: string,
    page: number = 1,
    signal?: AbortSignal
  ): Promise<AdminUserSpotsResponse> {
    if (isRealApi('users')) {
      const res = await apiClient.get<AdminUserSpotsResponse>(`/admin/bookings/${id}/spots`, {
        params: { page },
        signal,
      });
      return res.data;
    }

    await delay();
    const limit = DEFAULT_PAGE_SIZE;
    const allUsers = getStoredUsers();
    const u = allUsers.find((x) => x.id === id);
    if (!u) {
      return { data: [], page: 1, limit, total: 0, totalPages: 1 };
    }

    let spots = INITIAL_SPOTS;
    try {
      const raw = localStorage.getItem('parkmitra_admin_spots');
      if (raw) spots = JSON.parse(raw);
    } catch {}

    const matched = spots.filter(
      (s) =>
        s.hostId === id ||
        s.hostEmail.toLowerCase() === u.email.toLowerCase() ||
        s.hostName.toLowerCase() === u.name.toLowerCase()
    );

    const mapped: AdminDirectorySpot[] = matched.map((s) => ({
      id: s.id,
      title: s.title,
      address: s.address,
      city: s.city,
      pricePerHour: s.hourlyRate,
      verificationStatus: (s.verificationStatus === 'approved'
        ? 'approved'
        : s.verificationStatus === 'rejected'
        ? 'rejected'
        : 'pending') as DirectorySpotVerificationStatus,
      isLive: s.isLive,
      createdAt: s.submittedAt || new Date().toISOString(),
    }));

    const total = mapped.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = mapped.slice(start, start + limit);

    return { data, page, limit, total, totalPages };
  },

  /**
   * PATCH /admin/users/{id}/status body { status: "active"|"blocked", reason? }
   */
  async updateDirectoryUserStatus(
    id: string,
    status: DirectoryUserStatus,
    reason?: string
  ): Promise<AdminDirectoryUserDetail> {
    if (isRealApi('users')) {
      const body: { status: string; reason?: string } = { status };
      if (status === 'blocked' && reason) body.reason = reason;
      const res = await apiClient.patch<AdminDirectoryUserDetail>(`/admin/users/${id}/status`, body);
      return res.data;
    }

    await delay();
    const allUsers = getStoredUsers();
    const idx = allUsers.findIndex((x) => x.id === id);
    if (idx === -1) {
      const err: any = new Error('USER_NOT_FOUND');
      err.response = { status: 404, data: { success: false, error: 'USER_NOT_FOUND', message: 'User not found' } };
      throw err;
    }

    const u = allUsers[idx];

    // Check if user is Super Admin
    try {
      const rawTeam = localStorage.getItem('parkmitra_admin_team');
      if (rawTeam) {
        const team = JSON.parse(rawTeam);
        const isSuperAdmin = team.some(
          (m: any) =>
            m.role === 'super_admin' &&
            (m.id === u.id || m.email.toLowerCase() === u.email.toLowerCase())
        );
        if (isSuperAdmin && status === 'blocked') {
          const err: any = new Error('SUPER_ADMIN_PROTECTED');
          err.response = {
            status: 403,
            data: {
              success: false,
              error: 'SUPER_ADMIN_PROTECTED',
              message: "The Super Admin account can't be blocked.",
            },
          };
          throw err;
        }
      }
    } catch (e: any) {
      if (e?.response?.data?.error === 'SUPER_ADMIN_PROTECTED') throw e;
    }

    const nowISO = new Date().toISOString();
    const updatedUser: User = {
      ...u,
      status: status as UserAccountStatus,
      blockReason: status === 'blocked' ? reason : undefined,
      blockedAt: status === 'blocked' ? nowISO : undefined,
      blockedBy: status === 'blocked' ? 'Admin' : undefined,
    };
    allUsers[idx] = updatedUser;
    saveUsers(allUsers);

    const isHost = updatedUser.role === 'host' || updatedUser.role === 'both';
    const role: DirectoryUserRole = isHost ? 'host' : 'user';
    const rating: number | null =
      isHost && typeof updatedUser.rating === 'number' && !isNaN(updatedUser.rating)
        ? Number(updatedUser.rating.toFixed(1))
        : null;
    const phoneVerified: boolean =
      typeof updatedUser.phoneVerified === 'boolean' ? updatedUser.phoneVerified : true;

    return {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      mobile: updatedUser.mobile || '-',
      role,
      status: (updatedUser.status === 'blocked' ? 'blocked' : 'active') as DirectoryUserStatus,
      joinedDate: (updatedUser.joinedDate || '').slice(0, 10),
      totalBookings: updatedUser.totalBookings || 0,
      totalSpotsOwned: updatedUser.totalSpotsOwned || 0,
      phoneVerified,
      rating,
      blockReason: updatedUser.blockReason || null,
      blockedAt: updatedUser.blockedAt || null,
      blockedBy: updatedUser.blockedBy || null,
    };
  },
};

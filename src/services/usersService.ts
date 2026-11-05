import {
  User,
  UsersQuery,
  PaginatedResponse,
  UserAccountStatus,
  Booking,
  ParkingSpot,
  UserVehicle,
} from '../types';
import { INITIAL_USERS, INITIAL_BOOKINGS, INITIAL_SPOTS, MOCK_USER_VEHICLES } from '../data/mockData';
import { auditService } from './auditService';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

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

    // KYC filter ('any' | 'verified' | 'unverified')
    if (query.kyc && query.kyc !== 'any') {
      if (query.kyc === 'verified') {
        list = list.filter((u) => !!u.kycVerified);
      } else if (query.kyc === 'unverified') {
        list = list.filter((u) => !u.kycVerified);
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
};

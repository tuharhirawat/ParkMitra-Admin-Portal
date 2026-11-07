import {
  ParkingSpot,
  SpotsQuery,
  PaginatedResponse,
  VerificationChecklist,
  VerificationStatus,
  AvailableSlot,
  AvailableSlotsQuery,
  Booking,
  VerificationChecklistItem,
  VerificationItemState,
  SpotVerificationItemRecord,
  SpotVerificationSnapshot,
  AddChecklistItemRequest,
  UpdateChecklistItemRequest,
  CreateSpotRequest,
  VehicleType,
} from '../types';
import { INITIAL_SPOTS, INITIAL_BOOKINGS, INITIAL_USERS, DEFAULT_GLOBAL_CHECKLIST } from '../data/mockData';
import { INDIAN_STATES_AND_CITIES } from '../data/locations';
import { auditService } from './auditService';
import { processAndDownscaleImage } from './bannersService';
import { generateSpotSlots, validateAmenityFeatures, SpotCapacity } from '../utils/spots';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const SPOTS_KEY = 'parkmitra_admin_spots';
const CHECKLIST_KEY = 'parkmitra_admin_checklist';

function getStoredSpots(): ParkingSpot[] {
  try {
    const raw = localStorage.getItem(SPOTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_SPOTS;
}

function saveSpots(spots: ParkingSpot[]): void {
  localStorage.setItem(SPOTS_KEY, JSON.stringify(spots));
}

function getStoredChecklist(): VerificationChecklistItem[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_GLOBAL_CHECKLIST;
}

function saveChecklist(items: VerificationChecklistItem[]): void {
  localStorage.setItem(CHECKLIST_KEY, JSON.stringify(items));
}

export const spotsService = {
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/spots
   * Request: { page?: number, limit?: number, search?: string, status?: string, city?: string }
   * Response: { data: ParkingSpot[], page: number, limit: number, total: number, totalPages: number }
   */
  async getSpots(query: SpotsQuery = {}): Promise<PaginatedResponse<ParkingSpot>> {
    await delay();
    let list = [...getStoredSpots()];

    if (query.search) {
      const q = query.search.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.hostName.toLowerCase().includes(q) ||
          s.area.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
      );
    }

    if (query.status && query.status !== 'all') {
      list = list.filter((s) => s.verificationStatus === query.status);
    }

    if (query.city && query.city !== 'all') {
      list = list.filter((s) => s.city.toLowerCase() === query.city?.toLowerCase());
    }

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
   * Endpoint: GET /admin/spots/:id
   * Request: none (URL param: id)
   * Response: { data: ParkingSpot }
   */
  async getSpotById(id: string): Promise<ParkingSpot | null> {
    await delay();
    const list = getStoredSpots();
    return list.find((s) => s.id === id) || null;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/spots/:id/checklist
   * Request: { checklist: VerificationChecklist }
   * Response: { success: true, spot: ParkingSpot }
   */
  async updateChecklist(id: string, checklist: VerificationChecklist): Promise<ParkingSpot> {
    await delay();
    const list = getStoredSpots();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Parking spot not found');

    const updated: ParkingSpot = {
      ...list[idx],
      verificationChecklist: checklist,
    };
    list[idx] = updated;
    saveSpots(list);
    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/spots/:id/documents/:docId
   * Request: { verified: boolean }
   * Response: { success: true, spot: ParkingSpot }
   */
  async verifyDocument(spotId: string, docId: string, verified: boolean): Promise<ParkingSpot> {
    await delay();
    const list = getStoredSpots();
    const idx = list.findIndex((s) => s.id === spotId);
    if (idx === -1) throw new Error('Parking spot not found');

    const spot = list[idx];
    const docs = spot.documents.map((d) => (d.id === docId ? { ...d, verified } : d));
    const updated: ParkingSpot = { ...spot, documents: docs };
    list[idx] = updated;
    saveSpots(list);
    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/spots/:id/verify
   * Request: { status: VerificationStatus, notes?: string, rejectionReason?: string, clarificationMessage?: string }
   * Response: { success: true, spot: ParkingSpot }
   */
  async verifySpot(
    id: string,
    status: VerificationStatus,
    notes?: {
      verificationNotes?: string;
      rejectionReason?: string;
      clarificationMessage?: string;
    },
    adminName: string = 'Operations'
  ): Promise<ParkingSpot> {
    await delay();
    const list = getStoredSpots();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Parking spot not found');

    const nowISO = new Date().toISOString();
    const spot = list[idx];

    // Build immutable snapshot on approval
    let snapshot: SpotVerificationSnapshot | undefined = spot.verificationSnapshot;
    if (status === 'approved') {
      const checklist = getStoredChecklist().filter((i) => i.active);
      const snapshotItems: SpotVerificationItemRecord[] = checklist.map((item) => {
        const record = spot.verificationRecords?.[item.id];
        return {
          itemId: item.id,
          itemLabel: item.label,
          category: item.category,
          mandatory: item.mandatory,
          state: record?.state || 'pending',
          verifiedBy: record?.verifiedBy || adminName,
          verifiedAt: record?.verifiedAt || nowISO,
          remark: record?.remark,
        };
      });

      snapshot = {
        verifiedAt: nowISO,
        verifiedBy: adminName,
        items: snapshotItems,
      };
    }

    const updated: ParkingSpot = {
      ...spot,
      verificationStatus: status,
      isLive: status === 'approved',
      verifiedAt: status === 'approved' ? nowISO : undefined,
      verifiedBy: status === 'approved' ? adminName : undefined,
      verificationSnapshot: snapshot,
      verificationNotes: notes?.verificationNotes || spot.verificationNotes,
      rejectionReason: status === 'rejected' ? notes?.rejectionReason : undefined,
      clarificationMessage: status === 'needs_clarification' ? notes?.clarificationMessage : undefined,
    };
    list[idx] = updated;
    saveSpots(list);

    await auditService.addAuditLog({
      action: status === 'approved' ? 'SPOT_APPROVED' : status === 'rejected' ? 'SPOT_REJECTED' : 'SPOT_VERIFICATION_STATUS',
      targetType: 'spot',
      targetId: id,
      details: `Spot ${spot.title} status updated to ${status}${notes?.verificationNotes ? ` (Notes: ${notes.verificationNotes})` : ''}`,
      adminName,
    });

    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/spots/:id/live-status
   * Request: { isLive: boolean }
   * Response: { success: true, spot: ParkingSpot }
   */
  async toggleSpotLive(id: string, isLive: boolean): Promise<ParkingSpot> {
    await delay();
    const list = getStoredSpots();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Parking spot not found');

    const updated: ParkingSpot = { ...list[idx], isLive };
    list[idx] = updated;
    saveSpots(list);
    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/spots/:id/commission
   * Request: { commissionPercent: number }
   * Response: { success: true, spot: ParkingSpot }
   */
  async updateSpotCommission(id: string, commissionPercent: number): Promise<ParkingSpot> {
    await delay();
    const list = getStoredSpots();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Parking spot not found');

    const updated: ParkingSpot = { ...list[idx], commissionPercent };
    list[idx] = updated;
    saveSpots(list);
    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/parking-spaces/:id/available-slots?start=&end=&vehicleCategory=
   * Request: { start: string, end: string, vehicleCategory: VehicleCategory }
   * Response: { data: AvailableSlot[] }
   */
  async getAvailableSlots(spaceId: string, query: AvailableSlotsQuery): Promise<AvailableSlot[]> {
    await delay();
    const spots = getStoredSpots();
    const spot = spots.find((s) => s.id === spaceId);
    if (!spot) return [];

    // Capacity & code prefix for the requested category
    let maxSlots = 0;
    let prefix = 'A-';
    if (query.vehicleCategory === '4_wheeler') {
      maxSlots = spot.capacity.fourWheeler;
      prefix = 'A-';
    } else if (query.vehicleCategory === '2_wheeler') {
      maxSlots = spot.capacity.twoWheeler;
      prefix = 'B-';
    } else if (query.vehicleCategory === 'ev_charging') {
      maxSlots = spot.capacity.evCharging;
      prefix = 'EV-';
    }

    if (maxSlots <= 0) return [];

    // Read stored bookings to exclude any overlapping active/confirmed/overstay slots
    let bookings: Booking[] = INITIAL_BOOKINGS;
    try {
      const raw = localStorage.getItem('parkmitra_admin_bookings');
      if (raw) bookings = JSON.parse(raw);
    } catch {}

    const reqStart = new Date(query.start).getTime();
    const reqEnd = new Date(query.end).getTime();

    const occupiedCodes = new Set<string>();
    for (const b of bookings) {
      if (b.spotId !== spaceId || b.status === 'cancelled') continue;
      const bStart = new Date(b.startTime).getTime();
      const bEnd = new Date(b.endTime).getTime();
      // Overlap: requested start is before booking end, AND requested end is after booking start
      if (reqStart < bEnd && reqEnd > bStart) {
        occupiedCodes.add(b.slotNumber);
      }
    }

    // Generate available slots
    const available: AvailableSlot[] = [];
    for (let i = 1; i <= maxSlots; i++) {
      const numStr = i < 10 ? `0${i}` : `${i}`;
      const code = `${prefix}${numStr}`;
      if (!occupiedCodes.has(code)) {
        available.push({
          slotId: `${spaceId}-${code}`,
          code,
          category: query.vehicleCategory,
        });
      }
    }

    return available;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/verification-checklist
   * Request: none
   * Response: { data: VerificationChecklistItem[] }
   */
  async getChecklist(): Promise<VerificationChecklistItem[]> {
    await delay();
    return [...getStoredChecklist()].sort((a, b) => a.order - b.order);
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/verification-checklist
   * Request: { label: string, description?: string, category: string, mandatory: boolean }
   * Response: { data: VerificationChecklistItem }
   */
  async addChecklistItem(
    data: AddChecklistItemRequest,
    adminName: string = 'Super Admin'
  ): Promise<VerificationChecklistItem> {
    await delay();
    const list = getStoredChecklist();
    const nextOrder = list.length > 0 ? Math.max(...list.map((i) => i.order)) + 1 : 1;
    const newItem: VerificationChecklistItem = {
      id: `CHK-${Math.floor(100 + Math.random() * 900)}`,
      label: data.label.trim(),
      description: data.description?.trim(),
      category: data.category.trim(),
      mandatory: data.mandatory,
      active: true,
      order: nextOrder,
    };
    list.push(newItem);
    saveChecklist(list);

    await auditService.addAuditLog({
      action: 'CHECKLIST_ITEM_ADDED',
      targetType: 'system',
      targetId: newItem.id,
      details: `Added verification checklist item "${newItem.label}" (${newItem.category}, mandatory: ${newItem.mandatory})`,
      adminName,
    });

    return newItem;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/verification-checklist/:id
   * Request: { label?: string, description?: string, mandatory?: boolean, active?: boolean }
   * Response: { data: VerificationChecklistItem }
   */
  async updateChecklistItem(
    id: string,
    updates: UpdateChecklistItemRequest,
    adminName: string = 'Super Admin'
  ): Promise<VerificationChecklistItem> {
    await delay();
    const list = getStoredChecklist();
    const idx = list.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Checklist item not found');

    const prev = list[idx];
    const updated: VerificationChecklistItem = {
      ...prev,
      label: updates.label !== undefined ? updates.label.trim() : prev.label,
      description: updates.description !== undefined ? updates.description.trim() : prev.description,
      mandatory: updates.mandatory !== undefined ? updates.mandatory : prev.mandatory,
      active: updates.active !== undefined ? updates.active : prev.active,
    };
    list[idx] = updated;
    saveChecklist(list);

    const action =
      updates.active === false
        ? 'CHECKLIST_ITEM_DEACTIVATED'
        : updates.active === true && prev.active === false
        ? 'CHECKLIST_ITEM_REACTIVATED'
        : 'CHECKLIST_ITEM_EDITED';

    await auditService.addAuditLog({
      action,
      targetType: 'system',
      targetId: id,
      details: `Checklist item "${updated.label}" updated: active=${updated.active}, mandatory=${updated.mandatory}`,
      adminName,
    });

    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/verification-checklist/reorder
   * Request: { orderedIds: string[] }
   * Response: { data: VerificationChecklistItem[] }
   */
  async reorderChecklist(
    orderedIds: string[],
    adminName: string = 'Super Admin'
  ): Promise<VerificationChecklistItem[]> {
    await delay();
    const list = getStoredChecklist();
    const map = new Map(list.map((item) => [item.id, item]));
    const reordered: VerificationChecklistItem[] = [];

    orderedIds.forEach((id, index) => {
      const item = map.get(id);
      if (item) {
        item.order = index + 1;
        reordered.push(item);
        map.delete(id);
      }
    });

    // Append any leftover items
    map.forEach((item) => {
      item.order = reordered.length + 1;
      reordered.push(item);
    });

    saveChecklist(reordered);

    await auditService.addAuditLog({
      action: 'CHECKLIST_REORDERED',
      targetType: 'system',
      targetId: 'checklist',
      details: `Reordered verification checklist items (${orderedIds.length} items)`,
      adminName,
    });

    return reordered;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PUT /admin/spots/:id/verification
   * Request: { items: [{ itemId, state, remark }] }
   * Response: { success: true, spot: ParkingSpot }
   */
  async updateSpotVerification(
    spotId: string,
    items: { itemId: string; state: VerificationItemState; remark?: string }[],
    adminName: string = 'Inspector'
  ): Promise<ParkingSpot> {
    await delay();
    const spots = getStoredSpots();
    const idx = spots.findIndex((s) => s.id === spotId);
    if (idx === -1) throw new Error('Parking spot not found');

    const spot = spots[idx];
    const records = { ...(spot.verificationRecords || {}) };
    const nowISO = new Date().toISOString();

    for (const item of items) {
      records[item.itemId] = {
        state: item.state,
        remark: item.remark,
        verifiedBy: item.state === 'verified' ? adminName : records[item.itemId]?.verifiedBy,
        verifiedAt: item.state === 'verified' ? nowISO : records[item.itemId]?.verifiedAt,
      };
    }

    const updatedSpot: ParkingSpot = {
      ...spot,
      verificationRecords: records,
    };
    spots[idx] = updatedSpot;
    saveSpots(spots);

    await auditService.addAuditLog({
      action: 'SPOT_VERIFICATION_ITEMS_UPDATED',
      targetType: 'spot',
      targetId: spotId,
      details: `Updated ${items.length} verification item state(s) for ${spot.title}`,
      adminName,
    });

    return updatedSpot;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/spots/upload-image
   * Request: multipart/form-data { image: File }
   * Response: { url: string }
   */
  async uploadSpotImage(file: File): Promise<string> {
    await delay(150);
    // Reuse downscale utility to produce high-quality web-safe image data URL
    return processAndDownscaleImage(file, 1200);
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/spots
   * Request: CreateSpotRequest
   * Response: { success: true, data: ParkingSpot }
   * Errors: USER_NOT_FOUND (404), ACCOUNT_BLOCKED (403), INVALID_INPUT (400), FORBIDDEN_ROLE (403)
   * The server sets listing_status = "pending", available = true and generates slot rows in the same transaction.
   * If the host's role is "driver", changes it to "both" (server sets the host flag).
   */
  async createSpot(req: CreateSpotRequest, adminName: string = 'Admin'): Promise<ParkingSpot> {
    await delay(300);

    // 1. Verify host exists and is not blocked
    let usersList = INITIAL_USERS;
    try {
      const raw = localStorage.getItem('parkmitra_admin_users');
      if (raw) usersList = JSON.parse(raw);
    } catch {}

    const hostIdx = usersList.findIndex((u) => u.id === req.hostUserId);
    if (hostIdx === -1) {
      const err: any = new Error('USER_NOT_FOUND: The requested host user was not found.');
      err.status = 404;
      err.code = 'USER_NOT_FOUND';
      throw err;
    }

    const hostUser = usersList[hostIdx];
    if (hostUser.status === 'blocked') {
      const err: any = new Error('ACCOUNT_BLOCKED: Blocked users are prohibited from registering parking spaces.');
      err.status = 403;
      err.code = 'ACCOUNT_BLOCKED';
      throw err;
    }

    // 2. Validate amenities against allowed constants
    if (!validateAmenityFeatures(req.features)) {
      const err: any = new Error('INVALID_INPUT: Feature values must match predefined allowed amenities without duplicates.');
      err.status = 400;
      err.code = 'INVALID_INPUT';
      throw err;
    }

    // 3. Find city name from cityId
    let resolvedCity = req.cityId;
    for (const state of INDIAN_STATES_AND_CITIES) {
      const foundCity = state.cities.find(
        (c) => c.id.toLowerCase() === req.cityId.toLowerCase() || c.name.toLowerCase() === req.cityId.toLowerCase()
      );
      if (foundCity) {
        resolvedCity = foundCity.name;
        break;
      }
    }

    // 4. Update host role if driver -> both
    if (hostUser.role === 'driver') {
      hostUser.role = 'both';
    }
    hostUser.totalSpotsOwned = (hostUser.totalSpotsOwned || 0) + 1;
    usersList[hostIdx] = hostUser;
    localStorage.setItem('parkmitra_admin_users', JSON.stringify(usersList));

    // 5. Build capacities and slot records
    const capacity: SpotCapacity = {
      fourWheeler: req.capacity.car || 0,
      twoWheeler: req.capacity.bike || 0,
      evCharging: req.capacity.ev || 0,
    };

    const spotId = `SPT-${req.cityId.toUpperCase()}-${String(Date.now()).slice(-4)}`;
    const slots = generateSpotSlots(spotId, capacity);

    const allowedVehicles: VehicleType[] = [];
    if (capacity.fourWheeler > 0) allowedVehicles.push('4_wheeler');
    if (capacity.twoWheeler > 0) allowedVehicles.push('2_wheeler');
    if (capacity.evCharging > 0) allowedVehicles.push('ev_charging');

    // Platform default commission
    let commissionPercent = 15;
    try {
      const pricingRaw = localStorage.getItem('parkmitra_admin_pricing_settings');
      if (pricingRaw) {
        const p = JSON.parse(pricingRaw);
        if (typeof p.defaultCommissionPercent === 'number') {
          commissionPercent = p.defaultCommissionPercent;
        }
      }
    } catch {}

    const newSpot: ParkingSpot = {
      id: spotId,
      title: req.title.trim(),
      description: req.description?.trim(),
      timezone: 'Asia/Kolkata',
      hostId: hostUser.id,
      hostName: hostUser.name,
      hostPhone: hostUser.mobile,
      hostEmail: hostUser.email,
      address: req.address.trim(),
      city: resolvedCity,
      cityId: req.cityId,
      area: req.address.split(',')[0]?.trim() || resolvedCity,
      pincode: '560001',
      coordinates: {
        lat: req.latitude,
        lng: req.longitude,
      },
      spotType: 'open_plot',
      allowedVehicles,
      capacity,
      occupiedSlots: {
        fourWheeler: 0,
        twoWheeler: 0,
        evCharging: 0,
      },
      hourlyRate: req.pricePerHour,
      dailyRate: req.pricePerDay || req.pricePerHour * 7,
      monthlyPassRate: (req.pricePerDay || req.pricePerHour * 7) * 22,
      commissionPercent,
      amenities: {
        cctv: req.features.includes('CCTV'),
        coveredRoof: req.features.includes('Covered'),
        securityGuard: req.features.includes('Guard'),
        boomBarrier: req.features.includes('Gated'),
        evFastCharger: capacity.evCharging > 0,
        open24x7: req.features.includes('24/7 Access'),
        valetAvailable: false,
      },
      features: req.features,
      slots,
      photos: req.imageUrls.length > 0 ? req.imageUrls : ['/src/assets/images/spot_underground_basement_1793550063256.jpg'],
      documents: [],
      verificationStatus: 'pending',
      verificationChecklist: {
        ownershipProof: false,
        clearAccessRoute: false,
        securityMeasures: false,
        photosMatchLocation: false,
        pricingCompliant: false,
      },
      submittedAt: new Date().toISOString(),
      isLive: false,
      totalBookingsCompleted: 0,
      totalEarningsINR: 0,
      rating: 0,
      reviewCount: 0,
    };

    const storedSpots = getStoredSpots();
    saveSpots([newSpot, ...storedSpots]);

    // Audit Log
    await auditService.addAuditLog({
      action: 'SPOT_CREATED_BY_ADMIN',
      targetType: 'spot',
      targetId: newSpot.id,
      details: `Created parking space "${newSpot.title}" for ${hostUser.name} (${hostUser.email}) with ${req.features.length} amenities`,
      adminName,
    });

    return newSpot;
  },
};

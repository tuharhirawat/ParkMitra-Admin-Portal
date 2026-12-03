import {
  BannerItem,
  BannerStatus,
  CreateBannerRequest,
  UpdateBannerRequest,
  AdminBanner,
  AdminBannersQuery,
  AdminBannersListResponse,
  AdminBannerUpsertRequest,
} from '../types';
import { getAppToday } from '../lib/bookingHelpers';
import apiClient from './apiClient';
import { isRealApi } from '../config/integration';
import { buildAdminBannersParams } from '../utils/banners';

const BANNERS_STORAGE_KEY = 'parkmitra_admin_banners';

// Initial seeded banners
const INITIAL_BANNERS: BannerItem[] = [
  {
    id: 'BNR-001',
    title: 'Monsoon EV Supercharge Pass - Flat 20% Off',
    imageUrl: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=900&auto=format&fit=crop&q=80',
    altText: 'Promotional banner offering 20 percent discount on monthly EV charging subscriptions',
    linkUrl: 'https://dev.parkmitra.co.in/ev-pass',
    startDate: '2026-10-01',
    endDate: '2026-11-30',
    isActive: true,
    displayOrder: 1,
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-15T12:30:00Z',
  },
  {
    id: 'BNR-002',
    title: 'Bengaluru Tech Park Express Fastag Entry',
    imageUrl: 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=900&auto=format&fit=crop&q=80',
    altText: 'Seamless contactless Fastag boom barrier parking in Bengaluru Tech Parks',
    linkUrl: 'https://dev.parkmitra.co.in/fastag-setup',
    startDate: '2026-10-15',
    endDate: '2026-12-31',
    isActive: true,
    displayOrder: 2,
    createdAt: '2026-10-15T08:00:00Z',
    updatedAt: '2026-10-20T09:15:00Z',
  },
  {
    id: 'BNR-003',
    title: 'Diwali Festive Weekend Parking Guarantee',
    imageUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=900&auto=format&fit=crop&q=80',
    altText: 'Reserve assured prime spots in commercial malls this Diwali',
    linkUrl: 'https://dev.parkmitra.co.in/festive-reserve',
    startDate: '2026-11-01',
    endDate: '2026-11-15',
    isActive: true,
    displayOrder: 3,
    createdAt: '2026-10-25T11:00:00Z',
    updatedAt: '2026-10-25T11:00:00Z',
  },
];

/**
 * Computes the lifecycle status of a banner based on current date and active flag.
 */
export function computeBannerStatus(banner: BannerItem): BannerStatus {
  if (!banner.isActive) {
    return 'hidden';
  }
  const today = getAppToday();
  if (banner.startDate && today < banner.startDate) {
    return 'scheduled';
  }
  if (banner.endDate && today > banner.endDate) {
    return 'expired';
  }
  return 'live';
}

/**
 * Utility to downscale image files to lightweight webp/jpeg data URLs for local storage.
 */
export async function processAndDownscaleImage(file: File, maxDimension: number = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Use webp or jpeg with good compression
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to load image file for preview'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function getStoredBanners(): BannerItem[] {
  try {
    const raw = localStorage.getItem(BANNERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(BANNERS_STORAGE_KEY, JSON.stringify(INITIAL_BANNERS));
      return [...INITIAL_BANNERS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...INITIAL_BANNERS];
  } catch {
    return [...INITIAL_BANNERS];
  }
}

function saveStoredBanners(banners: BannerItem[]): void {
  try {
    localStorage.setItem(BANNERS_STORAGE_KEY, JSON.stringify(banners));
  } catch (err) {
    console.error('Failed to save banners to localStorage:', err);
  }
}

/**
 * Banners service handling promotional app carousel items.
 *
 * Mock: store banners in localStorage with downscaled image data URLs.
 * TODO(API): upload the image to file storage and save only the URL.
 *
 * Endpoints:
 * - GET /admin/banners
 * - POST /admin/banners/upload (multipart -> { url })
 * - POST /admin/banners/create { title, imageUrl, altText, linkUrl?, startsAt?, endsAt?, active }
 * - PATCH /admin/banners/:id
 * - PATCH /admin/banners/reorder { orderedIds }
 * - DELETE /admin/banners/:id
 * (the customer portal later reads GET /banners/active)
 */
export const bannersService = {
  /**
   * TODO(API): upload the image to file storage and save only the URL.
   * Endpoint: POST /admin/banners/upload
   * Request: multipart/form-data with file
   * Response: { url: string }
   */
  async uploadBannerImage(file: File): Promise<{ url: string }> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const url = await processAndDownscaleImage(file);
    return { url };
  },

  /**
   * Endpoint: GET /admin/banners
   */
  async getBanners(): Promise<BannerItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 80));
    const banners = getStoredBanners();
    return banners.sort((a, b) => a.displayOrder - b.displayOrder);
  },

  /**
   * Endpoint: POST /admin/banners
   */
  async createBanner(data: CreateBannerRequest): Promise<BannerItem> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const banners = getStoredBanners();
    const newId = `BNR-${String(Date.now()).slice(-6)}`;
    const maxOrder = banners.reduce((max, b) => Math.max(max, b.displayOrder), 0);

    const nowISO = new Date().toISOString();
    const startDate = data.startDate || undefined;
    const endDate = data.endDate || undefined;
    const isActive = data.isActive !== undefined ? data.isActive : true;

    const newBanner: BannerItem = {
      id: newId,
      title: data.title.trim(),
      imageUrl: data.imageUrl,
      altText: data.altText.trim(),
      linkUrl: data.linkUrl?.trim() || undefined,
      startDate,
      endDate,
      isActive,
      displayOrder: maxOrder + 1,
      createdAt: nowISO,
      updatedAt: nowISO,
    };

    banners.push(newBanner);
    saveStoredBanners(banners);
    return newBanner;
  },

  /**
   * Endpoint: PATCH /admin/banners/:id
   */
  async updateBanner(id: string, data: UpdateBannerRequest): Promise<BannerItem> {
    await new Promise((resolve) => setTimeout(resolve, 80));
    const banners = getStoredBanners();
    const idx = banners.findIndex((b) => b.id === id);
    if (idx === -1) {
      throw new Error(`Banner ${id} not found`);
    }

    const startDate = data.startDate;
    const endDate = data.endDate;
    const isActive = data.isActive;

    const updated: BannerItem = {
      ...banners[idx],
      ...(data.title !== undefined && { title: data.title.trim() }),
      ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
      ...(data.altText !== undefined && { altText: data.altText.trim() }),
      ...(data.linkUrl !== undefined && { linkUrl: data.linkUrl.trim() || undefined }),
      ...(startDate !== undefined && { startDate: startDate || undefined }),
      ...(endDate !== undefined && { endDate: endDate || undefined }),
      ...(isActive !== undefined && { isActive }),
      updatedAt: new Date().toISOString(),
    };

    banners[idx] = updated;
    saveStoredBanners(banners);
    return updated;
  },

  /**
   * Toggle visibility helper (sets isActive).
   */
  async toggleBannerVisibility(id: string): Promise<BannerItem> {
    const banners = getStoredBanners();
    const banner = banners.find((b) => b.id === id);
    if (!banner) throw new Error(`Banner ${id} not found`);
    return this.updateBanner(id, { isActive: !banner.isActive });
  },

  async reorderBanners(orderedIds: string[]): Promise<BannerItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 60));
    const banners = getStoredBanners();
    const map = new Map(banners.map((b) => [b.id, b]));

    const reordered: BannerItem[] = [];
    orderedIds.forEach((id, index) => {
      const banner = map.get(id);
      if (banner) {
        banner.displayOrder = index + 1;
        banner.updatedAt = new Date().toISOString();
        reordered.push(banner);
        map.delete(id);
      }
    });

    // Append any remaining
    map.forEach((b) => {
      b.displayOrder = reordered.length + 1;
      reordered.push(b);
    });

    saveStoredBanners(reordered);
    return reordered;
  },

  async deleteBanner(id: string): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 80));
    const banners = getStoredBanners();
    const filtered = banners.filter((b) => b.id !== id);
    // Normalize display orders
    filtered.forEach((b, idx) => {
      b.displayOrder = idx + 1;
    });
    saveStoredBanners(filtered);
    return true;
  },

  // -------------------------------------------------------------------------
  // Real Backend API Endpoints (/admin/banners)
  // -------------------------------------------------------------------------

  async getAdminBanners(
    query: AdminBannersQuery = {},
    signal?: AbortSignal
  ): Promise<AdminBannersListResponse> {
    if (!isRealApi('banners')) {
      throw new Error('getAdminBanners is only used when real banners API is enabled');
    }
    const response = await apiClient.get<AdminBannersListResponse>('/admin/banners', {
      params: buildAdminBannersParams(query),
      signal,
    });
    return response.data;
  },

  async createAdminBanner(payload: AdminBannerUpsertRequest): Promise<AdminBanner> {
    if (!isRealApi('banners')) {
      throw new Error('createAdminBanner is only used when real banners API is enabled');
    }
    const response = await apiClient.post<AdminBanner>('/admin/banners/create', payload);
    return response.data;
  },

  async updateAdminBanner(
    id: string,
    payload: AdminBannerUpsertRequest
  ): Promise<AdminBanner> {
    if (!isRealApi('banners')) {
      throw new Error('updateAdminBanner is only used when real banners API is enabled');
    }
    const response = await apiClient.put<AdminBanner>(
      `/admin/banners/${encodeURIComponent(id)}`,
      payload
    );
    return response.data;
  },

  async updateAdminBannerStatus(id: string, isActive: boolean): Promise<AdminBanner> {
    if (!isRealApi('banners')) {
      throw new Error('updateAdminBannerStatus is only used when real banners API is enabled');
    }
    const response = await apiClient.patch<AdminBanner>(
      `/admin/banners/${encodeURIComponent(id)}/status`,
      { isActive }
    );
    return response.data;
  },

  async uploadAdminBannerImage(file: File): Promise<{ url: string }> {
    if (!isRealApi('banners')) {
      throw new Error('uploadAdminBannerImage is only used when real banners API is enabled');
    }
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post<{ url: string }>(
      '/admin/banners/upload-image',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },
};


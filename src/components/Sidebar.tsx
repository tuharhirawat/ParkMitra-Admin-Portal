import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  CalendarCheck2,
  ShieldCheck,
  Building2,
  TrendingUp,
  History,
  RotateCcw,
  MapPin,
  Car,
  X,
  ChevronLeft,
  ChevronRight,
  Palette,
  Users,
  Settings,
  Image as ImageIcon,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { AdminTab } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    spots,
    bookings,
    users,
    resetToDefaults,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    currentUser,
    canAccessTab,
  } = useAdmin();

  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Close mobile drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileSidebarOpen, setIsMobileSidebarOpen]);

  // Trap focus inside drawer when open on mobile
  useEffect(() => {
    if (isMobileSidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileSidebarOpen]);

  const pendingSpotsCount = spots.filter(
    (s) => s.verificationStatus === 'pending' || s.verificationStatus === 'under_review'
  ).length;

  const activeBookingsCount = bookings.filter((b) => b.status === 'active').length;

  // Operations Nav Items
  const operationsNavItems: {
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge: string | null;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'bookings',
      label: 'User Bookings',
      icon: CalendarCheck2,
      badge: activeBookingsCount > 0 ? `${activeBookingsCount} active` : null,
    },
    {
      id: 'spot-verification',
      label: 'Spot Verification',
      icon: ShieldCheck,
      badge: pendingSpotsCount > 0 ? `${pendingSpotsCount} pending` : null,
    },
    {
      id: 'spots-directory',
      label: 'Parking Inventory',
      icon: Building2,
      badge: `${spots.length} spots`,
    },
    {
      id: 'users',
      label: 'User Directory',
      icon: Users,
      badge: `${users.length}`,
    },
    {
      id: 'banners',
      label: 'Banners',
      icon: ImageIcon,
      badge: null,
    },
    {
      id: 'revenue-reports',
      label: 'Revenue & Payouts',
      icon: TrendingUp,
      badge: null,
    },
    {
      id: 'audit-logs',
      label: 'Audit Trail',
      icon: History,
      badge: null,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      badge: null,
    },
  ];

  // Management Nav Items (Super Admin Only)
  const managementNavItems: {
    id: AdminTab;
    label: string;
    icon: typeof Palette;
    badge: string | null;
  }[] = [
    {
      id: 'design',
      label: 'Design System',
      icon: Palette,
      badge: 'Audit',
    },
  ];

  const visibleOperationsItems = operationsNavItems.filter((item) => canAccessTab(item.id));
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const visibleManagementItems = isSuperAdmin ? managementNavItems : [];

  const renderNavContent = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] select-none">
      {/* 1. Brand Header (Pinned / Non-scrolling) */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--sidebar-border)] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[var(--surface-2)] border border-[var(--sidebar-border-strong)] flex items-center justify-center text-[var(--text)] font-bold shrink-0">
            <Car className="w-5 h-5 text-[var(--text)]" />
          </div>
          {(!isSidebarCollapsed || isMobile) && (
            <div className="truncate">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[#F1F4F5] text-base tracking-tight truncate">
                  ParkMitra
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wide bg-[var(--sidebar-surface-2)] text-[var(--sidebar-text-muted)] border border-[var(--sidebar-border-strong)] px-1.5 py-0.5 rounded font-medium">
                  ADMIN
                </span>
              </div>
              <p className="text-[10px] text-[var(--sidebar-text-subtle)] leading-none mt-0.5 truncate">
                Central Operations HQ
              </p>
            </div>
          )}
        </div>

        {isMobile && (
          <button
            onClick={() => setIsMobileSidebarOpen(false)}
            className="w-10 h-10 flex items-center justify-center text-[var(--sidebar-text-muted)] hover:text-white rounded-lg cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {!isMobile && (
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden lg:flex w-7 h-7 items-center justify-center rounded text-[var(--sidebar-text-subtle)] hover:text-white hover:bg-[var(--sidebar-surface-2)] transition-colors cursor-pointer"
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse to icon rail'}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse to icon rail'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* 2. Hub Tag (Pinned / Non-scrolling) */}
      {(!isSidebarCollapsed || isMobile) && (
        <div className="px-4 py-2 bg-[var(--sidebar-bg)] border-b border-[var(--sidebar-border)] text-[11px] text-[var(--sidebar-text-muted)] flex items-center justify-between shrink-0">
          <span className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-[var(--sidebar-text-subtle)] shrink-0" />
            <span className="truncate">5 Metro Hubs Active</span>
          </span>
          <span className="font-mono text-[var(--sidebar-text-subtle)] font-medium text-[10px]">IN</span>
        </div>
      )}

      {/* 3. Navigation Items (Only this section scrolls internally) */}
      <nav aria-label="Main" className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto min-h-0">
        {/* Operations Group */}
        <div className="space-y-1">
          {(!isSidebarCollapsed || isMobile) && (
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-subtle)] px-2.5 py-1">
              Operations
            </div>
          )}

          {visibleOperationsItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showFull = !isSidebarCollapsed || isMobile;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (isMobile) setIsMobileSidebarOpen(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center ${
                  showFull ? 'justify-between px-3' : 'justify-center px-0'
                } min-h-[44px] rounded-lg text-xs font-medium transition-colors cursor-pointer group relative touch-manipulation ${
                  isActive
                    ? 'bg-[var(--sidebar-surface-2)] text-[#F1F4F5] border-l-2 border-[var(--accent)] font-semibold'
                    : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-surface-2)] hover:text-white'
                }`}
                title={!showFull ? item.label : undefined}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[var(--accent-text)]' : 'text-[var(--sidebar-text-subtle)] group-hover:text-white'
                    }`}
                  />
                  {showFull && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </div>

                {showFull && item.badge && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] border border-[var(--sidebar-border-strong)]'
                          : 'bg-[var(--sidebar-surface-2)] text-[var(--sidebar-text-muted)] border border-[var(--sidebar-border)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                )}

                {/* Tooltip for collapsed icon rail */}
                {!showFull && (
                  <div className="absolute left-full ml-2 px-2.5 py-1 bg-[var(--sidebar-surface-2)] text-white text-[11px] rounded shadow-md border border-[var(--sidebar-border)] whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                    {item.label}
                    {item.badge && ` (${item.badge})`}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Management Group (Super Admin Only) */}
        {visibleManagementItems.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-[var(--sidebar-border)]">
            {(!isSidebarCollapsed || isMobile) && (
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-subtle)] px-2.5 py-1">
                Management
              </div>
            )}

            {visibleManagementItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const showFull = !isSidebarCollapsed || isMobile;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (isMobile) setIsMobileSidebarOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center ${
                    showFull ? 'justify-between px-3' : 'justify-center px-0'
                  } min-h-[44px] rounded-lg text-xs font-medium transition-colors cursor-pointer group relative touch-manipulation ${
                    isActive
                      ? 'bg-[var(--sidebar-surface-2)] text-[#F1F4F5] border-l-2 border-[var(--accent)] font-semibold'
                      : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-surface-2)] hover:text-white'
                  }`}
                  title={!showFull ? item.label : undefined}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[var(--accent-text)]' : 'text-[var(--sidebar-text-subtle)] group-hover:text-white'
                      }`}
                    />
                    {showFull && <span className="truncate whitespace-nowrap">{item.label}</span>}
                  </div>

                  {showFull && item.badge && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--sidebar-surface-2)] text-[var(--sidebar-text-muted)] border border-[var(--sidebar-border)]">
                      {item.badge}
                    </span>
                  )}

                  {!showFull && (
                    <div className="absolute left-full ml-2 px-2.5 py-1 bg-[var(--sidebar-surface-2)] text-white text-[11px] rounded shadow-md border border-[var(--sidebar-border)] whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                      {item.label}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* 4. Footer Demo Reset (Pinned / Non-scrolling) */}
      {import.meta.env.VITE_USE_MOCKS !== 'false' && (
        <div className="p-3 border-t border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] shrink-0">
          <button
            onClick={() => setIsResetConfirmOpen(true)}
            className={`w-full flex items-center justify-center gap-1.5 min-h-[44px] text-[11px] font-medium text-[var(--sidebar-text-muted)] hover:text-white bg-transparent hover:bg-[var(--sidebar-surface-2)] rounded transition-colors cursor-pointer ${
              !isSidebarCollapsed || isMobile ? 'px-2' : 'px-0'
            }`}
            title="Reset database to default seed state"
            aria-label="Reset demo data"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            {(!isSidebarCollapsed || isMobile) && <span>Reset Demo Data</span>}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* 1. Desktop & Tablet Fixed Sidebar (>= 768px, pinned to viewport) */}
      <aside
        className={`hidden md:flex flex-col fixed top-0 left-0 bottom-0 h-[100dvh] z-30 transition-all duration-200 border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] ${
          isSidebarCollapsed ? 'w-16' : 'w-64 lg:w-[280px]'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* 2. Mobile Off-Canvas Drawer (< 768px) */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity animate-in fade-in-50"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer content */}
          <div
            ref={drawerRef}
            className="relative w-[280px] max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200 focus:outline-none"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation drawer"
          >
            {renderNavContent(true)}
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Resetting Demo Data */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={resetToDefaults}
        title="Reset Demo Data?"
        consequence="This will clear mock local mutations and restore all demo bookings, facilities, users, and settings to their initial seed state."
        confirmLabel="Reset Everything"
        variant="danger"
      />
    </>
  );
};

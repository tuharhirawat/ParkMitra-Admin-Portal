import React, { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  CalendarCheck2,
  ShieldCheck,
  TrendingUp,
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

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    currentUser,
    canAccessTab,
  } = useAdmin();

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
        badge: null,
      },
      {
        id: 'parking-spaces',
        label: 'Parking Spaces',
        icon: ShieldCheck,
        badge: null,
      },
      {
        id: 'users',
        label: 'User Directory',
        icon: Users,
        badge: null,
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
  const isSuperAdmin = currentUser?.role === 'superadmin';
  const visibleManagementItems = isSuperAdmin ? managementNavItems : [];

  const renderNavContent = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full bg-[var(--sidebar-bg)] text-[var(--sidebar-fg)] select-none">
      {/* 1. Brand Header (Pinned / Non-scrolling) */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--sidebar-border)] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--sidebar-active)] flex items-center justify-center text-[var(--sidebar-fg)] font-bold shrink-0">
            <Car className="w-5 h-5 text-[var(--live)]" />
          </div>
          {(!isSidebarCollapsed || isMobile) && (
            <div className="truncate">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[var(--sidebar-fg)] text-base tracking-[-0.02em] truncate">
                  ParkMitra
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wide bg-[var(--sidebar-active)] text-[var(--sidebar-muted)] px-2 py-0.5 rounded-full font-medium">
                  ADMIN
                </span>
              </div>
              <p className="text-[11px] text-[var(--sidebar-text-subtle)] leading-none mt-0.5 truncate">
                Central Operations HQ
              </p>
            </div>
          )}
        </div>

        {isMobile && (
          <button
            onClick={() => setIsMobileSidebarOpen(false)}
            className="w-10 h-10 flex items-center justify-center text-[var(--sidebar-muted)] hover:text-[var(--sidebar-fg)] rounded-full hover:bg-[var(--sidebar-active)] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {!isMobile && (
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden md:flex w-7 h-7 items-center justify-center rounded-full text-[var(--sidebar-text-subtle)] hover:text-[var(--sidebar-fg)] hover:bg-[var(--sidebar-active)] transition-colors cursor-pointer"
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

      {/* 3. Navigation Items (Only this section scrolls internally) */}
      <nav aria-label="Main" className="flex-1 px-2.5 py-3.5 space-y-4 overflow-y-auto min-h-0">
        {/* Operations Group */}
        <div className="space-y-1">
          {(!isSidebarCollapsed || isMobile) && (
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-subtle)] px-3 py-1">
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
                  } min-h-[44px] rounded-2xl text-[13px] font-medium transition-colors cursor-pointer group relative touch-manipulation ${
                    isActive
                    ? 'bg-[var(--sidebar-active)] text-[var(--sidebar-fg)] font-semibold'
                    : 'text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-surface)] hover:text-[var(--sidebar-fg)]'
                  }`}
                title={!showFull ? item.label : undefined}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[var(--sidebar-fg)]' : 'text-[var(--sidebar-text-subtle)] group-hover:text-[var(--sidebar-fg)]'
                      }`}
                  />
                  {showFull && (
                    <>
                      {isActive && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[var(--live)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    </>
                  )}
                </div>

                {showFull && item.badge && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                        isActive
                        ? 'bg-[var(--sidebar-active)] text-[var(--sidebar-fg)]'
                        : 'bg-[var(--sidebar-surface)] text-[var(--sidebar-muted)]'
                        }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                )}

                {/* Tooltip for collapsed icon rail */}
                {!showFull && (
                  <div className="pm-tooltip absolute left-full ml-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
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
          <div className="space-y-1 pt-2.5 border-t border-[var(--sidebar-border)]">
            {(!isSidebarCollapsed || isMobile) && (
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-subtle)] px-3 py-1">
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
                    } min-h-[44px] rounded-2xl text-[13px] font-medium transition-colors cursor-pointer group relative touch-manipulation ${
                      isActive
                      ? 'bg-[var(--sidebar-active)] text-[var(--sidebar-fg)] font-semibold'
                      : 'text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-surface)] hover:text-[var(--sidebar-fg)]'
                    }`}
                  title={!showFull ? item.label : undefined}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[var(--sidebar-fg)]' : 'text-[var(--sidebar-text-subtle)] group-hover:text-[var(--sidebar-fg)]'
                        }`}
                    />
                    {showFull && (
                      <>
                        {isActive && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[var(--live)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </>
                    )}
                  </div>

                  {showFull && item.badge && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--sidebar-surface)] text-[var(--sidebar-muted)]">
                      {item.badge}
                    </span>
                  )}

                  {!showFull && (
                    <div className="pm-tooltip absolute left-full ml-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                      {item.label}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* 1. Desktop & Tablet Fixed Sidebar (>= 768px, pinned to viewport) */}
      <aside
        className={`hidden md:flex flex-col fixed top-0 left-0 bottom-0 h-[100dvh] z-30 transition-all duration-200 border-r border-[var(--sidebar-border)] ${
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
            className="fixed inset-0 pm-overlay transition-opacity animate-in fade-in-50"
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
    </>
  );
};

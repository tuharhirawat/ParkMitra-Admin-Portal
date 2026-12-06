import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Sun,
  Moon,
  Laptop,
  Check,
  ChevronDown,
  LogOut,
  Settings,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { AdminTab, ThemeMode } from '../types';

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Operations Overview',
  bookings: 'User Bookings',
  'parking-spaces': 'Parking Spaces',
  users: 'User Directory',
  banners: 'Banners',
  'revenue-reports': 'Revenue & Payouts',
  settings: 'Settings',
  design: 'Design System',
};

interface TopNavProps {}

export const TopNav: React.FC<TopNavProps> = () => {
  const {
    activeTab,
    setActiveTab,
    theme,
    setTheme,
    resolvedIsDark,
    setIsMobileSidebarOpen,
    currentUser,
    logout,
    switchRole,
    actualAdminRole,
  } = useAdmin();

  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const themeOptions: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Laptop },
  ];

  const currentThemeIcon = resolvedIsDark ? Moon : Sun;
  const ActiveThemeIcon = theme === 'system' ? Laptop : currentThemeIcon;

  const adminInitials = currentUser?.fullName
    ? currentUser.fullName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .substring(0, 2)
      .toUpperCase()
    : 'AD';

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/auth/logout
   * Request: none (Authorization: Bearer <token>)
   * Response: { success: true }
   */
  const handleLogout = async () => {
    setIsProfileMenuOpen(false);
    await logout();
  };

  return (
    <header className="sticky top-2.5 sm:top-3 z-20 mx-4 sm:mx-6 lg:mx-8 mt-2.5 sm:mt-3 h-14 px-3.5 sm:px-5 rounded-2xl liquid-glass border flex items-center justify-between gap-3 sm:gap-6 shrink-0 transition-all">
      {/* Zone 1: Mobile Hamburger & Contextual Workspace Label */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Mobile menu trigger (< 768px) */}
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="md:hidden flex items-center justify-center w-10 h-10 -ml-1 rounded-xl text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--glass-bg-subtle)] transition-colors cursor-pointer touch-manipulation"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline-block w-2 h-2 rounded-full bg-[var(--accent)] shrink-0 opacity-75" aria-hidden="true" />
          <span className="type-body font-semibold text-[var(--text)] truncate tracking-[-0.01em]">
            {TAB_LABELS[activeTab] || 'ParkMitra HQ'}
          </span>
        </div>
      </div>

      {/* Zone 3: Actions, Theme Switcher & Admin Profile with Logout */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Theme Toggle Menu (Light / Dark / System) */}
        <div className="relative" ref={themeMenuRef}>
          <button
            onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
            className="flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px] rounded-full liquid-glass-subtle text-[var(--text-muted)] hover:text-[var(--text)] border transition-colors cursor-pointer touch-manipulation"
            aria-label={`Current theme: ${theme}. Click to change theme`}
            aria-haspopup="true"
            aria-expanded={isThemeMenuOpen}
          >
            <ActiveThemeIcon className="w-4 h-4" />
          </button>

          {isThemeMenuOpen && (
            <div className="absolute right-0 mt-2 w-40 glass-popover border rounded-2xl py-1.5 z-50 type-meta animate-in fade-in-50 duration-150">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-[var(--text-subtle)] border-b border-[var(--border)]">
                Theme
              </div>
              <div className="p-1 space-y-0.5">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => {
                        setTheme(opt.value);
                        setIsThemeMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-subtle)] font-semibold text-[var(--text)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--glass-bg-subtle)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Admin Profile Dropdown Menu with Logout */}
        <div className="relative" ref={profileMenuRef}>
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2.5 pl-1 pr-1 xl:pr-2.5 min-h-[40px] rounded-full xl:liquid-glass-subtle xl:border text-left cursor-pointer group focus:outline-none transition-colors"
            aria-label="Admin account menu"
            aria-expanded={isProfileMenuOpen}
          >
            <div className="w-8 h-8 rounded-full liquid-glass-subtle text-[var(--text)] font-semibold text-xs flex items-center justify-center border border-[var(--border-strong)] group-hover:border-[var(--accent)] transition-colors">
              {adminInitials}
            </div>
            <div className="hidden xl:block text-left">
              <p className="text-xs font-semibold text-[var(--text)] leading-none truncate max-w-[120px]">
                {currentUser?.fullName || 'Kunal Verma'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] leading-none mt-0.5 capitalize truncate max-w-[120px]">
                {currentUser?.role?.replace('_', ' ') || 'Super Admin'}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)] hidden xl:block" />
          </button>

          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 glass-popover border rounded-2xl py-2 z-50 text-xs animate-in fade-in-50 duration-150">
              <div className="px-3.5 py-2.5 border-b border-[var(--border)]">
                <div className="font-semibold text-[var(--text)] truncate">
                  {currentUser?.fullName || 'Kunal Verma'}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-subtle)] truncate mt-0.5">
                  {currentUser?.email || 'admin@parkmitra.in'}
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-muted)] capitalize font-medium">
                  {currentUser?.role?.replace('_', ' ') || 'Super Admin'}
                </div>
              </div>

              {/* Persona Switcher - Super Admin only */}
              {actualAdminRole === 'superadmin' && (
                <div className="px-3 py-2 border-b border-[var(--border)]">
                  <div className="px-1 text-[11px] font-semibold text-[var(--text-subtle)] mb-1.5">
                    Preview as role
                  </div>

                  <div className="space-y-0.5">
                    {(
                      [
                        { role: 'superadmin', label: 'Super Admin' },
                        { role: 'admin', label: 'Admin' },
                        { role: 'operations', label: 'Operations' },
                        { role: 'fieldofficer', label: 'Field Officer' },
                        { role: 'finance', label: 'Finance' },
                        { role: 'moderator', label: 'Moderator' },
                        { role: 'support', label: 'Support' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.role}
                        onClick={() => {
                          switchRole(item.role);
                          setIsProfileMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition-colors cursor-pointer ${
                          currentUser?.role === item.role
                            ? 'bg-[var(--surface-2)] text-[var(--text)] font-semibold border border-[var(--border-strong)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--glass-bg-subtle)]'
                        }`}
                      >
                        <span>{item.label}</span>

                        {currentUser?.role === item.role && (
                          <Check className="w-3 h-3 text-[var(--accent-text)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Navigation links */}
              <div className="p-1">
                <button
                  onClick={() => {
                    setActiveTab('settings');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left text-[var(--text)] hover:bg-[var(--glass-bg-subtle)] transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                  <span>Platform Settings</span>
                </button>
              </div>

              {/* Logout Button */}
              <div className="p-1 pt-1.5 border-t border-[var(--border)]">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

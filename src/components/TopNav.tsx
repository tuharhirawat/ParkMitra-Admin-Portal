import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  Menu,
  Sun,
  Moon,
  Laptop,
  Check,
  ChevronDown,
  LogOut,
  UserCheck,
  Shield,
  Settings,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { ThemeMode, AdminRole } from '../types';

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

  const [currentTime, setCurrentTime] = useState<string>('');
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

  // Update live clock (IST)
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const dateStr = now.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
      });
      setCurrentTime(`${dateStr} · ${timeStr} IST`);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const getBreadcrumbs = () => {
    switch (activeTab) {
      case 'overview':
        return ['Console', 'Overview'];
      case 'bookings':
        return ['Operations', 'User Bookings'];
      case 'spot-verification':
        return ['Onboarding', 'Spot Verification'];
      case 'spots-directory':
        return ['Inventory', 'Parking Hubs'];
      case 'users':
        return ['Community', 'Users Directory'];
      case 'revenue-reports':
        return ['Finance', 'Revenue & Payouts'];
      case 'audit-logs':
        return ['Security', 'Audit Trail'];
      case 'settings':
        return ['Management', 'Platform Settings'];
      case 'design':
        return ['Design System', 'Design Showcase'];
      default:
        return ['Console'];
    }
  };

  const breadcrumbs = getBreadcrumbs();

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
    <header className="h-16 px-4 sm:px-6 lg:px-8 bg-[var(--surface)] border-b border-[var(--border)] flex items-center justify-between gap-3 sm:gap-6 shrink-0 sticky top-0 z-20 transition-colors">
      {/* Zone 1: Mobile Hamburger & Contextual Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Mobile menu trigger (< 768px) */}
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="md:hidden flex items-center justify-center w-11 h-11 -ml-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Breadcrumb Trail */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 text-xs truncate">
          <span className="font-bold tracking-tight text-[var(--text)] whitespace-nowrap">
            ParkMitra
          </span>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb}>
              <span className="text-[var(--text-subtle)]" aria-hidden="true">/</span>
              <span
                className={`truncate ${
                  idx === breadcrumbs.length - 1
                    ? 'font-semibold text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                  }`}
              >
                {crumb}
              </span>
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Zone 2: Live IST Clock (Hidden on phone screens to prevent clutter) */}
      <div className="hidden lg:flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] bg-[var(--surface-2)] px-3 py-1.5 rounded-lg border border-[var(--border)] shrink-0">
        <Clock className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
        <span>{currentTime || 'Syncing IST...'}</span>
      </div>

      {/* Zone 3: Actions, Theme Switcher & Admin Profile with Logout */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Theme Toggle Menu (Light / Dark / System) */}
        <div className="relative" ref={themeMenuRef}>
          <button
            onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
            className="flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border border-[var(--border)] transition-colors cursor-pointer touch-manipulation"
            aria-label={`Current theme: ${theme}. Click to change theme`}
            aria-haspopup="true"
            aria-expanded={isThemeMenuOpen}
          >
            <ActiveThemeIcon className="w-4 h-4" />
          </button>

          {isThemeMenuOpen && (
            <div className="absolute right-0 mt-2 w-36 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl shadow-lg py-1 z-50 text-xs animate-in fade-in-50 duration-150">
              <div className="px-3 py-1.5 text-[10px] uppercase font-semibold tracking-wider text-[var(--text-subtle)] border-b border-[var(--border)]">
                Theme
              </div>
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
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[var(--surface)] transition-colors cursor-pointer ${
                      isSelected ? 'font-semibold text-[var(--accent)]' : 'text-[var(--text)]'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Admin Profile Dropdown Menu with Logout */}
        <div className="relative" ref={profileMenuRef}>
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2 pl-0.5 sm:pl-1 min-h-[44px] text-left cursor-pointer group focus:outline-none"
            aria-label="Admin account menu"
            aria-expanded={isProfileMenuOpen}
          >
            <div className="w-9 h-9 rounded-full bg-[var(--sidebar-surface-2)] text-[var(--sidebar-text)] font-semibold text-xs flex items-center justify-center border border-[var(--sidebar-border-strong)] shadow-xs group-hover:border-[var(--accent)] transition-colors">
              {adminInitials}
            </div>
            <div className="hidden xl:block text-left">
              <p className="text-xs font-semibold text-[var(--text)] leading-none truncate max-w-[120px]">
                {currentUser?.fullName || 'Kunal Verma'}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] leading-none mt-1 capitalize truncate max-w-[120px]">
                {currentUser?.role?.replace('_', ' ') || 'Super Admin'}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)] hidden xl:block" />
          </button>

          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl shadow-2xl py-2 z-50 text-xs animate-in fade-in-50 duration-150">
              <div className="px-3 py-2 border-b border-[var(--border)]">
                <div className="font-semibold text-[var(--text)] truncate">
                  {currentUser?.fullName || 'Kunal Verma'}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-subtle)] truncate">
                  {currentUser?.email || 'admin@parkmitra.in'}
                </div>
                <div className="mt-1.5">
                  <span className="text-[10px] font-mono uppercase bg-[var(--surface)] text-[var(--text-muted)] px-1.5 py-0.5 rounded font-medium border border-[var(--border-strong)]">
                    {currentUser?.role?.replace('_', ' ') || 'Super Admin'}
                  </span>
                </div>
              </div>

              {/* Persona Switcher - Super Admin only */}
              {actualAdminRole === 'superadmin' && (
                <div className="px-3 py-2 border-b border-[var(--border)]">
                  <div className="text-[10px] uppercase font-semibold text-[var(--text-subtle)] mb-1">
                    Preview As Role
                  </div>

                  <div className="space-y-1">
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
                        className={`w-full text-left px-2 py-1 rounded text-[11px] flex items-center justify-between transition-colors ${
                          currentUser?.role === item.role
                            ? 'bg-[var(--surface-2)] text-[var(--text)] font-semibold border border-[var(--border-strong)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]'
                          }`}
                      >
                        <span>{item.label}</span>

                        {currentUser?.role === item.role && (
                          <Check className="w-3 h-3 text-[var(--accent)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Navigation links */}
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveTab('settings');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                  <span>Platform Settings</span>
                </button>
              </div>

              {/* Logout Button */}
              <div className="pt-1 border-t border-[var(--border)]">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer font-medium"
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

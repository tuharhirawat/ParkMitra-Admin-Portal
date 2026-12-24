import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Car, Loader2 } from 'lucide-react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { DashboardOverview } from './components/DashboardOverview';
import { BookingsManager } from './components/BookingsManager';
import { ParkingSpacesManager } from './components/ParkingSpacesManager';
import { UsersManager } from './components/UsersManager';
import { RevenueReports } from './components/RevenueReports';
import { SettingsView } from './components/SettingsView';
import { BannersManager } from './components/BannersManager';
import { DesignSystemShowcase } from './components/DesignSystemShowcase';
import { LoginView } from './pages/LoginView';
import { AuthCallbackView } from './pages/AuthCallbackView';
import { UnauthorizedView } from './components/UnauthorizedView';
import { NotFoundView } from './components/NotFoundView';
import { NewBookingModal } from './components/NewBookingModal';
import { DemoPaymentModal } from './components/DemoPaymentModal';
import { AdminTab } from './types';
import {
  getLegacyRedirectTarget,
  getTabFromPath,
  isValidRoute,
} from './utils/routes';
import {
  DEFAULT_POST_LOGIN_ROUTE,
  getLoginUrlWithRedirect,
  safeRedirect,
} from './utils/adminAuth';

const AdminLayout: React.FC = () => {
  const {
    activeTab,
    isSidebarCollapsed,
  } = useAdmin();
  const [isNewBookingOpen, setIsNewBookingOpen] = useState(false);
  const [confirmedBookingEvent, setConfirmedBookingEvent] = useState<{ id: string; ts: number } | null>(null);
  const shouldReduceMotion = useReducedMotion();

  // Document title sync per screen
  useEffect(() => {
    const titles: Record<AdminTab, string> = {
      overview: 'Operations Overview | ParkMitra Central HQ',
      bookings: 'User Bookings | ParkMitra Central HQ',
      'parking-spaces': 'Parking Spaces | ParkMitra Central HQ',
      users: 'User Directory | ParkMitra Central HQ',
      banners: 'Banners | ParkMitra Central HQ',
      'revenue-reports': 'Revenue & Financial Statements | ParkMitra Central HQ',
      settings: 'Platform Settings | ParkMitra Central HQ',
      design: 'Design System Audit | ParkMitra Central HQ',
    };
    document.title = titles[activeTab] || 'ParkMitra Admin Portal';
  }, [activeTab]);

  return (
    <div className="flex min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-transparent text-[var(--text)] font-sans antialiased transition-colors">
      {/* Skip to Content Link for Keyboard / Screen Reader Accessibility */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--ink)] focus:text-[var(--on-ink)] focus:font-semibold focus:rounded-[14px] focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>

      {/* 1. Left Sidebar: Fixed to Viewport (Pinned header/footer, internal scroll) */}
      <Sidebar />

      {/* 2. Main Workspace Frame: Margined by sidebar width, scrolls independently */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-[100dvh] overflow-x-hidden transition-all duration-200 ${
          isSidebarCollapsed ? 'md:ml-16' : 'md:ml-64 lg:ml-[280px]'
          }`}
      >
        {/* Top Header Bar */}
        <TopNav />

        {/* Scrollable Content Viewport with Responsive Padding & Fluid Max Width */}
        <main
          id="main"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-4 sm:p-6 safe-area-bottom focus:outline-none"
        >
          <div className="max-w-[1440px] mx-auto w-full">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              {activeTab === 'overview' && <DashboardOverview />}
              {activeTab === 'bookings' && (
                <BookingsManager
                  onOpenNewBooking={() => setIsNewBookingOpen(true)}
                  confirmedBooking={confirmedBookingEvent}
                  onConsumedConfirmedBooking={() => setConfirmedBookingEvent(null)}
                />
              )}
              {activeTab === 'parking-spaces' && <ParkingSpacesManager />}
              {activeTab === 'users' && <UsersManager />}
              {activeTab === 'banners' && <BannersManager />}
              {activeTab === 'revenue-reports' && <RevenueReports />}
              {activeTab === 'settings' && <SettingsView />}

              {/* Design System: Restricted to Super Admin Only */}
              {activeTab === 'design' && <DesignSystemShowcase />}
            </motion.div>
          </div>
        </main>
      </div>

      {/* Floating Modals */}
      <NewBookingModal
        isOpen={isNewBookingOpen}
        onClose={() => setIsNewBookingOpen(false)}
        onBookingConfirmed={(bookingId) => {
          setIsNewBookingOpen(false);
          setConfirmedBookingEvent({ id: bookingId, ts: Date.now() });
        }}
      />
      <DemoPaymentModal />
    </div>
  );
};

const Redirect: React.FC<{
  to: string;
  replace?: boolean;
}> = ({ to, replace = true }) => {
  const { navigate } = useAdmin();

  useEffect(() => {
    navigate(to, replace);
  }, [navigate, to, replace]);

  return null;
};

const RedirectToLogin: React.FC = () => {
  const { navigate } = useAdmin();
  const hasRedirectedRef = React.useRef(false);

  useEffect(() => {
    if (hasRedirectedRef.current) return;
    hasRedirectedRef.current = true;
    const target =
      typeof window !== 'undefined'
        ? getLoginUrlWithRedirect(`${window.location.pathname}${window.location.search}`)
        : '/login';
    navigate(target, true);
  }, [navigate]);

  return null;
};

const PostLoginRedirect: React.FC = () => {
  const { navigate } = useAdmin();
  const hasRedirectedRef = React.useRef(false);

  useEffect(() => {
    if (hasRedirectedRef.current) return;
    hasRedirectedRef.current = true;
    const redirectTo =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('redirectTo')
        : null;
    navigate(safeRedirect(redirectTo), true);
  }, [navigate]);

  return null;
};

const RootRouter: React.FC = () => {
  const {
    isAuthenticated,
    currentUser,
    currentPath,
    canAccessTab,
    authLoading,
  } = useAdmin();

  // Public route: must sit outside both authLoading and signed-in guards
  if (currentPath === '/auth/callback') {
    return <AuthCallbackView />;
  }

  if (authLoading) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-transparent text-[var(--text)] transition-colors select-none">
        <div
          className="relative w-full max-w-[420px] pm-card p-6 sm:p-8 text-center"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-col items-center mb-5">
            <div className="w-14 h-14 pm-inner border border-[var(--hairline)] flex items-center justify-center text-[var(--text)] mb-3.5">
              <Car className="w-7 h-7 text-[var(--text)]" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="type-page-title text-[var(--text)]">ParkMitra</h1>
              <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--input)] text-[var(--text-muted)] px-2.5 py-0.5 rounded-full font-semibold border border-[var(--hairline)]">
                ADMIN CONSOLE
              </span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2.5 py-1">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" aria-hidden="true" />
            <p className="type-meta text-[var(--text-muted)]">
              Checking your admin session...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 1. Legacy route redirects (/spot-verification, /spots-directory -> /parking-spaces)
  const legacyTarget = getLegacyRedirectTarget(currentPath);
  if (legacyTarget) {
    if (!isAuthenticated) {
      return (
        <>
          <RedirectToLogin />
          <LoginView />
        </>
      );
    }

    if (!currentUser || currentUser.role === null) {
      return <UnauthorizedView />;
    }

    const searchSuffix = typeof window !== 'undefined' ? window.location.search : '';
    return <Redirect to={`${legacyTarget}${searchSuffix}`} replace />;
  }

  // 2. Invalid route
  if (!isValidRoute(currentPath)) {
    if (!isAuthenticated) {
      return (
        <>
          <Redirect to="/login" />
          <LoginView />
        </>
      );
    }

    return <NotFoundView pathname={currentPath} />;
  }

  // 3. /login
  if (currentPath === '/login') {
    if (!isAuthenticated) {
      return <LoginView />;
    }

    if (!currentUser || currentUser.role === null) {
      return <UnauthorizedView />;
    }

    return (
      <>
        <PostLoginRedirect />
        <AdminLayout />
      </>
    );
  }

  // 5. /
  if (currentPath === '/') {
    if (!isAuthenticated) {
      return (
        <>
          <Redirect to="/login" />
          <LoginView />
        </>
      );
    }

    if (!currentUser || currentUser.role === null) {
      return <UnauthorizedView />;
    }

    return (
      <>
        <Redirect to={DEFAULT_POST_LOGIN_ROUTE} />
        <AdminLayout />
      </>
    );
  }

  // 5. Any other valid route requires authentication
  if (!isAuthenticated) {
    return (
      <>
        <RedirectToLogin />
        <LoginView />
      </>
    );
  }

  // 5. Authenticated but no admin role
  if (!currentUser || currentUser.role === null) {
    return <UnauthorizedView />;
  }

  // 6. Valid route but user does not have permission
  const tabFromPath = getTabFromPath(currentPath);
  if (tabFromPath && !canAccessTab(tabFromPath)) {
    return <UnauthorizedView unauthorizedTab={tabFromPath} />;
  }

  // 7. Authorized admin route
  return <AdminLayout />;
};

export default function App() {
  return (
    <AdminProvider>
      <RootRouter />
    </AdminProvider>
  );
}

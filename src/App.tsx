import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { DashboardOverview } from './components/DashboardOverview';
import { BookingsManager } from './components/BookingsManager';
import { ParkingSpacesManager } from './components/ParkingSpacesManager';
import { UsersManager } from './components/UsersManager';
import { RevenueReports } from './components/RevenueReports';
import { AuditLogsView } from './components/AuditLogsView';
import { SettingsView } from './components/SettingsView';
import { BannersManager } from './components/BannersManager';
import { DesignSystemShowcase } from './components/DesignSystemShowcase';
import { LoginView } from './pages/LoginView';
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
      banners: 'Promotional Banners | ParkMitra Central HQ',
      'revenue-reports': 'Revenue & Financial Statements | ParkMitra Central HQ',
      'audit-logs': 'Audit Trail & Compliance | ParkMitra Central HQ',
      settings: 'Platform Settings | ParkMitra Central HQ',
      design: 'Design System Audit | ParkMitra Central HQ',
    };
    document.title = titles[activeTab] || 'ParkMitra Admin Portal';
  }, [activeTab]);

  return (
    <div className="flex min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-[var(--bg)] text-[var(--text)] font-sans antialiased transition-colors">
      {/* Skip to Content Link for Keyboard / Screen Reader Accessibility */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--accent)] focus:text-[var(--on-accent)] focus:font-semibold focus:rounded-lg focus:shadow-lg focus:outline-none"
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
          className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 safe-area-bottom focus:outline-none"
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
              {activeTab === 'audit-logs' && <AuditLogsView />}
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

const RootRouter: React.FC = () => {
  const {
    isAuthenticated,
    currentUser,
    currentPath,
    canAccessTab,
    authLoading,
  } = useAdmin();

  if (authLoading) {
    return null;
  }

  // 1. Legacy route redirects (/spot-verification, /spots-directory -> /parking-spaces)
  const legacyTarget = getLegacyRedirectTarget(currentPath);
  if (legacyTarget) {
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

  // 2. /login
  if (currentPath === '/login') {
    if (!isAuthenticated) {
      return <LoginView />;
    }

    if (!currentUser || currentUser.role === null) {
      return <UnauthorizedView />;
    }

    return (
      <>
        <Redirect to="/overview" />
        <AdminLayout />
      </>
    );
  }

  // 3. /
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
        <Redirect to="/overview" />
        <AdminLayout />
      </>
    );
  }

  // 4. Any other valid route requires authentication
  if (!isAuthenticated) {
    return (
      <>
        <Redirect to="/login" />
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

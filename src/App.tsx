import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { DashboardOverview } from './components/DashboardOverview';
import { BookingsManager } from './components/BookingsManager';
import { SpotVerificationQueue } from './components/SpotVerificationQueue';
import { SpotsDirectory } from './components/SpotsDirectory';
import { UsersManager } from './components/UsersManager';
import { RevenueReports } from './components/RevenueReports';
import { AuditLogsView } from './components/AuditLogsView';
import { SettingsView } from './components/SettingsView';
import { BannersManager } from './components/BannersManager';
import { DesignSystemShowcase } from './components/DesignSystemShowcase';
import { LoginView } from './components/LoginView';
import { UnauthorizedView } from './components/UnauthorizedView';
import { NotFoundView } from './components/NotFoundView';
import { NewBookingModal } from './components/NewBookingModal';
import { DemoPaymentModal } from './components/DemoPaymentModal';
import { AdminTab } from './types';
import { getTabFromPath, isValidRoute } from './utils/routes';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

const AdminLayout: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    isSidebarCollapsed,
    currentUser,
  } = useAdmin();
  const [isNewBookingOpen, setIsNewBookingOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  // Document title sync per screen
  useEffect(() => {
    const titles: Record<AdminTab, string> = {
      overview: 'Operations Overview | ParkMitra Central HQ',
      bookings: 'User Bookings | ParkMitra Central HQ',
      'spot-verification': 'Spot Verification | ParkMitra Central HQ',
      'spots-directory': 'Parking Inventory | ParkMitra Central HQ',
      users: 'User Directory | ParkMitra Central HQ',
      banners: 'Promotional Banners | ParkMitra Central HQ',
      'revenue-reports': 'Revenue & Financial Statements | ParkMitra Central HQ',
      'audit-logs': 'Audit Trail & Compliance | ParkMitra Central HQ',
      settings: 'Platform Settings | ParkMitra Central HQ',
      design: 'Design System Audit | ParkMitra Central HQ',
    };
    document.title = titles[activeTab] || 'ParkMitra Admin Portal';
  }, [activeTab]);

  const isSuperAdmin = currentUser?.role === 'super_admin';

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
                />
              )}
              {activeTab === 'spot-verification' && <SpotVerificationQueue />}
              {activeTab === 'spots-directory' && <SpotsDirectory />}
              {activeTab === 'users' && <UsersManager />}
              {activeTab === 'banners' && <BannersManager />}
              {activeTab === 'revenue-reports' && <RevenueReports />}
              {activeTab === 'audit-logs' && <AuditLogsView />}
              {activeTab === 'settings' && <SettingsView />}

              {/* Design System: Restricted to Super Admin Only */}
              {activeTab === 'design' && (
                isSuperAdmin ? (
                  <DesignSystemShowcase />
                ) : (
                  <div className="p-8 bg-[var(--surface)] border border-[var(--border)] rounded-xl text-center space-y-4 max-w-md mx-auto my-12">
                    <div className="w-12 h-12 rounded-xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] flex items-center justify-center mx-auto">
                      <ShieldAlert className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text)]">Not Authorized</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Access to the Design System token audit is restricted strictly to the Super Admin.
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveTab('overview')}
                      className="min-h-[44px] px-4 text-xs font-semibold text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Return to Overview</span>
                    </button>
                  </div>
                )
              )}
            </motion.div>
          </div>
        </main>
      </div>

      {/* Floating Modals */}
      <NewBookingModal
        isOpen={isNewBookingOpen}
        onClose={() => setIsNewBookingOpen(false)}
      />
      <DemoPaymentModal />
    </div>
  );
};

const RootRouter: React.FC = () => {
  const { isAuthenticated, currentUser, currentPath, canAccessTab } = useAdmin();

  // 1. Invalid route (URL does not match any existing Admin Portal route)
  // Show 404 Not Found page without redirecting
  if (!isValidRoute(currentPath)) {
    return <NotFoundView pathname={currentPath} />;
  }

  // 2. /login route explicitly requested
  if (currentPath === '/login') {
    return <LoginView />;
  }

  // 3. Root '/' route: if unauthenticated -> /login; if authenticated with role -> /overview
  if (currentPath === '/') {
    if (!isAuthenticated) {
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/login');
      }
      return <LoginView />;
    }
    if (!currentUser || currentUser.role === null) {
      return <UnauthorizedView />;
    }
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/overview');
    }
    return <AdminLayout />;
  }

  // 4. Any other valid route: requires authentication
  if (!isAuthenticated) {
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/login');
    }
    return <LoginView />;
  }

  // 5. Authenticated but user has role === null (no admin access)
  if (!currentUser || currentUser.role === null) {
    return <UnauthorizedView />;
  }

  // 6. Valid route, but current user's role does not have access to it
  // Show existing Unauthorized page without redirecting
  const tabFromPath = getTabFromPath(currentPath);
  if (tabFromPath && !canAccessTab(tabFromPath)) {
    return <UnauthorizedView unauthorizedTab={tabFromPath} />;
  }

  // 7. Authenticated Admin on authorized valid route -> Portal Workspace
  return <AdminLayout />;
};

export default function App() {
  return (
    <AdminProvider>
      <RootRouter />
    </AdminProvider>
  );
}

import React, { useEffect } from 'react';
import { FileQuestion, ArrowLeft, LogIn } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

interface NotFoundViewProps {
  pathname?: string;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ pathname }) => {
  const { setActiveTab, isAuthenticated } = useAdmin();

  useEffect(() => {
    document.title = 'Page Not Found (404) | ParkMitra Central HQ';
  }, []);

  const displayPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : 'unknown');

  const handleGoHome = () => {
    if (isAuthenticated) {
      setActiveTab('overview');
    } else {
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/login');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-transparent text-[var(--text)] transition-colors select-none">
      <div className="w-full max-w-md pm-card p-6 sm:p-8 text-center space-y-6">
        {/* 404 Icon */}
        <div className="w-16 h-16 pm-inner flex items-center justify-center text-[var(--text-subtle)] mx-auto">
          <FileQuestion className="w-8 h-8" />
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--input)] text-[var(--text-muted)] px-2.5 py-0.5 rounded-full font-semibold border border-[var(--hairline)]">
            404 NOT FOUND
          </span>
          <h1 className="type-page-title text-[var(--text)] mt-2">
            Page Not Found
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
            The requested URL does not match any operational section in the ParkMitra Admin Portal.
          </p>
        </div>

        {/* Invalid URL Info Box */}
        <div className="p-3 pm-inner text-left font-mono text-xs flex items-center justify-between gap-3 overflow-hidden">
          <span className="text-[11px] text-[var(--text-subtle)] font-sans uppercase font-medium shrink-0">
            Invalid Route
          </span>
          <span className="font-semibold text-[var(--text)] truncate text-right">
            {displayPath}
          </span>
        </div>

        {/* Primary Action Button */}
        <button
          onClick={handleGoHome}
          className="pm-btn-primary w-full"
        >
          {isAuthenticated ? (
            <>
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Operations Overview</span>
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              <span>Go to Sign In</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

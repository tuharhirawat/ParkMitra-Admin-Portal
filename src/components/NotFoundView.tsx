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
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)] transition-colors select-none">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-6">
        {/* 404 Icon */}
        <div className="w-16 h-16 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-[var(--text-subtle)] mx-auto shadow-xs">
          <FileQuestion className="w-8 h-8" />
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2.5 py-0.5 rounded font-semibold border border-[var(--border-strong)]">
            404 NOT FOUND
          </span>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text)] mt-2">
            Page Not Found
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
            The requested URL does not match any operational section in the ParkMitra Admin Portal.
          </p>
        </div>

        {/* Invalid URL Info Box */}
        <div className="p-3 bg-[var(--surface-2)] rounded-xl border border-[var(--border)] text-left font-mono text-xs flex items-center justify-between gap-3 overflow-hidden">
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
          className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-semibold text-[var(--on-accent)] flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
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

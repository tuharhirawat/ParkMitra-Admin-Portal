import React, { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';

export interface InfoTipProps {
  label: string;
  content: string;
  align?: 'center' | 'right' | 'left';
  onHero?: boolean;
  tone?: 'default' | 'hero' | 'tint' | 'tint1';
  className?: string;
}

export const InfoTip: React.FC<InfoTipProps> = ({
  label,
  content,
  align = 'center',
  onHero = false,
  tone,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'left'
      ? 'left-0'
      : 'left-1/2 -translate-x-1/2';

  const resolvedTone = tone ?? (onHero ? 'hero' : 'default');
  const toneClass =
    resolvedTone === 'hero'
      ? 'pm-info-btn--hero'
      : resolvedTone === 'tint1'
      ? 'pm-info-btn--tint1'
      : resolvedTone === 'tint'
      ? 'pm-info-btn--tint'
      : '';

  return (
    <div
      ref={wrapRef}
      className={`relative inline-flex items-center shrink-0 ${className}`.trim()}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label}
        aria-expanded={open}
        className={`pm-info-btn ${toneClass}`.trim()}
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="tooltip"
          className={`pm-tooltip absolute top-full mt-2 w-64 max-w-[min(16rem,calc(100vw-2.5rem))] z-40 pointer-events-none ${alignClass}`}
        >
          {content}
        </div>
      )}
    </div>
  );
};

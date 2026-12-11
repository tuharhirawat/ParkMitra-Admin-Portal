import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Laptop,
  AlertTriangle,
  Ban,
  Check,
  Car,
  TrendingUp,
  LayoutDashboard,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { Avatar } from './common/Avatar';
import { DeltaChip } from './common/DeltaChip';
import { HatchedProgress } from './common/HatchedProgress';
import { InfoTip } from './common/InfoTip';
import { LiveChip } from './common/LiveChip';
import { StatusIndicator } from './common/StatusIndicator';

export const DesignSystemShowcase: React.FC = () => {
  const { theme, setTheme, palette, setPalette, resolvedIsDark } = useAdmin();
  const [selectedChips, setSelectedChips] = useState<string[]>(['verified']);
  const [demoTab, setDemoTab] = useState<'all' | 'pending' | 'active'>('all');

  const toggleChip = (id: string) => {
    setSelectedChips((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const colorTokens = [
    { label: '--bg-from', desc: 'Canvas gradient start', varName: 'var(--bg-from)' },
    { label: '--card', desc: 'Frosted glass surface', varName: 'var(--card)' },
    { label: '--card-solid', desc: 'Solid table & dialog surface', varName: 'var(--card-solid)' },
    { label: '--input', desc: 'Form field & pill surface', varName: 'var(--input)' },
    { label: '--hairline', desc: '1px hairline divider', varName: 'var(--hairline)' },
    { label: '--ink', desc: 'Primary action & chip fill', varName: 'var(--ink)' },
    { label: '--on-ink', desc: 'Ink foreground contrast', varName: 'var(--on-ink)' },
    { label: '--text', desc: 'Primary typography', varName: 'var(--text)' },
    { label: '--text-muted', desc: 'Secondary & labels', varName: 'var(--text-muted)' },
    { label: '--accent', desc: 'Focus ring & brand highlight', varName: 'var(--accent)' },
    { label: '--tint-1', desc: 'Active count pill & badge tint', varName: 'var(--tint-1)' },
    { label: '--tint-2', desc: 'Secondary soft tint', varName: 'var(--tint-2)' },
    { label: '--tint-3', desc: 'Needs-attention row tint', varName: 'var(--tint-3)' },
    { label: '--hero', desc: 'Hero KPI dark anchor', varName: 'var(--hero)' },
    { label: '--track', desc: 'Segmented tab & bar track', varName: 'var(--track)' },
    { label: '--pill-active', desc: 'Active tab pill fill', varName: 'var(--pill-active)' },
  ];

  const sidebarTokens = [
    { label: '--sidebar-bg', desc: 'Sidebar anchor canvas', varName: 'var(--sidebar-bg)' },
    { label: '--sidebar-fg', desc: 'Primary nav foreground', varName: 'var(--sidebar-fg)' },
    { label: '--sidebar-muted', desc: 'Inactive nav label', varName: 'var(--sidebar-muted)' },
    { label: '--sidebar-active', desc: 'Active nav pill surface', varName: 'var(--sidebar-active)' },
    { label: '--live', desc: 'Live telemetry indicator', varName: 'var(--live)' },
  ];

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Dev Route Banner */}
      <div className="p-4 sm:p-5 pm-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono font-semibold bg-[var(--track)] text-[var(--ink)] px-2 py-0.5 rounded-full">
              DEV / DESIGN ROUTE
            </span>
            <h1 className="type-section-title text-[var(--text)]">Design System Review</h1>
            <InfoTip
              label="Design system tokens note"
              content="All controls share unified .pm-* recipes and measured CSS variables across Sage, Ocean, and Mono."
            />
          </div>
          <p className="type-meta text-[var(--text-muted)] mt-1">
            Visual hierarchy audit: frosted glass surfaces, ink primary actions, and crisp token contrast across Sage (default), Ocean &amp; Mono.
          </p>
        </div>

        {/* Live Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Palette Switcher */}
          <div role="tablist" aria-label="Preview palette" className="pm-tabs-track no-scrollbar">
            <button
              type="button"
              role="tab"
              aria-selected={palette === 'sage'}
              onClick={() => setPalette('sage')}
              className={`pm-tab ${palette === 'sage' ? 'pm-tab--active' : ''}`}
            >
              Sage (Default)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={palette === 'ocean'}
              onClick={() => setPalette('ocean')}
              className={`pm-tab ${palette === 'ocean' ? 'pm-tab--active' : ''}`}
            >
              Ocean
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={palette === 'mono'}
              onClick={() => setPalette('mono')}
              className={`pm-tab ${palette === 'mono' ? 'pm-tab--active' : ''}`}
            >
              Mono
            </button>
          </div>

          {/* Theme Switcher */}
          <div role="tablist" aria-label="Preview theme mode" className="pm-tabs-track no-scrollbar">
            <button
              type="button"
              role="tab"
              aria-selected={theme === 'light'}
              onClick={() => setTheme('light')}
              className={`pm-tab ${theme === 'light' ? 'pm-tab--active' : ''}`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className={`pm-tab ${theme === 'dark' ? 'pm-tab--active' : ''}`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={theme === 'system'}
              onClick={() => setTheme('system')}
              className={`pm-tab ${theme === 'system' ? 'pm-tab--active' : ''}`}
            >
              <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
              <span>System</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. Core Color Tokens Grid */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          1. Active Tokens ({palette} - {resolvedIsDark ? 'Dark' : 'Light'})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {colorTokens.map((t) => (
            <div key={t.label} className="p-3 pm-card-solid space-y-2">
              <div
                className="w-full h-12 rounded-[14px] border border-[var(--border-strong)]"
                style={{ backgroundColor: t.varName }}
              />
              <div>
                <span className="font-mono text-xs font-bold text-[var(--text)] block">{t.label}</span>
                <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">{t.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Universal Sidebar Tokens */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          2. Sidebar Tokens (Palette Dark Anchor)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {sidebarTokens.map((t) => (
            <div key={t.label} className="p-3 pm-card-solid space-y-2">
              <div
                className="w-full h-12 rounded-[14px] border border-[var(--border-strong)]"
                style={{ backgroundColor: t.varName }}
              />
              <div>
                <span className="font-mono text-xs font-bold text-[var(--text)] block">{t.label}</span>
                <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">{t.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Button Hierarchy, Tabs & Filter Chips */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          3. Buttons, Segmented Tabs &amp; Filter Chips
        </h2>
        <div className="p-5 pm-card space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="pm-btn-primary">
              Primary Action (Ink)
            </button>
            <button type="button" className="pm-btn-primary-pill">
              Primary Toolbar Pill
            </button>
            <button type="button" className="pm-btn-secondary">
              Secondary Surface
            </button>
            <button type="button" className="pm-btn-ghost">
              Ghost Action
            </button>
            <button type="button" className="pm-btn-destructive">
              <Ban className="w-4 h-4" aria-hidden="true" />
              <span>Destructive (Outlined)</span>
            </button>
            <button type="button" className="pm-btn-secondary-pill !min-h-[36px] !px-3 !text-xs">
              Row Inspect
            </button>
          </div>

          <div className="pt-4 border-t border-[var(--hairline)] flex flex-wrap items-center justify-between gap-4">
            <div role="tablist" aria-label="Demo status tabs" className="pm-tabs-track no-scrollbar">
              {[
                { id: 'all' as const, label: 'All Bookings', count: 24 },
                { id: 'pending' as const, label: 'Pending', count: 4 },
                { id: 'active' as const, label: 'Active', count: 12 },
              ].map((t) => {
                const active = demoTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDemoTab(t.id)}
                    className={`pm-tab ${active ? 'pm-tab--active' : ''}`}
                  >
                    <span>{t.label}</span>
                    <span className="pm-tab-count">{t.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Demo filter chips">
              {[
                { id: 'verified', label: 'Verified Hosts' },
                { id: 'blocked', label: 'Blocked Users' },
                { id: 'ev', label: 'EV Spots' },
              ].map((chip) => {
                const selected = selectedChips.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleChip(chip.id)}
                    className={`pm-chip ${selected ? 'pm-chip--selected' : ''}`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Nav States: Active vs Inactive */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          4. Navigation Item States (Rounded Pill &amp; Live Dot)
        </h2>
        <div className="p-5 bg-[var(--sidebar-bg)] border border-[var(--sidebar-border)] rounded-3xl max-w-sm space-y-2">
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs bg-[var(--sidebar-active)] text-[var(--sidebar-fg)] font-semibold">
            <LayoutDashboard className="w-4 h-4 text-[var(--sidebar-fg)]" aria-hidden="true" />
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--live)] shrink-0" aria-hidden="true" />
            <span className="flex-1">Overview (Active State)</span>
          </div>

          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs text-[var(--sidebar-muted)] hover:text-[var(--sidebar-fg)] hover:bg-[var(--sidebar-surface)]">
            <ShieldCheck className="w-4 h-4 text-[var(--sidebar-text-subtle)]" aria-hidden="true" />
            <span className="flex-1">Parking Spaces (Inactive)</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--sidebar-surface)] text-[var(--sidebar-muted)] tabular-nums">
              3
            </span>
          </div>
        </div>
      </section>

      {/* 5. Zero-Pill Status Indicators, Delta Chips & Avatars */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          5. Status Indicators (Zero-Pill), Delta Chips &amp; Monogram Avatars
        </h2>
        <div className="p-5 pm-card space-y-4">
          <div className="flex flex-wrap items-center gap-5">
            <StatusIndicator label="Live / Active" tone="ok" />
            <StatusIndicator label="Pending Review" tone="warn" />
            <StatusIndicator label="Upcoming" tone="info" />
            <StatusIndicator label="Blocked / Cancelled" tone="bad" />
            <StatusIndicator label="Completed" tone="neutral" />
          </div>

          <div className="pt-4 border-t border-[var(--hairline)] flex flex-wrap items-center gap-3">
            <DeltaChip value="+12.4%" direction="up" />
            <DeltaChip value="+8.1%" direction="up" variant="tinted" />
            <DeltaChip value="-3.2%" direction="down" />
            <DeltaChip value="0.0%" direction="flat" />
            <LiveChip label="Live · 48 active" />
            <span className="mx-1 text-[var(--hairline)]">|</span>
            <Avatar id="usr-101" name="Aarav Mehta" size="sm" />
            <Avatar id="usr-202" name="Priya Nair" />
            <Avatar id="usr-303" name="Rohan Kulkarni" size="drawer" />
            <span className="mx-1 text-[var(--hairline)]">|</span>
            <a href="#design-preview" onClick={(e) => e.preventDefault()} className="pm-link text-xs font-medium">
              View invoice
            </a>
            <button type="button" className="pm-link-more">
              <span>See all</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 6. Alert Banner, KPI Card & Hatched Progress */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          6. Calm Alert Banner, KPI Card &amp; Hatched Progress
        </h2>
        <div className="space-y-4">
          <div className="p-4 pm-alert-warn flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <div>
                <h4 className="text-xs font-semibold text-[var(--text)]">
                  3 parking spots awaiting operator verification
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Host documents and 7/12 extract uploaded in the last 24 hours.
                </p>
              </div>
            </div>
            <button type="button" className="pm-btn-secondary-pill !min-h-[36px] !px-3.5 !text-xs shrink-0">
              Open Verification Queue
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-5 pm-card flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium">Total Monthly Revenue</span>
                  <InfoTip label="Monthly revenue info" content="Gross confirmed booking receipts in INR before host payouts." />
                </div>
                <TrendingUp className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="type-kpi font-mono text-[var(--text)]">₹5,82,450</span>
                <DeltaChip value="+12.4%" direction="up" />
              </div>
              <HatchedProgress percent={74} ariaLabel="Monthly collection target 74%" />
              <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                <span>Net platform fee</span>
                <span className="font-mono text-[var(--text-muted)] tabular-nums">₹87,367</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Solid Table Card & Needs-Action Row Tint */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          7. Solid Table Card &amp; Needs-Action Row Highlight
        </h2>
        <div className="pm-table-card">
          <table className="pm-table text-xs">
            <thead>
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4">Slot</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr className="cursor-pointer">
                <td className="py-3 px-4 font-mono font-bold text-[var(--text)]">BK-84920</td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar id="drv-1" name="Aarav Mehta" size="sm" />
                    <span className="font-medium text-[var(--text)]">Aarav Mehta</span>
                  </div>
                </td>
                <td className="py-3 px-4 font-mono text-[var(--text)]">A-12</td>
                <td className="py-3 px-4">
                  <StatusIndicator label="Active" tone="ok" />
                </td>
                <td className="py-3 px-4 text-right pm-sticky-col">
                  <button type="button" className="pm-btn-secondary-pill !min-h-[34px] !px-3 !text-xs">
                    Inspect
                  </button>
                </td>
              </tr>
              <tr className="pm-row-action cursor-pointer">
                <td className="py-3 px-4 font-mono font-bold text-[var(--text)]">BK-84921</td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar id="drv-2" name="Sneha Joshi" size="sm" />
                    <span className="font-medium text-[var(--text)]">Sneha Joshi</span>
                  </div>
                </td>
                <td className="py-3 px-4 font-mono text-[var(--text)]">B-04</td>
                <td className="py-3 px-4">
                  <StatusIndicator label="Pending Review" tone="warn" />
                </td>
                <td className="py-3 px-4 text-right pm-sticky-col">
                  <button type="button" className="pm-btn-secondary-pill !min-h-[34px] !px-3 !text-xs">
                    Inspect
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 8. Empty State & Skeleton Loader */}
      <section className="space-y-3">
        <h2 className="type-label text-[var(--text)] uppercase tracking-wider font-semibold">
          8. Empty State &amp; Skeleton Loader
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-8 pm-card-solid text-center space-y-3">
            <Car className="w-8 h-8 text-[var(--text-subtle)] mx-auto" aria-hidden="true" />
            <div>
              <h4 className="text-xs font-bold text-[var(--text)]">No Active Overstays</h4>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                All vehicles are parked within their allocated duration windows.
              </p>
            </div>
            <button type="button" className="pm-btn-secondary-pill !min-h-[36px] !px-3.5 !text-xs">
              Refresh Monitor
            </button>
          </div>

          <div className="p-6 pm-card-solid space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-10 rounded-[14px] bg-[var(--track)] animate-pulse" />
              <div className="space-y-1.5 flex-1">
                <div className="w-3/4 h-3 rounded bg-[var(--track)] animate-pulse" />
                <div className="w-1/2 h-2.5 rounded bg-[var(--track)] animate-pulse" />
              </div>
            </div>
            <div className="h-8 rounded-[14px] bg-[var(--track)] animate-pulse" />
            <div className="flex justify-between">
              <div className="w-20 h-4 rounded bg-[var(--track)] animate-pulse" />
              <div className="w-24 h-4 rounded bg-[var(--track)] animate-pulse" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

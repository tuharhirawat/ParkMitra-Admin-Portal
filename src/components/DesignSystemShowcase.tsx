import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  Info,
  Ban,
  Check,
  Search,
  Car,
  TrendingUp,
  LayoutDashboard,
  ShieldCheck,
  ArrowRight,
  MoreVertical,
  ExternalLink,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { PaletteType } from '../types';

export const DesignSystemShowcase: React.FC = () => {
  const { theme, setTheme, palette, setPalette, resolvedIsDark } = useAdmin();
  const [testInput, setTestInput] = useState('');
  const [testCheckbox, setTestCheckbox] = useState(true);

  const colorTokens = [
    { label: '--bg', desc: 'Canvas background', varName: 'var(--bg)' },
    { label: '--surface', desc: 'Card & table surface', varName: 'var(--surface)' },
    { label: '--surface-2', desc: 'Elevated & hover rows', varName: 'var(--surface-2)' },
    { label: '--surface-contrast', desc: 'High-contrast anchor fill', varName: 'var(--surface-contrast)' },
    { label: '--border', desc: '1px hairline border', varName: 'var(--border)' },
    { label: '--border-strong', desc: 'Emphasis border', varName: 'var(--border-strong)' },
    { label: '--text', desc: 'Primary typography', varName: 'var(--text)' },
    { label: '--text-muted', desc: 'Secondary & labels', varName: 'var(--text-muted)' },
    { label: '--text-subtle', desc: 'Subtle captions', varName: 'var(--text-subtle)' },
    { label: '--accent', desc: 'Brand accent fill', varName: 'var(--accent)' },
    { label: '--on-accent', desc: 'Accessible text on accent', varName: 'var(--on-accent)' },
    { label: '--accent-hover', desc: 'Accent hover state', varName: 'var(--accent-hover)' },
    { label: '--accent-text', desc: 'Accent text/link/highlight', varName: 'var(--accent-text)' },
    { label: '--accent-subtle', desc: 'Accent background tint', varName: 'var(--accent-subtle)' },
    { label: '--glass-bg', desc: 'Frosted glass surface', varName: 'var(--glass-bg)' },
    { label: '--focus-ring', desc: 'Keyboard focus ring', varName: 'var(--focus-ring)' },
  ];

  const sidebarTokens = [
    { label: '--sidebar-bg', desc: 'Universal dark ink canvas', varName: 'var(--sidebar-bg)' },
    { label: '--sidebar-surface-2', desc: 'Sidebar hover & active tint', varName: 'var(--sidebar-surface-2)' },
    { label: '--sidebar-border', desc: 'Sidebar divider line', varName: 'var(--sidebar-border)' },
    { label: '--sidebar-text-muted', desc: 'Sidebar inactive text', varName: 'var(--sidebar-text-muted)' },
    { label: '--sidebar-text-subtle', desc: 'Sidebar icons & subtle meta', varName: 'var(--sidebar-text-subtle)' },
    { label: '--sidebar-accent', desc: 'Active sidebar accent', varName: 'var(--sidebar-accent)' },
  ];

  const statusTokens = [
    { label: 'Success', colorVar: 'var(--status-success)', bgVar: 'var(--status-success-bg)', borderVar: 'var(--status-success-border)', icon: CheckCircle2 },
    { label: 'Warning', colorVar: 'var(--status-warning)', bgVar: 'var(--status-warning-bg)', borderVar: 'var(--status-warning-border)', icon: AlertTriangle },
    { label: 'Info', colorVar: 'var(--status-info)', bgVar: 'var(--status-info-bg)', borderVar: 'var(--status-info-border)', icon: Info },
    { label: 'Danger', colorVar: 'var(--status-danger)', bgVar: 'var(--status-danger-bg)', borderVar: 'var(--status-danger-border)', icon: Ban },
  ];

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Dev Route Banner */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold bg-[var(--surface-2)] text-[var(--text-muted)] px-2 py-0.5 rounded border border-[var(--border-strong)]">
              DEV / DESIGN ROUTE
            </span>
            <h1 className="text-base sm:text-lg font-bold text-[var(--text)]">Design System Review</h1>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Visual hierarchy audit: calm contrast, glassmorphism surfaces, WCAG AA compliance across Mono (default), Teal & Amber palettes.
          </p>
        </div>

        {/* Live Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Palette Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs">
            <button
              onClick={() => setPalette('mono')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                palette === 'mono'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Mono (Default)
            </button>
            <button
              onClick={() => setPalette('teal')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                palette === 'teal'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Teal
            </button>
            <button
              onClick={() => setPalette('amber')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                palette === 'amber'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Amber
            </button>
          </div>

          {/* Theme Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs">
            <button
              onClick={() => setTheme('light')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1 font-medium transition-colors cursor-pointer ${
                theme === 'light' ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs' : 'text-[var(--text-muted)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1 font-medium transition-colors cursor-pointer ${
                theme === 'dark' ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs' : 'text-[var(--text-muted)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
            <button
              onClick={() => setTheme('system')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1 font-medium transition-colors cursor-pointer ${
                theme === 'system' ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs' : 'text-[var(--text-muted)]'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>System</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. Core Color Tokens Grid */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          1. Active Tokens ({palette} - {resolvedIsDark ? 'Dark' : 'Light'})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {colorTokens.map((t) => (
            <div
              key={t.label}
              className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-2 shadow-xs"
            >
              <div
                className="w-full h-12 rounded-lg border border-[var(--border-strong)] flex items-end p-1.5"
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
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          2. Sidebar Tokens (Universal Dark Ink Anchor)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {sidebarTokens.map((t) => (
            <div
              key={t.label}
              className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-2 shadow-xs"
            >
              <div
                className="w-full h-12 rounded-lg border border-[var(--border-strong)] flex items-end p-1.5"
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

      {/* 3. Button Hierarchy */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          3. Button Variants (Accents Used Rarely)
        </h2>
        <div className="p-5 bg-[var(--surface)] border border-[var(--border)] rounded-xl flex flex-wrap items-center gap-3">
          {/* Primary Button */}
          <button className="min-h-[44px] px-4 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors cursor-pointer shadow-xs">
            Primary Action (Rare)
          </button>

          {/* Secondary Button */}
          <button className="min-h-[44px] px-4 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer">
            Secondary Surface
          </button>

          {/* Ghost Button */}
          <button className="min-h-[44px] px-4 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors cursor-pointer">
            Ghost Action
          </button>

          {/* Destructive Button */}
          <button className="min-h-[44px] px-4 text-xs font-semibold text-[var(--status-danger)] bg-transparent hover:bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg transition-colors cursor-pointer flex items-center gap-1.5">
            <Ban className="w-4 h-4" />
            <span>Destructive (Outlined)</span>
          </button>

          {/* Neutral Outlined Row Action */}
          <button className="min-h-[36px] px-3 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] rounded-md transition-colors cursor-pointer">
            Row Inspect (Neutral)
          </button>
        </div>
      </section>

      {/* 4. Nav States: Active vs Inactive */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          4. Navigation Item States (2px Left Accent Bar, Not a Solid Block)
        </h2>
        <div className="p-5 bg-[var(--sidebar-bg)] border border-[var(--sidebar-border)] rounded-xl max-w-sm space-y-2">
          {/* Active Nav Item */}
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs transition-colors bg-[var(--sidebar-surface-2)] text-[#F2F4F5] border-l-2 border-[var(--sidebar-accent)] font-semibold shadow-xs">
            <LayoutDashboard className="w-4 h-4 text-[var(--sidebar-accent)]" />
            <span className="flex-1">Dashboard (Active State)</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--sidebar-accent)]" />
          </div>

          {/* Inactive Nav Item */}
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs transition-colors text-[var(--sidebar-text-muted)] hover:text-[#F1F4F5] hover:bg-[var(--sidebar-surface-2)] border-l-2 border-transparent">
            <ShieldCheck className="w-4 h-4 text-[var(--sidebar-text-subtle)]" />
            <span className="flex-1">Spot Verification (Inactive)</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--sidebar-surface-2)] text-[var(--sidebar-text-muted)]">3</span>
          </div>
        </div>
      </section>

      {/* 5. Status Badges and Neutral ADMIN Chip */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          5. Status Badges & Neutral Outlined Chips
        </h2>
        <div className="p-5 bg-[var(--surface)] border border-[var(--border)] rounded-xl flex flex-wrap items-center gap-3">
          {/* Neutral ADMIN Chip */}
          <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2 py-0.5 rounded font-semibold border border-[var(--border-strong)]">
            ADMIN
          </span>

          <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2 py-0.5 rounded font-semibold border border-[var(--border-strong)]">
            SUPER ADMIN
          </span>

          {/* Status Badges */}
          {statusTokens.map((s) => {
            const Icon = s.icon;
            return (
              <span
                key={s.label}
                className="px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5"
                style={{
                  backgroundColor: s.bgVar,
                  borderColor: s.borderVar,
                  color: s.colorVar,
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{s.label}</span>
              </span>
            );
          })}
        </div>
      </section>

      {/* 6. Calm Alert Banner & Quiet KPI Card */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          6. Calm Alert Banner & Single-Color KPI Card
        </h2>
        <div className="space-y-4">
          {/* Calm Alert Banner */}
          <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] border-l-[3px] border-l-[var(--status-warning)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--status-warning)] shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <h4 className="text-xs font-semibold text-[var(--text)]">
                  3 parking spots awaiting operator verification
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Host documents and 7/12 extract uploaded in the last 24 hours.
                </p>
              </div>
            </div>
            <button className="min-h-[36px] px-3.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer shrink-0">
              Open Verification Queue
            </button>
          </div>

          {/* Quiet KPI Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                <span className="font-medium">Total Monthly Revenue</span>
                <TrendingUp className="w-4 h-4 text-[var(--text-subtle)]" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold font-mono tracking-tight text-[var(--text)] tabular-nums">
                  ₹5,82,450
                </span>
                <span className="text-xs font-semibold text-[var(--status-success)] font-mono">
                  +12.4%
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-subtle)] mt-1.5 flex items-center justify-between">
                <span>Net platform fee</span>
                <span className="font-mono text-[var(--text-muted)]">₹87,367</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Table Row Hover & Form Elements */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          7. Table Row Hover State & High-Density Rows
        </h2>
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider">
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Slot</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              <tr className="hover:bg-[var(--surface-2)] transition-colors cursor-pointer">
                <td className="py-3 px-4 font-mono font-bold text-[var(--text)]">BK-84920</td>
                <td className="py-3 px-4 text-[var(--text)] font-mono">KA 01 AB 1234</td>
                <td className="py-3 px-4 font-mono text-[var(--text)]">A-12</td>
                <td className="py-3 px-4">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                    Active
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <button className="min-h-[32px] px-2.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] rounded-md transition-colors cursor-pointer">
                    Inspect
                  </button>
                </td>
              </tr>
              <tr className="bg-[var(--surface-2)] transition-colors cursor-pointer">
                <td className="py-3 px-4 font-mono font-bold text-[var(--text)]">BK-84921 (Hovered)</td>
                <td className="py-3 px-4 text-[var(--text)] font-mono">MH 02 CZ 9090</td>
                <td className="py-3 px-4 font-mono text-[var(--text)]">B-04</td>
                <td className="py-3 px-4">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]">
                    Overstay
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <button className="min-h-[32px] px-2.5 text-xs font-medium text-[var(--text)] bg-[var(--surface)] border border-[var(--border-strong)] rounded-md transition-colors cursor-pointer">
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
        <h2 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider">
          8. Empty State & Skeleton Loader Tokens
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Empty State */}
          <div className="p-8 bg-[var(--surface)] border border-[var(--border)] rounded-xl text-center space-y-3">
            <Car className="w-8 h-8 text-[var(--text-subtle)] mx-auto" />
            <div>
              <h4 className="text-xs font-bold text-[var(--text)]">No Active Overstays</h4>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                All vehicles are parked within their allocated duration windows.
              </p>
            </div>
            <button className="min-h-[36px] px-3.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] border border-[var(--border)] rounded-lg hover:bg-[var(--surface)] cursor-pointer">
              Refresh Monitor
            </button>
          </div>

          {/* Skeleton Loaders */}
          <div className="p-6 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-10 rounded-lg bg-[var(--surface-2)] animate-pulse" />
              <div className="space-y-1.5 flex-1">
                <div className="w-3/4 h-3 rounded bg-[var(--surface-2)] animate-pulse" />
                <div className="w-1/2 h-2.5 rounded bg-[var(--surface-2)] animate-pulse" />
              </div>
            </div>
            <div className="h-8 rounded bg-[var(--surface-2)] animate-pulse" />
            <div className="flex justify-between">
              <div className="w-20 h-4 rounded bg-[var(--surface-2)] animate-pulse" />
              <div className="w-24 h-4 rounded bg-[var(--surface-2)] animate-pulse" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

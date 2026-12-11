import { PaletteType, ThemeMode } from '../types';

export interface PaletteOption {
  id: PaletteType;
  label: string;
  description: string;
  swatches: readonly [string, string, string, string];
}

export const PALETTE_OPTIONS: readonly PaletteOption[] = [
  {
    id: 'sage',
    label: 'Sage',
    description: 'Soft sage glass & forest ink',
    swatches: ['var(--bg-from)', 'var(--tint-1)', 'var(--tint-3)', 'var(--ink)'],
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Cool ocean glass & deep navy ink',
    swatches: ['var(--bg-from)', 'var(--tint-1)', 'var(--tint-3)', 'var(--ink)'],
  },
  {
    id: 'mono',
    label: 'Mono',
    description: 'Crisp monochrome glass & charcoal ink',
    swatches: ['var(--bg-from)', 'var(--tint-1)', 'var(--tint-3)', 'var(--ink)'],
  },
] as const;

export const THEME_OPTIONS: readonly { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const;

export function isValidPalette(value: unknown): value is PaletteType {
  return value === 'sage' || value === 'ocean' || value === 'mono';
}

export function normalizePalette(value: unknown): PaletteType {
  if (value === 'teal' || value === 'amber') {
    return 'sage';
  }
  if (isValidPalette(value)) {
    return value;
  }
  return 'sage';
}

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

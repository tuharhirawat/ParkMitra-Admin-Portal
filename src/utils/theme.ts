import { PaletteType, ThemeMode } from '../types';

export interface PaletteOption {
  id: PaletteType;
  label: string;
  description: string;
  swatches: readonly [string, string, string, string];
}

export const PALETTE_OPTIONS: readonly PaletteOption[] = [
  {
    id: 'mono',
    label: 'Mono',
    description: 'Obsidian ink & warm stone',
    swatches: ['#111315', '#6E757C', '#F3F3F0', '#D8D8D2'],
  },
  {
    id: 'teal',
    label: 'Teal',
    description: 'Deep teal & cool slate',
    swatches: ['#0F766E', '#5EEAD4', '#F3F5F4', '#CCFBF1'],
  },
  {
    id: 'amber',
    label: 'Amber',
    description: 'Warm amber & sand stone',
    swatches: ['#B45309', '#F5C461', '#F5F4F0', '#FEF3C7'],
  },
] as const;

export const THEME_OPTIONS: readonly { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const;

export function isValidPalette(value: unknown): value is PaletteType {
  return value === 'mono' || value === 'teal' || value === 'amber';
}

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

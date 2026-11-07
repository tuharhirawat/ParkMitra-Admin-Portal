import {
  Cctv,
  Warehouse,
  Fence,
  ShieldCheck,
  Sun,
  Clock,
  LucideIcon,
} from 'lucide-react';

export interface AmenityDefinition {
  value: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Platform amenities matching customer app's feature definitions.
 * TODO(ALIGN): add any other feature values the customer app uses.
 */
export const AMENITIES: AmenityDefinition[] = [
  {
    value: 'CCTV',
    label: 'CCTV Surveillance',
    icon: Cctv,
  },
  {
    value: 'Covered',
    label: 'Covered Roof',
    icon: Warehouse,
  },
  {
    value: 'Gated',
    label: 'Gated Access',
    icon: Fence,
  },
  {
    value: 'Guard',
    label: 'Security Guard',
    icon: ShieldCheck,
  },
  {
    value: 'Well-Lit',
    label: 'Well-Lit Premises',
    icon: Sun,
  },
  {
    value: '24/7 Access',
    label: '24/7 Round-the-Clock Access',
    icon: Clock,
  },
];

export const ALLOWED_AMENITY_VALUES = AMENITIES.map((a) => a.value) as [string, ...string[]];

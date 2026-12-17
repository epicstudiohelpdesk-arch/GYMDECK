/**
 * GymDeck Member Store — Light Pearl + Lime/Lavender Storefront Tokens
 */

import React from 'react';
import { Droplets, Dumbbell, LayoutGrid, Shirt, ShoppingBag, Zap } from 'lucide-react-native';
import Config from '../../config';

export const SHOP_COLORS = {
  bg: '#F6F7FA',
  canvasSubtle: '#EFEFF5',
  card: '#FFFFFF',
  subtle: '#F1F3F7',
  border: '#E5E8F0',
  ink: '#111318',
  inkSecondary: '#4B5563',
  inkMuted: '#6B7280',
  orange: '#F4511E',
  orangeSoft: '#FFEBE4',
  blueRoyal: '#111318',
  blueDeep: '#111318',
  blueTile: '#EFEAFF',
  crimson: '#E55338',
  crimsonDeep: '#111318',
  greenAction: '#15803D',
  greenBright: '#16A34A',
  greenBg: '#ECFDF5',
  yellowDeal: '#D5EC60',
  gold: '#D5EC60',
  emerald: '#16A34A',
  emeraldBg: '#ECFDF5',
};

export type ShopViewTab = 'browse' | 'cart' | 'orders';

export function formatInr(minor: number | undefined | null): string {
  const n = Number(minor || 0) / 100;
  return `₹${n.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function resolveShopMediaUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    const base = (Config.api.baseUrl || '').replace(/\/+$/, '');
    return `${base}${trimmed}`;
  }
  return null;
}

export const CATEGORY_TILES: Array<{
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { key: 'ALL', label: 'All', icon: LayoutGrid },
  { key: 'SUPPLEMENTS', label: 'Protein', icon: Zap },
  { key: 'APPAREL', label: 'Apparel', icon: Shirt },
  { key: 'EQUIPMENT', label: 'Equipment', icon: Dumbbell },
  { key: 'BEVERAGES', label: 'Drinks', icon: Droplets },
  { key: 'ACCESSORIES', label: 'Gear', icon: ShoppingBag },
];

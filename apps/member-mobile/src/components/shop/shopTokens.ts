/**
 * GymDeck Member Store — Production Storefront Design Tokens & Formatters
 */

import React from 'react';
import { Droplets, Dumbbell, LayoutGrid, Shirt, ShoppingBag, Zap } from 'lucide-react-native';
import Config from '../../config';

export const SHOP_COLORS = {
  bg: '#FFFFFF',
  canvasSubtle: '#F6F7F9',
  card: '#FFFFFF',
  subtle: '#F4F5F7',
  border: '#EBECEE',
  ink: '#111318',
  inkSecondary: '#4B5563',
  inkMuted: '#6B7280',
  orange: '#FA4616',
  orangeSoft: '#FFF0EB',
  blueRoyal: '#1B5EBA',
  blueDeep: '#12438D',
  blueTile: '#D8E8FC',
  crimson: '#C81E28',
  crimsonDeep: '#99151D',
  greenAction: '#15803D',
  greenBright: '#16A34A',
  greenBg: '#ECFDF5',
  yellowDeal: '#FACC15',
  gold: '#F59E0B',
  emerald: '#059669',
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

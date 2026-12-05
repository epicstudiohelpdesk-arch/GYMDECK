/**
 * GymDeck Owner Mobile - Member Shop Orders, Transactions & Sales Analytics
 *
 * Exports:
 * - MemberShopOrdersSection: Home page section (displays recent 4 orders + "All Orders" CTA button)
 * - InPlaceMemberOrdersView: Full-screen dedicated Orders, Transactions & Sales Analytics page
 *   styled consistently with the Inventory page (fixed notched hero card + ScrollView + tabs + KPIs).
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  ShoppingBag,
  Package,
  IndianRupee,
  TrendingUp,
  CreditCard,
  Banknote,
  Search,
  Layers,
  Check,
  ShieldCheck,
  History,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  ChevronDown,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const shopStorage = new MMKV({ id: 'gymdeck_inventory_storage' });
export const MEMBER_ORDERS_STORAGE_KEY = 'gymdeck_member_shop_orders';

export interface MemberOrderLineItem {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
  costPrice: number;
}

export interface MemberShopOrder {
  id: string;
  orderNumber: string;
  memberId?: string;
  memberName: string;
  memberPhone?: string;
  items: MemberOrderLineItem[];
  totalAmount: number;
  totalCost: number;
  paymentMethod: 'COD' | 'PREPAID';
  paymentStatus: 'PAID' | 'PENDING';
  orderStatus: 'PENDING' | 'PACKED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export function loadMemberShopOrders(): MemberShopOrder[] {
  try {
    const raw = shopStorage.getString(MEMBER_ORDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function formatRelativeOrderTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Recent';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/* ============================================================================
 * 1. HOME PAGE SECTION (Recent 4 Orders + "All Orders" Button)
 * ============================================================================ */

interface MemberShopOrdersSectionProps {
  isDark: boolean;
}

export const MemberShopOrdersSection: React.FC<MemberShopOrdersSectionProps> = ({ isDark }) => {
  const router = useRouter();
  const [orders, setOrders] = useState<MemberShopOrder[]>(() => loadMemberShopOrders());

  useEffect(() => {
    setOrders(loadMemberShopOrders());
  }, []);

  const recentFourOrders = useMemo(() => orders.slice(0, 4), [orders]);

  return (
    <View style={homeStyles.sectionWrap}>
      {/* Section Header Row */}
      <View style={homeStyles.sectionHeaderRow}>
        <View>
          <Text style={[homeStyles.sectionMainTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
            Member Orders
          </Text>
          <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#64748B' : '#94A3B8', marginTop: 1 }}>
            Recent pro-shop purchases
          </Text>
        </View>

        <TouchableOpacity
          style={[
            homeStyles.allOrdersBtn,
            {
              backgroundColor: '#000000',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : '#000000',
            },
          ]}
          onPress={() => router.push('/member-orders' as any)}
          delayPressIn={0}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Open All Member Orders"
        >
          <ShoppingBag size={13} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={homeStyles.allOrdersBtnText}>All Orders</Text>
        </TouchableOpacity>
      </View>

      {/* Recent 4 Orders Feed Card */}
      {recentFourOrders.length > 0 ? (
        <View
          style={[
            homeStyles.feedCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          {recentFourOrders.map((ord, idx) => {
            const totalQty = ord.items.reduce((acc, i) => acc + i.qty, 0);
            const isPrepaid = ord.paymentMethod === 'PREPAID';
            const isDone = ord.orderStatus === 'COMPLETED';
            return (
              <TouchableOpacity
                key={ord.id}
                onPress={() => router.push(`/member-orders?orderId=${encodeURIComponent(ord.id)}` as any)}
                delayPressIn={0}
                activeOpacity={0.78}
                style={[
                  homeStyles.orderRow,
                  idx < recentFourOrders.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                  },
                ]}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Package size={17} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.2} />
                </View>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 14, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}
                  >
                    {ord.memberName}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}
                  >
                    {ord.orderNumber} · {totalQty} {totalQty === 1 ? 'item' : 'items'} · {formatRelativeOrderTime(ord.createdAt)}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 14.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                    ₹{ord.totalAmount.toLocaleString('en-IN')}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}>
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1.5,
                        borderRadius: 5,
                        backgroundColor: isPrepaid
                          ? isDark
                            ? 'rgba(16,185,129,0.16)'
                            : '#ECFDF5'
                          : isDark
                            ? 'rgba(245,158,11,0.16)'
                            : '#FEF3C7',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9,
                          fontWeight: '800',
                          color: isPrepaid ? '#059669' : '#B45309',
                        }}
                      >
                        {ord.paymentMethod}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: isDone ? '#10B981' : isDark ? '#94A3B8' : '#64748B',
                      }}
                    >
                      {ord.orderStatus}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View
          style={[
            homeStyles.emptyCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 13,
              backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShoppingBag size={20} color={isDark ? '#94A3B8' : '#0F172A'} strokeWidth={2.2} />
          </View>
          <Text style={{ fontSize: 14.5, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 10 }}>
            No Member Orders Yet
          </Text>
          <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', textAlign: 'center', marginTop: 3, lineHeight: 17 }}>
            Orders placed by members from the GymDeck Shop will appear here automatically.
          </Text>
        </View>
      )}
    </View>
  );
};

/* ============================================================================
 * 2. FULL-SCREEN ORDERS, TRANSACTIONS & SALES PAGE (Inventory Page Architecture)
 * ============================================================================ */

export interface InPlaceMemberOrdersViewProps {
  isDark?: boolean;
  initialTab?: 'orders' | 'transactions' | 'analytics';
  initialOrderId?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
}

const ORDER_FILTERS: Array<{ id: 'ALL' | 'PREPAID' | 'COD' | 'PENDING' | 'COMPLETED'; label: string }> = [
  { id: 'ALL', label: 'All Orders' },
  { id: 'PREPAID', label: 'Prepaid' },
  { id: 'COD', label: 'Cash on Delivery (COD)' },
  { id: 'PENDING', label: 'Pending / Active' },
  { id: 'COMPLETED', label: 'Completed' },
];

export const InPlaceMemberOrdersView: React.FC<InPlaceMemberOrdersViewProps> = ({
  isDark = false,
  initialTab = 'orders',
  initialOrderId,
  refreshing = false,
  onRefresh,
}) => {
  const [orders, setOrders] = useState<MemberShopOrder[]>(() => loadMemberShopOrders());
  const [workspaceTab, setWorkspaceTab] = useState<'orders' | 'transactions' | 'analytics'>(initialTab);
  const [orderFilter, setOrderFilter] = useState<'ALL' | 'PREPAID' | 'COD' | 'PENDING' | 'COMPLETED'>('ALL');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [salesPeriod, setSalesPeriod] = useState<'day' | 'week' | 'month' | 'year'>('month');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(initialOrderId || null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setWorkspaceTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialOrderId) setExpandedOrderId(initialOrderId);
  }, [initialOrderId]);

  useEffect(() => {
    try {
      shopStorage.set(MEMBER_ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  const handleRefreshList = () => {
    setOrders(loadMemberShopOrders());
    if (onRefresh) onRefresh();
  };

  // Filtered Orders + Pagination (10 per page)
  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (orderFilter === 'PREPAID' && ord.paymentMethod !== 'PREPAID') return false;
      if (orderFilter === 'COD' && ord.paymentMethod !== 'COD') return false;
      if (orderFilter === 'PENDING' && ord.orderStatus !== 'PENDING' && ord.orderStatus !== 'PACKED') return false;
      if (orderFilter === 'COMPLETED' && ord.orderStatus !== 'COMPLETED') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchMember = ord.memberName.toLowerCase().includes(q);
        const matchNum = ord.orderNumber.toLowerCase().includes(q);
        const matchItem = ord.items.some((i) => i.name.toLowerCase().includes(q));
        if (!matchMember && !matchNum && !matchItem) return false;
      }
      return true;
    });
  }, [orders, orderFilter, searchQuery]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ITEMS_PER_PAGE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (validCurrentPage - 1) * ITEMS_PER_PAGE;
    return filteredOrders.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredOrders, validCurrentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, orderFilter]);

  // Overall Totals for Hero & KPI Row
  const overallTotals = useMemo(() => {
    const valid = orders.filter((o) => o.orderStatus !== 'CANCELLED');
    const revenue = valid.reduce((acc, o) => acc + o.totalAmount, 0);
    const cost = valid.reduce((acc, o) => acc + o.totalCost, 0);
    const profit = revenue - cost;
    const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
    const pendingCount = orders.filter((o) => o.orderStatus === 'PENDING' || o.orderStatus === 'PACKED').length;
    return { count: valid.length, revenue, profit, marginPct, pendingCount };
  }, [orders]);

  // Transactions Summary
  const txSummary = useMemo(() => {
    const active = orders.filter((o) => o.orderStatus !== 'CANCELLED');
    const prepaidPaid = active
      .filter((o) => o.paymentMethod === 'PREPAID')
      .reduce((acc, o) => acc + o.totalAmount, 0);
    const codPaid = active
      .filter((o) => o.paymentMethod === 'COD' && o.paymentStatus === 'PAID')
      .reduce((acc, o) => acc + o.totalAmount, 0);
    const codPending = active
      .filter((o) => o.paymentMethod === 'COD' && o.paymentStatus === 'PENDING')
      .reduce((acc, o) => acc + o.totalAmount, 0);
    return {
      totalSettled: prepaidPaid + codPaid,
      prepaidPaid,
      codPending,
    };
  }, [orders]);

  // Sales & Profit Analytics by Period (Day / Week / Month / Year)
  const analytics = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfDay - 6 * 86400000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

    const cutoff =
      salesPeriod === 'day'
        ? startOfDay
        : salesPeriod === 'week'
          ? startOfWeek
          : salesPeriod === 'month'
            ? startOfMonth
            : startOfYear;

    const validOrders = orders.filter((o) => {
      if (o.orderStatus === 'CANCELLED') return false;
      const t = new Date(o.createdAt).getTime();
      return !Number.isNaN(t) && t >= cutoff;
    });

    const revenue = validOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const cost = validOrders.reduce((acc, o) => acc + o.totalCost, 0);
    const profit = revenue - cost;
    const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
    const unitsSold = validOrders.reduce(
      (acc, o) => acc + o.items.reduce((s, i) => s + i.qty, 0),
      0,
    );
    const prepaidTotal = validOrders
      .filter((o) => o.paymentMethod === 'PREPAID')
      .reduce((acc, o) => acc + o.totalAmount, 0);
    const codTotal = validOrders
      .filter((o) => o.paymentMethod === 'COD')
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const prodMap = new Map<string, { name: string; qty: number; revenue: number; profit: number }>();
    validOrders.forEach((o) => {
      o.items.forEach((item) => {
        const prev = prodMap.get(item.productId) || { name: item.name, qty: 0, revenue: 0, profit: 0 };
        const itemRev = item.unitPrice * item.qty;
        const itemProfit = (item.unitPrice - item.costPrice) * item.qty;
        prodMap.set(item.productId, {
          name: item.name,
          qty: prev.qty + item.qty,
          revenue: prev.revenue + itemRev,
          profit: prev.profit + itemProfit,
        });
      });
    });

    const topProducts = Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue);

    return {
      orderCount: validOrders.length,
      revenue,
      cost,
      profit,
      marginPct,
      unitsSold,
      prepaidTotal,
      codTotal,
      topProducts,
    };
  }, [orders, salesPeriod]);

  const updateOrderStatus = (id: string, nextStatus: MemberShopOrder['orderStatus']) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              orderStatus: nextStatus,
              paymentStatus: nextStatus === 'COMPLETED' ? 'PAID' : o.paymentStatus,
            }
          : o,
      ),
    );
  };

  const markCodPaid = (id: string) => {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, paymentStatus: 'PAID' } : o)));
  };

  const pageBg = isDark ? '#0B0F19' : '#F8FAFC';

  return (
    <View style={[pageStyles.container, { backgroundColor: pageBg }]}>
      {/* ── 1. Fixed Notched Executive Hero Card (Matches Inventory Page) ── */}
      <View style={pageStyles.heroOuterWrapper}>
        <View style={{ position: 'relative' }}>
          <View
            style={{
              position: 'absolute',
              top: -1,
              left: 0,
              right: 0,
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10,
              elevation: 10,
            }}
            pointerEvents="none"
          >
            <View
              style={{
                width: 190,
                height: 10,
                borderBottomLeftRadius: 12,
                borderBottomRightRadius: 12,
                backgroundColor: pageBg,
              }}
            />
          </View>

          <View
            style={[
              pageStyles.heroCard,
              {
                backgroundColor: '#0F172A',
                borderColor: '#1E293B',
                paddingTop: 22,
                paddingBottom: 18,
                paddingHorizontal: 18,
                borderRadius: 18,
              },
            ]}
          >
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="ordersHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#0B132B" stopOpacity={1} />
                    <Stop offset="55%" stopColor="#0F172A" stopOpacity={1} />
                    <Stop offset="100%" stopColor="#134E4A" stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#ordersHeroGrad)" rx={18} />
                <Circle cx="88%" cy="18%" r="72" fill="none" stroke="rgba(45, 212, 191, 0.14)" strokeWidth={1.5} />
                <Circle cx="88%" cy="18%" r="44" fill="none" stroke="rgba(45, 212, 191, 0.08)" strokeWidth={1} />
              </Svg>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  backgroundColor: 'rgba(45, 212, 191, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(45, 212, 191, 0.34)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShoppingBag size={14} color="#5EEAD4" strokeWidth={2.3} />
              </View>
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: '#5EEAD4' }}>
                PRO-SHOP COMMERCE
              </Text>
            </View>

            <Text style={{ fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.5 }}>
              Member Orders &amp; Sales
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: '#CBD5E1', marginTop: 4 }} numberOfLines={2}>
              Manage storefront orders, COD &amp; prepaid settlements &amp; profit history
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} color="#34D399" strokeWidth={2.2} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#F1F5F9' }}>
                  {orders.length} Orders · {overallTotals.pendingCount} Pending
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setWorkspaceTab('analytics')}
                delayPressIn={0}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                  borderRadius: 11,
                }}
              >
                <TrendingUp size={14} color="#0F172A" strokeWidth={2.6} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }}>
                  Sales Report
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ── Scrollable Content Below Fixed Hero Card ── */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="always"
        nestedScrollEnabled
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefreshList}
            tintColor="#0D9488"
            colors={['#0D9488']}
          />
        }
        contentContainerStyle={{ paddingBottom: layout.bottomNavHeight + 48 }}
      >
        {/* 2. 2-Column Executive KPI Row (Black Icons) */}
        <View style={{ paddingHorizontal: 16, flexDirection: 'row', gap: 10, marginBottom: 14 }}>
          {[
            {
              label: 'REVENUE EARNED',
              value: `₹${overallTotals.revenue.toLocaleString('en-IN')}`,
              sub: `${overallTotals.count} fulfilled / active`,
              Icon: IndianRupee,
            },
            {
              label: 'NET PROFIT',
              value: `₹${overallTotals.profit.toLocaleString('en-IN')}`,
              sub: `${overallTotals.marginPct}% profit margin`,
              Icon: TrendingUp,
            },
          ].map((item) => {
            const IconComp = item.Icon;
            return (
              <View
                key={item.label}
                style={{
                  flex: 1,
                  borderRadius: 15,
                  padding: 14,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1.5 },
                  shadowOpacity: 0.04,
                  shadowRadius: 4,
                  elevation: 1,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.7, color: isDark ? '#94A3B8' : '#64748B' }}>
                    {item.label}
                  </Text>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconComp size={15} color={isDark ? '#F8FAFC' : '#000000'} strokeWidth={2.3} />
                  </View>
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 21,
                    fontWeight: '900',
                    letterSpacing: -0.5,
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    marginTop: 6,
                  }}
                >
                  {item.value}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#64748B' : '#94A3B8', marginTop: 2 }}>
                  {item.sub}
                </Text>
              </View>
            );
          })}
        </View>

        {/* 3. 3-Tab Workspace Switcher */}
        <View style={{ paddingHorizontal: 16, marginBottom: 14, flexDirection: 'row', gap: 8 }}>
          {(
            [
              { id: 'orders', label: `Orders (${orders.length})`, Icon: ShoppingBag },
              { id: 'transactions', label: 'Transactions', Icon: CreditCard },
              { id: 'analytics', label: 'Sales & Profit', Icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const active = workspaceTab === tab.id;
            const TabIcon = tab.Icon;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setWorkspaceTab(tab.id)}
                delayPressIn={0}
                activeOpacity={0.82}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  height: 40,
                  borderRadius: 11,
                  borderWidth: 1,
                  backgroundColor: active
                    ? isDark
                      ? '#14B8A6'
                      : '#0F172A'
                    : isDark
                      ? '#0F172A'
                      : '#FFFFFF',
                  borderColor: active
                    ? isDark
                      ? '#14B8A6'
                      : '#0F172A'
                    : isDark
                      ? '#1E293B'
                      : '#E2E8F0',
                }}
              >
                <TabIcon
                  size={13}
                  color={active ? '#FFFFFF' : isDark ? '#94A3B8' : '#0F172A'}
                  strokeWidth={2.3}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 11.5,
                    fontWeight: '800',
                    color: active ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A',
                  }}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 4. ORDERS TAB */}
        {workspaceTab === 'orders' && (
          <>
            <View style={pageStyles.searchFilterRow}>
              <View
                style={[
                  pageStyles.searchBox,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
                <TextInput
                  style={[pageStyles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                  placeholder="Search member, order #, product..."
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCorrect={false}
                />
              </View>

              <TouchableOpacity
                style={[
                  pageStyles.filterDropdownTrigger,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#0F172A',
                    borderColor: isDark ? '#334155' : '#0F172A',
                  },
                ]}
                onPress={() => setIsFilterOpen((v) => !v)}
                delayPressIn={0}
                activeOpacity={0.82}
              >
                <View style={pageStyles.filterTriggerInner}>
                  <Filter size={13} color="#FFFFFF" strokeWidth={2.3} />
                  <Text style={[pageStyles.filterDropdownLabel, { color: '#FFFFFF' }]} numberOfLines={1}>
                    {orderFilter === 'ALL' ? 'All' : orderFilter}
                  </Text>
                  <ChevronDown size={13} color="rgba(255,255,255,0.8)" strokeWidth={2.3} />
                </View>
              </TouchableOpacity>
            </View>

            {isFilterOpen && (
              <View
                style={{
                  marginHorizontal: 16,
                  marginBottom: 14,
                  borderRadius: 12,
                  borderWidth: 1,
                  overflow: 'hidden',
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                {ORDER_FILTERS.map((opt, idx, arr) => {
                  const sel = orderFilter === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => {
                        setOrderFilter(opt.id);
                        setIsFilterOpen(false);
                      }}
                      delayPressIn={0}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                        backgroundColor: sel ? (isDark ? '#1E293B' : '#F8FAFC') : 'transparent',
                        borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                        borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: sel ? '800' : '600', color: isDark ? '#F8FAFC' : '#0F172A' }}>
                        {opt.label}
                      </Text>
                      {sel && <Check size={14} color={isDark ? '#5EEAD4' : '#0F172A'} strokeWidth={2.6} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View style={pageStyles.cardListContainer}>
              {paginatedOrders.length === 0 ? (
                <View
                  style={{
                    alignItems: 'center',
                    paddingVertical: 36,
                    paddingHorizontal: 20,
                    borderRadius: 18,
                    borderWidth: 1,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  }}
                >
                  <ShoppingBag size={32} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
                  <Text style={{ fontSize: 15, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 10 }}>
                    {orders.length === 0 ? 'No Member Orders Yet' : 'No Matching Orders'}
                  </Text>
                  <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 17 }}>
                    {orders.length === 0
                      ? 'When members purchase products from the Member App shop, their orders appear here.'
                      : 'Try adjusting your search or status filter.'}
                  </Text>
                </View>
              ) : (
                paginatedOrders.map((ord) => {
                  const isExpanded = expandedOrderId === ord.id;
                  const isPrepaid = ord.paymentMethod === 'PREPAID';
                  const profit = ord.totalAmount - ord.totalCost;
                  const totalQty = ord.items.reduce((acc, i) => acc + i.qty, 0);

                  return (
                    <TouchableOpacity
                      key={ord.id}
                      onPress={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                      delayPressIn={0}
                      activeOpacity={0.85}
                      style={[
                        pageStyles.orderCard,
                        {
                          backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                          borderColor: isExpanded ? '#0D9488' : isDark ? '#1E293B' : '#E2E8F0',
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 13,
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderWidth: 1,
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Package size={20} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.2} />
                        </View>

                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: '#0D9488' }} numberOfLines={1}>
                            {ord.orderNumber} · {ord.paymentMethod} ({ord.paymentStatus})
                          </Text>
                          <Text style={{ fontSize: 16, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 2 }} numberOfLines={1}>
                            {ord.memberName}
                          </Text>
                        </View>

                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontSize: 17, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                            ₹{ord.totalAmount.toLocaleString('en-IN')}
                          </Text>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: isPrepaid ? '#10B981' : '#D97706', marginTop: 2 }}>
                            {ord.orderStatus}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          marginTop: 12,
                          paddingTop: 10,
                          borderTopWidth: 1,
                          borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', paddingRight: 8 }}>
                          {totalQty} items · {formatRelativeOrderTime(ord.createdAt)}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981' }}>
                          Profit ₹{profit.toLocaleString('en-IN')}
                        </Text>
                      </View>

                      {isExpanded && (
                        <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: isDark ? '#1E293B' : '#F1F5F9', gap: 8 }}>
                          {ord.items.map((line, i) => (
                            <View key={`${line.productId}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                              <Text style={{ fontSize: 12.5, fontWeight: '600', color: isDark ? '#E2E8F0' : '#334155', flex: 1 }}>
                                {line.qty}× {line.name}
                              </Text>
                              <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                                ₹{(line.unitPrice * line.qty).toLocaleString('en-IN')}
                              </Text>
                            </View>
                          ))}

                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                            {ord.paymentMethod === 'COD' && ord.paymentStatus === 'PENDING' && (
                              <TouchableOpacity
                                onPress={() => markCodPaid(ord.id)}
                                style={{ flex: 1, height: 38, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>Collect COD</Text>
                              </TouchableOpacity>
                            )}
                            {ord.orderStatus !== 'COMPLETED' && ord.orderStatus !== 'CANCELLED' && (
                              <TouchableOpacity
                                onPress={() => updateOrderStatus(ord.id, 'COMPLETED')}
                                style={{ flex: 1, height: 38, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 }}
                              >
                                <Check size={13} color="#FFFFFF" strokeWidth={2.5} />
                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>Mark Completed</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}

              {filteredOrders.length > 0 && totalPages > 1 && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 6,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 14,
                    borderWidth: 1,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: isDark ? '#94A3B8' : '#64748B' }}>
                    Page {validCurrentPage} of {totalPages}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TouchableOpacity
                      disabled={validCurrentPage <= 1}
                      onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 9,
                        borderWidth: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: validCurrentPage <= 1 ? 0.4 : 1,
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      }}
                    >
                      <ChevronLeft size={15} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={validCurrentPage >= totalPages}
                      onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 9,
                        borderWidth: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: validCurrentPage >= totalPages ? 0.4 : 1,
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      }}
                    >
                      <ChevronRight size={15} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </>
        )}

        {/* 5. TRANSACTIONS TAB (COD vs PREPAID) */}
        {workspaceTab === 'transactions' && (
          <View style={pageStyles.cardListContainer}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View
                style={{
                  flex: 1,
                  padding: 14,
                  borderRadius: 15,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.6, color: isDark ? '#94A3B8' : '#64748B' }}>
                  PREPAID &amp; SETTLED
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '900', color: '#10B981', marginTop: 4 }}>
                  ₹{txSummary.totalSettled.toLocaleString('en-IN')}
                </Text>
              </View>
              <View
                style={{
                  flex: 1,
                  padding: 14,
                  borderRadius: 15,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.6, color: isDark ? '#94A3B8' : '#64748B' }}>
                  COD PENDING
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '900', color: '#F59E0B', marginTop: 4 }}>
                  ₹{txSummary.codPending.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            {orders.length === 0 ? (
              <View
                style={{
                  alignItems: 'center',
                  paddingVertical: 36,
                  paddingHorizontal: 20,
                  borderRadius: 18,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <CreditCard size={30} color={isDark ? '#334155' : '#CBD5E1'} />
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 10 }}>
                  No Transactions Recorded
                </Text>
              </View>
            ) : (
              orders.map((ord) => {
                const isPaid = ord.paymentStatus === 'PAID';
                return (
                  <View
                    key={ord.id}
                    style={[
                      pageStyles.orderCard,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#1E293B' : '#E2E8F0',
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {ord.paymentMethod === 'PREPAID' ? (
                          <CreditCard size={16} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.2} />
                        ) : (
                          <Banknote size={16} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.2} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                          {ord.memberName}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                          {ord.orderNumber} · {ord.paymentMethod} · {formatRelativeOrderTime(ord.createdAt)}
                        </Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </Text>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: isPaid ? '#10B981' : '#F59E0B', marginTop: 2 }}>
                        {ord.paymentStatus}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* 6. SALES & PROFIT ANALYTICS TAB (DAILY / WEEKLY / MONTHLY / YEARLY) */}
        {workspaceTab === 'analytics' && (
          <View style={pageStyles.cardListContainer}>
            <View
              style={{
                flexDirection: 'row',
                padding: 4,
                borderRadius: 12,
                borderWidth: 1,
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              }}
            >
              {(
                [
                  { id: 'day', label: 'Daily' },
                  { id: 'week', label: 'Weekly' },
                  { id: 'month', label: 'Monthly' },
                  { id: 'year', label: 'Yearly' },
                ] as const
              ).map((p) => {
                const active = salesPeriod === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setSalesPeriod(p.id)}
                    delayPressIn={0}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: 9,
                      alignItems: 'center',
                      backgroundColor: active ? '#0F172A' : 'transparent',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569' }}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[
                { label: 'REVENUE EARNED', value: `₹${analytics.revenue.toLocaleString('en-IN')}`, Icon: IndianRupee },
                { label: 'NET PROFIT', value: `₹${analytics.profit.toLocaleString('en-IN')}`, Icon: TrendingUp },
                { label: 'UNITS SOLD', value: String(analytics.unitsSold), Icon: Package },
                { label: 'PROFIT MARGIN', value: `${analytics.marginPct}%`, Icon: Layers },
              ].map((kpi) => {
                const KIcon = kpi.Icon;
                return (
                  <View
                    key={kpi.label}
                    style={{
                      width: '48.4%',
                      padding: 14,
                      borderRadius: 15,
                      borderWidth: 1,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7, color: isDark ? '#94A3B8' : '#64748B' }}>
                        {kpi.label}
                      </Text>
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <KIcon size={14} color={isDark ? '#F8FAFC' : '#000000'} strokeWidth={2.3} />
                      </View>
                    </View>
                    <Text style={{ fontSize: 20, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 6 }}>
                      {kpi.value}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View
              style={[
                pageStyles.orderCard,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, color: isDark ? '#94A3B8' : '#64748B' }}>
                PAYMENT CHANNEL SPLIT ({analytics.orderCount} ORDERS)
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#10B981' }}>
                  Prepaid: ₹{analytics.prepaidTotal.toLocaleString('en-IN')}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#F59E0B' }}>
                  COD: ₹{analytics.codTotal.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, color: isDark ? '#94A3B8' : '#64748B', marginTop: 4 }}>
              TOP PRODUCTS ({salesPeriod.toUpperCase()})
            </Text>
            {analytics.topProducts.length === 0 ? (
              <View
                style={[
                  pageStyles.orderCard,
                  {
                    alignItems: 'center',
                    paddingVertical: 26,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                <Clock size={24} color={isDark ? '#334155' : '#CBD5E1'} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: isDark ? '#64748B' : '#94A3B8', marginTop: 8 }}>
                  No sales recorded in this period yet.
                </Text>
              </View>
            ) : (
              analytics.topProducts.map((tp) => (
                <View
                  key={tp.name}
                  style={[
                    pageStyles.orderCard,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                      {tp.name}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                      {tp.qty} units sold
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                      ₹{tp.revenue.toLocaleString('en-IN')}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#10B981', marginTop: 1 }}>
                      +₹{tp.profit.toLocaleString('en-IN')} profit
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* Brand Signature Footer */}
        <View style={{ marginTop: 28, marginBottom: 16 }}>
          <BrandSignatureFooter isDark={isDark} />
        </View>
      </ScrollView>
    </View>
  );
};

const homeStyles = StyleSheet.create({
  sectionWrap: {
    paddingHorizontal: 16,
    marginTop: 30,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionMainTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  allOrdersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  allOrdersBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  feedCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
});

const pageStyles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 12,
  },
  heroOuterWrapper: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 3,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    gap: 7,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    height: '100%',
    paddingVertical: 0,
  },
  filterDropdownTrigger: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
  },
  filterTriggerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterDropdownLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    maxWidth: 86,
  },
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  orderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
});

export default MemberShopOrdersSection;

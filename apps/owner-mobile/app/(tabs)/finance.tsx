/**
 * GymDeck Owner Mobile - Unified Finance Screen
 *
 * Preserves the exact top header portion (Blinkit context header, search bar,
 * and horizontal category buttons rail) identically to the home page, while
 * rendering the complete, high-performance financial command experience
 * in the operations through recent admissions section.
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Animated,
  useWindowDimensions,
  Platform,
  Easing,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useSegments } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Svg, {
  Path,
  Rect,
  Circle,
  Defs,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import {
  ChevronDown,
  Wallet,
  Plus,
  RotateCw,
  TrendingUp,
  AlertCircle,
  Receipt,
  CheckCircle2,
  CreditCard,
  ArrowDownLeft,
  ShieldCheck,
  XCircle,
  Banknote,
  Clock,
  ChevronRight,
  Eye,
  ArrowUpRight,
  Users,
  DollarSign,
  UserCheck,
  UserMinus,
  PauseCircle,
  Calendar,
  Award,
  UserCog,
  Dumbbell,
  Video,
  Package,
  UserX,
  CalendarClock,
} from 'lucide-react-native';

import { useTheme } from '../../src/theme';
import { useAuthStore } from '../../src/store/authStore';
import { OwnerBillingService } from '../../src/services/api/ownerBillingService';
import { OwnerAnalyticsService } from '../../src/services/api/ownerAnalyticsService';
import { OwnerMembersService } from '../../src/services/api/ownerMembersService';
import { ownerNotificationService } from '../../src/services/api/ownerNotificationService';
import { useLocalTransactions } from '../../src/hooks/useLocalTransactions';
import { useLocalMembers } from '../../src/hooks/useLocalMembers';
import { formatCurrency } from '../../src/utils/currency';
import { TransactionRow, TransactionRowItem } from '../../src/components/TransactionRow';
import { PendingDueRow, PendingDueItem } from '../../src/components/PendingDueRow';
import { CollectPaymentModal } from '../../src/components/CollectPaymentModal';
import { ReceiptModal } from '../../src/components/ReceiptModal';
import { RenewMembershipModal } from '../../src/components/RenewMembershipModal';
import {
  TransactionRowSkeleton,
  PendingDueRowSkeleton,
} from '../../src/components/ui/LoadingSkeleton';
import { BrandSignatureFooter } from '../../src/components/BrandSignatureFooter';
import { SearchBar, StatusBadge, Avatar, AnimatedCategoryStage, AnimatedCategoryTab, FinanceDashboardWireframe } from '../../src/components/ui';
import { WhatsAppHubView } from '../../src/components/WhatsAppHubView';
import EmailHubView from '../../src/components/EmailHubView';
import { InPlaceMembersView } from '../../src/components/InPlaceMembersView';
import { InPlacePlansView } from '../../src/components/InPlacePlansView';
import { InPlacePastMembersView } from '../../src/components/InPlacePastMembersView';
import { InPlaceExpiringMembersView } from '../../src/components/InPlaceExpiringMembersView';
import { InPlaceFreezeView } from '../../src/components/InPlaceFreezeView';
import { InPlaceTrainersView } from '../../src/components/InPlaceTrainersView';
import { InPlaceStaffRolesView } from '../../src/components/InPlaceStaffRolesView';
import { InPlacePTClientsView } from '../../src/components/InPlacePTClientsView';
import { InPlacePTPackagesView } from '../../src/components/InPlacePTPackagesView';
import { InPlaceCCTVView } from '../../src/components/InPlaceCCTVView';
import { InPlaceInventoryView } from '../../src/components/InPlaceInventoryView';
import { MonetaryCollectFeesView } from '../../src/components/MonetaryCollectFeesView';
import { MonetaryPaymentHistoryView } from '../../src/components/MonetaryPaymentHistoryView';
import { QrScannerModal } from '../../src/components/QrScannerModal';
import { useNavigationStateStore } from '../../src/store/navigationStateStore';
import { GymMemberSummary, ReceiptData } from '../../src/types';

// Professional QR Code Vector Icon matching uploaded reference image (Scanner brackets + QR matrix)
function ModernRoundedQrIcon({ size = 25, color = '#1E293B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      {/* 4 Outer Viewfinder Brackets with smooth rounded corners */}
      {/* Top-Left */}
      <Path
        d="M 24 5 H 12 C 8.1 5 5 8.1 5 12 V 24"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Top-Right */}
      <Path
        d="M 76 5 H 88 C 91.9 5 95 8.1 95 12 V 24"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom-Left */}
      <Path
        d="M 5 76 V 88 C 5 91.9 8.1 95 12 95 H 24"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom-Right */}
      <Path
        d="M 95 76 V 88 C 95 91.9 91.9 95 88 95 H 76"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Top-Left Finder Box */}
      <Rect x="18" y="18" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Top-Right Finder Box */}
      <Rect x="64" y="18" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Bottom-Left Finder Box */}
      <Rect x="18" y="64" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Bottom-Right Finder Box */}
      <Rect x="64" y="64" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Middle Top-Left & Center Stepped Connection Track */}
      <Path
        d="M 54 18 V 34 H 45 V 50 H 37"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Middle Horizontal Pill */}
      <Path
        d="M 18 50 H 24"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Right Stepped Track */}
      <Path
        d="M 61 44 H 71 V 54 H 82"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bottom Center Stepped Track */}
      <Path
        d="M 54 57 V 73 H 45 V 82"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
const renderMembersCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d="M16.5 3.3a3.8 3.8 0 0 1 0 7.4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M16 14.5a4.2 4.2 0 0 1 4.5 4.5v1.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx="8.5" cy="7" r="3.8" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} />
        <Path d="M3.5 20.5v-.5a4.8 4.8 0 0 1 4.8-4.8h.4a4.8 4.8 0 0 1 4.8 4.8v.5H3.5z" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="9" cy="7" r="4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 3.13a4 4 0 0 1 0 7.75" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

const renderAttendanceCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Rect x="3" y="4" width="18" height="17" rx="3.5" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M8 2v4M16 2v4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M3 9.5h18" stroke={strokeColor} strokeWidth={1.4} />
        <Path d="M8 15.2l2.8 2.8 5.2-5.4" stroke={strokeColor} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="17" rx="3.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 2v4M16 2v4" stroke={strokeColor} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M3 9.5h18" stroke={strokeColor} strokeWidth={1.4} />
      <Path d="M8.5 15l2.5 2.5 5-5" stroke={strokeColor} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

const renderPlansCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Rect x="2.5" y="5" width="19" height="14" rx="3.5" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M2.5 9.5h19" stroke={strokeColor} strokeWidth={1.4} />
        <Rect x="5.5" y="12.5" width="4.5" height="3.5" rx="1" fill={strokeColor} />
        <Path d="M13 14.5h5.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5" width="19" height="14" rx="3.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M2.5 9.5h19" stroke={strokeColor} strokeWidth={1.4} />
      <Rect x="5.5" y="12.5" width="4.5" height="3.5" rx="1" stroke={strokeColor} strokeWidth={1.2} />
      <Path d="M13 14.5h5.5" stroke={strokeColor} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
};

const renderTrainersCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d="M8.5 14.5l-2 7 5.5-3 5.5 3-2-7" fill="#FACC15" stroke={strokeColor} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx="12" cy="9" r="6" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} />
        <Circle cx="12" cy="9" r="2.2" fill={strokeColor} />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M8.5 14.5l-2 7 5.5-3 5.5 3-2-7" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx="12" cy="9" r="6" stroke={strokeColor} strokeWidth={1.5} />
      <Circle cx="12" cy="9" r="2.2" stroke={strokeColor} strokeWidth={1.3} />
    </Svg>
  );
};

const renderCategoryLucideIcon = (
  IconComponent: any,
  isDark: boolean,
  active: boolean
) => {
  const strokeColor = active
    ? isDark
      ? '#F8FAFC'
      : '#000000'
    : isDark
    ? '#CBD5E1'
    : '#0F172A';
  return (
    <IconComponent
      size={22}
      color={strokeColor}
      strokeWidth={active ? 2.3 : 1.8}
    />
  );
};

const CATEGORIES = [
  { id: 'members', label: 'Members', renderIcon: renderMembersCategoryIcon },
  { id: 'past-members', label: 'Past Members', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(UserMinus, isDark, active) },
  { id: 'plans', label: 'Plans', renderIcon: renderPlansCategoryIcon },
  { id: 'expiring-memberships', label: 'Expiring', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Clock, isDark, active) },
  { id: 'freeze-pause', label: 'Freeze', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(PauseCircle, isDark, active) },
  { id: 'daily-checkin', label: 'Check-in', renderIcon: renderAttendanceCategoryIcon },
  { id: 'trainers', label: 'Trainers', renderIcon: renderTrainersCategoryIcon },
  { id: 'staff-roles', label: 'Staff Roles', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(UserCog, isDark, active) },
  { id: 'assign-trainer', label: 'PT Clients', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Award, isDark, active) },
  { id: 'pt-packages', label: 'PT Packages', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Dumbbell, isDark, active) },
  { id: 'cctv', label: 'CCTV', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Video, isDark, active) },
  { id: 'inventory', label: 'Inventory', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Package, isDark, active) },
];

const CATEGORY_ORDER = CATEGORIES.map((c) => c.id);

// ── Types ───────────────────────────────────────────────────────────────────
type PeriodFilter = 'today' | 'this_week' | 'this_month';
type TxFilter = 'ALL' | 'COMPLETED' | 'REFUNDED';

export default function FinanceScreen() {
  const router = useRouter();
  const segments = useSegments() as unknown as string[];
  const isFinanceFocused = segments[0] === '(tabs)' && segments[1] === 'finance';
  const prevFinanceFocusedRef = useRef(isFinanceFocused);
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    if (isFinanceFocused && !prevFinanceFocusedRef.current) {
      setFocusTick((t) => t + 1);
    }
    prevFinanceFocusedRef.current = isFinanceFocused;
  }, [isFinanceFocused]);
  const { user } = useAuthStore();
  const { colors, typography, radii, shadows, layout, isDark } = useTheme();

  const isAuthed = Boolean(user?.gymId);
  const { activeCategory, setActiveCategory } = useNavigationStateStore();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const mainScrollRef = useRef<any>(null);
  const categoryRailRef = useRef<any>(null);

  // Period & Filter state
  const [period, setPeriod] = useState<PeriodFilter>('today');
  const [txFilter, setTxFilter] = useState<TxFilter>('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  // Cycle period: today -> this_week -> this_month -> today
  const cyclePeriod = () => {
    setPeriod((prev) => {
      if (prev === 'today') return 'this_week';
      if (prev === 'this_week') return 'this_month';
      return 'today';
    });
  };

  // Modals state
  const [collectVisible, setCollectVisible] = useState(false);
  const [collectMember, setCollectMember] = useState<{
    id: string;
    fullName: string;
    memberCode: string;
    amount?: number;
  } | null>(null);
  const [renewVisible, setRenewVisible] = useState(false);
  const [renewMemberId, setRenewMemberId] = useState<string | null>(null);
  const [receiptVisible, setReceiptVisible] = useState(false);
  const [receiptData, setReceiptData] = useState<any | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // 1. Unread notifications count
  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['owner-unread-notifications'],
    queryFn: () => ownerNotificationService.getUnreadCount(),
    refetchInterval: 30000,
    enabled: isAuthed,
  });

  // 2. Search query for Instant Search Results
  const { data: searchResults, isFetching: isSearching } = useQuery({
    queryKey: ['owner-finance-member-search', searchQuery],
    queryFn: () => OwnerMembersService.getMembers(searchQuery, 'ALL', 4),
    enabled: isAuthed && searchQuery.trim().length >= 2,
  });

  // 3. Analytics overview
  const {
    data: overview,
    isLoading: overviewLoading,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['owner-analytics-overview', user?.gymId, period],
    queryFn: () => OwnerAnalyticsService.getOverview(period),
    refetchInterval: 30000,
    enabled: isAuthed,
  });

  // 4. Financial dashboard metrics
  const {
    data: dashboard,
    isLoading: dashLoading,
    refetch: refetchDash,
  } = useQuery({
    queryKey: ['fin-dashboard', user?.gymId],
    queryFn: () => OwnerBillingService.getFinancialDashboard(),
    refetchInterval: 30000,
    enabled: isAuthed,
  });

  // 5. Pending reconciliations
  const {
    data: pendingRec = [],
    refetch: refetchPending,
  } = useQuery({
    queryKey: ['fin-pending-rec', user?.gymId],
    queryFn: () => OwnerBillingService.getPendingReconciliations(),
    enabled: isAuthed,
  });

  // 6. Local members database
  const {
    members: localMembers = [],
    isLoading: membersLoading,
    refetch: refetchMembers,
  } = useLocalMembers();

  // 7. Local transactions ledger
  const {
    transactions = [],
    revenueAmount,
    isLoading: txLoading,
    refetch: refetchTx,
  } = useLocalTransactions({ period, status: txFilter });

  // Refresh handler
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        refetchOverview(),
        refetchDash(),
        refetchPending(),
        refetchMembers(),
        refetchTx(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  // KPI Calculations
  const kpiLoading = overviewLoading || dashLoading;
  const totalCollected = useMemo(() => {
    if (overview?.metrics?.financial?.netPaid !== undefined) return overview.metrics.financial.netPaid;
    if (dashboard?.todayRevenue !== undefined && period === 'today') return dashboard.todayRevenue;
    if (dashboard?.monthRevenue !== undefined && period === 'this_month') return dashboard.monthRevenue;
    return revenueAmount ?? 0;
  }, [overview, dashboard, period, revenueAmount]);

  const txCount = overview?.metrics?.financial?.transactionCount ?? transactions.length;
  const totalRefunds = overview?.metrics?.financial?.refunds ?? 0;
  const expiringCount = dashboard?.expiringSoonCount ?? overview?.metrics?.memberships?.expiringSoon ?? 0;

  const pendingDues: PendingDueItem[] = useMemo(
    () =>
      localMembers
        .filter((m) => m.membershipStatus === 'EXPIRED' || m.membershipStatus === 'INACTIVE')
        .map((m) => ({
          id: m.id,
          fullName: m.fullName,
          memberCode: m.memberCode,
          phone: m.phone,
          membershipStatus: m.membershipStatus,
          expiresAt: m.expiresAt,
        })),
    [localMembers]
  );

  const filteredTx = useMemo(() => {
    if (txFilter === 'ALL') return transactions;
    if (txFilter === 'REFUNDED') return transactions.filter((t) => t.type === 'REFUND' || t.status === 'REFUNDED');
    return transactions.filter((t) => t.status === 'COMPLETED' && t.type !== 'REFUND');
  }, [transactions, txFilter]);

  // Handlers
  const openReceipt = async (item: TransactionRowItem) => {
    try {
      const r = await OwnerBillingService.getReceipt(item.id);
      setReceiptData(r);
      setReceiptVisible(true);
    } catch {
      Alert.alert('Error', 'Could not load receipt.');
    }
  };

  const openCollect = (member?: { id: string; fullName: string; memberCode: string }) => {
    setCollectMember(member ?? null);
    setCollectVisible(true);
  };

  const handleVerify = async (id: string) => {
    Alert.alert('Verify Bank Credit', "Confirm you've verified this credit in your bank statement.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Verify & Settle',
        onPress: async () => {
          try {
            setVerifyingId(id);
            await OwnerBillingService.verifyOnlinePayment(id);
            Alert.alert('Verified ✓', 'Payment verified and settled.');
            await Promise.all([refetchPending(), handleRefresh()]);
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Verification failed.');
          } finally {
            setVerifyingId(null);
          }
        },
      },
    ]);
  };

  const handleReject = async (id: string) => {
    Alert.alert('Reject Submission', 'Mark this as not found on your bank statement?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          try {
            setVerifyingId(id);
            await OwnerBillingService.rejectOnlinePayment(id, 'Not reflected on bank statement.');
            Alert.alert('Rejected', 'Submission rejected.');
            await Promise.all([refetchPending(), handleRefresh()]);
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Rejection failed.');
          } finally {
            setVerifyingId(null);
          }
        },
      },
    ]);
  };

  const handleCategoryPress = useCallback((catId: string) => {
    const nextCat = activeCategory === catId ? null : catId;
    setActiveCategory(nextCat);
    mainScrollRef.current?.scrollTo?.({ y: 0, animated: true });
    if (nextCat) {
      const idx = CATEGORY_ORDER.indexOf(nextCat);
      if (idx >= 0) {
        categoryRailRef.current?.scrollTo?.({
          x: Math.max(0, idx * 76 - 120),
          animated: true,
        });
      }
    }
  }, [activeCategory, setActiveCategory]);

  const periodLabel = period === 'today' ? 'Today' : period === 'this_week' ? 'This Week' : 'This Month';

  // Smooth Real-Time Header Collapsing (GPU Accelerated via useNativeDriver: true)
  const HEADER_COLLAPSE_DIST = 68;
  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [0, -HEADER_COLLAPSE_DIST],
    extrapolate: 'clamp',
  });

  const topRowOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST * 0.75],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Minimizing scale down animation while scrolling up (1.0 -> 0.72)
  const topRowScale = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [1, 0.72],
    extrapolate: 'clamp',
  });

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: isDark ? '#0F172A' : '#E6F8F9' }]}
      edges={['top']}
    >
      <View style={[styles.outerScreen, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
        {/* ============================================================ */}
        {/* 1. TOP CONTEXT HEADER (GPU-Driven Real-Time Sync on Scroll)  */}
        {/* ============================================================ */}
        <Animated.View
          style={[
            styles.blinkitHeader,
            {
              backgroundColor: isDark ? '#0F172A' : '#E6F8F9',
              borderBottomColor: isDark ? '#1E293B' : '#CBD5E1',
              transform: [{ translateY: headerTranslateY }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.blinkitHeaderTopRow,
              {
                opacity: topRowOpacity,
                transform: [
                  { scale: topRowScale },
                ],
              },
            ]}
          >
            {/* Left: Gym Name & Owner Name */}
            <View style={[styles.headerTitleCol, { flex: 1 }]}>
              <Text style={styles.headerSubtitleText}>GymDeck in</Text>
              <Text style={styles.headerMainTitle} numberOfLines={1}>
                {user?.gymName || 'My Gym'}
              </Text>
              <TouchableOpacity
                style={styles.locationSelectorRow}
                onPress={() => router.push('/account' as any)}
                delayPressIn={0}
                activeOpacity={0.7}
              >
                <Text style={styles.locationSelectorText}>
                  {user?.fullName || 'Gym Owner'}
                </Text>
                <ChevronDown size={14} color="#0F172A" style={{ marginLeft: 2 }} />
              </TouchableOpacity>
            </View>

            {/* Right: Profile Avatar Button */}
            <View style={styles.headerRightActions}>
              <TouchableOpacity
                style={styles.headerProfileBtn}
                onPress={() => router.push('/account' as any)}
                delayPressIn={0}
                activeOpacity={0.75}
              >
                <View style={styles.profileAvatarCircle}>
                  <Text style={styles.profileAvatarInitial}>
                    {(user?.fullName || 'Owner').charAt(0).toUpperCase()}
                  </Text>
                </View>
                {unreadCount > 0 && <View style={styles.profileUnreadDot} />}
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Search Bar & External Modern QR Scanner Button */}
          <View style={styles.searchBarWrapper}>
            <View style={styles.searchRow}>
              <View style={{ flex: 1 }}>
                <SearchBar
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder='Search "Rahul", "phone", "GD-101"...'
                  onClear={() => setSearchQuery('')}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.headerQrScanBtn,
                  {
                    backgroundColor: isDark ? '#0284C7' : '#0F172A',
                    borderColor: isDark ? '#38BDF8' : '#1E293B',
                  },
                ]}
                onPress={() => setIsQrScannerOpen(true)}
                delayPressIn={0}
                activeOpacity={0.75}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Scan QR pass"
              >
                <ModernRoundedQrIcon size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Instant Search Results Dropdown Overlay */}
            {searchQuery.trim().length >= 2 && (
              <View
                style={[
                  styles.searchDropdown,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radii.md,
                  },
                  shadows.medium,
                ]}
              >
                {isSearching ? (
                  <Text style={[typography.caption, { color: colors.textSecondary, padding: 14 }]}>
                    Searching member directory...
                  </Text>
                ) : searchResults?.members && searchResults.members.length > 0 ? (
                  <>
                    {searchResults.members.map((m: GymMemberSummary) => (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.searchResultRow, { borderBottomColor: colors.borderSubtle }]}
                        onPress={() => {
                          setSearchQuery('');
                          router.push(`/members/${m.id}` as any);
                        }}
                        activeOpacity={0.7}
                      >
                        <Avatar name={m.fullName} size="sm" />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={[typography.cardTitle, { color: colors.textPrimary }]}>{m.fullName}</Text>
                          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 1 }]}>
                            {m.memberCode} · {m.phone}
                          </Text>
                        </View>
                        <StatusBadge status={m.membershipStatus} />
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={styles.searchViewAllBtn}
                      onPress={() => {
                        setSearchQuery('');
                        router.push('/members' as any);
                      }}
                    >
                      <Text style={[typography.buttonSmall, { color: colors.primary }]}>
                        View all in Member Directory →
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <Text style={[typography.caption, { color: colors.textMuted, padding: 14, textAlign: 'center' }]}>
                    No members found matching "{searchQuery}"
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* Horizontal Category Rail */}
          <View style={styles.categoryRailWrapper}>
            <Animated.ScrollView
              ref={categoryRailRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.categoryRailScroll}
            >
              {CATEGORIES.map((cat) => (
                <AnimatedCategoryTab
                  key={cat.id}
                  label={cat.label}
                  isActive={activeCategory === cat.id}
                  isDark={isDark}
                  onPress={() => handleCategoryPress(cat.id)}
                  renderIcon={cat.renderIcon}
                  tabStyle={styles.categoryTabItem}
                  iconWrapStyle={styles.categoryIconWrap}
                  textStyle={styles.categoryTabText}
                  activeTextStyle={styles.categoryTabTextActive}
                  underlineStyle={styles.categoryActiveUnderline}
                />
              ))}
            </Animated.ScrollView>
          </View>
        </Animated.View>

        {/* ============================================================ */}
        {/* 2. SCROLLABLE BODY (Scrolls Underneath Collapsible Header)    */}
        {/* ============================================================ */}
        <Animated.ScrollView
          ref={mainScrollRef}
          style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}
          contentContainerStyle={[styles.scrollContent, { paddingTop: 182 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={isDark ? '#34D399' : '#059669'}
              colors={[isDark ? '#34D399' : '#059669']}
              progressViewOffset={182}
            />
          }
        >
        <AnimatedCategoryStage
          categoryKey={`${activeCategory ?? 'dashboard'}:${focusTick}`}
          order={CATEGORY_ORDER}
        >
        {activeCategory === 'payments' ? (
          <MonetaryCollectFeesView
            isDark={isDark}
            onPaymentSuccess={(r) => {
              setReceiptData(r);
              setReceiptVisible(true);
              handleRefresh();
            }}
            onCancel={() => setActiveCategory(null)}
          />
        ) : activeCategory === 'payment-history' ? (
          <MonetaryPaymentHistoryView
            isDark={isDark}
            onOpenReceipt={(r) => {
              setReceiptData(r);
              setReceiptVisible(true);
            }}
            onClose={() => setActiveCategory(null)}
          />
        ) : activeCategory === 'whatsapp-hub' ? (
          <WhatsAppHubView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'email-hub' ? (
          <EmailHubView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'members' ? (
          <InPlaceMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'plans' ? (
          <InPlacePlansView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'past-members' ? (
          <InPlacePastMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'expiring-memberships' ? (
          <InPlaceExpiringMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'freeze-pause' ? (
          <InPlaceFreezeView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'trainers' ? (
          <InPlaceTrainersView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'staff-roles' ? (
          <InPlaceStaffRolesView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'assign-trainer' ? (
          <InPlacePTClientsView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'pt-packages' ? (
          <InPlacePTPackagesView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'cctv' ? (
          <InPlaceCCTVView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : activeCategory === 'inventory' ? (
          <InPlaceInventoryView isDark={isDark} onClose={() => setActiveCategory(null)} />
        ) : kpiLoading && !overview && !dashboard ? (
          <FinanceDashboardWireframe isDark={isDark} />
        ) : (
          <>
            {/* ════════════════════════════════════════════════════
                EXECUTIVE TREASURY & REVENUE COMMAND HERO
                ════════════════════════════════════════════════════ */}
            <View
              style={[
                styles.curatedHeroContainer,
                { backgroundColor: isDark ? '#090D16' : '#F4F7FB' },
              ]}
            >
              {/* Executive Header Row: Context Label */}
              <View style={styles.curatedHeaderRow}>
                <View>
                  <View style={styles.vaultHeaderTagRow}>
                    <ShieldCheck size={13} color={isDark ? '#34D399' : '#047857'} strokeWidth={2.4} />
                    <Text style={[styles.curatedOverline, { color: isDark ? '#34D399' : '#047857' }]}>
                      FINANCIAL DESK · AUDITED REAL-TIME
                    </Text>
                  </View>
                  <Text style={[styles.curatedTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                    Revenue & Ledger
                  </Text>
                </View>
              </View>

              {/* ── High-End Executive Balance Card (Stripe / Apple Wallet Tier) ── */}
              <View style={styles.execCardWrapper}>
                {/* Precision Sculpted Top Cutout Notch & Seamlessly Integrated Period Button */}
                <View style={styles.execTopCutoutWrapper}>
                  {/* Background Cutout Notch */}
                  <View
                    style={[
                      styles.execTopCutoutNotch,
                      {
                        backgroundColor: isDark ? '#080E14' : '#F8FAFC',
                      },
                    ]}
                  />

                  {/* Period Switcher (Clean, non-tabular, black text & icon) */}
                  <TouchableOpacity
                    style={styles.execPeriodBadgeNotch}
                    onPress={cyclePeriod}
                    activeOpacity={0.65}
                    accessibilityRole="button"
                    accessibilityLabel={`Change period: currently ${period === 'today' ? 'Today' : period === 'this_week' ? 'Week' : 'Month'}`}
                  >
                    <Calendar size={12} color="#000000" strokeWidth={2.4} />
                    <Text style={styles.execPeriodText}>
                      {period === 'today' ? 'Today' : period === 'this_week' ? 'Week' : 'Month'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.executiveCard,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#0B192C',
                      borderColor: isDark ? '#1E293B' : '#1E293B',
                    },
                  ]}
                >
                  {/* Subtle Geometric Background Overlay */}
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Svg width="100%" height="100%">
                      <Defs>
                        <LinearGradient id="heroGradient" x1="0" y1="0" x2="1" y2="1">
                          <Stop offset="0%" stopColor="#0F172A" stopOpacity={1} />
                          <Stop offset="50%" stopColor="#1E293B" stopOpacity={0.9} />
                          <Stop offset="100%" stopColor="#042F2E" stopOpacity={0.95} />
                        </LinearGradient>
                      </Defs>
                      <Rect width="100%" height="100%" fill="url(#heroGradient)" rx={18} />
                      <Circle cx="90%" cy="10%" r="90" fill="none" stroke="rgba(52,211,153,0.06)" strokeWidth={1.5} />
                      <Circle cx="90%" cy="10%" r="55" fill="none" stroke="rgba(52,211,153,0.04)" strokeWidth={1} />
                    </Svg>
                  </View>

                  {/* Top Status & Currency Indicator */}
                  <View style={styles.execCardTop}>
                    <View style={styles.execStatusBadge}>
                      <Text style={styles.execStatusText}>
                        NET COLLECTED INFLOW
                      </Text>
                    </View>
                  </View>

                  {/* Authority Rupee Amount Display */}
                  <View style={styles.execAmountRow}>
                    <Text style={styles.execCurrencySymbol}>₹</Text>
                    <Text style={styles.execAmountMain} numberOfLines={1}>
                      {kpiLoading ? '—' : formatCurrency(totalCollected).replace('₹', '').trim()}
                    </Text>
                  </View>

                  {/* Quick Fiscal Metrics Sub-Strip */}
                  <View style={styles.execMetricsStrip}>
                    <View style={styles.execMetricCol}>
                      <Text style={styles.execMetricLabel}>PAID RECEIPTS</Text>
                      <Text style={styles.execMetricValue}>
                        {kpiLoading ? '—' : `${txCount} Completed`}
                      </Text>
                    </View>
                    <View style={styles.execMetricDivider} />
                    <View style={styles.execMetricCol}>
                      <Text style={styles.execMetricLabel}>UNPAID DUES</Text>
                      <Text style={[styles.execMetricValue, { color: '#F87171' }]}>
                        {membersLoading ? '—' : `${pendingDues.length} Members`}
                      </Text>
                    </View>
                    <View style={styles.execMetricDivider} />
                    <View style={styles.execMetricCol}>
                      <Text style={styles.execMetricLabel}>REFUNDS</Text>
                      <Text style={[styles.execMetricValue, { color: totalRefunds > 0 ? '#FCA5A5' : '#94A3B8' }]}>
                        {kpiLoading ? '—' : formatCurrency(totalRefunds)}
                      </Text>
                    </View>
                  </View>

                  {/* Direct Command Actions: Collect Fees & Open Ledger */}
                  <View style={styles.execActionsRow}>
                    <TouchableOpacity
                      style={[styles.execPrimaryBtn, { backgroundColor: '#10B981' }]}
                      onPress={() => setActiveCategory('payments')}
                      activeOpacity={0.85}
                    >
                      <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                      <Text style={styles.execPrimaryBtnText}>Collect Fees</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.execSecondaryBtn, { borderColor: 'rgba(255,255,255,0.18)' }]}
                      onPress={() => setActiveCategory('payment-history')}
                      activeOpacity={0.8}
                    >
                      <Receipt size={15} color="#F8FAFC" strokeWidth={2.2} />
                      <Text style={styles.execSecondaryBtnText}>Payment Ledger</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Precision Sculpted Bottom Center Cutout Notch */}
                <View style={styles.execBottomCutoutWrapper} pointerEvents="none">
                  <View
                    style={[
                      styles.execBottomCutoutNotch,
                      {
                        backgroundColor: isDark ? '#080E14' : '#F8FAFC',
                      },
                    ]}
                  />
                </View>
              </View>

              {/* ── Sub-Ledger Pulse Cards: Defaulter Watchlist & Renewals Due ── */}
              <View style={styles.subStatsRow}>
                {/* Defaulter Roster Card */}
                <TouchableOpacity
                  style={[
                    styles.subStatCard,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    },
                  ]}
                  onPress={() => router.push('/members' as any)}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel="View defaulter roster"
                >
                  <View style={styles.subStatTopRow}>
                    <View
                      style={[
                        styles.subStatIconEnclosure,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <UserX size={15} color={isDark ? '#F87171' : '#DC2626'} strokeWidth={2.2} />
                    </View>
                    <View
                      style={[
                        styles.subStatStatusPill,
                        {
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2',
                          borderColor: isDark ? 'rgba(239, 68, 68, 0.28)' : '#FCA5A5',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subStatStatusPillText,
                          { color: isDark ? '#F87171' : '#DC2626' },
                        ]}
                      >
                        OVERDUE
                      </Text>
                    </View>
                  </View>

                  <View style={styles.subStatContentBody}>
                    <Text style={[styles.subStatTitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      Defaulter Roster
                    </Text>
                    <View style={styles.subStatValueRow}>
                      <Text style={[styles.subStatValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                        {membersLoading ? '—' : pendingDues.length}
                      </Text>
                      <Text style={[styles.subStatUnitText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        Members
                      </Text>
                    </View>
                  </View>

                  <View style={styles.subStatActionFooter}>
                    <Text style={[styles.subStatActionLink, { color: isDark ? '#F87171' : '#DC2626' }]}>
                      Resolve dues
                    </Text>
                    <ArrowUpRight size={12} color={isDark ? '#F87171' : '#DC2626'} strokeWidth={2.2} />
                  </View>
                </TouchableOpacity>

                {/* Due Renewals Button Card */}
                <TouchableOpacity
                  style={[
                    styles.subStatCard,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    },
                  ]}
                  onPress={() => router.push('/members' as any)}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel="View due renewals"
                >
                  <View style={styles.subStatTopRow}>
                    <View
                      style={[
                        styles.subStatIconEnclosure,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <CalendarClock size={15} color={isDark ? '#34D399' : '#059669'} strokeWidth={2.2} />
                    </View>
                    <View
                      style={[
                        styles.subStatStatusPill,
                        {
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ECFDF5',
                          borderColor: isDark ? 'rgba(16, 185, 129, 0.28)' : '#A7F3D0',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subStatStatusPillText,
                          { color: isDark ? '#34D399' : '#059669' },
                        ]}
                      >
                        NEXT 72H
                      </Text>
                    </View>
                  </View>

                  <View style={styles.subStatContentBody}>
                    <Text style={[styles.subStatTitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      Due Renewals
                    </Text>
                    <View style={styles.subStatValueRow}>
                      <Text style={[styles.subStatValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                        {kpiLoading ? '—' : expiringCount}
                      </Text>
                      <Text style={[styles.subStatUnitText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        Expiring
                      </Text>
                    </View>
                  </View>

                  <View style={styles.subStatActionFooter}>
                    <Text style={[styles.subStatActionLink, { color: isDark ? '#34D399' : '#059669' }]}>
                      Review roster
                    </Text>
                    <ArrowUpRight size={12} color={isDark ? '#34D399' : '#059669'} strokeWidth={2.2} />
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* ════════════════════════════════════════════════════
                MAIN BODY SECTIONS
                ════════════════════════════════════════════════════ */}
            <View
              style={[
                styles.mainBodyContainer,
                {
                  backgroundColor: isDark ? '#090D16' : '#F4F7FB',
                  paddingBottom: layout.bottomNavHeight + 52,
                },
              ]}
            >
              {/* ── 1. Pending Verifications (if any) ── */}
              {(pendingRec as any[]).length > 0 && (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeaderRow}>
                    <View>
                      <Text style={styles.sectionMainTitle}>Pending Verifications</Text>
                      <Text style={styles.sectionSubtitle}>Confirm bank credits before settling</Text>
                    </View>
                    <View style={styles.countBadgePill}>
                      <ShieldCheck size={12} color="#B45309" strokeWidth={2.4} />
                      <Text style={styles.countBadgeText}>{(pendingRec as any[]).length}</Text>
                    </View>
                  </View>

                  <View style={{ gap: 10 }}>
                    {(pendingRec as any[]).map((sub: any) => (
                      <View
                        key={sub.id}
                        style={[
                          styles.verifyCard,
                          { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
                          shadows.low,
                        ]}
                      >
                        <View style={styles.verifyCardTop}>
                          <View style={styles.verifyIconBox}>
                            <Wallet size={18} color="#B45309" strokeWidth={2} />
                          </View>
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.verifyMemberName, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                              {sub.memberName || 'Member'}
                            </Text>
                            <Text style={styles.verifyMeta}>Online Payment · Awaiting verification</Text>
                          </View>
                          <Text style={[styles.verifyAmount, { color: isDark ? '#34D399' : '#065F46' }]}>
                            {formatCurrency(sub.amount || 0)}
                          </Text>
                        </View>
                        <View style={styles.verifyActions}>
                          <TouchableOpacity
                            style={styles.verifyBtn}
                            onPress={() => handleVerify(sub.id)}
                            disabled={verifyingId === sub.id}
                            activeOpacity={0.8}
                          >
                            {verifyingId === sub.id ? (
                              <ActivityIndicator size={12} color="#10B981" />
                            ) : (
                              <CheckCircle2 size={13} color="#065F46" strokeWidth={2.5} />
                            )}
                            <Text style={styles.verifyBtnText}>Verify & Settle</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.rejectBtn}
                            onPress={() => handleReject(sub.id)}
                            disabled={verifyingId === sub.id}
                            activeOpacity={0.8}
                          >
                            <XCircle size={13} color="#DC2626" strokeWidth={2.5} />
                            <Text style={styles.rejectBtnText}>Reject</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* ── 2. Pending Dues ── */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <View>
                    <Text style={styles.sectionMainTitle}>Pending Dues</Text>
                    <Text style={styles.sectionSubtitle}>Expired & inactive memberships</Text>
                  </View>
                  {pendingDues.length > 0 && (
                    <View style={[styles.countBadgePill, { backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEE2E2' }]}>
                      <AlertCircle size={12} color="#DC2626" strokeWidth={2.4} />
                      <Text style={[styles.countBadgeText, { color: '#DC2626' }]}>{pendingDues.length}</Text>
                    </View>
                  )}
                </View>

                {membersLoading ? (
                  <>
                    <PendingDueRowSkeleton />
                    <PendingDueRowSkeleton />
                  </>
                ) : pendingDues.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <CheckCircle2 size={20} color="#10B981" strokeWidth={2} />
                    <Text style={[styles.emptyCardText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      All member dues are completely cleared.
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    {pendingDues.slice(0, 5).map((item) => (
                      <PendingDueRow
                        key={item.id}
                        item={item}
                        onCollect={() => openCollect({ id: item.id, fullName: item.fullName, memberCode: item.memberCode })}
                        onPressMember={(id) => router.push(`/members/${id}` as any)}
                      />
                    ))}
                    {pendingDues.length > 5 && (
                      <TouchableOpacity
                        style={[styles.viewMoreBtn, { borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                        onPress={() => router.push('/members' as any)}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.viewMoreText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                          View {pendingDues.length - 5} more defaulters
                        </Text>
                        <ChevronRight size={14} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2} />
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>

              {/* ── 3. Fiscal Settlement Ledger (Detailed Monetary Transactions) ── */}
              <View style={[styles.sectionBlock, { marginTop: 24 }]}>
                <View style={styles.sectionHeaderRow}>
                  <View>
                    <Text style={styles.sectionMainTitle}>Settlement Ledger</Text>
                    <Text style={styles.sectionSubtitle}>Audited incoming payments & fee statements</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setActiveCategory('payment-history')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.sectionActionLink}>Full Ledger →</Text>
                  </TouchableOpacity>
                </View>

                {/* Filter Row */}
                <View style={styles.txFilterRow}>
                  {(['ALL', 'COMPLETED', 'REFUNDED'] as TxFilter[]).map((f) => {
                    const lbl = f === 'ALL' ? 'All' : f === 'COMPLETED' ? 'Completed' : 'Refunds';
                    const cnt =
                      f === 'ALL'
                        ? transactions.length
                        : f === 'COMPLETED'
                        ? transactions.filter((t) => t.status === 'COMPLETED' && t.type !== 'REFUND').length
                        : transactions.filter((t) => t.type === 'REFUND' || t.status === 'REFUNDED').length;
                    const on = txFilter === f;
                    return (
                      <TouchableOpacity
                        key={f}
                        style={[
                          styles.txFilterPill,
                          on
                            ? { backgroundColor: isDark ? '#059669' : '#0F291E' }
                            : { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#334155' : '#E2E8F0' },
                        ]}
                        onPress={() => setTxFilter(f)}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.txFilterPillText, { color: on ? '#FFFFFF' : (isDark ? '#94A3B8' : '#64748B') }]}>
                          {lbl}
                        </Text>
                        {cnt > 0 && (
                          <View
                            style={[
                              styles.txFilterCountBadge,
                              { backgroundColor: on ? (isDark ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.25)') : (isDark ? '#334155' : '#F1F5F9') },
                            ]}
                          >
                            <Text style={[styles.txFilterCountText, { color: on ? '#FFFFFF' : (isDark ? '#94A3B8' : '#64748B') }]}>
                              {cnt}
                            </Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Transactions Ledger Feed */}
                {txLoading ? (
                  <>
                    <TransactionRowSkeleton />
                    <TransactionRowSkeleton />
                    <TransactionRowSkeleton />
                  </>
                ) : filteredTx.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <Receipt size={20} color="#64748B" strokeWidth={1.8} />
                    <Text style={[styles.emptyCardText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {txFilter === 'REFUNDED' ? 'No refunds recorded in this period.' : 'No transactions recorded yet.'}
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.txFeedContainer, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    {filteredTx.slice(0, 5).map((item, idx) => (
                      <View
                        key={item.id}
                        style={[
                          idx < Math.min(filteredTx.length, 5) - 1 && styles.txRowDivider,
                          { borderBottomColor: isDark ? '#334155' : '#F1F5F9' },
                        ]}
                      >
                        <TransactionRow
                          item={item}
                          onPressReceipt={openReceipt}
                          onPressMember={(mid) => router.push(`/members/${mid}` as any)}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* ── 5. Brand Signature Footer ── */}
              <BrandSignatureFooter isDark={isDark} />
            </View>
          </>
        )}
        </AnimatedCategoryStage>
      </Animated.ScrollView>

      {/* ════════════════════════════════════════════════════
          MODALS
          ════════════════════════════════════════════════════ */}
      <CollectPaymentModal
        visible={collectVisible}
        memberId={collectMember?.id}
        memberName={collectMember?.fullName}
        memberCode={collectMember?.memberCode}
        defaultAmount={collectMember?.amount}
        onClose={() => {
          setCollectVisible(false);
          setCollectMember(null);
        }}
        onSuccess={async (rd) => {
          setCollectVisible(false);
          setCollectMember(null);
          if (rd) {
            setReceiptData(rd);
            setReceiptVisible(true);
          }
          await handleRefresh();
        }}
      />

      <ReceiptModal
        visible={receiptVisible}
        receipt={receiptData}
        onClose={() => {
          setReceiptVisible(false);
          setReceiptData(null);
        }}
      />

      {renewMemberId && (
        <RenewMembershipModal
          visible={renewVisible}
          memberId={renewMemberId}
          onClose={() => {
            setRenewVisible(false);
            setRenewMemberId(null);
          }}
          onSuccess={async () => {
            setRenewVisible(false);
            setRenewMemberId(null);
            await handleRefresh();
          }}
        />
      )}
      {/* QR Scanner Camera Modal */}
      <QrScannerModal
        visible={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        isDark={isDark}
        onScanResult={(data) => {
          if (data.startsWith('GD-') || data.startsWith('mem-')) {
            router.push('/attendance' as any);
          }
        }}
      />
      </View>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles: Identical to index.tsx for Complete Uniformity & Visual Harmony
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  outerScreen: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 0,
  },
  mainBodyContainer: {
    flex: 1,
  },

  /* 1. Blinkit Top Context Header (Unified Upper Portion) */
  blinkitHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#E6F8F9', // Consistent Blinkit signature mint wash
    paddingTop: 8,
    paddingHorizontal: 0,
    paddingBottom: 0,
    borderBottomWidth: 1.5,
    zIndex: 50,
  },
  blinkitHeaderTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerSubtitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: -0.2,
  },
  headerMainTitle: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
    marginTop: 1,
  },
  locationSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  locationSelectorText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  cashWalletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  cashIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  cashAmountText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerProfileBtn: {
    position: 'relative',
  },
  profileAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarInitial: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  profileUnreadDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EA4303',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },

  /* Search Bar Wrapper */
  searchBarWrapper: {
    position: 'relative',
    paddingHorizontal: 16,
    marginBottom: 8,
    zIndex: 20,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerQrScanBtn: {
    width: 38,
    height: 38,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchDropdown: {
    position: 'absolute',
    top: 52,
    left: 16,
    right: 74,
    borderWidth: 1,
    zIndex: 30,
    overflow: 'hidden',
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchViewAllBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Category Horizontal Rail */
  categoryRailWrapper: {
    marginTop: 6,
    marginBottom: 0,
    width: '100%',
  },
  categoryRailScroll: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 0,
    paddingHorizontal: 16,
  },
  categoryTabItem: {
    alignItems: 'center',
    paddingBottom: 7,
    width: 68,
    position: 'relative',
  },
  categoryIconWrap: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  categoryTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryTabTextActive: {
    fontWeight: '900',
    color: '#000000',
  },
  categoryActiveUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 2,
    right: 2,
    height: 3,
    backgroundColor: '#000000',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },

  /* 2. Curated Hero & Indian Currency Note */
  curatedHeroContainer: {
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 16,
  },
  curatedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  curatedOverline: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#00838F',
  },
  curatedTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#006064',
    letterSpacing: -0.4,
  },
  periodPillRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  periodPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  periodPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  vaultHeaderTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },

  /* Executive Financial Command Hero Card */
  execCardWrapper: {
    position: 'relative',
    width: '100%',
    paddingTop: 10,
  },
  execTopCutoutWrapper: {
    position: 'absolute',
    top: 9,
    right: 24,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    width: 82,
    height: 22,
  },
  execTopCutoutNotch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
  },
  execPeriodBadgeNotch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4.5,
    paddingHorizontal: 4,
    paddingVertical: 1,
    zIndex: 2,
  },
  execBottomCutoutWrapper: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  execBottomCutoutNotch: {
    width: 140,
    height: 9,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  executiveCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  execCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
    marginBottom: 6,
    paddingRight: 110,
  },
  execStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  execLivePulse: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#34D399',
  },
  execStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.8,
  },
  execPeriodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.25)',
  },
  execPeriodText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: -0.2,
  },
  execAmountRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 10,
    zIndex: 2,
  },
  execCurrencySymbol: {
    fontSize: 28,
    fontWeight: '900',
    color: '#34D399',
    marginTop: 2,
    marginRight: 4,
  },
  execAmountMain: {
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1.2,
  },
  execMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginVertical: 4,
    zIndex: 2,
  },
  execMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  execMetricDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  execMetricLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  execMetricValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },
  execActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    zIndex: 2,
  },
  execPrimaryBtn: {
    flex: 1.1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  execPrimaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  execSecondaryBtn: {
    flex: 1.1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  execSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.2,
  },

  /* Secondary Sub Stats Row */
  subStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  subStatCard: {
    flex: 1,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  subStatTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  subStatIconEnclosure: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subStatStatusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 0.8,
  },
  subStatStatusPillText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subStatContentBody: {
    marginBottom: 8,
  },
  subStatTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  subStatValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    marginTop: 2,
  },
  subStatValue: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subStatUnitText: {
    fontSize: 11,
    fontWeight: '600',
  },
  subStatActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
  },
  subStatActionLink: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },

  /* 3. Section Common */
  sectionBlock: {
    marginTop: 22,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionMainTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  sectionActionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EA4303',
  },
  countBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
    gap: 4,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  collectActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  collectActionPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Verification Cards */
  verifyCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  verifyCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyMemberName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  verifyMeta: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  verifyAmount: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  verifyActions: {
    flexDirection: 'row',
    gap: 8,
  },
  verifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    gap: 5,
  },
  verifyBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 5,
  },
  rejectBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#DC2626',
  },

  /* Empty Card */
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  emptyCardText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },

  /* View More Button */
  viewMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 4,
    marginTop: 4,
  },
  viewMoreText: {
    fontSize: 12,
    fontWeight: '700',
  },

  /* Transaction Filter Pills */
  txFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  txFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 5,
  },
  txFilterPillText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  txFilterCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
  },
  txFilterCountText: {
    fontSize: 10,
    fontWeight: '800',
  },

  /* Transaction Feed */
  txFeedContainer: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  txRowDivider: {
    borderBottomWidth: 1,
  },

  /* 4. Recent Admissions Feed (Direct match to index.tsx) */
  activityFeedList: {
    borderRadius: 18,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 0,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingBottom: 4,
    overflow: 'hidden',
    position: 'relative',
  },
  activityFeedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  activityRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  activityMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  activityViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    gap: 5,
  },
  activityViewBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  emptyActivityRow: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyActivityText: {
    fontSize: 12,
    color: '#94A3B8',
  },
});

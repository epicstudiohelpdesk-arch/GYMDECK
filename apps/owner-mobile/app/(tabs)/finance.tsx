/**
 * GymDeck Owner Mobile - Unified Finance Screen
 *
 * Preserves the exact top header portion (Blinkit context header, search bar,
 * and horizontal category buttons rail) identically to the home page, while
 * rendering the complete, high-performance financial command experience
 * in the operations through recent admissions section.
 */

import React, { useState, useCallback, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import {
  View,
  Text,
  TextInput,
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
  Keyboard,
  Pressable,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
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
  ChevronLeft,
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
  MessageCircle,
  MessageSquare,
  Mail,
  Search,
  X,
  Filter,
  Check,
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
import { PendingDueItem } from '../../src/components/PendingDueRow';
import { CollectPaymentModal } from '../../src/components/CollectPaymentModal';
import { FinanceBillingStudio, SelectedBillingMember } from '../../src/components/FinanceBillingStudio';
import { ReceiptModal } from '../../src/components/ReceiptModal';
import { RenewMembershipModal } from '../../src/components/RenewMembershipModal';
import {
  TransactionRowSkeleton,
} from '../../src/components/ui/LoadingSkeleton';
import { BrandSignatureFooter } from '../../src/components/BrandSignatureFooter';
import { Avatar, SearchBar, MemberSearchDropdown, AnimatedCategoryStage, AnimatedCategoryTab, FinanceDashboardWireframe, FlutedHeaderBackground, HeaderNotificationButton, QrScannerIcon, useFlutedBackdropSync } from '../../src/components/ui';
import { NotificationDrawerModal } from '../../src/components/NotificationDrawerModal';
import { WhatsAppHubView } from '../../src/components/WhatsAppHubView';
import EmailHubView from '../../src/components/EmailHubView';
import { InPlaceMembersView } from '../../src/components/InPlaceMembersView';
import { InPlacePlansView } from '../../src/components/InPlacePlansView';
import { InPlacePastMembersView } from '../../src/components/InPlacePastMembersView';
import { InPlaceDailyCheckinView } from '../../src/components/InPlaceDailyCheckinView';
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
import { useSearchModalDismiss } from '../../src/hooks/useSearchModalDismiss';
import { refreshAppRealTime } from '../../src/hooks/usePullToRefresh';
import { GymMemberSummary, ReceiptData } from '../../src/types';

const renderMembersCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d="M16.5 3.3a3.8 3.8 0 0 1 0 7.4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M16 14.5a4.2 4.2 0 0 1 4.5 4.5v1.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx="8.5" cy="7" r="3.8" fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.5} />
        <Path d="M3.5 20.5v-.5a4.8 4.8 0 0 1 4.8-4.8h.4a4.8 4.8 0 0 1 4.8 4.8v.5H3.5z" fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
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
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="3" y="4.2" width="18" height="16.8" rx="3.4" fill="#FFFFFF" />
        <Path d="M8 2.3v3.2M16 2.3v3.2" stroke="#FFFFFF" strokeWidth={1.85} strokeLinecap="round" />
        <Path d="M3 9.5h18" stroke="#14100D" strokeWidth={1.65} />
        <Path
          d="M8.4 14.9l2.4 2.4 4.8-4.8"
          stroke="#14100D"
          strokeWidth={2.0}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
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
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="2.5" y="5" width="19" height="14" rx="3.5" fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M2.5 9.5h19" stroke={strokeColor} strokeWidth={1.4} />
        <Rect x="5.5" y="12.5" width="4.5" height="3.5" rx="1" fill={strokeColor} />
        <Path d="M13 14.5h5.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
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
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d="M8.5 14.5l-2 7 5.5-3 5.5 3-2-7" fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx="12" cy="9" r="6" fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.5} />
        <Circle cx="12" cy="9" r="2.2" fill={strokeColor} />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M8.5 14.5l-2 7 5.5-3 5.5 3-2-7" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx="12" cy="9" r="6" stroke={strokeColor} strokeWidth={1.5} />
      <Circle cx="12" cy="9" r="2.2" stroke={strokeColor} strokeWidth={1.3} />
    </Svg>
  );
};

const renderCategoryLucideIcon = (
  IconComponent: any,
  _isDark: boolean,
  active: boolean
) => {
  const strokeColor = active ? '#FFFFFF' : '#F3F1EF';
  return (
    <IconComponent
      size={22}
      color={strokeColor}
      strokeWidth={active ? 2.1 : 1.65}
    />
  );
};

const renderFinanceCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="2.5" y="5.5" width="19" height="13.5" rx="3.2" fill="#FFFFFF" />
        <Rect x="14.5" y="10.2" width="7" height="4.2" rx="1.4" fill="#14100D" />
        <Circle cx="17.2" cy="12.3" r="1" fill="#FFFFFF" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5.5" width="19" height="13.5" rx="3.2" stroke="#F3F1EF" strokeWidth={1.7} />
      <Path d="M15 10.2h6.5v4.2H15a2.1 2.1 0 0 1 0-4.2Z" stroke="#F3F1EF" strokeWidth={1.6} />
      <Circle cx="17.2" cy="12.3" r="0.9" fill="#F3F1EF" />
    </Svg>
  );
};

const CATEGORIES = [
  { id: 'payments', label: 'Finance', renderIcon: renderFinanceCategoryIcon },
  { id: 'members', label: 'Members', renderIcon: renderMembersCategoryIcon },
  { id: 'whatsapp-hub', label: 'WhatsApp', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(MessageCircle, isDark, active) },
  { id: 'sms-hub', label: 'SMS', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(MessageSquare, isDark, active) },
  { id: 'email-hub', label: 'Email', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Mail, isDark, active) },
  { id: 'past-members', label: 'Past members', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(UserMinus, isDark, active) },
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

function buildCollectionStepperPath(w: number, h: number): string {
  const r = 20;
  const rFoot = 8;
  const notchDepth = 52;
  const yTop = h - notchDepth;
  const mouthInset = 6;
  const ceilingInset = 18;

  return [
    `M ${r} 0`,
    `H ${w - r}`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `V ${h - rFoot}`,
    `A ${rFoot} ${rFoot} 0 0 1 ${w - rFoot} ${h}`,
    `H ${w - mouthInset}`,
    `C ${w - mouthInset - 9} ${h}, ${w - ceilingInset + 9} ${yTop}, ${w - ceilingInset} ${yTop}`,
    `H ${ceilingInset}`,
    `C ${ceilingInset - 9} ${yTop}, ${mouthInset + 9} ${h}, ${mouthInset} ${h}`,
    `H ${rFoot}`,
    `A ${rFoot} ${rFoot} 0 0 1 0 ${h - rFoot}`,
    `V ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0 Z`,
  ].join(' ');
}

// ── Types ───────────────────────────────────────────────────────────────────
type PeriodFilter = 'today' | 'this_week' | 'this_month';
type TxFilter = 'ALL' | 'COMPLETED' | 'REFUNDED';

export default function FinanceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuthStore();
  const { colors, typography, radii, shadows, layout, isDark } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const categoryTabWidth = Math.floor((windowWidth - 20) / 5);
  const railSidePadding = (windowWidth - categoryTabWidth * 5) / 2;

  const isAuthed = Boolean(user?.gymId);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [visualCategory, setVisualCategory] = useState<string | null>(null);
  const [visitedCategories, setVisitedCategories] = useState<string[]>([]);
  const visitedCategoriesRef = useRef<Set<string>>(new Set());
  const pendingCategoryRafRef = useRef<number | null>(null);
  const hasMountedFinanceDashboardRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { handleOutsidePress: handleSearchOutsidePress } = useSearchModalDismiss(() =>
    setSearchQuery(''),
  );
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const mainScrollRef = useRef<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const blurResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetScrollToTop = useCallback(() => {
    scrollY.stopAnimation();
    mainScrollRef.current?.scrollTo?.({ y: 0, animated: false });
    Animated.timing(scrollY, {
      toValue: 0,
      duration: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [scrollY]);

  const handleScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: true }
      ),
    [scrollY]
  );

  useFocusEffect(
    useCallback(() => {
      if (blurResetTimerRef.current) {
        clearTimeout(blurResetTimerRef.current);
        blurResetTimerRef.current = null;
      }
      resetScrollToTop();
      return () => {
        if (blurResetTimerRef.current) {
          clearTimeout(blurResetTimerRef.current);
        }
        blurResetTimerRef.current = setTimeout(() => {
          blurResetTimerRef.current = null;
          scrollY.stopAnimation();
          mainScrollRef.current?.scrollTo?.({ y: 0, animated: false });
          Animated.timing(scrollY, {
            toValue: 0,
            duration: 16,
            useNativeDriver: true,
          }).start();
        }, 260);
      };
    }, [resetScrollToTop, scrollY])
  );

  useLayoutEffect(() => {
    resetScrollToTop();
  }, [activeCategory, resetScrollToTop]);
  const categoryRailRef = useRef<any>(null);

  // Period & Filter state
  const [period, setPeriod] = useState<PeriodFilter>('today');
  const [txFilter, setTxFilter] = useState<TxFilter>('ALL');
  const [expiredSearch, setExpiredSearch] = useState('');
  const [expiredSegment, setExpiredSegment] = useState<'all' | 'overdue7d' | 'inactive'>('all');
  const [isExpiredFilterOpen, setIsExpiredFilterOpen] = useState(false);
  const [showAllExpired, setShowAllExpired] = useState(false);
  const [selectedBillingMember, setSelectedBillingMember] = useState<SelectedBillingMember | null>(null);
  const [billingStep, setBillingStep] = useState<0 | 1 | 2 | 3>(0);
  const [financeActionTab, setFinanceActionTab] = useState<'collect' | 'pay'>('collect');
  const directoryShakeAnim = useRef(new Animated.Value(0)).current;
  const directoryErrorBorderAnim = useRef(new Animated.Value(0)).current;

  const triggerDirectoryValidationError = useCallback(() => {
    directoryShakeAnim.setValue(0);
    directoryErrorBorderAnim.setValue(1);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(directoryShakeAnim, { toValue: -7, duration: 55, useNativeDriver: false }),
        Animated.timing(directoryShakeAnim, { toValue: 7, duration: 55, useNativeDriver: false }),
        Animated.timing(directoryShakeAnim, { toValue: -5, duration: 50, useNativeDriver: false }),
        Animated.timing(directoryShakeAnim, { toValue: 5, duration: 50, useNativeDriver: false }),
        Animated.timing(directoryShakeAnim, { toValue: 0, duration: 45, useNativeDriver: false }),
      ]),
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(directoryErrorBorderAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  }, [directoryShakeAnim, directoryErrorBorderAnim]);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  // 1. Search query for Instant Search Results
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

  const flutedSync = useFlutedBackdropSync(false, true);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

  // 8. Unread Notifications Count (Shared cache across Home, Finance, More & Notifications)
  const {
    data: unreadNotificationsCount = 0,
    refetch: refetchUnreadNotifications,
  } = useQuery({
    queryKey: ['owner-unread-notifications'],
    queryFn: () => ownerNotificationService.getUnreadCount(),
    refetchInterval: 30000,
    enabled: isAuthed,
  });

  // Refresh handler
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshAppRealTime([
        refetchOverview,
        refetchDash,
        refetchPending,
        refetchMembers,
        refetchTx,
        refetchUnreadNotifications,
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

  const effectiveExpiredSource = useMemo(() => {
    const now = Date.now();
    return localMembers.filter((m) => {
      if (m.membershipStatus === 'EXPIRED' || m.membershipStatus === 'INACTIVE') return true;
      if (m.expiresAt) {
        const expMs = new Date(m.expiresAt).getTime();
        return !Number.isNaN(expMs) && expMs < now;
      }
      return false;
    });
  }, [localMembers]);

  const pendingDues: PendingDueItem[] = useMemo(
    () =>
      effectiveExpiredSource.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        memberCode: m.memberCode,
        phone: m.phone,
        membershipStatus: m.membershipStatus,
        expiresAt: m.expiresAt,
      })),
    [effectiveExpiredSource]
  );

  const expiredMembersList = useMemo(() => {
    const now = Date.now();
    return effectiveExpiredSource
      .map((m) => {
        let daysExpiredAgo: number | null = null;
        if (m.expiresAt) {
          const expMs = new Date(m.expiresAt).getTime();
          if (!Number.isNaN(expMs) && expMs < now) {
            daysExpiredAgo = Math.max(1, Math.floor((now - expMs) / 86400000));
          }
        }
        return {
          ...m,
          daysExpiredAgo,
        };
      })
      .sort((a, b) => (a.daysExpiredAgo ?? 9999) - (b.daysExpiredAgo ?? 9999));
  }, [effectiveExpiredSource]);

  const overdue7dCount = useMemo(
    () => expiredMembersList.filter((m) => (m.daysExpiredAgo ?? 0) >= 7).length,
    [expiredMembersList]
  );

  const inactiveCount = useMemo(
    () => expiredMembersList.filter((m) => m.membershipStatus === 'INACTIVE').length,
    [expiredMembersList]
  );

  const filteredExpiredMembers = useMemo(() => {
    const q = expiredSearch.trim().toLowerCase();
    return expiredMembersList.filter((m) => {
      if (expiredSegment === 'overdue7d' && (m.daysExpiredAgo ?? 0) < 7) return false;
      if (expiredSegment === 'inactive' && m.membershipStatus !== 'INACTIVE') return false;
      if (q) {
        const name = (m.fullName || '').toLowerCase();
        const code = (m.memberCode || '').toLowerCase();
        const phone = (m.phone || '').toLowerCase();
        return name.includes(q) || code.includes(q) || phone.includes(q);
      }
      return true;
    });
  }, [expiredMembersList, expiredSegment, expiredSearch]);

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

  const openMemberInDirectory = useCallback((member: { id: string } & Partial<GymMemberSummary>) => {
    Keyboard.dismiss();
    setSearchQuery('');
    useNavigationStateStore.getState().setPendingViewMember(member);
    if (activeCategory === 'members') {
      DeviceEventEmitter.emit('OPEN_MEMBER_PROFILE_MODAL', member);
    } else {
      resetScrollToTop();
      if (!visitedCategoriesRef.current.has('members')) {
        visitedCategoriesRef.current.add('members');
        setVisitedCategories((prev) => (prev.includes('members') ? prev : [...prev, 'members']));
      }
      setActiveCategory('members');
      const idx = CATEGORY_ORDER.indexOf('members');
      if (idx >= 0) {
        const maxStartIdx = Math.max(0, CATEGORIES.length - 5);
        const targetStartIdx = Math.min(maxStartIdx, Math.max(0, idx - 2));
        categoryRailRef.current?.scrollTo?.({
          x: targetStartIdx * categoryTabWidth,
          animated: true,
        });
      }
    }
  }, [activeCategory, setActiveCategory, categoryTabWidth, resetScrollToTop]);

  useEffect(() => {
    setVisualCategory(activeCategory);
    if (activeCategory && activeCategory !== 'cctv' && !visitedCategoriesRef.current.has(activeCategory)) {
      visitedCategoriesRef.current.add(activeCategory);
      setVisitedCategories((prev) => (prev.includes(activeCategory) ? prev : [...prev, activeCategory]));
    }
  }, [activeCategory]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('NAVIGATE_TO_FINANCE_ROOT', () => {
      if (pendingCategoryRafRef.current !== null) {
        cancelAnimationFrame(pendingCategoryRafRef.current);
        pendingCategoryRafRef.current = null;
      }
      setVisualCategory(null);
      setActiveCategory(null);
      setSearchQuery('');
      resetScrollToTop();
      categoryRailRef.current?.scrollTo?.({ x: 0, animated: true });
    });
    return () => {
      sub.remove();
    };
  }, [resetScrollToTop]);

  useEffect(() => {
    return () => {
      if (pendingCategoryRafRef.current !== null) {
        cancelAnimationFrame(pendingCategoryRafRef.current);
      }
      if (blurResetTimerRef.current) {
        clearTimeout(blurResetTimerRef.current);
      }
    };
  }, []);

  const handleCategoryPress = useCallback((catId: string) => {
    if (pendingCategoryRafRef.current !== null) {
      cancelAnimationFrame(pendingCategoryRafRef.current);
      pendingCategoryRafRef.current = null;
    }

    if (catId === 'sms-hub') {
      router.push('/notifications' as any);
      return;
    }
    if (catId === 'payments') {
      if (visualCategory === null) return;
      resetScrollToTop();
      setVisualCategory(null);
      setActiveCategory(null);
      categoryRailRef.current?.scrollTo?.({ x: 0, animated: true });
      return;
    }

    if (visualCategory === catId) return;
    const nextCat = catId;
    resetScrollToTop();
    setVisualCategory(nextCat);
    if (nextCat && nextCat !== 'cctv' && !visitedCategoriesRef.current.has(nextCat)) {
      visitedCategoriesRef.current.add(nextCat);
      setVisitedCategories((prev) => (prev.includes(nextCat) ? prev : [...prev, nextCat]));
    }
    if (nextCat) {
      const idx = CATEGORY_ORDER.indexOf(nextCat);
      if (idx >= 0) {
        const maxStartIdx = Math.max(0, CATEGORIES.length - 5);
        const targetStartIdx = Math.min(maxStartIdx, Math.max(0, idx - 2));
        categoryRailRef.current?.scrollTo?.({
          x: targetStartIdx * categoryTabWidth,
          animated: true,
        });
      }
    }

    setActiveCategory(nextCat);
  }, [visualCategory, categoryTabWidth, resetScrollToTop]);

  const categoryTabStyle = useMemo(
    () => [styles.categoryTabItem, { width: categoryTabWidth }],
    [categoryTabWidth],
  );

  const categoryPressHandlers = useMemo(() => {
    const map: Record<string, () => void> = {};
    for (const cat of CATEGORIES) {
      map[cat.id] = () => handleCategoryPress(cat.id);
    }
    return map;
  }, [handleCategoryPress]);

  if (activeCategory === null && !(kpiLoading && !overview && !dashboard)) {
    hasMountedFinanceDashboardRef.current = true;
  }
  const showFinanceDashboardWarm =
    hasMountedFinanceDashboardRef.current || (activeCategory === null && !(kpiLoading && !overview && !dashboard));

  const periodLabel = period === 'today' ? 'Today' : period === 'this_week' ? 'This Week' : 'This Month';

  // Smooth Real-Time Header Collapsing (GPU Accelerated via useNativeDriver: true)
  const HEADER_COLLAPSE_DIST = 60;
  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [0, -HEADER_COLLAPSE_DIST],
    extrapolate: 'clamp',
  });

  const topRowOpacity = scrollY.interpolate({
    inputRange: [0, 30],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Counter-translate slightly so the top row fades cleanly in place without clipping behind the status-bar safe area
  const topRowCounterY = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [0, HEADER_COLLAPSE_DIST * 0.65],
    extrapolate: 'clamp',
  });

  // Gentle scale down animation while fading out (1.0 -> 0.86)
  const topRowScale = scrollY.interpolate({
    inputRange: [0, 36],
    outputRange: [1, 0.86],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[styles.safeArea, { backgroundColor: '#191614' }]}
    >
      <View style={[styles.outerScreen, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
        {/* ============================================================ */}
        {/* 1. TOP CONTEXT HEADER (GPU-Driven Real-Time Sync on Scroll)  */}
        {/* ============================================================ */}
        <Animated.View
          style={[
            styles.blinkitHeader,
            {
              paddingTop: insets.top + 10,
              backgroundColor: '#191614',
              borderBottomColor: 'rgba(255, 255, 255, 0.08)',
              transform: [{ translateY: headerTranslateY }],
            },
          ]}
        >
          <FlutedHeaderBackground sync={flutedSync} />
          <Animated.View
            style={[
              styles.blinkitHeaderTopRow,
              {
                opacity: topRowOpacity,
                transform: [
                  { translateY: topRowCounterY },
                  { scale: topRowScale },
                ],
              },
            ]}
          >
            {/* Left: Gym Name & Owner Name */}
            <View style={[styles.headerTitleCol, { flex: 1, paddingRight: 12 }]}>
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
                <ChevronDown size={15} color="#D7D3D0" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>

            {/* Right: Notification Center Button */}
            <HeaderNotificationButton
              unreadCount={unreadNotificationsCount}
              onPress={() => setIsNotificationModalOpen(true)}
            />
          </Animated.View>

          {/* Search Bar & External Modern QR Scanner Button */}
          <View style={styles.searchBarWrapper}>
            <View style={styles.searchRow}>
              <View style={{ flex: 1 }}>
                <SearchBar
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search name, phone or ID"
                  onClear={() => setSearchQuery('')}
                  forceLight
                  style={{ height: 46, borderRadius: 15 }}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.headerQrScanBtn,
                  {
                    backgroundColor: '#FA8A3A',
                    borderColor: 'rgba(255, 255, 255, 0.14)',
                  },
                ]}
                onPress={() => setIsQrScannerOpen(true)}
                delayPressIn={0}
                activeOpacity={0.75}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Scan QR pass"
              >
                <QrScannerIcon size={22} color="#000000" />
              </TouchableOpacity>
            </View>

            {/* Instant Search Results Modal */}
            {searchQuery.trim().length >= 2 && (
              <MemberSearchDropdown
                query={searchQuery}
                members={searchResults?.members ?? []}
                isSearching={isSearching}
                onSelectMember={openMemberInDirectory}
                onClose={() => {
                  Keyboard.dismiss();
                  setSearchQuery('');
                }}
              />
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
              snapToInterval={categoryTabWidth}
              snapToAlignment="start"
              decelerationRate="fast"
              contentContainerStyle={[
                styles.categoryRailScroll,
                { paddingHorizontal: railSidePadding },
              ]}
            >
              {CATEGORIES.map((cat) => (
                <AnimatedCategoryTab
                  key={cat.id}
                  label={cat.label}
                  isActive={cat.id === 'payments' ? visualCategory === null : visualCategory === cat.id}
                  isDark={true}
                  activeUnderlineColor="#FFFFFF"
                  activeTextColor="#FFFFFF"
                  inactiveTextColor="#E7E5E4"
                  onPress={categoryPressHandlers[cat.id]}
                  renderIcon={cat.renderIcon}
                  tabStyle={categoryTabStyle}
                  iconWrapStyle={styles.categoryIconWrap}
                  textStyle={styles.categoryTabText}
                  activeTextStyle={styles.categoryTabTextActive}
                  underlineStyle={styles.categoryActiveUnderline}
                />
              ))}
            </Animated.ScrollView>
          </View>
        </Animated.View>

        {/* Transparent Tap-Outside Overlay Behind Search Modal */}
        {searchQuery.trim().length >= 2 && (
          <Pressable
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: 'transparent',
                zIndex: 40,
              },
            ]}
            onPress={handleSearchOutsidePress}
            accessibilityRole="button"
            accessibilityLabel="Dismiss keyboard or close search"
          />
        )}

        {/* ============================================================ */}
        {/* 2. SCROLLABLE BODY (Scrolls Underneath Collapsible Header)    */}
        {/* ============================================================ */}
        <Animated.ScrollView
          ref={mainScrollRef}
          style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 184 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={handleScroll}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={isDark ? '#34D399' : '#059669'}
              colors={[isDark ? '#34D399' : '#059669']}
              progressViewOffset={insets.top + 184}
            />
          }
        >
        <AnimatedCategoryStage
          categoryKey={activeCategory ?? 'dashboard'}
          order={CATEGORY_ORDER}
        >
        {visitedCategories.map((catId) => {
          const visibleStyle = { display: activeCategory === catId ? ('flex' as const) : ('none' as const) };
          switch (catId) {
            case 'payments':
              return (
                <View key={catId} style={visibleStyle}>
                  <MonetaryCollectFeesView
                    isDark={isDark}
                    onPaymentSuccess={(r) => {
                      setReceiptData(r);
                      setReceiptVisible(true);
                      handleRefresh();
                    }}
                    onCancel={() => setActiveCategory(null)}
                  />
                </View>
              );
            case 'payment-history':
              return (
                <View key={catId} style={visibleStyle}>
                  <MonetaryPaymentHistoryView
                    isDark={isDark}
                    onOpenReceipt={(r) => {
                      setReceiptData(r);
                      setReceiptVisible(true);
                    }}
                    onClose={() => setActiveCategory(null)}
                  />
                </View>
              );
            case 'whatsapp-hub':
              return (
                <View key={catId} style={visibleStyle}>
                  <WhatsAppHubView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'email-hub':
              return (
                <View key={catId} style={visibleStyle}>
                  <EmailHubView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'members':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'daily-checkin':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceDailyCheckinView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'plans':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlacePlansView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'past-members':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlacePastMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'expiring-memberships':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceExpiringMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'freeze-pause':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceFreezeView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'trainers':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceTrainersView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'staff-roles':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceStaffRolesView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'assign-trainer':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlacePTClientsView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'pt-packages':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlacePTPackagesView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            case 'inventory':
              return (
                <View key={catId} style={visibleStyle}>
                  <InPlaceInventoryView isDark={isDark} onClose={() => setActiveCategory(null)} />
                </View>
              );
            default:
              return null;
          }
        })}

        {activeCategory === 'cctv' && (
          <InPlaceCCTVView isDark={isDark} onClose={() => setActiveCategory(null)} />
        )}

        {activeCategory === null && kpiLoading && !overview && !dashboard ? (
          <FinanceDashboardWireframe isDark={isDark} />
        ) : null}

        {showFinanceDashboardWarm && (
          <View style={{ display: activeCategory === null ? 'flex' : 'none' }}>
            {/* ════════════════════════════════════════════════════
                EXECUTIVE TREASURY & REVENUE COMMAND HERO
                ════════════════════════════════════════════════════ */}
            <View
              style={[
                styles.curatedHeroContainer,
                { backgroundColor: isDark ? '#090D16' : '#F4F7FB' },
              ]}
            >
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
                      backgroundColor: '#071318',
                      borderColor: 'rgba(16,185,129,0.28)',
                      paddingTop: 28,
                      paddingBottom: 22,
                    },
                  ]}
                >
                  {/* Subtle Geometric Background Overlay */}
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Svg width="100%" height="100%">
                      <Defs>
                        <LinearGradient id="heroGradient" x1="0" y1="0" x2="1" y2="1">
                          <Stop offset="0%" stopColor="#071B17" stopOpacity={1} />
                          <Stop offset="50%" stopColor="#0B1320" stopOpacity={1} />
                          <Stop offset="100%" stopColor="#111827" stopOpacity={1} />
                        </LinearGradient>
                      </Defs>
                      <Rect width="100%" height="100%" fill="url(#heroGradient)" rx={18} />
                      <Circle
                        cx="88%"
                        cy="14%"
                        r="95"
                        fill="none"
                        stroke="rgba(16,185,129,0.14)"
                        strokeWidth={1.5}
                      />
                      <Circle
                        cx="88%"
                        cy="14%"
                        r="58"
                        fill="none"
                        stroke="rgba(16,185,129,0.08)"
                        strokeWidth={1}
                      />
                    </Svg>
                  </View>

                  {/* Top Status & Currency Indicator */}
                  <View style={[styles.execCardTop, { justifyContent: 'space-between' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: '#10B981',
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          letterSpacing: 1.2,
                          color: '#A7F3D0',
                        }}
                      >
                        NET COLLECTED INFLOW
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '800',
                        letterSpacing: 0.8,
                        color: '#64748B',
                      }}
                    >
                      INR · TREASURY
                    </Text>
                  </View>

                  {/* Authority Rupee Amount Display */}
                  <View style={[styles.execAmountRow, { marginTop: 10, marginBottom: 18 }]}>
                    <Text
                      style={[
                        styles.execCurrencySymbol,
                        { color: '#10B981', fontSize: 24, fontWeight: '800', marginRight: 4 },
                      ]}
                    >
                      ₹
                    </Text>
                    <Text
                      style={[
                        styles.execAmountMain,
                        {
                          color: '#FFFFFF',
                          fontSize: 40,
                          fontWeight: '900',
                          letterSpacing: -1.5,
                          fontVariant: ['tabular-nums'],
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {kpiLoading ? '—' : formatCurrency(totalCollected).replace('₹', '').trim()}
                    </Text>
                  </View>

                  {/* Quick Fiscal Metrics Sub-Strip */}
                  <View
                    style={[
                      styles.execMetricsStrip,
                      {
                        backgroundColor: 'rgba(255,255,255,0.04)',
                        borderColor: 'rgba(255,255,255,0.08)',
                        borderWidth: 1,
                        borderRadius: 14,
                        paddingVertical: 12,
                      },
                    ]}
                  >
                    <View style={styles.execMetricCol}>
                      <Text style={[styles.execMetricLabel, { color: '#94A3B8', fontSize: 9.5, letterSpacing: 0.7 }]}>
                        PAID RECEIPTS
                      </Text>
                      <Text style={[styles.execMetricValue, { color: '#F8FAFC', fontSize: 13, fontWeight: '800', marginTop: 3 }]}>
                        {kpiLoading ? '—' : `${txCount} Completed`}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.execMetricDivider,
                        { backgroundColor: 'rgba(255,255,255,0.10)' },
                      ]}
                    />
                    <View style={styles.execMetricCol}>
                      <Text style={[styles.execMetricLabel, { color: '#94A3B8', fontSize: 9.5, letterSpacing: 0.7 }]}>
                        UNPAID DUES
                      </Text>
                      <Text style={[styles.execMetricValue, { color: '#FB7185', fontSize: 13, fontWeight: '800', marginTop: 3 }]}>
                        {membersLoading ? '—' : `${pendingDues.length} Members`}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.execMetricDivider,
                        { backgroundColor: 'rgba(255,255,255,0.10)' },
                      ]}
                    />
                    <View style={styles.execMetricCol}>
                      <Text style={[styles.execMetricLabel, { color: '#94A3B8', fontSize: 9.5, letterSpacing: 0.7 }]}>
                        REFUNDS
                      </Text>
                      <Text
                        style={[
                          styles.execMetricValue,
                          {
                            color: totalRefunds > 0 ? '#FCA5A5' : '#94A3B8',
                            fontSize: 13,
                            fontWeight: '800',
                            marginTop: 3,
                          },
                        ]}
                      >
                        {kpiLoading ? '—' : formatCurrency(totalRefunds)}
                      </Text>
                    </View>
                  </View>

                  {/* Direct Command Actions: Collect Fees & Pay Fees */}
                  <View style={styles.execActionsRow}>
                    <TouchableOpacity
                      style={[
                        financeActionTab === 'collect' ? styles.execPrimaryBtn : styles.execSecondaryBtn,
                        financeActionTab === 'collect'
                          ? {
                              backgroundColor: '#10B981',
                              borderWidth: 1,
                              borderColor: 'rgba(255,255,255,0.22)',
                            }
                          : {
                              backgroundColor: 'rgba(255,255,255,0.10)',
                              borderColor: 'rgba(255,255,255,0.22)',
                            },
                      ]}
                      onPress={() => setFinanceActionTab('collect')}
                      delayPressIn={0}
                      activeOpacity={0.85}
                    >
                      <ArrowDownLeft
                        size={16}
                        color={financeActionTab === 'collect' ? '#FFFFFF' : '#F8FAFC'}
                        strokeWidth={2.4}
                      />
                      <Text
                        style={
                          financeActionTab === 'collect'
                            ? styles.execPrimaryBtnText
                            : [styles.execSecondaryBtnText, { color: '#F8FAFC' }]
                        }
                        numberOfLines={1}
                      >
                        Collect Fees
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        financeActionTab === 'pay' ? styles.execPrimaryBtn : styles.execSecondaryBtn,
                        financeActionTab === 'pay'
                          ? {
                              backgroundColor: '#10B981',
                              borderWidth: 1,
                              borderColor: 'rgba(255,255,255,0.22)',
                            }
                          : {
                              backgroundColor: 'rgba(255,255,255,0.10)',
                              borderColor: 'rgba(255,255,255,0.22)',
                            },
                      ]}
                      onPress={() => setFinanceActionTab('pay')}
                      delayPressIn={0}
                      activeOpacity={0.82}
                    >
                      <ArrowUpRight
                        size={16}
                        color={financeActionTab === 'pay' ? '#FFFFFF' : '#F8FAFC'}
                        strokeWidth={2.3}
                      />
                      <Text
                        style={
                          financeActionTab === 'pay'
                            ? styles.execPrimaryBtnText
                            : [styles.execSecondaryBtnText, { color: '#F8FAFC' }]
                        }
                        numberOfLines={1}
                      >
                        Pay Fees
                      </Text>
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

              {/* ── 2. Step-by-Step Collection Workflow Card (OUTREACH CHANNELS-style Framed Notch) ── */}
              {financeActionTab === 'collect' && (
              <>
              <View style={styles.sectionBlock}>
                <View
                  style={[
                    styles.workflowFramedOuter,
                    { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' },
                  ]}
                >
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 3 }]}>
                    <Svg width={windowWidth - 32} height={138}>
                      <Defs>
                        <LinearGradient id="workflowFrameBorderGrad" x1="0" y1="0" x2="0" y2="1">
                          <Stop
                            offset="0%"
                            stopColor={isDark ? '#60A5FA' : '#94A3B8'}
                            stopOpacity="0.95"
                          />
                          <Stop
                            offset="40%"
                            stopColor={isDark ? '#334155' : '#CBD5E1'}
                            stopOpacity="0.72"
                          />
                          <Stop
                            offset="78%"
                            stopColor={isDark ? '#334155' : '#CBD5E1'}
                            stopOpacity="0.20"
                          />
                          <Stop
                            offset="100%"
                            stopColor={isDark ? '#334155' : '#CBD5E1'}
                            stopOpacity="0"
                          />
                        </LinearGradient>
                      </Defs>
                      <Path
                        d={(() => {
                          const w = Math.max(windowWidth - 32, 280);
                          const h = 138;
                          const p = 0.75;
                          const x0 = p;
                          const y0 = p;
                          const x1 = w - p;
                          const y1 = h - p;
                          const r = 23;
                          const cx = w / 2;
                          const dipY = 19;
                          const notchLeft = cx - 98;
                          const notchRight = cx + 98;
                          const flatLeft = cx - 72;
                          const flatRight = cx + 72;
                          const cpLeft = cx - 84;
                          const cpRight = cx + 84;
                          return [
                            `M ${x0},${y0 + r}`,
                            `A ${r},${r} 0 0 1 ${x0 + r},${y0}`,
                            `L ${notchLeft},${y0}`,
                            `C ${cpLeft},${y0} ${cpLeft},${dipY} ${flatLeft},${dipY}`,
                            `L ${flatRight},${dipY}`,
                            `C ${cpRight},${dipY} ${cpRight},${y0} ${notchRight},${y0}`,
                            `L ${x1 - r},${y0}`,
                            `A ${r},${r} 0 0 1 ${x1},${y0 + r}`,
                            `L ${x1},${y1 - r}`,
                            `A ${r},${r} 0 0 1 ${x1 - r},${y1}`,
                            `L ${x0 + r},${y1}`,
                            `A ${r},${r} 0 0 1 ${x0},${y1 - r}`,
                            'Z',
                          ].join(' ');
                        })()}
                        stroke="url(#workflowFrameBorderGrad)"
                        strokeWidth={1.3}
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </Svg>
                  </View>

                  <View pointerEvents="none" style={styles.workflowNotchLabelWrap}>
                    <Text
                      style={[
                        styles.workflowNotchLabel,
                        { color: isDark ? '#93C5FD' : '#334155' },
                      ]}
                      numberOfLines={1}
                    >
                      COLLECTION WORKFLOW
                    </Text>
                  </View>

                  <View style={styles.workflowInnerOrangeCard}>
                    <Svg
                      width={Math.max(windowWidth - 52, 260)}
                      height={102}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    >
                      <Defs>
                        <LinearGradient id="collectionOrangeGrad" x1="0" y1="0" x2="1" y2="1">
                          <Stop offset="0%" stopColor="#F97316" />
                          <Stop offset="55%" stopColor="#EA580C" />
                          <Stop offset="100%" stopColor="#C2410C" />
                        </LinearGradient>
                      </Defs>
                      <Path
                        d={(() => {
                          const w = Math.max(windowWidth - 52, 260);
                          const h = 102;
                          const r = 16;
                          const cx = w / 2;
                          const dipY = 11;
                          const notchLeft = cx - 90;
                          const notchRight = cx + 90;
                          const flatLeft = cx - 68;
                          const flatRight = cx + 68;
                          const cpLeft = cx - 79;
                          const cpRight = cx + 79;
                          return [
                            `M 0,${r}`,
                            `A ${r},${r} 0 0 1 ${r},0`,
                            `L ${notchLeft},0`,
                            `C ${cpLeft},0 ${cpLeft},${dipY} ${flatLeft},${dipY}`,
                            `L ${flatRight},${dipY}`,
                            `C ${cpRight},${dipY} ${cpRight},0 ${notchRight},0`,
                            `L ${w - r},0`,
                            `A ${r},${r} 0 0 1 ${w},${r}`,
                            `L ${w},${h - r}`,
                            `A ${r},${r} 0 0 1 ${w - r},${h}`,
                            `L ${r},${h}`,
                            `A ${r},${r} 0 0 1 0,${h - r}`,
                            'Z',
                          ].join(' ');
                        })()}
                        fill="url(#collectionOrangeGrad)"
                      />
                    </Svg>

                    <View style={styles.stepperHeaderFlex}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.stepperActiveTitle,
                            { color: '#FFFFFF' },
                          ]}
                          numberOfLines={1}
                        >
                          {[
                            'Expired Members Directory',
                            'Select a Member to Begin',
                            'Fee Itemization & Invoice',
                            'Payment Options & Settlement',
                          ][billingStep]}
                        </Text>
                      </View>

                      <View style={styles.stepperMiniDotsPill}>
                        {[0, 1, 2, 3].map((dotIdx) => (
                          <View
                            key={dotIdx}
                            style={[
                              styles.stepperMiniDot,
                              dotIdx === billingStep
                                ? { width: 14, backgroundColor: '#FFFFFF' }
                                : dotIdx < billingStep
                                ? { width: 5, backgroundColor: 'rgba(255,255,255,0.75)' }
                                : { width: 5, backgroundColor: 'rgba(255,255,255,0.3)' },
                            ]}
                          />
                        ))}
                      </View>
                    </View>

                    <View style={styles.stepperSegmentedBeamRow}>
                      {[0, 1, 2, 3].map((segIdx) => {
                        const filled = segIdx <= billingStep;
                        const current = segIdx === billingStep;
                        return (
                          <View
                            key={segIdx}
                            style={[
                              styles.stepperBeamSegment,
                              {
                                backgroundColor: current
                                  ? '#FFFFFF'
                                  : filled
                                  ? 'rgba(255,255,255,0.72)'
                                  : 'rgba(255,255,255,0.22)',
                              },
                              current && {
                                shadowColor: '#FFFFFF',
                                shadowOffset: { width: 0, height: 0 },
                                shadowOpacity: 0.65,
                                shadowRadius: 4,
                              },
                            ]}
                          />
                        );
                      })}
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.stepperDockContainer,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    },
                  ]}
                >
                  {(
                    [
                      { id: 0, num: '1', label: 'Directory' },
                      { id: 1, num: '2', label: 'Member' },
                      { id: 2, num: '3', label: 'Invoice' },
                      { id: 3, num: '4', label: 'Payment' },
                    ] as const
                  ).map((step) => {
                    const isActive = billingStep === step.id;
                    const isDone =
                      step.id < billingStep || (step.id === 0 && selectedBillingMember !== null);
                    return (
                      <TouchableOpacity
                        key={step.id}
                        onPress={() => setBillingStep(step.id)}
                        activeOpacity={0.85}
                        style={[
                          styles.stepperDockTab,
                          isActive && {
                            backgroundColor: isDark ? '#1E293B' : '#0F172A',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepperDockBadgeText,
                            {
                              color: isActive
                                ? '#FB923C'
                                : isDone
                                ? '#10B981'
                                : isDark
                                ? '#64748B'
                                : '#94A3B8',
                            },
                          ]}
                        >
                          {isDone && !isActive ? '✓' : step.num}
                        </Text>
                        <Text
                          style={[
                            styles.stepperDockLabel,
                            {
                              color: isActive
                                ? '#FFFFFF'
                                : isDark
                                ? '#94A3B8'
                                : '#475569',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {step.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* ── 2A. Step 1: Expired Members Directory ── */}
              {billingStep === 0 && (
              <View style={[styles.sectionBlock, { marginTop: 14 }]}>
                <View
                  style={[
                    styles.expiredDirCard,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  {/* Directory Header (No tabular count badge, dark executive icon) */}
                  <View
                    style={[
                      styles.expiredDirHeader,
                      { borderBottomColor: isDark ? '#334155' : '#F1F5F9' },
                    ]}
                  >
                    <View style={styles.expiredDirHeaderLeft}>
                      <View
                        style={[
                          styles.expiredDirIconBox,
                          {
                            backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Clock size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.4} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.expiredDirTitle,
                            { color: isDark ? '#F8FAFC' : '#0F172A' },
                          ]}
                        >
                          EXPIRED MEMBERS DIRECTORY
                        </Text>
                        <Text
                          style={[
                            styles.expiredDirSubtitle,
                            { color: isDark ? '#94A3B8' : '#64748B' },
                          ]}
                        >
                          Members requiring renewal &amp; fee settlement
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Search Bar + Custom Filter Dropdown Button Row */}
                  <View style={styles.expiredSearchFilterRow}>
                    <View
                      style={[
                        styles.expiredSearchWrap,
                        {
                          flex: 1,
                          marginTop: 0,
                          backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Search size={14} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.3} />
                      <TextInput
                        value={expiredSearch}
                        onChangeText={setExpiredSearch}
                        placeholder="Search name, ID, phone..."
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        style={[
                          styles.expiredSearchInput,
                          { color: isDark ? '#F8FAFC' : '#0F172A' },
                        ]}
                        returnKeyType="search"
                      />
                      {expiredSearch.length > 0 && (
                        <TouchableOpacity
                          onPress={() => setExpiredSearch('')}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <X size={14} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.3} />
                        </TouchableOpacity>
                      )}
                    </View>

                    <TouchableOpacity
                      onPress={() => setIsExpiredFilterOpen((v) => !v)}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.expiredDropdownBtn,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#0F172A',
                          borderColor: isDark ? '#334155' : '#0F172A',
                        },
                      ]}
                    >
                      <Filter size={13} color="#FFFFFF" strokeWidth={2.3} />
                      <Text
                        style={[
                          styles.expiredDropdownBtnText,
                          { color: '#FFFFFF' },
                        ]}
                      >
                        {expiredSegment === 'all'
                          ? 'All'
                          : expiredSegment === 'overdue7d'
                          ? '7d+'
                          : 'Inactive'}
                      </Text>
                      <ChevronDown size={13} color="rgba(255,255,255,0.8)" strokeWidth={2.3} />
                    </TouchableOpacity>
                  </View>

                  {isExpiredFilterOpen && (
                    <View
                      style={{
                        marginBottom: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        overflow: 'hidden',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      }}
                    >
                      {(
                        [
                          { id: 'all', label: 'All Expired', count: expiredMembersList.length },
                          { id: 'overdue7d', label: 'Overdue 7d+', count: overdue7dCount },
                          { id: 'inactive', label: 'Inactive / Lapsed', count: inactiveCount },
                        ] as const
                      ).map((opt, idx, arr) => {
                        const selected = expiredSegment === opt.id;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            onPress={() => {
                              setExpiredSegment(opt.id);
                              setIsExpiredFilterOpen(false);
                            }}
                            delayPressIn={0}
                            activeOpacity={0.78}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingHorizontal: 14,
                              paddingVertical: 11,
                              backgroundColor: selected
                                ? isDark
                                  ? '#1E293B'
                                  : '#F8FAFC'
                                : 'transparent',
                              borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                              borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: selected ? '800' : '600',
                                color: isDark ? '#F8FAFC' : '#0F172A',
                              }}
                            >
                              {opt.label}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '700',
                                  color: isDark ? '#64748B' : '#94A3B8',
                                }}
                              >
                                {opt.count}
                              </Text>
                              {selected && (
                                <Check size={14} color={isDark ? '#818CF8' : '#0F172A'} strokeWidth={2.6} />
                              )}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  {/* Organized Expired Member Table Box */}
                  <Animated.View
                    style={[
                      styles.expiredTableBox,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: directoryErrorBorderAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [isDark ? '#334155' : '#E2E8F0', '#EF4444'],
                        }),
                        transform: [{ translateX: directoryShakeAnim }],
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.expiredTableHead,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderBottomColor: isDark ? '#334155' : '#F1F5F9',
                        },
                      ]}
                    >
                      <Text style={[styles.expiredTableHeadText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        EXPIRED MEMBER
                      </Text>
                      <Text style={[styles.expiredTableHeadText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        OVERDUE &amp; ACTION
                      </Text>
                    </View>

                    {membersLoading ? (
                      <View style={{ padding: 20, alignItems: 'center' }}>
                        <ActivityIndicator size="small" color="#4F46E5" />
                      </View>
                    ) : filteredExpiredMembers.length === 0 ? (
                      <View style={styles.expiredEmptyState}>
                        {expiredMembersList.length === 0 ? (
                          <View style={styles.expiredHealthyCard}>
                            <ShieldCheck
                              size={26}
                              color={isDark ? '#F8FAFC' : '#0F172A'}
                              strokeWidth={2.0}
                            />
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.expiredHealthyTitle,
                                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                                ]}
                              >
                                All Memberships Active &amp; Settled
                              </Text>
                              <Text
                                style={[
                                  styles.expiredHealthySub,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                Zero overdue renewals or pending dues across your roster.
                              </Text>
                            </View>
                          </View>
                        ) : (
                          <>
                            <Clock size={22} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2} />
                            <Text style={[styles.expiredEmptyTitle, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              No expired members match search
                            </Text>
                            <TouchableOpacity
                              onPress={() => {
                                setExpiredSearch('');
                                setExpiredSegment('all');
                              }}
                              style={[
                                styles.expiredResetBtn,
                                { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                              ]}
                            >
                              <Text style={[styles.expiredResetBtnText, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
                                Reset Filters
                              </Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    ) : (
                      <>
                        {(showAllExpired ? filteredExpiredMembers : filteredExpiredMembers.slice(0, 6)).map(
                          (m, idx, arr) => {
                            const isSelected = selectedBillingMember?.id === m.id;
                            return (
                            <TouchableOpacity
                              key={m.id}
                              activeOpacity={0.78}
                              onPress={() => {
                                setSelectedBillingMember({
                                  id: m.id,
                                  fullName: m.fullName,
                                  memberCode: m.memberCode,
                                  phone: m.phone,
                                  membershipStatus: m.membershipStatus,
                                  profilePhotoUrl: m.profilePhotoUrl,
                                  gender: m.gender,
                                  daysExpiredAgo: m.daysExpiredAgo,
                                });
                              }}
                              style={[
                                styles.expiredRow,
                                isSelected && {
                                  backgroundColor: isDark ? 'rgba(99,102,241,0.14)' : '#EEF2FF',
                                },
                                idx < arr.length - 1 && {
                                  borderBottomWidth: 1,
                                  borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                },
                              ]}
                            >
                              <View style={styles.expiredRowLeft}>
                                <Avatar
                                  name={m.fullName}
                                  photoUrl={m.profilePhotoUrl}
                                  gender={m.gender}
                                  size="sm"
                                />
                                <View style={{ flex: 1, minWidth: 0 }}>
                                  <Text
                                    style={[
                                      styles.expiredMemberName,
                                      { color: isDark ? '#F8FAFC' : '#0F172A' },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {m.fullName}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.expiredMemberMeta,
                                      { color: isDark ? '#94A3B8' : '#64748B' },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {m.memberCode || '—'}
                                  </Text>
                                </View>
                              </View>

                              <View style={styles.expiredRowRight}>
                                <TouchableOpacity
                                  onPress={() => {
                                    setSelectedBillingMember({
                                      id: m.id,
                                      fullName: m.fullName,
                                      memberCode: m.memberCode,
                                      phone: m.phone,
                                      membershipStatus: m.membershipStatus,
                                      profilePhotoUrl: m.profilePhotoUrl,
                                      gender: m.gender,
                                      daysExpiredAgo: m.daysExpiredAgo,
                                    });
                                  }}
                                  delayPressIn={0}
                                  activeOpacity={0.8}
                                  style={[
                                    styles.expiredCollectBtn,
                                    isSelected && {
                                      backgroundColor: '#4F46E5',
                                    },
                                  ]}
                                >
                                  <Text style={styles.expiredCollectBtnText}>
                                    {isSelected ? 'Selected' : 'Select'}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </TouchableOpacity>
                            );
                          }
                        )}

                        {filteredExpiredMembers.length > 6 && (
                          <TouchableOpacity
                            style={[
                              styles.expiredShowMoreBtn,
                              {
                                borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              },
                            ]}
                            onPress={() => setShowAllExpired((v) => !v)}
                            activeOpacity={0.75}
                          >
                            <Text style={[styles.viewMoreText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                              {showAllExpired
                                ? 'Show fewer expired members'
                                : `View all ${filteredExpiredMembers.length} expired members`}
                            </Text>
                            <ChevronRight size={14} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2} />
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </Animated.View>
                </View>
              </View>
              )}

              {/* ── 2B. Steps 2–4: Billing Studio (Select Member, Fee Itemization, Payment Options) ── */}
              <View style={billingStep > 0 ? { marginTop: 14 } : undefined}>
                <FinanceBillingStudio
                  isDark={isDark}
                  selectedMember={selectedBillingMember}
                  onClearMember={() => setSelectedBillingMember(null)}
                  onCollectPayment={(m) => openCollect(m)}
                  onBrowseDirectory={() => setBillingStep(0)}
                  activeCard={
                    billingStep === 1
                      ? 'member'
                      : billingStep === 2
                      ? 'invoice'
                      : billingStep === 3
                      ? 'settlement'
                      : null
                  }
                />
              </View>

              {/* ── 2C. Step-by-Step Previous / Next Footer ── */}
              <View style={[styles.sectionBlock, { marginTop: 12 }]}>
                <View style={styles.stepFooterRow}>
                  <TouchableOpacity
                    disabled={billingStep === 0}
                    onPress={() => setBillingStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2 | 3) : 0))}
                    activeOpacity={0.8}
                    style={[
                      styles.stepNavBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                      billingStep === 0 && { opacity: 0.42 },
                    ]}
                  >
                    <ChevronLeft size={14} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.4} />
                    <Text style={[styles.stepNavBtnText, { color: isDark ? '#E2E8F0' : '#0F172A' }]}>
                      Previous
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.stepDotsRow}>
                    {[0, 1, 2, 3].map((idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.stepDot,
                          billingStep === idx
                            ? { width: 16, backgroundColor: isDark ? '#818CF8' : '#0F172A' }
                            : { width: 6, backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                        ]}
                      />
                    ))}
                  </View>

                  <TouchableOpacity
                    disabled={billingStep === 3}
                    onPress={() => {
                      if (billingStep === 0 && !selectedBillingMember) {
                        triggerDirectoryValidationError();
                        return;
                      }
                      setBillingStep((s) => (s < 3 ? ((s + 1) as 0 | 1 | 2 | 3) : 3));
                    }}
                    delayPressIn={0}
                    activeOpacity={0.85}
                    style={[
                      styles.stepNavBtnPrimary,
                      billingStep === 3 && { opacity: 0.42 },
                    ]}
                  >
                    <Text style={styles.stepNavBtnPrimaryText}>Next</Text>
                    <ChevronRight size={14} color="#FFFFFF" strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>
              </View>
              </>
              )}

              {/* ── 5. Brand Signature Footer ── */}
              <BrandSignatureFooter isDark={isDark} />
            </View>
          </View>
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
      <NotificationDrawerModal
        visible={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        onUnreadChanged={() => {
          void refetchUnreadNotifications();
        }}
      />
    </View>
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
    backgroundColor: '#191614',
    paddingTop: 10,
    paddingHorizontal: 0,
    paddingBottom: 0,
    borderBottomWidth: 1,
    zIndex: 50,
  },
  blinkitHeaderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerMainTitle: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.35,
  },
  locationSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  locationSelectorText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: '#D7D3D0',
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

  /* Search Bar Wrapper */
  searchBarWrapper: {
    position: 'relative',
    paddingHorizontal: 16,
    marginBottom: 10,
    zIndex: 20,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerQrScanBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Category Horizontal Rail */
  categoryRailWrapper: {
    marginTop: 2,
    marginBottom: 0,
    width: '100%',
  },
  categoryRailScroll: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 4,
    paddingBottom: 0,
  },
  categoryTabItem: {
    alignItems: 'center',
    paddingBottom: 8,
    paddingHorizontal: 2,
    position: 'relative',
  },
  categoryIconWrap: {
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  categoryTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E7E5E4',
  },
  categoryTabTextActive: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
  categoryActiveUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 10,
    right: 10,
    height: 3,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },

  /* 2. Curated Hero & Indian Currency Note */
  curatedHeroContainer: {
    paddingHorizontal: 16,
    paddingTop: 24,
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
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 13,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  execPrimaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  execSecondaryBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.10)',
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
  workflowFramedOuter: {
    borderRadius: 24,
    paddingTop: 26,
    paddingHorizontal: 10,
    paddingBottom: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  workflowNotchLabelWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 19,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  workflowNotchLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  workflowInnerOrangeCard: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 15,
    paddingBottom: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  expiredHealthyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    width: '100%',
  },
  expiredHealthyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiredHealthyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  expiredHealthySub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 16,
  },
  stepperNotchedWrap: {
    height: 128,
    position: 'relative',
  },
  stepperTopContent: {
    paddingHorizontal: 16,
    paddingTop: 11,
  },
  stepperHeaderFlex: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepperSegmentedBeamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
  },
  stepperBeamSegment: {
    flex: 1,
    height: 3.5,
    borderRadius: 999,
  },
  stepperMiniDotsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  stepperMiniDot: {
    height: 5,
    borderRadius: 999,
  },
  stepperDockContainer: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    flexDirection: 'row',
    gap: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  stepperDockTab: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 9,
  },
  stepperDockBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  stepperDockLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: -0.2,
    flexShrink: 1,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  stepperCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
  },
  stepperTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepperKicker: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#4F46E5',
    letterSpacing: 1.4,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  stepperActiveTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 1.5,
    letterSpacing: -0.3,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', android: 'sans-serif-medium' }),
  },
  stepperCountPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  stepperCountText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  stepperProgressTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 11,
  },
  stepperProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#0F172A',
  },
  stepperButtonsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepperBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  stepperBtnNum: {
    width: 14,
    height: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnNumText: {
    fontSize: 8.5,
    fontWeight: '900',
  },
  stepperBtnLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  stepFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  stepNavBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepDot: {
    height: 6,
    borderRadius: 999,
  },
  stepNavBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0F172A',
  },
  stepNavBtnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  expiredDirCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  expiredDirHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  expiredDirHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  expiredDirIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiredDirTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  expiredDirSubtitle: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2,
  },
  expiredCountBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  expiredCountBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  expiredSearchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 12,
  },
  expiredDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  expiredDropdownBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  expiredFilterModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  expiredFilterModalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 8,
  },
  expiredFilterModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  expiredFilterModalTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  expiredFilterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  expiredFilterIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiredFilterOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  expiredFilterOptionDesc: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  expiredSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  expiredSearchInput: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  expiredSegmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 12,
  },
  expiredSegmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  expiredSegmentChipText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  expiredSegmentCountPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  expiredSegmentCountText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  expiredTableBox: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  expiredTableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  expiredTableHeadText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  expiredEmptyState: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  expiredEmptyTitle: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  expiredResetBtn: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  expiredResetBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  expiredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10,
  },
  expiredRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  expiredNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  expiredMemberName: {
    fontSize: 12.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  expiredCodeChip: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
  },
  expiredCodeText: {
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  expiredMemberMeta: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2,
  },
  expiredRowRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  expiredOverdueBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  expiredOverdueText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  expiredCollectBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  expiredCollectBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  expiredShowMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderTopWidth: 1,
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

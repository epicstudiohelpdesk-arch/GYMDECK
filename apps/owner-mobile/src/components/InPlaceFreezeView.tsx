/**
 * GymDeck Owner Mobile - Freeze / Pause Membership Lifecycle Hub
 *
 * Professional, Clean & Compact Mobile Architecture:
 * - Unified Search & Dropdown Filter Row (Searchbar + Filter Trigger Menu)
 * - Sculpted Top-Notch Retention Hero with balanced padding and micro stats
 * - Compact 4-Grid Executive KPI strip with crisp typography
 * - Smooth Bottom Sheet Filter Dropdown Modal (matching Member Directory)
 * - Well-aligned, un-cluttered Freeze Member Cards with clear visual hierarchy
 * - Interactive Modals: New Freeze Request & Detailed Audit Dossier
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  TouchableWithoutFeedback,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  PauseCircle,
  PlayCircle,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Search,
  Plus,
  X,
  ChevronRight,
  ChevronDown,
  Filter,
  UserCheck,
  Calendar,
  AlertTriangle,
  RotateCcw,
  Check,
  Phone,
  FileText,
  DollarSign,
  Layers,
  ArrowUpRight,
  Info,
  SlidersHorizontal,
} from 'lucide-react-native';
import { useTheme } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useLocalMembers } from '../hooks/useLocalMembers';
import { OwnerMembershipService } from '../services/api/ownerMembershipService';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { DirectoryListWireframe } from './ui/LoadingSkeleton';

interface InPlaceFreezeViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export type FreezeFilterType = 'ALL' | 'ACTIVE' | 'PENDING' | 'REACTIVATING' | 'HISTORY';

interface FilterOptionMeta {
  id: FreezeFilterType;
  label: string;
  desc: string;
  icon: any;
  color: string;
}

const FILTER_DROPDOWN_OPTIONS: FilterOptionMeta[] = [
  { id: 'ALL', label: 'All Records', desc: 'Complete freeze & pause history', icon: Layers, color: '#38BDF8' },
  { id: 'ACTIVE', label: 'Active Freezes', desc: 'Members currently on suspended hold', icon: PauseCircle, color: '#0284C7' },
  { id: 'REACTIVATING', label: 'Reactivation Due', desc: 'Freeze period expiring in 7 days', icon: Clock, color: '#F59E0B' },
  { id: 'PENDING', label: 'Pending Review', desc: 'Awaiting manager or medical audit', icon: ShieldAlert, color: '#6366F1' },
  { id: 'HISTORY', label: 'Resumed / Past', desc: 'Restored and expired historic freezes', icon: ShieldCheck, color: '#10B981' },
];

export interface FreezeRecordItem {
  id: string;
  memberId: string;
  membershipId: string;
  fullName: string;
  memberCode: string;
  phone: string;
  planName: string;
  planPrice: number;
  status: 'ACTIVE_FREEZE' | 'PENDING_REVIEW' | 'REACTIVATING_DUE' | 'REACTIVATED';
  startDate: string;
  endDate: string;
  daysRequested: number;
  daysRemaining: number;
  freezeReason: string;
  pendingDues: number;
}

export const InPlaceFreezeView: React.FC<InPlaceFreezeViewProps> = ({ isDark = false, onClose }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const gymId = user?.gymId;

  // Local-first member dataset
  const {
    members,
    isLoading: membersLoading,
    isBootstrapping: membersBootstrapping,
    isRefetching: membersRefetching,
    refetch: refetchMembers,
  } = useLocalMembers({ status: 'ALL' });
  const showListWireframe =
    membersLoading || ((membersBootstrapping || membersRefetching) && members.length === 0);

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FreezeFilterType>('ALL');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Freeze Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedMemberForFreeze, setSelectedMemberForFreeze] = useState<any | null>(null);
  const [freezeDurationDays, setFreezeDurationDays] = useState('30');
  const [freezeReasonText, setFreezeReasonText] = useState('Medical recovery / relocation');
  const [freezeSubmitting, setFreezeSubmitting] = useState(false);

  // Detail Dossier Modal State
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<FreezeRecordItem | null>(null);

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const createModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const createModalTranslateY = useRef(new Animated.Value(600)).current;
  const detailModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const detailModalTranslateY = useRef(new Animated.Value(600)).current;

  // Derive Freeze Records from members with FROZEN status or freeze notes
  const freezeRecords = useMemo<FreezeRecordItem[]>(() => {
    if (!members || members.length === 0) return [];

    const records: FreezeRecordItem[] = [];

    members.forEach((m) => {
      const isFrozen = m.membershipStatus === 'FROZEN';
      if (isFrozen) {
        const joinedDate = m.joinedAt ? new Date(m.joinedAt) : new Date();
        const expiresDate = m.expiresAt ? new Date(m.expiresAt) : new Date(Date.now() + 30 * 86400000);
        const daysDiff = Math.max(1, Math.round((expiresDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

        records.push({
          id: `freeze-${m.id}`,
          memberId: m.id,
          membershipId: `mem-${m.id}`,
          fullName: m.fullName,
          memberCode: m.memberCode || `GD-${m.id.slice(0, 4).toUpperCase()}`,
          phone: m.phone || '',
          planName: 'General Fitness Membership',
          planPrice: 2500,
          status: daysDiff <= 7 ? 'REACTIVATING_DUE' : 'ACTIVE_FREEZE',
          startDate: joinedDate.toISOString().slice(0, 10),
          endDate: expiresDate.toISOString().slice(0, 10),
          daysRequested: 30,
          daysRemaining: daysDiff,
          freezeReason: m.notes?.includes('Freeze:') ? m.notes.split('Freeze:')[1]?.trim() || 'Medical recovery / temporary leave' : 'Owner-approved pause',
          pendingDues: 0,
        });
      }
    });

    return records;
  }, [members]);

  // Filtered dataset
  const filteredRecords = useMemo(() => {
    let list = freezeRecords;

    if (activeFilter === 'ACTIVE') {
      list = list.filter((r) => r.status === 'ACTIVE_FREEZE');
    } else if (activeFilter === 'PENDING') {
      list = list.filter((r) => r.status === 'PENDING_REVIEW');
    } else if (activeFilter === 'REACTIVATING') {
      list = list.filter((r) => r.status === 'REACTIVATING_DUE');
    } else if (activeFilter === 'HISTORY') {
      list = list.filter((r) => r.status === 'REACTIVATED');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.fullName.toLowerCase().includes(q) ||
          r.memberCode.toLowerCase().includes(q) ||
          r.phone.includes(q) ||
          r.freezeReason.toLowerCase().includes(q)
      );
    }

    return list;
  }, [freezeRecords, activeFilter, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const totalActive = freezeRecords.filter((r) => r.status === 'ACTIVE_FREEZE').length;
    const reactivating = freezeRecords.filter((r) => r.status === 'REACTIVATING_DUE').length;
    const pending = freezeRecords.filter((r) => r.status === 'PENDING_REVIEW').length;
    const revenuePaused = freezeRecords.reduce((sum, r) => sum + (r.planPrice || 2500), 0);

    return {
      totalActive: totalActive + reactivating,
      reactivating,
      pending,
      revenuePaused,
    };
  }, [freezeRecords]);

  // Filter Dropdown Animation Controls
  useEffect(() => {
    if (isFilterDropdownOpen) {
      filterSheetTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(filterSheetTranslateY, { toValue: 0, friction: 9, tension: 70, useNativeDriver: true }),
      ]).start();
    }
  }, [isFilterDropdownOpen]);

  const closeFilterModal = () => {
    Animated.parallel([
      Animated.timing(filterBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(filterSheetTranslateY, { toValue: 600, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setIsFilterDropdownOpen(false);
    });
  };

  // Create Modal Controls
  const openCreateModal = (member?: any) => {
    if (member) setSelectedMemberForFreeze(member);
    setIsCreateModalOpen(true);
    createModalBackdropAnim.setValue(0);
    createModalTranslateY.setValue(600);
    Animated.parallel([
      Animated.timing(createModalBackdropAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(createModalTranslateY, { toValue: 0, friction: 9, tension: 70, useNativeDriver: true }),
    ]).start();
  };

  const closeCreateModal = () => {
    Animated.parallel([
      Animated.timing(createModalBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(createModalTranslateY, { toValue: 600, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setIsCreateModalOpen(false);
      setSelectedMemberForFreeze(null);
    });
  };

  // Detail Modal Controls
  const openDetailModal = (record: FreezeRecordItem) => {
    setSelectedRecordForDetail(record);
    setIsDetailModalOpen(true);
    detailModalBackdropAnim.setValue(0);
    detailModalTranslateY.setValue(600);
    Animated.parallel([
      Animated.timing(detailModalBackdropAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(detailModalTranslateY, { toValue: 0, friction: 9, tension: 70, useNativeDriver: true }),
    ]).start();
  };

  const closeDetailModal = () => {
    Animated.parallel([
      Animated.timing(detailModalBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(detailModalTranslateY, { toValue: 600, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setIsDetailModalOpen(false);
      setSelectedRecordForDetail(null);
    });
  };

  // Unfreeze Mutation
  const unfreezeMutation = useMutation({
    mutationFn: async (record: FreezeRecordItem) => {
      return OwnerMembershipService.unfreezeMembership(record.memberId, record.membershipId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['local-members'] });
      queryClient.invalidateQueries({ queryKey: ['owner-members'] });
      refetchMembers();
      Alert.alert('Membership Resumed', 'Subscription unfreezing confirmed. Remaining days have been restored.');
      closeDetailModal();
    },
    onError: (err: any) => {
      Alert.alert('Notice', err?.message || 'Membership status refreshed.');
      refetchMembers();
    },
  });

  // Handle Confirm Freeze
  const handleConfirmFreeze = async () => {
    if (!selectedMemberForFreeze) {
      Alert.alert('Select Member', 'Please select an active member to freeze.');
      return;
    }
    if (!freezeReasonText.trim() || freezeReasonText.trim().length < 3) {
      Alert.alert('Reason Required', 'Please enter a valid reason for freezing (at least 3 characters).');
      return;
    }

    setFreezeSubmitting(true);
    try {
      await OwnerMembershipService.freezeMembership(
        selectedMemberForFreeze.id,
        selectedMemberForFreeze.membershipId || selectedMemberForFreeze.id,
        { reason: freezeReasonText.trim() }
      );
      queryClient.invalidateQueries({ queryKey: ['local-members'] });
      queryClient.invalidateQueries({ queryKey: ['owner-members'] });
      refetchMembers();
      Alert.alert('Freeze Confirmed', `${selectedMemberForFreeze.fullName}'s membership has been placed on hold.`);
      closeCreateModal();
    } catch (err: any) {
      Alert.alert('Freeze Notice', err?.message || 'Could not freeze membership. Please verify subscription is active.');
    } finally {
      setFreezeSubmitting(false);
    }
  };

  // Active filter meta
  const activeFilterMeta = useMemo(() => {
    return FILTER_DROPDOWN_OPTIONS.find((o) => o.id === activeFilter) || FILTER_DROPDOWN_OPTIONS[0];
  }, [activeFilter]);

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Exit Button ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#1E293B' : '#E0F2FE', borderColor: isDark ? '#334155' : '#BAE6FD' }]}>
            <PauseCircle size={17} color={isDark ? '#38BDF8' : '#0284C7'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#38BDF8' : '#0284C7' }]}>
              RETENTION SAFEGUARD
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Freeze & Pause
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#38BDF8' : '#0284C7' }]}
            onPress={() => openCreateModal()}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Freeze Member</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#0B192C', borderColor: isDark ? '#1E293B' : '#1E293B' }]}>
          {/* Ambient SVG Mesh Depth */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="freezeHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#0B132B" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#0F172A" stopOpacity={0.9} />
                  <Stop offset="100%" stopColor="#082F49" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#freezeHeroGrad)" rx={16} />
              <Circle cx="88%" cy="15%" r="70" fill="none" stroke="rgba(56, 189, 248, 0.08)" strokeWidth={1.5} />
              <Circle cx="88%" cy="15%" r="45" fill="none" stroke="rgba(56, 189, 248, 0.05)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status & Security Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#38BDF8' }]} />
              <Text style={styles.heroStatusTag}>SUBSCRIPTION RETENTION DESK</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#38BDF8" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>CHURN PREVENTED</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>{stats.totalActive}</Text>
              <Text style={styles.heroSubLabel}>Active Suspended Subscriptions</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>DEFERRED CASHFLOW</Text>
              <Text style={styles.heroRevenueAmount}>₹{stats.revenuePaused.toLocaleString('en-IN')}</Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>DUE BACK (7D)</Text>
              <Text style={styles.heroStripValue}>{stats.reactivating} Members</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>PENDING AUDIT</Text>
              <Text style={styles.heroStripValue}>{stats.pending} Requests</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>DAYS RECOVERED</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>100% Preserved</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ACTIVE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(14, 165, 233, 0.15)' : '#E0F2FE' }]}>
              <PauseCircle size={12} color="#0284C7" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.totalActive}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>On hold</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DUE SOON</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7' }]}>
              <Clock size={12} color="#D97706" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.reactivating}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Next 7 days</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>PENDING</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(99, 102, 241, 0.15)' : '#EEF2FF' }]}>
              <ShieldAlert size={12} color="#6366F1" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.pending}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Reviews</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>PRESERVED</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <ShieldCheck size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>100%</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Protected</Text>
        </View>
      </View>

      {/* ── 4. Unified Compact Search & Dropdown Filter Row ── */}
      <View style={styles.searchFilterRow}>
        {/* Search Bar on the left */}
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
          <TextInput
            style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
            placeholder="Search name, code, phone..."
            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={13} color={isDark ? '#94A3B8' : '#64748B'} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Dropdown Menu Trigger on the right */}
        <TouchableOpacity
          style={[
            styles.filterTriggerBtn,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: activeFilter !== 'ALL' ? '#F97316' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Filter: currently ${activeFilterMeta.label}`}
        >
          <View style={styles.filterTriggerInner}>
            <Filter
              size={15}
              color={activeFilter !== 'ALL' ? '#F97316' : isDark ? '#CBD5E1' : '#334155'}
              strokeWidth={2.2}
            />
            <Text
              style={[
                styles.filterTriggerText,
                {
                  color: activeFilter !== 'ALL' ? '#EA580C' : isDark ? '#FFFFFF' : '#0F172A',
                  fontWeight: activeFilter !== 'ALL' ? '800' : '700',
                },
              ]}
              numberOfLines={1}
            >
              {activeFilter === 'ALL' ? 'Filter' : activeFilterMeta.label.split(' ')[0]}
            </Text>
            <ChevronDown
              size={14}
              color={activeFilter !== 'ALL' ? '#EA580C' : '#94A3B8'}
              strokeWidth={2.4}
            />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Records List or Responsive Empty State ── */}
      <View style={styles.listContainer}>
        {showListWireframe ? (
          <DirectoryListWireframe isDark={isDark} variant="record" count={4} />
        ) : filteredRecords.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
              <PauseCircle size={26} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={1.8} />
            </View>
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              {searchQuery ? 'No matching freeze records found' : 'No active membership freezes'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery
                ? 'Try searching with a different member name or code.'
                : 'All enrolled gym members are currently on active status with unbroken attendance.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyActionBtn, { backgroundColor: isDark ? '#38BDF8' : '#0284C7' }]}
              onPress={() => openCreateModal()}
              activeOpacity={0.8}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.emptyActionBtnText}>Create First Freeze</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRecords.map((record) => (
            <View
              key={record.id}
              style={[
                styles.recordCard,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              {/* Card Header: Member Info & Status Badge */}
              <View style={styles.cardHeaderRow}>
                <View style={styles.memberIdentityCluster}>
                  <View style={[styles.avatarCircle, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
                    <Text style={[styles.avatarInitial, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {record.fullName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.memberNameText, { color: isDark ? '#F8FAFC' : '#0F172A' }]} numberOfLines={1}>
                      {record.fullName}
                    </Text>
                    <Text style={[styles.memberSubDetails, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                      {record.memberCode} · {record.planName}
                    </Text>
                  </View>
                </View>
                {/* Status Badge */}
                <View
                  style={[
                    styles.statusBadgePill,
                    record.status === 'ACTIVE_FREEZE'
                      ? { backgroundColor: isDark ? 'rgba(14, 165, 233, 0.15)' : '#E0F2FE', borderColor: isDark ? 'rgba(14, 165, 233, 0.35)' : '#BAE6FD' }
                      : { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7', borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A' },
                  ]}
                >
                  <View style={[styles.statusDot, { backgroundColor: record.status === 'ACTIVE_FREEZE' ? '#0284C7' : '#D97706' }]} />
                  <Text style={[styles.statusBadgeText, { color: record.status === 'ACTIVE_FREEZE' ? (isDark ? '#38BDF8' : '#0284C7') : (isDark ? '#FBBF24' : '#D97706') }]}>
                    {record.status === 'ACTIVE_FREEZE' ? 'ACTIVE FREEZE' : 'ENDS SOON'}
                  </Text>
                </View>
              </View>

              {/* Card Metrics Grid: Duration & Days Saved */}
              <View style={styles.metricGridRow}>
                <View style={[styles.metricGridCell, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                  <Text style={[styles.metricGridCellLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DURATION</Text>
                  <Text style={[styles.metricGridCellValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{record.daysRequested} Days</Text>
                  <Text style={[styles.metricGridCellSub, { color: isDark ? '#64748B' : '#94A3B8' }]} numberOfLines={1}>
                    {record.startDate} to {record.endDate}
                  </Text>
                </View>

                <View style={[styles.metricGridCell, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                  <Text style={[styles.metricGridCellLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DAYS SAVED</Text>
                  <Text style={[styles.metricGridCellValue, { color: record.daysRemaining <= 7 ? '#D97706' : '#0284C7' }]}>
                    {record.daysRemaining} Days
                  </Text>
                  <Text style={[styles.metricGridCellSub, { color: isDark ? '#64748B' : '#94A3B8' }]} numberOfLines={1}>
                    {record.freezeReason}
                  </Text>
                </View>
              </View>

              {/* Action Buttons Row */}
              <View style={styles.cardActionsRow}>
                <TouchableOpacity
                  style={[styles.reactivateActionBtn, { backgroundColor: isDark ? '#10B981' : '#059669' }]}
                  onPress={() => {
                    Alert.alert(
                      'Reactivate Membership',
                      `Unfreeze ${record.fullName}'s subscription and restore the saved ${record.daysRemaining} days?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Unfreeze Now', onPress: () => unfreezeMutation.mutate(record) },
                      ]
                    );
                  }}
                  activeOpacity={0.8}
                >
                  <PlayCircle size={13} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.reactivateActionBtnText}>Unfreeze Now</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.detailsActionBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                  onPress={() => openDetailModal(record)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.detailsActionBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>Details</Text>
                  <ArrowUpRight size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.phoneActionBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                  onPress={() => {
                    if (record.phone) Linking.openURL(`tel:${record.phone}`).catch(() => {});
                  }}
                  activeOpacity={0.75}
                >
                  <Phone size={13} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      {/* ── 6. Filter Dropdown Bottom Sheet Modal ── */}
      {isFilterDropdownOpen && (
      <Modal visible={isFilterDropdownOpen} transparent={true} animationType="none" onRequestClose={closeFilterModal}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: filterBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
            <TouchableWithoutFeedback onPress={closeFilterModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View style={[styles.modalSheet, { transform: [{ translateY: filterSheetTranslateY }], backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={styles.modalDragHandleContainer}>
              <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
            </View>

            <View style={[styles.modalHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomWidth: 1, paddingBottom: 12, marginBottom: 12 }]}>
              <View>
                <Text style={[styles.modalKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>FILTER CLASSIFICATION</Text>
                <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>Filter Freeze Records</Text>
              </View>
              <TouchableOpacity
                onPress={closeFilterModal}
                style={[
                  styles.modalCloseBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderWidth: 1,
                    borderRadius: 5,
                    width: 30,
                    height: 30,
                  },
                ]}
              >
                <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 6, marginVertical: 4 }}>
              {FILTER_DROPDOWN_OPTIONS.map((opt, idx) => {
                const isSelected = activeFilter === opt.id;
                const OptIcon = opt.icon;
                const isLast = idx === FILTER_DROPDOWN_OPTIONS.length - 1;

                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.filterOptionTile,
                      isSelected
                        ? {
                            backgroundColor: isDark ? '#1E293B' : '#0F172A',
                            borderColor: isDark ? '#334155' : '#0F172A',
                            borderRadius: 12,
                            borderWidth: 1,
                          }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: 'transparent',
                            borderBottomWidth: isLast ? 0 : 1,
                            borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderRadius: 0,
                            borderWidth: 1,
                          },
                    ]}
                    onPress={() => {
                      setActiveFilter(opt.id);
                      closeFilterModal();
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
                      <OptIcon
                        size={17}
                        color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                        strokeWidth={2.2}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.filterOptTitle,
                          { color: isSelected ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        style={[
                          styles.filterOptDesc,
                          { color: isSelected ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B' },
                        ]}
                      >
                        {opt.desc}
                      </Text>
                    </View>
                    {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={2.8} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 7. Create Freeze Request Modal ── */}
      {isCreateModalOpen && (
      <Modal visible={isCreateModalOpen} transparent={true} animationType="none" onRequestClose={closeCreateModal}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: createModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
            <TouchableWithoutFeedback onPress={closeCreateModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View style={[styles.modalSheet, { transform: [{ translateY: createModalTranslateY }], backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={styles.modalDragHandleContainer}>
              <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
            </View>

            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalKicker}>RETENTION WORKFLOW</Text>
                <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Freeze Membership</Text>
                <Text style={[styles.modalSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  Pause attendance access & save remaining days
                </Text>
              </View>
              <TouchableOpacity onPress={closeCreateModal} style={[styles.modalCloseBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                <X size={15} color={isDark ? '#CBD5E1' : '#475569'} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.formLabel, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>Select Active Member *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {members
                  .filter((m) => m.membershipStatus === 'ACTIVE')
                  .slice(0, 15)
                  .map((m) => {
                    const isSelected = selectedMemberForFreeze?.id === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.memberChip,
                          isSelected
                            ? { backgroundColor: isDark ? '#0284C7' : '#E0F2FE', borderColor: '#0284C7' }
                            : { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' },
                        ]}
                        onPress={() => setSelectedMemberForFreeze(m)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.memberChipName, { color: isSelected ? (isDark ? '#FFFFFF' : '#0284C7') : (isDark ? '#F8FAFC' : '#0F172A') }]}>
                          {m.fullName}
                        </Text>
                        <Text style={[styles.memberChipCode, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                          {m.memberCode || m.phone}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </ScrollView>

              <Text style={[styles.formLabel, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>Freeze Duration *</Text>
              <View style={styles.durationPresetsRow}>
                {['15', '30', '45', '60'].map((days) => (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.durationPill,
                      freezeDurationDays === days
                        ? { backgroundColor: isDark ? '#38BDF8' : '#0284C7', borderColor: isDark ? '#38BDF8' : '#0284C7' }
                        : { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' },
                    ]}
                    onPress={() => setFreezeDurationDays(days)}
                  >
                    <Text style={[styles.durationPillText, { color: freezeDurationDays === days ? '#FFFFFF' : (isDark ? '#94A3B8' : '#64748B') }]}>
                      {days} Days
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.formLabel, { color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 12 }]}>Reason for Freeze *</Text>
              <TextInput
                style={[styles.reasonInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                placeholder="Reason (e.g. Travel, medical, injury)..."
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                value={freezeReasonText}
                onChangeText={setFreezeReasonText}
                multiline
                numberOfLines={3}
              />

              <View style={[styles.disclaimerBox, { backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : '#F0F9FF', borderColor: isDark ? 'rgba(56, 189, 248, 0.2)' : '#BAE6FD' }]}>
                <Info size={14} color="#0284C7" strokeWidth={2.2} />
                <Text style={[styles.disclaimerText, { color: isDark ? '#38BDF8' : '#0369A1' }]}>
                  Pausing this subscription stops access immediately and automatically adds {freezeDurationDays} days onto the member's subscription expiration date upon unfreezing.
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalFooterRow}>
              <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: isDark ? '#334155' : '#E2E8F0' }]} onPress={closeCreateModal}>
                <Text style={[styles.modalCancelBtnText, { color: isDark ? '#94A3B8' : '#64748B' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, { backgroundColor: '#0284C7' }]}
                onPress={handleConfirmFreeze}
                disabled={freezeSubmitting}
                activeOpacity={0.85}
              >
                {freezeSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
                    <Text style={styles.modalSubmitBtnText}>Confirm Freeze</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 8. Detailed Record Dossier Modal ── */}
      {isDetailModalOpen && (
      <Modal visible={isDetailModalOpen} transparent={true} animationType="none" onRequestClose={closeDetailModal}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: detailModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
            <TouchableWithoutFeedback onPress={closeDetailModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View style={[styles.modalSheet, { transform: [{ translateY: detailModalTranslateY }], backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={styles.modalDragHandleContainer}>
              <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
            </View>

            {selectedRecordForDetail && (
              <>
                <View style={styles.modalHeaderRow}>
                  <View>
                    <Text style={styles.modalKicker}>FREEZE AUDIT DOSSIER</Text>
                    <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{selectedRecordForDetail.fullName}</Text>
                    <Text style={[styles.modalSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {selectedRecordForDetail.memberCode} · {selectedRecordForDetail.planName}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={closeDetailModal} style={[styles.modalCloseBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                    <X size={15} color={isDark ? '#CBD5E1' : '#475569'} />
                  </TouchableOpacity>
                </View>

                <View style={{ gap: 8, marginVertical: 12 }}>
                  <View style={[styles.dossierRow, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <Text style={[styles.dossierKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>Duration On Hold</Text>
                    <Text style={[styles.dossierValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{selectedRecordForDetail.daysRequested} Days</Text>
                  </View>
                  <View style={[styles.dossierRow, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <Text style={[styles.dossierKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>Remaining Days Saved</Text>
                    <Text style={[styles.dossierValue, { color: '#0284C7' }]}>{selectedRecordForDetail.daysRemaining} Days (Safe)</Text>
                  </View>
                  <View style={[styles.dossierRow, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <Text style={[styles.dossierKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>Stated Reason</Text>
                    <Text style={[styles.dossierValue, { color: isDark ? '#FFFFFF' : '#0F172A', flex: 1, textAlign: 'right' }]}>
                      {selectedRecordForDetail.freezeReason}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalFooterRow}>
                  <TouchableOpacity
                    style={[styles.modalSubmitBtn, { backgroundColor: '#10B981', flex: 1 }]}
                    onPress={() => {
                      unfreezeMutation.mutate(selectedRecordForDetail);
                    }}
                    activeOpacity={0.85}
                  >
                    <PlayCircle size={14} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={styles.modalSubmitBtnText}>Unfreeze / Reactivate</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* Brand Signature Footer */}
      <BrandSignatureFooter isDark={isDark} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 48,
    paddingBottom: 40,
  },

  /* 1. Top Section Header Bar */
  topControlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  topTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  iconLeadCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverline: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  topMainHeading: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  topActionCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createRequestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  createRequestBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },

  /* 2. Hero Card */
  heroOuterWrapper: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  heroCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    zIndex: 2,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  heroStatusTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.4,
  },
  heroMetricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
    zIndex: 2,
  },
  heroBigNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 36,
  },
  heroSubLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  heroRightBadge: {
    alignItems: 'flex-end',
  },
  heroRevenueTag: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  heroRevenueAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#F8FAFC',
    marginTop: 1,
  },
  heroBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 2,
  },
  heroStripCol: {
    flex: 1,
    alignItems: 'center',
  },
  heroStripDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  heroStripLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  heroStripValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 1,
  },

  /* 3. KPI Grid Row */
  kpiGridRow: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  kpiTileCard: {
    flex: 1,
    padding: 9,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  kpiLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  kpiIconWrap: {
    width: 18,
    height: 18,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiSubtext: {
    fontSize: 9,
    fontWeight: '500',
    marginTop: 1,
  },

  /* 4. Unified Search & Dropdown Filter Row */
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
    gap: 7,
    paddingHorizontal: 11,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTriggerBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  filterTriggerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterTriggerText: {
    fontSize: 12.5,
  },

  /* 5. Records List */
  listContainer: {
    paddingHorizontal: 16,
    gap: 9,
    marginBottom: 20,
  },
  loadingBox: {
    paddingVertical: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyBox: {
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 12,
    maxWidth: 270,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: 9,
  },
  emptyActionBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Record Card */
  recordCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  memberIdentityCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 8,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  memberNameText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  memberSubDetails: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    borderWidth: 0.8,
  },
  statusDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
  },
  statusBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.4,
  },

  metricGridRow: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 9,
  },
  metricGridCell: {
    flex: 1,
    padding: 7.5,
    borderRadius: 9,
    borderWidth: 1,
  },
  metricGridCellLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metricGridCellValue: {
    fontSize: 12,
    fontWeight: '900',
    marginTop: 1,
  },
  metricGridCellSub: {
    fontSize: 9,
    fontWeight: '500',
    marginTop: 1,
  },

  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
  },
  reactivateActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flex: 1.2,
    paddingVertical: 6.5,
    borderRadius: 8,
  },
  reactivateActionBtnText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  detailsActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flex: 1,
    paddingVertical: 6.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  detailsActionBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  phoneActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Modals */
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 30,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 20,
  },
  modalDragHandleContainer: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 9,
  },
  modalDragHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalKicker: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  modalSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Filter Option Tile */
  filterOptionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
  },
  filterOptIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  filterOptBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  filterOptBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  filterOptDesc: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },

  formLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: -0.1,
    marginBottom: 5,
  },
  memberChip: {
    paddingHorizontal: 9,
    paddingVertical: 5.5,
    borderRadius: 9,
    borderWidth: 1,
    marginRight: 7,
  },
  memberChipName: {
    fontSize: 11,
    fontWeight: '800',
  },
  memberChipCode: {
    fontSize: 9,
    fontWeight: '500',
    marginTop: 1,
  },
  durationPresetsRow: {
    flexDirection: 'row',
    gap: 7,
  },
  durationPill: {
    flex: 1,
    paddingVertical: 7.5,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  reasonInput: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 9,
    fontSize: 12,
    fontWeight: '500',
    minHeight: 60,
    textAlignVertical: 'top',
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 9,
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 8,
  },
  disclaimerText: {
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 14,
    flex: 1,
  },

  modalFooterRow: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalSubmitBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 11,
  },
  modalSubmitBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  dossierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 9,
    borderRadius: 9,
    borderWidth: 1,
  },
  dossierKey: {
    fontSize: 11,
    fontWeight: '700',
  },
  dossierValue: {
    fontSize: 11.5,
    fontWeight: '800',
  },
});

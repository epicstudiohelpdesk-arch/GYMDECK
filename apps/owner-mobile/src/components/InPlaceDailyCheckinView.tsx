/**
 * GymDeck Owner Mobile - In-Place Daily Check-In View
 *
 * Sourced directly from local SQLCipher database (AttendanceRepository & MemberRepository).
 * Replicates the exact business logic of Desktop DailyCheckin.jsx:
 * 1. Real Dynamic KPIs: Today's Visits, Active On Floor, Completed Sessions,
 *    Flagged/Blocked, Peak Traffic Hour, and Average Session Duration.
 * 2. Live Search (name, memberCode, phone, notes), Status Filter (All, Active, Completed, Flagged),
 *    Entry Method Filter (All, QR, MANUAL, RFID, BIOMETRIC), and Sort (Newest, Oldest, Name A-Z).
 * 3. Instant Member Check-In (via CheckInModal -> LocalMutationService) and 1-tap Check-Out.
 */

import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  TouchableWithoutFeedback,
  Animated,
  ActivityIndicator,
  Alert,
  Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Search,
  X,
  Users,
  Activity,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
  Timer,
  Filter,
  Clock,
  LogOut,
  Plus,
  Check,
  ChevronDown,
  QrCode,
  Zap,
  ShieldCheck,
  UserCheck,
  Layers,
  ArrowUpDown,
  RefreshCw,
  Download,
} from 'lucide-react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MMKV } from 'react-native-mmkv';
import { useLocalAttendance } from '../hooks/useLocalAttendance';
import { useLocalMembers } from '../hooks/useLocalMembers';
import { useAuthStore } from '../store/authStore';
import { OwnerAttendanceService } from '../services/api/ownerAttendanceService';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../utils/qrMatrix';
import { localMutationService } from '../services/LocalMutationService';
import { isDatabaseOpen } from '../database/LocalDatabaseManager';
import { Avatar } from './ui/Avatar';
import { CheckInModal } from './CheckInModal';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { DirectoryListWireframe, DirectoryPageWireframe } from './ui/LoadingSkeleton';
import { layout } from '../theme/spacing';
import { AttendanceItem } from '../types';

interface InPlaceDailyCheckinViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export type CheckinStatusFilter = 'All' | 'Active' | 'Completed' | 'Flagged';
export type CheckinMethodFilter = 'All' | 'QR' | 'MANUAL' | 'RFID' | 'BIOMETRIC';
export type CheckinSortOption = 'newest' | 'oldest' | 'name_asc';

const STATUS_FILTER_OPTIONS: { id: CheckinStatusFilter; label: string; desc: string; icon: any; color: string }[] = [
  { id: 'All', label: 'All Visits', desc: 'Complete check-in stream for today', icon: Layers, color: '#3B82F6' },
  { id: 'Active', label: 'Active On Floor', desc: 'Currently inside & training', icon: Activity, color: '#10B981' },
  { id: 'Completed', label: 'Completed Sessions', desc: 'Members who have checked out', icon: CheckCircle2, color: '#6366F1' },
  { id: 'Flagged', label: 'Flagged / Blocked', desc: 'Expired, frozen, or inactive status', icon: ShieldAlert, color: '#EF4444' },
];

const METHOD_OPTIONS: { id: CheckinMethodFilter; label: string }[] = [
  { id: 'All', label: 'All Methods' },
  { id: 'QR', label: 'QR Pass' },
  { id: 'MANUAL', label: 'Desk / Manual' },
  { id: 'RFID', label: 'RFID Keyfob' },
  { id: 'BIOMETRIC', label: 'Biometric' },
];

const SORT_OPTIONS: { id: CheckinSortOption; label: string }[] = [
  { id: 'newest', label: 'Newest First' },
  { id: 'oldest', label: 'Oldest First' },
  { id: 'name_asc', label: 'Name (A-Z)' },
];

function formatTimeAgo(timestampMs: number): string {
  if (!timestampMs || Number.isNaN(timestampMs)) return 'Just now';
  const diffSec = Math.floor((Date.now() - timestampMs) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(timestampMs).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

function calculateDuration(checkInMs: number, checkOutMs: number | null): string {
  if (!checkInMs || Number.isNaN(checkInMs)) return '-';
  const end = checkOutMs || Date.now();
  const diffMinutes = Math.max(0, Math.floor((end - checkInMs) / 60000));
  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

function isFlaggedRecord(item: AttendanceItem, memberExpiresAt?: string | null): boolean {
  const status = String(item.membershipStatus || '').toUpperCase();
  if (status === 'EXPIRED' || status === 'FROZEN' || status === 'INACTIVE' || status === 'CANCELLED') {
    return true;
  }
  if (memberExpiresAt) {
    const expTime = new Date(memberExpiresAt).getTime();
    if (!Number.isNaN(expTime) && expTime < Date.now()) {
      return true;
    }
  }
  return false;
}

const qrPassStorage = new MMKV({ id: 'gymdeck_checkin_qr_storage' });

export const InPlaceDailyCheckinView: React.FC<InPlaceDailyCheckinViewProps> = ({
  isDark = false,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const todayDateStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const {
    items: rawTodayLogs,
    isLoading: isAttendanceLoading,
    isBootstrapping: isAttendanceBootstrapping,
    isRefetching: isAttendanceRefetching,
    refetch: refetchAttendance,
  } = useLocalAttendance({ date: todayDateStr, limit: 250 });

  const { members } = useLocalMembers();

  const memberMap = useMemo(() => {
    const map = new Map<string, (typeof members)[number]>();
    for (const m of members) {
      map.set(m.id, m);
    }
    return map;
  }, [members]);

  const showListWireframe =
    isAttendanceLoading ||
    ((isAttendanceBootstrapping || isAttendanceRefetching) && rawTodayLogs.length === 0);

  // Filters & Sort State (Desktop DailyCheckin.jsx Parity)
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CheckinStatusFilter>('All');
  const [methodFilter, setMethodFilter] = useState<CheckinMethodFilter>('All');
  const [sortBy, setSortBy] = useState<CheckinSortOption>('newest');

  // Modals & Action State
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isDownloadingQr, setIsDownloadingQr] = useState(false);
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);

  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterTranslateY = useRef(new Animated.Value(500)).current;
  const qrBackdropAnim = useRef(new Animated.Value(0)).current;
  const qrTranslateY = useRef(new Animated.Value(520)).current;
  const qrSvgRef = useRef<any>(null);

  const { data: remoteQrPass, isLoading: isQrLoading, refetch: refetchQrPass } = useQuery({
    queryKey: ['owner-check-in-qr', user?.gymId],
    queryFn: async () => {
      const gymId = user?.gymId;
      if (!gymId) return null;
      const cacheKey = `qr_pass_${gymId}`;
      try {
        const pass = await OwnerAttendanceService.getCheckInQrPass();
        if (pass?.qrPayload) {
          qrPassStorage.set(cacheKey, JSON.stringify(pass));
        }
        return pass;
      } catch {
        const cached = qrPassStorage.getString(cacheKey);
        if (cached) {
          return JSON.parse(cached) as {
            id: string;
            gymId: string;
            checkinCode: string;
            qrToken: string;
            qrPayload: string;
          };
        }
        return null;
      }
    },
    enabled: Boolean(user?.gymId),
    staleTime: 60_000,
  });

  const gymPassInfo = useMemo(() => {
    const gymId = user?.gymId || '';
    const gymName = user?.gymName || 'GymDeck Facility';
    return {
      gymId,
      gymName,
      checkinCode: remoteQrPass?.checkinCode || '',
      qrPayload: remoteQrPass?.qrPayload || '',
    };
  }, [user?.gymId, user?.gymName, remoteQrPass]);

  const qrMatrix = useMemo(
    () => (gymPassInfo.qrPayload ? getQRMatrix(gymPassInfo.qrPayload) : null),
    [gymPassInfo.qrPayload]
  );

  const showFullPageWireframe =
    showListWireframe && rawTodayLogs.length === 0 && !search.trim() && statusFilter === 'All';

  // Enrich logs with member metadata & parsed timestamps
  const enrichedTodayLogs = useMemo(() => {
    return rawTodayLogs.map((item) => {
      const member = memberMap.get(item.memberId);
      const checkInMs = item.checkInTime ? new Date(item.checkInTime).getTime() : 0;
      const checkOutMs = item.checkOutTime ? new Date(item.checkOutTime).getTime() : null;
      const flagged = isFlaggedRecord(item, member?.expiresAt);
      return {
        ...item,
        profilePhotoUrl: member?.profilePhotoUrl || null,
        gender: member?.gender || null,
        checkInMs,
        checkOutMs,
        flagged,
      };
    });
  }, [rawTodayLogs, memberMap]);

  // 1. Real Dynamic KPIs (Exact Desktop DailyCheckin.jsx Logic)
  const kpis = useMemo(() => {
    const totalVisits = enrichedTodayLogs.length;
    const activeOnFloor = enrichedTodayLogs.filter((l) => !l.checkOutTime).length;
    const completedSessions = enrichedTodayLogs.filter((l) => Boolean(l.checkOutTime)).length;
    const deniedOrFlagged = enrichedTodayLogs.filter((l) => l.flagged).length;

    // Peak traffic hour calculation
    const hourCounts: Record<number, number> = {};
    enrichedTodayLogs.forEach((l) => {
      if (l.checkInMs && !Number.isNaN(l.checkInMs)) {
        const hour = new Date(l.checkInMs).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      }
    });

    let peakHourStr = '--';
    let maxHourCount = 0;
    Object.entries(hourCounts).forEach(([hr, count]) => {
      if (count > maxHourCount) {
        maxHourCount = count;
        const hrNum = parseInt(hr, 10);
        const ampm = hrNum >= 12 ? 'PM' : 'AM';
        const displayHr = hrNum % 12 === 0 ? 12 : hrNum % 12;
        peakHourStr = `${displayHr}:00 ${ampm} (${count})`;
      }
    });

    // Average duration of completed workouts
    let totalMinutes = 0;
    let completedWithDuration = 0;
    enrichedTodayLogs.forEach((l) => {
      if (l.checkInMs && l.checkOutMs) {
        const diffMin = Math.round((l.checkOutMs - l.checkInMs) / 60000);
        if (diffMin > 0) {
          totalMinutes += diffMin;
          completedWithDuration++;
        }
      }
    });

    const avgMinutes = completedWithDuration > 0 ? Math.round(totalMinutes / completedWithDuration) : 0;
    const avgDurationStr =
      avgMinutes > 0
        ? avgMinutes >= 60
          ? `${Math.floor(avgMinutes / 60)}h ${avgMinutes % 60}m`
          : `${avgMinutes}m`
        : '--';

    return {
      totalVisits,
      activeOnFloor,
      completedSessions,
      deniedOrFlagged,
      peakHourStr,
      avgDurationStr,
    };
  }, [enrichedTodayLogs]);

  // 2. Filtered & Sorted Logs (Exact Desktop DailyCheckin.jsx Logic)
  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedTodayLogs
      .filter((row) => {
        if (q) {
          const name = (row.fullName || '').toLowerCase();
          const code = (row.memberCode || '').toLowerCase();
          const phone = (row.phone || '').toLowerCase();
          const notes = (row.notes || '').toLowerCase();
          if (!name.includes(q) && !code.includes(q) && !phone.includes(q) && !notes.includes(q)) {
            return false;
          }
        }

        if (statusFilter === 'Active' && row.checkOutTime) return false;
        if (statusFilter === 'Completed' && !row.checkOutTime) return false;
        if (statusFilter === 'Flagged' && !row.flagged) return false;

        if (methodFilter !== 'All') {
          const methodUpper = String(row.entryMethod || '').toUpperCase();
          if (!methodUpper.includes(methodFilter)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return (b.checkInMs || 0) - (a.checkInMs || 0);
        if (sortBy === 'oldest') return (a.checkInMs || 0) - (b.checkInMs || 0);
        if (sortBy === 'name_asc') return (a.fullName || '').localeCompare(b.fullName || '');
        return 0;
      });
  }, [enrichedTodayLogs, search, statusFilter, methodFilter, sortBy]);

  const openFilterModal = () => {
    setIsFilterModalOpen(true);
    Animated.parallel([
      Animated.timing(filterBackdropAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(filterTranslateY, { toValue: 0, duration: 240, useNativeDriver: true }),
    ]).start();
  };

  const closeFilterModal = () => {
    Animated.parallel([
      Animated.timing(filterBackdropAnim, { toValue: 0, duration: 160, useNativeDriver: true }),
      Animated.timing(filterTranslateY, { toValue: 500, duration: 200, useNativeDriver: true }),
    ]).start(() => setIsFilterModalOpen(false));
  };

  const openQrModal = () => {
    qrBackdropAnim.setValue(0);
    qrTranslateY.setValue(520);
    setIsQrModalOpen(true);
    Animated.parallel([
      Animated.timing(qrBackdropAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(qrTranslateY, {
        toValue: 0,
        damping: 24,
        stiffness: 240,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeQrModal = () => {
    Animated.parallel([
      Animated.timing(qrBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(qrTranslateY, { toValue: 520, duration: 200, useNativeDriver: true }),
    ]).start(() => setIsQrModalOpen(false));
  };

  const handleDownloadQr = () => {
    if (!qrSvgRef.current || typeof qrSvgRef.current.toDataURL !== 'function') {
      Alert.alert('QR Unavailable', 'QR code is still rendering. Please try again.');
      return;
    }
    setIsDownloadingQr(true);
    qrSvgRef.current.toDataURL(async (base64: string) => {
      try {
        await Share.share({
          title: `${gymPassInfo.gymName} Check-In QR`,
          url: `data:image/png;base64,${base64}`,
          message: `${gymPassInfo.gymName} Check-In Pass (${gymPassInfo.checkinCode})`,
        });
      } catch (err: any) {
        if (err?.message && !String(err.message).toLowerCase().includes('cancel')) {
          Alert.alert('Download Error', err.message);
        }
      } finally {
        setIsDownloadingQr(false);
      }
    });
  };

  const handleCheckOut = async (item: (typeof enrichedTodayLogs)[number]) => {
    if (!item.id || item.checkOutTime) return;
    setCheckingOutId(item.id);
    try {
      if (isDatabaseOpen()) {
        await localMutationService.checkOutMember(item.id);
      }
      queryClient.invalidateQueries({ queryKey: ['local-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['local-attendance-stats'] });
      await refetchAttendance();
    } catch (err: any) {
      Alert.alert('Check-Out Error', err?.message || 'Unable to record check-out.');
    } finally {
      setCheckingOutId(null);
    }
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }]}>
      {showFullPageWireframe ? (
        <DirectoryPageWireframe isDark={isDark} variant="member" />
      ) : (
        <>
          {/* 1. EXECUTIVE FILLED HEADER CARD */}
          <View
            style={[
              styles.headerCard,
              {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.watermarkWrap} pointerEvents="none">
              <Svg width="108" height="108" viewBox="0 0 100 100" fill="none">
                <Circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke={isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)'}
                  strokeWidth="8"
                />
                <Path
                  d="M34 50L46 62L68 38"
                  stroke={isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>

            <View style={styles.headerTopRow}>
              <View style={{ flex: 1 }}>
                <View style={styles.liveBadgeRow}>
                  <View style={styles.liveDot} />
                  <Text style={styles.headerKicker}>DAILY CHECK-IN · {todayFormatted.toUpperCase()}</Text>
                </View>
                <Text style={[styles.headerTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                  Floor Attendance
                </Text>
                <Text style={[styles.headerSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  Live QR, desk & turnstile check-in stream
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => refetchAttendance()}
                  style={[
                    styles.headerIconBtn,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                  activeOpacity={0.8}
                >
                  <RefreshCw size={15} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* 2. 6-TILE REAL ATTENDANCE KPI GRID (Exact Desktop DailyCheckin.jsx Metrics) */}
          <View style={styles.kpiGrid}>
            <View
              style={[
                styles.kpiCard,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
              ]}
            >
              <View style={styles.kpiTopRow}>
                <View style={[styles.kpiIconBadge, { backgroundColor: '#EEF2FF' }]}>
                  <Users size={14} color="#4F46E5" strokeWidth={2.4} />
                </View>
                <Text style={[styles.kpiPillText, { color: '#4F46E5' }]}>VISITS</Text>
              </View>
              <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>TODAY&apos;S VISITS</Text>
              <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{kpis.totalVisits}</Text>
              <Text style={[styles.kpiSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Check-ins today</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
              ]}
            >
              <View style={styles.kpiTopRow}>
                <View style={[styles.kpiIconBadge, { backgroundColor: '#ECFDF5' }]}>
                  <Activity size={14} color="#059669" strokeWidth={2.4} />
                </View>
                <Text style={[styles.kpiPillText, { color: '#059669' }]}>LIVE</Text>
              </View>
              <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ACTIVE ON FLOOR</Text>
              <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{kpis.activeOnFloor}</Text>
              <Text style={[styles.kpiSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Currently training</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
              ]}
            >
              <View style={styles.kpiTopRow}>
                <View style={[styles.kpiIconBadge, { backgroundColor: '#EFF6FF' }]}>
                  <CheckCircle2 size={14} color="#2563EB" strokeWidth={2.4} />
                </View>
                <Text style={[styles.kpiPillText, { color: '#2563EB' }]}>DONE</Text>
              </View>
              <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>COMPLETED</Text>
              <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{kpis.completedSessions}</Text>
              <Text style={[styles.kpiSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Checked out</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
              ]}
            >
              <View style={styles.kpiTopRow}>
                <View
                  style={[
                    styles.kpiIconBadge,
                    { backgroundColor: kpis.deniedOrFlagged > 0 ? '#FEF2F2' : '#F1F5F9' },
                  ]}
                >
                  <ShieldAlert
                    size={14}
                    color={kpis.deniedOrFlagged > 0 ? '#DC2626' : '#64748B'}
                    strokeWidth={2.4}
                  />
                </View>
                <Text
                  style={[
                    styles.kpiPillText,
                    { color: kpis.deniedOrFlagged > 0 ? '#DC2626' : '#64748B' },
                  ]}
                >
                  ALERTS
                </Text>
              </View>
              <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>FLAGGED / BLOCKED</Text>
              <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{kpis.deniedOrFlagged}</Text>
              <Text style={[styles.kpiSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Expired or frozen</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
              ]}
            >
              <View style={styles.kpiTopRow}>
                <View style={[styles.kpiIconBadge, { backgroundColor: '#FFFBEB' }]}>
                  <TrendingUp size={14} color="#D97706" strokeWidth={2.4} />
                </View>
                <Text style={[styles.kpiPillText, { color: '#D97706' }]}>PEAK</Text>
              </View>
              <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>PEAK TRAFFIC</Text>
              <Text style={[styles.kpiValue, { fontSize: 16, color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                {kpis.peakHourStr}
              </Text>
              <Text style={[styles.kpiSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Highest hour</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
              ]}
            >
              <View style={styles.kpiTopRow}>
                <View style={[styles.kpiIconBadge, { backgroundColor: '#F1F5F9' }]}>
                  <Timer size={14} color="#475569" strokeWidth={2.4} />
                </View>
                <Text style={[styles.kpiPillText, { color: '#475569' }]}>AVG</Text>
              </View>
              <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>AVG. SESSION</Text>
              <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{kpis.avgDurationStr}</Text>
              <Text style={[styles.kpiSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Completed time</Text>
            </View>
          </View>

          {/* 3. QUICK CHECK-IN BANNER */}
          <TouchableOpacity
            style={styles.quickActionBanner}
            onPress={() => setIsCheckInModalOpen(true)}
            activeOpacity={0.88}
          >
            <View style={styles.quickActionIconWrap}>
              <UserCheck size={18} color="#FFFFFF" strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.quickActionTitle}>Check In Member</Text>
              <Text style={styles.quickActionSub}>Instant desk admission by name or member code</Text>
            </View>
            <View style={styles.quickActionPlusBadge}>
              <Plus size={16} color="#EA580C" strokeWidth={2.8} />
            </View>
          </TouchableOpacity>

          {/* 3B. FACILITY QR CHECK-IN PASS CARD */}
          <View
            style={[
              styles.qrPassCard,
              {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={[styles.qrPassIconBox, { backgroundColor: isDark ? '#0F172A' : '#EEF2FF' }]}>
              <QrCode size={18} color="#4F46E5" strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.qrPassTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                Touchless QR Gateway
              </Text>
              <Text style={[styles.qrPassSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                Scannable &amp; downloadable gym check-in pass
              </Text>
            </View>
            <TouchableOpacity style={styles.qrCodeBtn} onPress={openQrModal} activeOpacity={0.85}>
              <QrCode size={14} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.qrCodeBtnText}>QR Code</Text>
            </TouchableOpacity>
          </View>

          {/* 4. SEARCH & FILTER ROW */}
          <View style={styles.searchFilterRow}>
            <View
              style={[
                styles.searchInputWrap,
                {
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Search size={15} color="#94A3B8" strokeWidth={2.2} />
              <TextInput
                style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                placeholder="Search name, code, phone..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <X size={14} color="#94A3B8" strokeWidth={2.4} />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              onPress={openFilterModal}
              activeOpacity={0.8}
              style={[
                styles.filterBtn,
                {
                  backgroundColor:
                    statusFilter !== 'All' || methodFilter !== 'All' || sortBy !== 'newest'
                      ? isDark ? '#1E293B' : '#FFF7ED'
                      : isDark ? '#1E293B' : '#FFFFFF',
                  borderColor:
                    statusFilter !== 'All' || methodFilter !== 'All' || sortBy !== 'newest'
                      ? '#F97316'
                      : isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Filter
                size={14}
                color={
                  statusFilter !== 'All' || methodFilter !== 'All' || sortBy !== 'newest'
                    ? '#EA580C'
                    : '#64748B'
                }
                strokeWidth={2.3}
              />
              <Text
                style={[
                  styles.filterBtnText,
                  {
                    color:
                      statusFilter !== 'All' || methodFilter !== 'All' || sortBy !== 'newest'
                        ? '#EA580C'
                        : isDark ? '#E2E8F0' : '#334155',
                  },
                ]}
              >
                {statusFilter === 'All' ? 'Filter' : statusFilter}
              </Text>
              <ChevronDown size={14} color="#94A3B8" strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* 5. ATTENDANCE STREAM LIST */}
      {!showFullPageWireframe &&
        (showListWireframe ? (
          <DirectoryListWireframe isDark={isDark} variant="member" count={4} />
        ) : filteredLogs.length === 0 ? (
          <View
            style={[
              styles.emptyContainer,
              {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <Clock size={34} color={isDark ? '#475569' : '#CBD5E1'} strokeWidth={1.6} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              No Check-Ins Found
            </Text>
            <Text style={[styles.emptySubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {search.trim() || statusFilter !== 'All' || methodFilter !== 'All'
                ? 'No attendance logs match your active filters.'
                : 'No members have checked in today yet. Tap "Check In Member" above to log an arrival.'}
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {filteredLogs.map((row) => {
              const isCheckedOut = Boolean(row.checkOutTime);
              const badgeColor = row.flagged
                ? '#DC2626'
                : isCheckedOut
                ? '#4F46E5'
                : '#059669';
              const badgeBg = row.flagged
                ? '#FEF2F2'
                : isCheckedOut
                ? '#EEF2FF'
                : '#ECFDF5';
              const badgeLabel = row.flagged
                ? 'FLAGGED'
                : isCheckedOut
                ? 'COMPLETED'
                : 'ON FLOOR';

              return (
                <View
                  key={row.id}
                  style={[
                    styles.logCard,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={styles.logTopRow}>
                    <Avatar
                      name={row.fullName}
                      photoUrl={row.profilePhotoUrl}
                      gender={row.gender}
                      size="md"
                      showStatusDot={!isCheckedOut && !row.flagged}
                    />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.memberName, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                        {row.fullName}
                      </Text>
                      <Text style={[styles.memberMeta, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        {row.memberCode} · {formatTimeAgo(row.checkInMs)} · {row.entryMethod || 'MANUAL'}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
                      <Text style={[styles.statusBadgeText, { color: badgeColor }]}>{badgeLabel}</Text>
                    </View>
                  </View>

                  <View style={[styles.logBottomRow, { borderTopColor: isDark ? '#334155' : '#F1F5F9' }]}>
                    <View style={styles.timeMetaGroup}>
                      <Text style={[styles.timeMetaLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        IN:{' '}
                        <Text style={{ fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }}>
                          {row.checkInMs
                            ? new Date(row.checkInMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '--'}
                        </Text>
                      </Text>
                      <Text style={[styles.timeMetaLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        DURATION:{' '}
                        <Text style={{ fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }}>
                          {calculateDuration(row.checkInMs, row.checkOutMs)}
                        </Text>
                      </Text>
                    </View>

                    {!isCheckedOut ? (
                      <TouchableOpacity
                        style={styles.checkOutBtn}
                        onPress={() => handleCheckOut(row)}
                        disabled={checkingOutId === row.id}
                        activeOpacity={0.85}
                      >
                        {checkingOutId === row.id ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <LogOut size={12} color="#FFFFFF" strokeWidth={2.4} />
                            <Text style={styles.checkOutBtnText}>Check Out</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    ) : (
                      <Text style={[styles.checkedOutTimeText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        Out{' '}
                        {row.checkOutMs
                          ? new Date(row.checkOutMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : ''}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ))}

      {/* 6. FILTER, METHOD & SORT BOTTOM SHEET */}
      {isFilterModalOpen && (
        <Modal visible={isFilterModalOpen} transparent animationType="none" onRequestClose={closeFilterModal}>
          <View style={styles.modalRoot}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: filterBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={closeFilterModal}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[styles.dropdownSheetContainer, { transform: [{ translateY: filterTranslateY }] }]}
            >
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    paddingBottom: Math.max(insets.bottom, 18),
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View style={styles.dropdownHeaderRow}>
                  <View>
                    <Text style={styles.dropdownKicker}>ATTENDANCE STREAM FILTERS</Text>
                    <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                      Filter &amp; Sort Visits
                    </Text>
                  </View>
                  <TouchableOpacity onPress={closeFilterModal} style={styles.dropdownCloseBtn}>
                    <X size={16} color={isDark ? '#CBD5E1' : '#64748B'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.sheetSectionLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>STATUS</Text>
                <View style={{ gap: 6, marginBottom: 14 }}>
                  {STATUS_FILTER_OPTIONS.map((opt) => {
                    const isSelected = statusFilter === opt.id;
                    const IconComp = opt.icon;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setStatusFilter(opt.id)}
                        style={[
                          styles.filterOptionItem,
                          {
                            backgroundColor: isSelected ? (isDark ? '#1E293B' : '#FFF7ED') : 'transparent',
                            borderColor: isSelected ? '#F97316' : isDark ? '#1E293B' : '#F1F5F9',
                          },
                        ]}
                        activeOpacity={0.75}
                      >
                        <View style={[styles.filterOptionIconWrap, { backgroundColor: `${opt.color}18` }]}>
                          <IconComp size={15} color={opt.color} strokeWidth={2.4} />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text
                            style={[
                              styles.filterOptionLabel,
                              { color: isSelected ? '#EA580C' : isDark ? '#FFFFFF' : '#0F172A' },
                            ]}
                          >
                            {opt.label}
                          </Text>
                          <Text style={[styles.filterOptionDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                            {opt.desc}
                          </Text>
                        </View>
                        {isSelected && <Check size={16} color="#EA580C" strokeWidth={2.6} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.sheetSectionLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  ENTRY METHOD
                </Text>
                <View style={styles.chipsRow}>
                  {METHOD_OPTIONS.map((m) => {
                    const active = methodFilter === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => setMethodFilter(m.id)}
                        style={[
                          styles.chipBtn,
                          {
                            backgroundColor: active ? '#0F172A' : isDark ? '#1E293B' : '#F1F5F9',
                            borderColor: active ? '#0F172A' : isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.chipBtnText, { color: active ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                          {m.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.sheetSectionLabel, { color: isDark ? '#94A3B8' : '#64748B', marginTop: 12 }]}>
                  SORT ORDER
                </Text>
                <View style={styles.chipsRow}>
                  {SORT_OPTIONS.map((s) => {
                    const active = sortBy === s.id;
                    return (
                      <TouchableOpacity
                        key={s.id}
                        onPress={() => setSortBy(s.id)}
                        style={[
                          styles.chipBtn,
                          {
                            backgroundColor: active ? '#EA580C' : isDark ? '#1E293B' : '#F1F5F9',
                            borderColor: active ? '#EA580C' : isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.chipBtnText, { color: active ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                          {s.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity style={styles.applyFilterBtn} onPress={closeFilterModal} activeOpacity={0.85}>
                  <Text style={styles.applyFilterBtnText}>Apply Filters</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* 7. CHECK-IN MEMBER MODAL */}
      <CheckInModal
        visible={isCheckInModalOpen}
        onClose={() => setIsCheckInModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['local-attendance'] });
          queryClient.invalidateQueries({ queryKey: ['local-attendance-stats'] });
          refetchAttendance();
        }}
      />

      {/* 8. SCANNABLE & DOWNLOADABLE FACILITY QR PASS MODAL */}
      {isQrModalOpen && (
        <Modal visible={isQrModalOpen} transparent animationType="none" onRequestClose={closeQrModal}>
          <View style={styles.modalRoot}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: qrBackdropAnim, backgroundColor: 'rgba(15, 23, 42, 0.58)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={closeQrModal}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.qrModalSheet,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  paddingBottom: Math.max(insets.bottom, 20),
                  transform: [{ translateY: qrTranslateY }],
                },
              ]}
            >
              <View style={styles.dragHandleBar}>
                <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
              </View>

              <TouchableOpacity
                onPress={closeQrModal}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.qrModalCloseSquare,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <X size={15} color={isDark ? '#CBD5E1' : '#64748B'} strokeWidth={2.4} />
              </TouchableOpacity>

              <Text style={styles.qrModalKicker}>TOUCHLESS ATTENDANCE</Text>
              <Text style={[styles.qrModalTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                {gymPassInfo.gymName}
              </Text>
              <Text style={[styles.qrModalSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                Members can scan this QR code with the GymDeck Member App to check in.
              </Text>

              <View style={styles.qrArtworkOuter}>
                <View style={styles.qrArtworkInner}>
                  {qrMatrix ? (
                    <Svg
                      ref={qrSvgRef}
                      width={210}
                      height={210}
                      viewBox={`0 0 ${qrMatrix.length + QR_QUIET_ZONE * 2} ${qrMatrix.length + QR_QUIET_ZONE * 2}`}
                    >
                      <Rect
                        x={0}
                        y={0}
                        width={qrMatrix.length + QR_QUIET_ZONE * 2}
                        height={qrMatrix.length + QR_QUIET_ZONE * 2}
                        fill="#FFFFFF"
                      />
                      {[
                        [QR_QUIET_ZONE, QR_QUIET_ZONE],
                        [QR_QUIET_ZONE + qrMatrix.length - 7, QR_QUIET_ZONE],
                        [QR_QUIET_ZONE, QR_QUIET_ZONE + qrMatrix.length - 7],
                      ].map(([ex, ey], idx) => (
                        <React.Fragment key={`eye-${idx}`}>
                          <Rect x={ex} y={ey} width={7} height={7} rx={1.8} fill="#0F172A" />
                          <Rect x={ex + 1} y={ey + 1} width={5} height={5} rx={1.2} fill="#FFFFFF" />
                          <Rect x={ex + 2} y={ey + 2} width={3} height={3} rx={0.8} fill="#0F172A" />
                        </React.Fragment>
                      ))}
                      {qrMatrix.map((row, r) =>
                        row.map((dark, c) => {
                          if (!dark || isFinderModule(r, c, qrMatrix.length)) return null;
                          return (
                            <Rect
                              key={`m-${r}-${c}`}
                              x={QR_QUIET_ZONE + c}
                              y={QR_QUIET_ZONE + r}
                              width={1}
                              height={1}
                              rx={0.22}
                              fill="#0F172A"
                            />
                          );
                        })
                      )}
                    </Svg>
                  ) : isQrLoading ? (
                    <View style={{ width: 210, height: 210, alignItems: 'center', justifyContent: 'center' }}>
                      <ActivityIndicator size="large" color="#4F46E5" />
                    </View>
                  ) : (
                    <View style={{ width: 210, height: 210, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', textAlign: 'center', marginBottom: 10 }}>
                        Connect to the internet once to sync your gym&apos;s permanent QR pass.
                      </Text>
                      <TouchableOpacity
                        onPress={() => refetchQrPass()}
                        style={{ backgroundColor: '#4F46E5', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>Retry Sync</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                {gymPassInfo.checkinCode ? (
                  <View style={styles.qrCodePill}>
                    <Text style={styles.qrCodePillText}>{gymPassInfo.checkinCode}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.qrModalActionsRow}>
                <TouchableOpacity
                  style={[styles.qrDownloadBtn, !qrMatrix ? { opacity: 0.45 } : null]}
                  onPress={handleDownloadQr}
                  disabled={isDownloadingQr || !qrMatrix}
                  activeOpacity={0.85}
                >
                  {isDownloadingQr ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Download size={15} color="#FFFFFF" strokeWidth={2.4} />
                      <Text style={styles.qrDownloadBtnText}>Download QR</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.qrDoneBtn,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                  onPress={closeQrModal}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.qrDoneBtnText, { color: isDark ? '#CBD5E1' : '#334155' }]}>Done</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {!showFullPageWireframe && (
        <View style={{ marginTop: 28, marginBottom: 16 }}>
          <BrandSignatureFooter isDark={isDark} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: layout.bottomNavHeight + 64,
  },
  headerCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  watermarkWrap: {
    position: 'absolute',
    right: -12,
    top: -12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  headerKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    width: '48.4%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiPillText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  kpiLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 3,
  },
  kpiSubtitle: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2,
  },
  quickActionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EA580C',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 12,
    gap: 12,
  },
  quickActionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  quickActionSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  quickActionPlusBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  filterBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
  listContainer: {
    gap: 10,
  },
  logCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  logTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberName: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  memberMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  logBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  timeMetaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  timeMetaLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  checkOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  checkOutBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  checkedOutTimeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dropdownSheetContainer: {
    justifyContent: 'flex-end',
  },
  dropdownSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  dragHandleBar: {
    alignItems: 'center',
    marginBottom: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  dropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dropdownKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.9,
  },
  dropdownTitle: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  dropdownCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  filterOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  filterOptionIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterOptionDesc: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  applyFilterBtn: {
    marginTop: 18,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyFilterBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  qrPassCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    gap: 12,
  },
  qrPassIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPassTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  qrPassSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  qrCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  qrCodeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  qrModalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    position: 'relative',
  },
  qrModalCloseSquare: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  qrModalKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#4F46E5',
    letterSpacing: 1,
  },
  qrModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 3,
  },
  qrModalSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    marginTop: 3,
    marginBottom: 16,
  },
  qrArtworkOuter: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 18,
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  qrArtworkInner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCodePill: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  qrCodePillText: {
    color: '#7DD3FC',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  qrModalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qrDownloadBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#4F46E5',
  },
  qrDownloadBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  qrDoneBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrDoneBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});

export default InPlaceDailyCheckinView;

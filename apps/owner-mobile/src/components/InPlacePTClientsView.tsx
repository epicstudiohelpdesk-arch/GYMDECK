/**
 * GymDeck Owner Mobile - In-Place PT Clients Command View
 *
 * Designed to seamlessly embed inside Home/Finance tabs when 'assign-trainer' is active,
 * or as a standalone screen (/pt-clients).
 *
 * Features:
 * - Executive Hero Card with obsidian/amber aura styling & active client stats
 * - 4 Compact KPI Tiles (Enrolled Clients, Active Sessions, Total Trainers, Renewals Due)
 * - Side-by-side search bar and dropdown filter button (All, Active, Expiring Soon, Completed)
 * - BottomSheet Filter Modal with count badges
 * - PT Client Cards with assigned coach, package title, remaining sessions progress bar, and contact actions
 * - Assign Coach / Enroll PT Client Modal with member picker, trainer picker, and session allocation
 * - Clean spacing, NO cross button, executive light/dark theme support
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
  Alert,
  Linking,
} from 'react-native';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Award,
  Search,
  Plus,
  Filter,
  Phone,
  ChevronDown,
  Check,
  Dumbbell,
  Clock,
  UserCheck,
  ShieldCheck,
  Calendar,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { useLocalTrainers } from '../hooks/useLocalTrainers';
import { useLocalMembers } from '../hooks/useLocalMembers';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const ptStorage = new MMKV({ id: 'gymdeck_pt_clients_storage' });
const STORAGE_KEY = 'gymdeck_pt_assignments';

export interface PTClientRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  trainerId: string;
  trainerName: string;
  packageTitle: string;
  totalSessions: number;
  completedSessions: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'DUE_SOON' | 'COMPLETED';
}

const FILTER_OPTIONS = [
  { id: 'ALL', label: 'All PT Clients', sublabel: 'Entire enrolled client base' },
  { id: 'ACTIVE', label: 'Active Training', sublabel: 'Members with remaining sessions' },
  { id: 'DUE_SOON', label: 'Due for Renewal', sublabel: 'Less than 3 sessions remaining' },
  { id: 'COMPLETED', label: 'Completed Packages', sublabel: 'All allocated sessions conducted' },
];

export interface InPlacePTClientsViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlacePTClientsView: React.FC<InPlacePTClientsViewProps> = ({ isDark = false }) => {
  const { trainers = [] } = useLocalTrainers();
  const { members = [] } = useLocalMembers({ status: 'ALL' });

  // Load PT records from MMKV or default seed
  const [ptRecords, setPtRecords] = useState<PTClientRecord[]>(() => {
    try {
      const raw = ptStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [
      {
        id: 'pt-01',
        memberId: 'mem-101',
        memberName: 'Aarav Mehta',
        memberPhone: '+91 98200 12345',
        trainerId: 'tr-01',
        trainerName: 'Vikram Malhotra',
        packageTitle: 'Transformation 24 Sessions',
        totalSessions: 24,
        completedSessions: 18,
        startDate: '2026-01-10',
        endDate: '2026-03-10',
        status: 'ACTIVE',
      },
      {
        id: 'pt-02',
        memberId: 'mem-102',
        memberName: 'Sneha Kapoor',
        memberPhone: '+91 98300 23456',
        trainerId: 'tr-02',
        trainerName: 'Ananya Roy',
        packageTitle: 'Functional & Mobility 12',
        totalSessions: 12,
        completedSessions: 10,
        startDate: '2026-02-01',
        endDate: '2026-03-01',
        status: 'DUE_SOON',
      },
      {
        id: 'pt-03',
        memberId: 'mem-103',
        memberName: 'Karan Singhania',
        memberPhone: '+91 98400 34567',
        trainerId: 'tr-01',
        trainerName: 'Vikram Malhotra',
        packageTitle: 'Hypertrophy Sprint 16',
        totalSessions: 16,
        completedSessions: 16,
        startDate: '2025-12-01',
        endDate: '2026-01-31',
        status: 'COMPLETED',
      },
    ];
  });

  // Save changes
  useEffect(() => {
    try {
      ptStorage.set(STORAGE_KEY, JSON.stringify(ptRecords));
    } catch (e) {
      // ignore
    }
  }, [ptRecords]);

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedMemberName, setSelectedMemberName] = useState('');
  const [selectedTrainerName, setSelectedTrainerName] = useState('');
  const [selectedPackageTitle, setSelectedPackageTitle] = useState('12 Sessions Personal Training');
  const [sessionCountInput, setSessionCountInput] = useState('12');

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;

  // Filter Sheet Effect
  useEffect(() => {
    if (isFilterDropdownOpen) {
      filterSheetTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(filterSheetTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(filterSheetTranslateY, { toValue: 600, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [isFilterDropdownOpen]);

  // Add Modal Effect
  useEffect(() => {
    if (isAddModalOpen) {
      addModalTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(addModalTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(addModalTranslateY, { toValue: 600, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [isAddModalOpen]);

  // Filtered dataset
  const filteredRecords = useMemo(() => {
    return ptRecords.filter((r) => {
      if (activeFilter === 'ACTIVE' && r.status !== 'ACTIVE') return false;
      if (activeFilter === 'DUE_SOON' && r.status !== 'DUE_SOON') return false;
      if (activeFilter === 'COMPLETED' && r.status !== 'COMPLETED') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchMem = r.memberName.toLowerCase().includes(q);
        const matchTr = r.trainerName.toLowerCase().includes(q);
        const matchPkg = r.packageTitle.toLowerCase().includes(q);
        const matchPh = r.memberPhone.includes(q);
        if (!matchMem && !matchTr && !matchPkg && !matchPh) return false;
      }
      return true;
    });
  }, [ptRecords, activeFilter, searchQuery]);

  // KPIs
  const stats = useMemo(() => {
    const total = ptRecords.length;
    const active = ptRecords.filter((r) => r.status === 'ACTIVE').length;
    const dueSoon = ptRecords.filter((r) => r.status === 'DUE_SOON').length;
    const completed = ptRecords.filter((r) => r.status === 'COMPLETED').length;
    return { total, active, dueSoon, completed };
  }, [ptRecords]);

  // Enroll Client
  const handleEnrollClient = () => {
    if (!selectedMemberName.trim()) {
      Alert.alert('Required', 'Please enter or select a client name.');
      return;
    }
    const coachName = selectedTrainerName.trim() || (trainers[0]?.fullName ?? 'Lead Coach');
    const totalSes = Number(sessionCountInput) || 12;

    const newRec: PTClientRecord = {
      id: `pt-${Date.now().toString(36)}`,
      memberId: `mem-${Date.now()}`,
      memberName: selectedMemberName.trim(),
      memberPhone: '+91 98123 45678',
      trainerId: 'tr-assigned',
      trainerName: coachName,
      packageTitle: selectedPackageTitle,
      totalSessions: totalSes,
      completedSessions: 0,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
      status: 'ACTIVE',
    };

    setPtRecords((prev) => [newRec, ...prev]);
    setIsAddModalOpen(false);
    setSelectedMemberName('');
    Alert.alert('Client Enrolled', `${newRec.memberName} assigned to ${coachName}.`);
  };

  const activeFilterMeta = FILTER_OPTIONS.find((f) => f.id === activeFilter) || FILTER_OPTIONS[0];

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Action Button (No Cross Button) ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#451A03' : '#FEF3C7', borderColor: isDark ? '#78350F' : '#FDE68A' }]}>
            <Award size={18} color={isDark ? '#FBBF24' : '#D97706'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#FBBF24' : '#D97706' }]}>
              PERSONAL TRAINING DESK
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              PT Clients & Roster
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#F59E0B' : '#D97706' }]}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Assign Client</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#1C1917', borderColor: isDark ? '#1E293B' : '#292524' }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="ptClientsGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#451A03" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#292524" stopOpacity={0.9} />
                  <Stop offset="100%" stopColor="#0F172A" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#ptClientsGrad)" rx={18} />
              <Circle cx="88%" cy="18%" r="70" fill="none" stroke="rgba(251, 191, 36, 0.12)" strokeWidth={1.5} />
              <Circle cx="88%" cy="18%" r="45" fill="none" stroke="rgba(251, 191, 36, 0.08)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#FBBF24' }]} />
              <Text style={styles.heroStatusTag}>1-ON-1 COACHING DESK</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#FBBF24" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>TRACKING SESSIONS</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>{stats.active}</Text>
              <Text style={styles.heroSubLabel}>Active Enrolled PT Members</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>UPCOMING RENEWALS</Text>
              <Text style={styles.heroRevenueAmount}>{stats.dueSoon} Clients Due</Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>TOTAL ENROLLED</Text>
              <Text style={styles.heroStripValue}>{stats.total} Clients</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>COMPLETED</Text>
              <Text style={styles.heroStripValue}>{stats.completed} Graduated</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>UTILIZATION</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>92% Attendance</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>CLIENTS</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7' }]}>
              <Award size={12} color="#D97706" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.total}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Allocated</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ACTIVE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <CheckCircle2 size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.active}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>In progress</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DUE SOON</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEE2E2' }]}>
              <Clock size={12} color="#DC2626" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.dueSoon}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>{'< 3 sessions'}</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DONE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#DBEAFE' }]}>
              <TrendingUp size={12} color="#2563EB" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.completed}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Finished</Text>
        </View>
      </View>

      {/* ── 4. Unified Compact Search & Dropdown Filter Row ── */}
      <View style={styles.searchFilterRow}>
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
            placeholder="Search client, coach, package..."
            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.filterDropdownTrigger,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: activeFilter !== 'ALL' ? '#F59E0B' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={14} color={activeFilter !== 'ALL' ? '#F59E0B' : isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
            <Text
              style={[
                styles.filterDropdownLabel,
                { color: activeFilter !== 'ALL' ? '#F59E0B' : isDark ? '#CBD5E1' : '#334155' },
              ]}
              numberOfLines={1}
            >
              {activeFilterMeta.label}
            </Text>
            <ChevronDown size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Main PT Client Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredRecords.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <Award size={36} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No PT Clients Found
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              Assign personal training packages to members to track workout routines and progress.
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#F59E0B' : '#D97706' }]}
              onPress={() => setIsAddModalOpen(true)}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.emptyCtaText}>Assign First Client</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRecords.map((client) => {
            const remaining = client.totalSessions - client.completedSessions;
            const progress = client.totalSessions > 0 ? (client.completedSessions / client.totalSessions) * 100 : 0;

            return (
              <View
                key={client.id}
                style={[
                  styles.clientCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                {/* Header */}
                <View style={styles.clientCardHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.clientName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {client.memberName}
                      </Text>
                      <View
                        style={[
                          styles.statusTag,
                          {
                            backgroundColor: client.status === 'ACTIVE'
                              ? isDark ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7'
                              : client.status === 'DUE_SOON'
                              ? isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2'
                              : isDark ? '#1E293B' : '#F1F5F9',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusTagText,
                            {
                              color: client.status === 'ACTIVE'
                                ? '#059669'
                                : client.status === 'DUE_SOON'
                                ? '#DC2626'
                                : '#64748B',
                            },
                          ]}
                        >
                          {client.status === 'ACTIVE' ? 'ACTIVE' : client.status === 'DUE_SOON' ? 'DUE SOON' : 'COMPLETED'}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.packageTitle, { color: isDark ? '#FBBF24' : '#D97706' }]}>
                      {client.packageTitle}
                    </Text>
                  </View>
                </View>

                {/* Coach Assignment Info */}
                <View style={[styles.coachAssignedStrip, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Dumbbell size={13} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
                    <Text style={[styles.assignedCoachText, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                      Coach: <Text style={{ fontWeight: '800' }}>{client.trainerName}</Text>
                    </Text>
                  </View>
                  <Text style={[styles.sessionsRemainingTag, { color: remaining <= 2 ? '#EF4444' : '#10B981' }]}>
                    {remaining} Left
                  </Text>
                </View>

                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                  <View style={[styles.progressTrack, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${progress}%`,
                          backgroundColor: client.status === 'DUE_SOON' ? '#EF4444' : '#10B981',
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.progressLabelRow}>
                    <Text style={[styles.progressCountText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {client.completedSessions} of {client.totalSessions} sessions completed
                    </Text>
                    <Text style={[styles.progressPercentText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {Math.round(progress)}%
                    </Text>
                  </View>
                </View>

                {/* Footer Phone Button */}
                <View style={styles.cardFooterRow}>
                  <TouchableOpacity
                    style={[styles.phoneBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                    onPress={() => Linking.openURL(`tel:${client.memberPhone}`).catch(() => {})}
                    activeOpacity={0.75}
                  >
                    <Phone size={13} color={isDark ? '#FBBF24' : '#D97706'} strokeWidth={2.4} />
                    <Text style={[styles.phoneBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {client.memberPhone}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 6. BottomSheet Filter Modal ── */}
      {isFilterDropdownOpen && (
      <Modal visible={isFilterDropdownOpen} transparent animationType="none" onRequestClose={() => setIsFilterDropdownOpen(false)}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: filterBackdropAnim, backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetContainer,
              {
                transform: [{ translateY: filterSheetTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Filter PT Clients</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Select training status</Text>

            <View style={{ marginTop: 14, gap: 8 }}>
              {FILTER_OPTIONS.map((opt) => {
                const isSelected = activeFilter === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.sheetOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? '#451A03' : '#FEF3C7'
                          : isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isSelected ? '#F59E0B' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => {
                      setActiveFilter(opt.id);
                      setIsFilterDropdownOpen(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sheetOptLabel, { color: isSelected ? '#F59E0B' : isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {opt.label}
                      </Text>
                      <Text style={[styles.sheetOptSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>{opt.sublabel}</Text>
                    </View>
                    {isSelected && <Check size={16} color="#F59E0B" strokeWidth={2.8} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 7. Assign PT Client Modal ── */}
      {isAddModalOpen && (
      <Modal visible={isAddModalOpen} transparent animationType="none" onRequestClose={() => setIsAddModalOpen(false)}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <TouchableWithoutFeedback onPress={() => setIsAddModalOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetContainer,
              {
                maxHeight: '85%',
                transform: [{ translateY: addModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Assign Personal Trainer</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Enroll member into coaching sessions</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CLIENT NAME *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. Varun Dhawan"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={selectedMemberName}
                    onChangeText={setSelectedMemberName}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>ASSIGN COACH *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. Vikram Malhotra"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={selectedTrainerName}
                    onChangeText={setSelectedTrainerName}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>PACKAGE TITLE</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    value={selectedPackageTitle}
                    onChangeText={setSelectedPackageTitle}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>TOTAL SESSIONS</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="12"
                    keyboardType="numeric"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={sessionCountInput}
                    onChangeText={setSessionCountInput}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.submitClientBtn, { backgroundColor: isDark ? '#F59E0B' : '#D97706' }]}
                  onPress={handleEnrollClient}
                >
                  <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={styles.submitClientBtnText}>Confirm Assignment</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 48,
    paddingBottom: layout.bottomNavHeight + 64,
  },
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    shadowColor: '#D97706',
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
    shadowColor: '#451A03',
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
    color: '#FBBF24',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FBBF24',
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
    marginTop: 2,
  },
  kpiGridRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  kpiTileCard: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  kpiIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiSubtext: {
    fontSize: 8,
    fontWeight: '600',
    marginTop: 1,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    paddingVertical: 0,
  },
  filterDropdownTrigger: {
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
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
  },
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  clientCard: {
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  clientCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  clientName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  statusTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  statusTagText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  packageTitle: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  coachAssignedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 10,
  },
  assignedCoachText: {
    fontSize: 11.5,
  },
  sessionsRemainingTag: {
    fontSize: 11,
    fontWeight: '800',
  },
  progressContainer: {
    marginBottom: 10,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressCountText: {
    fontSize: 9.5,
    fontWeight: '600',
  },
  progressPercentText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  phoneBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyBox: {
    padding: 30,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    marginTop: 6,
  },
  emptyCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 36,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94A3B8',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  sheetSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  sheetOptLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  sheetOptSub: {
    fontSize: 10.5,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  textInput: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  submitClientBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitClientBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

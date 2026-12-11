/**
 * GymDeck Owner Mobile - In-Place PT Clients Command View
 *
 * Clean, modern, bold, non-clumsy executive layout with zero mock data.
 * Uses real trainers and members from local SQLite + MMKV persistence.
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
  CheckCircle2,
  X,
  Trash2,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { useLocalTrainers } from '../hooks/useLocalTrainers';
import { useLocalMembers } from '../hooks/useLocalMembers';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const ptStorage = new MMKV({ id: 'gymdeck_pt_clients_storage' });
const STORAGE_KEY = 'gymdeck_pt_assignments';
const LEGACY_MOCK_PT_IDS = new Set(['pt-01', 'pt-02', 'pt-03']);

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
  { id: 'ALL', label: 'All PT Clients', sublabel: 'Entire enrolled client base', icon: Award },
  { id: 'ACTIVE', label: 'Active Training', sublabel: 'Members with remaining sessions', icon: CheckCircle2 },
  { id: 'DUE_SOON', label: 'Due for Renewal', sublabel: 'Less than 3 sessions remaining', icon: Clock },
  { id: 'COMPLETED', label: 'Completed Packages', sublabel: 'All allocated sessions conducted', icon: Dumbbell },
];

export interface InPlacePTClientsViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlacePTClientsView: React.FC<InPlacePTClientsViewProps> = ({ isDark = false }) => {
  const { trainers = [] } = useLocalTrainers();
  const { members = [] } = useLocalMembers({ status: 'ALL' });

  // Load real PT records from MMKV (strip legacy mock seed data)
  const [ptRecords, setPtRecords] = useState<PTClientRecord[]>(() => {
    try {
      const raw = ptStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((r) => r && !LEGACY_MOCK_PT_IDS.has(r.id));
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Save changes
  useEffect(() => {
    try {
      ptStorage.set(STORAGE_KEY, JSON.stringify(ptRecords));
    } catch {
      // ignore
    }
  }, [ptRecords]);

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedMemberName, setSelectedMemberName] = useState('');
  const [selectedMemberPhone, setSelectedMemberPhone] = useState('');
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [selectedTrainerName, setSelectedTrainerName] = useState('');
  const [selectedPackageTitle, setSelectedPackageTitle] = useState('12 Sessions Personal Training');
  const [sessionCountInput, setSessionCountInput] = useState('12');

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;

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

  const stats = useMemo(() => {
    const total = ptRecords.length;
    const active = ptRecords.filter((r) => r.status === 'ACTIVE').length;
    const dueSoon = ptRecords.filter((r) => r.status === 'DUE_SOON').length;
    return { total, active, dueSoon };
  }, [ptRecords]);

  const handleEnrollClient = () => {
    if (!selectedMemberName.trim()) {
      Alert.alert('Required', 'Please enter or select a client name.');
      return;
    }
    const coachName = selectedTrainerName.trim() || trainers[0]?.fullName || 'Unassigned Coach';
    const totalSes = Math.max(1, Number(sessionCountInput) || 12);

    const newRec: PTClientRecord = {
      id: `ptc-${Date.now().toString(36)}`,
      memberId: selectedMemberId || `mem-${Date.now()}`,
      memberName: selectedMemberName.trim(),
      memberPhone: selectedMemberPhone || '',
      trainerId: selectedTrainerId || trainers[0]?.id || '',
      trainerName: coachName,
      packageTitle: selectedPackageTitle.trim() || `${totalSes} Sessions Personal Training`,
      totalSessions: totalSes,
      completedSessions: 0,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
      status: 'ACTIVE',
    };

    setPtRecords((prev) => [newRec, ...prev]);
    setIsAddModalOpen(false);
    setSelectedMemberId('');
    setSelectedMemberName('');
    setSelectedMemberPhone('');
  };

  const handleLogSession = (clientId: string) => {
    setPtRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== clientId) return rec;
        const nextCompleted = Math.min(rec.totalSessions, rec.completedSessions + 1);
        const remaining = rec.totalSessions - nextCompleted;
        const nextStatus: PTClientRecord['status'] =
          remaining <= 0 ? 'COMPLETED' : remaining <= 2 ? 'DUE_SOON' : 'ACTIVE';
        return { ...rec, completedSessions: nextCompleted, status: nextStatus };
      }),
    );
  };

  const handleDeleteRecord = (rec: PTClientRecord) => {
    Alert.alert('Remove PT Client', `Remove ${rec.memberName} from PT clients?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => setPtRecords((prev) => prev.filter((item) => item.id !== rec.id)),
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F8FAFC' }]}>
      {/* ── 1. Top Section Header Bar ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View
            style={[
              styles.iconLeadCircle,
              {
                backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <Award size={18} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              PERSONAL TRAINING DESK
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              PT Clients &amp; Roster
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.assignBtn, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
          onPress={() => setIsAddModalOpen(true)}
          activeOpacity={0.85}
        >
          <Plus size={14} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.8} />
          <Text style={[styles.assignBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
            Assign Client
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── 2. Clean 2-Column Bold KPI Row ── */}
      <View style={styles.kpiRow}>
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ACTIVE CLIENTS</Text>
            <Award size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{stats.active}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>
            {stats.total} total enrolled
          </Text>
        </View>

        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DUE FOR RENEWAL</Text>
            <Clock size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{stats.dueSoon}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>
            {'< 3 sessions remaining'}
          </Text>
        </View>
      </View>

      {/* ── 3. Search & Filter Row ── */}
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
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={14} color="#94A3B8" strokeWidth={2.4} />
            </TouchableOpacity>
          )}
        </View>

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
              {activeFilter === 'ALL' ? 'Filter' : activeFilter === 'ACTIVE' ? 'Active' : activeFilter === 'DUE_SOON' ? 'Due Soon' : 'Completed'}
            </Text>
            <ChevronDown
              size={14}
              color={activeFilter !== 'ALL' ? '#EA580C' : '#94A3B8'}
              strokeWidth={2.4}
            />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 4. PT Client Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredRecords.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <Award size={36} color={isDark ? '#475569' : '#94A3B8'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No PT Clients Enrolled
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery || activeFilter !== 'ALL'
                ? 'No PT clients match your current search or filter criteria.'
                : 'Assign personal training packages to members to track sessions and progress.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
              onPress={() => setIsAddModalOpen(true)}
              activeOpacity={0.85}
            >
              <Plus size={14} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.8} />
              <Text style={[styles.emptyCtaText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                Assign First Client
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRecords.map((client) => {
            const remaining = Math.max(0, client.totalSessions - client.completedSessions);
            const progress = client.totalSessions > 0 ? Math.min(100, (client.completedSessions / client.totalSessions) * 100) : 0;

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
                    <View style={styles.clientNameRow}>
                      <Text style={[styles.clientName, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                        {client.memberName}
                      </Text>
                      <View
                        style={[
                          styles.statusTag,
                          {
                            backgroundColor:
                              client.status === 'ACTIVE'
                                ? isDark ? 'rgba(16, 185, 129, 0.16)' : '#DCFCE7'
                                : client.status === 'DUE_SOON'
                                ? isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEE2E2'
                                : isDark ? '#1E293B' : '#F1F5F9',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusTagText,
                            {
                              color:
                                client.status === 'ACTIVE'
                                  ? '#059669'
                                  : client.status === 'DUE_SOON'
                                  ? '#DC2626'
                                  : isDark ? '#94A3B8' : '#475569',
                            },
                          ]}
                        >
                          {client.status === 'ACTIVE' ? 'ACTIVE' : client.status === 'DUE_SOON' ? 'DUE SOON' : 'COMPLETED'}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.packageTitle, { color: isDark ? '#94A3B8' : '#475569' }]} numberOfLines={1}>
                      {client.packageTitle}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleDeleteRecord(client)}
                    style={[
                      styles.deleteIconBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Trash2 size={14} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
                  </TouchableOpacity>
                </View>

                {/* Coach & Sessions Strip */}
                <View
                  style={[
                    styles.coachAssignedStrip,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#F1F5F9',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Dumbbell size={13} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                    <Text style={[styles.assignedCoachText, { color: isDark ? '#E2E8F0' : '#0F172A' }]} numberOfLines={1}>
                      Coach: <Text style={{ fontWeight: '800' }}>{client.trainerName}</Text>
                    </Text>
                  </View>
                  <Text style={[styles.sessionsRemainingTag, { color: remaining <= 2 ? '#DC2626' : '#059669' }]}>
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
                          backgroundColor: client.status === 'DUE_SOON' ? '#DC2626' : '#0F172A',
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

                {/* Footer Actions */}
                <View style={styles.cardFooterRow}>
                  {remaining > 0 && (
                    <TouchableOpacity
                      style={[styles.logSessionBtn, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
                      onPress={() => handleLogSession(client.id)}
                      activeOpacity={0.82}
                    >
                      <CheckCircle2 size={13} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.4} />
                      <Text style={[styles.logSessionBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                        Log Session
                      </Text>
                    </TouchableOpacity>
                  )}

                  {Boolean(client.memberPhone) && (
                    <TouchableOpacity
                      style={[
                        styles.phoneBtn,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                      onPress={() => Linking.openURL(`tel:${client.memberPhone}`).catch(() => {})}
                      activeOpacity={0.75}
                    >
                      <Phone size={13} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.4} />
                      <Text style={[styles.phoneBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                        Call
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 5. Plans-Style BottomSheet Filter Modal ── */}
      {isFilterDropdownOpen && (
        <Modal
          visible={isFilterDropdownOpen}
          transparent
          animationType="none"
          onRequestClose={() => setIsFilterDropdownOpen(false)}
        >
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: filterBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
              <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View style={[styles.dropdownSheetContainer, { transform: [{ translateY: filterSheetTranslateY }] }]}>
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View
                  style={[
                    styles.dropdownHeaderRow,
                    {
                      borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderBottomWidth: 1,
                      paddingBottom: 12,
                    },
                  ]}
                >
                  <View>
                    <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      ROSTER SORT &amp; FILTERS
                    </Text>
                    <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>
                      Filter PT Clients
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setIsFilterDropdownOpen(false)}
                    style={[
                      styles.squareCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <View style={styles.filterOptionsList}>
                  {FILTER_OPTIONS.map((opt, idx) => {
                    const isSelected = activeFilter === opt.id;
                    const IconComp = opt.icon;
                    const isLast = idx === FILTER_OPTIONS.length - 1;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[
                          styles.filterOptionItem,
                          isSelected
                            ? {
                                backgroundColor: isDark ? '#1E293B' : '#0F172A',
                                borderColor: isDark ? '#334155' : '#0F172A',
                                borderRadius: 12,
                              }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'transparent',
                                borderBottomWidth: isLast ? 0 : 1,
                                borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                borderRadius: 0,
                              },
                        ]}
                        onPress={() => {
                          setActiveFilter(opt.id);
                          setIsFilterDropdownOpen(false);
                        }}
                        activeOpacity={0.75}
                      >
                        <View style={styles.filterOptionIconWrap}>
                          <IconComp
                            size={17}
                            color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                            strokeWidth={2.2}
                          />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text
                            style={[
                              styles.filterOptionLabel,
                              { color: isSelected ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                            ]}
                          >
                            {opt.label}
                          </Text>
                          <Text
                            style={[
                              styles.filterOptionDesc,
                              { color: isSelected ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B' },
                            ]}
                          >
                            {opt.sublabel}
                          </Text>
                        </View>
                        {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={2.8} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 6. Assign PT Client Modal ── */}
      {isAddModalOpen && (
        <Modal visible={isAddModalOpen} transparent animationType="none" onRequestClose={() => setIsAddModalOpen(false)}>
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
              <TouchableWithoutFeedback onPress={() => setIsAddModalOpen(false)}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.sheetContainer,
                {
                  maxHeight: '88%',
                  transform: [{ translateY: addModalTranslateY }],
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.dragHandleBar}>
                <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
              </View>

              <View style={[styles.dropdownHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomWidth: 1, paddingBottom: 12 }]}>
                <View>
                  <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>1-ON-1 TRAINING ENROLLMENT</Text>
                  <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>Assign PT Client</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAddModalOpen(false)}
                  style={[
                    styles.squareCloseBtn,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                <View style={{ gap: 14, paddingBottom: 12 }}>
                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>MEMBER NAME *</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="Select below or type member name"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={selectedMemberName}
                      onChangeText={setSelectedMemberName}
                    />
                    {members.length > 0 && (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                        {members.slice(0, 12).map((m) => {
                          const isSel = selectedMemberName === m.fullName;
                          return (
                            <TouchableOpacity
                              key={m.id}
                              style={[
                                styles.chipOption,
                                {
                                  backgroundColor: isSel ? (isDark ? '#FFFFFF' : '#0F172A') : isDark ? '#1E293B' : '#F1F5F9',
                                  borderColor: isSel ? (isDark ? '#FFFFFF' : '#0F172A') : isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                              onPress={() => {
                                setSelectedMemberId(m.id);
                                setSelectedMemberName(m.fullName);
                                setSelectedMemberPhone(m.phone || '');
                              }}
                            >
                              <Text
                                style={[
                                  styles.chipOptionText,
                                  { color: isSel ? (isDark ? '#0F172A' : '#FFFFFF') : isDark ? '#CBD5E1' : '#334155' },
                                ]}
                              >
                                {m.fullName}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>ASSIGN COACH</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="Select coach below or enter name"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={selectedTrainerName}
                      onChangeText={setSelectedTrainerName}
                    />
                    {trainers.length > 0 && (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                        {trainers.map((t) => {
                          const isSel = selectedTrainerName === t.fullName;
                          return (
                            <TouchableOpacity
                              key={t.id}
                              style={[
                                styles.chipOption,
                                {
                                  backgroundColor: isSel ? (isDark ? '#FFFFFF' : '#0F172A') : isDark ? '#1E293B' : '#F1F5F9',
                                  borderColor: isSel ? (isDark ? '#FFFFFF' : '#0F172A') : isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                              onPress={() => {
                                setSelectedTrainerId(t.id);
                                setSelectedTrainerName(t.fullName);
                              }}
                            >
                              <Text
                                style={[
                                  styles.chipOptionText,
                                  { color: isSel ? (isDark ? '#0F172A' : '#FFFFFF') : isDark ? '#CBD5E1' : '#334155' },
                                ]}
                              >
                                {t.fullName}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>PACKAGE TITLE</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="12 Sessions Personal Training"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={selectedPackageTitle}
                      onChangeText={setSelectedPackageTitle}
                    />
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>TOTAL SESSIONS</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="12"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      keyboardType="numeric"
                      value={sessionCountInput}
                      onChangeText={setSessionCountInput}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.submitAssignBtn, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
                    onPress={handleEnrollClient}
                    activeOpacity={0.85}
                  >
                    <Plus size={15} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.8} />
                    <Text style={[styles.submitAssignBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                      Enroll PT Client
                    </Text>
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
    gap: 10,
  },
  iconLeadCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverline: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  topMainHeading: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  assignBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: 10,
  },
  assignBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  kpiSubtext: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 0,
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
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 10,
  },
  emptyCtaText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  clientCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 11,
  },
  clientCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  clientNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clientName: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  packageTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 3,
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachAssignedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  assignedCoachText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  sessionsRemainingTag: {
    fontSize: 12,
    fontWeight: '900',
  },
  progressContainer: {
    gap: 5,
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  progressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressCountText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  progressPercentText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logSessionBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  logSessionBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  phoneBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  phoneBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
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
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 36,
  },
  sheetContainer: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 28,
  },
  dragHandleBar: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  dropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 14,
  },
  dropdownKicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  dropdownTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  squareCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionsList: {
    gap: 6,
  },
  filterOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterOptionIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  filterOptionDesc: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
  inputLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  textInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  chipOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    marginRight: 8,
  },
  chipOptionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  submitAssignBtn: {
    height: 46,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 6,
  },
  submitAssignBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});

/**
 * GymDeck Owner Mobile - In-Place Trainers & Coaches Directory View
 *
 * Executive, high-clarity Coaching Staff management view.
 * Designed to seamlessly embed inside Home/Finance tabs when 'trainers' is active,
 * or as a standalone screen (/trainers).
 *
 * Features:
 * - Executive Hero Card with obsidian/emerald aura styling & coaching KPI stats
 * - Compact KPI Tiles (Total Coaches, Active Duty, Specialized, PT Clients)
 * - Side-by-side search bar and dropdown filter button (All, Active, Inactive, Specialization)
 * - BottomSheet Filter Modal with count badges
 * - Detailed Coach Cards with specialization badges, phone/email shortcuts, experience tags, and edit actions
 * - Add/Register Coach Modal with specialization picker, contact info, and experience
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
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Dumbbell,
  Search,
  Plus,
  Filter,
  Phone,
  Mail,
  Award,
  ChevronDown,
  Check,
  Star,
  Users,
  Briefcase,
  Flame,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { useLocalTrainers } from '../hooks/useLocalTrainers';
import { DirectoryListWireframe } from './ui/LoadingSkeleton';
import { localMutationService } from '../services/LocalMutationService';
import { isDatabaseOpen } from '../database/LocalDatabaseManager';
import { useAuthStore } from '../store/authStore';
import { TrainerSummary } from '../types';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

export interface InPlaceTrainersViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

type TrainerFilterStatus = 'ALL' | 'ACTIVE' | 'INACTIVE';

const FILTER_DROPDOWN_OPTIONS: { id: TrainerFilterStatus; label: string; sublabel: string }[] = [
  { id: 'ALL', label: 'All Coaches', sublabel: 'Entire registered trainer roster' },
  { id: 'ACTIVE', label: 'Active Roster', sublabel: 'Currently conducting training sessions' },
  { id: 'INACTIVE', label: 'Inactive / On Leave', sublabel: 'Off-duty or archived coaching profiles' },
];

const SPECIALIZATIONS_LIST = [
  'Strength & Conditioning',
  'Functional & CrossFit',
  'Cardio & HIIT',
  'Bodybuilding & Hypertrophy',
  'Yoga & Flexibility',
  'Weight Loss & Nutrition',
  'Rehabilitation & Mobility',
];

export const InPlaceTrainersView: React.FC<InPlaceTrainersViewProps> = ({ isDark = false }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const gymId = user?.gymId;

  // Local-first trainers hook
  const { trainers = [], isLoading, isBootstrapping, isRefetching, refetch } = useLocalTrainers();
  const showListWireframe =
    isLoading || ((isBootstrapping || isRefetching) && trainers.length === 0);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<TrainerFilterStatus>('ALL');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('ALL');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Add Trainer Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formSpecialization, setFormSpecialization] = useState('Strength & Conditioning');
  const [formExperience, setFormExperience] = useState('3');
  const [formBio, setFormBio] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;

  // Filter Modal Animation Effect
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

  // Add Modal Animation Effect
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

  // Filtered Trainer Dataset
  const filteredTrainers = useMemo(() => {
    return trainers.filter((t) => {
      // Status filter
      if (activeFilter === 'ACTIVE' && !t.isActive) return false;
      if (activeFilter === 'INACTIVE' && t.isActive) return false;

      // Specialization filter
      if (selectedSpecialty !== 'ALL' && t.specialization !== selectedSpecialty) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = t.fullName?.toLowerCase().includes(q);
        const matchPhone = t.phone?.includes(q);
        const matchSpecialty = t.specialization?.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchSpecialty) return false;
      }
      return true;
    });
  }, [trainers, activeFilter, selectedSpecialty, searchQuery]);

  // Aggregate Metrics
  const stats = useMemo(() => {
    const total = trainers.length;
    const active = trainers.filter((t) => t.isActive).length;
    const inactive = total - active;
    const totalClients = trainers.reduce((acc, curr) => acc + (curr.activeClientsCount || 0), 0);
    return { total, active, inactive, totalClients };
  }, [trainers]);

  // Add Trainer Submit
  const handleCreateTrainer = async () => {
    if (!formFullName.trim()) {
      Alert.alert('Required Field', 'Please enter the trainer full name.');
      return;
    }
    const cleanPhone = formPhone.replace(/[^0-9+]/g, '');
    if (!cleanPhone || cleanPhone.length < 7) {
      Alert.alert('Required Field', 'Please enter a valid phone number.');
      return;
    }

    try {
      setIsSubmitting(true);
      if (isDatabaseOpen()) {
        await localMutationService.createTrainer({
          gymId,
          fullName: formFullName.trim(),
          phone: cleanPhone,
          email: formEmail.trim() || undefined,
          specialization: formSpecialization,
          experienceYears: Number(formExperience) || 1,
          bio: formBio.trim() || undefined,
          isActive: true,
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['trainers'] });
      await refetch();

      setIsAddModalOpen(false);
      setFormFullName('');
      setFormPhone('');
      setFormEmail('');
      setFormBio('');
      Alert.alert('Coach Onboarded', `${formFullName.trim()} has been registered to the gym coaching roster.`);
    } catch (err: any) {
      Alert.alert('Registration Failed', err?.message || 'Could not save coach profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhoneCall = (phoneNumber?: string) => {
    if (!phoneNumber) return;
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {});
  };

  const handleSendEmail = (email?: string | null) => {
    if (!email) return;
    Linking.openURL(`mailto:${email}`).catch(() => {});
  };

  const activeFilterMeta = useMemo(() => {
    return FILTER_DROPDOWN_OPTIONS.find((f) => f.id === activeFilter) || FILTER_DROPDOWN_OPTIONS[0];
  }, [activeFilter]);

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Action Button (No Cross Button) ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5', borderColor: isDark ? '#065F46' : '#A7F3D0' }]}>
            <Dumbbell size={18} color={isDark ? '#34D399' : '#059669'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#34D399' : '#059669' }]}>
              FITNESS LEADERSHIP
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Trainers & Coaches
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#10B981' : '#059669' }]}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Add Coach</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#06281E', borderColor: isDark ? '#1E293B' : '#044E39' }]}>
          {/* Ambient SVG Mesh Depth */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="coachHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#022C22" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#064E3B" stopOpacity={0.9} />
                  <Stop offset="100%" stopColor="#0F172A" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#coachHeroGrad)" rx={18} />
              <Circle cx="88%" cy="18%" r="70" fill="none" stroke="rgba(52, 211, 153, 0.12)" strokeWidth={1.5} />
              <Circle cx="88%" cy="18%" r="45" fill="none" stroke="rgba(52, 211, 153, 0.08)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status & Accreditation Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#34D399' }]} />
              <Text style={styles.heroStatusTag}>ATHLETIC PERFORMANCE DESK</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#34D399" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>CERTIFIED STAFF</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>{stats.active}</Text>
              <Text style={styles.heroSubLabel}>Active Coaches on Duty</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>ASSIGNED CLIENTS</Text>
              <Text style={styles.heroRevenueAmount}>{stats.totalClients} PT Members</Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>TOTAL HEADCOUNT</Text>
              <Text style={styles.heroStripValue}>{stats.total} Coaches</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>ON LEAVE / OFF</Text>
              <Text style={styles.heroStripValue}>{stats.inactive} Inactive</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>CLIENT RATIO</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>
                {stats.active > 0 ? (stats.totalClients / stats.active).toFixed(1) : 0} : 1
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ROSTER</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <Users size={12} color="#059669" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.total}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Total staff</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ACTIVE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(52, 211, 153, 0.15)' : '#D1FAE5' }]}>
              <CheckCircle2 size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.active}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Floor ready</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>CLIENTS</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#DBEAFE' }]}>
              <Award size={12} color="#2563EB" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.totalClients}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>PT enrolled</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>STANDBY</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEE2E2' }]}>
              <XCircle size={12} color="#DC2626" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.inactive}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Off schedule</Text>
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
            placeholder="Search coach, discipline, phone..."
            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
        </View>

        {/* Dropdown Filter Button */}
        <TouchableOpacity
          style={[
            styles.filterDropdownTrigger,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: activeFilter !== 'ALL' || selectedSpecialty !== 'ALL' ? '#10B981' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={14} color={activeFilter !== 'ALL' || selectedSpecialty !== 'ALL' ? '#10B981' : isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
            <Text
              style={[
                styles.filterDropdownLabel,
                { color: activeFilter !== 'ALL' || selectedSpecialty !== 'ALL' ? '#10B981' : isDark ? '#CBD5E1' : '#334155' },
              ]}
              numberOfLines={1}
            >
              {activeFilterMeta.label}
            </Text>
            <ChevronDown size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Main Coaches Card Stream ── */}
      <View style={styles.cardListContainer}>
        {showListWireframe ? (
          <DirectoryListWireframe isDark={isDark} variant="trainer" count={4} />
        ) : filteredTrainers.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <Dumbbell size={36} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No Coaches Found
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery ? 'Try clearing your search query or reset filter options.' : 'Get started by adding your first personal trainer or group instructor.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#10B981' : '#059669' }]}
              onPress={() => setIsAddModalOpen(true)}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.emptyCtaText}>Add First Coach</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredTrainers.map((coach) => {
            const initials = coach.fullName
              ? coach.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()
              : 'TR';

            return (
              <View
                key={coach.id}
                style={[
                  styles.coachCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                {/* Header Row */}
                <View style={styles.coachCardHeader}>
                  <View style={styles.coachAvatarBlock}>
                    <View style={[styles.coachAvatar, { backgroundColor: coach.isActive ? '#ECFDF5' : '#F1F5F9' }]}>
                      <Text style={[styles.coachAvatarText, { color: coach.isActive ? '#059669' : '#64748B' }]}>
                        {initials}
                      </Text>
                    </View>
                    <View style={styles.coachIdentityText}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.coachName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                          {coach.fullName}
                        </Text>
                        <View
                          style={[
                            styles.statusDotTag,
                            {
                              backgroundColor: coach.isActive
                                ? isDark ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7'
                                : isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusDotText,
                              { color: coach.isActive ? '#059669' : '#DC2626' },
                            ]}
                          >
                            {coach.isActive ? 'ACTIVE' : 'OFF DUTY'}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.coachSpecialty, { color: isDark ? '#34D399' : '#059669' }]}>
                        {coach.specialization || 'Personal Fitness Coach'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Metrics & Experience Strip */}
                <View style={[styles.coachDetailsRow, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
                  <View style={styles.coachDetailItem}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      EXPERIENCE
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {coach.experienceYears ? `${coach.experienceYears} Years` : 'Certified'}
                    </Text>
                  </View>
                  <View style={styles.coachDetailDivider} />
                  <View style={styles.coachDetailItem}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      ACTIVE CLIENTS
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#34D399' : '#059669' }]}>
                      {coach.activeClientsCount || 0} Members
                    </Text>
                  </View>
                  <View style={styles.coachDetailDivider} />
                  <View style={styles.coachDetailItem}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PT PACKAGES
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {coach.activePackagesCount || 0}
                    </Text>
                  </View>
                </View>

                {/* Quick Action Footer */}
                <View style={styles.coachActionFooter}>
                  <TouchableOpacity
                    style={[styles.phoneBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                    onPress={() => handlePhoneCall(coach.phone)}
                    activeOpacity={0.75}
                  >
                    <Phone size={13} color={isDark ? '#34D399' : '#059669'} strokeWidth={2.4} />
                    <Text style={[styles.phoneBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {coach.phone || 'No Phone'}
                    </Text>
                  </TouchableOpacity>

                  {coach.email && (
                    <TouchableOpacity
                      style={[styles.iconQuickBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                      onPress={() => handleSendEmail(coach.email)}
                      activeOpacity={0.75}
                    >
                      <Mail size={13} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.ptAssignBtn, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5', borderColor: isDark ? '#059669' : '#A7F3D0' }]}
                    onPress={() => router.push('/pt' as any)}
                    activeOpacity={0.75}
                  >
                    <Award size={12} color="#059669" strokeWidth={2.4} />
                    <Text style={styles.ptAssignBtnText}>Assign PT</Text>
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
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Filter Coaches</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Select coaching duty status or specialty</Text>

            <View style={{ marginTop: 14, gap: 8 }}>
              {FILTER_DROPDOWN_OPTIONS.map((opt) => {
                const isSelected = activeFilter === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.sheetOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? '#064E3B' : '#ECFDF5'
                          : isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isSelected ? '#10B981' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => {
                      setActiveFilter(opt.id);
                      setIsFilterDropdownOpen(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sheetOptLabel, { color: isSelected ? '#10B981' : isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {opt.label}
                      </Text>
                      <Text style={[styles.sheetOptSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>{opt.sublabel}</Text>
                    </View>
                    {isSelected && <Check size={16} color="#10B981" strokeWidth={2.8} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 7. Add Coach Modal ── */}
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
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Onboard New Coach</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Register instructor to training roster</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>FULL NAME *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. Vikram Malhotra"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formFullName}
                    onChangeText={setFormFullName}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CONTACT PHONE *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="+91 98765 43210"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="phone-pad"
                    value={formPhone}
                    onChangeText={setFormPhone}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>EMAIL ADDRESS</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="coach@gymdeck.io"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={formEmail}
                    onChangeText={setFormEmail}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CORE SPECIALIZATION</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', marginTop: 4 }}>
                    {SPECIALIZATIONS_LIST.map((sp) => {
                      const isSel = formSpecialization === sp;
                      return (
                        <TouchableOpacity
                          key={sp}
                          style={[
                            styles.specialtyChip,
                            {
                              backgroundColor: isSel ? '#059669' : isDark ? '#1E293B' : '#F1F5F9',
                              borderColor: isSel ? '#059669' : isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={() => setFormSpecialization(sp)}
                        >
                          <Text style={[styles.specialtyChipText, { color: isSel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                            {sp}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>EXPERIENCE (YEARS)</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="3"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="numeric"
                    value={formExperience}
                    onChangeText={setFormExperience}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.submitCoachBtn, { backgroundColor: isDark ? '#10B981' : '#059669' }]}
                  onPress={handleCreateTrainer}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                      <Text style={styles.submitCoachBtnText}>Save & Enroll Coach</Text>
                    </>
                  )}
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    shadowColor: '#059669',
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
    shadowColor: '#064E3B',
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
    color: '#34D399',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#34D399',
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

  /* 3. KPI Grid Row */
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

  /* 4. Search & Filter Bar */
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

  /* 5. Coach Cards */
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  coachCard: {
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  coachCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  coachAvatarBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  coachAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachAvatarText: {
    fontSize: 14,
    fontWeight: '900',
  },
  coachIdentityText: {
    flex: 1,
  },
  coachName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  statusDotTag: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  statusDotText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  coachSpecialty: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  coachDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    marginBottom: 10,
  },
  coachDetailItem: {
    flex: 1,
    alignItems: 'center',
  },
  coachDetailDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
  },
  coachDetailLabel: {
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  coachDetailValue: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 1,
  },
  coachActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  iconQuickBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ptAssignBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  ptAssignBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },

  /* Empty & Loading */
  loaderBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loaderText: {
    fontSize: 12,
    fontWeight: '600',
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

  /* Modal & Sheet */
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
  specialtyChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  specialtyChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitCoachBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitCoachBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

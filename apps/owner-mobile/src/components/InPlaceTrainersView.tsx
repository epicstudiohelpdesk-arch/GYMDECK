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
  X,
  User,
  AlertCircle,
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
  const [selectedCoach, setSelectedCoach] = useState<TrainerSummary | null>(null);

  // Add Trainer Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formSpecialization, setFormSpecialization] = useState('Strength & Conditioning');
  const [formExperience, setFormExperience] = useState('3');
  const [formBio, setFormBio] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [coachFormError, setCoachFormError] = useState<string | null>(null);
  const [missingCoachErrors, setMissingCoachErrors] = useState<{ fullName?: boolean; phone?: boolean }>({});
  const coachShakeAnim = useRef(new Animated.Value(0)).current;

  const triggerCoachValidationError = (msg: string, fields: { fullName?: boolean; phone?: boolean }) => {
    setCoachFormError(msg);
    setMissingCoachErrors(fields);
    coachShakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(coachShakeAnim, { toValue: -7, duration: 55, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: 7, duration: 55, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: -5, duration: 50, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: 5, duration: 50, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  };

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

      // Specialization filter (substring match so "Strength" matches "Strength & Conditioning")
      if (
        selectedSpecialty !== 'ALL' &&
        !(t.specialization || '').toLowerCase().includes(selectedSpecialty.toLowerCase())
      ) {
        return false;
      }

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
    const specialtiesCount = new Set(
      trainers.map((t) => (t.specialization || '').trim()).filter(Boolean),
    ).size;
    return { total, active, inactive, totalClients, specialtiesCount };
  }, [trainers]);

  // Add Trainer Submit
  const handleCreateTrainer = async () => {
    const cleanPhone = formPhone.replace(/[^0-9+]/g, '');
    const missingName = !formFullName.trim();
    const missingPhone = !cleanPhone || cleanPhone.length < 7;
    if (missingName || missingPhone) {
      triggerCoachValidationError(
        missingName && missingPhone
          ? 'Please enter the coach full name and a valid phone number.'
          : missingName
          ? 'Please enter the coach full name.'
          : 'Please enter a valid 7+ digit contact phone number.',
        { fullName: missingName, phone: missingPhone }
      );
      return;
    }
    setCoachFormError(null);
    setMissingCoachErrors({});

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
    <View style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]}>
      {/* ── 1. Athletic Performance Hero Card (Notched Enterprise Relay Style) ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={{ position: 'relative' }}>
          {/* Sculpted Top-Middle Inverted Cutout Notch */}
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
                backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
              }}
            />
          </View>

          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: '#0B1120',
                borderColor: '#1E3A8A',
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
                  <LinearGradient id="coachHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#0B1120" stopOpacity={1} />
                    <Stop offset="55%" stopColor="#172554" stopOpacity={1} />
                    <Stop offset="100%" stopColor="#1E1B4B" stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#coachHeroGrad)" rx={18} />
                <Circle cx="92%" cy="16%" r="86" fill="none" stroke="rgba(56, 189, 248, 0.14)" strokeWidth={1.5} />
                <Circle cx="92%" cy="16%" r="50" fill="none" stroke="rgba(56, 189, 248, 0.08)" strokeWidth={1} />
              </Svg>
            </View>

            <View style={{ position: 'absolute', right: 12, bottom: -14, opacity: 0.07 }} pointerEvents="none">
              <Dumbbell size={108} color="#FFFFFF" strokeWidth={1.5} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  backgroundColor: 'rgba(56,189,248,0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(56,189,248,0.32)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Dumbbell size={14} color="#38BDF8" strokeWidth={2.3} />
              </View>
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: '#38BDF8' }}>
                COACHING &amp; PERFORMANCE
              </Text>
            </View>

            <Text style={{ fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.5 }}>
              All Trainers
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: '#94A3B8', marginTop: 4 }} numberOfLines={2}>
              Manage coaching roster, specializations &amp; personal training assignments
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.10)',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} color="#34D399" strokeWidth={2.2} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#E2E8F0' }}>
                  {stats.total} Coaches · {stats.active} Active
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setCoachFormError(null);
                  setMissingCoachErrors({});
                  setIsAddModalOpen(true);
                }}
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
                <Plus size={14} color="#0F172A" strokeWidth={2.7} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }}>
                  Add Trainer
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ── 2. 2x2 Executive KPI Summary Grid ── */}
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 14 }}>
        {[
          [
            {
              label: 'TOTAL TRAINERS',
              value: String(stats.total),
              sub: 'Registered staff',
              Icon: Users,
            },
            {
              label: 'ACTIVE ON DUTY',
              value: String(stats.active),
              sub: 'Currently active',
              Icon: CheckCircle2,
            },
          ],
          [
            {
              label: 'PT CLIENTS',
              value: String(stats.totalClients),
              sub: 'Assigned trainees',
              Icon: Award,
            },
            {
              label: 'DISCIPLINES',
              value: String(stats.specialtiesCount),
              sub: 'Specializations',
              Icon: Dumbbell,
            },
          ],
        ].map((row, rowIdx) => (
          <View key={rowIdx} style={{ flexDirection: 'row', gap: 10 }}>
            {row.map((item) => {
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
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.7,
                        color: isDark ? '#94A3B8' : '#64748B',
                      }}
                    >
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
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '600',
                      color: isDark ? '#64748B' : '#94A3B8',
                      marginTop: 2,
                    }}
                  >
                    {item.sub}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* ── 3. Unified Search & Inline Filter Row ── */}
      <View style={styles.searchFilterRow}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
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

        <TouchableOpacity
          style={[
            styles.filterDropdownTrigger,
            {
              backgroundColor: isDark ? '#1E293B' : '#0F172A',
              borderColor: isDark ? '#334155' : '#0F172A',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen((v) => !v)}
          delayPressIn={0}
          activeOpacity={0.82}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={13} color="#FFFFFF" strokeWidth={2.3} />
            <Text style={[styles.filterDropdownLabel, { color: '#FFFFFF' }]} numberOfLines={1}>
              {activeFilter === 'ALL' ? 'All' : activeFilter === 'ACTIVE' ? 'Active' : 'Inactive'}
            </Text>
            <ChevronDown size={13} color="rgba(255,255,255,0.8)" strokeWidth={2.3} />
          </View>
        </TouchableOpacity>
      </View>

      {isFilterDropdownOpen && (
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
          {FILTER_DROPDOWN_OPTIONS.map((opt, idx, arr) => {
            const selected = activeFilter === opt.id;
            const count =
              opt.id === 'ALL' ? stats.total : opt.id === 'ACTIVE' ? stats.active : stats.inactive;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => {
                  setActiveFilter(opt.id);
                  setIsFilterDropdownOpen(false);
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
                  <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#64748B' : '#94A3B8' }}>
                    {count}
                  </Text>
                  {selected && <Check size={14} color={isDark ? '#818CF8' : '#0F172A'} strokeWidth={2.6} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* ── 4. Main Coaches Card Stream ── */}
      <View style={styles.cardListContainer}>
        {showListWireframe ? (
          <DirectoryListWireframe isDark={isDark} variant="trainer" count={4} />
        ) : filteredTrainers.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <Dumbbell size={32} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No Coaches Found
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery ? 'Try clearing your search query or reset filter options.' : 'Add your first personal trainer or group instructor to get started.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#1E293B' : '#0F172A' }]}
              onPress={() => setIsAddModalOpen(true)}
              delayPressIn={0}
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
              <TouchableOpacity
                key={coach.id}
                onPress={() => setSelectedCoach(coach)}
                delayPressIn={0}
                activeOpacity={0.86}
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
                    <View style={{ position: 'relative' }}>
                      <View
                        style={[
                          styles.coachAvatar,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderWidth: 1,
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.coachAvatarText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                          {initials}
                        </Text>
                      </View>
                      <View
                        style={{
                          position: 'absolute',
                          bottom: -1,
                          right: -1,
                          width: 12,
                          height: 12,
                          borderRadius: 6,
                          backgroundColor: coach.isActive ? '#10B981' : '#94A3B8',
                          borderWidth: 2,
                          borderColor: isDark ? '#0F172A' : '#FFFFFF',
                        }}
                      />
                    </View>
                    <View style={styles.coachIdentityText}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={[styles.coachName, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                          {coach.fullName}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: coach.isActive ? '#10B981' : '#94A3B8',
                          }}
                        >
                          {coach.isActive ? 'Active' : 'Off Duty'}
                        </Text>
                      </View>
                      <Text style={[styles.coachSpecialty, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                        {coach.specialization || 'Personal Fitness Coach'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 2x2 Metrics Grid (Desktop AllTrainers Parity) */}
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 12,
                    padding: 10,
                    borderRadius: 12,
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderWidth: 1,
                    borderColor: isDark ? '#334155' : '#F1F5F9',
                  }}
                >
                  <View style={{ width: '48%' }}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PT CLIENTS
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 2 }]}>
                      {coach.activeClientsCount || 0} Members
                    </Text>
                  </View>
                  <View style={{ width: '48%' }}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PT PACKAGES
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 2 }]}>
                      {coach.activePackagesCount || 0} Active
                    </Text>
                  </View>
                  <View style={{ width: '48%', marginTop: 4 }}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      EXPERIENCE
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 2 }]}>
                      {coach.experienceYears ? `${coach.experienceYears} Years` : 'Certified'}
                    </Text>
                  </View>
                  <View style={{ width: '48%', marginTop: 4 }}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      CONTACT
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 2 }]} numberOfLines={1}>
                      {coach.phone || 'Not listed'}
                    </Text>
                  </View>
                </View>

                {/* Quick Action Footer */}
                <View style={styles.coachActionFooter}>
                  <TouchableOpacity
                    style={[styles.phoneBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                    onPress={() => setSelectedCoach(coach)}
                    delayPressIn={0}
                    activeOpacity={0.78}
                  >
                    <User size={13} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.2} />
                    <Text style={[styles.phoneBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      View Profile
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.iconQuickBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                    onPress={() => handlePhoneCall(coach.phone)}
                    delayPressIn={0}
                    activeOpacity={0.75}
                  >
                    <Phone size={13} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.2} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.ptAssignBtn, { backgroundColor: isDark ? '#1E293B' : '#0F172A', borderColor: isDark ? '#334155' : '#0F172A' }]}
                    onPress={() => router.push('/pt' as any)}
                    delayPressIn={0}
                    activeOpacity={0.82}
                  >
                    <Award size={12} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={[styles.ptAssignBtnText, { color: '#FFFFFF' }]}>Assign PT</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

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
                maxHeight: '88%',
                transform: [{ translateY: addModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
              }}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 1.0, color: '#EA580C', marginBottom: 3 }}>
                  NEW COACH REGISTRATION
                </Text>
                <Text style={{ fontSize: 19, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', letterSpacing: -0.4 }}>
                  Register New Coach
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '500', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }} numberOfLines={1}>
                  Add trainer profile, discipline &amp; credentials in one focused flow.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsAddModalOpen(false)}
                delayPressIn={0}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  borderWidth: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                }}
              >
                <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            {coachFormError && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 10,
                  backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
                  borderWidth: 1,
                  borderColor: isDark ? 'rgba(239,68,68,0.32)' : '#FECACA',
                }}
              >
                <AlertCircle size={14} color="#EF4444" strokeWidth={2.2} />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#EF4444' }}>
                  {coachFormError}
                </Text>
              </View>
            )}

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 16, paddingBottom: 14 }}>
                {/* Section 1: Identity & Contact */}
                <View style={{ gap: 12 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, color: isDark ? '#64748B' : '#94A3B8' }}>
                    1. IDENTITY &amp; CONTACT
                  </Text>

                  <Animated.View style={missingCoachErrors.fullName ? { transform: [{ translateX: coachShakeAnim }] } : undefined}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155', marginBottom: 6 }]}>
                      Full Name <Text style={{ color: '#EF4444' }}>*</Text>
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: missingCoachErrors.fullName ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                          borderWidth: missingCoachErrors.fullName ? 1.5 : 1,
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="e.g. Vikram Malhotra"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formFullName}
                      onChangeText={(t) => {
                        setFormFullName(t);
                        if (missingCoachErrors.fullName) setMissingCoachErrors((p) => ({ ...p, fullName: false }));
                      }}
                    />
                  </Animated.View>

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Animated.View style={[{ flex: 1.25 }, missingCoachErrors.phone ? { transform: [{ translateX: coachShakeAnim }] } : undefined]}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155', marginBottom: 6 }]}>
                        Phone Number <Text style={{ color: '#EF4444' }}>*</Text>
                      </Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                            borderColor: missingCoachErrors.phone ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                            borderWidth: missingCoachErrors.phone ? 1.5 : 1,
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          },
                        ]}
                        placeholder="+91 98765 43210"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        keyboardType="phone-pad"
                        value={formPhone}
                        onChangeText={(t) => {
                          setFormPhone(t);
                          if (missingCoachErrors.phone) setMissingCoachErrors((p) => ({ ...p, phone: false }));
                        }}
                      />
                    </Animated.View>
                    <View style={{ flex: 0.75 }}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155', marginBottom: 6 }]}>
                        Experience (Yrs)
                      </Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                        placeholder="3"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        keyboardType="numeric"
                        value={formExperience}
                        onChangeText={setFormExperience}
                      />
                    </View>
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155', marginBottom: 6 }]}>
                      Email Address
                    </Text>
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
                </View>

                {/* Section 2: Discipline & Credentials */}
                <View style={{ gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: isDark ? '#1E293B' : '#F1F5F9' }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, color: isDark ? '#64748B' : '#94A3B8' }}>
                    2. DISCIPLINE &amp; CREDENTIALS
                  </Text>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155', marginBottom: 6 }]}>
                      Primary Specialization
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {SPECIALIZATIONS_LIST.map((sp) => {
                        const isSel = formSpecialization === sp;
                        return (
                          <TouchableOpacity
                            key={sp}
                            delayPressIn={0}
                            style={[
                              styles.specialtyChip,
                              {
                                marginRight: 0,
                                backgroundColor: isSel ? '#0F172A' : isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isSel ? '#0F172A' : isDark ? '#334155' : '#E2E8F0',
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
                    </View>
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155', marginBottom: 6 }]}>
                      Bio / Certifications
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          height: 76,
                          paddingTop: 10,
                          textAlignVertical: 'top',
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      multiline
                      placeholder="ACE / ISSA certified, strength & conditioning..."
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formBio}
                      onChangeText={setFormBio}
                    />
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* Fixed Footer Actions */}
            <View
              style={{
                flexDirection: 'row',
                gap: 10,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
              }}
            >
              <TouchableOpacity
                onPress={() => setIsAddModalOpen(false)}
                delayPressIn={0}
                style={{
                  flex: 0.85,
                  height: 48,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: isDark ? '#CBD5E1' : '#475569' }}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitCoachBtn, { flex: 1.4, marginTop: 0, backgroundColor: isDark ? '#4F46E5' : '#0F172A' }]}
                onPress={handleCreateTrainer}
                delayPressIn={0}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.submitCoachBtnText}>Register Coach</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 8. Coach Profile Quick-View Modal (Desktop ProfileDrawer Parity) ── */}
      {selectedCoach && (
        <Modal visible={Boolean(selectedCoach)} transparent animationType="fade" onRequestClose={() => setSelectedCoach(null)}>
          <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <TouchableWithoutFeedback onPress={() => setSelectedCoach(null)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
            <View
              style={{
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                borderTopWidth: 1,
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: 34,
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              }}
            >
              <View style={styles.sheetHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                    {selectedCoach.fullName}
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                    {selectedCoach.specialization || 'Personal Fitness Coach'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedCoach(null)}
                  delayPressIn={0}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                  }}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderWidth: 1, borderColor: isDark ? '#334155' : '#E2E8F0' }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: isDark ? '#94A3B8' : '#64748B' }}>PT CLIENTS</Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 4 }}>{selectedCoach.activeClientsCount || 0}</Text>
                </View>
                <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderWidth: 1, borderColor: isDark ? '#334155' : '#E2E8F0' }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: isDark ? '#94A3B8' : '#64748B' }}>EXPERIENCE</Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 4 }}>{selectedCoach.experienceYears ? `${selectedCoach.experienceYears} Yrs` : 'Certified'}</Text>
                </View>
              </View>

              {selectedCoach.bio ? (
                <Text style={{ fontSize: 12.5, lineHeight: 18, color: isDark ? '#CBD5E1' : '#475569', marginBottom: 16 }}>
                  {selectedCoach.bio}
                </Text>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => handlePhoneCall(selectedCoach.phone)}
                  delayPressIn={0}
                  style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: isDark ? '#334155' : '#E2E8F0', backgroundColor: isDark ? '#1E293B' : '#F8FAFC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  <Phone size={14} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.2} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A' }}>Call</Text>
                </TouchableOpacity>
                {selectedCoach.email ? (
                  <TouchableOpacity
                    onPress={() => handleSendEmail(selectedCoach.email)}
                    delayPressIn={0}
                    style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: isDark ? '#334155' : '#E2E8F0', backgroundColor: isDark ? '#1E293B' : '#F8FAFC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  >
                    <Mail size={14} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.2} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A' }}>Email</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => {
                    setSelectedCoach(null);
                    router.push('/pt' as any);
                  }}
                  delayPressIn={0}
                  style={{ flex: 1.2, height: 46, borderRadius: 12, backgroundColor: '#0F172A', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  <Award size={14} color="#FFFFFF" strokeWidth={2.3} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF' }}>Assign PT</Text>
                </TouchableOpacity>
              </View>
            </View>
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

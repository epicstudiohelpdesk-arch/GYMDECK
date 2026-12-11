/**
 * GymDeck Owner Mobile - In-Place PT Packages Command View
 *
 * Designed to seamlessly embed inside Home/Finance tabs when 'pt-packages' is active,
 * or as a standalone screen (/pt-packages).
 *
 * Features:
 * - Executive Hero Card with obsidian/purple aura styling & PT catalog metrics
 * - 4 Compact KPI Tiles (Active Plans, Avg Ticket, Sessions Sold, Est Revenue)
 * - Side-by-side search bar and dropdown filter button (All, Transformation, Mobility, HIIT)
 * - BottomSheet Filter Modal with category options
 * - Package Cards with session counts, validity, pricing per session, and active enrolments
 * - Create PT Package Modal with tier pricing, duration, sessions count, and description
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
  LayoutAnimation,
} from 'react-native';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Dumbbell,
  Search,
  Plus,
  Filter,
  ChevronDown,
  Check,
  Tag,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Eye,
  X,
  Users,
  Trash2,
  Award,
  Calendar,
  Flame,
  Activity,
  UserCheck,
  Layers,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  TrendingUp,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { useLocalTrainers } from '../hooks/useLocalTrainers';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const pkgStorage = new MMKV({ id: 'gymdeck_pt_packages_storage' });
const STORAGE_KEY = 'gymdeck_pt_packages_catalog';

export interface PTPackageItem {
  id: string;
  title: string;
  category: string;
  trainerId?: string;
  trainerName?: string;
  totalSessions: number;
  sessionPeriod?: 'week' | 'month';
  sessionsPerPeriod?: number;
  validityDays: number;
  validityUnit?: 'days' | 'months';
  price: number;
  perSessionPrice: number;
  activeEnrolments: number;
  description: string;
  isActive: boolean;
}

const CATEGORY_FILTERS = [
  'All Categories',
  'Transformation',
  'Mobility & Rehab',
  'HIIT & Cardio',
  'Strength & Power',
];

const getCategoryIcon = (category: string) => {
  const lower = category.toLowerCase();
  if (lower.includes('all')) return Layers;
  if (lower.includes('hiit') || lower.includes('cardio')) return Flame;
  if (lower.includes('mobility') || lower.includes('rehab')) return Activity;
  if (lower.includes('transform')) return Award;
  return Dumbbell;
};

export interface InPlacePTPackagesViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlacePTPackagesView: React.FC<InPlacePTPackagesViewProps> = ({ isDark = false }) => {
  // Trainers from gym database
  const { trainers = [] } = useLocalTrainers();

  // Load packages (real persisted data only, zero hardcoded fake entries)
  const [packages, setPackages] = useState<PTPackageItem[]>(() => {
    try {
      const raw = pkgStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((p: PTPackageItem) => !String(p.id).startsWith('pkg-0'));
        }
      }
    } catch (e) {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      pkgStorage.set(STORAGE_KEY, JSON.stringify(packages));
    } catch (e) {
      // ignore
    }
  }, [packages]);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [currentPage, setCurrentPage] = useState(1);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<PTPackageItem | null>(null);
  const [createdPackage, setCreatedPackage] = useState<PTPackageItem | null>(null);

  // Add Package Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formTrainerId, setFormTrainerId] = useState('');
  const [formTrainerName, setFormTrainerName] = useState('');
  const [formCategory, setFormCategory] = useState('Transformation');
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [isTrainerDropdownOpen, setIsTrainerDropdownOpen] = useState(false);
  const [isTrainerMenuMounted, setIsTrainerMenuMounted] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isCategoryMenuMounted, setIsCategoryMenuMounted] = useState(false);
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [formSessions, setFormSessions] = useState('');
  const [formSessionPeriod, setFormSessionPeriod] = useState<'week' | 'month'>('week');
  const [formValidity, setFormValidity] = useState('');
  const [formValidityUnit, setFormValidityUnit] = useState<'days' | 'months'>('days');
  const [formPrice, setFormPrice] = useState('');
  const [formDescription, setFormDescription] = useState('');

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;
  const createdModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const createdModalTranslateY = useRef(new Animated.Value(750)).current;
  const viewModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const viewModalTranslateY = useRef(new Animated.Value(750)).current;
  const trainerMenuAnim = useRef(new Animated.Value(0)).current;
  const categoryMenuAnim = useRef(new Animated.Value(0)).current;

  // Validation shake & red border feedback
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const [missingFieldErrors, setMissingFieldErrors] = useState<{
    title?: boolean;
    sessions?: boolean;
    validity?: boolean;
    price?: boolean;
  }>({});
  const errorResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerValidationShake = (fields: Array<'title' | 'sessions' | 'validity' | 'price'>) => {
    const errMap: { title?: boolean; sessions?: boolean; validity?: boolean; price?: boolean } = {};
    fields.forEach((k) => {
      errMap[k] = true;
    });
    setMissingFieldErrors(errMap);

    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();

    if (errorResetTimeoutRef.current) {
      clearTimeout(errorResetTimeoutRef.current);
    }
    errorResetTimeoutRef.current = setTimeout(() => {
      setMissingFieldErrors({});
    }, 900);
  };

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

  // Package Created Modal Effect (smooth bottom-to-top animation matching Add New Member)
  useEffect(() => {
    if (createdPackage) {
      createdModalBackdropAnim.setValue(0);
      createdModalTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(createdModalBackdropAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(createdModalTranslateY, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [createdPackage]);

  const closeCreatedModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(createdModalBackdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(createdModalTranslateY, {
        toValue: 750,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setCreatedPackage(null);
      if (onClosed) {
        onClosed();
      }
    });
  };

  // Package Details Modal Effect (smooth bottom-to-top open)
  useEffect(() => {
    if (selectedPackage) {
      viewModalBackdropAnim.setValue(0);
      viewModalTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(viewModalBackdropAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(viewModalTranslateY, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [selectedPackage]);

  const closeDetailsModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(viewModalBackdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(viewModalTranslateY, {
        toValue: 750,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setSelectedPackage(null);
      if (onClosed) {
        onClosed();
      }
    });
  };

  // Smoothly animate Assign Trainer dropdown open/close
  useEffect(() => {
    if (isTrainerDropdownOpen) {
      setIsTrainerMenuMounted(true);
      Animated.timing(trainerMenuAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(trainerMenuAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) setIsTrainerMenuMounted(false);
      });
    }
  }, [isTrainerDropdownOpen]);

  // Smoothly animate Category dropdown open/close
  useEffect(() => {
    if (isCategoryDropdownOpen) {
      setIsCategoryMenuMounted(true);
      Animated.timing(categoryMenuAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(categoryMenuAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) setIsCategoryMenuMounted(false);
      });
    }
  }, [isCategoryDropdownOpen]);

  // Filtered packages
  const filteredPackages = useMemo(() => {
    return packages.filter((p) => {
      if (selectedCategory !== 'All Categories' && p.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = p.title.toLowerCase().includes(q);
        const matchCat = p.category.toLowerCase().includes(q);
        if (!matchTitle && !matchCat) return false;
      }
      return true;
    });
  }, [packages, selectedCategory, searchQuery]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredPackages.length / ITEMS_PER_PAGE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const paginatedPackages = useMemo(() => {
    const start = (validCurrentPage - 1) * ITEMS_PER_PAGE;
    return filteredPackages.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredPackages, validCurrentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory]);

  // KPIs
  const stats = useMemo(() => {
    const total = packages.length;
    const avgPrice = total > 0 ? Math.round(packages.reduce((acc, c) => acc + c.price, 0) / total) : 0;
    const totalEnrolled = packages.reduce((acc, c) => acc + (c.activeEnrolments || 0), 0);
    const estRevenue = packages.reduce((acc, c) => acc + c.price * (c.activeEnrolments || 0), 0);
    return { total, avgPrice, totalEnrolled, estRevenue };
  }, [packages]);

  const availableCategories = useMemo(() => {
    const base = CATEGORY_FILTERS.filter((c) => c !== 'All Categories');
    const merged = [...base];
    customCategories.forEach((c) => {
      if (!merged.some((existing) => existing.toLowerCase() === c.toLowerCase())) {
        merged.push(c);
      }
    });
    return merged;
  }, [customCategories]);

  const computedSchedule = useMemo(() => {
    const rawVal = Math.max(1, Number(formValidity) || (formValidityUnit === 'months' ? 1 : 45));
    const validityDays = formValidityUnit === 'months' ? rawVal * 30 : rawVal;
    const perPeriod = Math.max(1, Number(formSessions) || 1);
    const totalSessions =
      formSessionPeriod === 'week'
        ? perPeriod * Math.max(1, Math.round(validityDays / 7))
        : perPeriod * Math.max(1, formValidityUnit === 'months' ? rawVal : Math.round(validityDays / 30));
    return { validityDays, perPeriod, totalSessions };
  }, [formSessions, formSessionPeriod, formValidity, formValidityUnit]);

  const handleAddCustomCategory = () => {
    const trimmed = customCategoryInput.trim();
    if (!trimmed) return;
    setCustomCategories((prev) =>
      prev.some((c) => c.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
    setFormCategory(trimmed);
    setCustomCategoryInput('');
    setIsAddingCustomCategory(false);
    setIsCategoryDropdownOpen(false);
  };

  // Create Package
  const handleCreatePackage = () => {
    const missing: Array<'title' | 'sessions' | 'validity' | 'price'> = [];
    if (!formTitle.trim()) missing.push('title');
    if (!formSessions.trim() || Number(formSessions) <= 0) missing.push('sessions');
    if (!formValidity.trim() || Number(formValidity) <= 0) missing.push('validity');
    if (!formPrice.trim() || Number(formPrice) <= 0) missing.push('price');

    if (missing.length > 0) {
      triggerValidationShake(missing);
      return;
    }
    const { validityDays, perPeriod, totalSessions } = computedSchedule;
    const pr = Number(formPrice) || 10000;
    const perSes = Math.round(pr / Math.max(1, totalSessions));

    const newPkg: PTPackageItem = {
      id: `pkg-${Date.now().toString(36)}`,
      title: formTitle.trim(),
      category: formCategory,
      trainerId: formTrainerId || undefined,
      trainerName: formTrainerName || undefined,
      totalSessions,
      sessionPeriod: formSessionPeriod,
      sessionsPerPeriod: perPeriod,
      validityDays,
      validityUnit: formValidityUnit,
      price: pr,
      perSessionPrice: perSes,
      activeEnrolments: 0,
      description: formDescription.trim() || 'Custom personal coaching tier.',
      isActive: true,
    };

    setPackages((prev) => [newPkg, ...prev]);
    setIsAddModalOpen(false);
    setIsTrainerDropdownOpen(false);
    setIsCategoryDropdownOpen(false);
    setIsAddingCustomCategory(false);
    setFormTitle('');
    setFormSessions('');
    setFormValidity('');
    setFormPrice('');
    setFormDescription('');
    setCreatedPackage(newPkg);
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]}>
      {/* ── 1. Notched Executive PT Packages Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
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
                backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
              }}
            />
          </View>

          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: '#1E1B4B',
                borderColor: '#4C1D95',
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
                  <LinearGradient id="ptPkgGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#1E1B4B" stopOpacity={1} />
                    <Stop offset="55%" stopColor="#3B0764" stopOpacity={1} />
                    <Stop offset="100%" stopColor="#4C1D95" stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#ptPkgGrad)" rx={18} />
                <Circle cx="92%" cy="16%" r="86" fill="none" stroke="rgba(192, 132, 252, 0.14)" strokeWidth={1.5} />
                <Circle cx="92%" cy="16%" r="50" fill="none" stroke="rgba(192, 132, 252, 0.08)" strokeWidth={1} />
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
                  backgroundColor: 'rgba(192,132,252,0.18)',
                  borderWidth: 1,
                  borderColor: 'rgba(192,132,252,0.34)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Dumbbell size={14} color="#E9D5FF" strokeWidth={2.3} />
              </View>
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: '#E9D5FF' }}>
                COACHING PORTFOLIO
              </Text>
            </View>

            <Text style={{ fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.5 }}>
              PT Packages &amp; Tiers
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: '#CBD5E1', marginTop: 4 }} numberOfLines={2}>
              Structured 1-on-1 training tiers, session pricing &amp; active member enrolments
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
                  {stats.total} Packages · {stats.totalEnrolled} Enrolled
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsAddModalOpen(true)}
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
                  Add Package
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
              label: 'TIERS PUBLISHED',
              value: String(stats.total),
              sub: 'Active PT plans',
              Icon: Layers,
            },
            {
              label: 'ENROLLED',
              value: String(stats.totalEnrolled),
              sub: 'Active trainees',
              Icon: Users,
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

      {/* ── 3. Unified Search & Black Inline Filter Row ── */}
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
            placeholder="Search package title, category..."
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
              {selectedCategory === 'All Categories' ? 'All' : selectedCategory}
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
          {['All Categories', ...availableCategories].map((cat, idx, arr) => {
            const selected = selectedCategory === cat;
            const CatIcon = getCategoryIcon(cat);
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => {
                  setSelectedCategory(cat);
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <CatIcon
                    size={15}
                    color={isDark ? '#CBD5E1' : '#0F172A'}
                    strokeWidth={2.2}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: selected ? '800' : '600',
                      color: isDark ? '#F8FAFC' : '#0F172A',
                    }}
                  >
                    {cat}
                  </Text>
                </View>
                {selected && <Check size={14} color={isDark ? '#C084FC' : '#0F172A'} strokeWidth={2.6} />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* ── 4. Main PT Package Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredPackages.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              paddingVertical: 34,
              paddingHorizontal: 20,
              borderRadius: 18,
              borderWidth: 1,
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            }}
          >
            <Dumbbell size={32} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
            <Text style={{ fontSize: 15, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 10 }}>
              {packages.length === 0 ? 'No PT Packages Yet' : 'No Matching Packages'}
            </Text>
            <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 17 }}>
              {packages.length === 0
                ? 'Create your first personal training package to start enrolling members.'
                : 'Try clearing your search or selecting another category.'}
            </Text>
            {packages.length === 0 && (
              <TouchableOpacity
                onPress={() => setIsAddModalOpen(true)}
                delayPressIn={0}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 14,
                  backgroundColor: isDark ? '#1E293B' : '#0F172A',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 11,
                }}
              >
                <Plus size={14} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' }}>
                  Create First Package
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          paginatedPackages.map((pkg) => {
            const CategoryIcon = getCategoryIcon(pkg.category);

            return (
              <View
                key={pkg.id}
                style={[
                  styles.packageCard,
                  {
                    position: 'relative',
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    padding: 16,
                    paddingBottom: 18,
                  },
                ]}
              >
                {/* Top Header: Dark Category Icon + Bold Title + Right Price Readout */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 13,
                      backgroundColor: isDark ? '#1E293B' : '#0F172A',
                      borderWidth: 1,
                      borderColor: isDark ? '#334155' : '#0F172A',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CategoryIcon size={20} color="#FFFFFF" strokeWidth={2.2} />
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.9,
                        color: isDark ? '#94A3B8' : '#475569',
                      }}
                      numberOfLines={1}
                    >
                      {pkg.category.toUpperCase()}
                    </Text>
                    <Text
                      style={{
                        fontSize: 16.5,
                        fontWeight: '900',
                        letterSpacing: -0.35,
                        color: isDark ? '#FFFFFF' : '#0F172A',
                        marginTop: 2,
                      }}
                      numberOfLines={1}
                    >
                      {pkg.title}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        fontSize: 9.5,
                        fontWeight: '800',
                        letterSpacing: 0.6,
                        color: isDark ? '#64748B' : '#94A3B8',
                      }}
                    >
                      PACKAGE FEE
                    </Text>
                    <Text
                      style={{
                        fontSize: 17.5,
                        fontWeight: '900',
                        letterSpacing: -0.3,
                        color: isDark ? '#FFFFFF' : '#0F172A',
                        marginTop: 1,
                      }}
                    >
                      ₹{pkg.price.toLocaleString('en-IN')}
                    </Text>
                  </View>
                </View>

                {/* Fixed-Height Trainer Strip (keeps all cards identical in size) */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 10,
                    paddingHorizontal: 10,
                    height: 30,
                    borderRadius: 8,
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderWidth: 1,
                    borderColor: isDark ? '#334155' : '#F1F5F9',
                  }}
                >
                  <UserCheck size={12} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.3} />
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: isDark ? '#E2E8F0' : '#0F172A',
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    {pkg.trainerName ? `Coach: ${pkg.trainerName}` : 'Coach: Any Available Trainer'}
                  </Text>
                </View>

                {/* Fixed-Height Description (2 lines max) */}
                <Text
                  numberOfLines={2}
                  style={{
                    fontSize: 12,
                    lineHeight: 17,
                    minHeight: 34,
                    color: isDark ? '#94A3B8' : '#64748B',
                    marginTop: 10,
                  }}
                >
                  {pkg.description || 'Structured 1-on-1 personal training package.'}
                </Text>

                {/* Clean Borderless 3-Column Metrics Row */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginTop: 14,
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                  }}
                >
                  <View style={{ flex: 1.15, paddingRight: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Dumbbell size={11} color={isDark ? '#94A3B8' : '#334155'} strokeWidth={2.3} />
                      <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        SESSIONS
                      </Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 14,
                        fontWeight: '800',
                        color: isDark ? '#F8FAFC' : '#0F172A',
                        marginTop: 3,
                      }}
                    >
                      {pkg.sessionsPerPeriod && pkg.sessionPeriod
                        ? `${pkg.sessionsPerPeriod}/${pkg.sessionPeriod === 'week' ? 'wk' : 'mo'} · ${pkg.totalSessions}`
                        : `${pkg.totalSessions} Total`}
                    </Text>
                  </View>

                  <View style={[styles.pkgMetricDivider, { height: 24, backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]} />

                  <View style={{ flex: 0.9, paddingLeft: 12, paddingRight: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Calendar size={11} color={isDark ? '#94A3B8' : '#334155'} strokeWidth={2.3} />
                      <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        VALIDITY
                      </Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 14,
                        fontWeight: '800',
                        color: isDark ? '#F8FAFC' : '#0F172A',
                        marginTop: 3,
                      }}
                    >
                      {pkg.validityDays} Days
                    </Text>
                  </View>

                  <View style={[styles.pkgMetricDivider, { height: 24, backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]} />

                  <View style={{ flex: 0.9, paddingLeft: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Tag size={11} color={isDark ? '#94A3B8' : '#334155'} strokeWidth={2.3} />
                      <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        PER SLOT
                      </Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 14,
                        fontWeight: '800',
                        color: '#10B981',
                        marginTop: 3,
                      }}
                    >
                      ₹{pkg.perSessionPrice}
                    </Text>
                  </View>
                </View>

                {/* Footer Row: Enrolled Members (left) */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginTop: 14,
                    paddingTop: 12,
                    paddingRight: 112,
                    borderTopWidth: 1,
                    borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Users size={13} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
                    <Text style={[styles.enrolledText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {pkg.activeEnrolments} Enrolled
                    </Text>
                  </View>
                </View>

                {/* Bottom-Right Cutout Notch (inset from extreme corner) with Centered View Button */}
                <View
                  style={{
                    position: 'absolute',
                    right: 22,
                    bottom: -1,
                    width: 98,
                    height: 36,
                    borderTopLeftRadius: 15,
                    borderTopRightRadius: 15,
                    borderTopWidth: 1,
                    borderLeftWidth: 1,
                    borderRightWidth: 1,
                    backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingTop: 2,
                  }}
                >
                  <TouchableOpacity
                    onPress={() => setSelectedPackage(pkg)}
                    delayPressIn={0}
                    activeOpacity={0.82}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      backgroundColor: isDark ? '#1E293B' : '#0F172A',
                      width: 82,
                      height: 27,
                      borderRadius: 9,
                    }}
                  >
                    <Eye size={12.5} color="#FFFFFF" strokeWidth={2.3} />
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
                      View
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        {/* Pagination Bar matching Member Directory & Trainers */}
        {filteredPackages.length > 0 && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 14,
              paddingVertical: 8,
              gap: 10,
            }}
          >
            <TouchableOpacity
              disabled={validCurrentPage <= 1}
              onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
              delayPressIn={0}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 10,
                borderWidth: 1,
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                opacity: validCurrentPage <= 1 ? 0.45 : 1,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '800',
                  color: validCurrentPage <= 1 ? (isDark ? '#475569' : '#94A3B8') : (isDark ? '#F8FAFC' : '#0F172A'),
                }}
              >
                ← Prev
              </Text>
            </TouchableOpacity>

            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '900',
                color: isDark ? '#F8FAFC' : '#0F172A',
              }}
            >
              {String(validCurrentPage).padStart(2, '0')}/{String(totalPages).padStart(2, '0')}
            </Text>

            <TouchableOpacity
              disabled={validCurrentPage >= totalPages}
              onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              delayPressIn={0}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 10,
                borderWidth: 1,
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                opacity: validCurrentPage >= totalPages ? 0.45 : 1,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '800',
                  color: validCurrentPage >= totalPages ? (isDark ? '#475569' : '#94A3B8') : (isDark ? '#F8FAFC' : '#0F172A'),
                }}
              >
                Next →
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 7. Add Package Modal ── */}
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
                height: '78%',
                padding: 20,
                paddingBottom: 24,
                transform: [{ translateY: addModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.sheetTitle, { fontSize: 19, color: isDark ? '#FFFFFF' : '#0F172A' }]}>Create PT Package</Text>
                <Text style={[styles.sheetSubtitle, { fontSize: 12.5, color: isDark ? '#94A3B8' : '#64748B' }]}>Configure trainer assignment, schedule & pricing</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsAddModalOpen(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={16} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 6, paddingBottom: 12 }}
              style={{ marginTop: 14, flex: 1 }}
            >
              <View style={{ gap: 14 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: missingFieldErrors.title ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>PACKAGE TITLE *</Text>
                  <Animated.View style={{ transform: [{ translateX: missingFieldErrors.title ? shakeAnim : 0 }] }}>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          height: 46,
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: missingFieldErrors.title ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="e.g. 16 Sessions Strength Kickstart"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formTitle}
                      onChangeText={(val) => {
                        setFormTitle(val);
                        if (missingFieldErrors.title) {
                          setMissingFieldErrors((prev) => ({ ...prev, title: false }));
                        }
                      }}
                    />
                  </Animated.View>
                </View>

                {/* Assign Trainer (Left) + Category (Right) Side-by-Side Dropdowns */}
                <View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>ASSIGN TRAINER</Text>
                    <TouchableOpacity
                      onPress={() => {
                        LayoutAnimation.configureNext({
                          duration: 160,
                          create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
                          update: { type: LayoutAnimation.Types.easeInEaseOut },
                          delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
                        });
                        setIsTrainerDropdownOpen((prev) => !prev);
                        setIsCategoryDropdownOpen(false);
                      }}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.textInput,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isTrainerDropdownOpen
                            ? '#9333EA'
                            : isDark
                              ? '#334155'
                              : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          flex: 1,
                          fontSize: 13,
                          fontWeight: '600',
                          color: formTrainerName
                            ? isDark
                              ? '#FFFFFF'
                              : '#0F172A'
                            : isDark
                              ? '#64748B'
                              : '#94A3B8',
                        }}
                      >
                        {formTrainerName || 'Select Trainer'}
                      </Text>
                      <Animated.View
                        style={{
                          transform: [
                            {
                              rotate: trainerMenuAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', '180deg'],
                              }),
                            },
                          ],
                        }}
                      >
                        <ChevronDown
                          size={15}
                          color={isTrainerDropdownOpen ? '#9333EA' : isDark ? '#94A3B8' : '#64748B'}
                        />
                      </Animated.View>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CATEGORY</Text>
                    <TouchableOpacity
                      onPress={() => {
                        LayoutAnimation.configureNext({
                          duration: 160,
                          create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
                          update: { type: LayoutAnimation.Types.easeInEaseOut },
                          delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
                        });
                        setIsCategoryDropdownOpen((prev) => !prev);
                        setIsTrainerDropdownOpen(false);
                      }}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.textInput,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isCategoryDropdownOpen
                            ? '#9333EA'
                            : isDark
                              ? '#334155'
                              : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          flex: 1,
                          fontSize: 13,
                          fontWeight: '600',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        }}
                      >
                        {formCategory}
                      </Text>
                      <Animated.View
                        style={{
                          transform: [
                            {
                              rotate: categoryMenuAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', '180deg'],
                              }),
                            },
                          ],
                        }}
                      >
                        <ChevronDown
                          size={15}
                          color={isCategoryDropdownOpen ? '#9333EA' : isDark ? '#94A3B8' : '#64748B'}
                        />
                      </Animated.View>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Assign Trainer Dropdown Menu (Instant & Smooth Push-Down) */}
                {isTrainerDropdownOpen && (
                  <View
                    style={{
                      marginTop: 10,
                      maxHeight: 230,
                      borderRadius: 12,
                      borderWidth: 1,
                      backgroundColor: isDark ? '#111827' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      overflow: 'hidden',
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        setFormTrainerId('');
                        setFormTrainerName('');
                        setIsTrainerDropdownOpen(false);
                      }}
                      delayPressIn={0}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderBottomWidth: 1,
                        borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                        backgroundColor: !formTrainerId
                          ? isDark
                            ? 'rgba(147, 51, 234, 0.14)'
                            : '#FAF5FF'
                          : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#CBD5E1' : '#475569' }}>
                        Any Coach / Unassigned
                      </Text>
                      {!formTrainerId && <Check size={14} color="#9333EA" strokeWidth={2.5} />}
                    </TouchableOpacity>

                    {trainers.length === 0 ? (
                      <View style={{ paddingHorizontal: 12, paddingVertical: 14, alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#64748B' : '#94A3B8' }}>
                          No trainers found in your gym database
                        </Text>
                      </View>
                    ) : (
                      <ScrollView nestedScrollEnabled style={{ maxHeight: 170 }}>
                        {trainers.map((tr) => {
                          const isSel = formTrainerId === tr.id;
                          return (
                            <TouchableOpacity
                              key={tr.id}
                              onPress={() => {
                                setFormTrainerId(tr.id);
                                setFormTrainerName(tr.fullName);
                                setIsTrainerDropdownOpen(false);
                              }}
                              delayPressIn={0}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                borderBottomWidth: 1,
                                borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                backgroundColor: isSel
                                  ? isDark
                                    ? 'rgba(147, 51, 234, 0.14)'
                                    : '#FAF5FF'
                                  : 'transparent',
                              }}
                            >
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <View
                                    style={{
                                      width: 6,
                                      height: 6,
                                      borderRadius: 3,
                                      backgroundColor: tr.isActive ? '#10B981' : '#94A3B8',
                                    }}
                                  />
                                  <Text
                                    numberOfLines={1}
                                    style={{
                                      fontSize: 13,
                                      fontWeight: '700',
                                      color: isDark ? '#F8FAFC' : '#0F172A',
                                    }}
                                  >
                                    {tr.fullName}
                                  </Text>
                                </View>
                                {!!tr.specialization && (
                                  <Text
                                    numberOfLines={1}
                                    style={{
                                      fontSize: 11,
                                      fontWeight: '500',
                                      color: isDark ? '#94A3B8' : '#64748B',
                                      marginTop: 1,
                                      paddingLeft: 12,
                                    }}
                                  >
                                    {tr.specialization}
                                  </Text>
                                )}
                              </View>
                              {isSel && <Check size={14} color="#9333EA" strokeWidth={2.5} />}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>
                )}

                {/* Category Dropdown Menu + Custom Category (Instant & Smooth Push-Down) */}
                {isCategoryDropdownOpen && (
                  <View
                    style={{
                      marginTop: 10,
                      borderRadius: 12,
                      borderWidth: 1,
                      backgroundColor: isDark ? '#111827' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      overflow: 'hidden',
                    }}
                  >
                    {availableCategories.map((c) => {
                      const isSel = formCategory === c;
                      const CatIcon = getCategoryIcon(c);
                      return (
                        <TouchableOpacity
                          key={c}
                          onPress={() => {
                            setFormCategory(c);
                            setIsCategoryDropdownOpen(false);
                            setIsAddingCustomCategory(false);
                          }}
                          delayPressIn={0}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingHorizontal: 12,
                            paddingVertical: 11,
                            borderBottomWidth: 1,
                            borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                            backgroundColor: isSel
                              ? isDark
                                ? 'rgba(147, 51, 234, 0.14)'
                                : '#FAF5FF'
                              : 'transparent',
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                            <CatIcon
                              size={15}
                              color={isDark ? '#CBD5E1' : '#0F172A'}
                              strokeWidth={2.2}
                            />
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: isSel ? '800' : '600',
                                color: isSel ? '#9333EA' : isDark ? '#F8FAFC' : '#0F172A',
                              }}
                            >
                              {c}
                            </Text>
                          </View>
                          {isSel && <Check size={14} color="#9333EA" strokeWidth={2.5} />}
                        </TouchableOpacity>
                      );
                    })}

                    {!isAddingCustomCategory ? (
                      <TouchableOpacity
                        onPress={() => setIsAddingCustomCategory(true)}
                        delayPressIn={0}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 12,
                          paddingVertical: 11,
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        }}
                      >
                        <Plus size={14} color="#9333EA" strokeWidth={2.5} />
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#9333EA' }}>
                          Custom Category
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          padding: 10,
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        }}
                      >
                        <TextInput
                          style={[
                            styles.textInput,
                            {
                              flex: 1,
                              height: 38,
                              paddingVertical: 0,
                              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#CBD5E1',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. Post-Natal Fitness"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={customCategoryInput}
                          onChangeText={setCustomCategoryInput}
                          autoFocus
                        />
                        <TouchableOpacity
                          onPress={handleAddCustomCategory}
                          delayPressIn={0}
                          style={{
                            height: 38,
                            paddingHorizontal: 14,
                            borderRadius: 10,
                            backgroundColor: '#9333EA',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>Add</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
                </View>

                {/* Sessions (inline WK/MO toggle) + Validity (inline DAYS/MO toggle) */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: missingFieldErrors.sessions ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                      SESSIONS ({formSessionPeriod === 'week' ? 'PER WEEK' : 'PER MONTH'}) *
                    </Text>
                    <Animated.View style={{ transform: [{ translateX: missingFieldErrors.sessions ? shakeAnim : 0 }] }}>
                      <View
                        style={[
                          styles.textInput,
                          {
                            height: 46,
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingLeft: 12,
                            paddingRight: 6,
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                            borderColor: missingFieldErrors.sessions ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <TextInput
                          style={{
                            flex: 1,
                            height: '100%',
                            fontSize: 13,
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          }}
                          placeholder={formSessionPeriod === 'week' ? 'e.g. 3' : 'e.g. 12'}
                          keyboardType="numeric"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formSessions}
                          onChangeText={(val) => {
                            setFormSessions(val);
                            if (missingFieldErrors.sessions) {
                              setMissingFieldErrors((prev) => ({ ...prev, sessions: false }));
                            }
                          }}
                        />
                        <TouchableOpacity
                          onPress={() => setFormSessionPeriod((prev) => (prev === 'week' ? 'month' : 'week'))}
                          delayPressIn={0}
                          activeOpacity={0.8}
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 6,
                            borderRadius: 7,
                            backgroundColor: isDark ? '#334155' : '#E2E8F0',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: '800',
                              color: isDark ? '#F8FAFC' : '#0F172A',
                            }}
                          >
                            {formSessionPeriod === 'week' ? 'WK' : 'MO'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </Animated.View>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: missingFieldErrors.validity ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                      VALIDITY ({formValidityUnit === 'days' ? 'DAYS' : 'MONTHS'}) *
                    </Text>
                    <Animated.View style={{ transform: [{ translateX: missingFieldErrors.validity ? shakeAnim : 0 }] }}>
                      <View
                        style={[
                          styles.textInput,
                          {
                            height: 46,
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingLeft: 12,
                            paddingRight: 6,
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                            borderColor: missingFieldErrors.validity ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <TextInput
                          style={{
                            flex: 1,
                            height: '100%',
                            fontSize: 13,
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          }}
                          placeholder={formValidityUnit === 'days' ? 'e.g. 45' : 'e.g. 3'}
                          keyboardType="numeric"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formValidity}
                          onChangeText={(val) => {
                            setFormValidity(val);
                            if (missingFieldErrors.validity) {
                              setMissingFieldErrors((prev) => ({ ...prev, validity: false }));
                            }
                          }}
                        />
                        <TouchableOpacity
                          onPress={() => setFormValidityUnit((prev) => (prev === 'days' ? 'months' : 'days'))}
                          delayPressIn={0}
                          activeOpacity={0.8}
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 6,
                            borderRadius: 7,
                            backgroundColor: isDark ? '#334155' : '#E2E8F0',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: '800',
                              color: isDark ? '#F8FAFC' : '#0F172A',
                            }}
                          >
                            {formValidityUnit === 'days' ? 'DAYS' : 'MO'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </Animated.View>
                  </View>
                </View>

                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: isDark ? '#94A3B8' : '#64748B',
                    marginTop: -6,
                  }}
                >
                  Schedule: {computedSchedule.perPeriod} sessions/{formSessionPeriod} · {computedSchedule.totalSessions} total sessions ({computedSchedule.validityDays} days)
                </Text>

                <View>
                  <Text style={[styles.inputLabel, { color: missingFieldErrors.price ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>TOTAL PRICE (₹) *</Text>
                  <Animated.View style={{ transform: [{ translateX: missingFieldErrors.price ? shakeAnim : 0 }] }}>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          height: 46,
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: missingFieldErrors.price ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="e.g. 10000"
                      keyboardType="numeric"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formPrice}
                      onChangeText={(val) => {
                        setFormPrice(val);
                        if (missingFieldErrors.price) {
                          setMissingFieldErrors((prev) => ({ ...prev, price: false }));
                        }
                      }}
                    />
                  </Animated.View>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>DESCRIPTION</Text>
                  <TextInput
                    style={[styles.textInput, { height: 72, paddingTop: 10, backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. 3 coached sessions/wk, custom diet & check-ins..."
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    multiline
                    value={formDescription}
                    onChangeText={setFormDescription}
                  />
                </View>

              </View>
            </ScrollView>

            <View style={{ paddingTop: 12, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: isDark ? '#1E293B' : '#F1F5F9' }}>
              <TouchableOpacity
                style={[styles.submitPkgBtn, { height: 48, backgroundColor: '#0F172A' }]}
                onPress={handleCreatePackage}
                activeOpacity={0.85}
              >
                <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.submitPkgBtnText}>Publish PT Package</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 8. Package Details Modal ── */}
      {selectedPackage && (
        <Modal
          visible={Boolean(selectedPackage)}
          transparent
          animationType="none"
          onRequestClose={() => closeDetailsModal()}
        >
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: viewModalBackdropAnim,
                  backgroundColor: 'rgba(0,0,0,0.48)',
                },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => closeDetailsModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>
            <Animated.View
              style={{
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                borderTopWidth: 1,
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: 34,
                transform: [{ translateY: viewModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              }}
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
                  <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.9, color: isDark ? '#94A3B8' : '#64748B' }}>
                    {selectedPackage.category.toUpperCase()}
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 3 }}>
                    {selectedPackage.title}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => closeDetailsModal()}
                  delayPressIn={0}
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
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 13, lineHeight: 19, color: isDark ? '#CBD5E1' : '#475569', marginTop: 14 }}>
                {selectedPackage.description || 'Structured 1-on-1 personal training package.'}
              </Text>

              {!!selectedPackage.trainerName && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 11,
                    borderWidth: 1,
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  }}
                >
                  <UserCheck size={15} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6, color: isDark ? '#94A3B8' : '#64748B' }}>
                      ASSIGNED TRAINER
                    </Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 1 }}>
                      {selectedPackage.trainerName}
                    </Text>
                  </View>
                </View>
              )}

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
                {[
                  { label: 'PACKAGE PRICE', value: `₹${selectedPackage.price.toLocaleString('en-IN')}` },
                  { label: 'TOTAL SESSIONS', value: `${selectedPackage.totalSessions} Sessions` },
                  { label: 'VALIDITY PERIOD', value: `${selectedPackage.validityDays} Days` },
                  { label: 'PER SESSION RATE', value: `₹${selectedPackage.perSessionPrice}` },
                ].map((m) => (
                  <View
                    key={m.label}
                    style={{
                      width: '48.2%',
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: 12,
                      borderWidth: 1,
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6, color: isDark ? '#94A3B8' : '#64748B' }}>
                      {m.label}
                    </Text>
                    <Text style={{ fontSize: 14.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 3 }}>
                      {m.value}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderWidth: 1,
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Users size={15} color={isDark ? '#94A3B8' : '#475569'} strokeWidth={2.2} />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#E2E8F0' : '#334155' }}>
                    Active Enrolments
                  </Text>
                </View>
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                  {selectedPackage.activeEnrolments} Members
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <TouchableOpacity
                  onPress={() => {
                    const targetId = selectedPackage.id;
                    closeDetailsModal(() => {
                      setPackages((prev) => prev.filter((p) => p.id !== targetId));
                    });
                  }}
                  delayPressIn={0}
                  style={{
                    flex: 0.85,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: '#DC2626',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Trash2 size={14} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF' }}>Delete</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => closeDetailsModal()}
                  delayPressIn={0}
                  style={{
                    flex: 1.35,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: isDark ? '#1E293B' : '#0F172A',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>Close</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 9. Package Created Confirmation Modal (Bottom-to-Top Smooth Animation) ── */}
      {createdPackage && (
        <Modal
          visible={Boolean(createdPackage)}
          transparent
          animationType="none"
          onRequestClose={() => closeCreatedModal()}
        >
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: createdModalBackdropAnim,
                  backgroundColor: 'rgba(0, 0, 0, 0.45)',
                },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => closeCreatedModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.sheetContainer,
                {
                  transform: [{ translateY: createdModalTranslateY }],
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  paddingBottom: 34,
                },
              ]}
            >
              <View style={styles.sheetHandle} />

              {/* Header Row */}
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CheckCircle2 size={22} color="#10B981" strokeWidth={2.4} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 1.1,
                        color: '#10B981',
                      }}
                    >
                      CATALOG PUBLISHED
                    </Text>
                    <Text
                      style={{
                        fontSize: 19,
                        fontWeight: '900',
                        color: isDark ? '#FFFFFF' : '#0F172A',
                        marginTop: 2,
                      }}
                    >
                      Package Created
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: isDark ? '#94A3B8' : '#64748B',
                        marginTop: 1,
                      }}
                    >
                      Now live in your PT catalog
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => closeCreatedModal()}
                  delayPressIn={0}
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
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              {/* Package Summary Card */}
              <View
                style={{
                  marginTop: 16,
                  padding: 15,
                  borderRadius: 16,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#111827' : '#F8FAFC',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                      backgroundColor: isDark ? 'rgba(168, 85, 247, 0.16)' : '#F3E8FF',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.7,
                        color: isDark ? '#C084FC' : '#7C3AED',
                      }}
                    >
                      {createdPackage.category.toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#10B981' }}>Active</Text>
                  </View>
                </View>

                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: '900',
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    marginTop: 10,
                  }}
                >
                  {createdPackage.title}
                </Text>
                <Text
                  style={{
                    fontSize: 12.5,
                    lineHeight: 18,
                    color: isDark ? '#94A3B8' : '#475569',
                    marginTop: 4,
                  }}
                  numberOfLines={2}
                >
                  {createdPackage.description}
                </Text>

                {/* 3-Column Metrics Strip */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginTop: 14,
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: isDark ? '#1E293B' : '#E2E8F0',
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PRICE
                    </Text>
                    <Text style={{ fontSize: 14.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 3 }}>
                      ₹{createdPackage.price.toLocaleString('en-IN')}
                    </Text>
                  </View>

                  <View style={[styles.pkgMetricDivider, { backgroundColor: isDark ? '#1E293B' : '#CBD5E1' }]} />

                  <View style={{ flex: 1, paddingLeft: 12 }}>
                    <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      SESSIONS
                    </Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 3 }}>
                      {createdPackage.totalSessions} ({createdPackage.validityDays}d)
                    </Text>
                  </View>

                  <View style={[styles.pkgMetricDivider, { backgroundColor: isDark ? '#1E293B' : '#CBD5E1' }]} />

                  <View style={{ flex: 0.9, paddingLeft: 12 }}>
                    <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PER SESSION
                    </Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#10B981', marginTop: 3 }}>
                      ₹{createdPackage.perSessionPrice}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Footer Actions */}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
                <TouchableOpacity
                  onPress={() => {
                    const targetPkg = createdPackage;
                    closeCreatedModal(() => setSelectedPackage(targetPkg));
                  }}
                  delayPressIn={0}
                  activeOpacity={0.82}
                  style={{
                    flex: 1,
                    height: 46,
                    borderRadius: 12,
                    borderWidth: 1,
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Eye size={14} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }}>
                    View Details
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => closeCreatedModal()}
                  delayPressIn={0}
                  activeOpacity={0.85}
                  style={{
                    flex: 1.25,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: isDark ? '#A855F7' : '#9333EA',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Check size={15} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>Done</Text>
                </TouchableOpacity>
              </View>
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
    shadowColor: '#9333EA',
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
    shadowColor: '#3B0764',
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
    color: '#C084FC',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(192, 132, 252, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#C084FC',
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
  packageCard: {
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  pkgHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pkgTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  catTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  catTagText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  pkgDesc: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 3,
  },
  pkgMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    marginBottom: 8,
  },
  pkgMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  pkgMetricDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
  },
  pkgMetricLabel: {
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  pkgMetricVal: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
  },
  pkgFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  enrolledText: {
    fontSize: 10.5,
    fontWeight: '600',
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
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  catChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitPkgBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitPkgBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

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
  Alert,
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
  Sparkles,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const pkgStorage = new MMKV({ id: 'gymdeck_pt_packages_storage' });
const STORAGE_KEY = 'gymdeck_pt_packages_catalog';

export interface PTPackageItem {
  id: string;
  title: string;
  category: string;
  totalSessions: number;
  validityDays: number;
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

export interface InPlacePTPackagesViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlacePTPackagesView: React.FC<InPlacePTPackagesViewProps> = ({ isDark = false }) => {
  // Load packages
  const [packages, setPackages] = useState<PTPackageItem[]>(() => {
    try {
      const raw = pkgStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [
      {
        id: 'pkg-01',
        title: 'Complete Transformation Elite',
        category: 'Transformation',
        totalSessions: 24,
        validityDays: 90,
        price: 18000,
        perSessionPrice: 750,
        activeEnrolments: 8,
        description: 'Comprehensive 1-on-1 bodybuilding and fat-loss guidance with nutrition support.',
        isActive: true,
      },
      {
        id: 'pkg-02',
        title: 'Functional Mobility Sprint',
        category: 'Mobility & Rehab',
        totalSessions: 12,
        validityDays: 45,
        price: 10500,
        perSessionPrice: 875,
        activeEnrolments: 5,
        description: 'Core stability, posture alignment, and injury-prevention coaching.',
        isActive: true,
      },
      {
        id: 'pkg-03',
        title: 'Strength Foundations 36',
        category: 'Strength & Power',
        totalSessions: 36,
        validityDays: 120,
        price: 25000,
        perSessionPrice: 694,
        activeEnrolments: 4,
        description: 'Periodized barbell powerlifting and heavy athletic conditioning.',
        isActive: true,
      },
      {
        id: 'pkg-04',
        title: 'HIIT Conditioning 8',
        category: 'HIIT & Cardio',
        totalSessions: 8,
        validityDays: 30,
        price: 6500,
        perSessionPrice: 812,
        activeEnrolments: 3,
        description: 'High-intensity athletic circuit training for rapid aerobic endurance.',
        isActive: true,
      },
    ];
  });

  useEffect(() => {
    try {
      pkgStorage.set(STORAGE_KEY, JSON.stringify(packages));
    } catch (e) {
      // ignore
    }
  }, [packages]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Add Package Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('Transformation');
  const [formSessions, setFormSessions] = useState('12');
  const [formValidity, setFormValidity] = useState('45');
  const [formPrice, setFormPrice] = useState('10000');
  const [formDescription, setFormDescription] = useState('');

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

  // KPIs
  const stats = useMemo(() => {
    const total = packages.length;
    const avgPrice = total > 0 ? Math.round(packages.reduce((acc, c) => acc + c.price, 0) / total) : 0;
    const totalEnrolled = packages.reduce((acc, c) => acc + (c.activeEnrolments || 0), 0);
    const estRevenue = packages.reduce((acc, c) => acc + c.price * (c.activeEnrolments || 0), 0);
    return { total, avgPrice, totalEnrolled, estRevenue };
  }, [packages]);

  // Create Package
  const handleCreatePackage = () => {
    if (!formTitle.trim()) {
      Alert.alert('Required', 'Please enter package title.');
      return;
    }
    const ses = Number(formSessions) || 12;
    const val = Number(formValidity) || 45;
    const pr = Number(formPrice) || 10000;
    const perSes = Math.round(pr / ses);

    const newPkg: PTPackageItem = {
      id: `pkg-${Date.now().toString(36)}`,
      title: formTitle.trim(),
      category: formCategory,
      totalSessions: ses,
      validityDays: val,
      price: pr,
      perSessionPrice: perSes,
      activeEnrolments: 0,
      description: formDescription.trim() || 'Custom personal coaching tier.',
      isActive: true,
    };

    setPackages((prev) => [newPkg, ...prev]);
    setIsAddModalOpen(false);
    setFormTitle('');
    setFormDescription('');
    Alert.alert('Package Created', `${newPkg.title} is now available in your PT catalog.`);
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Action Button (No Cross Button) ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#3B0764' : '#FAF5FF', borderColor: isDark ? '#581C87' : '#E9D5FF' }]}>
            <Dumbbell size={18} color={isDark ? '#C084FC' : '#9333EA'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#C084FC' : '#9333EA' }]}>
              COACHING PORTFOLIO
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              PT Packages & Tiers
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#A855F7' : '#9333EA' }]}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Add Package</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#1E1B4B', borderColor: isDark ? '#1E293B' : '#312E81' }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="ptPkgGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#3B0764" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#2E1065" stopOpacity={0.9} />
                  <Stop offset="100%" stopColor="#0F172A" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#ptPkgGrad)" rx={18} />
              <Circle cx="88%" cy="18%" r="70" fill="none" stroke="rgba(192, 132, 252, 0.12)" strokeWidth={1.5} />
              <Circle cx="88%" cy="18%" r="45" fill="none" stroke="rgba(192, 132, 252, 0.08)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#C084FC' }]} />
              <Text style={styles.heroStatusTag}>SPECIALIZED PT CATALOG</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#C084FC" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>DYNAMIC PRICING</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>₹{stats.avgPrice.toLocaleString('en-IN')}</Text>
              <Text style={styles.heroSubLabel}>Average Ticket Per Package</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>ACTIVE SUBSCRIPTIONS</Text>
              <Text style={styles.heroRevenueAmount}>₹{stats.estRevenue.toLocaleString('en-IN')}</Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>TIERS PUBLISHED</Text>
              <Text style={styles.heroStripValue}>{stats.total} Packages</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>CLIENTS ENROLLED</Text>
              <Text style={styles.heroStripValue}>{stats.totalEnrolled} Active</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>COMMISSION SPLIT</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>Automated</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>TIERS</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(192, 132, 252, 0.15)' : '#FAF5FF' }]}>
              <Dumbbell size={12} color="#9333EA" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.total}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>In catalog</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>AVG PRICE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <Tag size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>₹{(stats.avgPrice / 1000).toFixed(1)}k</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Per course</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ENROLLED</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#DBEAFE' }]}>
              <CheckCircle2 size={12} color="#2563EB" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.totalEnrolled}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Active clients</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>REVENUE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7' }]}>
              <Sparkles size={12} color="#D97706" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>₹{(stats.estRevenue / 1000).toFixed(0)}k</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Active value</Text>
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
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: selectedCategory !== 'All Categories' ? '#A855F7' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={14} color={selectedCategory !== 'All Categories' ? '#A855F7' : isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
            <Text
              style={[
                styles.filterDropdownLabel,
                { color: selectedCategory !== 'All Categories' ? '#A855F7' : isDark ? '#CBD5E1' : '#334155' },
              ]}
              numberOfLines={1}
            >
              {selectedCategory}
            </Text>
            <ChevronDown size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Main PT Package Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredPackages.map((pkg) => {
          return (
            <View
              key={pkg.id}
              style={[
                styles.packageCard,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.pkgHeader}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.pkgTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                      {pkg.title}
                    </Text>
                    <View style={[styles.catTag, { backgroundColor: isDark ? '#3B0764' : '#FAF5FF' }]}>
                      <Text style={[styles.catTagText, { color: isDark ? '#C084FC' : '#9333EA' }]}>
                        {pkg.category}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.pkgDesc, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={2}>
                    {pkg.description}
                  </Text>
                </View>
              </View>

              {/* Price & Sessions Strip */}
              <View style={[styles.pkgMetricsStrip, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
                <View style={styles.pkgMetricCol}>
                  <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>PRICE</Text>
                  <Text style={[styles.pkgMetricVal, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                    ₹{pkg.price.toLocaleString('en-IN')}
                  </Text>
                </View>
                <View style={styles.pkgMetricDivider} />
                <View style={styles.pkgMetricCol}>
                  <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>SESSIONS</Text>
                  <Text style={[styles.pkgMetricVal, { color: isDark ? '#C084FC' : '#9333EA' }]}>
                    {pkg.totalSessions} Sessions
                  </Text>
                </View>
                <View style={styles.pkgMetricDivider} />
                <View style={styles.pkgMetricCol}>
                  <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>VALIDITY</Text>
                  <Text style={[styles.pkgMetricVal, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                    {pkg.validityDays} Days
                  </Text>
                </View>
                <View style={styles.pkgMetricDivider} />
                <View style={styles.pkgMetricCol}>
                  <Text style={[styles.pkgMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>PER SESSION</Text>
                  <Text style={[styles.pkgMetricVal, { color: '#10B981' }]}>
                    ₹{pkg.perSessionPrice}
                  </Text>
                </View>
              </View>

              <View style={styles.pkgFooterRow}>
                <Text style={[styles.enrolledText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  {pkg.activeEnrolments} Active Members enrolled in this tier
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 6. Filter Modal ── */}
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
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Filter by Category</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Select workout discipline</Text>

            <View style={{ marginTop: 14, gap: 8 }}>
              {CATEGORY_FILTERS.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.sheetOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? '#3B0764' : '#FAF5FF'
                          : isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isSelected ? '#A855F7' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => {
                      setSelectedCategory(cat);
                      setIsFilterDropdownOpen(false);
                    }}
                  >
                    <Text style={[styles.sheetOptLabel, { color: isSelected ? '#A855F7' : isDark ? '#FFFFFF' : '#0F172A' }]}>
                      {cat}
                    </Text>
                    {isSelected && <Check size={16} color="#A855F7" strokeWidth={2.8} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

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
                maxHeight: '85%',
                transform: [{ translateY: addModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Create PT Package</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Publish personal coaching offering</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>PACKAGE TITLE *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. 16 Sessions Strength Kickstart"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formTitle}
                    onChangeText={setFormTitle}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CATEGORY</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', marginTop: 4 }}>
                    {CATEGORY_FILTERS.filter((c) => c !== 'All Categories').map((c) => {
                      const isSel = formCategory === c;
                      return (
                        <TouchableOpacity
                          key={c}
                          style={[
                            styles.catChip,
                            {
                              backgroundColor: isSel ? '#9333EA' : isDark ? '#1E293B' : '#F1F5F9',
                              borderColor: isSel ? '#9333EA' : isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={() => setFormCategory(c)}
                        >
                          <Text style={[styles.catChipText, { color: isSel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                            {c}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>SESSIONS *</Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                      placeholder="12"
                      keyboardType="numeric"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formSessions}
                      onChangeText={setFormSessions}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>VALIDITY (DAYS) *</Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                      placeholder="45"
                      keyboardType="numeric"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formValidity}
                      onChangeText={setFormValidity}
                    />
                  </View>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>TOTAL PRICE (₹) *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="10000"
                    keyboardType="numeric"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formPrice}
                    onChangeText={setFormPrice}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>DESCRIPTION</Text>
                  <TextInput
                    style={[styles.textInput, { height: 64, backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="Short description of what the trainee receives..."
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    multiline
                    value={formDescription}
                    onChangeText={setFormDescription}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.submitPkgBtn, { backgroundColor: isDark ? '#A855F7' : '#9333EA' }]}
                  onPress={handleCreatePackage}
                >
                  <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={styles.submitPkgBtnText}>Publish PT Package</Text>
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

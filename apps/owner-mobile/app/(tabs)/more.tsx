/**
 * GymDeck Owner Mobile - Operations & Settings Hub
 *
 * Executive Monochrome & Professional Architecture:
 * - Obsidian Slate Command Card with real-time operational status
 * - High-clarity, unified monochrome glass tiles & icon enclosures
 * - High-end enterprise typography, precision borders, and intentional spacing
 * - Standardized corporate iconography (Lucide precision glyphs)
 * - Safe-area aware layout with native bottom navigation clearance
 * - Smooth spring-animated bottom sheet logout confirmation modal (matches Add New Member modal)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Animated,
  TouchableWithoutFeedback,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { usePullToRefresh } from '../../src/hooks/usePullToRefresh';
import Svg, { Circle, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Users,
  Dumbbell,
  CreditCard,
  BarChart3,
  Bell,
  Building2,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserCheck,
  LogOut,
  ChevronRight,
  ArrowUpRight,
  UserCog,
  Database,
  Briefcase,
  X,
  AlertTriangle,
} from 'lucide-react-native';
import { useTheme } from '../../src/theme';
import { useAuthStore } from '../../src/store/authStore';
import { ownerNotificationService } from '../../src/services/api/ownerNotificationService';
import { OwnerAnalyticsService } from '../../src/services/api/ownerAnalyticsService';
import { BrandSignatureFooter } from '../../src/components/BrandSignatureFooter';
import { AnimatedCategoryStage } from '../../src/components/ui';

const MORE_STAGE_ORDER: readonly string[] = [];

interface HubTileItemProps {
  icon: React.ComponentType<any>;
  title: string;
  subtitle: string;
  badge?: string;
  badgeType?: 'default' | 'accent' | 'danger';
  onPress: () => void;
  isLast?: boolean;
}

const HubTileItem: React.FC<HubTileItemProps> = ({
  icon: Icon,
  title,
  subtitle,
  badge,
  badgeType = 'default',
  onPress,
  isLast = false,
}) => {
  const { isDark } = useTheme();

  const getBadgeStyle = () => {
    switch (badgeType) {
      case 'danger':
        return {
          bg: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
          text: isDark ? '#F87171' : '#DC2626',
          border: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECACA',
        };
      case 'accent':
        return {
          bg: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ECFDF5',
          text: isDark ? '#34D399' : '#059669',
          border: isDark ? 'rgba(16, 185, 129, 0.3)' : '#A7F3D0',
        };
      case 'default':
      default:
        return {
          bg: isDark ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9',
          text: isDark ? '#94A3B8' : '#475569',
          border: isDark ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0',
        };
    }
  };

  const badgeStyle = getBadgeStyle();

  return (
    <TouchableOpacity
      style={[
        styles.tileRow,
        !isLast && [styles.tileRowDivider, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }],
      ]}
      onPress={onPress}
      delayPressIn={25}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
    >
      {/* Refined Executive Slate Enclosure */}
      <View
        style={[
          styles.tileIconContainer,
          {
            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
            borderColor: isDark ? '#334155' : '#E2E8F0',
          },
        ]}
      >
        <Icon
          size={17}
          color={isDark ? '#F1F5F9' : '#1E293B'}
          strokeWidth={2}
        />
      </View>

      <View style={styles.tileTextCol}>
        <View style={styles.tileTitleRow}>
          <Text style={[styles.tileTitleText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
            {title}
          </Text>
          {badge ? (
            <View
              style={[
                styles.tileBadgePill,
                {
                  backgroundColor: badgeStyle.bg,
                  borderColor: badgeStyle.border,
                },
              ]}
            >
              <Text style={[styles.tileBadgeText, { color: badgeStyle.text }]}>
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.tileSubtitleText, { color: isDark ? '#94A3B8' : '#64748B' }]}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      </View>

      <View style={[styles.tileArrowCircle, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
        <ChevronRight size={14} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
      </View>
    </TouchableOpacity>
  );
};

export default function MoreScreen() {
  const router = useRouter();
  const { layout, isDark } = useTheme();
  const { user, logout } = useAuthStore();
  const [logoutDialogVisible, setLogoutDialogVisible] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Smooth Bottom Sheet Animations (Exact match to Add New Member Modal)
  const modalBackdropAnim = useRef(new Animated.Value(0)).current;
  const modalSheetTranslateY = useRef(new Animated.Value(450)).current;

  useEffect(() => {
    if (logoutDialogVisible) {
      modalSheetTranslateY.setValue(450);
      Animated.parallel([
        Animated.timing(modalBackdropAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.spring(modalSheetTranslateY, {
          toValue: 0,
          friction: 9,
          tension: 70,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(modalBackdropAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(modalSheetTranslateY, {
          toValue: 450,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [logoutDialogVisible]);

  const closeLogoutModal = () => {
    if (isLoggingOut) return;
    Animated.parallel([
      Animated.timing(modalBackdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(modalSheetTranslateY, {
        toValue: 450,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setLogoutDialogVisible(false);
    });
  };

  // Unread notifications count
  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['owner-unread-notifications'],
    queryFn: () => ownerNotificationService.getUnreadCount(),
    refetchInterval: 30000,
    enabled: Boolean(user?.gymId),
  });

  // Overview quick stats
  const { data: overview } = useQuery({
    queryKey: ['owner-analytics-overview', user?.gymId, 'this_month'],
    queryFn: () => OwnerAnalyticsService.getOverview('this_month'),
    enabled: Boolean(user?.gymId),
  });

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      closeLogoutModal();
    } catch {
      setIsLoggingOut(false);
    }
  };

  const { refreshing, onRefresh } = usePullToRefresh();
  const initial = (user?.fullName || 'O').trim().charAt(0).toUpperCase();

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isDark ? '#080E14' : '#F4F7FB' },
      ]}
      edges={['top']}
    >
      <AnimatedCategoryStage categoryKey="more" order={MORE_STAGE_ORDER}>
      <ScrollView
        ref={(r) => {
          if (r) {
            (globalThis as any).__moreScrollRef = r;
          }
        }}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: layout.bottomNavHeight + 60 },
        ]}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={isDark ? '#34D399' : '#059669'}
            colors={[isDark ? '#34D399' : '#059669']}
          />
        }
      >
        {/* ============================================================ */}
        {/* 1. EXECUTIVE SLATE COMMAND HERO CARD                         */}
        {/* ============================================================ */}
        <View style={styles.heroSection}>
          <View style={styles.heroCardOuterWrapper}>
            {/* Precision Top-Middle Cutout */}
            <View style={styles.heroTopCutoutWrapper} pointerEvents="none">
              <View
                style={[
                  styles.heroTopCutoutNotch,
                  { backgroundColor: isDark ? '#080E14' : '#F4F7FB' },
                ]}
              />
            </View>

            <View style={styles.slateCommandCard}>
              {/* Subtle Linear Geometric Depth */}
              <View style={styles.meshAura} pointerEvents="none">
                <Svg width="100%" height="100%" viewBox="0 0 360 170" preserveAspectRatio="none" fill="none">
                  <Defs>
                    <LinearGradient id="slateHeroGrad" x1="0" y1="0" x2="1" y2="1">
                      <Stop offset="0%" stopColor="#0B132B" />
                      <Stop offset="50%" stopColor="#1E293B" />
                      <Stop offset="100%" stopColor="#0F172A" />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#slateHeroGrad)" rx="20" />
                  <Circle cx="330" cy="20" r="90" fill="#38BDF8" fillOpacity="0.08" />
                  <Circle cx="40" cy="150" r="70" fill="#10B981" fillOpacity="0.04" />
                </Svg>
              </View>

              {/* Watermark Security Insignia */}
              <View style={styles.heroWatermark} pointerEvents="none">
                <ShieldCheck size={115} color="rgba(255, 255, 255, 0.03)" strokeWidth={1.2} />
              </View>

              {/* Top Row: System Identification & Live Network Status */}
              <View style={styles.heroTopRow}>
                <View style={styles.brandTitleRow}>
                  <View style={styles.brandLogoBox}>
                    <Briefcase size={14} color="#94A3B8" strokeWidth={2.2} />
                  </View>
                  <Text style={styles.brandBadgeText}>GYMDECK ENTERPRISE</Text>
                </View>

                <View style={styles.heroSignalBadge}>
                  <View style={styles.heroLivePulseDot} />
                  <Text style={styles.heroSignalText}>ONLINE · SYNCED</Text>
                </View>
              </View>

              {/* Center Profile Row */}
              <View style={styles.heroIdentityRow}>
                <View style={styles.heroAvatarCircle}>
                  <Text style={styles.heroAvatarInitial}>{initial}</Text>
                </View>

                <View style={styles.heroIdentityTextGroup}>
                  <Text style={styles.heroMainTitle} numberOfLines={1}>
                    {user?.fullName || 'Gym Owner'}
                  </Text>
                  <Text style={styles.heroSubText} numberOfLines={1}>
                    {user?.gymName || 'Flagship Gym Facility'} · {user?.gymCode || 'GD-001'}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.heroProfileBtn}
                  onPress={() => router.push('/account' as any)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Edit Profile"
                >
                  <Text style={styles.heroProfileBtnText}>Edit</Text>
                  <ArrowUpRight size={12} color="#F8FAFC" />
                </TouchableOpacity>
              </View>

              {/* Hero Footer Meta */}
              <View style={styles.heroFooterStrip}>
                <View style={styles.heroFooterBadge}>
                  <Building2 size={12} color="#94A3B8" strokeWidth={2} />
                  <Text style={styles.heroFooterBadgeText}>
                    {user?.role || 'OWNER'} · MASTER TENANT
                  </Text>
                </View>
                <Text style={styles.heroVersionText}>v1.4.2 Production</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ============================================================ */}
        {/* 2. THREE MONOCHROME METRIC TILES                             */}
        {/* ============================================================ */}
        <View style={styles.statsStripRow}>
          {/* Tile 1: Active Staff */}
          <View style={[styles.statCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
              <Users size={14} color={isDark ? '#F1F5F9' : '#1E293B'} strokeWidth={2.2} />
            </View>
            <Text style={[styles.statValueText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              {overview?.metrics?.members?.active ?? 0}
            </Text>
            <Text style={[styles.statLabelText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              ACTIVE ROSTER
            </Text>
          </View>

          {/* Tile 2: Active Plans */}
          <View style={[styles.statCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
              <CreditCard size={14} color={isDark ? '#F1F5F9' : '#1E293B'} strokeWidth={2.2} />
            </View>
            <Text style={[styles.statValueText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              {overview?.metrics?.memberships?.activeSubscriptions ?? '—'}
            </Text>
            <Text style={[styles.statLabelText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              MEMBERSHIPS
            </Text>
          </View>

          {/* Tile 3: Pending Alerts */}
          <View style={[styles.statCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
              <Bell size={14} color={unreadCount > 0 ? (isDark ? '#F87171' : '#DC2626') : (isDark ? '#F1F5F9' : '#1E293B')} strokeWidth={2.2} />
            </View>
            <Text style={[styles.statValueText, { color: unreadCount > 0 ? (isDark ? '#F87171' : '#DC2626') : (isDark ? '#F8FAFC' : '#0F172A') }]}>
              {unreadCount}
            </Text>
            <Text style={[styles.statLabelText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              ALERTS
            </Text>
          </View>
        </View>

        {/* ============================================================ */}
        {/* 3. GROUPED SECTIONS (Professional Clean Slate Aesthetics)    */}
        {/* ============================================================ */}

        {/* SECTION A: OPERATIONS */}
        <View style={styles.sectionHeaderWrap}>
          <Text style={[styles.sectionHeading, { color: isDark ? '#94A3B8' : '#475569' }]}>
            OPERATIONS
          </Text>
        </View>
        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <HubTileItem
            icon={UserCog}
            title="Trainers & Staff"
            subtitle="Roster management, shift schedules & permissions"
            onPress={() => router.push('/trainers' as any)}
          />
          <HubTileItem
            icon={Dumbbell}
            title="Personal Training"
            subtitle="Trainer-client assignments, packages & sessions"
            onPress={() => router.push('/pt' as any)}
          />
          <HubTileItem
            icon={CreditCard}
            title="Membership Plans"
            subtitle="Tier configurations, pricing models & duration"
            onPress={() => router.push('/plans' as any)}
            isLast={true}
          />
        </View>

        {/* SECTION B: INTELLIGENCE & AUDITS */}
        <View style={styles.sectionHeaderWrap}>
          <Text style={[styles.sectionHeading, { color: isDark ? '#94A3B8' : '#475569' }]}>
            AUDITS & NOTIFICATIONS
          </Text>
        </View>
        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <HubTileItem
            icon={BarChart3}
            title="Reports & Analytics"
            subtitle="Financial audits, member growth & retention reports"
            onPress={() => router.push('/reports' as any)}
          />
          <HubTileItem
            icon={Bell}
            title="System Notifications"
            subtitle="Critical operational events, payments & system notices"
            badge={unreadCount > 0 ? `${unreadCount} New` : undefined}
            badgeType={unreadCount > 0 ? 'danger' : 'default'}
            onPress={() => router.push('/notifications' as any)}
            isLast={true}
          />
        </View>

        {/* SECTION C: INFRASTRUCTURE & SETTINGS */}
        <View style={styles.sectionHeaderWrap}>
          <Text style={[styles.sectionHeading, { color: isDark ? '#94A3B8' : '#475569' }]}>
            SYSTEM & PREFERENCES
          </Text>
        </View>
        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <HubTileItem
            icon={Building2}
            title="Facility Settings"
            subtitle="Gym profile, GST compliance, banking & contacts"
            onPress={() => router.push('/settings' as any)}
          />
          <HubTileItem
            icon={Database}
            title="Sync & Offline Engine"
            subtitle="Encrypted local database & cloud synchronization status"
            onPress={() => router.push('/sync' as any)}
          />
          <HubTileItem
            icon={ShieldCheck}
            title="Security & Devices"
            subtitle="Active credentials, authenticated sessions & logs"
            onPress={() => router.push('/security' as any)}
            isLast={true}
          />
        </View>

        {/* SECTION D: OWNER PROFILE */}
        <View style={styles.sectionHeaderWrap}>
          <Text style={[styles.sectionHeading, { color: isDark ? '#94A3B8' : '#475569' }]}>
            OWNER IDENTITY
          </Text>
        </View>
        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <HubTileItem
            icon={UserCheck}
            title="Account Profile"
            subtitle="Primary owner credentials, email & phone configuration"
            onPress={() => router.push('/account' as any)}
            isLast={true}
          />
        </View>

        {/* ============================================================ */}
        {/* 4. MINIMALIST EXECUTIVE SIGN OUT                             */}
        {/* ============================================================ */}
        <View style={styles.signoutContainer}>
          <TouchableOpacity
            style={[
              styles.signoutRow,
              {
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.04)',
                borderColor: isDark ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.15)',
              },
            ]}
            onPress={() => setLogoutDialogVisible(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Sign out of GymDeck"
          >
            <LogOut size={16} color={isDark ? '#F87171' : '#DC2626'} strokeWidth={2} />
            <Text style={[styles.signoutText, { color: isDark ? '#F87171' : '#DC2626' }]}>
              Sign Out
            </Text>
          </TouchableOpacity>
          <Text style={[styles.signoutFooterNote, { color: isDark ? '#64748B' : '#94A3B8' }]}>
            Signed in as {user?.email || user?.fullName || 'Owner'}
          </Text>
        </View>

        {/* Brand Signature Footer */}
        <BrandSignatureFooter isDark={isDark} />
      </ScrollView>
      </AnimatedCategoryStage>

      {/* ============================================================ */}
      {/* 5. SMOOTH SPRING BOTTOM SHEET CONFIRMATION MODAL             */}
      {/* (Exact match to Add New Member Modal sliding physics)       */}
      {/* ============================================================ */}
      <Modal
        visible={logoutDialogVisible}
        transparent={true}
        animationType="none"
        onRequestClose={closeLogoutModal}
        statusBarTranslucent={true}
      >
        <View style={styles.modalRoot} pointerEvents="box-none">
          {/* Smooth Fade Dim Backdrop */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: modalBackdropAnim,
                backgroundColor: 'rgba(0, 0, 0, 0.55)',
              },
            ]}
          >
            <TouchableWithoutFeedback onPress={closeLogoutModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          {/* Bottom Sheet Card sliding up with spring physics */}
          <Animated.View
            style={[
              styles.sheetContainer,
              {
                transform: [{ translateY: modalSheetTranslateY }],
              },
            ]}
            pointerEvents="box-none"
          >
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.sheetCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {/* Drag Handle Bar */}
                <View style={styles.dragHandleContainer}>
                  <View
                    style={[
                      styles.dragHandle,
                      { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                    ]}
                  />
                </View>

                {/* Modal Header Row */}
                <View style={[styles.modalHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                  <View style={styles.modalHeaderTitleGroup}>
                    <Text style={styles.modalKicker}>TERMINAL SECURITY</Text>
                    <Text style={[styles.modalTitleText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                      Sign Out of Session
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeLogoutModal}
                    disabled={isLoggingOut}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={[
                      styles.modalCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                {/* Modal Body / Information Callout */}
                <View style={styles.modalBodyContent}>
                  <View
                    style={[
                      styles.modalAlertBox,
                      {
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : '#FEF2F2',
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FECACA',
                      },
                    ]}
                  >
                    <AlertTriangle size={18} color="#EF4444" strokeWidth={2.2} style={{ marginTop: 2, marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalAlertTitle, { color: isDark ? '#F87171' : '#B91C1C' }]}>
                        Active Session Termination
                      </Text>
                      <Text style={[styles.modalAlertDescription, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                        You will be logged out of <Text style={{ fontWeight: '800' }}>{user?.fullName || 'this account'}</Text> on this device. Offline synced data remains safely encrypted on disk.
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Modal Actions Footer */}
                <View style={[styles.modalFooterRow, { borderTopColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                  <TouchableOpacity
                    style={[
                      styles.modalCancelBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={closeLogoutModal}
                    disabled={isLoggingOut}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.modalCancelBtnText, { color: isDark ? '#E2E8F0' : '#475569' }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.modalConfirmBtn}
                    onPress={handleLogout}
                    disabled={isLoggingOut}
                    activeOpacity={0.8}
                  >
                    {isLoggingOut ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <LogOut size={16} color="#FFFFFF" strokeWidth={2.2} style={{ marginRight: 6 }} />
                        <Text style={styles.modalConfirmBtnText}>
                          Sign Out Now
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },

  /* 1. Hero Command Card */
  heroSection: {
    marginTop: 4,
    marginBottom: 14,
  },
  heroCardOuterWrapper: {
    position: 'relative',
    width: '100%',
  },
  heroTopCutoutWrapper: {
    position: 'absolute',
    top: -1,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  heroTopCutoutNotch: {
    width: 60,
    height: 7,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  slateCommandCard: {
    width: '100%',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#334155',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  meshAura: {
    ...StyleSheet.absoluteFill,
  },
  heroWatermark: {
    position: 'absolute',
    bottom: -15,
    right: -10,
    zIndex: 1,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
    marginBottom: 14,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogoBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
  },
  heroSignalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  heroLivePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  heroSignalText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.5,
  },

  heroIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
    marginBottom: 14,
  },
  heroAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0F172A',
    borderWidth: 1.5,
    borderColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  heroAvatarInitial: {
    fontSize: 18,
    fontWeight: '900',
    color: '#F8FAFC',
  },
  heroIdentityTextGroup: {
    flex: 1,
    justifyContent: 'center',
  },
  heroMainTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSubText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  heroProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  heroProfileBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  heroFooterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 2,
  },
  heroFooterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroFooterBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#CBD5E1',
    letterSpacing: 0.4,
  },
  heroVersionText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },

  /* 2. Metric Tiles */
  statsStripRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  statIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statValueText: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  statLabelText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 2,
    textAlign: 'center',
  },

  /* 3. Grouped Cards */
  sectionHeaderWrap: {
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  sectionHeading: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  groupedCard: {
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  tileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  tileRowDivider: {
    borderBottomWidth: 1,
  },
  tileIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  tileTextCol: {
    flex: 1,
    justifyContent: 'center',
  },
  tileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tileTitleText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.15,
  },
  tileSubtitleText: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  tileBadgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  tileBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  tileArrowCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  /* 4. Minimalist Executive Sign Out */
  signoutContainer: {
    marginTop: 10,
    marginBottom: 20,
    alignItems: 'center',
  },
  signoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  signoutText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  signoutFooterNote: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 8,
    letterSpacing: -0.1,
  },

  /* 5. Smooth Spring Modal */
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '90%',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingBottom: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 20,
  },
  dragHandleContainer: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
  },
  dragHandle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  modalHeaderTitleGroup: {
    flex: 1,
    paddingRight: 12,
  },
  modalKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#EF4444',
    letterSpacing: 0.8,
  },
  modalTitleText: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBodyContent: {
    paddingVertical: 16,
  },
  modalAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  modalAlertTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },
  modalAlertDescription: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
  modalFooterRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalConfirmBtn: {
    flex: 1.2,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  modalConfirmBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
});

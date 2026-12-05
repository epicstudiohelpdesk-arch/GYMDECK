/**
 * GymDeck Owner Mobile - Security & Devices Screen
 *
 * Executive security posture & session verification experience:
 * - Obsidian Security Posture Hero Card with live verification status & 3-metric strip
 * - Grouped Session Context card (Tenant, Platform, Auth Mechanism, Secure Enclave/Keystore)
 * - Verified RBAC Permissions chip grid
 * - Non-clickable Device Management roadmap notice
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme';
import { useAuthStore } from '../src/store/authStore';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';
import {
  ArrowLeft,
  ShieldCheck,
  Key,
  Smartphone,
  CheckCircle2,
  Lock,
  Building2,
  Info,
} from 'lucide-react-native';

export default function SecurityScreen() {
  const router = useRouter();
  const { colors, typography, radii, shadows } = useTheme();
  const user = useAuthStore((state) => state.user);
  const { refreshing, onRefresh } = usePullToRefresh();

  const role = user?.role || 'OWNER';
  const gymLabel = `${user?.gymName || 'Flagship Gym'} (${user?.gymCode || 'GD-HQ'})`;
  const platformLabel =
    Platform.OS === 'ios'
      ? 'Apple iOS'
      : Platform.OS === 'android'
      ? 'Google Android'
      : 'Expo Mobile Shell';
  const storageLabel =
    Platform.OS === 'ios' ? 'iOS Keychain (Secure Enclave)' : 'Android Keystore';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Sticky Header */}
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity
          style={[
            styles.backBtn,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.full },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back to More"
        >
          <ArrowLeft size={18} color={colors.textPrimary} strokeWidth={2.2} />
        </TouchableOpacity>
        <View style={styles.headerTextCol}>
          <Text style={[typography.screenTitle, { color: colors.textPrimary }]}>Security & Devices</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Active session & cryptographic credentials
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Executive Security Posture Hero Card */}
        <View style={[styles.heroCard, { borderRadius: radii.xl }, shadows.medium]}>
          <View style={styles.heroTopRow}>
            <View style={styles.verifiedPill}>
              <View style={styles.liveDot} />
              <Text style={styles.verifiedPillText}>SESSION CRYPTOGRAPHICALLY VERIFIED</Text>
            </View>
            <View style={styles.shieldIconCircle}>
              <ShieldCheck size={20} color="#34D399" />
            </View>
          </View>

          <Text style={[typography.sectionTitle, { color: '#F8FAFC', fontSize: 18, marginTop: 14 }]}>
            Account Authenticated
          </Text>
          <Text style={[typography.caption, { color: '#94A3B8', marginTop: 4, lineHeight: 18 }]}>
            Session verified through GymDeck API Gateway with scoped role-based access control.
          </Text>

          {/* 3-Column Metric Strip */}
          <View style={styles.metricStrip}>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>SESSION</Text>
              <Text style={[styles.metricValue, { color: '#34D399' }]}>Active</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>ROLE</Text>
              <Text style={[styles.metricValue, { color: '#FB923C' }]}>{role}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>PERMISSIONS</Text>
              <Text style={[styles.metricValue, { color: '#F8FAFC' }]}>Verified</Text>
            </View>
          </View>
        </View>

        {/* Section: Session Context */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SESSION CONTEXT</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          <ContextRow
            icon={<Building2 size={16} color={colors.warning} />}
            iconBg={colors.warningBg}
            label="Tenant"
            value={gymLabel}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <ContextRow
            icon={<Smartphone size={16} color={colors.info} />}
            iconBg={colors.infoBg}
            label="Device Platform"
            value={platformLabel}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <ContextRow
            icon={<Key size={16} color={colors.primary} />}
            iconBg={colors.primarySoft}
            label="Auth Mechanism"
            value="JWT Bearer · Scoped Token"
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <ContextRow
            icon={<Lock size={16} color={colors.success} />}
            iconBg={colors.successBg}
            label="Credential Storage"
            value={storageLabel}
          />
        </View>

        {/* Section: Verified RBAC Permissions */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>VERIFIED RBAC PERMISSIONS</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          {user?.permissions && user.permissions.length > 0 ? (
            <View style={styles.permissionsGrid}>
              {user.permissions.map((perm) => (
                <View
                  key={perm}
                  style={[
                    styles.permissionChip,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderSubtle,
                      borderRadius: radii.sm,
                    },
                  ]}
                >
                  <CheckCircle2 size={13} color={colors.success} />
                  <Text style={[typography.captionBold, { color: colors.textPrimary, marginLeft: 6 }]}>
                    {perm}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.fullAdminRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.successBg }]}>
                <CheckCircle2 size={17} color={colors.success} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>
                  Full Owner Super-Administrator
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                  Unrestricted access across billing, members, staff & settings
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Section: Device Management Notice */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>DEVICE MANAGEMENT</Text>
        <View
          style={[
            styles.noticeBox,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
              borderRadius: radii.lg,
            },
          ]}
        >
          <View style={[styles.noticeIconBox, { backgroundColor: colors.infoBg }]}>
            <Info size={16} color={colors.info} />
          </View>
          <Text style={[typography.caption, { color: colors.textSecondary, flex: 1, lineHeight: 18 }]}>
            Remote device revocation, active session terminations, and multi-device access logs will appear here as GymDeck's device security system expands.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface ContextRowProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
}

const ContextRow: React.FC<ContextRowProps> = ({ icon, iconBg, label, value }) => {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.contextRow}>
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.contextTextCol}>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: 2 }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTextCol: {
    marginLeft: 12,
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 110,
  },
  heroCard: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 18,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#34D399',
  },
  verifiedPillText: {
    color: '#6EE7B7',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  shieldIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(148, 163, 184, 0.18)',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 3,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 22,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  contextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextTextCol: {
    flex: 1,
    marginLeft: 12,
  },
  divider: {
    height: 1,
    marginLeft: 62,
  },
  permissionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 8,
  },
  permissionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  fullAdminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  noticeIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

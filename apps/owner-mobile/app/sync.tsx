/**
 * GymDeck Owner Mobile - Sync & Offline Engine Screen
 *
 * Executive telemetry dashboard for bidirectional local SQLCipher ↔ Cloud sync:
 * - Dark Obsidian Engine Status Hero Card with live state badge & Sync Now CTA
 * - 2x2 Outbox Mutation Queue KPI Grid (Pending, In-Flight, Acknowledged, Failures)
 * - Incremental Pull & Durable Cursor timeline card
 * - Encrypted Storage & Hardware Identity parameters card
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme';
import { useAuthStore } from '../src/store/authStore';
import { syncManager, SyncDiagnostics } from '../src/services/sync';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';
import {
  ArrowLeft,
  RefreshCw,
  Building2,
  Database,
  ArrowDownUp,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Zap,
  Smartphone,
  UploadCloud,
  DownloadCloud,
} from 'lucide-react-native';

export default function SyncStatusScreen() {
  const router = useRouter();
  const { colors, typography, radii, shadows } = useTheme();
  const user = useAuthStore((state) => state.user);

  const [diagnostics, setDiagnostics] = useState<SyncDiagnostics | null>(null);
  const [isSyncingManual, setIsSyncingManual] = useState(false);

  const { refreshing, onRefresh } = usePullToRefresh([
    async () => {
      const diag = await syncManager.getDiagnostics();
      setDiagnostics(diag);
    },
  ]);

  useEffect(() => {
    syncManager.getDiagnostics().then(setDiagnostics).catch(() => {});
    const unsubscribe = syncManager.onSyncStateChange((diag) => {
      setDiagnostics(diag);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleSyncNow = async () => {
    setIsSyncingManual(true);
    try {
      const result = await syncManager.synchronize('user_manual_trigger');
      setDiagnostics(result);
    } catch {
      // Handled in syncManager
    } finally {
      setIsSyncingManual(false);
    }
  };

  const isSyncing = isSyncingManual || diagnostics?.syncState === 'SYNCING';

  const getStatusBadge = () => {
    if (!diagnostics) {
      return {
        label: 'INITIALIZING',
        dotColor: '#94A3B8',
        textColor: '#CBD5E1',
        bgColor: 'rgba(148, 163, 184, 0.14)',
        borderColor: 'rgba(148, 163, 184, 0.3)',
      };
    }
    if (isSyncing) {
      return {
        label: 'SYNCING NOW',
        dotColor: '#FB923C',
        textColor: '#FDBA74',
        bgColor: 'rgba(234, 67, 3, 0.2)',
        borderColor: 'rgba(234, 67, 3, 0.45)',
      };
    }
    if (diagnostics.syncState === 'OFFLINE') {
      return {
        label: 'OFFLINE MODE',
        dotColor: '#FBBF24',
        textColor: '#FDE68A',
        bgColor: 'rgba(245, 158, 11, 0.18)',
        borderColor: 'rgba(245, 158, 11, 0.4)',
      };
    }
    if (diagnostics.syncState === 'AUTH_ERROR') {
      return {
        label: 'AUTH EXPIRED',
        dotColor: '#F87171',
        textColor: '#FECACA',
        bgColor: 'rgba(239, 68, 68, 0.18)',
        borderColor: 'rgba(239, 68, 68, 0.4)',
      };
    }
    if (diagnostics.syncState === 'ERROR') {
      return {
        label: 'SYNC ERROR',
        dotColor: '#F87171',
        textColor: '#FECACA',
        bgColor: 'rgba(239, 68, 68, 0.18)',
        borderColor: 'rgba(239, 68, 68, 0.4)',
      };
    }
    if (diagnostics.pendingOutboxCount > 0) {
      return {
        label: `${diagnostics.pendingOutboxCount} PENDING`,
        dotColor: '#FBBF24',
        textColor: '#FDE68A',
        bgColor: 'rgba(245, 158, 11, 0.18)',
        borderColor: 'rgba(245, 158, 11, 0.4)',
      };
    }
    return {
      label: 'FULLY SYNCHRONIZED',
      dotColor: '#34D399',
      textColor: '#6EE7B7',
      bgColor: 'rgba(16, 185, 129, 0.18)',
      borderColor: 'rgba(16, 185, 129, 0.4)',
    };
  };

  const statusBadge = getStatusBadge();
  const totalFailures =
    (diagnostics?.retryableFailureCount ?? 0) + (diagnostics?.permanentFailureCount ?? 0);

  const formatTime = (iso?: string | null) => {
    if (!iso) return 'Never';
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return 'Unknown';
    }
  };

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
          <Text style={[typography.screenTitle, { color: colors.textPrimary }]}>Sync & Offline Engine</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Encrypted local vault & cloud synchronization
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
        {/* Executive Engine Status Hero Card */}
        <View style={[styles.heroCard, { borderRadius: radii.xl }, shadows.medium]}>
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: statusBadge.bgColor, borderColor: statusBadge.borderColor },
              ]}
            >
              <View style={[styles.statusDot, { backgroundColor: statusBadge.dotColor }]} />
              <Text style={[styles.statusPillText, { color: statusBadge.textColor }]}>
                {statusBadge.label}
              </Text>
            </View>
            <View style={styles.cursorChip}>
              <Text style={styles.cursorChipText}>SEQ #{diagnostics?.currentCursor ?? 0}</Text>
            </View>
          </View>

          <Text style={[typography.sectionTitle, { color: '#F8FAFC', fontSize: 18, marginTop: 14 }]}>
            Local SQLCipher ↔ GymDeck Cloud
          </Text>
          <Text style={[typography.caption, { color: '#94A3B8', marginTop: 4, lineHeight: 18 }]}>
            Mutations commit immediately to encrypted SQLite on-device and reconcile with Cloud PostgreSQL.
          </Text>

          <TouchableOpacity
            style={[
              styles.syncNowBtn,
              {
                backgroundColor: colors.primary,
                borderRadius: radii.md,
                opacity: isSyncing ? 0.8 : 1,
              },
            ]}
            onPress={handleSyncNow}
            disabled={isSyncing}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Synchronize now"
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <RefreshCw size={16} color={colors.textOnPrimary} strokeWidth={2.2} />
            )}
            <Text style={[typography.button, { color: colors.textOnPrimary, marginLeft: 8, fontSize: 14 }]}>
              {isSyncing ? 'Synchronizing...' : 'Sync Now'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Section: Outbox Mutation Queue (2x2 Grid) */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>OUTBOX MUTATION QUEUE</Text>
        <View style={styles.gridRow}>
          <KpiTile
            icon={<Clock size={16} color={colors.warning} />}
            iconBg={colors.warningBg}
            label="Pending"
            value={String(diagnostics?.pendingOutboxCount ?? 0)}
            sublabel="Queued locally"
          />
          <KpiTile
            icon={<Zap size={16} color={colors.primary} />}
            iconBg={colors.primarySoft}
            label="In-Flight"
            value={String(diagnostics?.inFlightCount ?? 0)}
            sublabel="Active batches"
          />
        </View>
        <View style={[styles.gridRow, { marginTop: 10 }]}>
          <KpiTile
            icon={<CheckCircle2 size={16} color={colors.success} />}
            iconBg={colors.successBg}
            label="Acknowledged"
            value={String(diagnostics?.acknowledgedCount ?? 0)}
            sublabel="Cloud confirmed"
          />
          <KpiTile
            icon={<AlertTriangle size={16} color={totalFailures > 0 ? colors.danger : colors.textMuted} />}
            iconBg={totalFailures > 0 ? colors.dangerBg : colors.surfaceSubtle}
            label="Failures"
            value={String(totalFailures)}
            sublabel={`${diagnostics?.retryableFailureCount ?? 0} retry · ${diagnostics?.permanentFailureCount ?? 0} perm`}
          />
        </View>

        {/* Section: Incremental Pull & Cursor */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>INCREMENTAL PULL & TIMELINE</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          <TelemetryRow
            icon={<ArrowDownUp size={16} color={colors.primary} />}
            iconBg={colors.primarySoft}
            label="Durable Sequence Cursor"
            value={`Sequence #${diagnostics?.currentCursor ?? 0}`}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <TelemetryRow
            icon={<UploadCloud size={16} color={colors.info} />}
            iconBg={colors.infoBg}
            label="Last Push Completed"
            value={formatTime(diagnostics?.lastSuccessfulPushAt)}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <TelemetryRow
            icon={<DownloadCloud size={16} color={colors.success} />}
            iconBg={colors.successBg}
            label="Last Pull Completed"
            value={formatTime(diagnostics?.lastSuccessfulPullAt)}
          />
        </View>

        {/* Section: Storage & Hardware Identity */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>STORAGE & IDENTITY</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          <TelemetryRow
            icon={<Building2 size={16} color={colors.warning} />}
            iconBg={colors.warningBg}
            label="Tenant Branch"
            value={`${user?.gymName || 'Local Vault'} (${user?.gymCode || 'GD-DEV'})`}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <TelemetryRow
            icon={<Database size={16} color={colors.primary} />}
            iconBg={colors.primarySoft}
            label="Local Engine"
            value="SQLCipher AES-256"
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <TelemetryRow
            icon={<Smartphone size={16} color={colors.textSecondary} />}
            iconBg={colors.surfaceSubtle}
            label="Device ID"
            value={diagnostics?.activeDeviceId ? `${diagnostics.activeDeviceId.slice(0, 14)}…` : 'Registered'}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <TelemetryRow
            icon={<ShieldCheck size={16} color={colors.success} />}
            iconBg={colors.successBg}
            label="Transport Security"
            value="Scoped JWT + TLS"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface KpiTileProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sublabel: string;
}

const KpiTile: React.FC<KpiTileProps> = ({ icon, iconBg, label, value, sublabel }) => {
  const { colors, typography, radii, shadows } = useTheme();
  return (
    <View
      style={[
        styles.kpiTile,
        { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
        shadows.low,
      ]}
    >
      <View style={styles.kpiHeader}>
        <View style={[styles.kpiIconBox, { backgroundColor: iconBg }]}>{icon}</View>
        <Text style={[typography.captionBold, { color: colors.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[typography.kpiNumber, { color: colors.textPrimary, marginTop: 10 }]}>{value}</Text>
      <Text style={[typography.caption, { color: colors.textMuted, marginTop: 2 }]} numberOfLines={1}>
        {sublabel}
      </Text>
    </View>
  );
};

interface TelemetryRowProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
}

const TelemetryRow: React.FC<TelemetryRowProps> = ({ icon, iconBg, label, value }) => {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.telemetryRow}>
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <Text style={[typography.bodySecondary, { color: colors.textSecondary, flex: 1, marginLeft: 12 }]}>
        {label}
      </Text>
      <Text style={[typography.bodyBold, { color: colors.textPrimary, marginLeft: 8 }]} numberOfLines={1}>
        {value}
      </Text>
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
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  cursorChip: {
    backgroundColor: 'rgba(148, 163, 184, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cursorChipText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  syncNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 22,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiTile: {
    flex: 1,
    padding: 14,
    borderWidth: 1,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kpiIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    marginLeft: 60,
  },
});

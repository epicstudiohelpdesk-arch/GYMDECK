/**
 * GymDeck Owner Mobile - Reports & Analytics Screen
 *
 * Executive Business Intelligence & Operational Workspaces:
 * - Live data-backed Analytics Overview via OwnerAnalyticsService
 * - Interactive period selector (Today, This Week, This Month)
 * - Dark Obsidian Revenue & Performance Hero Card
 * - 2x2 Operational KPI Grid (Active Members, Check-ins, Expiring Soon, PT Sessions)
 * - Direct shortcuts to live operational workspaces (/finance, /attendance, /members, /trainers)
 * - Transparent roadmap for upcoming exportable BI modules
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '../src/theme';
import { OwnerAnalyticsService } from '../src/services/api/ownerAnalyticsService';
import { formatCurrency } from '../src/utils/currency';
import { refreshAppRealTime } from '../src/hooks/usePullToRefresh';
import {
  ArrowLeft,
  BarChart3,
  Wallet,
  CalendarCheck,
  Users,
  Award,
  ChevronRight,
  TrendingUp,
  Clock,
  FileSpreadsheet,
  Layers,
} from 'lucide-react-native';

type RangePreset = 'today' | 'this_week' | 'this_month';

const RANGE_OPTIONS: { label: string; value: RangePreset }[] = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'this_week' },
  { label: 'This Month', value: 'this_month' },
];

export default function ReportsScreen() {
  const router = useRouter();
  const { colors, typography, radii, shadows } = useTheme();
  const [range, setRange] = useState<RangePreset>('this_month');

  const {
    data: analytics,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['owner-analytics-overview', range],
    queryFn: () => OwnerAnalyticsService.getOverview(range),
  });

  const handleRefresh = useCallback(async () => {
    await refreshAppRealTime([refetch]);
  }, [refetch]);

  const metrics = analytics?.metrics;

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
          <Text style={[typography.screenTitle, { color: colors.textPrimary }]}>Reports & Analytics</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Live gym performance & operational intelligence
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Segmented Range Selector */}
        <View
          style={[
            styles.segmentedBar,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
              borderRadius: radii.md,
            },
          ]}
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: colors.surface,
                    borderRadius: radii.sm,
                    ...shadows.low,
                  },
                ]}
                onPress={() => setRange(opt.value)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    typography.captionBold,
                    { color: active ? colors.textPrimary : colors.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Executive Revenue & Performance Hero Card */}
        <View style={[styles.heroCard, { borderRadius: radii.xl }, shadows.medium]}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroPill}>
              <BarChart3 size={12} color="#FB923C" />
              <Text style={styles.heroPillText}>NET REVENUE</Text>
            </View>
            {isLoading ? (
              <ActivityIndicator size="small" color="#FB923C" />
            ) : (
              <Text style={styles.heroPeriodText}>
                {analytics?.period?.from && analytics?.period?.to
                  ? `${analytics.period.from} → ${analytics.period.to}`
                  : range.replace('_', ' ').toUpperCase()}
              </Text>
            )}
          </View>

          <Text style={[typography.display, { color: '#F8FAFC', fontSize: 30, marginTop: 12 }]}>
            {formatCurrency(metrics?.financial?.netPaid ?? 0)}
          </Text>
          <Text style={[typography.caption, { color: '#94A3B8', marginTop: 4 }]}>
            Gross {formatCurrency(metrics?.financial?.grossPaid ?? 0)} · Refunds{' '}
            {formatCurrency(metrics?.financial?.refunds ?? 0)} ·{' '}
            {metrics?.financial?.transactionCount ?? 0} txns
          </Text>

          <View style={styles.heroFooter}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>NEW MEMBERS</Text>
              <Text style={styles.heroStatValue}>+{metrics?.members?.newInPeriod ?? 0}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>RENEWALS</Text>
              <Text style={styles.heroStatValue}>{metrics?.memberships?.renewalsInPeriod ?? 0}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>DAILY AVG VISITS</Text>
              <Text style={styles.heroStatValue}>
                {Math.round(metrics?.attendance?.dailyAverage ?? 0)}
              </Text>
            </View>
          </View>
        </View>

        {/* 2x2 Operational KPI Grid */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>KEY METRICS</Text>
        <View style={styles.gridRow}>
          <StatTile
            icon={<Users size={16} color={colors.primary} />}
            iconBg={colors.primarySoft}
            label="Active Members"
            value={String(metrics?.members?.active ?? 0)}
            sublabel={`of ${metrics?.members?.total ?? 0} total`}
          />
          <StatTile
            icon={<CalendarCheck size={16} color={colors.success} />}
            iconBg={colors.successBg}
            label="Total Check-ins"
            value={String(metrics?.attendance?.totalCheckins ?? 0)}
            sublabel={`${metrics?.attendance?.todayCheckins ?? 0} today`}
          />
        </View>
        <View style={[styles.gridRow, { marginTop: 10 }]}>
          <StatTile
            icon={<Clock size={16} color={colors.warning} />}
            iconBg={colors.warningBg}
            label="Expiring Soon"
            value={String(metrics?.memberships?.expiringSoon ?? 0)}
            sublabel="Needs renewal"
          />
          <StatTile
            icon={<Award size={16} color={colors.info} />}
            iconBg={colors.infoBg}
            label="PT Sessions"
            value={String(metrics?.trainers?.completedSessions ?? 0)}
            sublabel={`${metrics?.trainers?.activeTrainers ?? 0} active coaches`}
          />
        </View>

        {/* Section: Live Operational Workspaces */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          LIVE OPERATIONAL WORKSPACES
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          <WorkspaceRow
            icon={<Wallet size={17} color={colors.primary} />}
            iconBg={colors.primarySoft}
            title="Financial Ledger"
            subtitle="Collections, refunds, dues & receipts"
            onPress={() => router.push('/finance' as any)}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <WorkspaceRow
            icon={<CalendarCheck size={17} color={colors.success} />}
            iconBg={colors.successBg}
            title="Attendance Roster"
            subtitle="Live floor occupancy & daily headcounts"
            onPress={() => router.push('/attendance' as any)}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <WorkspaceRow
            icon={<Users size={17} color={colors.info} />}
            iconBg={colors.infoBg}
            title="Member Directory"
            subtitle="Subscription tiers, expiry & rosters"
            onPress={() => router.push('/members' as any)}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <WorkspaceRow
            icon={<Award size={17} color={colors.warning} />}
            iconBg={colors.warningBg}
            title="Coaching Staff"
            subtitle="Trainer rosters, PT packages & rates"
            onPress={() => router.push('/trainers' as any)}
          />
        </View>

        {/* Section: Upcoming BI Exports */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          UPCOMING BI MODULES
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          <PlannedRow
            icon={<TrendingUp size={16} color={colors.textSecondary} />}
            title="Retention & Cohort Curves"
            subtitle="Churn velocity & multi-month renewal cohorts"
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <PlannedRow
            icon={<FileSpreadsheet size={16} color={colors.textSecondary} />}
            title="CSV & PDF Audit Exports"
            subtitle="Accountant-ready tax & ledger statements"
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <PlannedRow
            icon={<Layers size={16} color={colors.textSecondary} />}
            title="Multi-Branch Rollups"
            subtitle="Consolidated performance across locations"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface StatTileProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sublabel: string;
}

const StatTile: React.FC<StatTileProps> = ({ icon, iconBg, label, value, sublabel }) => {
  const { colors, typography, radii, shadows } = useTheme();
  return (
    <View
      style={[
        styles.statTile,
        { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
        shadows.low,
      ]}
    >
      <View style={styles.statHeader}>
        <View style={[styles.statIconBox, { backgroundColor: iconBg }]}>{icon}</View>
        <Text style={[typography.captionBold, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[typography.kpiNumber, { color: colors.textPrimary, marginTop: 10 }]}>{value}</Text>
      <Text style={[typography.caption, { color: colors.textMuted, marginTop: 2 }]} numberOfLines={1}>
        {sublabel}
      </Text>
    </View>
  );
};

interface WorkspaceRowProps {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}

const WorkspaceRow: React.FC<WorkspaceRowProps> = ({ icon, iconBg, title, subtitle, onPress }) => {
  const { colors, typography } = useTheme();
  return (
    <TouchableOpacity
      style={styles.workspaceRow}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`Open ${title}`}
    >
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.workspaceTextCol}>
        <Text style={[typography.cardTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );
};

interface PlannedRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}

const PlannedRow: React.FC<PlannedRowProps> = ({ icon, title, subtitle }) => {
  const { colors, typography, radii } = useTheme();
  return (
    <View style={styles.workspaceRow}>
      <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle }]}>{icon}</View>
      <View style={styles.workspaceTextCol}>
        <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <View
        style={[
          styles.plannedPill,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderSubtle, borderRadius: radii.full },
        ]}
      >
        <Text style={[typography.captionBold, { color: colors.textMuted, fontSize: 10 }]}>Planned</Text>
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
  segmentedBar: {
    flexDirection: 'row',
    padding: 4,
    borderWidth: 1,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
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
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(234, 67, 3, 0.2)',
    borderColor: 'rgba(234, 67, 3, 0.4)',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 5,
  },
  heroPillText: {
    color: '#FB923C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  heroPeriodText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(148, 163, 184, 0.18)',
  },
  heroStatLabel: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  heroStatValue: {
    color: '#F8FAFC',
    fontSize: 15,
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
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    padding: 14,
    borderWidth: 1,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statIconBox: {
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
  workspaceRow: {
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
  workspaceTextCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  divider: {
    height: 1,
    marginLeft: 62,
  },
  plannedPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
  },
});

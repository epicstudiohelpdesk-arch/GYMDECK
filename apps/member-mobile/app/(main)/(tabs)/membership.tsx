/**
 * GymDeck Member Mobile — Membership & Plans Tab
 * Obsidian Charcoal + Volt-Lime Plan Hero Card with Circular Days Gauge + Lavender/Coral Bento
 */

import React from 'react';
import {
  ScrollView,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import {
  CreditCard,
  Calendar,
  CheckCircle2,
  ChevronRight,
  QrCode,
  ShoppingBag,
  Sparkles,
} from 'lucide-react-native';
import { useMemberDashboard } from '../../../src/hooks';
import { GradientPanel } from '../../../src/components/common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII, M_SHADOW } from '../../../src/theme/memberTheme';

export default function MembershipScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: dashboard, refetch, isRefetching } = useMemberDashboard();

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 28;

  const membership = dashboard?.membership;
  const isLinked = Boolean(dashboard?.gym?.name);
  const planName = membership?.planName || (isLinked ? 'Connected Membership' : 'No Active Gym Plan');
  const status = membership?.status || (isLinked ? 'ACTIVE' : 'UNLINKED');
  const daysRemaining = membership?.daysRemaining ?? 0;
  const pct = Math.min(100, Math.round((Math.min(daysRemaining, 30) / 30) * 100));

  const ringSize = 54;
  const stroke = 5;
  const r = (ringSize - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct / 100);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { refetch(); }}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        <Text style={styles.eyebrow}>SUBSCRIPTION</Text>
        <Text style={styles.title}>Your Membership</Text>

        {/* Volt-Lime Hero Plan Card */}
        <GradientPanel
          colors={[M_COLORS.lime, M_COLORS.limeEnd]}
          borderRadius={M_RADII.xl}
          style={styles.planCard}
        >
          <View style={styles.planHeader}>
            <View style={styles.planIconBox}>
              <Sparkles size={18} color={M_COLORS.lime} />
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{status}</Text>
            </View>
          </View>

          <View style={styles.planMainRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.planName}>{planName}</Text>
              <Text style={styles.planSub}>
                {isLinked
                  ? 'Full access to gym floor, group classes & digital check-in'
                  : 'Standalone mode — connect any GymDeck facility whenever ready'}
              </Text>
            </View>
            <View style={styles.ringWrap}>
              <Svg width={ringSize} height={ringSize}>
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={r}
                  stroke="rgba(18,19,21,0.16)"
                  strokeWidth={stroke}
                  fill="none"
                />
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={r}
                  stroke={M_COLORS.darkInk}
                  strokeWidth={stroke}
                  strokeDasharray={`${circ}`}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  rotation="-90"
                  origin={`${ringSize / 2}, ${ringSize / 2}`}
                  fill="none"
                />
              </Svg>
              <Text style={[styles.ringText, M_FONT.tabular]}>{daysRemaining}d</Text>
            </View>
          </View>

          <View style={styles.daysBox}>
            <Text style={[styles.daysNum, M_FONT.tabular]}>{daysRemaining}</Text>
            <Text style={styles.daysLabel}>days remaining in current cycle</Text>
          </View>
        </GradientPanel>

        {/* Plan Details Bento */}
        <View style={styles.detailsCard}>
          <View style={styles.detailRow}>
            <View style={[styles.detailIcon, { backgroundColor: M_COLORS.lavenderSoft }]}>
              <Calendar size={16} color={M_COLORS.lavenderInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Billing Cycle</Text>
              <Text style={styles.detailVal}>Active Auto-Track</Text>
            </View>
            <CheckCircle2 size={17} color={M_COLORS.mintDeep} />
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={[styles.detailIcon, { backgroundColor: M_COLORS.limeSoft }]}>
              <CreditCard size={16} color={M_COLORS.limeInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Billing & Dues</Text>
              <Text style={styles.detailVal}>
                {isLinked ? 'Managed via Connected Gym' : 'Standalone Mode · No Gym Linked'}
              </Text>
            </View>
            <CheckCircle2 size={17} color={M_COLORS.mintDeep} />
          </View>
        </View>

        {/* Gym Services */}
        <View style={[styles.detailsCard, { marginTop: 12 }]}>
          <TouchableOpacity
            style={styles.detailRow}
            onPress={() => router.push('/details/gym-payments' as any)}
            activeOpacity={0.8}
          >
            <View style={[styles.detailIcon, { backgroundColor: M_COLORS.coralSoft }]}>
              <CreditCard size={16} color={M_COLORS.coral} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Fee Payment</Text>
              <Text style={styles.detailVal}>Submit Payment Proof</Text>
            </View>
            <ChevronRight size={17} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.detailRow}
            onPress={() => router.push('/details/gym-store' as any)}
            activeOpacity={0.8}
          >
            <View style={[styles.detailIcon, { backgroundColor: M_COLORS.lavenderSoft }]}>
              <ShoppingBag size={16} color={M_COLORS.lavenderInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Store</Text>
              <Text style={styles.detailVal}>Gym Supplement Store</Text>
            </View>
            <ChevronRight size={17} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.detailRow}
            onPress={() => router.push('/(onboarding)/gym-linking' as any)}
            activeOpacity={0.8}
          >
            <View style={[styles.detailIcon, { backgroundColor: M_COLORS.limeSoft }]}>
              <QrCode size={16} color={M_COLORS.limeInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Connectivity</Text>
              <Text style={styles.detailVal}>Connect or Switch Gym</Text>
            </View>
            <ChevronRight size={17} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  eyebrow: {
    color: M_COLORS.limeInk,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  title: {
    color: M_COLORS.text,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 2,
    marginBottom: 18,
  },
  planCard: {
    padding: 20,
    marginBottom: 16,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  planIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: M_COLORS.darkInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: M_RADII.pill,
  },
  statusPillText: {
    color: M_COLORS.lime,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  planMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planName: {
    color: M_COLORS.darkInk,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  planSub: {
    color: 'rgba(18, 19, 21, 0.74)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 5,
    lineHeight: 18,
  },
  ringWrap: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringText: {
    position: 'absolute',
    fontSize: 12,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  daysBox: {
    backgroundColor: 'rgba(255,255,255,0.68)',
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  daysNum: {
    color: M_COLORS.darkInk,
    fontSize: 26,
    fontWeight: '900',
  },
  daysLabel: {
    color: M_COLORS.boneInk,
    fontSize: 12.5,
    fontWeight: '700',
  },
  detailsCard: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    overflow: 'hidden',
    ...M_SHADOW.card,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  detailIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLbl: {
    color: M_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  detailVal: {
    color: M_COLORS.text,
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: M_COLORS.border,
    marginLeft: 66,
  },
});

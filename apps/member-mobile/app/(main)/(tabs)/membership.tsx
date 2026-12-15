/**
 * GymDeck Member Mobile - Membership & Plans Screen
 * Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + Crisp White (#FFFFFF)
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

export default function MembershipScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: dashboard, refetch, isRefetching } = useMemberDashboard();

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 24;

  const membership = dashboard?.membership;
  const isLinked = Boolean(dashboard?.gym?.name);
  const planName = membership?.planName || (isLinked ? 'Connected Membership' : 'No Active Gym Plan');
  const status = membership?.status || (isLinked ? 'ACTIVE' : 'UNLINKED');
  const daysRemaining = membership?.daysRemaining ?? 0;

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
          <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor="#111318" />
        }
      >
        <Text style={styles.eyebrow}>SUBSCRIPTION</Text>
        <Text style={styles.title}>Your Membership</Text>

        {/* Volt-Lime Active Plan Card */}
        <View style={styles.planCard}>
          <View style={styles.planHeader}>
            <View style={styles.planIconBox}>
              <Sparkles size={18} color="#D4F74E" />
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{status}</Text>
            </View>
          </View>

          <Text style={styles.planName}>{planName}</Text>
          <Text style={styles.planSub}>
            Full access to gym floor, group classes & digital check-in
          </Text>

          <View style={styles.daysBox}>
            <Text style={styles.daysNum}>{daysRemaining}</Text>
            <Text style={styles.daysLabel}>days remaining in current cycle</Text>
          </View>
        </View>

        {/* Plan Details Bento */}
        <View style={styles.detailsCard}>
          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Calendar size={16} color="#3F6212" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Billing Cycle</Text>
              <Text style={styles.detailVal}>Active Auto-Track</Text>
            </View>
            <CheckCircle2 size={17} color="#4D7C0F" />
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <CreditCard size={16} color="#3F6212" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Billing & Dues</Text>
              <Text style={styles.detailVal}>
                {isLinked ? 'Managed via Connected Gym' : 'Standalone Mode · No Gym Linked'}
              </Text>
            </View>
            <CheckCircle2 size={17} color="#4D7C0F" />
          </View>
        </View>

        {/* Gym Actions */}
        <View style={[styles.detailsCard, { marginTop: 12 }]}>
          <TouchableOpacity
            style={styles.detailRow}
            onPress={() => router.push('/details/gym-payments' as any)}
          >
            <View style={styles.detailIcon}>
              <CreditCard size={16} color="#3F6212" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Fee Payment</Text>
              <Text style={styles.detailVal}>Submit Payment Proof</Text>
            </View>
            <ChevronRight size={17} color="#71717A" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.detailRow}
            onPress={() => router.push('/details/gym-store' as any)}
          >
            <View style={styles.detailIcon}>
              <ShoppingBag size={16} color="#3F6212" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Store</Text>
              <Text style={styles.detailVal}>Gym Supplement Store</Text>
            </View>
            <ChevronRight size={17} color="#71717A" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.detailRow}
            onPress={() => router.push('/(onboarding)/gym-linking' as any)}
          >
            <View style={styles.detailIcon}>
              <QrCode size={16} color="#3F6212" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.detailLbl}>Connectivity</Text>
              <Text style={styles.detailVal}>Connect or Switch Gym</Text>
            </View>
            <ChevronRight size={17} color="#71717A" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4F5F7',
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  eyebrow: {
    color: '#4D7C0F',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  title: {
    color: '#111318',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
    marginBottom: 20,
  },
  planCard: {
    backgroundColor: '#D4F74E',
    borderRadius: 28,
    padding: 20,
    marginBottom: 16,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  planIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#111318',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    backgroundColor: '#111318',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillText: {
    color: '#D4F74E',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  planName: {
    color: '#111318',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  planSub: {
    color: 'rgba(17, 19, 24, 0.72)',
    fontSize: 13.5,
    marginTop: 6,
    lineHeight: 19,
  },
  daysBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  daysNum: {
    color: '#111318',
    fontSize: 26,
    fontWeight: '900',
  },
  daysLabel: {
    color: '#52525B',
    fontSize: 12.5,
    fontWeight: '600',
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 24,
    overflow: 'hidden',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFCCB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLbl: {
    color: '#6B7280',
    fontSize: 11,
    fontWeight: '600',
  },
  detailVal: {
    color: '#111318',
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 64,
  },
});

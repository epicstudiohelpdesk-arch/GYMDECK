/**
 * GymDeck Member Mobile - Check-in Pass ("GO!") Screen
 * Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + Crisp White (#FFFFFF)
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QrCode, RefreshCw, ShieldCheck, MapPin, Clock } from 'lucide-react-native';
import { useCheckInPass, useMemberDashboard } from '../../../src/hooks';
import { useAuthStore } from '../../../src/store';

export default function CheckInScreen() {
  const insets = useSafeAreaInsets();
  const authUser = useAuthStore((s) => s.user);
  const { data: dashboard } = useMemberDashboard();
  const { data: qrPass, refetch, isRefetching } = useCheckInPass();

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 24;

  const memberName = dashboard?.member?.fullName || authUser?.fullName || 'GymDeck Member';
  const memberCode = qrPass?.memberCode || dashboard?.member?.id?.slice(0, 8).toUpperCase() || 'MEM-2026';
  const gymName = qrPass?.gymName || dashboard?.gym?.name || 'Flagship Gym';
  const passToken = qrPass?.passToken || 'GD-PASS-ACTIVE-2026';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor="#D4F74E" />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>ACCESS PASS</Text>
            <Text style={styles.title}>Check-in Gate</Text>
          </View>
          <View style={styles.activePill}>
            <View style={styles.activeDot} />
            <Text style={styles.activeText}>ACTIVE</Text>
          </View>
        </View>

        {/* Volt-Lime & White Pass Card */}
        <View style={styles.passCard}>
          <View style={styles.passTop}>
            <View>
              <Text style={styles.passGym}>{gymName}</Text>
              <Text style={styles.passMember}>{memberName}</Text>
            </View>
            <View style={styles.codeBadge}>
              <Text style={styles.codeBadgeText}>{memberCode}</Text>
            </View>
          </View>

          {/* High-Contrast QR Box */}
          <View style={styles.qrFrame}>
            <QrCode size={172} color="#111318" strokeWidth={1.6} />
            <Text style={styles.tokenText} numberOfLines={1}>
              {passToken}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => refetch()}
            activeOpacity={0.85}
          >
            <RefreshCw size={16} color="#111318" strokeWidth={2.3} />
            <Text style={styles.refreshBtnText}>Refresh Entry Pass</Text>
          </TouchableOpacity>
        </View>

        {/* Info Bento Row */}
        <View style={styles.infoRow}>
          <View style={styles.infoCard}>
            <MapPin size={18} color="#D4F74E" />
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {gymName}
            </Text>
          </View>
          <View style={styles.infoCard}>
            <Clock size={18} color="#D4F74E" />
            <Text style={styles.infoLabel}>Last Check-in</Text>
            <Text style={styles.infoVal}>Today, 07:15 AM</Text>
          </View>
        </View>

        <View style={styles.securityNote}>
          <ShieldCheck size={16} color="#D4F74E" />
          <Text style={styles.securityText}>
            Scan this pass at the front desk or turnstile to log your daily visit.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121315',
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  eyebrow: {
    color: '#D4F74E',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 247, 78, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 6,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#D4F74E',
  },
  activeText: {
    color: '#D4F74E',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  passCard: {
    backgroundColor: '#D4F74E',
    borderRadius: 28,
    padding: 20,
    marginBottom: 14,
  },
  passTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  passGym: {
    color: 'rgba(17, 19, 24, 0.7)',
    fontSize: 12,
    fontWeight: '700',
  },
  passMember: {
    color: '#111318',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  codeBadge: {
    backgroundColor: '#111318',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  codeBadgeText: {
    color: '#D4F74E',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  tokenText: {
    color: '#71717A',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 10,
    letterSpacing: 0.8,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17, 19, 24, 0.1)',
    borderRadius: 14,
    paddingVertical: 13,
    gap: 8,
  },
  refreshBtnText: {
    color: '#111318',
    fontSize: 14,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 20,
    padding: 14,
  },
  infoLabel: {
    color: '#71717A',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
  },
  infoVal: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  securityText: {
    flex: 1,
    color: '#A1A1AA',
    fontSize: 12.5,
    lineHeight: 18,
  },
});

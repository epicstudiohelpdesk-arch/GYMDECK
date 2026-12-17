/**
 * GymDeck Member Mobile — Check-in Pass ("GO!") Tab
 * Obsidian Charcoal (#121315) + Volt-Lime Gate Pass + Lavender & Bone Bento Info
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
import { GradientPanel } from '../../../src/components/common/MemberChrome';
import { M_COLORS, M_RADII, M_SHADOW } from '../../../src/theme/memberTheme';

export default function CheckInScreen() {
  const insets = useSafeAreaInsets();
  const authUser = useAuthStore((s) => s.user);
  const { data: dashboard } = useMemberDashboard();
  const { data: qrPass, refetch, isRefetching } = useCheckInPass();

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 28;

  const memberName = dashboard?.member?.fullName || authUser?.fullName || 'GymDeck Member';
  const memberCode =
    qrPass?.memberCode || dashboard?.member?.id?.slice(0, 8).toUpperCase() || 'MEM-PASS';
  const gymName = qrPass?.gymName || dashboard?.gym?.name || 'No Gym Connected';
  const passToken = qrPass?.passToken || 'GD-PASS-UNLINKED';
  const lastCheckin = dashboard?.attendanceSummary?.lastCheckin
    ? new Date(dashboard.attendanceSummary.lastCheckin).toLocaleString()
    : 'No check-ins recorded';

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
            tintColor={M_COLORS.limeInk}
          />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>ACCESS PASS</Text>
            <Text style={styles.title}>Check-in Gate</Text>
          </View>
          <View style={styles.activePill}>
            <View style={styles.activeDot} />
            <Text style={styles.activeText}>
              {dashboard?.gym?.name ? 'ACTIVE' : 'READY'}
            </Text>
          </View>
        </View>

        {/* Volt-Lime & White QR Gate Pass Card */}
        <GradientPanel
          colors={[M_COLORS.lime, M_COLORS.limeEnd]}
          borderRadius={M_RADII.xl}
          style={styles.passCard}
        >
          <View style={styles.passTop}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.passGym} numberOfLines={1}>{gymName}</Text>
              <Text style={styles.passMember} numberOfLines={1}>{memberName}</Text>
            </View>
            <View style={styles.codeBadge}>
              <Text style={styles.codeBadgeText}>{memberCode}</Text>
            </View>
          </View>

          <View style={styles.qrFrame}>
            <QrCode size={172} color={M_COLORS.darkInk} strokeWidth={1.6} />
            <Text style={styles.tokenText} numberOfLines={1}>
              {passToken}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => refetch()}
            activeOpacity={0.85}
          >
            <RefreshCw size={16} color={M_COLORS.lime} strokeWidth={2.3} />
            <Text style={styles.refreshBtnText}>Refresh Entry Pass</Text>
          </TouchableOpacity>
        </GradientPanel>

        {/* Info Bento Row (Lavender + Bone Tactile Tiles) */}
        <View style={styles.infoRow}>
          <View style={[styles.infoCard, { backgroundColor: M_COLORS.lavenderSoft }]}>
            <MapPin size={18} color={M_COLORS.darkInk} />
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {gymName}
            </Text>
          </View>
          <View style={[styles.infoCard, { backgroundColor: M_COLORS.bone }]}>
            <Clock size={18} color={M_COLORS.coral} />
            <Text style={styles.infoLabel}>Last Check-in</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {lastCheckin}
            </Text>
          </View>
        </View>

        <View style={styles.securityNote}>
          <ShieldCheck size={16} color={M_COLORS.limeInk} />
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
    backgroundColor: M_COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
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
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.limeSoft,
    borderWidth: 1,
    borderColor: 'rgba(213, 236, 96, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
    gap: 6,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: M_COLORS.limeInk,
  },
  activeText: {
    color: M_COLORS.limeInk,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  passCard: {
    padding: 20,
    marginBottom: 14,
  },
  passTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  passGym: {
    color: 'rgba(18, 19, 21, 0.72)',
    fontSize: 12,
    fontWeight: '700',
  },
  passMember: {
    color: M_COLORS.darkInk,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  codeBadge: {
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: M_RADII.pill,
  },
  codeBadgeText: {
    color: M_COLORS.lime,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  qrFrame: {
    backgroundColor: M_COLORS.white,
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  tokenText: {
    color: M_COLORS.boneMuted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 10,
    letterSpacing: 0.8,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: M_COLORS.darkInk,
    borderRadius: M_RADII.pill,
    paddingVertical: 13,
    gap: 8,
  },
  refreshBtnText: {
    color: M_COLORS.offWhite,
    fontSize: 14,
    fontWeight: '800',
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  infoCard: {
    flex: 1,
    borderRadius: 20,
    padding: 15,
  },
  infoLabel: {
    color: 'rgba(18, 19, 21, 0.65)',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 8,
  },
  infoVal: {
    color: M_COLORS.darkInk,
    fontSize: 13.5,
    fontWeight: '900',
    marginTop: 2,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 18,
    padding: 14,
    gap: 10,
    ...M_SHADOW.card,
  },
  securityText: {
    flex: 1,
    color: M_COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
});

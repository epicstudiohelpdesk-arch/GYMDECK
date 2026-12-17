import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import {
  Building2,
  QrCode,
  CreditCard,
  Bell,
  ChevronRight,
  X,
} from 'lucide-react-native';
import type {
  AttendanceSummary,
  GymTenant,
  MemberMembership,
  OutstandingDues,
} from '../../types';
import { M_COLORS, M_FONT, M_RADII } from '../../theme/memberTheme';

interface GymConnectSectionProps {
  isConnectedToGym: boolean;
  isDismissed: boolean;
  gym?: GymTenant;
  membership?: MemberMembership;
  attendance?: AttendanceSummary;
  dues?: OutstandingDues;
  isLoadingGymData: boolean;
  isOffline: boolean;
  onConnectGym: () => void;
  onDismiss: () => void;
  onOpenCheckIn: () => void;
  onOpenMembership: () => void;
  onOpenPayments: () => void;
  onOpenAnnouncements: () => void;
}

export const GymConnectSection = React.memo(function GymConnectSection({
  isConnectedToGym,
  isDismissed,
  gym,
  membership,
  attendance,
  dues,
  isLoadingGymData,
  isOffline,
  onConnectGym,
  onDismiss,
  onOpenCheckIn,
  onOpenMembership,
  onOpenPayments,
  onOpenAnnouncements,
}: GymConnectSectionProps) {
  if (!isConnectedToGym) {
    if (isDismissed) return null;

    return (
      <View style={styles.section}>
        <View style={styles.compactCard}>
          <View style={styles.connectTopRow}>
            <View style={styles.connectBadge}>
              <Building2 size={15} color={M_COLORS.limeInk} strokeWidth={2.1} />
              <Text style={styles.connectEyebrow}>GYMDECK CONNECT</Text>
            </View>
            <TouchableOpacity
              onPress={onDismiss}
              hitSlop={10}
              accessibilityLabel="Dismiss gym connection banner"
            >
              <X size={16} color={M_COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.connectTitle}>Your fitness journey, connected.</Text>
          <Text style={styles.connectSub}>
            Connect your gym to access membership, attendance, payments and gym updates.
          </Text>

          <TouchableOpacity
            style={styles.connectBtn}
            onPress={onConnectGym}
            activeOpacity={0.85}
          >
            <Text style={styles.connectBtnText}>Find / Connect Gym</Text>
            <ChevronRight size={14} color={M_COLORS.darkInk} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>GYMDECK CONNECT</Text>
      <Text style={styles.heading}>Your Gym</Text>

      <View style={styles.card}>
        {isLoadingGymData && !gym ? (
          <Text style={styles.loadingText}>Loading gym membership details...</Text>
        ) : !gym ? (
          <View>
            <Text style={styles.unavailableTitle}>Gym details temporarily unavailable</Text>
            <Text style={styles.unavailableSub}>
              {isOffline
                ? 'Reconnect to refresh membership status, attendance, and dues.'
                : 'Pull down to refresh your connected gym information.'}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.gymHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.gymName} numberOfLines={1}>
                  {gym.name}
                </Text>
                <Text style={styles.planName} numberOfLines={1}>
                  {membership?.planName || 'Member Pass'}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  membership?.status === 'ACTIVE'
                    ? styles.statusActive
                    : styles.statusWarn,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    membership?.status === 'ACTIVE'
                      ? styles.statusTextActive
                      : styles.statusTextWarn,
                  ]}
                >
                  {membership?.status || 'UNKNOWN'}
                </Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Validity</Text>
                <Text style={[styles.statVal, M_FONT.tabular]}>
                  {membership ? `${membership.daysRemaining}d left` : '—'}
                </Text>
              </View>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Check-ins (Mo)</Text>
                <Text style={[styles.statVal, M_FONT.tabular]}>
                  {attendance ? `${attendance.totalCheckinsThisMonth}` : '—'}
                </Text>
              </View>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Dues</Text>
                <Text
                  style={[
                    styles.statVal,
                    M_FONT.tabular,
                    dues?.hasDues && { color: M_COLORS.coralHot },
                  ]}
                >
                  {dues
                    ? dues.hasDues
                      ? `${dues.currency} ${dues.amount}`
                      : 'Cleared'
                    : '—'}
                </Text>
              </View>
            </View>

            <View style={styles.actionsGrid}>
              <TouchableOpacity
                style={styles.gymActionPill}
                onPress={onOpenCheckIn}
                activeOpacity={0.8}
              >
                <QrCode size={14} color={M_COLORS.limeInk} />
                <Text style={styles.gymActionText}>Pass</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.gymActionPill}
                onPress={onOpenMembership}
                activeOpacity={0.8}
              >
                <CreditCard size={14} color={M_COLORS.lavenderInk} />
                <Text style={styles.gymActionText}>Plan</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.gymActionPill}
                onPress={onOpenPayments}
                activeOpacity={0.8}
              >
                <CreditCard size={14} color={M_COLORS.coral} />
                <Text style={styles.gymActionText}>Payments</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.gymActionPill}
                onPress={onOpenAnnouncements}
                activeOpacity={0.8}
              >
                <Bell size={14} color={M_COLORS.text} />
                <Text style={styles.gymActionText}>Updates</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
    paddingHorizontal: 18,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: M_COLORS.lavenderInk,
    marginBottom: 3,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  compactCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  connectTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  connectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  connectEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: M_COLORS.limeInk,
  },
  connectTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  connectSub: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18.5,
  },
  connectBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: M_COLORS.lime,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: M_RADII.pill,
  },
  connectBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  card: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  loadingText: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
  },
  unavailableTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  unavailableSub: {
    fontSize: 12.5,
    color: M_COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  gymHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  gymName: {
    fontSize: 16.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  planName: {
    fontSize: 12.5,
    fontWeight: '500',
    color: M_COLORS.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  statusActive: {
    backgroundColor: M_COLORS.limeSoft,
  },
  statusWarn: {
    backgroundColor: M_COLORS.coralSoft,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  statusTextActive: {
    color: M_COLORS.limeInk,
  },
  statusTextWarn: {
    color: M_COLORS.coralHot,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  statVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: M_COLORS.text,
    marginTop: 2,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  gymActionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingVertical: 9,
    borderRadius: 12,
  },
  gymActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.text,
  },
});

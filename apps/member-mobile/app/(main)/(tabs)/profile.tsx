/**
 * GymDeck Member Mobile — Member Profile Tab
 * Obsidian Charcoal + Lavender Identity Card + Warm Bone Gym Badge + Action Shortcuts
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Mail,
  Building2,
  LogOut,
  Bell,
  ChevronRight,
  Camera,
  Utensils,
  SlidersHorizontal,
  RefreshCw,
  Scale,
} from 'lucide-react-native';
import { useAuthStore } from '../../../src/store';
import { useMemberDashboard } from '../../../src/hooks';
import { SyncOutbox } from '../../../src/services/storage/syncOutbox';
import { GradientPanel } from '../../../src/components/common/MemberChrome';
import { M_COLORS, M_RADII, M_SHADOW } from '../../../src/theme/memberTheme';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, clearSession } = useAuthStore();
  const { data: dashboard } = useMemberDashboard();

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 28;

  const fullName = dashboard?.member?.fullName || user?.fullName || 'GymDeck Member';
  const email = user?.email || 'Not set';
  const gymName = dashboard?.gym?.name || 'Independent Member';
  const initial = fullName.charAt(0).toUpperCase();

  const handleLogout = async () => {
    await clearSession();
    router.replace('/(auth)/welcome' as any);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>ACCOUNT</Text>
        <Text style={styles.title}>Member Profile</Text>

        {/* Image 1 Lavender Identity Hero */}
        <GradientPanel
          colors={[M_COLORS.lavender, M_COLORS.lavenderEnd]}
          borderRadius={M_RADII.lg}
          style={styles.heroCard}
        >
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.name}>{fullName}</Text>
            <Text style={styles.email}>{email}</Text>
            <View style={styles.gymBadge}>
              <Building2 size={11} color={M_COLORS.boneInk} />
              <Text style={styles.gymBadgeText} numberOfLines={1}>
                {gymName}
              </Text>
            </View>
          </View>
        </GradientPanel>

        {/* Details & Shortcuts Card */}
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.limeSoft }]}>
              <Mail size={16} color={M_COLORS.limeInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Email</Text>
              <Text style={styles.rowVal}>{email}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/notifications' as any)}
            activeOpacity={0.78}
          >
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.coralSoft }]}>
              <Bell size={16} color={M_COLORS.coral} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Alerts</Text>
              <Text style={styles.rowVal}>Notifications Inbox</Text>
            </View>
            <ChevronRight size={18} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/progress' as any)}
            activeOpacity={0.78}
          >
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.bone }]}>
              <Scale size={16} color={M_COLORS.coral} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Body Analytics</Text>
              <Text style={styles.rowVal}>Weight & Tape Measurements</Text>
            </View>
            <ChevronRight size={18} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/(onboarding)/setup' as any)}
            activeOpacity={0.78}
          >
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.lavenderSoft }]}>
              <SlidersHorizontal size={16} color={M_COLORS.lavenderInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Preferences</Text>
              <Text style={styles.rowVal}>Edit Fitness & Nutrition Setup</Text>
            </View>
            <ChevronRight size={18} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/diet-planner' as any)}
            activeOpacity={0.78}
          >
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.limeSoft }]}>
              <Utensils size={16} color={M_COLORS.limeInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Nutrition</Text>
              <Text style={styles.rowVal}>Diet Chart Planner</Text>
            </View>
            <ChevronRight size={18} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/transformation' as any)}
            activeOpacity={0.78}
          >
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.coralSoft }]}>
              <Camera size={16} color={M_COLORS.coral} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Privacy-First Progress</Text>
              <Text style={styles.rowVal}>Transformation Photos</Text>
            </View>
            <ChevronRight size={18} color={M_COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: M_COLORS.lavenderSoft }]}>
              <RefreshCw size={16} color={M_COLORS.lavenderInk} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Offline Sync Outbox</Text>
              <Text style={styles.rowVal}>{SyncOutbox.getPendingCount()} items queued locally</Text>
            </View>
          </View>
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.82}
        >
          <LogOut size={17} color={M_COLORS.error} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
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
    color: M_COLORS.lavenderInk,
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
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    marginBottom: 16,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: M_COLORS.darkInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: M_COLORS.lime,
    fontSize: 22,
    fontWeight: '900',
  },
  name: {
    color: M_COLORS.darkInk,
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  email: {
    color: 'rgba(18, 19, 21, 0.72)',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  gymBadge: {
    marginTop: 7,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: M_COLORS.boneSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  gymBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  card: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    overflow: 'hidden',
    marginBottom: 18,
    ...M_SHADOW.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLbl: {
    color: M_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  rowVal: {
    color: M_COLORS.text,
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: M_COLORS.border,
    marginLeft: 65,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: M_COLORS.errorBg,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.3)',
    borderRadius: M_RADII.pill,
    paddingVertical: 15,
    gap: 8,
  },
  logoutText: {
    color: M_COLORS.error,
    fontSize: 15,
    fontWeight: '800',
  },
});

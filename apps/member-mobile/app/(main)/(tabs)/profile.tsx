/**
 * GymDeck Member Mobile - Member Profile Screen
 * Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + Crisp White (#FFFFFF)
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
import { Mail, Building2, LogOut, Bell, ChevronRight, Camera, Utensils, SlidersHorizontal, RefreshCw } from 'lucide-react-native';
import { useAuthStore } from '../../../src/store';
import { useMemberDashboard } from '../../../src/hooks';
import { SyncOutbox } from '../../../src/services/storage/syncOutbox';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, clearSession } = useAuthStore();
  const { data: dashboard } = useMemberDashboard();

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 24;

  const fullName = dashboard?.member?.fullName || user?.fullName || 'GymDeck Member';
  const email = user?.email || 'sd@gmail.com';
  const gymName = dashboard?.gym?.name || 'Flagship Gym';
  const initial = fullName.charAt(0).toUpperCase();

  const handleLogout = async () => {
    await clearSession();
    router.replace('/(auth)/welcome' as any);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>ACCOUNT</Text>
        <Text style={styles.title}>Member Profile</Text>

        {/* Identity Card */}
        <View style={styles.heroCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.name}>{fullName}</Text>
            <Text style={styles.email}>{email}</Text>
          </View>
        </View>

        {/* Details Card */}
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Mail size={16} color="#D4F74E" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Email</Text>
              <Text style={styles.rowVal}>{email}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Building2 size={16} color="#D4F74E" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Home Gym</Text>
              <Text style={styles.rowVal}>{gymName}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/notifications' as any)}
            activeOpacity={0.75}
          >
            <View style={styles.iconBox}>
              <Bell size={16} color="#D4F74E" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Alerts</Text>
              <Text style={styles.rowVal}>Notifications Inbox</Text>
            </View>
            <ChevronRight size={18} color="#71717A" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/(onboarding)/setup' as any)}
            activeOpacity={0.75}
          >
            <View style={styles.iconBox}>
              <SlidersHorizontal size={16} color="#D4F74E" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Preferences</Text>
              <Text style={styles.rowVal}>Edit Fitness & Nutrition Setup</Text>
            </View>
            <ChevronRight size={18} color="#71717A" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/diet-planner' as any)}
            activeOpacity={0.75}
          >
            <View style={styles.iconBox}>
              <Utensils size={16} color="#D4F74E" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Nutrition</Text>
              <Text style={styles.rowVal}>Diet Chart Planner</Text>
            </View>
            <ChevronRight size={18} color="#71717A" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/details/transformation' as any)}
            activeOpacity={0.75}
          >
            <View style={styles.iconBox}>
              <Camera size={16} color="#D4F74E" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.rowLbl}>Privacy-First Progress</Text>
              <Text style={styles.rowVal}>Transformation Photos</Text>
            </View>
            <ChevronRight size={18} color="#71717A" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <RefreshCw size={16} color="#D4F74E" />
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
          activeOpacity={0.8}
        >
          <LogOut size={17} color="#F87171" />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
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
    marginBottom: 20,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4F74E',
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
  },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#111318',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#D4F74E',
    fontSize: 22,
    fontWeight: '800',
  },
  name: {
    color: '#111318',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  email: {
    color: 'rgba(17, 19, 24, 0.7)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 247, 78, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLbl: {
    color: '#71717A',
    fontSize: 11,
    fontWeight: '600',
  },
  rowVal: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#272A30',
    marginLeft: 63,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 16,
    paddingVertical: 15,
    gap: 8,
  },
  logoutText: {
    color: '#FCA5A5',
    fontSize: 15,
    fontWeight: '700',
  },
});

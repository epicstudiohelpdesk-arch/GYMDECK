import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Bell, WifiOff, Zap } from 'lucide-react-native';
import { M_COLORS, M_RADII, M_SHADOW } from '../../theme/memberTheme';

const DEFAULT_AVATAR = require('../../../assets/onboarding-athlete-male.png');

interface HomeHeaderProps {
  firstName: string | null;
  avatarUrl?: string;
  unreadNotifications: number;
  isOffline: boolean;
  subtitle: string;
  topInset: number;
  onPressNotifications: () => void;
  onPressProfile: () => void;
}

export const HomeHeader = React.memo(function HomeHeader({
  firstName,
  avatarUrl,
  unreadNotifications,
  isOffline,
  subtitle,
  topInset,
  onPressNotifications,
  onPressProfile,
}: HomeHeaderProps) {
  const greeting = firstName ? `HI ${firstName.toUpperCase()}` : 'HI ATHLETE';

  return (
    <View style={[styles.container, { paddingTop: Math.max(topInset + 8, 18) }]}>
      <View style={styles.leftCluster}>
        <TouchableOpacity
          style={styles.avatarBtn}
          onPress={onPressProfile}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImg} resizeMode="cover" />
          ) : (
            <Image source={DEFAULT_AVATAR} style={styles.avatarPresetImg} resizeMode="cover" />
          )}
        </TouchableOpacity>

        <View style={styles.leftCol}>
          <Text style={styles.greetingText} numberOfLines={1}>
            {greeting}
          </Text>
          <View style={styles.subRow}>
            <Zap size={12} color="#EAB308" fill="#EAB308" />
            <Text style={styles.subText} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.rightActions}>
        {isOffline && (
          <View style={styles.offlineBadge} accessibilityLabel="Offline mode">
            <WifiOff size={12} color={M_COLORS.coralHot} strokeWidth={2.2} />
            <Text style={styles.offlineText}>Offline</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onPressNotifications}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
          hitSlop={4}
        >
          <Bell size={19} color={M_COLORS.darkInk} strokeWidth={2} />
          {unreadNotifications > 0 && (
            <View style={styles.unreadDot}>
              <Text style={styles.unreadCount}>
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    backgroundColor: M_COLORS.bg,
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 10,
  },
  avatarBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: M_COLORS.lavenderSoft,
    borderWidth: 2,
    borderColor: M_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 12,
    ...M_SHADOW.card,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarPresetImg: {
    width: 46,
    height: 140,
    marginTop: 94,
  },
  leftCol: {
    flex: 1,
  },
  greetingText: {
    fontSize: 20,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: 0.4,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  subText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.coralSoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
  },
  offlineText: {
    fontSize: 11,
    fontWeight: '700',
    color: M_COLORS.coralHot,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...M_SHADOW.card,
  },
  unreadDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: M_COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  unreadCount: {
    fontSize: 9.5,
    fontWeight: '800',
    color: M_COLORS.white,
  },
});

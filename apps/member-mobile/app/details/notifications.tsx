/**
 * GymDeck Member Mobile — Notification Center Screen
 * Obsidian Command Shell + Volt-Lime Unread Accents + Category Icon Badges
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  CheckCheck,
  Dumbbell,
  UserCheck,
  Megaphone,
  Award,
} from 'lucide-react-native';
import {
  useNotifications,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
} from '../../src/hooks';
import { MemberSubHeader } from '../../src/components/common/MemberChrome';
import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { data: notifications, isLoading, refetch, isRefetching } = useNotifications();
  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllMutation = useMarkAllNotificationsAsRead();

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'WORKOUT':
        return <Dumbbell size={16} color={M_COLORS.limeInk} />;
      case 'TRAINER':
        return <UserCheck size={16} color={M_COLORS.lavenderInk} />;
      case 'MEMBERSHIP':
        return <Award size={16} color={M_COLORS.mintDeep} />;
      default:
        return <Megaphone size={16} color={M_COLORS.coral} />;
    }
  };

  if (isLoading && !notifications) {
    return (
      <View style={[styles.root, styles.center]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
      </View>
    );
  }

  const items = notifications || [];
  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <MemberSubHeader
        eyebrow="INBOX"
        title="Notifications"
        topInset={insets.top}
        rightElement={
          unreadCount > 0 ? (
            <TouchableOpacity
              onPress={() => markAllMutation.mutate()}
              style={styles.markAllBtn}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
            >
              <CheckCheck size={14} color={M_COLORS.darkInk} strokeWidth={2.4} />
              <Text style={styles.markAllText}>Read all</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 20, 32) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyCircle}>
              <Bell size={28} color={M_COLORS.darkInk} />
            </View>
            <Text style={styles.emptyTitle}>No Notifications</Text>
            <Text style={styles.emptyDesc}>
              You&apos;re all caught up! Club announcements and program updates will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {items.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  if (!item.isRead) {
                    markAsReadMutation.mutate(item.id);
                  }
                }}
                activeOpacity={0.78}
                style={[
                  styles.notifCard,
                  !item.isRead && styles.notifCardUnread,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${item.isRead ? 'read' : 'unread'}`}
              >
                <View style={styles.cardHeaderRow}>
                  <View style={styles.categoryRow}>
                    <View style={styles.catIconCircle}>
                      {getCategoryIcon(item.category)}
                    </View>
                    <Text style={styles.catLabel}>
                      {item.category.replace('_', ' ')}
                    </Text>
                  </View>

                  {!item.isRead && <View style={styles.unreadDot} />}
                </View>

                <Text style={styles.notifTitle}>{item.title}</Text>
                <Text style={styles.notifMessage}>{item.message}</Text>

                <Text style={styles.timeText}>
                  {new Date(item.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: M_COLORS.lime,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  emptyCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.xl,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 28,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptyDesc: {
    fontSize: 13.5,
    color: M_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  listContainer: {
    gap: 10,
  },
  notifCard: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    padding: 16,
  },
  notifCardUnread: {
    backgroundColor: M_COLORS.limeSoft,
    borderColor: M_COLORS.lime,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: M_COLORS.bgDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: M_COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: M_COLORS.lime,
  },
  notifTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  notifMessage: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 18.5,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.textMuted,
    marginTop: 10,
  },
});

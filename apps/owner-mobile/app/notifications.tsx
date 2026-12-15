/**
 * GymDeck Owner Mobile - System Notifications Screen
 *
 * Executive Notification Center:
 * - Real backend data via ownerNotificationService
 * - Sticky header with unread counter & Mark All Read action pill
 * - Segmented FilterPills: All vs Unread
 * - Elevated card-style notification rows with category icon enclosures,
 *   category tags, unread indicator dot, and relative timestamps
 * - Preserves EmptyState, ErrorState, and NotificationsPageWireframe skeleton
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  CreditCard,
  UserCheck,
  Dumbbell,
  ShieldAlert,
  Calendar,
  Info,
  ShoppingBag,
} from 'lucide-react-native';
import { ownerNotificationService } from '../src/services/api/ownerNotificationService';
import { NotificationItem } from '../src/types';
import { FilterPills, FilterOption } from '../src/components/FilterPills';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ErrorState } from '../src/components/ui/ErrorState';
import { NotificationsPageWireframe } from '../src/components/ui/LoadingSkeleton';
import { useTheme } from '../src/theme';
import { refreshAppRealTime } from '../src/hooks/usePullToRefresh';

type NotificationFilterType = 'ALL' | 'UNREAD';

export default function OwnerNotificationsScreen() {
  const router = useRouter();
  const { colors, typography, radii, shadows } = useTheme();
  const queryClient = useQueryClient();

  const [filterType, setFilterType] = useState<NotificationFilterType>('ALL');

  const {
    data: notificationPage,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['owner-notifications', filterType],
    queryFn: () => ownerNotificationService.getNotifications(50, 0, filterType === 'UNREAD'),
  });

  const { data: unreadCount = 0, refetch: refetchUnread } = useQuery({
    queryKey: ['owner-unread-notifications'],
    queryFn: () => ownerNotificationService.getUnreadCount(),
    refetchInterval: 30000,
  });

  const notifications = notificationPage?.items || [];
  const totalCount = notificationPage?.total ?? notifications.length;

  const markReadMutation = useMutation({
    mutationFn: (id: string) => ownerNotificationService.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['owner-unread-notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => ownerNotificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['owner-unread-notifications'] });
    },
  });

  const handleNotificationPress = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    const type = String(item.type || '').toUpperCase();
    const entityType = String((item as any)?.payload?.entityType || '').toUpperCase();
    if (entityType === 'ORDER' || type.includes('ORDER') || type.includes('UTR')) {
      router.push('/seller-marketplace?tab=orders' as any);
    } else if (entityType === 'PRODUCT' || type.includes('MARKETPLACE_PRODUCT')) {
      router.push('/seller-marketplace?tab=catalog' as any);
    } else if (entityType === 'SELLER' || type.includes('MARKETPLACE_SELLER')) {
      router.push('/seller-marketplace' as any);
    } else if (entityType === 'PAYMENT' || entityType === 'PAYMENT_ATTEMPT') {
      router.push('/(tabs)/finance' as any);
    }
  };

  const handleRefresh = useCallback(async () => {
    await refreshAppRealTime([refetch, refetchUnread]);
  }, [refetch, refetchUnread]);

  const filterOptions: FilterOption[] = useMemo(
    () => [
      { label: 'All', value: 'ALL', count: totalCount },
      { label: 'Unread', value: 'UNREAD', count: unreadCount },
    ],
    [totalCount, unreadCount]
  );

  const getCategoryDetails = (category: string, type?: string) => {
    const t = String(type || '').toUpperCase();
    if (t.includes('ORDER') || t.includes('MARKETPLACE_PRODUCT') || t.includes('MARKETPLACE_SELLER')) {
      return {
        label: t.includes('ORDER') ? 'Shop Order' : 'My Shop',
        icon: <ShoppingBag size={17} color="#EA580C" />,
        bg: '#FFF7ED',
      };
    }
    switch (category) {
      case 'MEMBERSHIP':
        return {
          label: 'Membership',
          icon: <Calendar size={17} color={colors.primary} />,
          bg: colors.primarySoft,
        };
      case 'BILLING':
        return {
          label: 'Billing',
          icon: <CreditCard size={17} color={colors.success} />,
          bg: colors.successBg,
        };
      case 'ATTENDANCE':
        return {
          label: 'Attendance',
          icon: <UserCheck size={17} color={colors.info} />,
          bg: colors.infoBg,
        };
      case 'TRAINING':
        return {
          label: 'Training',
          icon: <Dumbbell size={17} color={colors.warning} />,
          bg: colors.warningBg,
        };
      case 'SECURITY':
        return {
          label: 'Security',
          icon: <ShieldAlert size={17} color={colors.danger} />,
          bg: colors.dangerBg,
        };
      default:
        return {
          label: 'System',
          icon: <Info size={17} color={colors.textSecondary} />,
          bg: colors.surfaceSubtle,
        };
    }
  };

  const formatTimestamp = (isoDate: string) => {
    try {
      const date = new Date(isoDate);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMinutes / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMinutes < 1) return 'Just now';
      if (diffMinutes < 60) return `${diffMinutes}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const renderNotificationCard = ({ item }: { item: NotificationItem }) => {
    const category = getCategoryDetails(item.category, item.type);
    const isUnread = !item.isRead;

    return (
      <TouchableOpacity
        style={[
          styles.notificationCard,
          {
            backgroundColor: isUnread ? colors.surface : colors.surfaceSubtle,
            borderColor: isUnread ? colors.primaryBorder : colors.borderSubtle,
            borderRadius: radii.lg,
          },
          isUnread ? shadows.low : undefined,
        ]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.body}, ${item.isRead ? 'read' : 'unread'}`}
      >
        <View style={[styles.categoryIconBox, { backgroundColor: category.bg }]}>
          {category.icon}
        </View>

        <View style={styles.cardBodyCol}>
          <View style={styles.cardTitleRow}>
            <Text
              style={[
                typography.cardTitle,
                {
                  color: colors.textPrimary,
                  fontWeight: isUnread ? '700' : '600',
                  flex: 1,
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {isUnread && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
          </View>

          <Text
            style={[
              typography.bodySecondary,
              {
                color: isUnread ? colors.textPrimary : colors.textSecondary,
                marginTop: 4,
                lineHeight: 19,
              },
            ]}
            numberOfLines={2}
          >
            {item.body}
          </Text>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.categoryTag,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderSubtle },
              ]}
            >
              <Text style={[typography.captionBold, { color: colors.textSecondary, fontSize: 10 }]}>
                {category.label}
              </Text>
            </View>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {formatTimestamp(item.createdAt)}
            </Text>
            {item.isRead && item.readAt && (
              <Text style={[typography.caption, { color: colors.textMuted }]}>· Read</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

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
          <Text style={[typography.screenTitle, { color: colors.textPrimary }]}>System Notifications</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {unreadCount > 0 ? `${unreadCount} unread operational alerts` : 'All alerts reviewed'}
          </Text>
        </View>

        {unreadCount > 0 && (
          <TouchableOpacity
            style={[
              styles.markAllBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primaryBorder,
                borderRadius: radii.full,
              },
            ]}
            onPress={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
          >
            <CheckCheck size={14} color={colors.primary} />
            <Text style={[typography.captionBold, { color: colors.primary, marginLeft: 4 }]}>
              Read All
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Pills */}
      <View style={styles.filterBar}>
        <FilterPills
          options={filterOptions}
          selectedStatus={filterType}
          onSelect={(val) => setFilterType(val as NotificationFilterType)}
        />
      </View>

      {/* List Content */}
      {isLoading && !notificationPage ? (
        <View style={styles.skeletonWrap}>
          <NotificationsPageWireframe />
        </View>
      ) : error && !notificationPage ? (
        <ErrorState
          title="Could not load notifications"
          message="There was a problem retrieving your notification inbox."
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderNotificationCard}
          contentContainerStyle={
            notifications.length === 0 ? styles.emptyListContent : styles.listContent
          }
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Bell size={28} color={colors.textMuted} />}
              title="You're all caught up"
              description={
                filterType === 'UNREAD'
                  ? 'No unread notifications right now.'
                  : 'System alerts, payment updates, and gym notices will appear here.'
              }
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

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
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    marginLeft: 8,
  },
  filterBar: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  skeletonWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 110,
    gap: 10,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 80,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderWidth: 1,
  },
  categoryIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBodyCol: {
    flex: 1,
    marginLeft: 12,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  categoryTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  CreditCard,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ownerNotificationService } from '../services/api/ownerNotificationService';
import { queryClient } from '../services/api/queryClient';
import { subscribeOwnerMarketplaceEvents } from '../services/api/marketplaceSocket';

interface NotificationDrawerModalProps {
  visible: boolean;
  onClose: () => void;
  onUnreadChanged?: () => void;
}

type DrawerFilter = 'ALL' | 'ORDERS' | 'PAYMENTS' | 'GENERAL';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const MODAL_HEIGHT = Math.round(SCREEN_HEIGHT * 0.72) + 6;

function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return '';
  try {
    const dt = new Date(isoDate);
    const diffMs = Date.now() - dt.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'Yesterday';
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

function classifyNotification(item: any): {
  bucket: Exclude<DrawerFilter, 'ALL'>;
  label: string;
  bg: string;
  fg: string;
  icon: 'order' | 'payment' | 'approval' | 'membership' | 'bell';
} {
  const type = String(item?.type || '').toUpperCase();
  const cat = String(item?.category || '').toUpperCase();

  if (
    type.includes('COUNTER_ORDER') ||
    type.includes('NEW_ORDER') ||
    type.includes('ORDER_PAID') ||
    type.includes('ORDER') ||
    type.includes('DISPATCH') ||
    type.includes('RETURN')
  ) {
    return {
      bucket: 'ORDERS',
      label: 'Shop Order',
      bg: '#FFF7ED',
      fg: '#EA580C',
      icon: 'order',
    };
  }
  if (
    type.includes('PAYMENT') ||
    type.includes('UTR') ||
    type.includes('PAYOUT') ||
    type.includes('SETTLE') ||
    cat === 'BILLING'
  ) {
    return {
      bucket: 'PAYMENTS',
      label: 'Payment',
      bg: '#ECFDF5',
      fg: '#059669',
      icon: 'payment',
    };
  }
  if (type.includes('MARKETPLACE_PRODUCT') || type.includes('MARKETPLACE_SELLER')) {
    return {
      bucket: 'ORDERS',
      label: 'My Shop',
      bg: '#EFF6FF',
      fg: '#2563EB',
      icon: 'approval',
    };
  }
  if (cat === 'MEMBERSHIP' || type.includes('MEMBERSHIP')) {
    return {
      bucket: 'GENERAL',
      label: 'Membership',
      bg: '#EEF2FF',
      fg: '#4F46E5',
      icon: 'membership',
    };
  }
  return {
    bucket: 'GENERAL',
    label: cat || 'Alert',
    bg: '#F1F5F9',
    fg: '#475569',
    icon: 'bell',
  };
}

export const NotificationDrawerModal: React.FC<NotificationDrawerModalProps> = ({
  visible,
  onClose,
  onUnreadChanged,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const slideY = useRef(new Animated.Value(-MODAL_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState<DrawerFilter>('ALL');

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res: any = await ownerNotificationService.getNotifications(40, 0);
      const list = Array.isArray(res) ? res : res?.items ?? res?.notifications ?? [];
      setItems(list);
    } catch {
      if (!silent) setItems([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const handleClose = useCallback(() => {
    Animated.parallel([
      Animated.timing(slideY, {
        toValue: -MODAL_HEIGHT,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  }, [backdropOpacity, onClose, slideY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dy < -4 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy < 0) {
          slideY.setValue(gesture.dy);
          const progress = Math.max(0, 1 + gesture.dy / MODAL_HEIGHT);
          backdropOpacity.setValue(progress);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy < -80 || gesture.vy < -0.5) {
          handleClose();
        } else {
          Animated.parallel([
            Animated.spring(slideY, {
              toValue: 0,
              useNativeDriver: true,
              damping: 24,
              stiffness: 240,
            }),
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 150,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (!visible) return;
    slideY.setValue(-MODAL_HEIGHT);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(slideY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 24,
        stiffness: 220,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();

    void fetchNotifications(false);

    const unsubscribe = subscribeOwnerMarketplaceEvents((evt) => {
      if (
        evt.type === 'notification.created' ||
        evt.type === 'order.created' ||
        evt.type === 'payment.utr_submitted' ||
        evt.type === 'payment.verified' ||
        evt.type === 'product.moderated' ||
        evt.type === 'seller.reviewed'
      ) {
        void fetchNotifications(true);
      }
    });
    return unsubscribe;
  }, [visible, backdropOpacity, fetchNotifications, slideY]);

  const unreadCount = useMemo(
    () => items.filter((it) => !it.isRead && !it.readAt).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((it) => classifyNotification(it).bucket === filter);
  }, [filter, items]);

  const handleMarkAllRead = async () => {
    try {
      await ownerNotificationService.markAllAsRead();
      setItems((prev) =>
        prev.map((it) => ({ ...it, isRead: true, readAt: it.readAt || new Date().toISOString() }))
      );
      queryClient.invalidateQueries({ queryKey: ['owner-unread-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
      onUnreadChanged?.();
    } catch {
      // ignore
    }
  };

  const handlePressItem = async (item: any) => {
    const isUnread = !item.isRead && !item.readAt;
    if (isUnread && item.id) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, isRead: true, readAt: new Date().toISOString() } : it
        )
      );
      ownerNotificationService
        .markAsRead(item.id)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ['owner-unread-notifications'] });
          queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
          onUnreadChanged?.();
        })
        .catch(() => {});
    }

    const type = String(item?.type || '').toUpperCase();
    const entityType = String(item?.payload?.entityType || '').toUpperCase();
    handleClose();

    if (entityType === 'ORDER' || type.includes('ORDER') || type.includes('UTR')) {
      router.push('/seller-marketplace?tab=orders' as any);
    } else if (entityType === 'PRODUCT' || type.includes('MARKETPLACE_PRODUCT')) {
      router.push('/seller-marketplace?tab=catalog' as any);
    } else if (entityType === 'SELLER' || type.includes('MARKETPLACE_SELLER')) {
      router.push('/seller-marketplace' as any);
    } else if (entityType === 'PAYMENT' || entityType === 'PAYMENT_ATTEMPT' || type.includes('PAYMENT')) {
      router.push('/(tabs)/finance' as any);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose}>
          <Animated.View
            pointerEvents="none"
            style={[styles.backdrop, { opacity: backdropOpacity }]}
          />
        </Pressable>

        <Animated.View
          style={[
            styles.sheet,
            {
              height: MODAL_HEIGHT,
              paddingTop: Math.max(insets.top, 16) + 8,
              transform: [{ translateY: slideY }],
            },
          ]}
        >
          <View {...panResponder.panHandlers} style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBadge}>
                <BellRing size={19} color="#F4511E" strokeWidth={2.2} />
              </View>
              <View style={styles.headerTextWrap}>
                <Text style={styles.title}>Notification Centre</Text>
                <Text style={styles.subtitle}>
                  {unreadCount > 0
                    ? `${unreadCount} unread order, payment & gym alerts`
                    : 'Real-time orders, payments & operational updates'}
                </Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              {unreadCount > 0 ? (
                <TouchableOpacity
                  onPress={handleMarkAllRead}
                  style={styles.markAllBtn}
                  accessibilityLabel="Mark all notifications as read"
                >
                  <CheckCheck size={14} color="#EA580C" strokeWidth={2.3} />
                  <Text style={styles.markAllText}>Read all</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeBtn}
                accessibilityLabel="Close notifications"
              >
                <X size={18} color="#334155" strokeWidth={2.2} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterBar}
            contentContainerStyle={styles.filterBarContent}
          >
            {(
              [
                { key: 'ALL', label: `All (${items.length})` },
                {
                  key: 'ORDERS',
                  label: `Orders & Shop (${items.filter((i) => classifyNotification(i).bucket === 'ORDERS').length})`,
                },
                {
                  key: 'PAYMENTS',
                  label: `Payments (${items.filter((i) => classifyNotification(i).bucket === 'PAYMENTS').length})`,
                },
                {
                  key: 'GENERAL',
                  label: `Gym (${items.filter((i) => classifyNotification(i).bucket === 'GENERAL').length})`,
                },
              ] as const
            ).map((f) => {
              const active = filter === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator color="#F4511E" />
              </View>
            ) : filteredItems.length === 0 ? (
              <View style={styles.centerBox}>
                <Bell size={28} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>All caught up</Text>
                <Text style={styles.emptyText}>
                  {filter === 'ALL'
                    ? 'New shop orders and member payments will appear here.'
                    : 'No notifications in this category yet.'}
                </Text>
              </View>
            ) : (
              filteredItems.map((item, idx) => {
                const isUnread = !item.isRead && !item.readAt;
                const meta = classifyNotification(item);
                const IconComp =
                  meta.icon === 'order'
                    ? ShoppingBag
                    : meta.icon === 'payment'
                      ? CreditCard
                      : meta.icon === 'approval'
                        ? ShieldCheck
                        : meta.icon === 'membership'
                          ? Calendar
                          : BellRing;

                return (
                  <TouchableOpacity
                    key={item.id ?? idx}
                    onPress={() => void handlePressItem(item)}
                    activeOpacity={0.82}
                    style={[styles.card, isUnread && styles.cardUnread]}
                  >
                    <View style={[styles.itemIconBox, { backgroundColor: meta.bg }]}>
                      <IconComp size={16} color={meta.fg} strokeWidth={2.2} />
                    </View>
                    <View style={styles.itemContent}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {item.title ?? 'Notification'}
                        </Text>
                        {isUnread ? <View style={styles.unreadDot} /> : null}
                      </View>
                      {item.body || item.message ? (
                        <Text style={styles.cardBody} numberOfLines={3}>
                          {item.body ?? item.message}
                        </Text>
                      ) : null}
                      <View style={styles.metaFooterRow}>
                        <View style={[styles.typeTag, { backgroundColor: meta.bg }]}>
                          <Text style={[styles.typeTagText, { color: meta.fg }]}>{meta.label}</Text>
                        </View>
                        {item.createdAt ? (
                          <Text style={styles.cardTime}>
                            {formatRelativeTime(item.createdAt)}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          <View {...panResponder.panHandlers} style={styles.bottomNotchContainer}>
            <Svg width={128} height={20} viewBox="0 0 128 20">
              <Path
                d="M 0,0 L 128,0 C 104,0 104,18 82,18 L 46,18 C 24,18 24,0 0,0 Z"
                fill="#FFFFFF"
              />
            </Svg>
            <View style={styles.bottomHandle} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  sheet: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 18,
    paddingBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 20,
      },
      android: { elevation: 14 },
    }),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingRight: 8,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  markAllText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EA580C',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFF3EE',
    borderWidth: 1,
    borderColor: '#FED7AA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18.5,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: '#0F172A',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBar: {
    flexGrow: 0,
    marginTop: 10,
    marginBottom: 4,
  },
  filterBarContent: {
    gap: 7,
    paddingRight: 8,
  },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  list: {
    flex: 1,
    marginTop: 8,
  },
  listContent: {
    paddingBottom: 12,
    gap: 9,
  },
  centerBox: {
    paddingVertical: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyTitle: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardUnread: {
    backgroundColor: '#FFF9F5',
    borderColor: '#FED7AA',
  },
  itemIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  itemContent: {
    flex: 1,
    minWidth: 0,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F4511E',
  },
  cardTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardBody: {
    marginTop: 3,
    fontSize: 12.5,
    lineHeight: 17.5,
    color: '#475569',
  },
  metaFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 7,
  },
  typeTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardTime: {
    fontSize: 11,
    fontWeight: '500',
    color: '#94A3B8',
  },
  bottomNotchContainer: {
    position: 'absolute',
    bottom: -18,
    alignSelf: 'center',
    width: 128,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomHandle: {
    position: 'absolute',
    top: 6,
    width: 32,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
});

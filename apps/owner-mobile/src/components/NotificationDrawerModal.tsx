import React, { useEffect, useRef, useState } from 'react';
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
import { Bell, BellRing, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ownerNotificationService } from '../services/api/ownerNotificationService';

interface NotificationDrawerModalProps {
  visible: boolean;
  onClose: () => void;
  onUnreadChanged?: () => void;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const MODAL_HEIGHT = Math.round(SCREEN_HEIGHT * 0.67) + 6;

export const NotificationDrawerModal: React.FC<NotificationDrawerModalProps> = ({
  visible,
  onClose,
  onUnreadChanged,
}) => {
  const insets = useSafeAreaInsets();
  const slideY = useRef(new Animated.Value(-MODAL_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<any[]>([]);

  const handleClose = () => {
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
  };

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
    if (visible) {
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

      setLoading(true);
      ownerNotificationService
        .getNotifications({ limit: 30 })
        .then((res: any) => {
          const list = Array.isArray(res) ? res : res?.items ?? res?.notifications ?? [];
          setItems(list);
        })
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }
  }, [visible, slideY, backdropOpacity]);

  const handleMarkAllRead = async () => {
    try {
      await ownerNotificationService.markAllAsRead();
      setItems((prev) =>
        prev.map((it) => ({ ...it, isRead: true, readAt: new Date().toISOString() }))
      );
      onUnreadChanged?.();
    } catch {
      // ignore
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
                <Text style={styles.subtitle}>Real-time gym alerts & operational updates</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.closeBtn}
              accessibilityLabel="Close notifications"
            >
              <X size={18} color="#334155" strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator color="#F4511E" />
              </View>
            ) : items.length === 0 ? (
              <View style={styles.centerBox}>
                <Bell size={28} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>All caught up</Text>
                <Text style={styles.emptyText}>No new notifications right now.</Text>
              </View>
            ) : (
              items.map((item, idx) => {
                const isUnread = !item.isRead && !item.readAt;
                return (
                  <View key={item.id ?? idx} style={[styles.card, isUnread && styles.cardUnread]}>
                    <View style={styles.cardHeaderRow}>
                      {isUnread ? <View style={styles.unreadDot} /> : null}
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {item.title ?? 'Notification'}
                      </Text>
                    </View>
                    {item.body || item.message ? (
                      <Text style={styles.cardBody}>{item.body ?? item.message}</Text>
                    ) : null}
                    {item.createdAt ? (
                      <Text style={styles.cardTime}>
                        {new Date(item.createdAt).toLocaleString()}
                      </Text>
                    ) : null}
                  </View>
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
    ...StyleSheet.absoluteFillObject,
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
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#FFF3EE',
    borderWidth: 1,
    borderColor: '#FED7AA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: '#0F172A',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flex: 1,
    marginTop: 10,
  },
  listContent: {
    paddingBottom: 12,
    gap: 10,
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
    fontWeight: '600',
    color: '#334155',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },
  card: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardUnread: {
    backgroundColor: '#FFF8F6',
    borderColor: '#FDBA74',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  cardBody: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: '#475569',
  },
  cardTime: {
    marginTop: 6,
    fontSize: 11,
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

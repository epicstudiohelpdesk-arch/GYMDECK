import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

export interface HeaderNotificationButtonProps {
  unreadCount?: number;
  onPress: () => void;
  style?: ViewStyle;
}

/**
 * Clean, borderless top-right Notification Bell icon button for the dark fluted header.
 * Features a custom vector bell (outlined when caught up, solid white when unread
 * alerts exist) and a crisp high-contrast unread count pill.
 */
export const HeaderNotificationButton: React.FC<HeaderNotificationButtonProps> = ({
  unreadCount = 0,
  onPress,
  style,
}) => {
  const pressScale = useRef(new Animated.Value(1)).current;
  const hasUnread = unreadCount > 0;
  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.9,
      tension: 320,
      friction: 22,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      tension: 260,
      friction: 18,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: pressScale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={
          hasUnread
            ? `Notifications, ${unreadCount} unread`
            : 'Notifications, all caught up'
        }
        style={styles.buttonTouch}
      >
        {/* Crisp Custom Vector Bell */}
        <Svg width={23} height={23} viewBox="0 0 24 24" fill="none">
          {/* Top crown stem */}
          <Path
            d="M12 2.4V4.1"
            stroke={hasUnread ? '#FFFFFF' : '#F3F1EF'}
            strokeWidth={hasUnread ? 2.1 : 1.9}
            strokeLinecap="round"
          />

          {/* Bell dome & flared brim */}
          <Path
            d="M17.85 14.25L19.05 16.25C19.44 16.9 18.97 17.72 18.21 17.72H5.79C5.03 17.72 4.56 16.9 4.95 16.25L6.15 14.25V10.15C6.15 6.82 8.77 4.1 12 4.1C15.23 4.1 17.85 6.82 17.85 10.15V14.25Z"
            fill={hasUnread ? '#FFFFFF' : 'none'}
            stroke={hasUnread ? '#FFFFFF' : '#F3F1EF'}
            strokeWidth={hasUnread ? 1.5 : 1.9}
            strokeLinejoin="round"
          />

          {/* Clapper arc */}
          <Path
            d="M9.65 19.5C10.12 20.44 10.99 21 12 21C13.01 21 13.88 20.44 14.35 19.5"
            stroke={hasUnread ? '#FA8A3A' : '#F3F1EF'}
            strokeWidth={hasUnread ? 2.15 : 1.9}
            strokeLinecap="round"
          />
        </Svg>

        {/* Unread Badge Pill (Anchored on Upper-Right Shoulder of Bell) */}
        {hasUnread && (
          <View style={styles.badgePill}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  buttonTouch: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    position: 'relative',
  },
  badgePill: {
    position: 'absolute',
    top: 2,
    right: 1,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    borderWidth: 2,
    borderColor: '#191614',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
    includeFontPadding: false,
  },
});

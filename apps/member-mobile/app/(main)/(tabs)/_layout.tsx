/**
 * GymDeck Member Mobile — Light Connected Sculptural Pill Bottom Navigation Dock
 * Matches reference bottom dock geometry in clean Light Theme:
 * Frosted Pearl/White connected pill nodes + Lavender active circle + Volt-Lime GO! slot.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Tabs } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  House,
  BarChart2,
  CreditCard,
  ShoppingBag,
  User,
} from 'lucide-react-native';
import { M_COLORS, M_SHADOW } from '../../../src/theme/memberTheme';

interface CustomBottomTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string; params?: any }>;
  };
  descriptors: Record<string, { options?: any }>;
  emitter?: {
    emit: (options: any) => any;
  };
  navigateToTab: (routeKey: string) => void;
  insets: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
}

const NAV_ITEMS = [
  { name: 'index', label: 'Home', icon: House },
  { name: 'workouts', label: 'Report', icon: BarChart2 },
  { name: 'shop', label: 'Shop', icon: ShoppingBag },
  { name: 'membership', label: 'Plans', icon: CreditCard },
  { name: 'profile', label: 'Profile', icon: User },
] as const;

function ConnectedPillTrack({ width, height }: { width: number; height: number }) {
  const count = 6;
  const r = Math.min(26, Math.floor((width - 10) / (count * 2.15)));
  const cy = height / 2;
  const usable = width - r * 2;
  const step = usable / (count - 1);
  const xs = Array.from({ length: count }, (_, i) => r + i * step);
  const neckHalf = r * 0.42;

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {xs.slice(0, -1).map((x1, idx) => {
        const x2 = xs[idx + 1];
        const midX = (x1 + x2) / 2;
        const inset = Math.min(r * 0.55, (x2 - x1) * 0.28);
        const lx = x1 + inset;
        const rx = x2 - inset;
        const d = [
          `M ${lx} ${cy - r * 0.72}`,
          `Q ${midX} ${cy - neckHalf} ${rx} ${cy - r * 0.72}`,
          `L ${rx} ${cy + r * 0.72}`,
          `Q ${midX} ${cy + neckHalf} ${lx} ${cy + r * 0.72}`,
          'Z',
        ].join(' ');
        return <Path key={`bridge-${idx}`} d={d} fill={M_COLORS.white} />;
      })}
      {xs.map((cx, idx) => (
        <Circle key={`node-${idx}`} cx={cx} cy={cy} r={r} fill={M_COLORS.white} />
      ))}
    </Svg>
  );
}

function CustomTabBar({
  state,
  descriptors,
  insets,
  navigateToTab,
  emitter,
}: CustomBottomTabBarProps) {
  const { width: winWidth } = useWindowDimensions();
  const bottomPad = Math.max(insets?.bottom ?? 0, 10);
  const dockWidth = Math.min(winWidth - 28, 436);
  const dockHeight = 58;

  const activeRoute = state.routes[state.index];
  const goRoute = state.routes.find((r) => r.name === 'check-in');
  const isGoFocused = activeRoute?.name === 'check-in';

  const handleTabPress = (routeName: string) => {
    const targetRoute = state.routes.find((r) => r.name === routeName);
    if (!targetRoute) return;

    const isFocused = activeRoute?.key === targetRoute.key;
    const event = emitter?.emit({
      type: 'tabPress',
      target: targetRoute.key,
      canPreventDefault: true,
    });

    if (!isFocused && (!event || !event.defaultPrevented)) {
      navigateToTab(targetRoute.key);
    }
  };

  return (
    <View style={[styles.outerBackdrop, { paddingBottom: bottomPad }]}>
      <View
        style={[
          styles.dockWrap,
          { width: dockWidth, height: dockHeight },
        ]}
      >
        <ConnectedPillTrack width={dockWidth} height={dockHeight} />

        <View style={styles.slotsRow}>
          {NAV_ITEMS.map((item) => {
            const targetRoute = state.routes.find((r) => r.name === item.name);
            const isFocused = activeRoute?.name === item.name;
            const Icon = item.icon;

            return (
              <TouchableOpacity
                key={item.name}
                style={styles.tabSlot}
                onPress={() => handleTabPress(item.name)}
                delayPressIn={0}
                activeOpacity={0.76}
                accessibilityRole="button"
                accessibilityLabel={`${item.label} tab`}
                accessibilityState={isFocused ? { selected: true } : {}}
                testID={
                  targetRoute
                    ? descriptors[targetRoute.key]?.options?.tabBarButtonTestID
                    : undefined
                }
              >
                <View
                  style={[
                    styles.iconBubble,
                    isFocused && styles.iconBubbleFocused,
                  ]}
                >
                  <Icon
                    size={21}
                    color={isFocused ? M_COLORS.darkInk : '#5E6472'}
                    strokeWidth={isFocused ? 2.3 : 1.85}
                    fill={isFocused && item.name === 'index' ? M_COLORS.darkInk : 'none'}
                  />
                </View>
              </TouchableOpacity>
            );
          })}

          {/* Integrated Volt-Lime GO! Check-In Pass Slot */}
          <TouchableOpacity
            style={styles.tabSlot}
            onPress={() => handleTabPress('check-in')}
            delayPressIn={0}
            activeOpacity={0.84}
            accessibilityRole="button"
            accessibilityLabel="Check-in Pass GO"
            accessibilityState={isGoFocused ? { selected: true } : {}}
            testID={
              goRoute
                ? descriptors[goRoute.key]?.options?.tabBarButtonTestID
                : undefined
            }
          >
            <View
              style={[
                styles.goCircle,
                isGoFocused && styles.goCircleActive,
              ]}
            >
              <Text style={styles.goText}>GO!</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export default function MainTabsLayout() {
  return (
    <Tabs
      tabBar={(props: any) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: false,
        animation: 'none',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="workouts" options={{ title: 'Report' }} />
      <Tabs.Screen name="shop" options={{ title: 'Shop' }} />
      <Tabs.Screen name="membership" options={{ title: 'Plans' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="check-in" options={{ title: 'GO!' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  outerBackdrop: {
    backgroundColor: M_COLORS.bg,
    paddingTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockWrap: {
    position: 'relative',
    justifyContent: 'center',
    ...M_SHADOW.dock,
  },
  slotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '100%',
    paddingHorizontal: 4,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F3F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBubbleFocused: {
    backgroundColor: M_COLORS.lavenderActive,
  },
  goCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: M_COLORS.lime,
    borderWidth: 2,
    borderColor: M_COLORS.darkInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goCircleActive: {
    borderColor: M_COLORS.lavenderInk,
    borderWidth: 2.5,
  },
  goText: {
    fontSize: 12,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    letterSpacing: 0.3,
  },
});

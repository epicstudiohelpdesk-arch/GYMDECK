/**
 * GymDeck Member Mobile - Docked White Bottom Navbar with Protruding Volt-Lime GO! Button
 * Uses Expo Router 58's { state, descriptors, insets, navigateToTab, emitter } contract
 * for instant, lag-free, crash-free tab switching.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { House, BarChart2, CreditCard, ShoppingBag, User } from 'lucide-react-native';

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

function CustomTabBar({
  state,
  descriptors,
  insets,
  navigateToTab,
  emitter,
}: CustomBottomTabBarProps) {
  const bottomPad = Math.max(insets?.bottom ?? 0, 12);

  const navItems = [
    { name: 'index', label: 'Home', icon: House },
    { name: 'workouts', label: 'Report', icon: BarChart2 },
    { name: 'shop', label: 'Shop', icon: ShoppingBag },
    { name: 'membership', label: 'Plans', icon: CreditCard },
    { name: 'profile', label: 'Profile', icon: User },
  ];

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
    <View style={styles.outerBackdrop}>
      <View style={[styles.dockBar, { paddingBottom: bottomPad }]}>
        <View style={styles.dockInner}>
          {navItems.map((item) => {
            const targetRoute = state.routes.find((r) => r.name === item.name);
            const isFocused = activeRoute?.name === item.name;
            const Icon = item.icon;

            return (
              <TouchableOpacity
                key={item.name}
                style={styles.tabBtn}
                onPress={() => handleTabPress(item.name)}
                delayPressIn={0}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`${item.label} tab`}
                accessibilityState={isFocused ? { selected: true } : {}}
                testID={
                  targetRoute
                    ? descriptors[targetRoute.key]?.options?.tabBarButtonTestID
                    : undefined
                }
              >
                <Icon
                  size={23}
                  color={isFocused ? '#111318' : '#71717A'}
                  strokeWidth={isFocused ? 2.2 : 1.75}
                  fill={isFocused && item.name === 'index' ? '#111318' : 'none'}
                />
              </TouchableOpacity>
            );
          })}

          {/* Protruding Volt-Lime GO! Check-In Button */}
          <TouchableOpacity
            style={[styles.goButton, isGoFocused && styles.goButtonActive]}
            onPress={() => handleTabPress('check-in')}
            delayPressIn={0}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Check-in Pass GO"
            accessibilityState={isGoFocused ? { selected: true } : {}}
            testID={
              goRoute
                ? descriptors[goRoute.key]?.options?.tabBarButtonTestID
                : undefined
            }
          >
            <Text style={styles.goText}>GO!</Text>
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
    backgroundColor: '#121315',
  },
  dockBar: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 10,
    paddingHorizontal: 18,
    overflow: 'visible',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.18,
        shadowRadius: 14,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  dockInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 50,
    overflow: 'visible',
  },
  tabBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#D4F74E',
    borderWidth: 3.5,
    borderColor: '#111318',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    marginLeft: 6,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  goButtonActive: {
    transform: [{ scale: 1.04 }],
  },
  goText: {
    color: '#111318',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
});

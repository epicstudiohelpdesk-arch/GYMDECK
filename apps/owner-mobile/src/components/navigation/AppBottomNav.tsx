/**
 * GymDeck Owner Mobile - Global Fixed Bottom Navigation Bar
 *
 * Persistent, rock-solid floating glassmorphic navigation bar:
 * - Frosted glass capsule using BlurView (tint="light" / "dark")
 * - Whitish faded mist backdrop at the bottom so scrolling content dissolves softly
 * - Crisp minimalist vector icons (solid black fill #000000 with #FFFFFF inner details when active)
 * - Fixed position across all operational screens, hidden on auth screens
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
  Platform,
  Animated,
  useWindowDimensions,
  DeviceEventEmitter,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useSegments } from 'expo-router';
import { isLoaded as isFontLoaded } from 'expo-font';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Path,
  Circle,
} from 'react-native-svg';
import { useTheme } from '../../theme';
import { useNavigationStateStore } from '../../store/navigationStateStore';

interface NavItem {
  id: 'home' | 'finance' | 'more';
  label: string;
  route: string;
  renderIcon: (isDark: boolean, focused: boolean) => React.ReactNode;
}

const TAB_INDEX_MAP: Record<NavItem['id'], number> = {
  home: 0,
  finance: 1,
  more: 2,
};

// 1. Home Icon (Architectural House: Solid Black Fill + Crisp White Doorway when Active)
const renderHomeIcon = (isDark: boolean, focused: boolean) => {
  const strokeColor = isDark ? '#94A3B8' : '#475569';
  const rimStroke = isDark ? 'rgba(255, 255, 255, 0.28)' : 'none';
  if (focused) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M11.35 3.1a1.1 1.1 0 0 1 1.3 0l8 6.3c.35.27.55.68.55 1.11V19.2A1.8 1.8 0 0 1 19.4 21H4.6a1.8 1.8 0 0 1-1.8-1.8v-8.69c0-.43.2-.84.55-1.11l8-6.3z"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
          strokeLinejoin="round"
        />
        {/* Crisp white arched doorway detail inside solid black house */}
        <Path
          d="M9.6 21v-4.8a2.4 2.4 0 0 1 4.8 0V21"
          fill="#000000"
          stroke="#FFFFFF"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.2 10.4L12 3.4l8.8 7v8.8a1.8 1.8 0 0 1-1.8 1.8H5a1.8 1.8 0 0 1-1.8-1.8v-8.8z"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9.6 21v-4.8a2.4 2.4 0 0 1 4.8 0V21"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

// 2. Finance Icon (Executive Wallet: Solid Black Body + White Outlined Clasp & Card Seam when Active)
const renderFinanceIcon = (isDark: boolean, focused: boolean) => {
  const strokeColor = isDark ? '#94A3B8' : '#475569';
  const rimStroke = isDark ? 'rgba(255, 255, 255, 0.28)' : 'none';
  if (focused) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        {/* Top card fold peeking above wallet */}
        <Path
          d="M6.2 6.2V4.6A1.6 1.6 0 0 1 7.8 3h8.4a1.6 1.6 0 0 1 1.6 1.6v1.6"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
        />
        {/* Main wallet body filled solid black */}
        <Rect
          x="2.5"
          y="6"
          width="19"
          height="14.5"
          rx="3.4"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
        />
        {/* Subtle white seam along top wallet lip */}
        <Path
          d="M6.5 6h11"
          stroke="#FFFFFF"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
        {/* Crisp white-outlined clasp flap */}
        <Path
          d="M21.5 10.4h-5.4a2.3 2.3 0 0 0-2.3 2.3v0.8a2.3 2.3 0 0 0 2.3 2.3h5.4"
          fill="#000000"
          stroke="#FFFFFF"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Crisp white latch dot */}
        <Circle cx="16.5" cy="13.1" r="1.15" fill="#FFFFFF" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect
        x="2.5"
        y="6"
        width="19"
        height="14.5"
        rx="3.2"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M6.2 6V4.6A1.6 1.6 0 0 1 7.8 3h8.4a1.6 1.6 0 0 1 1.6 1.6V6"
        stroke={strokeColor}
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <Path
        d="M21.5 10.6h-5.3a2.2 2.2 0 0 0-2.2 2.2v0.6a2.2 2.2 0 0 0 2.2 2.2h5.3"
        stroke={strokeColor}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="16.6" cy="13.1" r="1.1" fill={strokeColor} />
    </Svg>
  );
};

// 3. More Icon (2x2 Architectural Grid Tiles: Solid Black Fill with White Inner Center Detail when Active)
const renderMoreIcon = (isDark: boolean, focused: boolean) => {
  const strokeColor = isDark ? '#94A3B8' : '#475569';
  const rimStroke = isDark ? 'rgba(255, 255, 255, 0.28)' : 'none';
  if (focused) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect
          x="3"
          y="3"
          width="7.8"
          height="7.8"
          rx="2.3"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
        />
        <Rect
          x="13.2"
          y="3"
          width="7.8"
          height="7.8"
          rx="2.3"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
        />
        <Rect
          x="3"
          y="13.2"
          width="7.8"
          height="7.8"
          rx="2.3"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
        />
        <Rect
          x="13.2"
          y="13.2"
          width="7.8"
          height="7.8"
          rx="2.3"
          fill="#000000"
          stroke={rimStroke}
          strokeWidth={isDark ? 1 : 0}
        />
        {/* Crisp white inner ring on top-right tile to accentuate active modules grid */}
        <Circle cx="17.1" cy="6.9" r="1.45" stroke="#FFFFFF" strokeWidth={1.4} fill="none" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3.4"
        y="3.4"
        width="7.2"
        height="7.2"
        rx="2.1"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect
        x="13.4"
        y="3.4"
        width="7.2"
        height="7.2"
        rx="2.1"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect
        x="3.4"
        y="13.4"
        width="7.2"
        height="7.2"
        rx="2.1"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect
        x="13.4"
        y="13.4"
        width="7.2"
        height="7.2"
        rx="2.1"
        stroke={strokeColor}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    route: '/(tabs)',
    renderIcon: renderHomeIcon,
  },
  {
    id: 'finance',
    label: 'Finance',
    route: '/(tabs)/finance',
    renderIcon: renderFinanceIcon,
  },
  {
    id: 'more',
    label: 'More',
    route: '/(tabs)/more',
    renderIcon: renderMoreIcon,
  },
];

interface BottomNavTabItemProps {
  item: NavItem;
  isActive: boolean;
  isDark: boolean;
  onPress: (item: NavItem) => void;
}

const BottomNavTabItem: React.FC<BottomNavTabItemProps> = React.memo(({
  item,
  isActive,
  isDark,
  onPress,
}) => {
  const pressScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.9,
      speed: 85,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      speed: 65,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  return (
    <TouchableOpacity
      style={styles.tabItem}
      onPress={() => onPress(item)}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      delayPressIn={0}
      activeOpacity={0.78}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={`${item.label} tab`}
    >
      {/* Subtle active indicator accent at top of tab */}
      {isActive && (
        <View
          style={[
            styles.activeIndicatorPill,
            { backgroundColor: isDark ? '#FFFFFF' : '#000000' },
          ]}
        />
      )}

      <Animated.View style={{ alignItems: 'center', transform: [{ scale: pressScale }] }}>
        {/* Tab Icon */}
        <View style={styles.iconContainer}>
          {item.renderIcon(isDark, isActive)}
        </View>

        {/* Tab Label */}
        <Text
          style={[
            styles.tabLabel,
            isActive
              ? [
                  styles.activeTabLabel,
                  { color: isDark ? '#FFFFFF' : '#000000' },
                ]
              : [
                  styles.inactiveTabLabel,
                  { color: isDark ? '#94A3B8' : '#64748B' },
                ],
          ]}
          numberOfLines={1}
        >
          {item.label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
});

export const AppBottomNav: React.FC = () => {
  const router = useRouter();
  const segments = useSegments() as unknown as string[];
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { isDark } = useTheme();
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [optimisticTabId, setOptimisticTabId] = useState<NavItem['id'] | null>(null);
  const brandFontReady = isFontLoaded('Ethnocentric-Regular');

  // Circular Action Button Press Spring Animation
  const pressScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.92,
      speed: 70,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      speed: 55,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  const handleCircularPress = () => {
    const store = useNavigationStateStore.getState();
    const onHomeTab = segments[0] === '(tabs)' && (!segments[1] || segments[1] === 'index');
    setOptimisticTabId(null);
    if (onHomeTab && store.activeCategory === 'members') {
      DeviceEventEmitter.emit('OPEN_ADD_MEMBER_MODAL');
      return;
    }
    store.setPendingOpenAddMember(true);
    store.setActiveCategory('members');
    if (!onHomeTab) {
      if (typeof (router as any).canDismiss === 'function' && (router as any).canDismiss()) {
        (router as any).dismissAll();
      }
      router.navigate('/(tabs)' as any);
    }
    DeviceEventEmitter.emit('OPEN_ADD_MEMBER_MODAL');
  };

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false)
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const inAuthGroup = segments[0] === '(auth)';
  const activeCategory = useNavigationStateStore((state) => state.activeCategory);

  // Determine active tab based on route segments
  const routeActiveTabId: NavItem['id'] | null = useMemo(() => {
    const first = segments[0] as string | undefined;
    const second = segments[1] as string | undefined;

    if (first === '(tabs)') {
      if (second === 'finance') return 'finance';
      if (second === 'more') return 'more';
      if (!second || second === 'index') {
        // If a horizontal category page is currently active, Home is not selected
        if (activeCategory) {
          return null;
        }
        return 'home';
      }
      return null;
    }

    if (first === 'finance') return 'finance';

    if (
      first === 'trainers' ||
      first === 'pt' ||
      first === 'plans' ||
      first === 'reports' ||
      first === 'notifications' ||
      first === 'settings' ||
      first === 'security' ||
      first === 'account' ||
      first === 'sync'
    ) {
      return 'more';
    }

    return null;
  }, [segments, activeCategory]);

  // Clear optimistic tab selection once router segments settle or when Home selects an in-place category
  useEffect(() => {
    if (optimisticTabId && routeActiveTabId === optimisticTabId) {
      setOptimisticTabId(null);
    }
  }, [optimisticTabId, routeActiveTabId]);

  useEffect(() => {
    if (activeCategory !== null && routeActiveTabId === null) {
      setOptimisticTabId(null);
    }
  }, [activeCategory, routeActiveTabId]);

  useEffect(() => {
    if (!optimisticTabId) return;
    const timer = setTimeout(() => setOptimisticTabId(null), 400);
    return () => clearTimeout(timer);
  }, [optimisticTabId]);

  const activeTabId = optimisticTabId ?? routeActiveTabId;

  const handleTabPress = useCallback((item: NavItem) => {
    // Immediate optimistic visual active feedback on frame 0
    setOptimisticTabId(item.id);

    if (item.id === 'home') {
      const onHomeRoot = segments[0] === '(tabs)' && (!segments[1] || segments[1] === 'index');
      if (useNavigationStateStore.getState().activeCategory !== null) {
        useNavigationStateStore.getState().setActiveCategory(null);
      }
      DeviceEventEmitter.emit('NAVIGATE_TO_HOME_ROOT');
      if (!onHomeRoot) {
        requestAnimationFrame(() => {
          if (segments[0] !== '(tabs)' && typeof (router as any).canDismiss === 'function' && (router as any).canDismiss()) {
            (router as any).dismissAll();
          }
          router.navigate('/(tabs)' as any);
        });
      }
      return;
    }

    const isAtTabRoot = segments[0] === '(tabs)' && segments[1] === item.id;
    if (routeActiveTabId === item.id && isAtTabRoot) {
      return;
    }

    // Let the active icon/pill commit and paint first, then switch tab route on the very next frame
    requestAnimationFrame(() => {
      if (segments[0] !== '(tabs)' && typeof (router as any).canDismiss === 'function' && (router as any).canDismiss()) {
        (router as any).dismissAll();
      }
      router.navigate(item.route as any);
    });
  }, [segments, routeActiveTabId, router]);

  // Dimensions & Geometry for the Scaled Squared Cutout Navbar
  const navGeometry = useMemo(() => {
    const EXTRA_TOP = 24; // Headroom above navbar top edge allowing the GymDeck button to pop up cleanly without hit-test clipping
    const TAB_BAR_HEIGHT = 64; // Scaled ergonomic mobile bottom tab height
    const totalHeight = TAB_BAR_HEIGHT + insets.bottom;
    const containerHeight = totalHeight + EXTRA_TOP;

    const buttonRadius = 31;
    const buttonDiameter = 62;
    const rightMargin = 16;
    const cx = screenWidth - rightMargin - buttonRadius;
    const cy = EXTRA_TOP + 13; // Button vertical center (18px pops above navbar top edge y0)
    const y0 = EXTRA_TOP; // Top edge of the squared navbar

    const flare = 50; // Left/right distance from center to notch shoulder start
    const notchArcRadius = 38; // Cutout arc radius giving ~7px clean margin around the button

    const notchContourPath = `M 0,${y0} L ${(cx - flare).toFixed(1)},${y0} C ${(cx - 44).toFixed(1)},${y0} ${(cx - notchArcRadius).toFixed(1)},${y0 + 4} ${(cx - notchArcRadius).toFixed(1)},${y0 + 10} A ${notchArcRadius} ${notchArcRadius} 0 0 0 ${(cx + notchArcRadius).toFixed(1)},${y0 + 10} C ${(cx + notchArcRadius).toFixed(1)},${y0 + 4} ${(cx + 44).toFixed(1)},${y0} ${Math.min(cx + flare, screenWidth).toFixed(1)},${y0} L ${screenWidth},${y0}`;
    const navbarBgPath = `${notchContourPath} L ${screenWidth},${containerHeight} L 0,${containerHeight} Z`;
    const tabsWidth = Math.max(cx - flare - 8, 160);

    return {
      EXTRA_TOP,
      TAB_BAR_HEIGHT,
      containerHeight,
      buttonRadius,
      buttonDiameter,
      cx,
      cy,
      notchContourPath,
      navbarBgPath,
      tabsWidth,
    };
  }, [screenWidth, insets.bottom]);

  if (inAuthGroup || isKeyboardVisible) {
    return null;
  }

  const {
    EXTRA_TOP,
    TAB_BAR_HEIGHT,
    containerHeight,
    buttonRadius,
    buttonDiameter,
    cx,
    cy,
    notchContourPath,
    navbarBgPath,
    tabsWidth,
  } = navGeometry;

  return (
    <View
      style={[
        styles.outerDock,
        {
          height: containerHeight,
        },
      ]}
      pointerEvents="box-none"
    >
      {/* 1. Squared Navbar Background with Cutout Notch & Top Border Stroke */}
      <Svg
        width={screenWidth}
        height={containerHeight}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="navbarBgGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset="0%"
              stopColor={isDark ? '#0F172A' : '#FFFFFF'}
              stopOpacity={1}
            />
            <Stop
              offset="100%"
              stopColor={isDark ? '#090D16' : '#FAFAFA'}
              stopOpacity={1}
            />
          </LinearGradient>
        </Defs>

        {/* Solid squared navbar background with cutout notch */}
        <Path
          d={navbarBgPath}
          fill="url(#navbarBgGrad)"
        />

        {/* Crisp continuous top hairline border following both flat edges and the scooped cutout notch */}
        <Path
          d={notchContourPath}
          stroke={isDark ? '#334155' : '#E2E8F0'}
          strokeWidth={1}
          fill="none"
        />
      </Svg>

      {/* 2. Tab Navigation Items (Left & Center Section) */}
      <View
        style={[
          styles.tabsRow,
          {
            top: EXTRA_TOP,
            width: tabsWidth,
            height: TAB_BAR_HEIGHT,
          },
        ]}
      >
        {NAV_ITEMS.map((item) => (
          <BottomNavTabItem
            key={item.id}
            item={item}
            isActive={activeTabId === item.id}
            isDark={isDark}
            onPress={handleTabPress}
          />
        ))}
      </View>

      {/* 3. Popped Circular GymDeck Action Button in Cutout Socket */}
      <Animated.View
        style={[
          styles.circularButtonWrapper,
          {
            top: cy - buttonRadius,
            left: cx - buttonRadius,
            width: buttonDiameter,
            height: buttonDiameter,
            borderRadius: buttonRadius,
            transform: [{ scale: pressScale }],
          },
        ]}
      >
        <TouchableOpacity
          onPress={handleCircularPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          delayPressIn={0}
          activeOpacity={0.88}
          style={[
            styles.circularTouchable,
            {
              width: buttonDiameter,
              height: buttonDiameter,
              borderRadius: buttonRadius,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="GymDeck brand button"
        >
          {/* Radiant Orange Gradient Surface */}
          <View
            style={[
              styles.orangeCircleSurface,
              {
                width: buttonDiameter,
                height: buttonDiameter,
                borderRadius: buttonRadius,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.45)' : '#FFFFFF',
              },
            ]}
          >
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="gymdeckOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FF6224" />
                  <Stop offset="100%" stopColor="#DC3600" />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#gymdeckOrangeGrad)" />
            </Svg>

            {/* Centered Compact Ethnocentric GYMDECK Wordmark */}
            <Text
              style={[
                styles.circularBrandText,
                brandFontReady ? { fontFamily: 'Ethnocentric-Regular' } : { fontWeight: '900' },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
            >
              GYMDECK
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 12,
  },
  tabsRow: {
    position: 'absolute',
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
    position: 'relative',
  },
  activeIndicatorPill: {
    position: 'absolute',
    top: 0,
    width: 26,
    height: 3.5,
    borderRadius: 2,
  },
  iconContainer: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10.5,
    height: 14,
    lineHeight: 14,
    marginTop: 3,
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  activeTabLabel: {
    fontWeight: '800',
  },
  inactiveTabLabel: {
    fontWeight: '600',
  },
  circularButtonWrapper: {
    position: 'absolute',
    shadowColor: '#EA4303',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.38,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 110,
  },
  circularTouchable: {
    overflow: 'hidden',
  },
  orangeCircleSurface: {
    backgroundColor: '#EA4303',
    overflow: 'hidden',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  circularBrandText: {
    fontSize: 7.0,
    lineHeight: 10,
    color: '#FFFFFF',
    letterSpacing: 0.7,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    textShadowColor: 'rgba(0, 0, 0, 0.28)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

export default AppBottomNav;

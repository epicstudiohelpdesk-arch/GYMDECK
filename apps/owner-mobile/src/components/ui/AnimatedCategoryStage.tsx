import React, { useLayoutEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, Text, TouchableOpacity, View, ViewStyle, TextStyle } from 'react-native';

export interface AnimatedCategoryStageProps {
  /** Current active view key (supports optional ":tick" suffix to replay on tab focus) */
  categoryKey: string;
  /** Ordered list of category ids */
  order?: readonly string[];
  children: React.ReactNode;
}

const PRO_EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * Pure GPU-translated micro-lift entrance for page content below the fixed header.
 * Tuned to 75ms so pages appear immediately on tap without lag.
 */
export const AnimatedCategoryStage: React.FC<AnimatedCategoryStageProps> = ({
  children,
}) => {
  return <View style={{ flex: 1 }}>{children}</View>;
};

export interface AnimatedCategoryTabProps {
  label: string;
  isActive: boolean;
  isDark: boolean;
  onPress: () => void;
  renderIcon: (isDark: boolean, active: boolean) => React.ReactNode;
  tabStyle: StyleProp<ViewStyle>;
  iconWrapStyle: StyleProp<ViewStyle>;
  textStyle: StyleProp<TextStyle>;
  activeTextStyle: StyleProp<TextStyle>;
  underlineStyle: StyleProp<ViewStyle>;
  activeUnderlineColor?: string;
  activeTextColor?: string;
  inactiveTextColor?: string;
}

/**
 * Horizontal category rail button with immediate tactile press scale
 * and crisp, pre-paint animated active underline indicator.
 */
export const AnimatedCategoryTab: React.FC<AnimatedCategoryTabProps> = React.memo(({
  label,
  isActive,
  isDark,
  onPress,
  renderIcon,
  tabStyle,
  iconWrapStyle,
  textStyle,
  activeTextStyle,
  underlineStyle,
  activeUnderlineColor,
  activeTextColor,
  inactiveTextColor,
}) => {
  const pressScale = useRef(new Animated.Value(1)).current;
  const underlineAnim = useRef(new Animated.Value(isActive ? 1 : 0)).current;
  const isFirstRender = useRef(true);

  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      underlineAnim.setValue(isActive ? 1 : 0);
      return;
    }
    if (!isActive) {
      underlineAnim.stopAnimation();
      underlineAnim.setValue(0);
      return;
    }
    underlineAnim.stopAnimation();
    underlineAnim.setValue(0.72);
    Animated.timing(underlineAnim, {
      toValue: 1,
      duration: 45,
      easing: PRO_EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [isActive, underlineAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.9,
      speed: 95,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      speed: 80,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  return (
    <TouchableOpacity
      style={tabStyle}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      delayPressIn={0}
      activeOpacity={0.82}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={`${label} category`}
    >
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: pressScale }] }}>
        <View style={iconWrapStyle}>{renderIcon(isDark, isActive)}</View>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[
            textStyle,
            isActive
              ? [activeTextStyle, { color: activeTextColor ?? (isDark ? '#F8FAFC' : '#000000') }]
              : { color: inactiveTextColor ?? (isDark ? '#CBD5E1' : '#0F172A') },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          underlineStyle,
          {
            backgroundColor: activeUnderlineColor ?? (isDark ? '#38BDF8' : '#000000'),
            opacity: isActive ? 1 : 0,
            transform: [{ scaleX: underlineAnim }],
          },
        ]}
      />
    </TouchableOpacity>
  );
});

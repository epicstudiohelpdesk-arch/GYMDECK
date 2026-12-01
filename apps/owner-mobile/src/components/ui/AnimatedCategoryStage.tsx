import React, { useEffect, useLayoutEffect, useRef } from 'react';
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
 * Pure GPU-translated vertical glide entrance for page content below the fixed header.
 * Keeps opacity at 1 (no alpha bleed-through or offscreen texture artifacts) and
 * avoids scale distortion so text/SVGs stay crisp and transitions run smoothly.
 */
export const AnimatedCategoryStage: React.FC<AnimatedCategoryStageProps> = ({
  categoryKey,
  children,
}) => {
  const translateY = useRef(new Animated.Value(0)).current;

  const isInitialMount = useRef(true);
  const prevKeyRef = useRef(categoryKey);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useLayoutEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      prevKeyRef.current = categoryKey;
      return;
    }

    if (prevKeyRef.current === categoryKey) {
      return;
    }

    prevKeyRef.current = categoryKey;
    activeAnimRef.current?.stop();

    translateY.setValue(16);

    const anim = Animated.timing(translateY, {
      toValue: 0,
      duration: 180,
      easing: PRO_EASE_OUT,
      useNativeDriver: true,
    });
    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [categoryKey, translateY]);

  return (
    <Animated.View
      style={{
        flex: 1,
        transform: [{ translateY }],
      }}
    >
      {children}
    </Animated.View>
  );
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
 * and animated active underline indicator.
 */
export const AnimatedCategoryTab: React.FC<AnimatedCategoryTabProps> = ({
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

  useEffect(() => {
    Animated.timing(underlineAnim, {
      toValue: isActive ? 1 : 0,
      duration: 180,
      easing: PRO_EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [isActive, underlineAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.92,
      speed: 55,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      damping: 18,
      stiffness: 380,
      useNativeDriver: true,
    }).start();
  };

  const underlineScaleX = underlineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
  });

  return (
    <TouchableOpacity
      style={tabStyle}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      delayPressIn={0}
      activeOpacity={0.75}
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
            opacity: underlineAnim,
            transform: [{ scaleX: underlineScaleX }],
          },
        ]}
      />
    </TouchableOpacity>
  );
};

/**
 * GymDeck Member Mobile - Vibrant Volt-Lime Auth Header
 * Mirrors the architectural contrast of Owner Mobile's colored curved header,
 * tailored to Member Mobile's signature #D4F74E Volt-Lime & #111318 Charcoal palette.
 */

import React from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Pattern, Path, Rect, RadialGradient, Stop } from 'react-native-svg';
import { ChevronLeft, Dumbbell } from 'lucide-react-native';

interface CurvedAuthHeaderProps {
  title: string;
  subtitle: string;
  showBack?: boolean;
  onBack?: () => void;
}

const { width } = Dimensions.get('window');

export const CurvedAuthHeader: React.FC<CurvedAuthHeaderProps> = ({
  title,
  subtitle,
  showBack = false,
  onBack,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 14, 32) }]}>
      {/* Layered Geometric Cards + Subtle Grid + Highlight Glow */}
      <View style={styles.bgDecorWrapper} pointerEvents="none">
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <Pattern id="voltGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <Path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="rgba(17, 19, 24, 0.065)"
                strokeWidth="1"
              />
            </Pattern>
            <RadialGradient id="voltHighlight" cx="50%" cy="25%" r="70%">
              <Stop offset="0%" stopColor="#EEFFB0" stopOpacity="0.55" />
              <Stop offset="100%" stopColor="#D4F74E" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill="url(#voltGrid)" />
          <Rect x={0} y={0} width="100%" height="100%" fill="url(#voltHighlight)" />
        </Svg>

        <View style={[styles.decorCard, styles.decorLeft]} />
        <View style={[styles.decorCard, styles.decorCenter]} />
        <View style={[styles.decorCard, styles.decorRight]} />
        <View style={styles.decorGlow} />
      </View>

      {/* Top Bar: Back Button + Optically Centered GYMDECK Brand */}
      <View style={styles.topRow}>
        {showBack ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={onBack}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={20} color="#111318" strokeWidth={2.5} />
          </TouchableOpacity>
        ) : (
          <View style={styles.sideSpacer} />
        )}

        <View style={styles.brandRow}>
          <View style={styles.brandIconBox}>
            <Dumbbell size={16} color="#D4F74E" strokeWidth={2.4} />
          </View>
          <Text style={styles.brandName}>GYMDECK</Text>
        </View>

        <View style={styles.sideSpacer} />
      </View>

      {/* Centered Crisp Dark Editorial Title & Subtitle */}
      <View style={styles.headlineBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#D4F74E',
    paddingHorizontal: 22,
    paddingBottom: 48,
    position: 'relative',
    overflow: 'hidden',
  },
  bgDecorWrapper: {
    ...StyleSheet.absoluteFill,
  },
  decorCard: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
  },
  decorLeft: {
    width: 110,
    height: 120,
    top: -12,
    left: -22,
    opacity: 0.24,
    transform: [{ rotate: '-14deg' }],
  },
  decorCenter: {
    width: 140,
    height: 130,
    top: -26,
    left: width * 0.35,
    opacity: 0.2,
    transform: [{ rotate: '8deg' }],
  },
  decorRight: {
    width: 120,
    height: 130,
    top: -16,
    right: -25,
    opacity: 0.24,
    transform: [{ rotate: '18deg' }],
  },
  decorGlow: {
    position: 'absolute',
    width: width * 0.8,
    height: 140,
    bottom: -45,
    left: width * 0.1,
    backgroundColor: '#E9FF96',
    borderRadius: 70,
    opacity: 0.5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    zIndex: 2,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(17, 19, 24, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideSpacer: {
    width: 38,
    height: 38,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#111318',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  brandName: {
    fontFamily: 'Ethnocentric-Regular',
    fontSize: 16,
    color: '#111318',
    letterSpacing: 1.5,
  },
  headlineBlock: {
    alignItems: 'center',
    zIndex: 2,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    color: '#111318',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(17, 19, 24, 0.76)',
    marginTop: 5,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
});

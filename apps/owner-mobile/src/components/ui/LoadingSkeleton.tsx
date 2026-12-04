/**
 * GymDeck Owner Mobile - Content-Shaped Loading Skeletons
 *
 * Content-shaped placeholders providing predictable visual layouts during async queries.
 */

import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, ViewStyle, Easing, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '../../theme';
import { FlutedHeaderBackground } from './FlutedHeaderBackground';

interface SkeletonBoxProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = '100%',
  height = 16,
  borderRadius,
  style,
}) => {
  const { colors, radii } = useTheme();
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.75,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius: borderRadius ?? radii.xs,
          backgroundColor: colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
};

export const MetricCardSkeleton: React.FC = () => {
  const { colors, radii } = useTheme();

  return (
    <View style={[styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
      <View style={styles.rowBetween}>
        <SkeletonBox width={36} height={36} borderRadius={radii.md} />
        <SkeletonBox width={50} height={18} borderRadius={radii.xs} />
      </View>
      <SkeletonBox width="60%" height={26} style={{ marginTop: 12 }} />
      <SkeletonBox width="40%" height={14} style={{ marginTop: 6 }} />
    </View>
  );
};

export const MemberCardSkeleton: React.FC = () => {
  const { colors, radii } = useTheme();

  return (
    <View style={[styles.skeletonRow, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
      <SkeletonBox width={42} height={42} borderRadius={radii.md} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <SkeletonBox width="70%" height={16} />
        <SkeletonBox width="45%" height={12} style={{ marginTop: 6 }} />
      </View>
      <SkeletonBox width={55} height={20} borderRadius={radii.sm} />
    </View>
  );
};

export const AttendanceRowSkeleton: React.FC = () => {
  const { colors, radii } = useTheme();

  return (
    <View style={[styles.skeletonAttendanceRow, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
      <SkeletonBox width={38} height={38} borderRadius={radii.md} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <SkeletonBox width="55%" height={15} />
        <SkeletonBox width="75%" height={11} style={{ marginTop: 5 }} />
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <SkeletonBox width={64} height={20} borderRadius={radii.xs} />
        <SkeletonBox width={50} height={12} style={{ marginTop: 4 }} />
      </View>
    </View>
  );
};

export const TransactionRowSkeleton: React.FC = () => {
  const { colors, radii } = useTheme();

  return (
    <View style={[styles.skeletonTransactionRow, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
      <SkeletonBox width={38} height={38} borderRadius={radii.md} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <SkeletonBox width="60%" height={15} />
        <SkeletonBox width="40%" height={11} style={{ marginTop: 5 }} />
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <SkeletonBox width={70} height={18} />
        <SkeletonBox width={50} height={12} style={{ marginTop: 4 }} />
      </View>
    </View>
  );
};

export const PendingDueRowSkeleton: React.FC = () => {
  const { colors, radii } = useTheme();

  return (
    <View style={[styles.skeletonDueRow, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
      <SkeletonBox width={38} height={38} borderRadius={radii.md} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <SkeletonBox width="50%" height={15} />
        <SkeletonBox width="35%" height={11} style={{ marginTop: 5 }} />
      </View>
      <View style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 8 }}>
        <SkeletonBox width={60} height={16} />
        <SkeletonBox width={65} height={32} borderRadius={radii.sm} />
      </View>
    </View>
  );
};

/**
 * Shared synchronized shimmer driver for Flipkart/Blinkit-style wireframe layouts.
 */
function useWireframeShimmer() {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 1050,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 1050,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  return shimmer;
}

interface WireframeBlockProps {
  shimmer: Animated.Value;
  width?: number | string;
  height?: number;
  borderRadius?: number;
  isDark?: boolean;
  tone?: 'base' | 'subtle' | 'onDark';
  style?: ViewStyle;
}

const WireframeBlock: React.FC<WireframeBlockProps> = ({
  shimmer,
  width = '100%',
  height = 14,
  borderRadius = 6,
  isDark = false,
  tone = 'base',
  style,
}) => {
  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.92],
  });

  const translateX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-120, 160],
  });

  const bgColor =
    tone === 'onDark'
      ? 'rgba(148, 163, 184, 0.24)'
      : tone === 'subtle'
      ? isDark
        ? '#1E293B'
        : '#F1F5F9'
      : isDark
      ? '#263244'
      : '#E2E8F0';

  const sheenColor =
    tone === 'onDark'
      ? 'rgba(255, 255, 255, 0.14)'
      : isDark
      ? 'rgba(148, 163, 184, 0.14)'
      : 'rgba(255, 255, 255, 0.55)';

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: bgColor,
          opacity,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: 72,
          backgroundColor: sheenColor,
          transform: [{ translateX }, { skewX: '-18deg' }],
        }}
      />
    </Animated.View>
  );
};

interface MemberWireframeCardProps {
  shimmer: Animated.Value;
  isDark: boolean;
}

const MemberWireframeCard: React.FC<MemberWireframeCardProps> = ({ shimmer, isDark }) => {
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';
  const dividerColor = isDark ? '#334155' : '#F1F5F9';

  return (
    <View style={[styles.memberWireframeCard, { backgroundColor: cardBg, borderColor }]}>
      {/* Top Row: Circular Avatar + Name & Member Code */}
      <View style={styles.wireframeRow}>
        <WireframeBlock shimmer={shimmer} width={42} height={42} borderRadius={21} isDark={isDark} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <WireframeBlock shimmer={shimmer} width="58%" height={14} borderRadius={5} isDark={isDark} />
          <WireframeBlock
            shimmer={shimmer}
            width="42%"
            height={10}
            borderRadius={4}
            isDark={isDark}
            tone="subtle"
            style={{ marginTop: 7 }}
          />
        </View>
      </View>

      {/* Info Bar: Membership Expiration / Validity */}
      <View style={[styles.memberWireframeInfoBar, { borderTopColor: dividerColor }]}>
        <WireframeBlock shimmer={shimmer} width="60%" height={11} borderRadius={4} isDark={isDark} tone="subtle" />
      </View>

      {/* Bottom Actions Row: View button + 3 quick action squares */}
      <View style={styles.memberWireframeActions}>
        <WireframeBlock shimmer={shimmer} width={68} height={26} borderRadius={6} isDark={isDark} />
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <WireframeBlock shimmer={shimmer} width={30} height={30} borderRadius={7} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width={30} height={30} borderRadius={7} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width={30} height={30} borderRadius={7} isDark={isDark} tone="subtle" />
        </View>
      </View>
    </View>
  );
};

export type DirectoryWireframeVariant = 'member' | 'plan' | 'trainer' | 'record';

const PlanWireframeCard: React.FC<MemberWireframeCardProps> = ({ shimmer, isDark }) => {
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';
  const dividerColor = isDark ? '#334155' : '#F1F5F9';

  return (
    <View style={[styles.memberWireframeCard, { backgroundColor: cardBg, borderColor }]}>
      <View style={[styles.wireframeRow, { justifyContent: 'space-between' }]}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <WireframeBlock shimmer={shimmer} width={64} height={16} borderRadius={5} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width="68%" height={15} borderRadius={5} isDark={isDark} style={{ marginTop: 7 }} />
          <WireframeBlock shimmer={shimmer} width="46%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
        </View>
        <WireframeBlock shimmer={shimmer} width={76} height={28} borderRadius={8} isDark={isDark} />
      </View>

      <View style={[styles.memberWireframeInfoBar, { borderTopColor: dividerColor, flexDirection: 'row', justifyContent: 'space-between' }]}>
        <WireframeBlock shimmer={shimmer} width="38%" height={11} borderRadius={4} isDark={isDark} tone="subtle" />
        <WireframeBlock shimmer={shimmer} width="26%" height={11} borderRadius={4} isDark={isDark} tone="subtle" />
      </View>

      <View style={styles.memberWireframeActions}>
        <WireframeBlock shimmer={shimmer} width={76} height={28} borderRadius={6} isDark={isDark} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <WireframeBlock shimmer={shimmer} width={62} height={28} borderRadius={6} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width={30} height={28} borderRadius={6} isDark={isDark} tone="subtle" />
        </View>
      </View>
    </View>
  );
};

const TrainerWireframeCard: React.FC<MemberWireframeCardProps> = ({ shimmer, isDark }) => {
  const cardBg = isDark ? '#0F172A' : '#FFFFFF';
  const borderColor = isDark ? '#1E293B' : '#E2E8F0';
  const dividerColor = isDark ? '#1E293B' : '#F1F5F9';

  return (
    <View style={[styles.memberWireframeCard, { backgroundColor: cardBg, borderColor }]}>
      <View style={styles.wireframeRow}>
        <WireframeBlock shimmer={shimmer} width={44} height={44} borderRadius={22} isDark={isDark} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <WireframeBlock shimmer={shimmer} width="54%" height={14} borderRadius={5} isDark={isDark} />
          <WireframeBlock shimmer={shimmer} width="38%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
        </View>
        <WireframeBlock shimmer={shimmer} width={60} height={22} borderRadius={6} isDark={isDark} tone="subtle" />
      </View>

      <View style={[styles.memberWireframeInfoBar, { borderTopColor: dividerColor, flexDirection: 'row', gap: 8 }]}>
        <WireframeBlock shimmer={shimmer} width={86} height={20} borderRadius={6} isDark={isDark} tone="subtle" />
        <WireframeBlock shimmer={shimmer} width={96} height={20} borderRadius={6} isDark={isDark} tone="subtle" />
      </View>

      <View style={styles.memberWireframeActions}>
        <WireframeBlock shimmer={shimmer} width={84} height={28} borderRadius={7} isDark={isDark} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <WireframeBlock shimmer={shimmer} width={30} height={30} borderRadius={7} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width={30} height={30} borderRadius={7} isDark={isDark} tone="subtle" />
        </View>
      </View>
    </View>
  );
};

const RecordWireframeCard: React.FC<MemberWireframeCardProps> = ({ shimmer, isDark }) => {
  const cardBg = isDark ? '#0F172A' : '#FFFFFF';
  const borderColor = isDark ? '#1E293B' : '#E2E8F0';
  const dividerColor = isDark ? '#1E293B' : '#F1F5F9';

  return (
    <View style={[styles.memberWireframeCard, { backgroundColor: cardBg, borderColor }]}>
      <View style={styles.wireframeRow}>
        <WireframeBlock shimmer={shimmer} width={38} height={38} borderRadius={19} isDark={isDark} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <WireframeBlock shimmer={shimmer} width="52%" height={14} borderRadius={5} isDark={isDark} />
          <WireframeBlock shimmer={shimmer} width="34%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
        </View>
        <WireframeBlock shimmer={shimmer} width={64} height={22} borderRadius={6} isDark={isDark} tone="subtle" />
      </View>

      <View style={[styles.memberWireframeInfoBar, { borderTopColor: dividerColor, flexDirection: 'row', justifyContent: 'space-between' }]}>
        <WireframeBlock shimmer={shimmer} width="46%" height={11} borderRadius={4} isDark={isDark} tone="subtle" />
        <WireframeBlock shimmer={shimmer} width={78} height={26} borderRadius={6} isDark={isDark} />
      </View>
    </View>
  );
};

const renderWireframeCard = (
  variant: DirectoryWireframeVariant,
  shimmer: Animated.Value,
  isDark: boolean,
  key: number
) => {
  switch (variant) {
    case 'plan':
      return <PlanWireframeCard key={key} shimmer={shimmer} isDark={isDark} />;
    case 'trainer':
      return <TrainerWireframeCard key={key} shimmer={shimmer} isDark={isDark} />;
    case 'record':
      return <RecordWireframeCard key={key} shimmer={shimmer} isDark={isDark} />;
    case 'member':
    default:
      return <MemberWireframeCard key={key} shimmer={shimmer} isDark={isDark} />;
  }
};

export const DirectoryListWireframe: React.FC<{
  isDark?: boolean;
  variant?: DirectoryWireframeVariant;
  count?: number;
}> = ({ isDark = false, variant = 'member', count = 4 }) => {
  const shimmer = useWireframeShimmer();
  return (
    <View style={{ gap: 10 }}>
      {Array.from({ length: count }, (_, idx) => renderWireframeCard(variant, shimmer, isDark, idx))}
    </View>
  );
};

export const InPlaceMembersListWireframe: React.FC<{ isDark?: boolean; count?: number }> = ({
  isDark = false,
  count = 4,
}) => <DirectoryListWireframe isDark={isDark} variant="member" count={count} />;

export const DirectoryPageWireframe: React.FC<{
  isDark?: boolean;
  variant?: DirectoryWireframeVariant;
}> = ({ isDark = false, variant = 'member' }) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';
  const darkHeaderBg = isDark ? '#090D16' : '#0B1120';

  return (
    <View>
      {/* 1. Executive Header Card Wireframe */}
      <View
        style={[
          styles.wireframeHeaderCard,
          { backgroundColor: darkHeaderBg, borderColor: '#1E293B' },
        ]}
      >
        <WireframeBlock shimmer={shimmer} width={98} height={9} borderRadius={4} tone="onDark" />
        <WireframeBlock
          shimmer={shimmer}
          width={170}
          height={20}
          borderRadius={6}
          tone="onDark"
          style={{ marginTop: 8 }}
        />
        <WireframeBlock
          shimmer={shimmer}
          width={215}
          height={11}
          borderRadius={4}
          tone="onDark"
          style={{ marginTop: 7 }}
        />
      </View>

      {/* 2. Action Banner Wireframe */}
      <View
        style={[
          styles.wireframeAdmissionCard,
          { backgroundColor: cardBg, borderColor },
        ]}
      >
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 12 }}>
          <WireframeBlock shimmer={shimmer} width={26} height={26} borderRadius={7} isDark={isDark} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <WireframeBlock shimmer={shimmer} width="54%" height={14} borderRadius={5} isDark={isDark} />
            <WireframeBlock
              shimmer={shimmer}
              width="82%"
              height={10}
              borderRadius={4}
              isDark={isDark}
              tone="subtle"
              style={{ marginTop: 6 }}
            />
          </View>
        </View>
        <WireframeBlock shimmer={shimmer} width={96} height={32} borderRadius={8} isDark={isDark} />
      </View>

      {/* 3. Search & Filter Row Wireframe */}
      <View style={styles.wireframeSearchFilterRow}>
        <View
          style={[
            styles.wireframeSearchBox,
            { backgroundColor: cardBg, borderColor },
          ]}
        >
          <WireframeBlock shimmer={shimmer} width={16} height={16} borderRadius={8} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width="62%" height={12} borderRadius={5} isDark={isDark} tone="subtle" />
        </View>
        <View
          style={[
            styles.wireframeFilterBox,
            { backgroundColor: cardBg, borderColor },
          ]}
        >
          <WireframeBlock shimmer={shimmer} width={54} height={12} borderRadius={5} isDark={isDark} tone="subtle" />
        </View>
      </View>

      {/* 4. Entity Directory Cards Wireframe */}
      <View style={{ gap: 10 }}>
        {Array.from({ length: 4 }, (_, idx) => renderWireframeCard(variant, shimmer, isDark, idx))}
      </View>
    </View>
  );
};

export const InPlaceMembersPageWireframe: React.FC<{ isDark?: boolean }> = ({
  isDark = false,
}) => <DirectoryPageWireframe isDark={isDark} variant="member" />;

/**
 * Content-shaped wireframe matching the redesigned dark Floor Command bento,
 * notched Outreach Channels dock, and Recent Admissions section.
 */
export const HomeDashboardWireframe: React.FC<{
  isDark?: boolean;
  useExternalFlutedBackdrop?: boolean;
  onHeroLayout?: (height: number) => void;
}> = ({ isDark = false, useExternalFlutedBackdrop = false, onHeroLayout }) => {
  const shimmer = useWireframeShimmer();
  const { width } = useWindowDimensions();
  const bodyBg = isDark ? '#0B0F19' : '#F8FAFC';
  const cardBg = isDark ? '#0F172A' : '#FFFFFF';
  const borderColor = isDark ? '#1E293B' : '#E2E8F0';
  const cx = width / 2;
  const archH = 34;
  const baseY = 12;
  const dipY = 26;
  const archStrokePath = `M 0,${baseY} L ${cx - 64},${baseY} C ${cx - 40},${baseY} ${cx - 40},${dipY} ${cx - 18},${dipY} L ${cx + 18},${dipY} C ${cx + 40},${dipY} ${cx + 40},${baseY} ${cx + 64},${baseY} L ${width},${baseY}`;
  const archMaskPath = `${archStrokePath} L ${width},${archH} L 0,${archH} Z`;

  return (
    <View style={{ backgroundColor: 'transparent' }}>
      {/* 1. Fluted Floor Command Bento Hero + Glowing White Arch */}
      <View
        style={{ backgroundColor: useExternalFlutedBackdrop ? 'transparent' : '#191614', position: 'relative' }}
        onLayout={(e) => {
          onHeroLayout?.(Math.ceil(e.nativeEvent.layout.height));
        }}
      >
        {!useExternalFlutedBackdrop && <FlutedHeaderBackground variant="section" />}
        <View style={{ paddingHorizontal: 16, paddingTop: 44, paddingBottom: 10 }}>
          {/* TODAY'S OPERATIONS / Floor Command header */}
          <WireframeBlock
            shimmer={shimmer}
            width={118}
            height={10}
            borderRadius={4}
            tone="onDark"
            style={{ backgroundColor: 'rgba(253, 186, 116, 0.28)' }}
          />
          <WireframeBlock
            shimmer={shimmer}
            width={156}
            height={21}
            borderRadius={6}
            tone="onDark"
            style={{ marginTop: 5, marginBottom: 14 }}
          />

          {/* Asymmetric Bento Grid: Deep Burnt-Copper Left Hero + 2 + 1 White KPI Cards */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {/* Left Tall On Floor Card */}
            <View
              style={{
                flex: 1.08,
                minHeight: 192,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: 'rgba(253, 186, 116, 0.45)',
                backgroundColor: '#C2410C',
                padding: 13,
                justifyContent: 'space-between',
              }}
            >
              <View style={styles.wireframeRow}>
                <WireframeBlock
                  shimmer={shimmer}
                  width={56}
                  height={9}
                  borderRadius={4}
                  tone="onDark"
                  style={{ backgroundColor: 'rgba(255, 237, 213, 0.28)' }}
                />
                <View style={{ flex: 1 }} />
                <WireframeBlock
                  shimmer={shimmer}
                  width={36}
                  height={36}
                  borderRadius={18}
                  tone="onDark"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
                />
              </View>

              <View>
                <WireframeBlock
                  shimmer={shimmer}
                  width={62}
                  height={34}
                  borderRadius={8}
                  tone="onDark"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.26)' }}
                />
                <WireframeBlock
                  shimmer={shimmer}
                  width={74}
                  height={11}
                  borderRadius={4}
                  tone="onDark"
                  style={{ marginTop: 6, backgroundColor: 'rgba(255, 237, 213, 0.22)' }}
                />
              </View>

              <View>
                <View style={{ height: 3.5, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.22)', marginBottom: 8 }} />
                <WireframeBlock
                  shimmer={shimmer}
                  width={78}
                  height={10}
                  borderRadius={4}
                  tone="onDark"
                  style={{ backgroundColor: 'rgba(255, 237, 213, 0.22)' }}
                />
              </View>
            </View>

            {/* Right Executive KPI Grid: Row 1 (2 cards) + Row 2 (1 extended card) */}
            <View style={{ flex: 2, gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[0, 1].map((colIdx) => (
                  <View
                    key={colIdx}
                    style={{
                      flex: 1,
                      minHeight: 92,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: '#FFFFFF',
                      backgroundColor: '#FFFFFF',
                      padding: 12,
                      justifyContent: 'space-between',
                    }}
                  >
                    <View style={[styles.wireframeRow, { justifyContent: 'space-between' }]}>
                      <WireframeBlock shimmer={shimmer} width="64%" height={10} borderRadius={4} tone="subtle" />
                      <WireframeBlock shimmer={shimmer} width={16} height={16} borderRadius={5} tone="subtle" />
                    </View>
                    <View>
                      <WireframeBlock shimmer={shimmer} width="54%" height={18} borderRadius={5} />
                      <WireframeBlock shimmer={shimmer} width="72%" height={10} borderRadius={4} tone="subtle" style={{ marginTop: 5 }} />
                    </View>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View
                  style={{
                    flex: 1,
                    minHeight: 92,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: '#FFFFFF',
                    backgroundColor: '#FFFFFF',
                    padding: 12,
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={[styles.wireframeRow, { justifyContent: 'space-between' }]}>
                    <WireframeBlock shimmer={shimmer} width="38%" height={10} borderRadius={4} tone="subtle" />
                    <WireframeBlock shimmer={shimmer} width={16} height={16} borderRadius={5} tone="subtle" />
                  </View>
                  <View>
                    <WireframeBlock shimmer={shimmer} width="26%" height={18} borderRadius={5} />
                    <WireframeBlock shimmer={shimmer} width="36%" height={10} borderRadius={4} tone="subtle" style={{ marginTop: 5 }} />
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Airbnb Arch Divider Wireframe transitioning cleanly into bodyBg */}
        <View style={{ width, height: archH }} pointerEvents="none">
          <Svg width={width} height={archH}>
            <Defs>
              <LinearGradient id="wireframeArchGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.28" />
              </LinearGradient>
            </Defs>
            <Path d={archMaskPath} fill={bodyBg} />
            <Path d={archStrokePath} stroke="url(#wireframeArchGrad)" strokeWidth={2} fill="none" />
          </Svg>
        </View>
      </View>

      {/* 2. Outreach Channels & Recent Admissions Wireframe */}
      <View style={{ paddingTop: 22, paddingBottom: 120, backgroundColor: bodyBg }}>
        {/* Notched Outer Frame + Dark Inner Dock Wireframe */}
        <View style={{ paddingHorizontal: 14, marginBottom: 34 }}>
          <View
            style={{
              borderRadius: 24,
              borderWidth: 1,
              borderColor: isDark ? '#1E293B' : '#CBD5E1',
              paddingTop: 28,
              paddingBottom: 10,
              paddingHorizontal: 10,
              position: 'relative',
            }}
          >
            {/* Top Center Notch Legend Shimmer */}
            <View
              style={{
                position: 'absolute',
                top: -6,
                alignSelf: 'center',
                paddingHorizontal: 14,
                paddingVertical: 3,
                backgroundColor: bodyBg,
              }}
            >
              <WireframeBlock shimmer={shimmer} width={116} height={9} borderRadius={4} isDark={isDark} tone="subtle" />
            </View>

            {/* Dark Inner Charcoal Dock */}
            <View
              style={{
                backgroundColor: '#191614',
                borderRadius: 18,
                paddingHorizontal: 9,
                paddingVertical: 11,
                flexDirection: 'row',
                gap: 8,
              }}
            >
              {/* Card 1: Solid WhatsApp Green Skeleton */}
              <View
                style={{
                  flex: 1,
                  minHeight: 128,
                  borderRadius: 16,
                  backgroundColor: '#22C55E',
                  paddingHorizontal: 12,
                  paddingVertical: 15,
                  justifyContent: 'space-between',
                }}
              >
                <WireframeBlock
                  shimmer={shimmer}
                  width={28}
                  height={28}
                  borderRadius={14}
                  tone="onDark"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.30)' }}
                />
                <View>
                  <WireframeBlock
                    shimmer={shimmer}
                    width="74%"
                    height={13}
                    borderRadius={4}
                    tone="onDark"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.34)' }}
                  />
                  <WireframeBlock
                    shimmer={shimmer}
                    width="58%"
                    height={10}
                    borderRadius={4}
                    tone="onDark"
                    style={{ marginTop: 5, backgroundColor: 'rgba(255, 255, 255, 0.24)' }}
                  />
                </View>
              </View>

              {/* Cards 2 & 3: Solid White SMS & Email Skeletons */}
              {[0, 1].map((idx) => (
                <View
                  key={idx}
                  style={{
                    flex: 1,
                    minHeight: 128,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: '#E5E7EB',
                    backgroundColor: '#FFFFFF',
                    paddingHorizontal: 12,
                    paddingVertical: 15,
                    justifyContent: 'space-between',
                  }}
                >
                  <WireframeBlock shimmer={shimmer} width={27} height={27} borderRadius={8} tone="subtle" />
                  <View>
                    <WireframeBlock shimmer={shimmer} width="64%" height={13} borderRadius={4} />
                    <WireframeBlock shimmer={shimmer} width="76%" height={10} borderRadius={4} tone="subtle" style={{ marginTop: 5 }} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Recent Admissions Header + Dotted/Feed Card Skeleton */}
        <View style={{ paddingHorizontal: 16 }}>
          <View style={[styles.wireframeRow, { justifyContent: 'space-between', marginBottom: 12 }]}>
            <WireframeBlock shimmer={shimmer} width={154} height={18} borderRadius={5} isDark={isDark} />
            <WireframeBlock
              shimmer={shimmer}
              width={86}
              height={26}
              borderRadius={5}
              isDark={isDark}
              style={{ transform: [{ translateY: 4 }] }}
            />
          </View>

          <View style={{ borderRadius: 18, borderWidth: 1, borderColor, backgroundColor: cardBg, overflow: 'hidden' }}>
            {[0, 1, 2].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.wireframeRow,
                  {
                    paddingHorizontal: 14,
                    paddingVertical: 13,
                    borderBottomWidth: idx < 2 ? 1 : 0,
                    borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                  },
                ]}
              >
                <WireframeBlock shimmer={shimmer} width={40} height={40} borderRadius={20} isDark={isDark} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <WireframeBlock shimmer={shimmer} width="58%" height={13} borderRadius={5} isDark={isDark} />
                  <WireframeBlock shimmer={shimmer} width="44%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
                </View>
                <WireframeBlock shimmer={shimmer} width={58} height={26} borderRadius={5} isDark={isDark} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
};

/**
 * Flipkart/Blinkit-style wireframe for Finance tab hero balance card & KPI grid.
 */
export const FinanceDashboardWireframe: React.FC<{ isDark?: boolean }> = ({ isDark = false }) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';
  const darkCardBg = isDark ? '#0F172A' : '#0B192C';

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 48, paddingBottom: 120 }}>
      <WireframeBlock shimmer={shimmer} width={160} height={10} borderRadius={4} isDark={isDark} />
      <WireframeBlock shimmer={shimmer} width={175} height={22} borderRadius={6} isDark={isDark} style={{ marginTop: 6, marginBottom: 18 }} />

      {/* Dark Balance Card Wireframe */}
      <View style={{ borderRadius: 18, padding: 20, minHeight: 156, backgroundColor: darkCardBg, justifyContent: 'space-between', marginBottom: 16 }}>
        <View style={[styles.wireframeRow, { justifyContent: 'space-between' }]}>
          <WireframeBlock shimmer={shimmer} width={110} height={11} borderRadius={4} tone="onDark" />
          <WireframeBlock shimmer={shimmer} width={64} height={22} borderRadius={11} tone="onDark" />
        </View>
        <WireframeBlock shimmer={shimmer} width={180} height={30} borderRadius={7} tone="onDark" />
        <View style={[styles.wireframeRow, { justifyContent: 'space-between' }]}>
          <WireframeBlock shimmer={shimmer} width={115} height={12} borderRadius={4} tone="onDark" />
          <WireframeBlock shimmer={shimmer} width={95} height={28} borderRadius={8} tone="onDark" />
        </View>
      </View>

      {/* 3-Tile KPI Strip Wireframe */}
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor, backgroundColor: cardBg, padding: 12 }}>
            <WireframeBlock shimmer={shimmer} width="70%" height={10} borderRadius={4} isDark={isDark} tone="subtle" />
            <WireframeBlock shimmer={shimmer} width="82%" height={16} borderRadius={5} isDark={isDark} style={{ marginTop: 8 }} />
          </View>
        ))}
      </View>

      {/* Ledger Rows Wireframe */}
      <View style={{ gap: 10 }}>
        {[0, 1, 2, 3].map((idx) => (
          <View key={idx} style={[styles.wireframeRow, { borderRadius: 12, borderWidth: 1, borderColor, backgroundColor: cardBg, padding: 12 }]}>
            <WireframeBlock shimmer={shimmer} width={38} height={38} borderRadius={10} isDark={isDark} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <WireframeBlock shimmer={shimmer} width="56%" height={14} borderRadius={5} isDark={isDark} />
              <WireframeBlock shimmer={shimmer} width="38%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
            </View>
            <WireframeBlock shimmer={shimmer} width={68} height={16} borderRadius={5} isDark={isDark} />
          </View>
        ))}
      </View>
    </View>
  );
};

/**
 * Flipkart/Blinkit-style wireframe for Email Line / WhatsApp workspace & dispatch logs.
 */
export const WorkspaceHubWireframe: React.FC<{
  isDark?: boolean;
  variant?: 'workspace' | 'logs';
  count?: number;
}> = ({ isDark = false, variant = 'workspace', count = 4 }) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';

  if (variant === 'logs') {
    return (
      <View style={{ gap: 10 }}>
        {Array.from({ length: count }, (_, idx) => (
          <View key={idx} style={{ borderRadius: 14, borderWidth: 1, borderColor, backgroundColor: cardBg, padding: 14 }}>
            <View style={[styles.wireframeRow, { justifyContent: 'space-between' }]}>
              <WireframeBlock shimmer={shimmer} width={88} height={18} borderRadius={6} isDark={isDark} tone="subtle" />
              <WireframeBlock shimmer={shimmer} width={64} height={12} borderRadius={4} isDark={isDark} tone="subtle" />
            </View>
            <WireframeBlock shimmer={shimmer} width="76%" height={14} borderRadius={5} isDark={isDark} style={{ marginTop: 10 }} />
            <WireframeBlock shimmer={shimmer} width="52%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      {[0, 1].map((idx) => (
        <View key={idx} style={{ borderRadius: 16, borderWidth: 1, borderColor, backgroundColor: cardBg, padding: 16 }}>
          <View style={styles.wireframeRow}>
            <WireframeBlock shimmer={shimmer} width={22} height={22} borderRadius={11} isDark={isDark} />
            <WireframeBlock shimmer={shimmer} width={145} height={14} borderRadius={5} isDark={isDark} style={{ marginLeft: 10 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <WireframeBlock shimmer={shimmer} width={90} height={32} borderRadius={10} isDark={isDark} tone="subtle" />
            <WireframeBlock shimmer={shimmer} width={96} height={32} borderRadius={10} isDark={isDark} tone="subtle" />
            <WireframeBlock shimmer={shimmer} width={82} height={32} borderRadius={10} isDark={isDark} tone="subtle" />
          </View>
          <WireframeBlock shimmer={shimmer} width="100%" height={46} borderRadius={10} isDark={isDark} tone="subtle" style={{ marginTop: 12 }} />
        </View>
      ))}
    </View>
  );
};

export const LedgerListWireframe: React.FC<{ isDark?: boolean; count?: number }> = ({
  isDark = false,
  count = 5,
}) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';

  return (
    <View style={{ borderRadius: 14, borderWidth: 1, borderColor, backgroundColor: cardBg, overflow: 'hidden' }}>
      {Array.from({ length: count }, (_, idx) => (
        <View
          key={idx}
          style={[
            styles.wireframeRow,
            {
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderBottomWidth: idx < count - 1 ? 1 : 0,
              borderBottomColor: borderColor,
            },
          ]}
        >
          <WireframeBlock shimmer={shimmer} width={36} height={36} borderRadius={10} isDark={isDark} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <WireframeBlock shimmer={shimmer} width="54%" height={13} borderRadius={5} isDark={isDark} />
            <WireframeBlock shimmer={shimmer} width="38%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <WireframeBlock shimmer={shimmer} width={64} height={14} borderRadius={5} isDark={isDark} />
            <WireframeBlock shimmer={shimmer} width={44} height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 5 }} />
          </View>
        </View>
      ))}
    </View>
  );
};

export const MemberProfileWireframe: React.FC<{ isDark?: boolean }> = ({ isDark = false }) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const borderColor = isDark ? '#334155' : '#E2E8F0';

  return (
    <View style={{ padding: 16 }}>
      {/* Top Bar Wireframe */}
      <View style={[styles.wireframeRow, { justifyContent: 'space-between', marginBottom: 20 }]}>
        <WireframeBlock shimmer={shimmer} width={36} height={36} borderRadius={18} isDark={isDark} />
        <WireframeBlock shimmer={shimmer} width={140} height={16} borderRadius={5} isDark={isDark} />
        <WireframeBlock shimmer={shimmer} width={36} height={36} borderRadius={18} isDark={isDark} />
      </View>

      {/* Profile Header Card Wireframe */}
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor, backgroundColor: cardBg, padding: 18, alignItems: 'center', marginBottom: 16 }}>
        <WireframeBlock shimmer={shimmer} width={72} height={72} borderRadius={36} isDark={isDark} />
        <WireframeBlock shimmer={shimmer} width={165} height={18} borderRadius={6} isDark={isDark} style={{ marginTop: 12 }} />
        <WireframeBlock shimmer={shimmer} width={115} height={12} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <WireframeBlock shimmer={shimmer} width={90} height={34} borderRadius={10} isDark={isDark} />
          <WireframeBlock shimmer={shimmer} width={90} height={34} borderRadius={10} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width={90} height={34} borderRadius={10} isDark={isDark} tone="subtle" />
        </View>
      </View>

      {/* Detail Sections Wireframe */}
      {[0, 1].map((idx) => (
        <View key={idx} style={{ borderRadius: 14, borderWidth: 1, borderColor, backgroundColor: cardBg, padding: 16, marginBottom: 14 }}>
          <WireframeBlock shimmer={shimmer} width={128} height={13} borderRadius={4} isDark={isDark} style={{ marginBottom: 14 }} />
          <WireframeBlock shimmer={shimmer} width="88%" height={12} borderRadius={4} isDark={isDark} tone="subtle" />
          <WireframeBlock shimmer={shimmer} width="72%" height={12} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 10 }} />
          <WireframeBlock shimmer={shimmer} width="60%" height={12} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 10 }} />
        </View>
      ))}
    </View>
  );
};

/**
 * Content-shaped wireframe matching the Attendance Roster screen:
 * 2-card KPI summary row, filter pills bar, and check-in/out attendance rows.
 */
export const AttendancePageWireframe: React.FC<{ isDark?: boolean; count?: number }> = ({
  isDark = false,
  count = 5,
}) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#0F172A' : '#FFFFFF';
  const borderColor = isDark ? '#1E293B' : '#E2E8F0';

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        {[0, 1].map((idx) => (
          <View
            key={idx}
            style={{
              flex: 1,
              borderRadius: 16,
              borderWidth: 1,
              borderColor,
              backgroundColor: cardBg,
              padding: 14,
              minHeight: 88,
              justifyContent: 'space-between',
            }}
          >
            <View style={styles.wireframeRow}>
              <WireframeBlock shimmer={shimmer} width={32} height={32} borderRadius={10} isDark={isDark} />
              <View style={{ flex: 1 }} />
              <WireframeBlock shimmer={shimmer} width={44} height={16} borderRadius={8} isDark={isDark} tone="subtle" />
            </View>
            <WireframeBlock shimmer={shimmer} width={54} height={22} borderRadius={6} isDark={isDark} style={{ marginTop: 10 }} />
            <WireframeBlock shimmer={shimmer} width="68%" height={10} borderRadius={4} isDark={isDark} tone="subtle" style={{ marginTop: 6 }} />
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {[64, 86, 78].map((w, idx) => (
          <WireframeBlock key={idx} shimmer={shimmer} width={w} height={32} borderRadius={16} isDark={isDark} tone="subtle" />
        ))}
      </View>

      <View style={{ gap: 10 }}>
        {Array.from({ length: count }).map((_, idx) => (
          <View
            key={idx}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 14,
              borderWidth: 1,
              borderColor,
              backgroundColor: cardBg,
              paddingHorizontal: 14,
              paddingVertical: 12,
            }}
          >
            <WireframeBlock shimmer={shimmer} width={40} height={40} borderRadius={12} isDark={isDark} />
            <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
              <WireframeBlock shimmer={shimmer} width="56%" height={13} borderRadius={4} isDark={isDark} />
              <WireframeBlock shimmer={shimmer} width="74%" height={10} borderRadius={4} isDark={isDark} tone="subtle" />
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <WireframeBlock shimmer={shimmer} width={64} height={20} borderRadius={8} isDark={isDark} />
              <WireframeBlock shimmer={shimmer} width={44} height={10} borderRadius={4} isDark={isDark} tone="subtle" />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

/**
 * Content-shaped wireframe matching the Notification Center feed:
 * category icon badge, title, 2-line preview, and timestamp pill.
 */
export const NotificationsPageWireframe: React.FC<{ isDark?: boolean; count?: number }> = ({
  isDark = false,
  count = 5,
}) => {
  const shimmer = useWireframeShimmer();
  const cardBg = isDark ? '#0F172A' : '#FFFFFF';
  const borderColor = isDark ? '#1E293B' : '#E2E8F0';

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={{
            borderRadius: 14,
            borderWidth: 1,
            borderColor,
            backgroundColor: cardBg,
            padding: 14,
          }}
        >
          <View style={styles.wireframeRow}>
            <WireframeBlock shimmer={shimmer} width={36} height={36} borderRadius={10} isDark={isDark} />
            <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
              <View style={styles.wireframeRow}>
                <WireframeBlock shimmer={shimmer} width="54%" height={13} borderRadius={4} isDark={isDark} />
                <View style={{ flex: 1 }} />
                <WireframeBlock shimmer={shimmer} width={48} height={10} borderRadius={4} isDark={isDark} tone="subtle" />
              </View>
              <WireframeBlock shimmer={shimmer} width="86%" height={11} borderRadius={4} isDark={isDark} tone="subtle" />
              <WireframeBlock shimmer={shimmer} width="62%" height={11} borderRadius={4} isDark={isDark} tone="subtle" />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wireframeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wireframeHeaderCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 20,
    minHeight: 96,
    marginBottom: 16,
    justifyContent: 'center',
  },
  wireframeAdmissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
    paddingRight: 12,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 74,
    marginBottom: 16,
  },
  wireframeSearchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  wireframeSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  wireframeFilterBox: {
    width: 92,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberWireframeCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  memberWireframeInfoBar: {
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  memberWireframeActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  skeletonCard: {
    padding: 14,
    borderWidth: 1,
    flex: 1,
    margin: 4,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  skeletonAttendanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  skeletonTransactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  skeletonDueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

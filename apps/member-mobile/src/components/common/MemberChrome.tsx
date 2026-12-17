import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { M_COLORS, M_RADII } from '../../theme/memberTheme';

interface GradientPanelProps {
  colors: [string, string];
  borderRadius?: number;
  style?: ViewStyle | ViewStyle[];
  children: React.ReactNode;
}

/**
 * Pure react-native-svg gradient panel (no extra native dependency needed)
 * matching Image 1 Volt-Lime / Lavender gradients and Image 2 Warm Bone panels.
 */
export const GradientPanel: React.FC<GradientPanelProps> = ({
  colors,
  borderRadius = M_RADII.lg,
  style,
  children,
}) => {
  const gradId = React.useId().replace(/:/g, '');
  return (
    <View style={[{ borderRadius, overflow: 'hidden', position: 'relative' }, style]}>
      <Svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={colors[0]} />
            <Stop offset="100%" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradId})`} />
      </Svg>
      {children}
    </View>
  );
};

interface MemberSubHeaderProps {
  eyebrow?: string;
  title: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
  tone?: 'dark' | 'bone';
  topInset: number;
}

export const MemberSubHeader: React.FC<MemberSubHeaderProps> = ({
  eyebrow,
  title,
  onBack,
  rightElement,
  tone = 'dark',
  topInset,
}) => {
  const router = useRouter();
  const isBone = tone === 'bone';

  return (
    <View
      style={[
        styles.headerWrap,
        { paddingTop: Math.max(topInset + 8, 18) },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.iconBtn,
          isBone ? styles.iconBtnBone : styles.iconBtnDark,
        ]}
        onPress={onBack ?? (() => router.back())}
        activeOpacity={0.78}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={6}
      >
        <ChevronLeft
          size={20}
          color={isBone ? M_COLORS.boneInk : M_COLORS.text}
          strokeWidth={2.2}
        />
      </TouchableOpacity>

      <View style={styles.titleCol}>
        {eyebrow ? (
          <Text
            style={[
              styles.eyebrow,
              { color: isBone ? M_COLORS.coral : M_COLORS.lavenderInk },
            ]}
            numberOfLines={1}
          >
            {eyebrow}
          </Text>
        ) : null}
        <Text
          style={[
            styles.title,
            { color: isBone ? M_COLORS.boneInk : M_COLORS.text },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
      </View>

      {rightElement ? (
        <View style={styles.rightSlot}>{rightElement}</View>
      ) : (
        <View style={styles.rightSpacer} />
      )}
    </View>
  );
};

interface MemberFilterChipsProps {
  items: ReadonlyArray<string>;
  selected: string;
  onSelect: (value: string) => void;
  accent?: 'white' | 'lime' | 'lavender';
}

export const MemberFilterChips: React.FC<MemberFilterChipsProps> = ({
  items,
  selected,
  onSelect,
  accent = 'white',
}) => {
  const activeBg =
    accent === 'lime'
      ? M_COLORS.lime
      : accent === 'lavender'
        ? M_COLORS.lavender
        : M_COLORS.darkInk;
  const activeTextColor =
    accent === 'white' ? M_COLORS.white : M_COLORS.darkInk;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsScroll}
    >
      {items.map((item) => {
        const active = item === selected;
        return (
          <TouchableOpacity
            key={item}
            style={[
              styles.chip,
              active && { backgroundColor: activeBg, borderColor: activeBg },
            ]}
            onPress={() => onSelect(item)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.chipText,
                active && [styles.chipTextActive, { color: activeTextColor }],
              ]}
            >
              {item}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

interface MemberSectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onPressAction?: () => void;
}

export const MemberSectionHeader: React.FC<MemberSectionHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onPressAction,
}) => (
  <View style={styles.sectionHeaderRow}>
    <View style={{ flex: 1, paddingRight: 12 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
    </View>
    {onPressAction ? (
      <TouchableOpacity
        style={actionLabel ? styles.actionPill : styles.actionCircle}
        onPress={onPressAction}
        activeOpacity={0.8}
        accessibilityRole="button"
      >
        {actionLabel ? (
          <>
            <Text style={styles.actionPillText}>{actionLabel}</Text>
            <ChevronRight size={14} color={M_COLORS.darkInk} strokeWidth={2.4} />
          </>
        ) : (
          <ChevronRight size={16} color={M_COLORS.darkInk} strokeWidth={2.4} />
        )}
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  headerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDark: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  iconBtnBone: {
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  titleCol: {
    flex: 1,
    paddingHorizontal: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  rightSlot: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  rightSpacer: {
    width: 44,
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: M_RADII.pill,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
  },
  chipTextActive: {
    color: M_COLORS.darkInk,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: M_COLORS.text,
    letterSpacing: -0.4,
  },
  sectionSub: {
    fontSize: 12,
    color: M_COLORS.textSecondary,
    marginTop: 2,
  },
  actionCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: M_COLORS.darkInk,
  },
});

import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  ArrowUpRight,
  Footprints,
  Flame,
  CheckCircle2,
  Dumbbell,
} from 'lucide-react-native';
import { GradientPanel } from '../common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII, M_SHADOW } from '../../theme/memberTheme';

const HERO_ATHLETE = require('../../../assets/onboarding-athlete-male.png');

export interface AdaptivePrimaryAction {
  label: string;
  contextTitle: string;
  contextSubtitle: string;
  onPress: () => void;
}

interface DailyFitnessOverviewProps {
  stepsCount: number;
  caloriesConsumed: number;
  calorieTarget: number;
  workoutsCompletedToday: number;
  primaryAction: AdaptivePrimaryAction;
  onPressSteps: () => void;
  onPressNutrition: () => void;
}

function CircularGoalRing({ pct }: { pct: number }) {
  const size = 46;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  const strokeDashoffset = circumference * (1 - clamped / 100);

  return (
    <View style={styles.ringWrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(17, 19, 24, 0.16)"
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={M_COLORS.darkInk}
          strokeWidth={stroke}
          strokeDasharray={`${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
      </Svg>
      <Text style={styles.ringLabel}>{clamped}%</Text>
    </View>
  );
}

export const DailyFitnessOverview = React.memo(function DailyFitnessOverview({
  stepsCount,
  caloriesConsumed,
  calorieTarget,
  workoutsCompletedToday,
  primaryAction,
  onPressSteps,
  onPressNutrition,
}: DailyFitnessOverviewProps) {
  const hasActivity = stepsCount > 0 || caloriesConsumed > 0 || workoutsCompletedToday > 0;
  const calorieRatio = calorieTarget > 0 ? Math.min(1, caloriesConsumed / calorieTarget) : 0;
  const stepRatio = Math.min(1, stepsCount / 8000);
  const workoutBonus = workoutsCompletedToday > 0 ? 1 : 0;
  const dailyCompletionPct = Math.round(((calorieRatio + stepRatio + workoutBonus) / 3) * 100);

  const badgeMain =
    caloriesConsumed > 0 ? `${caloriesConsumed}` : primaryAction.label;
  const badgeSub = caloriesConsumed > 0 ? 'CALORIES' : null;

  return (
    <View style={styles.wrapper}>
      {/* Reference Center Phone Volt-Lime Progress Card */}
      <GradientPanel
        colors={[M_COLORS.limeStart, M_COLORS.limeEnd]}
        borderRadius={M_RADII.xl}
        style={styles.heroCard}
      >
        {/* Top Right Percentage Ring */}
        <View style={styles.ringCorner}>
          <CircularGoalRing pct={dailyCompletionPct} />
        </View>

        {/* Cropped Athlete Cutout Anchored on Right Side */}
        <Image
          source={HERO_ATHLETE}
          style={styles.athleteCutout}
          resizeMode="contain"
          pointerEvents="none"
        />

        {/* Left Content Column */}
        <View style={styles.leftColumn}>
          <Text style={styles.eyebrow}>Progress</Text>
          <Text style={styles.title} numberOfLines={2}>
            {primaryAction.contextTitle}
          </Text>
          <Text style={styles.subtitle} numberOfLines={2}>
            {primaryAction.contextSubtitle}
          </Text>

          <View style={styles.badgeActionRow}>
            <TouchableOpacity
              style={styles.darkStatPill}
              onPress={primaryAction.onPress}
              activeOpacity={0.86}
              accessibilityRole="button"
              accessibilityLabel={primaryAction.label}
            >
              <Text style={[styles.darkStatVal, M_FONT.tabular]} numberOfLines={1}>
                {badgeMain}
              </Text>
              {badgeSub ? <Text style={styles.darkStatSub}>{badgeSub}</Text> : null}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.arrowRingBtn}
              onPress={primaryAction.onPress}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel={primaryAction.label}
            >
              <ArrowUpRight size={17} color={M_COLORS.darkInk} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        </View>
      </GradientPanel>

      {/* Clean White Telemetry Strip directly under Hero */}
      <View style={styles.metricsCard}>
        <TouchableOpacity
          style={styles.metricCell}
          onPress={onPressSteps}
          activeOpacity={0.75}
        >
          <View style={[styles.metricIconDot, { backgroundColor: M_COLORS.lavenderSoft }]}>
            <Footprints size={14} color={M_COLORS.lavenderInk} strokeWidth={2.2} />
          </View>
          <View>
            <Text style={[styles.metricValue, M_FONT.tabular]}>
              {stepsCount > 0 ? stepsCount.toLocaleString() : '0'}
            </Text>
            <Text style={styles.metricLabel}>Steps</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.vDivider} />

        <TouchableOpacity
          style={styles.metricCell}
          onPress={onPressNutrition}
          activeOpacity={0.75}
        >
          <View style={[styles.metricIconDot, { backgroundColor: M_COLORS.limeSoft }]}>
            <Flame size={14} color={M_COLORS.limeInk} strokeWidth={2.2} />
          </View>
          <View>
            <Text style={[styles.metricValue, M_FONT.tabular]}>
              {caloriesConsumed > 0 ? `${caloriesConsumed} kcal` : 'Not logged'}
            </Text>
            <Text style={styles.metricLabel}>Goal {calorieTarget.toLocaleString()}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.vDivider} />

        <View style={styles.metricCell}>
          <View style={[styles.metricIconDot, { backgroundColor: M_COLORS.coralSoft }]}>
            {workoutsCompletedToday > 0 ? (
              <CheckCircle2 size={14} color={M_COLORS.coral} strokeWidth={2.2} />
            ) : (
              <Dumbbell size={14} color={M_COLORS.coral} strokeWidth={2.2} />
            )}
          </View>
          <View>
            <Text style={styles.metricValue}>
              {workoutsCompletedToday > 0
                ? `${workoutsCompletedToday} Done`
                : hasActivity
                  ? 'Pending'
                  : 'Ready'}
            </Text>
            <Text style={styles.metricLabel}>Session</Text>
          </View>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 18,
    marginTop: 2,
    gap: 10,
  },
  heroCard: {
    padding: 18,
    minHeight: 182,
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  ringCorner: {
    position: 'absolute',
    top: 14,
    right: 14,
    zIndex: 3,
  },
  athleteCutout: {
    position: 'absolute',
    right: -6,
    top: 24,
    width: 118,
    height: 360,
    zIndex: 1,
  },
  leftColumn: {
    paddingRight: 112,
    zIndex: 2,
    justifyContent: 'space-between',
    flex: 1,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(17, 19, 24, 0.72)',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(17, 19, 24, 0.75)',
    marginTop: 3,
    lineHeight: 17,
  },
  ringWrap: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringLabel: {
    position: 'absolute',
    fontSize: 10.5,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    fontVariant: ['tabular-nums'],
  },
  badgeActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  darkStatPill: {
    backgroundColor: M_COLORS.darkInk,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  darkStatVal: {
    color: M_COLORS.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  darkStatSub: {
    color: M_COLORS.lime,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  arrowRingBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'rgba(17, 19, 24, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 8,
    ...M_SHADOW.card,
  },
  metricCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 38,
  },
  metricIconDot: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vDivider: {
    width: 1,
    height: 24,
    backgroundColor: M_COLORS.border,
  },
  metricValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
  },
});

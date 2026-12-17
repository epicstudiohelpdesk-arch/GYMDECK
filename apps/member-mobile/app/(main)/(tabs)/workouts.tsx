/**
 * GymDeck Member Mobile — Your Activity & Report Tab
 * Fuses Image 1 Left ("Your Activity", 7-day calendar pill, Today's Challenge,
 * Lavender Steps & My Goals Bento duo, multi-segment Calorie Donut)
 * with Image 2 ("Yearly/Weekly Stats" Warm Bone capsule chart & Activity feed).
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
  useWindowDimensions,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import {
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  Dumbbell,
  Activity,
  Camera,
  BookOpen,
  Utensils,
  Navigation,
  Settings,
  ArrowUpRight,
  Check,
  Clock,
} from 'lucide-react-native';
import {
  useWorkouts,
  useWorkoutHistory,
  useWeightHistory,
} from '../../../src/hooks';
import { useNutritionStore } from '../../../src/store/nutritionStore';
import { getTodayMealTotals } from '../../../src/services/offlineFoodAi';
import { PoseCoachService } from '../../../src/services/ai/poseCoachService';
import { getTutorialFrames } from '../../../src/services/ai/tutorialFrames';
import { StepsyService, stepsToCalories } from '../../../src/services/stepsyService';
import { OpenGymEngine } from '../../../src/services/opengym/openGymEngine';
import { GradientPanel, MemberFilterChips } from '../../../src/components/common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII, M_SHADOW } from '../../../src/theme/memberTheme';

const ACTIVITY_FILTERS = ['All', 'Strength', 'Cardio', 'Tools'] as const;
const CHALLENGE_RUNNER = require('../../../assets/images/welcome-runner.png');

function CalorieMultiDonut({
  target,
  burned,
  consumed,
}: {
  target: number;
  burned: number;
  consumed: number;
}) {
  const size = 104;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const denom = Math.max(target, burned + consumed, 1);
  const burnedLen = Math.min(circ * 0.48, (burned / denom) * circ);
  const intakeLen = Math.min(circ * 0.45, (consumed / denom) * circ);

  return (
    <View style={styles.donutWrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={M_COLORS.surfaceElevated}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={M_COLORS.lime}
          strokeWidth={stroke}
          strokeDasharray={`${Math.max(18, burnedLen)} ${circ}`}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={M_COLORS.lavender}
          strokeWidth={stroke}
          strokeDasharray={`${Math.max(14, intakeLen)} ${circ}`}
          strokeLinecap="round"
          rotation="80"
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
      </Svg>
      <View style={styles.donutCenter}>
        <Flame size={15} color={M_COLORS.coral} fill={M_COLORS.coral} />
        <Text style={[styles.donutVal, M_FONT.tabular]}>{consumed}</Text>
        <Text style={styles.donutLbl}>kcal</Text>
      </View>
      {/* Reference 1-2-3 Segment Number Badges */}
      <View style={[styles.segBadge, { top: 4, left: 10 }]}>
        <Text style={styles.segBadgeText}>1</Text>
      </View>
      <View style={[styles.segBadge, { top: 10, right: 4 }]}>
        <Text style={styles.segBadgeText}>2</Text>
      </View>
      <View style={[styles.segBadge, { bottom: 2, left: 40 }]}>
        <Text style={styles.segBadgeText}>3</Text>
      </View>
    </View>
  );
}

export default function WorkoutsReportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data: workouts, refetch, isRefetching } = useWorkouts();
  const { data: workoutHistory } = useWorkoutHistory();
  const { data: weightHistory } = useWeightHistory();
  const { targetCalories, getDailySummary } = useNutritionStore();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayIdx, setSelectedDayIdx] = useState(() => {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 6 : jsDay - 1; // Mon=0 .. Sun=6
  });
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [stepsToday, setStepsToday] = useState(0);
  const [stepGoal, setStepGoal] = useState(10000);
  const [mealCalories, setMealCalories] = useState(0);
  const [burnedCalories, setBurnedCalories] = useState(0);
  const [localHistoryCount, setLocalHistoryCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      const todaySteps = StepsyService.getTodayEntry().steps;
      const settings = StepsyService.getSettings();
      const summary = getDailySummary();
      const offlineTotals = getTodayMealTotals();
      const og = OpenGymEngine.getState();

      setStepsToday(todaySteps);
      setStepGoal(settings.dailyGoal || 10000);
      setMealCalories(Math.max(summary.consumedCalories, offlineTotals.calories));
      setBurnedCalories(
        PoseCoachService.getTodayBurnedCalories() +
          stepsToCalories(todaySteps, settings.weightKg),
      );
      setLocalHistoryCount(og.history.length);
    }, [getDailySummary]),
  );

  const weekDays = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    const day = monday.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    monday.setDate(monday.getDate() + diff + weekOffset * 7);

    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    return labels.map((lbl, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return {
        label: lbl,
        dayNum: d.getDate(),
        iso: d.toISOString().slice(0, 10),
        monthLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      };
    });
  }, [weekOffset]);

  const monthHeading = weekDays[selectedDayIdx]?.monthLabel || weekDays[0].monthLabel;
  const topPad = Math.max(insets.top + 8, 20);
  const cardGap = 12;
  const colWidth = (Math.min(width, 460) - 36 - cardGap) / 2;

  const goalPct = useMemo(() => {
    const stepRatio = Math.min(1, stepsToday / Math.max(stepGoal, 1));
    const calRatio = Math.min(1, mealCalories / Math.max(targetCalories || 2200, 1));
    return Math.round(((stepRatio + calRatio) / 2) * 100);
  }, [stepsToday, stepGoal, mealCalories, targetCalories]);

  const recentFeed = useMemo(() => {
    const apiList = (workoutHistory || []).slice(0, 4).map((w, idx) => ({
      id: w.id,
      title: w.routineTitle || 'Workout Session',
      subtitle: `${w.durationMinutes} mins · Completed`,
      category: 'Strength',
      calories: w.durationMinutes * 8,
      done: idx === 0,
    }));
    if (apiList.length > 0) return apiList;
    if (workouts && workouts.length > 0) {
      return workouts.slice(0, 4).map((w, idx) => ({
        id: w.id,
        title: w.title,
        subtitle: `${w.estimatedMinutes} mins · ${w.exerciseCount} exercises`,
        category: idx % 2 === 0 ? 'Strength' : 'Cardio',
        calories: (w.estimatedMinutes || 25) * 9,
        done: false,
      }));
    }
    return [];
  }, [workoutHistory, workouts]);

  const latestWeightKg = weightHistory?.[0]?.weightKg ?? null;
  const calRemaining = Math.max(0, (targetCalories || 2200) - mealCalories);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: 28 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { refetch(); }}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        {/* Top Row ("Your Activity" + 4-dot Tools Grid Pill) */}
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Your Activity</Text>
          <TouchableOpacity
            style={styles.gridBtn}
            onPress={() => router.push('/details/gymmane-tools' as any)}
            activeOpacity={0.78}
            accessibilityLabel="Open Fitness Calculators & Tools"
          >
            <LayoutGrid size={18} color={M_COLORS.text} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* Month Row + < > Week Pager Pill */}
        <View style={styles.monthRow}>
          <Text style={styles.monthText}>{monthHeading}</Text>
          <View style={styles.weekPager}>
            <TouchableOpacity
              style={styles.pagerBtn}
              onPress={() => setWeekOffset((v) => v - 1)}
              hitSlop={6}
            >
              <ChevronLeft size={16} color={M_COLORS.darkInk} strokeWidth={2.4} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.pagerBtn}
              onPress={() => setWeekOffset((v) => v + 1)}
              hitSlop={6}
            >
              <ChevronRight size={16} color={M_COLORS.darkInk} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        </View>

        {/* 7-Day Interactive Calendar Strip */}
        <View style={styles.calendarRow}>
          {weekDays.map((d, idx) => {
            const active = idx === selectedDayIdx;
            return (
              <TouchableOpacity
                key={d.iso}
                style={styles.dayCol}
                onPress={() => setSelectedDayIdx(idx)}
                activeOpacity={0.8}
              >
                <Text style={styles.dayLetter}>{d.label}</Text>
                <View style={[styles.dayCircle, active && styles.dayCircleActive]}>
                  <Text
                    style={[
                      styles.dayNum,
                      M_FONT.tabular,
                      active && styles.dayNumActive,
                    ]}
                  >
                    {d.dayNum}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Reference Left Volt-Lime "Today's Challenge" Hero Card with Runner Cutout */}
        <TouchableOpacity
          onPress={() =>
            router.push(
              workouts?.[0]
                ? ('/details/workout-session' as any)
                : ('/details/opengym-session' as any),
            )
          }
          activeOpacity={0.88}
        >
          <GradientPanel
            colors={[M_COLORS.limeStart, M_COLORS.limeEnd]}
            borderRadius={M_RADII.lg}
            style={styles.challengeCard}
          >
            <View style={styles.challengeLeft}>
              <Text style={styles.challengeTitle}>Today&apos;s Challenge</Text>
              <Text style={styles.challengeSub} numberOfLines={2}>
                {workouts?.[0]?.title || 'Start a guided workout or log your daily steps'}
              </Text>
              <View style={styles.challengeCtaPill}>
                <Text style={styles.challengeCtaText}>Start Plan</Text>
                <ArrowUpRight size={13} color={M_COLORS.lime} strokeWidth={2.5} />
              </View>
            </View>
            <Image
              source={CHALLENGE_RUNNER}
              style={styles.challengeRunnerImg}
              resizeMode="contain"
              pointerEvents="none"
            />
          </GradientPanel>
        </TouchableOpacity>

        {/* Horizontal Filter Pills */}
        <View style={{ marginTop: 14, marginBottom: 14 }}>
          <MemberFilterChips
            items={ACTIVITY_FILTERS}
            selected={activeFilter}
            onSelect={setActiveFilter}
            accent="white"
          />
        </View>

        {/* Reference Left 2-Column Lavender Bento Duo ("Steps" + "My Goals") */}
        <View style={[styles.bentoRow, { gap: cardGap }]}>
          <TouchableOpacity
            style={{ width: colWidth }}
            onPress={() => router.push('/details/steps-tracker' as any)}
            activeOpacity={0.86}
          >
            <GradientPanel
              colors={[M_COLORS.lavenderPink, M_COLORS.lavenderPinkEnd]}
              borderRadius={M_RADII.lg}
              style={styles.stepsTile}
            >
              <View style={styles.tileTop}>
                <Text style={styles.tileTitle}>Steps</Text>
                <Footprints size={20} color={M_COLORS.darkInk} strokeWidth={2} />
              </View>
              <View>
                <Text style={[styles.stepsNumber, M_FONT.tabular]}>
                  {stepsToday.toLocaleString()}
                </Text>
                <Text style={styles.tileSub}>Goal {stepGoal.toLocaleString()} steps</Text>
              </View>
            </GradientPanel>
          </TouchableOpacity>

          <TouchableOpacity
            style={{ width: colWidth }}
            onPress={() => router.push('/details/progress' as any)}
            activeOpacity={0.86}
          >
            <GradientPanel
              colors={[M_COLORS.lavender, M_COLORS.lavenderEnd]}
              borderRadius={M_RADII.lg}
              style={styles.goalsTile}
            >
              <View>
                <Text style={styles.tileTitle}>My Goals</Text>
                <Text style={styles.tileDesc}>
                  {latestWeightKg ? `Current weight ${latestWeightKg} kg` : 'Daily nutrition & movement'}
                </Text>
              </View>
              <View style={styles.goalBarTrack}>
                <View
                  style={[
                    styles.goalBarFill,
                    { width: `${Math.max(18, Math.min(100, goalPct))}%` },
                  ]}
                >
                  <Text style={[styles.goalPctText, M_FONT.tabular]}>{goalPct}%</Text>
                </View>
              </View>
            </GradientPanel>
          </TouchableOpacity>
        </View>

        {/* Multi-Segment Calorie Donut Card */}
        <TouchableOpacity
          style={styles.donutCard}
          onPress={() => router.push('/details/meal-tracker' as any)}
          activeOpacity={0.86}
        >
          <View style={styles.legendCol}>
            <View style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: M_COLORS.lime }]} />
              <View>
                <Text style={[styles.legendValue, M_FONT.tabular]}>
                  {(targetCalories || 2200).toLocaleString()} Kcal
                </Text>
                <Text style={styles.legendLabel}>Target</Text>
              </View>
            </View>

            <View style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: M_COLORS.lavender }]} />
              <View>
                <Text style={[styles.legendValue, M_FONT.tabular]}>
                  {burnedCalories.toLocaleString()} Kcal
                </Text>
                <Text style={styles.legendLabel}>Burned</Text>
              </View>
            </View>

            <View style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: M_COLORS.coral }]} />
              <View>
                <Text style={[styles.legendValue, M_FONT.tabular]}>
                  {calRemaining.toLocaleString()} Kcal
                </Text>
                <Text style={styles.legendLabel}>Remaining</Text>
              </View>
            </View>
          </View>

          <CalorieMultiDonut
            target={targetCalories || 2200}
            burned={burnedCalories}
            consumed={mealCalories}
          />
        </TouchableOpacity>

        {/* Workout History / Sessions Feed OR Tactile Bone Summary */}
        {activeFilter !== 'Tools' && (
          <View style={styles.feedBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Sessions & History</Text>
              <TouchableOpacity
                onPress={() => router.push('/details/opengym-analytics' as any)}
                activeOpacity={0.8}
              >
                <Text style={styles.sectionLink}>
                  Analytics ({localHistoryCount})
                </Text>
              </TouchableOpacity>
            </View>

            {recentFeed.length === 0 ? (
              <View style={styles.boneEmptyBox}>
                <Clock size={18} color={M_COLORS.coral} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.boneEmptyTitle}>No workout sessions logged yet</Text>
                  <Text style={styles.boneEmptySub}>
                    Launch openGym or guided exercises to build your activity report.
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.activitiesList}>
                {recentFeed
                  .filter(
                    (f) => activeFilter === 'All' || f.category === activeFilter,
                  )
                  .map((item) => {
                    const thumb = getTutorialFrames(item.title)?.[0];
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.activityCard}
                        onPress={() => router.push('/details/workout-history' as any)}
                        activeOpacity={0.84}
                      >
                        <View style={styles.activityThumb}>
                          {thumb ? (
                            <Image
                              source={thumb}
                              style={{ width: '100%', height: '100%' }}
                              resizeMode="cover"
                            />
                          ) : (
                            <Dumbbell size={18} color={M_COLORS.darkInk} />
                          )}
                        </View>
                        <View style={styles.activityTextCol}>
                          <Text style={styles.activityTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.activitySub}>{item.subtitle}</Text>
                        </View>
                        {item.done ? (
                          <View style={styles.doneBadge}>
                            <Check size={14} color={M_COLORS.darkInk} strokeWidth={2.8} />
                          </View>
                        ) : (
                          <Text style={[styles.calNum, M_FONT.tabular]}>
                            {item.calories} kcal
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
              </View>
            )}
          </View>
        )}

        {/* AI & Performance Suite Launcher */}
        <Text style={[styles.sectionTitle, { marginTop: 22, marginBottom: 12 }]}>
          AI & Performance Suite
        </Text>
        <View style={styles.aiToolsRow}>
          {[
            { label: 'openGym', icon: Dumbbell, route: '/details/opengym-planner', tint: M_COLORS.lime },
            { label: 'Body Map', icon: Activity, route: '/details/gymmane-bodymap', tint: M_COLORS.bone },
            { label: 'GymMane', icon: Settings, route: '/details/gymmane-tools', tint: M_COLORS.lavender },
            { label: 'Stepsy', icon: Footprints, route: '/details/steps-tracker', tint: M_COLORS.lavenderSoft },
            { label: 'Run GPS', icon: Navigation, route: '/details/run-tracker', tint: M_COLORS.lime },
            { label: 'Pose Reps', icon: Activity, route: '/details/ai-rep-counter', tint: M_COLORS.coral },
            { label: 'Machine', icon: Camera, route: '/details/ai-equipment', tint: M_COLORS.bone },
            { label: 'ExerciseDB', icon: BookOpen, route: '/details/exercise-library', tint: M_COLORS.lavender },
            { label: 'Meal AI', icon: Utensils, route: '/details/meal-tracker', tint: M_COLORS.lime },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <TouchableOpacity
                key={tool.route}
                style={styles.aiToolBtn}
                onPress={() => router.push(tool.route as any)}
                activeOpacity={0.82}
              >
                <View style={[styles.aiToolIconBox, { backgroundColor: tool.tint }]}>
                  <Icon size={16} color={M_COLORS.darkInk} strokeWidth={2.2} />
                </View>
                <Text style={styles.aiToolLabel} numberOfLines={1}>
                  {tool.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitle: {
    color: M_COLORS.text,
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  gridBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...M_SHADOW.card,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthText: {
    color: M_COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  weekPager: {
    flexDirection: 'row',
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.pill,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 10,
  },
  pagerBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  dayCol: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  dayLetter: {
    fontSize: 11,
    fontWeight: '700',
    color: M_COLORS.textSecondary,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: {
    backgroundColor: M_COLORS.lime,
  },
  dayNum: {
    fontSize: 13,
    fontWeight: '700',
    color: M_COLORS.text,
  },
  dayNumActive: {
    color: M_COLORS.darkInk,
    fontWeight: '900',
  },
  challengeCard: {
    padding: 18,
    minHeight: 118,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  challengeLeft: {
    flex: 1,
    paddingRight: 98,
    zIndex: 2,
  },
  challengeTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    letterSpacing: -0.3,
  },
  challengeSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(17, 19, 24, 0.78)',
    marginTop: 3,
  },
  challengeCtaPill: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
  },
  challengeCtaText: {
    fontSize: 11,
    fontWeight: '800',
    color: M_COLORS.white,
  },
  challengeRunnerImg: {
    position: 'absolute',
    right: -4,
    bottom: -10,
    width: 112,
    height: 124,
    zIndex: 1,
  },
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 12,
  },
  stepsTile: {
    padding: 16,
    minHeight: 136,
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  goalsTile: {
    padding: 16,
    minHeight: 136,
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  stepsNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    letterSpacing: -0.8,
  },
  tileSub: {
    fontSize: 11.5,
    fontWeight: '700',
    color: 'rgba(18, 19, 21, 0.65)',
  },
  tileDesc: {
    fontSize: 11.5,
    fontWeight: '600',
    color: 'rgba(18, 19, 21, 0.72)',
    marginTop: 4,
    lineHeight: 16,
  },
  goalBarTrack: {
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.42)',
    padding: 3,
    justifyContent: 'center',
  },
  goalBarFill: {
    height: '100%',
    borderRadius: 11,
    backgroundColor: M_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  goalPctText: {
    fontSize: 11,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  donutCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  legendCol: {
    gap: 11,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendValue: {
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  donutWrap: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutVal: {
    fontSize: 15,
    fontWeight: '900',
    color: M_COLORS.text,
    marginTop: 2,
  },
  donutLbl: {
    fontSize: 10,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  segBadge: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: M_COLORS.darkInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBadgeText: {
    color: M_COLORS.white,
    fontSize: 9.5,
    fontWeight: '800',
  },
  feedBlock: {
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: M_COLORS.text,
    letterSpacing: -0.3,
  },
  sectionLink: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.lavenderInk,
  },
  boneEmptyBox: {
    backgroundColor: M_COLORS.bone,
    borderRadius: M_RADII.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  boneEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  boneEmptySub: {
    fontSize: 12,
    color: M_COLORS.boneMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  activitiesList: {
    gap: 10,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.surface,
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    gap: 12,
  },
  activityThumb: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: M_COLORS.bone,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTextCol: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  activitySub: {
    fontSize: 12,
    color: M_COLORS.textSecondary,
    marginTop: 2,
  },
  doneBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: M_COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calNum: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  aiToolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  aiToolBtn: {
    width: '31%',
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  aiToolIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiToolLabel: {
    color: M_COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
});

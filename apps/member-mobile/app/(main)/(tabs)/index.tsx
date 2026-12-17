/**
 * GymDeck Member Mobile - Home / Body Tracker Dashboard
 * Matches the two-state light anatomical Body Tracker + Yearly Stats + Your Workouts design:
 *  - Top Hero: Interactive BodyTrackerHero (toggles seamlessly between Body Tracker overview
 *    with staggered muscle recovery cards and Focused Muscle view like Chest + 52% Remaining)
 *  - Middle: Yearly Stats card with "See All" pill and 5 vertical pill bars (Jan-May)
 *  - Bottom: Your Workouts horizontal cards (Warm Up, Chest Press) with play buttons & progress
 */

import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
  ActivityIndicator,
  useWindowDimensions,
  Image,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ChevronRight,
  Play,
  Footprints,
  Utensils,
  Sparkles,
  QrCode,
} from 'lucide-react-native';
import { useMemberDashboard, useWorkouts } from '../../../src/hooks';
import { getTodayMealTotals } from '../../../src/services/offlineFoodAi';
import { PoseCoachService } from '../../../src/services/ai/poseCoachService';
import { StepsyService } from '../../../src/services/stepsyService';
import {
  BodyTrackerHero,
  type TrackerMuscleId,
} from '../../../src/components/BodyTrackerHero';

const WARMUP_THUMB = require('../../../assets/tutorials/split_squat_with_dumbbells_0.png');
const CHEST_PRESS_THUMB = require('../../../assets/tutorials/dumbbell_bench_press_0.png');

const YEARLY_BARS = [
  { month: 'Jan', ratio: 0.68 },
  { month: 'Feb', ratio: 0.96 },
  { month: 'Mar', ratio: 0.56 },
  { month: 'Apr', ratio: 0.62 },
  { month: 'May', ratio: 0.72 },
];

export default function MemberDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data: dashboard, isLoading, refetch, isRefetching } = useMemberDashboard();
  const { data: workouts } = useWorkouts();

  const [heroMode, setHeroMode] = useState<'tracker' | 'focus'>('tracker');
  const [selectedMuscle, setSelectedMuscle] = useState<TrackerMuscleId>('Torso');
  const [isInteractingWith3D, setIsInteractingWith3D] = useState(false);
  const [activeMonth, setActiveMonth] = useState<string>('Feb');
  const [mealCalories, setMealCalories] = useState(0);
  const [stepsCount, setStepsCount] = useState(() => StepsyService.getTodayEntry().steps);

  useFocusEffect(
    useCallback(() => {
      setMealCalories(getTodayMealTotals().calories);
      PoseCoachService.getTodayBurnedCalories();
      setStepsCount(StepsyService.getTodayEntry().steps);
      StepsyService.syncHardwarePedometer().then((res) => {
        setStepsCount(res.today.steps);
      });
    }, []),
  );

  useEffect(() => {
    return StepsyService.subscribeLiveUpdates((liveSteps) => {
      setStepsCount(liveSteps);
    });
  }, []);

  const bestDateLabel = useMemo(() => {
    const streak = dashboard?.attendanceSummary?.currentStreak ?? 0;
    if (streak > 0) return `${streak} Day Streak`;
    return '25 November';
  }, [dashboard?.attendanceSummary?.currentStreak]);

  const workoutCards = useMemo(() => {
    const firstTitle = workouts?.[0]?.title || 'Warm Up';
    const secondTitle = workouts?.[1]?.title || 'Chest Press';
    return [
      {
        id: workouts?.[0]?.id || 'warmup',
        title: firstTitle.length > 16 ? 'Warm Up' : firstTitle,
        thumb: WARMUP_THUMB,
        progress: 0.66,
      },
      {
        id: workouts?.[1]?.id || 'chest-press',
        title: secondTitle.length > 16 ? 'Chest Press' : secondTitle,
        thumb: CHEST_PRESS_THUMB,
        progress: 0.42,
      },
    ];
  }, [workouts]);

  const topPad = Math.max(insets.top + 8, 20);
  const contentWidth = Math.min(width, 460);

  if (isLoading && !dashboard) {
    return (
      <View style={[styles.root, styles.loadingCenter]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color="#E06443" />
        <Text style={styles.loadingText}>Loading Body Tracker...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        scrollEnabled={!isInteractingWith3D}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor="#E06443"
          />
        }
      >
        {/* Top Interactive Muscle Anatomy Hero (Body Tracker <-> Muscle Focus) */}
        <BodyTrackerHero
          mode={heroMode}
          selectedMuscle={selectedMuscle}
          bestDateLabel={bestDateLabel}
          onSelectMuscle={(id) => setSelectedMuscle(id)}
          onToggleMode={(next) => setHeroMode(next)}
          onOpenSettings={() => router.push('/(main)/(tabs)/profile' as any)}
          onOpenAllResults={() => router.push('/details/progress' as any)}
          onInteractionChange={setIsInteractingWith3D}
          topPadding={topPad}
          width={contentWidth}
        />

        {/* Subtle Quick View Pill Bar */}
        <View style={styles.viewToggleRow}>
          <TouchableOpacity
            style={[
              styles.viewPill,
              heroMode === 'tracker' && styles.viewPillActive,
            ]}
            onPress={() => setHeroMode('tracker')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.viewPillText,
                heroMode === 'tracker' && styles.viewPillTextActive,
              ]}
            >
              Body Tracker
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.viewPill,
              heroMode === 'focus' && styles.viewPillActive,
            ]}
            onPress={() => {
              if (heroMode === 'tracker' && selectedMuscle === 'Torso') {
                setSelectedMuscle('Chest');
              }
              setHeroMode('focus');
            }}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.viewPillText,
                heroMode === 'focus' && styles.viewPillTextActive,
              ]}
            >
              Muscle Focus ({selectedMuscle === 'Torso' && heroMode === 'tracker' ? 'Chest' : selectedMuscle})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Middle Section: Yearly Stats Card */}
        <View style={styles.sectionPad}>
          <View style={styles.yearlyCard}>
            <View style={styles.yearlyLeft}>
              <Text style={styles.yearlyTitle}>Yearly Stats</Text>
              <TouchableOpacity
                style={styles.seeAllBtn}
                onPress={() => router.push('/details/progress' as any)}
                activeOpacity={0.82}
              >
                <Text style={styles.seeAllText}>See All</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.barsRow}>
              {YEARLY_BARS.map((bar) => {
                const isActive = bar.month === activeMonth;
                const maxBarHeight = 86;
                const barHeight = Math.round(maxBarHeight * bar.ratio);
                const gradId = isActive ? 'coralBarGrad' : 'mutedBarGrad';

                return (
                  <TouchableOpacity
                    key={bar.month}
                    style={styles.barCol}
                    activeOpacity={0.85}
                    onPress={() => setActiveMonth(bar.month)}
                  >
                    <View style={styles.barTrack}>
                      <Svg width={20} height={barHeight}>
                        <Defs>
                          <SvgLinearGradient
                            id="coralBarGrad"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <Stop offset="0%" stopColor="#EF7148" />
                            <Stop offset="100%" stopColor="#DC5229" />
                          </SvgLinearGradient>
                          <SvgLinearGradient
                            id="mutedBarGrad"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <Stop offset="0%" stopColor="#CECAC7" />
                            <Stop offset="100%" stopColor="#E9E5E2" />
                          </SvgLinearGradient>
                        </Defs>
                        <Rect
                          x="0"
                          y="0"
                          width={20}
                          height={barHeight}
                          rx={10}
                          fill={`url(#${gradId})`}
                        />
                      </Svg>
                    </View>
                    <Text
                      style={[
                        styles.barMonth,
                        isActive && styles.barMonthActive,
                      ]}
                    >
                      {bar.month}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Bottom Section: Your Workouts */}
        <View style={styles.sectionPad}>
          <View style={styles.workoutsHeader}>
            <Text style={styles.workoutsTitle}>Your Workouts</Text>
            <TouchableOpacity
              style={styles.workoutsArrowBtn}
              onPress={() => router.push('/(main)/(tabs)/workouts' as any)}
              activeOpacity={0.85}
              accessibilityLabel="View all workouts"
            >
              <ChevronRight size={15} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          <View style={styles.workoutsRow}>
            {workoutCards.map((card) => (
              <TouchableOpacity
                key={card.id}
                style={styles.workoutCard}
                activeOpacity={0.88}
                onPress={() =>
                  router.push({
                    pathname: '/details/workout-session' as any,
                    params: { workoutId: card.id },
                  })
                }
              >
                <View style={styles.workoutImgWrap}>
                  <Image
                    source={card.thumb}
                    style={styles.workoutImg}
                    resizeMode="cover"
                  />
                  <View style={styles.playCircle}>
                    <Play
                      size={11}
                      color="#FFFFFF"
                      fill="#FFFFFF"
                      style={{ marginLeft: 1 }}
                    />
                  </View>
                </View>

                <View style={styles.workoutFooter}>
                  <Text style={styles.workoutCardTitle} numberOfLines={1}>
                    {card.title}
                  </Text>
                  <View style={styles.miniProgressTrack}>
                    <View
                      style={[
                        styles.miniProgressFill,
                        { width: `${Math.round(card.progress * 100)}%` },
                      ]}
                    />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Compact Light Utility Strip (Steps, Meal AI, AI Coach, Check-In) */}
        <View style={[styles.sectionPad, { marginTop: 14 }]}>
          <View style={styles.quickStrip}>
            <TouchableOpacity
              style={styles.quickPill}
              onPress={() => router.push('/details/steps-tracker' as any)}
              activeOpacity={0.8}
            >
              <Footprints size={14} color="#46C152" />
              <Text style={styles.quickPillText}>
                {stepsCount.toLocaleString()} steps
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickPill}
              onPress={() => router.push('/details/meal-tracker' as any)}
              activeOpacity={0.8}
            >
              <Utensils size={14} color="#E06443" />
              <Text style={styles.quickPillText}>{mealCalories} kcal</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickPill}
              onPress={() => router.push('/details/ai-hub' as any)}
              activeOpacity={0.8}
            >
              <Sparkles size={14} color="#1A1918" />
              <Text style={styles.quickPillText}>AI Hub</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickPill}
              onPress={() => router.push('/(main)/(tabs)/check-in' as any)}
              activeOpacity={0.8}
            >
              <QrCode size={14} color="#1A1918" />
              <Text style={styles.quickPillText}>Pass</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F3EFEC',
  },
  loadingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#6C6865',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 26,
  },
  viewToggleRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: '#E7E2DF',
    borderRadius: 999,
    padding: 3,
    marginTop: 12,
    marginBottom: 4,
    gap: 4,
  },
  viewPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  viewPillActive: {
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        shadowColor: '#8B7E77',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
    }),
  },
  viewPillText: {
    color: '#6E6A67',
    fontSize: 12,
    fontWeight: '600',
  },
  viewPillTextActive: {
    color: '#1A1918',
    fontWeight: '700',
  },
  sectionPad: {
    paddingHorizontal: 18,
    marginTop: 14,
  },
  yearlyCard: {
    backgroundColor: '#EBE7E4',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
  },
  yearlyLeft: {
    justifyContent: 'space-between',
    gap: 18,
    paddingRight: 10,
  },
  yearlyTitle: {
    color: '#1A1918',
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  seeAllBtn: {
    backgroundColor: '#6E6A67',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  seeAllText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingLeft: 10,
  },
  barCol: {
    alignItems: 'center',
    gap: 8,
  },
  barTrack: {
    height: 86,
    justifyContent: 'flex-end',
  },
  barMonth: {
    color: '#9C9693',
    fontSize: 11.5,
    fontWeight: '600',
  },
  barMonthActive: {
    color: '#E06443',
    fontWeight: '700',
  },
  workoutsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  workoutsTitle: {
    color: '#1A1918',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  workoutsArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1A1918',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  workoutCard: {
    flex: 1,
    backgroundColor: '#E8E4E1',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.75)',
  },
  workoutImgWrap: {
    height: 116,
    backgroundColor: '#DEDAD6',
    position: 'relative',
  },
  workoutImg: {
    width: '100%',
    height: '100%',
  },
  playCircle: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(130, 125, 120, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  workoutCardTitle: {
    color: '#1A1918',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  miniProgressTrack: {
    width: 42,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D2CECA',
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#E06443',
  },
  quickStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EBE7E4',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.75)',
  },
  quickPillText: {
    color: '#1A1918',
    fontSize: 11,
    fontWeight: '700',
  },
});

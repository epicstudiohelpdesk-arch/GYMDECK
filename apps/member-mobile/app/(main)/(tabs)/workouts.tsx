/**
 * GymDeck Member Mobile - Today's Report & Activities Screen
 * Matches the right-hand screen in the reference design:
 * - Matte Charcoal (#121315) canvas
 * - Top Bento Duo: Volt-Lime Report Card + Dark Weight Target Chart Card
 * - Alternating White, Volt-Lime ("Happening Now"), and Dark Activity cards
 */

import React, { useState, useCallback } from 'react';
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
import Svg, {
  Circle,
  Path,
  Defs,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import {
  ChevronLeft,
  Settings,
  Flame,
  CalendarCheck,
  Scale,
  Check,
  Clock,
  Dumbbell,
  Activity,
  Camera,
  BookOpen,
  Utensils,
  Footprints,
  Navigation,
} from 'lucide-react-native';
import { useWorkouts } from '../../../src/hooks';
import { getTodayMealTotals } from '../../../src/services/offlineFoodAi';
import { PoseCoachService } from '../../../src/services/ai/poseCoachService';
import { getTutorialFrames } from '../../../src/services/ai/tutorialFrames';
import { StepsyService, stepsToCalories } from '../../../src/services/stepsyService';

const DEFAULT_ACTIVITIES = [
  {
    id: 'act-1',
    title: 'Free Swimming',
    subtitle: '30 minutes',
    calories: 200,
    variant: 'white' as const,
    status: 'done' as const,
  },
  {
    id: 'act-2',
    title: 'Medium Running',
    subtitle: 'Happening Now',
    calories: 520,
    variant: 'volt' as const,
    status: 'active' as const,
  },
  {
    id: 'act-3',
    title: '7 Min. HIIT Workout',
    subtitle: '7 minutes',
    calories: 105,
    variant: 'dark' as const,
    status: 'pending' as const,
  },
  {
    id: 'act-4',
    title: 'Heavy Dead Lift',
    subtitle: '15 attempts',
    calories: 1080,
    variant: 'dark' as const,
    status: 'pending' as const,
  },
];

export default function WorkoutsReportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data: workouts, refetch, isRefetching } = useWorkouts();
  const [mealCalories, setMealCalories] = useState(0);
  const [burnedCalories, setBurnedCalories] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setMealCalories(getTodayMealTotals().calories);
      const stepBurn = stepsToCalories(
        StepsyService.getTodayEntry().steps,
        StepsyService.getSettings().weightKg
      );
      setBurnedCalories(PoseCoachService.getTodayBurnedCalories() + stepBurn);
    }, [])
  );

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 24;
  const cardGap = 12;
  const colWidth = (Math.min(width, 460) - 36 - cardGap) / 2;

  const activities =
    workouts && workouts.length > 0
      ? workouts.slice(0, 4).map((w, idx) => ({
          id: w.id,
          title: w.title,
          subtitle: idx === 1 ? 'Happening Now' : `${w.estimatedMinutes || 30} minutes`,
          calories: (w.estimatedMinutes || 25) * 12,
          variant: (idx === 0 ? 'white' : idx === 1 ? 'volt' : 'dark') as 'white' | 'volt' | 'dark',
          status: (idx === 0 ? 'done' : idx === 1 ? 'active' : 'pending') as 'done' | 'active' | 'pending',
        }))
      : DEFAULT_ACTIVITIES;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { refetch(); }}
            tintColor="#111318"
          />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.navigate('/(main)/(tabs)' as any)}
            activeOpacity={0.75}
          >
            <ChevronLeft size={20} color="#111318" strokeWidth={2.2} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Today&apos;s report</Text>

          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/(main)/(tabs)/profile' as any)}
            activeOpacity={0.75}
          >
            <Settings size={18} color="#111318" strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* Top Bento Duo: Report + Weight Target */}
        <View style={[styles.bentoRow, { gap: cardGap }]}>
          {/* Left: Volt-Lime Report Card */}
          <View style={[styles.reportCard, { width: colWidth }]}>
            <Text style={styles.reportTitle}>Report</Text>

            <View style={styles.arcWrapper}>
              <Svg width={104} height={104} viewBox="0 0 104 104">
                <Circle
                  cx={52}
                  cy={52}
                  r={41}
                  stroke="rgba(17, 19, 24, 0.14)"
                  strokeWidth={8}
                  fill="none"
                />
                <Circle
                  cx={52}
                  cy={52}
                  r={41}
                  stroke="#111318"
                  strokeWidth={8}
                  strokeDasharray="257"
                  strokeDashoffset="62"
                  strokeLinecap="round"
                  rotation="-90"
                  origin="52, 52"
                  fill="none"
                />
              </Svg>
              <View style={styles.arcCenter}>
                <View style={styles.arcNumRow}>
                  <Flame size={13} color="#111318" fill="#111318" />
                  <Text style={styles.arcNum}>1690</Text>
                </View>
                <Text style={styles.arcLabel}>Total calories</Text>
              </View>
            </View>

            <View style={styles.intakeRow}>
              <View>
                <Text style={styles.intakeLbl}>Intake</Text>
                <Text style={styles.intakeVal}>
                  {(mealCalories > 0 ? mealCalories : 1890).toLocaleString()} kcals
                </Text>
              </View>
              <View>
                <Text style={styles.intakeLbl}>Burning</Text>
                <Text style={styles.intakeVal}>{200 + burnedCalories} kcals</Text>
              </View>
            </View>

            <View style={styles.reportPill}>
              <CalendarCheck size={12} color="#111318" />
              <Text style={styles.reportPillText} numberOfLines={2}>
                1 out of 4 activities have been done
              </Text>
            </View>
          </View>

          {/* Right: Dark Weight Target Card */}
          <View style={[styles.weightCard, { width: colWidth }]}>
            <Text style={styles.weightTitle}>Weight target</Text>

            <View style={styles.chartBox}>
              <Svg width={Math.max(colWidth - 28, 100)} height={78} viewBox="0 0 150 78">
                <Defs>
                  <LinearGradient id="wtGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#D4F74E" stopOpacity="0.38" />
                    <Stop offset="100%" stopColor="#D4F74E" stopOpacity="0.02" />
                  </LinearGradient>
                </Defs>
                <Path
                  d="M 4 38 L 28 30 L 48 34 L 68 18 L 90 28 L 112 22 L 130 44 L 146 42 L 146 74 L 4 74 Z"
                  fill="url(#wtGrad)"
                />
                <Path
                  d="M 4 38 L 28 30 L 48 34 L 68 18 L 90 28 L 112 22 L 130 44 L 146 42"
                  stroke="#D4F74E"
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>

            <View style={styles.weightStatsRow}>
              <View>
                <Text style={styles.weightLbl}>Start</Text>
                <Text style={styles.weightVal}>85 kg</Text>
              </View>
              <View>
                <Text style={styles.weightLbl}>Current</Text>
                <Text style={styles.weightVal}>76 kg</Text>
              </View>
              <View>
                <Text style={styles.weightLbl}>Target</Text>
                <Text style={styles.weightVal}>70 kg</Text>
              </View>
            </View>

            <View style={styles.weightTipBox}>
              <Scale size={13} color="#111318" />
              <Text style={styles.weightTipText} numberOfLines={3}>
                Max intake 1,950 kcals/day + fat burning activities
              </Text>
            </View>
          </View>
        </View>

        {/* Activities Section */}
        <Text style={styles.sectionTitle}>Activities</Text>

        <View style={styles.activitiesList}>
          {activities.map((item) => {
            const isWhite = item.variant === 'white';
            const isVolt = item.variant === 'volt';
            const textColor = '#111318';
            const subColor = isWhite || isVolt ? '#52525B' : '#6B7280';

            return (
              <View key={item.id} style={styles.activityRowWrap}>
                {/* Left Status Circle */}
                <View
                  style={[
                    styles.statusCircle,
                    item.status === 'done' && styles.statusDone,
                    item.status === 'active' && styles.statusActive,
                  ]}
                >
                  {item.status === 'done' ? (
                    <Check size={12} color="#111318" strokeWidth={3} />
                  ) : item.status === 'active' ? (
                    <Flame size={12} color="#F97316" fill="#F97316" />
                  ) : (
                    <Clock size={12} color="#71717A" />
                  )}
                </View>

                {/* Activity Card */}
                <View
                  style={[
                    styles.activityCard,
                    isWhite && styles.activityWhite,
                    isVolt && styles.activityVolt,
                    item.variant === 'dark' && styles.activityDark,
                  ]}
                >
                  <View
                    style={[
                      styles.activityThumb,
                      {
                        backgroundColor:
                          isWhite || isVolt ? 'rgba(17,19,24,0.08)' : '#F3F4F6',
                        overflow: 'hidden',
                      },
                    ]}
                  >
                    {(() => {
                      const thumb = getTutorialFrames(item.title)?.[0];
                      return thumb ? (
                        <Image
                          source={thumb}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Dumbbell
                          size={18}
                          color={isWhite || isVolt ? '#111318' : '#3F6212'}
                        />
                      );
                    })()}
                  </View>

                  <View style={styles.activityTextCol}>
                    <Text style={[styles.activityTitle, { color: textColor }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {isVolt ? (
                      <View style={styles.happeningPill}>
                        <Text style={styles.happeningText}>{item.subtitle}</Text>
                      </View>
                    ) : (
                      <Text style={[styles.activitySub, { color: subColor }]}>
                        {item.subtitle}
                      </Text>
                    )}
                  </View>

                  <View style={styles.calCol}>
                    <View style={styles.calRow}>
                      <Flame size={13} color={textColor} fill={textColor} />
                      <Text style={[styles.calNum, { color: textColor }]}>
                        {item.calories}
                      </Text>
                    </View>
                    <Text style={[styles.calUnit, { color: subColor }]}>Calories</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* AI Tools Launch Row inside Today's Report */}
        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>AI Workout Tools</Text>
        <View style={styles.aiToolsRow}>
          {[
            { label: 'openGym', icon: Dumbbell, route: '/details/opengym-planner' },
            { label: 'Body Map', icon: Activity, route: '/details/gymmane-bodymap' },
            { label: 'GymMane', icon: Settings, route: '/details/gymmane-tools' },
            { label: 'Stepsy', icon: Footprints, route: '/details/steps-tracker' },
            { label: 'Run GPS', icon: Navigation, route: '/details/run-tracker' },
            { label: 'Pose Reps', icon: Activity, route: '/details/ai-rep-counter' },
            { label: 'Machine', icon: Camera, route: '/details/ai-equipment' },
            { label: 'ExerciseDB', icon: BookOpen, route: '/details/exercise-library' },
            { label: 'Meal AI', icon: Utensils, route: '/details/meal-tracker' },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <TouchableOpacity
                key={tool.route}
                style={styles.aiToolBtn}
                onPress={() => router.push(tool.route as any)}
                activeOpacity={0.82}
              >
                <Icon size={17} color="#3F6212" />
                <Text style={styles.aiToolLabel} numberOfLines={1}>{tool.label}</Text>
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
    backgroundColor: '#F4F5F7',
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#111318',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 22,
  },
  reportCard: {
    backgroundColor: '#D4F74E',
    borderRadius: 24,
    padding: 14,
    justifyContent: 'space-between',
  },
  reportTitle: {
    color: '#111318',
    fontSize: 15,
    fontWeight: '700',
  },
  arcWrapper: {
    width: 104,
    height: 104,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  arcCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  arcNumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  arcNum: {
    color: '#111318',
    fontSize: 18,
    fontWeight: '800',
  },
  arcLabel: {
    color: 'rgba(17,19,24,0.7)',
    fontSize: 9.5,
    fontWeight: '600',
  },
  intakeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  intakeLbl: {
    color: 'rgba(17,19,24,0.65)',
    fontSize: 10,
    fontWeight: '600',
  },
  intakeVal: {
    color: '#111318',
    fontSize: 12,
    fontWeight: '800',
  },
  reportPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 8,
    gap: 6,
  },
  reportPillText: {
    flex: 1,
    color: '#111318',
    fontSize: 9.5,
    fontWeight: '600',
    lineHeight: 12,
  },
  weightCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 24,
    padding: 14,
    justifyContent: 'space-between',
  },
  weightTitle: {
    color: '#111318',
    fontSize: 15,
    fontWeight: '700',
  },
  chartBox: {
    marginVertical: 6,
  },
  weightStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  weightLbl: {
    color: '#6B7280',
    fontSize: 10,
    fontWeight: '600',
  },
  weightVal: {
    color: '#111318',
    fontSize: 12,
    fontWeight: '800',
  },
  weightTipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F5F7',
    borderRadius: 12,
    padding: 8,
    gap: 6,
  },
  weightTipText: {
    flex: 1,
    color: '#111318',
    fontSize: 9.5,
    fontWeight: '600',
    lineHeight: 12,
  },
  sectionTitle: {
    color: '#111318',
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  activitiesList: {
    gap: 10,
  },
  activityRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDone: {
    backgroundColor: '#E4E4E7',
    borderColor: '#E4E4E7',
  },
  statusActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  activityCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 12,
  },
  activityWhite: {
    backgroundColor: '#FFFFFF',
  },
  activityVolt: {
    backgroundColor: '#D4F74E',
  },
  activityDark: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  activityThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTextCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  activitySub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  happeningPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(17, 19, 24, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
    marginTop: 4,
  },
  happeningText: {
    color: '#111318',
    fontSize: 10.5,
    fontWeight: '700',
  },
  calCol: {
    alignItems: 'flex-end',
  },
  calRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  calNum: {
    fontSize: 15,
    fontWeight: '800',
  },
  calUnit: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
  aiToolsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  aiToolBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
  },
  aiToolLabel: {
    color: '#111318',
    fontSize: 10,
    fontWeight: '700',
  },
});

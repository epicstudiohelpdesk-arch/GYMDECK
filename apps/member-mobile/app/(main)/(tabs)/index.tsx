/**
 * GymDeck Member Mobile - Main Dashboard (Bento Athletic UI)
 * Matches the Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + Crisp White (#FFFFFF)
 * bento-card layout with safe-area scaling across all device sizes.
 */

import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  StatusBar,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { getTodayMealTotals } from '../../../src/services/offlineFoodAi';
import { PoseCoachService } from '../../../src/services/ai/poseCoachService';
import {
  StepsyService,
  stepsToDistance,
  stepsToCalories,
} from '../../../src/services/stepsyService';
import Svg, { Circle, Rect } from 'react-native-svg';
import {
  Bell,
  Check,
  Clock,
  Flame,
  Footprints,
  ArrowRight,
  Watch,
  CalendarCheck,
  Utensils,
  Sparkles,
  Camera,
  Activity,
  BookOpen,
} from 'lucide-react-native';
import { useMemberDashboard, useNotifications } from '../../../src/hooks';
import { useAuthStore } from '../../../src/store';
import {
  AnatomicalBodyMap,
  type BodyPhysique,
  type BodyViewMode,
} from '../../../src/components/AnatomicalBodyMap';
import {
  type BodyMapMuscle,
  getExercisesForMuscles,
} from '../../../src/services/gymmane/gymManeEngine';

const RUNNER_IMAGE = require('../../../assets/images/welcome-runner.png');

const EQUALIZER_BARS = [
  { h: 14, color: '#3F3F46' },
  { h: 26, color: '#D4F74E' },
  { h: 18, color: '#3F3F46' },
  { h: 34, color: '#D4F74E' },
  { h: 42, color: '#F59E0B' },
  { h: 24, color: '#D4F74E' },
  { h: 46, color: '#D4F74E' },
  { h: 30, color: '#F59E0B' },
  { h: 20, color: '#3F3F46' },
  { h: 38, color: '#D4F74E' },
  { h: 28, color: '#3F3F46' },
  { h: 16, color: '#F59E0B' },
];

export default function MemberDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const authUser = useAuthStore((s) => s.user);
  const { data: dashboard, isLoading, refetch, isRefetching } = useMemberDashboard();
  const { data: notificationsData } = useNotifications();

  const unreadCount = notificationsData?.filter((n) => !n.isRead).length || 0;
  const firstName =
    dashboard?.member?.fullName?.split(' ')[0] ||
    authUser?.fullName?.split(' ')[0] ||
    'Member';
  const initial = firstName.charAt(0).toUpperCase();

  const weekDays = useMemo(() => {
    const today = new Date();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - 3 + i);
      return {
        dateNum: d.getDate(),
        dayName: dayNames[d.getDay()],
        isToday: i === 3,
        isPast: i < 3,
      };
    });
  }, []);

  const [mealCalories, setMealCalories] = useState(0);
  const [burnedCalories, setBurnedCalories] = useState(0);
  const [stepsCount, setStepsCount] = useState(() => StepsyService.getTodayEntry().steps);
  const [stepsSettings, setStepsSettings] = useState(() => StepsyService.getSettings());
  const [heroMuscle, setHeroMuscle] = useState<BodyMapMuscle>('Chest');
  const [heroView, setHeroView] = useState<BodyViewMode>('dual');
  const [heroPhysique, setHeroPhysique] = useState<BodyPhysique>('male');
  const heroExerciseCount = useMemo(
    () => getExercisesForMuscles([heroMuscle]).length,
    [heroMuscle]
  );

  useFocusEffect(
    useCallback(() => {
      setMealCalories(getTodayMealTotals().calories);
      setBurnedCalories(PoseCoachService.getTodayBurnedCalories());
      setStepsSettings(StepsyService.getSettings());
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

  const stepDistance = stepsToDistance(
    stepsCount,
    stepsSettings.stepLengthCm,
    stepsSettings.unitSystem,
  );
  const stepCalories = stepsToCalories(stepsCount, stepsSettings.weightKg);
  const stepRingOffset =
    stepsSettings.dailyGoal > 0
      ? Math.round(144 * (1 - Math.min(1, stepsCount / stepsSettings.dailyGoal)))
      : 0;

  const topPad = Math.max(insets.top + 8, 20);
  const bottomPad = 24;
  const cardGap = 12;
  const colWidth = (Math.min(width, 460) - 36 - cardGap) / 2;

  if (isLoading && !dashboard) {
    return (
      <View style={[styles.root, { paddingTop: topPad, alignItems: 'center', justifyContent: 'center' }]}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#D4F74E" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Fixed Sticky Top Header & 7-Day Week Strip */}
      <View style={[styles.stickyTop, { paddingTop: topPad }]}>
        {/* Top Greeting Header */}
        <View style={styles.headerRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>

          <View style={styles.greetingCol}>
            <Text style={styles.greetingSub}>Good Morning {firstName},</Text>
            <Text style={styles.greetingTitle} numberOfLines={1}>
              Ready to rock the day?
            </Text>
          </View>

          <TouchableOpacity
            style={styles.bellBtn}
            onPress={() => router.push('/details/notifications' as any)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Bell size={20} color="#111318" strokeWidth={2.1} />
            {unreadCount > 0 && <View style={styles.bellDot} />}
          </TouchableOpacity>
        </View>

        {/* 7-Day Week Strip */}
        <View style={styles.weekStrip}>
          {weekDays.map((d) => (
            <View
              key={`${d.dayName}-${d.dateNum}`}
              style={[styles.dayPill, d.isToday && styles.dayPillActive]}
            >
              <Text style={[styles.dayNum, d.isToday && styles.dayNumActive]}>
                {d.dateNum}
              </Text>
              {d.isToday ? (
                <Text style={styles.dayNameActive}>{d.dayName}</Text>
              ) : d.isPast ? (
                <Check size={12} color="#71717A" strokeWidth={2.5} style={{ marginTop: 4 }} />
              ) : (
                <Text style={styles.dayName}>{d.dayName}</Text>
              )}
            </View>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 4, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { refetch(); }}
            tintColor="#D4F74E"
          />
        }
      >

        {/* Large Interactive Anatomical Hero */}
        <View
          style={{
            backgroundColor: '#1D1F22',
            borderRadius: 24,
            padding: 16,
            marginBottom: 14,
            borderWidth: 1,
            borderColor: '#26292E',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <View>
              <Text style={{ color: '#D4F74E', fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2 }}>
                ANATOMY EXPLORER
              </Text>
              <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 1 }}>
                Tap a Muscle to Train
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['dual', 'front', 'back'] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  onPress={() => setHeroView(v)}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: heroView === v ? '#D4F74E' : '#121315',
                  }}
                >
                  <Text
                    style={{
                      color: heroView === v ? '#121315' : '#8E929B',
                      fontSize: 11,
                      fontWeight: '800',
                    }}
                  >
                    {v === 'dual' ? 'Both' : v === 'front' ? 'Front' : 'Back'}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                onPress={() =>
                  setHeroPhysique((p) => (p === 'male' ? 'female' : 'male'))
                }
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: '#121315',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                  {heroPhysique === 'male' ? '♂' : '♀'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <AnatomicalBodyMap
            physique={heroPhysique}
            viewMode={heroView}
            selectedMuscles={[heroMuscle]}
            onToggleMuscle={(m) => setHeroMuscle(m)}
            maxWidth={Math.max(240, width - 64)}
          />

          <View
            style={{
              marginTop: 12,
              backgroundColor: '#121315',
              borderRadius: 14,
              padding: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
                {heroMuscle}
              </Text>
              <Text style={{ color: '#8E929B', fontSize: 11.5, marginTop: 1 }}>
                {heroExerciseCount} offline exercises ready
              </Text>
            </View>
            <TouchableOpacity
              onPress={() =>
                router.push(
                  `/details/exercise-library?muscle=${encodeURIComponent(heroMuscle)}` as any
                )
              }
              style={{
                backgroundColor: '#26292E',
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }}>
                Explore
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/details/gymmane-bodymap' as any)}
              style={{
                backgroundColor: '#D4F74E',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: '#121315', fontSize: 11.5, fontWeight: '800' }}>
                Build Session
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Today's Plan Hero Card (Crisp White) */}
        <TouchableOpacity
          style={styles.planCard}
          onPress={() => router.push('/(main)/(tabs)/workouts' as any)}
          activeOpacity={0.9}
        >
          <View style={styles.planLeft}>
            <View style={styles.planTagRow}>
              <Text style={styles.planTag}>Today's plan</Text>
              <Text style={styles.planHash}>#1</Text>
            </View>
            <Text style={styles.planTitle} numberOfLines={2}>
              {dashboard?.todayWorkout?.title || '7 Minute Bodyweight HIIT Workout'}
            </Text>
            <View style={styles.timerRow}>
              <View style={styles.timerIcon}>
                <Clock size={12} color="#FFFFFF" />
              </View>
              <Text style={styles.timerText}>01:58:24</Text>
            </View>
          </View>

          <Image
            source={RUNNER_IMAGE}
            style={styles.planImage}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {/* 2-Column Bento Grid: Row 1 */}
        <View style={[styles.bentoRow, { gap: cardGap }]}>
          {/* Left: Volt-Lime Calories Card */}
          <TouchableOpacity
            style={[styles.caloriesCard, { width: colWidth }]}
            onPress={() => router.push('/(main)/(tabs)/workouts' as any)}
            activeOpacity={0.9}
          >
            <View style={styles.arcWrapper}>
              <Svg width={116} height={116} viewBox="0 0 116 116">
                <Circle
                  cx={58}
                  cy={58}
                  r={46}
                  stroke="rgba(17, 19, 24, 0.14)"
                  strokeWidth={9}
                  fill="none"
                />
                <Circle
                  cx={58}
                  cy={58}
                  r={46}
                  stroke="#111318"
                  strokeWidth={9}
                  strokeDasharray="289"
                  strokeDashoffset="68"
                  strokeLinecap="round"
                  rotation="-90"
                  origin="58, 58"
                  fill="none"
                />
              </Svg>
              <View style={styles.arcCenter}>
                <View style={styles.arcNumRow}>
                  <Flame size={14} color="#111318" fill="#111318" />
                  <Text style={styles.arcNum}>1690</Text>
                </View>
                <Text style={styles.arcLabel}>Total calories</Text>
              </View>
            </View>

            <View style={styles.activityPill}>
              <CalendarCheck size={13} color="#111318" />
              <Text style={styles.activityPillText} numberOfLines={2}>
                1 out of 4 activities have been done
              </Text>
            </View>
          </TouchableOpacity>

          {/* Right: Stacked Steps + Connected Device */}
          <View style={[styles.rightStack, { width: colWidth, gap: cardGap }]}>
            {/* Steps Card (Stepsy CoreMotion Pedometer) */}
            <TouchableOpacity
              style={styles.stepsCard}
              onPress={() => router.push('/details/steps-tracker' as any)}
              activeOpacity={0.85}
            >
              <View style={styles.stepsRingWrap}>
                <Svg width={56} height={56} viewBox="0 0 56 56">
                  <Circle
                    cx={28}
                    cy={28}
                    r={23}
                    stroke="#272A30"
                    strokeWidth={5}
                    fill="none"
                  />
                  <Circle
                    cx={28}
                    cy={28}
                    r={23}
                    stroke="#D4F74E"
                    strokeWidth={5}
                    strokeDasharray="144"
                    strokeDashoffset={String(stepRingOffset)}
                    strokeLinecap="round"
                    rotation="-90"
                    origin="28, 28"
                    fill="none"
                  />
                </Svg>
                <View style={styles.stepsCenter}>
                  <Footprints size={11} color="#D4F74E" />
                  <Text style={styles.stepsNum}>{stepsCount.toLocaleString()}</Text>
                </View>
              </View>

              <View style={styles.stepsMeta}>
                <Text style={styles.stepsMetaLabel}>Distance</Text>
                <Text style={styles.stepsMetaVal}>
                  {stepDistance.formatted} {stepDistance.unit}
                </Text>
                <Text style={[styles.stepsMetaLabel, { marginTop: 4 }]}>Calories</Text>
                <Text style={styles.stepsMetaVal}>{stepCalories} kcals</Text>
              </View>
            </TouchableOpacity>

            {/* Connected Device / Gym Pass Card */}
            <TouchableOpacity
              style={styles.deviceCard}
              onPress={() => router.push('/(main)/(tabs)/check-in' as any)}
              activeOpacity={0.85}
            >
              <View style={styles.deviceIconBox}>
                <Watch size={17} color="#D4F74E" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.deviceLabel}>Connected pass</Text>
                <Text style={styles.deviceName} numberOfLines={1}>
                  GymDeck Pass
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2-Column Bento Grid: Row 2 */}
        <View style={[styles.bentoRow, { gap: cardGap, marginTop: cardGap }]}>
          {/* Left: Stand & Move Equalizer Card */}
          <TouchableOpacity
            style={[styles.standCard, { width: colWidth }]}
            onPress={() => router.push('/details/steps-tracker' as any)}
            activeOpacity={0.9}
          >
            <View style={styles.standHeader}>
              <Text style={styles.standTitle}>Stand{'\n'}& move</Text>
              <View style={styles.standArrow}>
                <ArrowRight size={14} color="#111318" strokeWidth={2.5} />
              </View>
            </View>

            <View style={styles.eqRow}>
              {EQUALIZER_BARS.map((b, idx) => (
                <View
                  key={idx}
                  style={[styles.eqBar, { height: b.h, backgroundColor: b.color }]}
                />
              ))}
            </View>
          </TouchableOpacity>

          {/* Right: White Calorie Summary Card (Tap to open AI Meal Tracker) */}
          <TouchableOpacity
            style={[styles.summaryCard, { width: colWidth }]}
            activeOpacity={0.85}
            onPress={() => router.push('/details/meal-tracker' as any)}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.summaryTitle}>Daily Balance</Text>
              <View style={{ backgroundColor: '#D4F74E', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#121315' }}>AI MEAL +</Text>
              </View>
            </View>
            <View style={styles.summaryStats}>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLbl}>Goal</Text>
                <Text style={styles.summaryVal}>1990</Text>
              </View>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLbl}>Food</Text>
                <Text style={styles.summaryVal}>{mealCalories > 0 ? mealCalories : 1890}</Text>
              </View>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLbl}>Exer</Text>
                <Text style={styles.summaryVal}>{200 + burnedCalories}</Text>
              </View>
            </View>

            <View style={styles.remainingBox}>
              <Utensils size={13} color="#111318" />
              <View style={{ marginLeft: 7, flex: 1 }}>
                <Text style={styles.remainingLbl}>Remaining</Text>
                <Text style={styles.remainingVal}>
                  {Math.max(0, 1990 + 200 + burnedCalories - (mealCalories > 0 ? mealCalories : 1890))} kcals
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Compact AI Fitness Suite Bento Strip */}
        <View style={styles.aiStripCard}>
          <View style={styles.aiStripHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} color="#D4F74E" />
              <Text style={styles.aiStripTitle}>GymDeck AI Suite</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/details/ai-hub' as any)}>
              <Text style={styles.aiStripLink}>Open Studio →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.aiQuickRow}>
            {[
              { label: 'Meal AI', icon: Utensils, route: '/details/meal-tracker' },
              { label: 'Machine', icon: Camera, route: '/details/ai-equipment' },
              { label: 'Pose Reps', icon: Activity, route: '/details/ai-rep-counter' },
              { label: 'ExerciseDB', icon: BookOpen, route: '/details/exercise-library' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <TouchableOpacity
                  key={item.route}
                  style={styles.aiQuickBtn}
                  activeOpacity={0.8}
                  onPress={() => router.push(item.route as any)}
                >
                  <View style={styles.aiQuickIcon}>
                    <Icon size={16} color="#121315" />
                  </View>
                  <Text style={styles.aiQuickLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121315',
  },
  stickyTop: {
    paddingHorizontal: 18,
    backgroundColor: '#121315',
    zIndex: 10,
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#D4F74E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#111318',
    fontSize: 18,
    fontWeight: '800',
  },
  greetingCol: {
    flex: 1,
    marginLeft: 12,
  },
  greetingSub: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '500',
  },
  greetingTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 6,
  },
  dayPill: {
    flex: 1,
    height: 64,
    borderRadius: 22,
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillActive: {
    backgroundColor: '#D4F74E',
    borderColor: '#D4F74E',
  },
  dayNum: {
    color: '#E4E4E7',
    fontSize: 14,
    fontWeight: '700',
  },
  dayNumActive: {
    color: '#111318',
    fontWeight: '800',
  },
  dayName: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  dayNameActive: {
    color: '#111318',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    overflow: 'hidden',
    minHeight: 132,
  },
  planLeft: {
    flex: 1,
    paddingRight: 8,
  },
  planTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  planTag: {
    color: '#71717A',
    fontSize: 12,
    fontWeight: '600',
  },
  planHash: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '700',
  },
  planTitle: {
    color: '#111318',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
    letterSpacing: -0.4,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 7,
  },
  timerIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerText: {
    color: '#F59E0B',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  planImage: {
    width: 104,
    height: 116,
    marginRight: -6,
    marginBottom: -16,
  },
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  caloriesCard: {
    backgroundColor: '#D4F74E',
    borderRadius: 24,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arcWrapper: {
    width: 116,
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arcCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  arcNumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  arcNum: {
    color: '#111318',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  arcLabel: {
    color: 'rgba(17, 19, 24, 0.72)',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  activityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 8,
    gap: 6,
    marginTop: 10,
    width: '100%',
  },
  activityPillText: {
    flex: 1,
    color: '#111318',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13,
  },
  rightStack: {
    justifyContent: 'space-between',
  },
  stepsCard: {
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 22,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  stepsRingWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepsCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  stepsNum: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 1,
  },
  stepsMeta: {
    marginLeft: 10,
    flex: 1,
  },
  stepsMetaLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '600',
  },
  stepsMetaVal: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  deviceCard: {
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 20,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(212, 247, 78, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '600',
  },
  deviceName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  standCard: {
    backgroundColor: '#1C1E22',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 24,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 146,
  },
  standHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  standTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 19,
  },
  standArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D4F74E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 52,
    marginTop: 12,
  },
  eqBar: {
    width: 4.5,
    borderRadius: 3,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 146,
  },
  summaryTitle: {
    color: '#111318',
    fontSize: 14,
    fontWeight: '800',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  summaryCol: {},
  summaryLbl: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '600',
  },
  summaryVal: {
    color: '#111318',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 1,
  },
  remainingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F4F5',
    borderRadius: 12,
    padding: 8,
    marginTop: 10,
  },
  remainingLbl: {
    color: '#71717A',
    fontSize: 9,
    fontWeight: '600',
  },
  remainingVal: {
    color: '#111318',
    fontSize: 12,
    fontWeight: '800',
  },
  aiStripCard: {
    backgroundColor: '#1D1F22',
    borderRadius: 24,
    padding: 14,
    marginTop: 12,
    gap: 10,
  },
  aiStripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  aiStripTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  aiStripLink: {
    color: '#D4F74E',
    fontSize: 12,
    fontWeight: '700',
  },
  aiQuickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  aiQuickBtn: {
    flex: 1,
    backgroundColor: '#121315',
    borderRadius: 16,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 5,
  },
  aiQuickIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#D4F74E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiQuickLabel: {
    color: '#E5E7EB',
    fontSize: 11,
    fontWeight: '700',
  },
});

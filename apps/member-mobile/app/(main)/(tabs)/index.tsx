/**
 * GymDeck Member Mobile - Redesigned Personal Fitness Command Centre (Home Tab)
 * Integrates the unmodified 3D Z-Anatomy human model prominently alongside
 * adaptive daily fitness status, AI nutrition, training discovery, body progress,
 * weekly activity, conditional GymDeck Connect, and verified marketplace preview.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react-native';
import { M_COLORS } from '../../../src/theme/memberTheme';

import {
  useBodyMeasurements,
  useMemberDashboard,
  useMilestones,
  useNetworkStatus,
  useWeightHistory,
  useWorkoutHistory,
  useWorkouts,
} from '../../../src/hooks';
import { useAuthStore } from '../../../src/store';
import { useNutritionStore } from '../../../src/store/nutritionStore';
import { FastAppStorage } from '../../../src/services/storage/FastAppStorage';
import { getTodayMealTotals } from '../../../src/services/offlineFoodAi';
import { StepsyService } from '../../../src/services/stepsyService';
import { OpenGymEngine, type OpenGymRoutine } from '../../../src/services/opengym/openGymEngine';
import { EXERCISE_DATABASE } from '../../../src/services/ai/exerciseDbService';
import {
  TransformationMediaService,
  type TransformationMediaRecord,
} from '../../../src/services/media/TransformationMediaService';
import { memberShopService } from '../../../src/services/api/memberShopService';
import {
  BodyProgressSection,
  DailyFitnessOverview,
  GymConnectSection,
  HomeHeader,
  NutritionHomeSection,
  ShopPreviewSection,
  WeeklyActivitySection,
  WorkoutDiscoverySection,
  type AdaptivePrimaryAction,
  type DailyActivityBar,
} from '../../../src/components/home';

type HomeSectionKey =
  | 'training'
  | 'nutrition'
  | 'progress'
  | 'activity'
  | 'gym'
  | 'shop';

const DISMISS_GYM_CONNECT_KEY = 'gymdeck_dismiss_gym_connect_v1';
const ONBOARDING_PROFILE_KEY = 'member_onboarding_profile_v1';

export default function MemberDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const { user, activeGymId, isOnboarded } = useAuthStore();
  const network = useNetworkStatus();
  const isOffline = !network.isConnected;
  const {
    data: dashboard,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useMemberDashboard();
  const { data: workouts } = useWorkouts();
  const { data: workoutHistory } = useWorkoutHistory();
  const { data: weightHistory } = useWeightHistory();
  const { data: bodyMeasurements } = useBodyMeasurements();
  const { data: milestones } = useMilestones();

  const {
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    getDailySummary,
  } = useNutritionStore();

  const {
    data: shopPreview,
    isLoading: isShopLoading,
    refetch: refetchShop,
  } = useQuery({
    queryKey: ['member', 'shop', 'home-preview'],
    queryFn: () =>
      memberShopService.listStorefront({
        scope: 'ALL',
        sort: 'RELEVANCE',
        limit: 6,
      }),
    staleTime: 1000 * 60 * 5,
    enabled: !isOffline,
  });

  const [stepsCount, setStepsCount] = useState(() => StepsyService.getTodayEntry().steps);
  const [offlineMealTotals, setOfflineMealTotals] = useState(() => getTodayMealTotals());
  const [openGymState, setOpenGymState] = useState(() => OpenGymEngine.getState());
  const [transformPhotos, setTransformPhotos] = useState<TransformationMediaRecord[]>(() =>
    TransformationMediaService.listPhotos(),
  );
  const [gymBannerDismissed, setGymBannerDismissed] = useState<boolean>(
    () => FastAppStorage.getBoolean(DISMISS_GYM_CONNECT_KEY) ?? false,
  );

  useFocusEffect(
    useCallback(() => {
      setOfflineMealTotals(getTodayMealTotals());
      setOpenGymState(OpenGymEngine.getState());
      setTransformPhotos(TransformationMediaService.listPhotos());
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

  const onboardingProfile = useMemo(() => {
    const raw = FastAppStorage.getString(ONBOARDING_PROFILE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as { heightCm?: number; weightKg?: number };
    } catch {
      return null;
    }
  }, []);

  const firstName = useMemo(() => {
    const full = dashboard?.member?.fullName || user?.fullName;
    if (!full) return null;
    return full.trim().split(/\s+/)[0] || null;
  }, [dashboard?.member?.fullName, user?.fullName]);

  const isConnectedToGym = Boolean(
    activeGymId || user?.gymId || dashboard?.gym?.id,
  );

  // Consolidate nutrition from MMKV store + offline food diary
  const nutritionSummary = useMemo(() => {
    const storeSummary = getDailySummary();
    const calories = Math.max(storeSummary.consumedCalories, offlineMealTotals.calories);
    const protein = Math.max(storeSummary.consumedProtein, Math.round(offlineMealTotals.proteinG));
    const carbs = Math.max(storeSummary.consumedCarbs, Math.round(offlineMealTotals.carbsG));
    const fat = Math.max(storeSummary.consumedFat, Math.round(offlineMealTotals.fatG));
    return {
      calories,
      protein,
      carbs,
      fat,
      mealsCount: storeSummary.meals.length + offlineMealTotals.count,
    };
  }, [getDailySummary, offlineMealTotals]);

  const activeOpenGymRoutine: OpenGymRoutine | null = useMemo(() => {
    const draftRaw = FastAppStorage.getString('opengym_active_draft_v1');
    if (!draftRaw) return null;
    try {
      const draft = JSON.parse(draftRaw);
      if (!draft?.routineId) return null;
      return (
        openGymState.routines.find((r) => r.id === draft.routineId) || null
      );
    } catch {
      return null;
    }
  }, [openGymState]);

  const todayWorkout = dashboard?.todayWorkout || workouts?.[0];

  const workoutsCompletedToday = useMemo(() => {
    const todayKey = new Date().toISOString().split('T')[0];
    const apiToday = (workoutHistory || []).filter((w) =>
      w.date?.startsWith(todayKey),
    ).length;
    const localToday = (openGymState.history || []).filter((l) =>
      l.startedAt?.startsWith(todayKey),
    ).length;
    return apiToday + localToday;
  }, [workoutHistory, openGymState.history]);

  // Adaptive Primary Action & Contextual Greeting Subtitle
  const primaryAction: AdaptivePrimaryAction = useMemo(() => {
    if (!isOnboarded) {
      return {
        label: 'Complete Fitness Setup',
        contextTitle: 'Finish your fitness profile',
        contextSubtitle:
          'Add your basic metrics so workouts and nutrition targets adapt to you.',
        onPress: () => router.push('/(onboarding)/setup' as any),
      };
    }
    if (activeOpenGymRoutine) {
      return {
        label: 'Continue Workout',
        contextTitle: `${activeOpenGymRoutine.name} in progress`,
        contextSubtitle: 'Pick up right where you left off in your current session.',
        onPress: () => router.push('/details/opengym-session' as any),
      };
    }
    if (todayWorkout) {
      return {
        label: 'Start Workout',
        contextTitle: todayWorkout.title,
        contextSubtitle: `${todayWorkout.exerciseCount} exercises · ~${todayWorkout.estimatedMinutes} min scheduled today`,
        onPress: () =>
          router.push({
            pathname: '/details/workout-session' as any,
            params: { workoutId: todayWorkout.id },
          }),
      };
    }
    if (workoutsCompletedToday > 0) {
      return {
        label: 'Explore Recovery',
        contextTitle: 'Session complete for today',
        contextSubtitle: 'Review muscle recovery or log a high-protein meal.',
        onPress: () => router.push('/details/gymmane-bodymap' as any),
      };
    }
    return {
      label: 'Create Workout Plan',
      contextTitle: 'Ready to make progress today?',
      contextSubtitle:
        'Build a custom routine or tap any muscle below to explore exercises.',
      onPress: () => router.push('/details/opengym-planner' as any),
    };
  }, [
    isOnboarded,
    activeOpenGymRoutine,
    todayWorkout,
    workoutsCompletedToday,
    router,
  ]);

  // Weekly 7-day activity computed strictly from real workoutHistory + OpenGym logs
  const weeklyActivity = useMemo(() => {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = new Date();
    const bars: DailyActivityBar[] = [];
    let totalSessions = 0;
    let totalMinutes = 0;

    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const isoPrefix = d.toISOString().split('T')[0];

      const apiItems = (workoutHistory || []).filter((w) =>
        w.date?.startsWith(isoPrefix),
      );
      const localItems = (openGymState.history || []).filter((l) =>
        l.startedAt?.startsWith(isoPrefix),
      );

      const mins =
        apiItems.reduce((sum, w) => sum + (w.durationMinutes || 0), 0) +
        localItems.reduce((sum, l) => sum + Math.round((l.durationSec || 0) / 60), 0);

      totalSessions += apiItems.length + localItems.length;
      totalMinutes += mins;

      bars.push({
        dayLabel: dayNames[d.getDay()],
        minutes: mins,
        isToday: offset === 0,
      });
    }

    return {
      bars,
      totalSessions,
      totalMinutes,
      streak: dashboard?.attendanceSummary?.currentStreak ?? 0,
    };
  }, [workoutHistory, openGymState.history, dashboard?.attendanceSummary?.currentStreak]);

  // Adaptive Recommended Exercises (tailored to gym access & home/bodyweight preference)
  const { recommendedExercises, recommendationContext } = useMemo(() => {
    if (!isConnectedToGym && !todayWorkout) {
      const homeSet = EXERCISE_DATABASE.filter(
        (ex) => ex.equipment === 'Bodyweight' || ex.equipment === 'Dumbbells',
      ).slice(0, 6);
      return {
        recommendedExercises: homeSet,
        recommendationContext: 'Home & bodyweight friendly',
      };
    }
    return {
      recommendedExercises: EXERCISE_DATABASE.slice(0, 6),
      recommendationContext: 'Matched to your training profile',
    };
  }, [isConnectedToGym, todayWorkout]);

  // Rule-based adaptive section ordering (Home leads directly with Progress Hero + Your Plan)
  const sectionOrder: HomeSectionKey[] = useMemo(() => {
    if (!isOnboarded) {
      return ['training', 'progress', 'nutrition', 'activity', 'gym', 'shop'];
    }
    if (isConnectedToGym) {
      return ['training', 'gym', 'nutrition', 'progress', 'activity', 'shop'];
    }
    const trackingNutritionOrWeight =
      nutritionSummary.mealsCount > 0 || (weightHistory?.length ?? 0) > 0;
    if (trackingNutritionOrWeight && !todayWorkout) {
      return ['nutrition', 'training', 'progress', 'activity', 'gym', 'shop'];
    }
    return ['training', 'nutrition', 'progress', 'activity', 'gym', 'shop'];
  }, [isOnboarded, isConnectedToGym, nutritionSummary.mealsCount, weightHistory?.length, todayWorkout]);

  const latestWeight = weightHistory && weightHistory.length > 0 ? weightHistory[0] : null;
  const latestMeasurement =
    bodyMeasurements && bodyMeasurements.length > 0 ? bodyMeasurements[0] : null;
  const latestMilestone = milestones && milestones.length > 0 ? milestones[0] : null;
  const heightCm = onboardingProfile?.heightCm ?? null;

  const contentWidth = Math.min(width, 480);

  const handleRefreshAll = useCallback(() => {
    refetch();
    if (!isOffline) refetchShop();
  }, [refetch, refetchShop, isOffline]);

  if (isLoading && !dashboard && !user) {
    return (
      <View style={[styles.root, styles.centerState]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
        <Text style={styles.loadingText}>Loading your fitness dashboard...</Text>
      </View>
    );
  }

  const renderSection = (key: HomeSectionKey) => {
    switch (key) {
      case 'nutrition':
        return (
          <NutritionHomeSection
            key="nutrition"
            caloriesConsumed={nutritionSummary.calories}
            calorieTarget={targetCalories}
            proteinG={nutritionSummary.protein}
            proteinTargetG={targetProtein}
            carbsG={nutritionSummary.carbs}
            carbsTargetG={targetCarbs}
            fatG={nutritionSummary.fat}
            fatTargetG={targetFat}
            mealsLoggedCount={nutritionSummary.mealsCount}
            onScanMeal={() => router.push('/details/meal-tracker' as any)}
            onVoiceLog={() => router.push('/details/meal-tracker' as any)}
            onManualSearch={() => router.push('/details/meal-tracker' as any)}
            onOpenFoodDiary={() => router.push('/details/meal-tracker' as any)}
            onOpenDietPlan={() => router.push('/details/diet-planner' as any)}
          />
        );
      case 'training':
        return (
          <WorkoutDiscoverySection
            key="training"
            activeOpenGymRoutine={activeOpenGymRoutine}
            todayWorkout={todayWorkout}
            allWorkouts={workouts}
            openGymRoutines={openGymState.routines}
            recommendedExercises={recommendedExercises}
            recommendationContext={recommendationContext}
            onContinueActiveWorkout={() => router.push('/details/opengym-session' as any)}
            onStartTodayWorkout={(workout) =>
              router.push({
                pathname: '/details/workout-session' as any,
                params: { workoutId: workout.id },
              })
            }
            onStartOpenGymRoutine={(routine) =>
              router.push({
                pathname: '/details/opengym-session' as any,
                params: { routineId: routine.id },
              })
            }
            onBuildWorkoutPlan={() => router.push('/details/opengym-planner' as any)}
            onOpenExerciseDetail={(ex) =>
              router.push({
                pathname: '/details/exercise-detail' as any,
                params: { id: ex.id },
              })
            }
            onOpenExerciseLibrary={() => router.push('/details/exercise-library' as any)}
          />
        );
      case 'progress':
        return (
          <BodyProgressSection
            key="progress"
            latestWeight={latestWeight}
            heightCm={heightCm}
            latestMeasurement={latestMeasurement}
            transformationPhotos={transformPhotos}
            onOpenBodyAnalytics={() => router.push('/details/progress' as any)}
            onOpenTransformation={() => router.push('/details/transformation' as any)}
          />
        );
      case 'activity':
        return (
          <WeeklyActivitySection
            key="activity"
            weeklyBars={weeklyActivity.bars}
            totalSessions={weeklyActivity.totalSessions}
            totalMinutes={weeklyActivity.totalMinutes}
            currentStreak={weeklyActivity.streak}
            latestMilestone={latestMilestone}
            onOpenAnalytics={() => router.push('/details/opengym-analytics' as any)}
          />
        );
      case 'gym':
        return (
          <GymConnectSection
            key="gym"
            isConnectedToGym={isConnectedToGym}
            isDismissed={gymBannerDismissed}
            gym={dashboard?.gym}
            membership={dashboard?.membership}
            attendance={dashboard?.attendanceSummary}
            dues={dashboard?.outstandingDues}
            isLoadingGymData={isLoading}
            isOffline={isOffline}
            onConnectGym={() => router.push('/(onboarding)/gym-linking' as any)}
            onDismiss={() => {
              FastAppStorage.setBoolean(DISMISS_GYM_CONNECT_KEY, true);
              setGymBannerDismissed(true);
            }}
            onOpenCheckIn={() => router.push('/(main)/(tabs)/check-in' as any)}
            onOpenMembership={() => router.push('/(main)/(tabs)/membership' as any)}
            onOpenPayments={() => router.push('/details/gym-payments' as any)}
            onOpenAnnouncements={() => router.push('/details/notifications' as any)}
          />
        );
      case 'shop':
        return (
          <ShopPreviewSection
            key="shop"
            products={shopPreview?.items || []}
            isLoading={isShopLoading}
            isOffline={isOffline}
            onOpenShop={() => router.push('/(main)/(tabs)/shop' as any)}
          />
        );
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefreshAll}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        <View style={[styles.centeredColumn, { maxWidth: contentWidth }]}>
          {/* Section 01: Personalized Header */}
          <HomeHeader
            firstName={firstName}
            avatarUrl={dashboard?.member?.avatarUrl || user?.avatarUrl}
            unreadNotifications={dashboard?.unreadNotificationCount ?? 0}
            isOffline={isOffline}
            subtitle={
              isConnectedToGym && dashboard?.gym?.name
                ? `${dashboard.gym.name} · Ready to train`
                : 'Ready to make progress today?'
            }
            topInset={insets.top}
            onPressNotifications={() => router.push('/details/notifications' as any)}
            onPressProfile={() => router.push('/(main)/(tabs)/profile' as any)}
          />

          {/* Non-blocking sync/error banner if remote dashboard failed */}
          {isError && !isOffline && (
            <TouchableOpacity
              style={styles.errorBanner}
              onPress={() => refetch()}
              activeOpacity={0.85}
            >
              <AlertCircle size={15} color={M_COLORS.coralHot} />
              <Text style={styles.errorBannerText}>
                Could not sync latest server data. Tap to retry.
              </Text>
              <RefreshCw size={13} color={M_COLORS.coralHot} />
            </TouchableOpacity>
          )}

          {/* Section 02: Daily Fitness Overview */}
          <DailyFitnessOverview
            stepsCount={stepsCount}
            caloriesConsumed={nutritionSummary.calories}
            calorieTarget={targetCalories}
            workoutsCompletedToday={workoutsCompletedToday}
            primaryAction={primaryAction}
            onPressSteps={() => router.push('/details/steps-tracker' as any)}
            onPressNutrition={() => router.push('/details/meal-tracker' as any)}
          />

          {/* Adaptive Sections 04 - 10 */}
          {sectionOrder.map(renderSection)}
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
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: M_COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 28,
    alignItems: 'center',
  },
  centeredColumn: {
    width: '100%',
  },
  errorBanner: {
    marginHorizontal: 18,
    marginBottom: 10,
    backgroundColor: M_COLORS.coralSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(244, 81, 30, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: M_COLORS.coralHot,
  },
});

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import {
  Dumbbell,
  ChevronRight,
  BookOpen,
  Play,
  Plus,
} from 'lucide-react-native';
import type { WorkoutRoutine } from '../../types';
import type { ExerciseDbItem } from '../../services/ai/types';
import type { OpenGymRoutine } from '../../services/opengym/openGymEngine';
import { getTutorialFrames } from '../../services/ai/tutorialFrames';
import { GradientPanel, MemberFilterChips } from '../common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII, M_SHADOW } from '../../theme/memberTheme';

const LOWER_THUMB = getTutorialFrames('barbell_squat')?.[1] || getTutorialFrames('goblet_squat')?.[1];
const UPPER_THUMB =
  getTutorialFrames('dumbbell_bench_press')?.[1] ||
  getTutorialFrames('bent_over_barbell_row')?.[1];
const FULL_THUMB = getTutorialFrames('barbell_deadlift')?.[1] || LOWER_THUMB;

interface PlanCardItem {
  id: string;
  title: string;
  minutes: number;
  category: string;
  exerciseCount: number;
  musclesSummary: string;
  split: 'Lower body' | 'Upper body' | 'Full body';
  thumb: any;
  isLiveResume?: boolean;
  onPress: () => void;
}

interface WorkoutDiscoverySectionProps {
  activeOpenGymRoutine: OpenGymRoutine | null;
  todayWorkout?: WorkoutRoutine;
  allWorkouts?: WorkoutRoutine[];
  openGymRoutines?: OpenGymRoutine[];
  recommendedExercises: ExerciseDbItem[];
  recommendationContext: string;
  onContinueActiveWorkout: () => void;
  onStartTodayWorkout: (workout: WorkoutRoutine) => void;
  onStartOpenGymRoutine?: (routine: OpenGymRoutine) => void;
  onBuildWorkoutPlan: () => void;
  onOpenExerciseDetail: (ex: ExerciseDbItem) => void;
  onOpenExerciseLibrary: () => void;
}

const PLAN_FILTERS = ['All workouts', 'Lower body', 'Upper body', 'Full body'] as const;

function classifySplit(title: string): 'Lower body' | 'Upper body' | 'Full body' {
  const lower = title.toLowerCase();
  if (/leg|lower|squat|quad|ham|glute|calf/.test(lower)) return 'Lower body';
  if (/upper|chest|push|pull|back|arm|shoulder|bicep|tricep/.test(lower)) return 'Upper body';
  return 'Full body';
}

export const WorkoutDiscoverySection = React.memo(function WorkoutDiscoverySection({
  activeOpenGymRoutine,
  todayWorkout,
  allWorkouts,
  openGymRoutines,
  recommendedExercises,
  recommendationContext,
  onContinueActiveWorkout,
  onStartTodayWorkout,
  onStartOpenGymRoutine,
  onBuildWorkoutPlan,
  onOpenExerciseDetail,
  onOpenExerciseLibrary,
}: WorkoutDiscoverySectionProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>('All workouts');

  const planCards = useMemo<PlanCardItem[]>(() => {
    const cards: PlanCardItem[] = [];
    const seenIds = new Set<string>();

    if (activeOpenGymRoutine) {
      const split = classifySplit(activeOpenGymRoutine.name);
      cards.push({
        id: `active_${activeOpenGymRoutine.id}`,
        title: activeOpenGymRoutine.name,
        minutes: Math.max(15, activeOpenGymRoutine.exercises.length * 6),
        category: 'In Progress',
        exerciseCount: activeOpenGymRoutine.exercises.length,
        musclesSummary: `${split} · Resume active set`,
        split,
        thumb: split === 'Lower body' ? LOWER_THUMB : split === 'Upper body' ? UPPER_THUMB : FULL_THUMB,
        isLiveResume: true,
        onPress: onContinueActiveWorkout,
      });
      seenIds.add(activeOpenGymRoutine.id);
    }

    const combinedWorkouts = [
      ...(todayWorkout ? [todayWorkout] : []),
      ...(allWorkouts || []),
    ];
    for (const w of combinedWorkouts) {
      if (!w || seenIds.has(w.id)) continue;
      seenIds.add(w.id);
      const split = classifySplit(w.title);
      cards.push({
        id: w.id,
        title: w.title,
        minutes: w.estimatedMinutes || 30,
        category: split === 'Lower body' ? 'Strength' : split === 'Upper body' ? 'Hypertrophy' : 'Cardio',
        exerciseCount: w.exerciseCount || 5,
        musclesSummary:
          split === 'Lower body'
            ? 'Glutes / Squats / Hamstrings'
            : split === 'Upper body'
              ? 'Chest / Back / Shoulders'
              : 'Full Body Conditioning',
        split,
        thumb: split === 'Lower body' ? LOWER_THUMB : split === 'Upper body' ? UPPER_THUMB : FULL_THUMB,
        onPress: () => onStartTodayWorkout(w),
      });
    }

    for (const r of openGymRoutines || []) {
      if (seenIds.has(r.id)) continue;
      seenIds.add(r.id);
      const split = classifySplit(r.name);
      cards.push({
        id: r.id,
        title: r.name,
        minutes: Math.max(20, r.exercises.length * 7),
        category: 'Custom',
        exerciseCount: r.exercises.length,
        musclesSummary:
          split === 'Lower body'
            ? 'Glutes / Squats / Hamstrings'
            : split === 'Upper body'
              ? 'Chest / Back / Shoulders'
              : 'Full Body Routine',
        split,
        thumb: split === 'Lower body' ? LOWER_THUMB : split === 'Upper body' ? UPPER_THUMB : FULL_THUMB,
        onPress: () => (onStartOpenGymRoutine ? onStartOpenGymRoutine(r) : onBuildWorkoutPlan()),
      });
    }

    return cards;
  }, [
    activeOpenGymRoutine,
    todayWorkout,
    allWorkouts,
    openGymRoutines,
    onContinueActiveWorkout,
    onStartTodayWorkout,
    onStartOpenGymRoutine,
    onBuildWorkoutPlan,
  ]);

  const filteredPlanCards = useMemo(() => {
    if (selectedFilter === 'All workouts') return planCards.slice(0, 4);
    return planCards.filter((c) => c.split === selectedFilter).slice(0, 4);
  }, [planCards, selectedFilter]);

  const visibleExercises = useMemo(() => {
    if (selectedFilter === 'All workouts') return recommendedExercises;
    if (selectedFilter === 'Lower body') {
      return recommendedExercises.filter((e) =>
        ['Quadriceps', 'Hamstrings', 'Glutes', 'Calves'].includes(e.bodyPart),
      );
    }
    if (selectedFilter === 'Upper body') {
      return recommendedExercises.filter((e) =>
        ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms'].includes(e.bodyPart),
      );
    }
    return recommendedExercises;
  }, [recommendedExercises, selectedFilter]);

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Your plan</Text>
        <TouchableOpacity
          style={styles.libraryBadge}
          onPress={onOpenExerciseLibrary}
          activeOpacity={0.82}
        >
          <BookOpen size={13} color={M_COLORS.darkInk} strokeWidth={2.2} />
          <Text style={styles.libraryBadgeText}>1,000+ Library</Text>
        </TouchableOpacity>
      </View>

      {/* Reference Horizontal Filter Pills */}
      <View style={styles.filterWrap}>
        <MemberFilterChips
          items={PLAN_FILTERS}
          selected={selectedFilter}
          onSelect={setSelectedFilter}
          accent="white"
        />
      </View>

      {/* Soft Lavender Gradient Workout Plan Cards (Reference Center Phone Stack) */}
      {filteredPlanCards.length > 0 ? (
        <View style={styles.planStack}>
          {filteredPlanCards.map((card, idx) => (
            <TouchableOpacity
              key={card.id}
              onPress={card.onPress}
              activeOpacity={0.88}
            >
              <GradientPanel
                colors={
                  idx % 2 === 0
                    ? [M_COLORS.lavender, M_COLORS.lavenderEnd]
                    : [M_COLORS.lavenderPink, M_COLORS.lavenderEnd]
                }
                borderRadius={M_RADII.xl}
                style={styles.planGradientCard}
              >
                <View style={styles.planTopRow}>
                  <Text style={styles.featuredTitleDark} numberOfLines={2}>
                    {card.title}
                  </Text>
                  <View style={styles.whiteTimeCircle}>
                    {card.isLiveResume ? (
                      <Play
                        size={17}
                        color={M_COLORS.darkInk}
                        fill={M_COLORS.darkInk}
                        style={{ marginLeft: 2 }}
                      />
                    ) : (
                      <>
                        <Text style={[styles.whiteTimeVal, M_FONT.tabular]}>{card.minutes}</Text>
                        <Text style={styles.whiteTimeUnit}>mins</Text>
                      </>
                    )}
                  </View>
                </View>

                <View style={styles.planBodyRow}>
                  {card.thumb ? (
                    <Image
                      source={card.thumb}
                      style={styles.planThumbImg}
                      resizeMode="contain"
                    />
                  ) : (
                    <View style={styles.planThumbFallback}>
                      <Dumbbell size={26} color={M_COLORS.darkInk} strokeWidth={2} />
                    </View>
                  )}

                  <View style={styles.planMetaRight}>
                    <View style={styles.planBadgeRow}>
                      <View style={styles.darkCategoryPill}>
                        <Text style={styles.darkCategoryText}>{card.category}</Text>
                      </View>
                      <Text style={styles.exerciseCountText}>
                        {card.exerciseCount} exercises
                      </Text>
                    </View>
                    <Text style={styles.musclesSummaryText} numberOfLines={2}>
                      {card.musclesSummary}
                    </Text>
                  </View>
                </View>
              </GradientPanel>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View style={styles.emptyWorkoutCard}>
          <Text style={styles.emptyTitle}>
            {selectedFilter === 'All workouts'
              ? "You don't have a workout scheduled yet."
              : `No ${selectedFilter.toLowerCase()} routines saved yet.`}
          </Text>
          <Text style={styles.emptySub}>
            Create a custom split or pick a starter program tailored to your equipment.
          </Text>
          <TouchableOpacity
            style={styles.buildBtn}
            onPress={onBuildWorkoutPlan}
            activeOpacity={0.84}
          >
            <Plus size={14} color={M_COLORS.darkInk} strokeWidth={2.5} />
            <Text style={styles.buildBtnText}>Build a workout plan</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Recommended Exercises Horizontal Strip */}
      <View style={styles.recHeader}>
        <Text style={styles.recTitle}>Recommended Exercises</Text>
        <Text style={styles.recContext}>{recommendationContext}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.recScroll}
      >
        {(visibleExercises.length > 0 ? visibleExercises : recommendedExercises).map((ex) => (
          <TouchableOpacity
            key={ex.id}
            style={styles.exCard}
            onPress={() => onOpenExerciseDetail(ex)}
            activeOpacity={0.84}
          >
            <View style={styles.exTopRow}>
              <View style={styles.exBodyPartPill}>
                <Text style={styles.exBodyPart}>{ex.bodyPart}</Text>
              </View>
              <View style={styles.exPlayBadge}>
                <Play size={10} color={M_COLORS.darkInk} fill={M_COLORS.darkInk} />
              </View>
            </View>
            <Text style={styles.exName} numberOfLines={2}>
              {ex.name}
            </Text>
            <Text style={styles.exMeta} numberOfLines={1}>
              {ex.targetMuscle} · {ex.defaultSetsReps}
            </Text>
            <View style={styles.exFooter}>
              <Text style={styles.exEquipTag}>{ex.equipment}</Text>
              <View style={styles.exDetailsRow}>
                <Text style={styles.exDetailsLink}>View Form</Text>
                <ChevronRight size={13} color={M_COLORS.lavenderInk} strokeWidth={2.4} />
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Exercise Library Entry Banner */}
      <TouchableOpacity
        style={styles.libraryBanner}
        onPress={onOpenExerciseLibrary}
        activeOpacity={0.85}
      >
        <View style={styles.libraryBannerLeft}>
          <View style={styles.libraryIconCircle}>
            <Dumbbell size={18} color={M_COLORS.darkInk} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.libraryBannerTitle}>Browse Full Exercise Library</Text>
            <Text style={styles.libraryBannerSub}>
              Search movements, instructions & voice cues
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color={M_COLORS.textSecondary} strokeWidth={2} />
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 22,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.5,
  },
  libraryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
  },
  libraryBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  filterWrap: {
    marginBottom: 12,
  },
  planStack: {
    gap: 12,
  },
  planGradientCard: {
    padding: 16,
    minHeight: 148,
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  featuredTitleDark: {
    flex: 1,
    fontSize: 19,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    letterSpacing: -0.4,
    paddingTop: 4,
  },
  whiteTimeCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: M_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteTimeVal: {
    fontSize: 15,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    lineHeight: 17,
  },
  whiteTimeUnit: {
    fontSize: 10,
    fontWeight: '700',
    color: M_COLORS.textSecondary,
    lineHeight: 11,
  },
  planBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 12,
  },
  planThumbImg: {
    width: 96,
    height: 82,
  },
  planThumbFallback: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planMetaRight: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  planBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  darkCategoryPill: {
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  darkCategoryText: {
    fontSize: 11,
    fontWeight: '800',
    color: M_COLORS.white,
  },
  exerciseCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: M_COLORS.darkInk,
  },
  musclesSummaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: M_COLORS.darkInk,
    textAlign: 'right',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyWorkoutCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    ...M_SHADOW.card,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptySub: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  buildBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: M_COLORS.lime,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: M_RADII.pill,
  },
  buildBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  recHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  recTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  recContext: {
    fontSize: 11.5,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  recScroll: {
    gap: 10,
  },
  exCard: {
    width: 210,
    backgroundColor: M_COLORS.surface,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  exTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  exBodyPartPill: {
    backgroundColor: M_COLORS.lavenderSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: M_RADII.pill,
  },
  exBodyPart: {
    fontSize: 10,
    fontWeight: '800',
    color: M_COLORS.lavenderInk,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  exPlayBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: M_COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: M_COLORS.text,
    lineHeight: 19,
  },
  exMeta: {
    fontSize: 11.5,
    color: M_COLORS.textSecondary,
    marginTop: 5,
  },
  exFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  exEquipTag: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  exDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  exDetailsLink: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.lavenderInk,
  },
  libraryBanner: {
    marginTop: 12,
    backgroundColor: M_COLORS.surface,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...M_SHADOW.card,
  },
  libraryBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  libraryIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: M_COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  libraryBannerSub: {
    fontSize: 12,
    color: M_COLORS.textSecondary,
    marginTop: 1,
  },
});

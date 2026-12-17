/**
 * GymDeck Member Mobile — Live Workout Session Tracker Screen
 * Exact Light Theme "Your Workout" Hero + Curved White Drawer Sheet (Phone 3 Reference)
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Dumbbell,
  CheckCircle2,
  Circle,
  ChevronLeft,
  Pause,
  Play,
  Check,
} from 'lucide-react-native';
import { useCompleteWorkoutSession } from '../../src/hooks';
import { ExerciseTutorialPlayer } from '../../src/components/ai/ExerciseTutorialPlayer';
import { WorkoutSession } from '../../src/types';
import { M_COLORS, M_FONT, M_RADII, M_SHADOW } from '../../src/theme/memberTheme';

const INITIAL_SESSION_DATA: WorkoutSession = {
  id: 'sess_live_101',
  routineId: 'wk_chest_hypertrophy',
  routineTitle: 'Chest & Triceps Hypertrophy',
  startTime: new Date().toISOString(),
  status: 'IN_PROGRESS',
  loggedExercises: [
    {
      exerciseId: 'ex_1',
      exerciseName: 'Incline Barbell Bench Press',
      targetMuscle: 'Upper Chest',
      sets: [
        { setNumber: 1, reps: 10, weightKg: 60, isCompleted: true },
        { setNumber: 2, reps: 10, weightKg: 65, isCompleted: true },
        { setNumber: 3, reps: 8, weightKg: 70, isCompleted: false },
        { setNumber: 4, reps: 8, weightKg: 70, isCompleted: false },
      ],
    },
    {
      exerciseId: 'ex_2',
      exerciseName: 'Flat Dumbbell Press',
      targetMuscle: 'Mid Chest',
      sets: [
        { setNumber: 1, reps: 12, weightKg: 26, isCompleted: false },
        { setNumber: 2, reps: 10, weightKg: 28, isCompleted: false },
        { setNumber: 3, reps: 10, weightKg: 28, isCompleted: false },
      ],
    },
    {
      exerciseId: 'ex_3',
      exerciseName: 'Cable Chest Flyes',
      targetMuscle: 'Lower & Inner Chest',
      sets: [
        { setNumber: 1, reps: 15, weightKg: 14, isCompleted: false },
        { setNumber: 2, reps: 15, weightKg: 14, isCompleted: false },
        { setNumber: 3, reps: 12, weightKg: 16, isCompleted: false },
      ],
    },
  ],
};

export default function WorkoutSessionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const completeMutation = useCompleteWorkoutSession();

  const [session, setSession] = useState<WorkoutSession>(INITIAL_SESSION_DATA);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [restSeconds, setRestSeconds] = useState(90);
  const [isPaused, setIsPaused] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
      setRestSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const toggleSetComplete = (exIdx: number, setIdx: number) => {
    const targetWasDone = session.loggedExercises[exIdx]?.sets[setIdx]?.isCompleted;
    setSession((prev) => ({
      ...prev,
      loggedExercises: prev.loggedExercises.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) =>
                j !== setIdx ? s : { ...s, isCompleted: !s.isCompleted },
              ),
            },
      ),
    }));
    if (!targetWasDone) {
      setRestSeconds(90);
    }
  };

  const updateSetWeight = (exIdx: number, setIdx: number, val: string) => {
    const num = parseFloat(val) || 0;
    setSession((prev) => ({
      ...prev,
      loggedExercises: prev.loggedExercises.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) =>
                j !== setIdx ? s : { ...s, weightKg: num },
              ),
            },
      ),
    }));
  };

  const updateSetReps = (exIdx: number, setIdx: number, val: string) => {
    const num = parseInt(val, 10) || 0;
    setSession((prev) => ({
      ...prev,
      loggedExercises: prev.loggedExercises.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) =>
                j !== setIdx ? s : { ...s, reps: num },
              ),
            },
      ),
    }));
  };

  const handleFinishWorkout = () => {
    Alert.alert(
      'Finish Workout',
      'Are you sure you want to log and complete this workout session?',
      [
        { text: 'Keep Training', style: 'cancel' },
        {
          text: 'Finish & Save',
          style: 'default',
          onPress: async () => {
            setIsFinishing(true);
            const duration = Math.max(1, Math.round(secondsElapsed / 60));
            try {
              await completeMutation.mutateAsync({
                sessionId: session.id,
                durationMinutes: duration,
              });
              Alert.alert('Workout Logged', 'Your session data and volume have been saved.', [
                {
                  text: 'View History',
                  onPress: () => router.replace('/details/workout-history' as any),
                },
              ]);
            } catch {
              Alert.alert('Error', 'Failed to save workout session to server.');
            } finally {
              setIsFinishing(false);
            }
          },
        },
      ],
    );
  };

  const completedSets = session.loggedExercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.isCompleted).length,
    0,
  );
  const totalSets = session.loggedExercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const estimatedKcalBurned = Math.round(secondsElapsed * 0.14) + completedSets * 12;
  const activeBars = Math.max(
    1,
    Math.min(5, Math.round((completedSets / Math.max(totalSets, 1)) * 5)),
  );

  const activeExercise = useMemo(() => {
    return (
      session.loggedExercises.find((ex) => ex.sets.some((s) => !s.isCompleted)) ||
      session.loggedExercises[0]
    );
  }, [session.loggedExercises]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      {/* Top Exercise Hero Showcase (Reference Phone 3 "Your Workout") */}
      <View style={[styles.heroStage, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.topOverlayBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={20} color={M_COLORS.darkInk} strokeWidth={2.2} />
          </TouchableOpacity>

          <View style={styles.titleColumn}>
            <Text style={styles.heroHeading}>Your Workout</Text>
            <Text style={styles.routineSub} numberOfLines={1}>
              {session.routineTitle}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setIsPaused((p) => !p)}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel={isPaused ? 'Resume timer' : 'Pause timer'}
          >
            {isPaused ? (
              <Play size={18} color={M_COLORS.darkInk} fill={M_COLORS.darkInk} />
            ) : (
              <Pause size={18} color={M_COLORS.darkInk} fill={M_COLORS.darkInk} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleFinishWorkout}
            style={styles.finishHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel="Finish workout"
          >
            <Check size={14} color={M_COLORS.darkInk} strokeWidth={2.6} />
            <Text style={styles.finishHeaderText}>Done</Text>
          </TouchableOpacity>
        </View>

        {/* Form Demo Player + Top-Right Kcal HUD & Vertical Equalizer Pill */}
        <View style={styles.stageMediaRow}>
          <View style={styles.stagePlayerBox}>
            <ExerciseTutorialPlayer
              itemId={activeExercise?.exerciseName || 'Incline Barbell Bench Press'}
              height={170}
              label="Current Exercise Form"
            />
          </View>

          <View style={styles.rightHudCol}>
            <Text style={[styles.hudKcalVal, M_FONT.tabular]}>{estimatedKcalBurned}</Text>
            <Text style={styles.hudKcalLbl}>Kcal Burned</Text>

            <View style={styles.equalizerPill}>
              {[5, 4, 3, 2, 1].map((level) => (
                <View
                  key={level}
                  style={[
                    styles.eqBar,
                    {
                      backgroundColor:
                        level <= activeBars ? M_COLORS.lavenderActive : '#E5E8F0',
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* Bottom Curved Pure White Sheet Drawer */}
      <View style={styles.bottomDrawer}>
        <View style={styles.grabHandle} />

        {/* Reference 3-Column Metrics Strip: Elapsed | Primary Timer | Set */}
        <View style={styles.telemetryStrip}>
          <View style={styles.teleCell}>
            <Text style={styles.teleLbl}>Elapsed</Text>
            <Text style={[styles.teleVal, M_FONT.tabular]}>{formatTime(secondsElapsed)}</Text>
          </View>

          <View style={styles.teleDivider} />

          <View style={styles.teleCellCenter}>
            <Text style={[styles.teleHeroVal, M_FONT.tabular]}>
              {formatTime(restSeconds)}
            </Text>
          </View>

          <View style={styles.teleDivider} />

          <View style={styles.teleCell}>
            <Text style={styles.teleLbl}>Set</Text>
            <Text style={[styles.teleVal, M_FONT.tabular]}>
              {completedSets}/{totalSets}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 24, 34) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {session.loggedExercises.map((exercise, exIdx) => (
            <View key={exercise.exerciseId} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <View style={styles.exPill}>
                  <Dumbbell size={16} color={M_COLORS.darkInk} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exerciseName}>{exercise.exerciseName}</Text>
                  <Text style={styles.exerciseMuscle}>{exercise.targetMuscle}</Text>
                </View>
              </View>

              <View style={styles.tableHeaderRow}>
                <Text style={[styles.colHeader, { width: 42 }]}>SET</Text>
                <Text style={[styles.colHeader, { flex: 1 }]}>KG</Text>
                <Text style={[styles.colHeader, { flex: 1 }]}>REPS</Text>
                <Text style={[styles.colHeader, { width: 52, textAlign: 'center' }]}>DONE</Text>
              </View>

              {exercise.sets.map((set, setIdx) => (
                <View
                  key={set.setNumber}
                  style={[styles.setRow, set.isCompleted && styles.setRowDone]}
                >
                  <Text style={[styles.setNumberText, M_FONT.tabular]}>{set.setNumber}</Text>

                  <View style={styles.inputBox}>
                    <TextInput
                      style={[styles.inputText, M_FONT.tabular]}
                      keyboardType="numeric"
                      defaultValue={String(set.weightKg)}
                      onChangeText={(val) => updateSetWeight(exIdx, setIdx, val)}
                    />
                  </View>

                  <View style={[styles.inputBox, { marginLeft: 8 }]}>
                    <TextInput
                      style={[styles.inputText, M_FONT.tabular]}
                      keyboardType="numeric"
                      defaultValue={String(set.reps)}
                      onChangeText={(val) => updateSetReps(exIdx, setIdx, val)}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={() => toggleSetComplete(exIdx, setIdx)}
                    style={styles.checkButton}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: set.isCompleted }}
                  >
                    {set.isCompleted ? (
                      <CheckCircle2 size={24} color={M_COLORS.lavenderInk} />
                    ) : (
                      <Circle size={24} color={M_COLORS.textMuted} />
                    )}
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ))}

          <TouchableOpacity
            style={[styles.finishLargeBtn, isFinishing && { opacity: 0.65 }]}
            onPress={handleFinishWorkout}
            disabled={isFinishing}
            activeOpacity={0.85}
          >
            <Text style={styles.finishLargeText}>
              {isFinishing ? 'Saving Workout...' : 'Complete & Log Workout Session'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bgDeep,
  },
  heroStage: {
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  topOverlayBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: M_COLORS.white,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...M_SHADOW.card,
  },
  titleColumn: {
    flex: 1,
    paddingHorizontal: 4,
  },
  heroHeading: {
    fontSize: 19,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.4,
  },
  routineSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
    marginTop: 1,
  },
  finishHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.lime,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: M_RADII.pill,
  },
  finishHeaderText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  stageMediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stagePlayerBox: {
    flex: 1,
  },
  rightHudCol: {
    alignItems: 'center',
    width: 68,
  },
  hudKcalVal: {
    fontSize: 17,
    fontWeight: '900',
    color: M_COLORS.text,
  },
  hudKcalLbl: {
    fontSize: 9.5,
    fontWeight: '700',
    color: M_COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  equalizerPill: {
    width: 34,
    backgroundColor: M_COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingVertical: 8,
    paddingHorizontal: 7,
    gap: 5,
    ...M_SHADOW.card,
  },
  eqBar: {
    height: 6,
    borderRadius: 3,
    width: '100%',
  },
  bottomDrawer: {
    flex: 1,
    backgroundColor: M_COLORS.white,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderTopWidth: 1,
    borderColor: M_COLORS.border,
    paddingTop: 10,
    ...M_SHADOW.dock,
  },
  grabHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 10,
  },
  telemetryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  teleCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  teleCellCenter: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teleDivider: {
    width: 1,
    height: 28,
    backgroundColor: M_COLORS.border,
  },
  teleLbl: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.textSecondary,
  },
  teleVal: {
    fontSize: 16,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  teleHeroVal: {
    fontSize: 28,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    letterSpacing: -0.6,
  },
  scrollContent: {
    padding: 18,
    gap: 14,
  },
  exerciseCard: {
    backgroundColor: M_COLORS.bg,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    overflow: 'hidden',
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  exPill: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  exerciseMuscle: {
    fontSize: 12,
    fontWeight: '700',
    color: M_COLORS.lavenderInk,
    marginTop: 2,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: M_COLORS.border,
    backgroundColor: M_COLORS.white,
  },
  colHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: M_COLORS.textMuted,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: M_COLORS.white,
  },
  setRowDone: {
    backgroundColor: M_COLORS.limeSoft,
  },
  setNumberText: {
    width: 42,
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.textSecondary,
  },
  inputBox: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  inputText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: M_COLORS.text,
    textAlign: 'center',
  },
  checkButton: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishLargeBtn: {
    backgroundColor: M_COLORS.lime,
    borderRadius: M_RADII.pill,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  finishLargeText: {
    fontSize: 15,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
});

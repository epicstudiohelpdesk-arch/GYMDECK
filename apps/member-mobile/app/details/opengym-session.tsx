/**
 * GymDeck Member Mobile - openGym Guided Workout Session
 * Features: Auto-filled progression weights, Barbell Plate Math, RIR/RPE effort picker,
 * Rest Timer countdown, One-tap Backup Exercise Swap, PR detection & 2D/3D Form Player
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  Check,
  Plus,
  RefreshCw,
  Timer,
  Trophy,
  X,
  Dumbbell,
  Eye,
} from 'lucide-react-native';
import {
  OpenGymEngine,
  LoggedSetEntry,
  RIR_OPTIONS,
  estimate1RM,
  formatPlateText,
} from '../../src/services/opengym/openGymEngine';
import { EXERCISE_DATABASE } from '../../src/services/ai/exerciseDbService';
import { ExerciseTutorialPlayer } from '../../src/components/ai/ExerciseTutorialPlayer';
import { FastAppStorage } from '../../src/services/storage';
import { SyncOutbox } from '../../src/services/storage/syncOutbox';

import { M_COLORS, M_FONT, M_RADII, M_SHADOW } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

interface SessionExercise {
  exerciseId: string;
  exerciseName: string;
  bodyPart: string;
  equipment: string;
  restSec: number;
  progressionHint: string;
  best1RmBefore: number;
  instructions: string[];
  tips: string[];
  sets: LoggedSetEntry[];
}

export default function OpenGymSessionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { routineId } = useLocalSearchParams<{ routineId?: string }>();

  const [state] = useState(() => OpenGymEngine.getState());
  const activeGym = useMemo(() => OpenGymEngine.getActiveGym(state), [state]);

  const routine = useMemo(() => {
    if (routineId) {
      return state.routines.find((r) => r.id === routineId) ?? state.routines[0];
    }
    return OpenGymEngine.getNextRecommendedRoutine(state) ?? state.routines[0];
  }, [state, routineId]);

  const [exercises, setExercises] = useState<SessionExercise[]>(() => {
    const draftRaw = FastAppStorage.getString('opengym_active_draft_v1');
    if (draftRaw && routine) {
      try {
        const draft = JSON.parse(draftRaw);
        if (draft?.routineId === routine.id && Array.isArray(draft.exercises)) {
          return draft.exercises;
        }
      } catch {
        // Fall through to fresh session init
      }
    }
    if (!routine) return [];
    return routine.exercises.map((slot) => {
      const ex = EXERCISE_DATABASE.find((e) => e.id === slot.exerciseId);
      const prog = OpenGymEngine.getProgressionSuggestion(state, slot);
      const best1Rm = OpenGymEngine.getBest1RM(state, slot.exerciseId);
      const sets: LoggedSetEntry[] = Array.from({ length: slot.sets }, (_, i) => ({
        setNumber: i + 1,
        weight: prog.suggestedWeight,
        reps: slot.isTimed ? slot.targetSec ?? 45 : slot.targetReps,
        rir: 2,
        completed: false,
        isPr: false,
      }));
      return {
        exerciseId: slot.exerciseId,
        exerciseName: ex?.name ?? slot.exerciseId,
        bodyPart: ex?.bodyPart ?? 'Chest',
        equipment: ex?.equipment ?? 'Barbell',
        restSec: slot.restSec,
        progressionHint: prog.reason,
        best1RmBefore: best1Rm,
        instructions: ex?.instructions ?? [],
        tips: ex?.tips ?? [],
        sets,
      };
    });
  });

  const [elapsedSec, setElapsedSec] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [expandedTutorialId, setExpandedTutorialId] = useState<string | null>(null);
  const [swapTargetIdx, setSwapTargetIdx] = useState<number | null>(null);
  const [rirModal, setRirModal] = useState<{ exIdx: number; setIdx: number } | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
      setRestRemaining((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const totalVolume = useMemo(() => {
    let vol = 0;
    for (const ex of exercises) {
      for (const s of ex.sets) {
        if (s.completed) vol += s.weight * s.reps;
      }
    }
    return Math.round(vol);
  }, [exercises]);

  const totalPrs = useMemo(
    () => exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.completed && s.isPr).length, 0),
    [exercises]
  );

  const persistDraft = (nextExercises: SessionExercise[]) => {
    if (!routine) return;
    FastAppStorage.setString(
      'opengym_active_draft_v1',
      JSON.stringify({ routineId: routine.id, exercises: nextExercises })
    );
  };

  const updateSet = (
    exIdx: number,
    setIdx: number,
    patch: Partial<LoggedSetEntry>
  ) => {
    setExercises((prev) => {
      const next = prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)),
        };
      });
      persistDraft(next);
      return next;
    });
  };

  const toggleCompleteSet = (exIdx: number, setIdx: number) => {
    const ex = exercises[exIdx];
    const s = ex.sets[setIdx];
    const nextDone = !s.completed;
    const est = nextDone ? estimate1RM(s.weight, s.reps, state.oneRmFormula) : 0;
    const isPr =
      nextDone &&
      s.weight > 0 &&
      (ex.best1RmBefore === 0 || est > ex.best1RmBefore);

    updateSet(exIdx, setIdx, { completed: nextDone, isPr });
    if (nextDone && ex.restSec > 0) {
      setRestRemaining(ex.restSec);
    }
  };

  const addSet = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              setNumber: ex.sets.length + 1,
              weight: last?.weight ?? 0,
              reps: last?.reps ?? 10,
              rir: last?.rir ?? 2,
              completed: false,
            },
          ],
        };
      })
    );
  };

  const handleSwapExercise = (newExId: string) => {
    if (swapTargetIdx === null) return;
    const picked = EXERCISE_DATABASE.find((e) => e.id === newExId);
    if (!picked) return;
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === swapTargetIdx
          ? {
              ...ex,
              exerciseId: picked.id,
              exerciseName: picked.name,
              bodyPart: picked.bodyPart,
              equipment: picked.equipment,
              best1RmBefore: OpenGymEngine.getBest1RM(state, picked.id),
              instructions: picked.instructions,
              tips: picked.tips,
              progressionHint: 'Swapped backup exercise',
            }
          : ex
      )
    );
    setSwapTargetIdx(null);
  };

  const handleFinishSession = () => {
    const nowIso = new Date().toISOString();
    const sessionId = `og_w_${Date.now()}`;
    const record = {
      id: sessionId,
      routineId: routine?.id,
      routineName: routine?.name ?? 'Freestyle Session',
      startedAt: new Date(Date.now() - elapsedSec * 1000).toISOString(),
      finishedAt: nowIso,
      durationSec: elapsedSec,
      totalVolume,
      unit: state.unit,
      prsHit: totalPrs,
      exercises: exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        bodyPart: ex.bodyPart,
        sets: ex.sets,
      })),
    };
    OpenGymEngine.recordWorkout(record);
    FastAppStorage.removeItem('opengym_active_draft_v1');
    SyncOutbox.enqueue('workout', record, sessionId);

    Alert.alert(
      'Workout Saved!',
      `Volume: ${totalVolume} ${state.unit}\nPRs Hit: ${totalPrs}`,
      [{ text: 'View Analytics', onPress: () => router.replace('/details/opengym-analytics' as any) }]
    );
  };

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Top Sticky "Your Workout" Hero Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={22} color={INK} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerKicker}>YOUR WORKOUT</Text>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {routine?.name ?? 'Guided Session'}
          </Text>
        </View>
        <TouchableOpacity style={styles.finishPill} onPress={handleFinishSession}>
          <Text style={styles.finishPillText}>Finish</Text>
        </TouchableOpacity>
      </View>

      {/* Pure White Curved Sheet Telemetry Drawer */}
      <View style={styles.drawerWrap}>
        <View style={styles.grabHandle} />
        <View style={styles.whiteSheet}>
          <View style={styles.teleItem}>
            <Text style={styles.teleLbl}>Elapsed</Text>
            <Text style={[styles.teleSubVal, M_FONT.tabular]}>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </Text>
          </View>
          <View style={styles.teleDivider} />
          <View style={styles.teleItem}>
            <Text style={styles.teleLbl}>
              {restRemaining > 0 ? 'Rest Timer' : 'Volume'}
            </Text>
            <Text style={[styles.teleHeroVal, M_FONT.tabular]}>
              {restRemaining > 0
                ? `${String(Math.floor(restRemaining / 60)).padStart(2, '0')}:${String(restRemaining % 60).padStart(2, '0')}`
                : `${totalVolume} ${state.unit}`}
            </Text>
          </View>
          <View style={styles.teleDivider} />
          <View style={styles.teleItem}>
            <Text style={styles.teleLbl}>PRs</Text>
            <Text style={[styles.teleSubVal, M_FONT.tabular]}>{totalPrs}</Text>
          </View>
        </View>

        {/* Rest Timer Banner */}
        {restRemaining > 0 && (
          <View style={styles.restBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Timer size={16} color={INK} />
              <Text style={styles.restBannerText}>
                Rest Timer: {Math.floor(restRemaining / 60)}:
                {String(restRemaining % 60).padStart(2, '0')}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={styles.restChip}
                onPress={() => setRestRemaining((r) => r + 15)}
              >
                <Text style={styles.restChipText}>+15s</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.restChip}
                onPress={() => setRestRemaining(0)}
              >
                <Text style={styles.restChipText}>Skip</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 36 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {exercises.map((ex, exIdx) => {
            const isBarbell = ex.equipment.toLowerCase().includes('barbell');
            const firstWeight = ex.sets[0]?.weight ?? 0;
            const showTutorial = expandedTutorialId === ex.exerciseId;

            return (
              <View key={`${ex.exerciseId}_${exIdx}`} style={styles.exCard}>
                <View style={styles.exHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exTitle}>{ex.exerciseName}</Text>
                    <Text style={styles.exHint}>{ex.progressionHint}</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() =>
                      setExpandedTutorialId(showTutorial ? null : ex.exerciseId)
                    }
                  >
                    <Eye size={14} color={LAV_INK} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() => setSwapTargetIdx(exIdx)}
                  >
                    <RefreshCw size={14} color={INK} />
                  </TouchableOpacity>
                </View>

                {isBarbell && firstWeight > 0 && (
                  <View style={styles.platePill}>
                    <Dumbbell size={12} color={LAV_INK} />
                    <Text style={styles.platePillText}>
                      Plate Math: {formatPlateText(firstWeight, activeGym)}
                    </Text>
                  </View>
                )}

                {showTutorial && (
                  <ExerciseTutorialPlayer
                    itemId={ex.exerciseId}
                    height={200}
                    instructions={ex.instructions}
                    tips={ex.tips}
                  />
                )}

                {/* Set Table Header */}
                <View style={styles.setHeaderRow}>
                  <Text style={[styles.colHdr, { width: 32 }]}>SET</Text>
                  <Text style={[styles.colHdr, { flex: 1 }]}>
                    {state.unit.toUpperCase()}
                  </Text>
                  <Text style={[styles.colHdr, { flex: 1 }]}>REPS</Text>
                  <Text style={[styles.colHdr, { width: 52, textAlign: 'center' }]}>
                    RIR
                  </Text>
                  <Text style={[styles.colHdr, { width: 42, textAlign: 'center' }]}>
                    DONE
                  </Text>
                </View>

                {ex.sets.map((s, setIdx) => {
                  const rirMeta =
                    RIR_OPTIONS.find((r) => r.rir === (s.rir ?? 2)) ?? RIR_OPTIONS[2];
                  return (
                    <View
                      key={s.setNumber}
                      style={[styles.setRow, s.completed && styles.setRowDone]}
                    >
                      <View style={{ width: 32, alignItems: 'center' }}>
                        <Text style={styles.setNum}>{s.setNumber}</Text>
                        {s.completed && s.isPr && <Trophy size={10} color={LIME_INK} />}
                      </View>

                      <TextInput
                        style={styles.numInput}
                        keyboardType="decimal-pad"
                        value={String(s.weight)}
                        onChangeText={(val) =>
                          updateSet(exIdx, setIdx, { weight: Number(val) || 0 })
                        }
                      />

                      <TextInput
                        style={styles.numInput}
                        keyboardType="number-pad"
                        value={String(s.reps)}
                        onChangeText={(val) =>
                          updateSet(exIdx, setIdx, { reps: Number(val) || 0 })
                        }
                      />

                      <TouchableOpacity
                        style={[
                          styles.rirBadge,
                          { borderColor: rirMeta.color },
                        ]}
                        onPress={() => setRirModal({ exIdx, setIdx })}
                      >
                        <Text style={[styles.rirText, { color: rirMeta.color }]}>
                          {s.rir ?? 2}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.doneBtn,
                          s.completed && styles.doneBtnActive,
                        ]}
                        onPress={() => toggleCompleteSet(exIdx, setIdx)}
                      >
                        <Check
                          size={15}
                          color={s.completed ? INK : MUTED}
                        />
                      </TouchableOpacity>
                    </View>
                  );
                })}

                <TouchableOpacity
                  style={styles.addSetBtn}
                  onPress={() => addSet(exIdx)}
                >
                  <Plus size={14} color={LAV_INK} />
                  <Text style={styles.addSetText}>Add Set</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      </View>

      {/* RIR / RPE Effort Picker Modal */}
      <Modal
        visible={rirModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRirModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalRowBetween}>
              <Text style={styles.modalTitle}>Effort (Reps In Reserve)</Text>
              <TouchableOpacity onPress={() => setRirModal(null)}>
                <X size={20} color={WHITE} />
              </TouchableOpacity>
            </View>
            {RIR_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.rir}
                style={styles.rirOptRow}
                onPress={() => {
                  if (rirModal) {
                    updateSet(rirModal.exIdx, rirModal.setIdx, { rir: opt.rir });
                  }
                  setRirModal(null);
                }}
              >
                <View style={[styles.rirDot, { backgroundColor: opt.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rirOptTitle}>
                    {opt.label} • RPE {opt.rpe}
                  </Text>
                  <Text style={styles.rirOptDesc}>{opt.desc}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Backup Exercise Swap Modal */}
      <Modal
        visible={swapTargetIdx !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSwapTargetIdx(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '75%' }]}>
            <View style={styles.modalRowBetween}>
              <Text style={styles.modalTitle}>Swap Backup Exercise</Text>
              <TouchableOpacity onPress={() => setSwapTargetIdx(null)}>
                <X size={20} color={WHITE} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {swapTargetIdx !== null &&
                OpenGymEngine.getSubstituteExercises(
                  exercises[swapTargetIdx].exerciseId
                ).map((alt) => (
                  <TouchableOpacity
                    key={alt.id}
                    style={styles.swapRow}
                    onPress={() => handleSwapExercise(alt.id)}
                  >
                    <Text style={styles.swapTitle}>{alt.name}</Text>
                    <Text style={styles.swapSub}>
                      {alt.targetMuscle} • {alt.equipment}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: M_COLORS.bgDeep },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: M_COLORS.white,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...M_SHADOW.card,
  },
  headerCenter: { alignItems: 'center', flex: 1, paddingHorizontal: 8 },
  headerKicker: {
    color: LAV_INK,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '800' },
  finishPill: {
    backgroundColor: LIME,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: M_RADII.pill,
  },
  finishPillText: { color: INK, fontSize: 13, fontWeight: '900' },
  drawerWrap: {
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
    marginBottom: 8,
  },
  whiteSheet: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  teleItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  teleDivider: {
    width: 1,
    height: 26,
    backgroundColor: M_COLORS.border,
  },
  teleLbl: {
    fontSize: 10.5,
    fontWeight: '700',
    color: M_COLORS.textSecondary,
  },
  teleSubVal: {
    fontSize: 15,
    fontWeight: '900',
    color: INK,
  },
  teleHeroVal: {
    fontSize: 22,
    fontWeight: '900',
    color: INK,
  },
  restBanner: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: LIME,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  restBannerText: { color: INK, fontSize: 14, fontWeight: '900' },
  restChip: {
    backgroundColor: INK,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
  },
  restChipText: { color: LIME, fontSize: 11.5, fontWeight: '800' },
  scrollContent: { padding: 16, gap: 14 },
  exCard: {
    backgroundColor: BG,
    borderRadius: M_RADII.lg,
    padding: 15,
    gap: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  exHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exTitle: { color: WHITE, fontSize: 15.5, fontWeight: '800' },
  exHint: { color: LAV_INK, fontSize: 11.5, marginTop: 2, fontWeight: '600' },
  smallBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: M_COLORS.white,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: M_COLORS.lavenderSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  platePillText: { color: LAV_INK, fontSize: 11.5, fontWeight: '700' },
  setHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  colHdr: { color: MUTED, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: M_COLORS.white,
    padding: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  setRowDone: { borderColor: M_COLORS.limeInk, backgroundColor: M_COLORS.limeSoft },
  setNum: { color: WHITE, fontSize: 13, fontWeight: '800' },
  numInput: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    color: WHITE,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 7,
    borderRadius: 10,
  },
  rirBadge: {
    width: 52,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  rirText: { fontSize: 12.5, fontWeight: '800' },
  doneBtn: {
    width: 42,
    height: 34,
    borderRadius: 10,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnActive: { backgroundColor: LIME },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
  },
  addSetText: { color: LAV_INK, fontSize: 12.5, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 24, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    padding: 18,
    gap: 10,
  },
  modalRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: { color: WHITE, fontSize: 16, fontWeight: '800' },
  rirOptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: M_COLORS.surfaceElevated,
    padding: 12,
    borderRadius: 14,
  },
  rirDot: { width: 12, height: 12, borderRadius: 6 },
  rirOptTitle: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  rirOptDesc: { color: MUTED, fontSize: 11.5, marginTop: 2 },
  swapRow: {
    backgroundColor: M_COLORS.surfaceElevated,
    padding: 12,
    borderRadius: 14,
  },
  swapTitle: { color: WHITE, fontSize: 14, fontWeight: '700' },
  swapSub: { color: MUTED, fontSize: 11.5, marginTop: 2 },
});

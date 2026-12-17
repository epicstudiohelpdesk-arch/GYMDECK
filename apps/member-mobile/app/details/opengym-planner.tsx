/**
 * GymDeck Member Mobile - openGym Planner, Starter Plans, Rotation & Gym Profiles
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  ChevronLeft,
  Play,
  Plus,
  Trash2,
  RefreshCw,
  Dumbbell,
  Calendar,
  BarChart3,
  Check,
  X,
} from 'lucide-react-native';
import {
  OpenGymEngine,
  OpenGymState,
  OpenGymRoutine,
  STARTER_PLANS,
  WEEKDAYS,
  PLATE_SIZES,
  WeekdayKey,
} from '../../src/services/opengym/openGymEngine';
import { EXERCISE_DATABASE } from '../../src/services/ai/exerciseDbService';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function OpenGymPlannerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [state, setState] = useState<OpenGymState>(() => OpenGymEngine.getState());
  const [activeTab, setActiveTab] = useState<'today' | 'plans' | 'routines' | 'gyms'>('today');

  // Create routine modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [selectedExIds, setSelectedExIds] = useState<string[]>([
    'ex_bench_press',
    'ex_barbell_squat',
  ]);

  useFocusEffect(
    useCallback(() => {
      setState(OpenGymEngine.getState());
    }, [])
  );

  const persist = (next: OpenGymState) => {
    OpenGymEngine.saveState(next);
    setState(next);
  };

  const nextRoutine = OpenGymEngine.getNextRecommendedRoutine(state);
  const activeGym = OpenGymEngine.getActiveGym(state);

  const handleLoadStarter = (planId: string, title: string) => {
    Alert.alert(
      `Load "${title}"?`,
      'This replaces your current routine list and schedule with this starter plan.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Load Plan',
          onPress: () => {
            const next = OpenGymEngine.loadStarterPlan(planId);
            setState(next);
            setActiveTab('today');
          },
        },
      ]
    );
  };

  const handleCreateRoutine = () => {
    const trimmed = newRoutineName.trim();
    if (!trimmed) {
      Alert.alert('Name Required', 'Enter a routine name (e.g. "Push Day").');
      return;
    }
    if (selectedExIds.length === 0) {
      Alert.alert('Select Exercises', 'Pick at least one exercise.');
      return;
    }
    const newRoutine: OpenGymRoutine = {
      id: `rt_custom_${Date.now()}`,
      name: trimmed,
      emoji: '💪',
      exercises: selectedExIds.map((id) => ({
        exerciseId: id,
        sets: 3,
        targetReps: 10,
        repRangeMax: 12,
        restSec: 90,
        progression: 'double',
      })),
    };
    const next: OpenGymState = {
      ...state,
      routines: [...state.routines, newRoutine],
      rotationOrder: [...state.rotationOrder, newRoutine.id],
    };
    persist(next);
    setNewRoutineName('');
    setShowCreateModal(false);
  };

  const handleDeleteRoutine = (id: string) => {
    const nextRoutines = state.routines.filter((r) => r.id !== id);
    const nextOrder = state.rotationOrder.filter((rid) => rid !== id);
    persist({
      ...state,
      routines: nextRoutines,
      rotationOrder: nextOrder,
      rotationCursor: 0,
    });
  };

  const handleAssignWeekday = (day: WeekdayKey, routineId: string) => {
    persist({
      ...state,
      weeklySchedule: { ...state.weeklySchedule, [day]: routineId },
    });
  };

  const handleAdjustPlate = (size: number, delta: number) => {
    const updatedGyms = state.gyms.map((g) => {
      if (g.id !== activeGym.id) return g;
      const cur = g.plates[String(size)] ?? 0;
      const nextCount = Math.max(0, Math.min(12, cur + delta));
      return {
        ...g,
        plates: { ...g.plates, [String(size)]: nextCount },
      };
    });
    persist({ ...state, gyms: updatedGyms });
  };

  const startSession = (routineId?: string) => {
    router.push(
      routineId
        ? (`/details/opengym-session?routineId=${routineId}` as any)
        : ('/details/opengym-session' as any)
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>openGym Planner</Text>
          <Text style={styles.headerSub}>
            {activeGym.name} • {state.scheduleMode === 'rotation' ? 'A/B/C Rotation' : 'Weekly Split'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/details/opengym-analytics' as any)}
          style={styles.iconBtn}
        >
          <BarChart3 size={19} color={LAV_INK} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'plans', label: 'Starter Plans' },
            { id: 'routines', label: 'Routines' },
            { id: 'gyms', label: 'Gyms' },
          ] as const
        ).map((t) => {
          const active = activeTab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(t.id)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'today' && (
          <>
            {/* Schedule Mode Switcher */}
            <View style={styles.modeSwitchRow}>
              <TouchableOpacity
                style={[
                  styles.modeBtn,
                  state.scheduleMode === 'rotation' && styles.modeBtnActive,
                ]}
                onPress={() => persist({ ...state, scheduleMode: 'rotation' })}
              >
                <RefreshCw
                  size={14}
                  color={state.scheduleMode === 'rotation' ? INK : MUTED}
                />
                <Text
                  style={[
                    styles.modeBtnText,
                    state.scheduleMode === 'rotation' && styles.modeBtnTextActive,
                  ]}
                >
                  A/B/C Rotation
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeBtn,
                  state.scheduleMode === 'weekly' && styles.modeBtnActive,
                ]}
                onPress={() => persist({ ...state, scheduleMode: 'weekly' })}
              >
                <Calendar
                  size={14}
                  color={state.scheduleMode === 'weekly' ? INK : MUTED}
                />
                <Text
                  style={[
                    styles.modeBtnText,
                    state.scheduleMode === 'weekly' && styles.modeBtnTextActive,
                  ]}
                >
                  Weekly Days
                </Text>
              </TouchableOpacity>
            </View>

            {/* Next Recommended Session Card */}
            {nextRoutine ? (
              <View style={styles.heroCard}>
                <Text style={styles.heroKicker}>UP NEXT IN YOUR PLAN</Text>
                <Text style={styles.heroTitle}>
                  {nextRoutine.emoji} {nextRoutine.name}
                </Text>
                <Text style={styles.heroMeta}>
                  {nextRoutine.exercises.length} exercises • Auto-filled weights & progression targets
                </Text>

                <View style={styles.previewList}>
                  {nextRoutine.exercises.map((slot, idx) => {
                    const ex = EXERCISE_DATABASE.find((e) => e.id === slot.exerciseId);
                    const prog = OpenGymEngine.getProgressionSuggestion(state, slot);
                    return (
                      <View key={idx} style={styles.previewRow}>
                        <Text style={styles.previewName} numberOfLines={1}>
                          {ex?.name ?? slot.exerciseId}
                        </Text>
                        <Text style={styles.previewTarget}>
                          {slot.sets}×{slot.isTimed ? `${slot.targetSec}s` : slot.targetReps}
                          {prog.suggestedWeight > 0 ? ` • ${prog.suggestedWeight}${state.unit}` : ''}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={styles.startBtn}
                  onPress={() => startSession(nextRoutine.id)}
                  activeOpacity={0.85}
                >
                  <Play size={18} color={INK} fill={INK} />
                  <Text style={styles.startBtnText}>Start Guided Session</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.restCard}>
                <Text style={styles.restTitle}>Rest Day</Text>
                <Text style={styles.restSub}>
                  No routine scheduled for today. Start a freestyle workout or switch to A/B/C Rotation.
                </Text>
                <TouchableOpacity
                  style={styles.startBtn}
                  onPress={() => startSession(state.routines[0]?.id)}
                >
                  <Play size={18} color={INK} fill={INK} />
                  <Text style={styles.startBtnText}>Start Freestyle Session</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Quick Launch Analytics */}
            <TouchableOpacity
              style={styles.analyticsLinkCard}
              onPress={() => router.push('/details/opengym-analytics' as any)}
            >
              <BarChart3 size={20} color={M_COLORS.coral} />
              <View style={{ flex: 1 }}>
                <Text style={styles.analyticsTitle}>
                  1RM Curves, Structural Balance & Muscle Map
                </Text>
                <Text style={styles.analyticsSub}>
                  {state.history.length} logged sessions • CSV / JSON export
                </Text>
              </View>
            </TouchableOpacity>
          </>
        )}

        {activeTab === 'plans' && (
          <View style={{ gap: 12 }}>
            <Text style={styles.sectionTitle}>openGym Starter Plans</Text>
            {STARTER_PLANS.map((plan) => (
              <View key={plan.id} style={styles.planCard}>
                <View style={styles.planTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planTitle}>{plan.title}</Text>
                    <Text style={styles.planMeta}>
                      {plan.level} • {plan.daysPerWeek} days/wk • {plan.goal}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.loadPlanBtn}
                    onPress={() => handleLoadStarter(plan.id, plan.title)}
                  >
                    <Text style={styles.loadPlanText}>Load</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.planDesc}>{plan.description}</Text>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'routines' && (
          <View style={{ gap: 12 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                My Routines ({state.routines.length})
              </Text>
              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => setShowCreateModal(true)}
              >
                <Plus size={15} color={INK} />
                <Text style={styles.addBtnText}>New Routine</Text>
              </TouchableOpacity>
            </View>

            {state.routines.map((rt) => (
              <View key={rt.id} style={styles.routineCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.routineTitle}>
                    {rt.emoji} {rt.name}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={styles.smallStartBtn}
                      onPress={() => startSession(rt.id)}
                    >
                      <Play size={13} color={INK} fill={INK} />
                      <Text style={styles.smallStartText}>Train</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.smallTrashBtn}
                      onPress={() => handleDeleteRoutine(rt.id)}
                    >
                      <Trash2 size={14} color="#FF5E62" />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.routineSub}>
                  {rt.exercises
                    .map(
                      (s) =>
                        EXERCISE_DATABASE.find((e) => e.id === s.exerciseId)?.name ??
                        s.exerciseId
                    )
                    .join(' • ')}
                </Text>

                {state.scheduleMode === 'weekly' && (
                  <View style={styles.dayAssignRow}>
                    {WEEKDAYS.map((d) => {
                      const assigned = state.weeklySchedule[d.key] === rt.id;
                      return (
                        <TouchableOpacity
                          key={d.key}
                          style={[styles.dayChip, assigned && styles.dayChipActive]}
                          onPress={() => handleAssignWeekday(d.key, rt.id)}
                        >
                          <Text
                            style={[
                              styles.dayChipText,
                              assigned && styles.dayChipTextActive,
                            ]}
                          >
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {activeTab === 'gyms' && (
          <View style={{ gap: 12 }}>
            <Text style={styles.sectionTitle}>Gym Profiles & Plate Inventory</Text>
            {state.gyms.map((g) => {
              const active = g.id === activeGym.id;
              return (
                <TouchableOpacity
                  key={g.id}
                  style={[styles.gymCard, active && styles.gymCardActive]}
                  onPress={() =>
                    persist({ ...state, activeGymId: g.id, unit: g.unit })
                  }
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Dumbbell size={18} color={active ? LIME : MUTED} />
                      <Text style={styles.gymName}>{g.name}</Text>
                    </View>
                    {active && <Check size={17} color={LIME_INK} />}
                  </View>
                  <Text style={styles.gymMeta}>
                    Barbell: {g.barWeight} {g.unit} • Unit: {g.unit.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <View style={styles.platesCard}>
              <Text style={styles.sectionTitle}>
                Owned Plates ({activeGym.unit} pairs)
              </Text>
              <Text style={styles.plateHint}>
                Plate math in your workout session uses this exact rack inventory.
              </Text>
              {PLATE_SIZES[activeGym.unit].map((size) => {
                const count = activeGym.plates[String(size)] ?? 0;
                return (
                  <View key={size} style={styles.plateRow}>
                    <Text style={styles.plateSize}>
                      {size} {activeGym.unit}
                    </Text>
                    <View style={styles.plateControls}>
                      <TouchableOpacity
                        style={styles.plateStepBtn}
                        onPress={() => handleAdjustPlate(size, -1)}
                      >
                        <Text style={styles.plateStepText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.plateCount}>{count} pairs</Text>
                      <TouchableOpacity
                        style={styles.plateStepBtn}
                        onPress={() => handleAdjustPlate(size, 1)}
                      >
                        <Text style={styles.plateStepText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Create Routine Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View
          style={[
            styles.modalRoot,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Custom Routine</Text>
            <TouchableOpacity
              onPress={() => setShowCreateModal(false)}
              style={styles.iconBtn}
            >
              <X size={20} color={WHITE} />
            </TouchableOpacity>
          </View>

          <View style={{ paddingHorizontal: 16, gap: 12, flex: 1 }}>
            <TextInput
              style={styles.input}
              placeholder="Routine name (e.g. Heavy Pull)"
              placeholderTextColor={MUTED}
              value={newRoutineName}
              onChangeText={setNewRoutineName}
            />

            <Text style={styles.sectionTitle}>
              Pick Exercises ({selectedExIds.length} selected)
            </Text>

            <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 20 }}>
              {EXERCISE_DATABASE.map((ex) => {
                const selected = selectedExIds.includes(ex.id);
                return (
                  <TouchableOpacity
                    key={ex.id}
                    style={[styles.pickRow, selected && styles.pickRowActive]}
                    onPress={() =>
                      setSelectedExIds((prev) =>
                        prev.includes(ex.id)
                          ? prev.filter((id) => id !== ex.id)
                          : [...prev, ex.id]
                      )
                    }
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickName}>{ex.name}</Text>
                      <Text style={styles.pickSub}>
                        {ex.bodyPart} • {ex.equipment}
                      </Text>
                    </View>
                    {selected && <Check size={17} color={LIME_INK} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity style={styles.startBtn} onPress={handleCreateRoutine}>
              <Text style={styles.startBtnText}>Save Routine</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  headerSub: { color: LAV_INK, fontSize: 11, fontWeight: '600', marginTop: 2 },
  tabRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
  },
  tabPillActive: { backgroundColor: LIME, borderColor: LIME },
  tabText: { color: MUTED, fontSize: 11.5, fontWeight: '700' },
  tabTextActive: { color: INK, fontWeight: '800' },
  scrollContent: { padding: 16, gap: 12 },
  modeSwitchRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modeBtnActive: { backgroundColor: LIME, borderColor: LIME },
  modeBtnText: { color: MUTED, fontSize: 12.5, fontWeight: '700' },
  modeBtnTextActive: { color: INK, fontWeight: '800' },
  heroCard: {
    backgroundColor: M_COLORS.lavender,
    borderRadius: M_RADII.xl,
    padding: 18,
    gap: 10,
  },
  heroKicker: { color: 'rgba(18,19,21,0.72)', fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: M_COLORS.darkInk, fontSize: 22, fontWeight: '900' },
  heroMeta: { color: 'rgba(18,19,21,0.75)', fontSize: 12.5, fontWeight: '600' },
  previewList: { gap: 6, marginVertical: 4 },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.52)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  previewName: { color: M_COLORS.darkInk, fontSize: 13, fontWeight: '700', flex: 1, marginRight: 8 },
  previewTarget: { color: M_COLORS.coral, fontSize: 12.5, fontWeight: '800' },
  startBtn: {
    backgroundColor: M_COLORS.lime,
    borderRadius: M_RADII.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  startBtnText: { color: INK, fontSize: 15, fontWeight: '900' },
  restCard: {
    backgroundColor: CARD_DARK,
    borderRadius: M_RADII.lg,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 18,
    gap: 10,
  },
  restTitle: { color: WHITE, fontSize: 20, fontWeight: '800' },
  restSub: { color: MUTED, fontSize: 13 },
  analyticsLinkCard: {
    backgroundColor: M_COLORS.bone,
    borderRadius: 18,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  analyticsTitle: { color: M_COLORS.boneInk, fontSize: 14, fontWeight: '800' },
  analyticsSub: { color: M_COLORS.boneMuted, fontSize: 12, marginTop: 2 },
  sectionTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  planCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 15,
    gap: 8,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  planTitle: { color: WHITE, fontSize: 16, fontWeight: '800' },
  planMeta: { color: LAV_INK, fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  planDesc: { color: MUTED, fontSize: 12.5, lineHeight: 18 },
  loadPlanBtn: {
    backgroundColor: LIME,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
  },
  loadPlanText: { color: INK, fontSize: 12.5, fontWeight: '900' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addBtn: {
    backgroundColor: LIME,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
  },
  addBtnText: { color: INK, fontSize: 12, fontWeight: '900' },
  routineCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 15,
    gap: 8,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  routineTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  routineSub: { color: MUTED, fontSize: 12, lineHeight: 17 },
  smallStartBtn: {
    backgroundColor: LIME,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
  },
  smallStartText: { color: INK, fontSize: 12, fontWeight: '900' },
  smallTrashBtn: {
    backgroundColor: M_COLORS.surfaceElevated,
    padding: 7,
    borderRadius: 10,
  },
  dayAssignRow: { flexDirection: 'row', gap: 4, marginTop: 4 },
  dayChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
  },
  dayChipActive: { backgroundColor: LIME },
  dayChipText: { color: MUTED, fontSize: 10.5, fontWeight: '700' },
  dayChipTextActive: { color: INK, fontWeight: '900' },
  gymCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 15,
    gap: 4,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  gymCardActive: { borderColor: LIME },
  gymName: { color: WHITE, fontSize: 15, fontWeight: '800' },
  gymMeta: { color: MUTED, fontSize: 12, marginTop: 2 },
  platesCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 15,
    gap: 8,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  plateHint: { color: MUTED, fontSize: 12, marginBottom: 4 },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
  },
  plateSize: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  plateControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  plateStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateStepText: { color: LIME_INK, fontSize: 16, fontWeight: '800' },
  plateCount: { color: WHITE, fontSize: 12.5, width: 58, textAlign: 'center', fontWeight: '700' },
  modalRoot: { flex: 1, backgroundColor: BG },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  modalTitle: { color: WHITE, fontSize: 18, fontWeight: '800' },
  input: {
    backgroundColor: CARD_DARK,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: WHITE,
    fontSize: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  pickRow: {
    backgroundColor: CARD_DARK,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  pickRowActive: { borderColor: LIME },
  pickName: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  pickSub: { color: MUTED, fontSize: 11.5, marginTop: 2 },
});

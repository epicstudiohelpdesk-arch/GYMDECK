/**
 * GymDeck Member Mobile - GymMane Interactive Anatomical Body Map
 * Faithful 2-step workflow from GymMane-main (train_screen.dart + body_map.dart):
 * Step 1: Tap muscles on the anatomical physique (Male / Female, Dual / Front / Back)
 * Step 2: Build & customize session (Search, Muscle & Equipment filters, Suggested Picks)
 */

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Check,
  ChevronLeft,
  Flame,
  HeartPulse,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import {
  AnatomicalBodyMap,
  type BodyPhysique,
  type BodyViewMode,
} from '../../src/components/AnatomicalBodyMap';
import {
  BodyMapMuscle,
  getExercisesForMuscles,
} from '../../src/services/gymmane/gymManeEngine';
import { EXERCISE_DATABASE } from '../../src/services/ai/exerciseDbService';
import type { ExerciseDbItem } from '../../src/services/ai/types';
import { OpenGymEngine } from '../../src/services/opengym/openGymEngine';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const BORDER = M_COLORS.border;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

const FRONT_MUSCLES: BodyMapMuscle[] = [
  'Chest',
  'Shoulders',
  'Biceps',
  'Forearms',
  'Abs',
  'Obliques',
  'Quads',
];

const BACK_MUSCLES: BodyMapMuscle[] = [
  'Upper Back',
  'Lats',
  'Lower Back',
  'Triceps',
  'Glutes',
  'Hamstrings',
  'Calves',
];

const ALL_MUSCLES: BodyMapMuscle[] = [...FRONT_MUSCLES, ...BACK_MUSCLES];

const EQUIPMENT_FILTERS = [
  'Barbell',
  'Dumbbells',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
] as const;

type SessionPreset = 'hypertrophy' | 'strength' | 'endurance';

const PRESET_CONFIG: Record<
  SessionPreset,
  { label: string; sets: number; reps: number; maxReps: number; restSec: number }
> = {
  hypertrophy: { label: 'Hypertrophy 3×10', sets: 3, reps: 10, maxReps: 12, restSec: 90 },
  strength: { label: 'Strength 4×6', sets: 4, reps: 6, maxReps: 8, restSec: 150 },
  endurance: { label: 'Endurance 3×15', sets: 3, reps: 15, maxReps: 20, restSec: 60 },
};

/** Round-robin balanced picker so selecting multiple muscles covers each focus evenly. */
function pickBalancedExercises(
  muscles: BodyMapMuscle[],
  pool: ExerciseDbItem[],
  maxCount = 5
): string[] {
  if (!pool.length) return [];
  if (!muscles.length) return pool.slice(0, maxCount).map((e) => e.id);

  const buckets = muscles.map((m) => getExercisesForMuscles([m]));
  const picked: string[] = [];
  const seen = new Set<string>();

  let round = 0;
  while (picked.length < maxCount) {
    let addedInRound = false;
    for (const bucket of buckets) {
      if (picked.length >= maxCount) break;
      const candidate = bucket[round];
      if (candidate && !seen.has(candidate.id)) {
        seen.add(candidate.id);
        picked.push(candidate.id);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  // Top up from combined pool if any slot remains
  for (const ex of pool) {
    if (picked.length >= maxCount) break;
    if (!seen.has(ex.id)) {
      seen.add(ex.id);
      picked.push(ex.id);
    }
  }
  return picked;
}

export default function GymManeBodyMapScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();

  // Step 1: Choose Focus | Step 2: Build Session
  const [step, setStep] = useState<1 | 2>(1);
  const [physique, setPhysique] = useState<BodyPhysique>('male');
  const [viewMode, setViewMode] = useState<BodyViewMode>('dual');
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMapMuscle[]>(['Chest']);

  // Step 2 filter & session controls
  const [searchQuery, setSearchQuery] = useState('');
  const [focusFilter, setFocusFilter] = useState<BodyMapMuscle | null>(null);
  const [equipmentFilter, setEquipmentFilter] = useState<string | null>(null);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [preset, setPreset] = useState<SessionPreset>('hypertrophy');

  const svgMaxWidth = Math.max(240, screenWidth - 64);

  const toggleMuscle = (m: BodyMapMuscle) => {
    setSelectedMuscles((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const matchingExercises = useMemo(
    () => getExercisesForMuscles(selectedMuscles),
    [selectedMuscles]
  );

  const suggestedIds = useMemo(
    () => pickBalancedExercises(selectedMuscles, matchingExercises, 5),
    [selectedMuscles, matchingExercises]
  );

  const launchRoutine = (
    name: string,
    emoji: string,
    exercises: ExerciseDbItem[],
    cfg: { sets: number; reps: number; maxReps: number; restSec: number }
  ) => {
    if (!exercises.length) return;
    const state = OpenGymEngine.getState();
    const customId = `rt_bodymap_${Date.now()}`;
    const newRoutine = {
      id: customId,
      name,
      emoji,
      exercises: exercises.map((ex) => ({
        exerciseId: ex.id,
        sets: cfg.sets,
        targetReps: cfg.reps,
        repRangeMax: cfg.maxReps,
        restSec: cfg.restSec,
        progression: 'double' as const,
      })),
    };
    OpenGymEngine.saveState({
      ...state,
      routines: [newRoutine, ...state.routines],
    });
    router.push(`/details/opengym-session?routineId=${customId}` as any);
  };

  const handleGoToStep2 = () => {
    setSearchQuery('');
    setFocusFilter(null);
    setEquipmentFilter(null);
    setPickedIds(suggestedIds);
    setStep(2);
  };

  const handleQuickKind = (kind: 'warmup' | 'cardio') => {
    if (kind === 'warmup') {
      const warmupPool = EXERCISE_DATABASE.filter(
        (ex) => ex.equipment === 'Bodyweight' || ex.bodyPart === 'Core'
      ).slice(0, 4);
      launchRoutine('Dynamic Warmup Flow', '🔥', warmupPool, {
        sets: 2,
        reps: 12,
        maxReps: 15,
        restSec: 45,
      });
      return;
    }

    const cardioPool = EXERCISE_DATABASE.filter(
      (ex) => ex.bodyPart === 'Cardio' || ex.equipment === 'Bodyweight'
    ).slice(0, 4);
    launchRoutine('Cardio & Conditioning', '⚡', cardioPool, {
      sets: 3,
      reps: 15,
      maxReps: 20,
      restSec: 45,
    });
  };

  const handleStartPickedSession = () => {
    const selectedExercises = EXERCISE_DATABASE.filter((ex) =>
      pickedIds.includes(ex.id)
    );
    const title =
      selectedMuscles.length > 0
        ? `${selectedMuscles.slice(0, 2).join(' + ')} Session`
        : 'Full Body Session';
    launchRoutine(title, '🎯', selectedExercises, PRESET_CONFIG[preset]);
  };

  const toggleExercisePick = (id: string) => {
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Step 2 filtered list
  const step2Pool = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = q
      ? EXERCISE_DATABASE.filter(
          (ex) =>
            ex.name.toLowerCase().includes(q) ||
            ex.targetMuscle.toLowerCase().includes(q) ||
            ex.equipment.toLowerCase().includes(q)
        )
      : focusFilter
        ? getExercisesForMuscles([focusFilter])
        : matchingExercises;

    if (equipmentFilter) {
      list = list.filter((ex) => ex.equipment === equipmentFilter);
    }
    return list;
  }, [searchQuery, focusFilter, equipmentFilter, matchingExercises]);

  const availableEquipment = useMemo(() => {
    const present = new Set(matchingExercises.map((e) => e.equipment));
    return EQUIPMENT_FILTERS.filter((eq) => present.has(eq));
  }, [matchingExercises]);

  const suggestedSet = useMemo(() => new Set(suggestedIds), [suggestedIds]);
  const suggestedExercises = useMemo(
    () => (searchQuery.trim() ? [] : step2Pool.filter((e) => suggestedSet.has(e.id))),
    [step2Pool, suggestedSet, searchQuery]
  );
  const otherExercises = useMemo(
    () => (searchQuery.trim() ? step2Pool : step2Pool.filter((e) => !suggestedSet.has(e.id))),
    [step2Pool, suggestedSet, searchQuery]
  );

  const visibleChips =
    viewMode === 'front'
      ? FRONT_MUSCLES
      : viewMode === 'back'
        ? BACK_MUSCLES
        : ALL_MUSCLES;

  const renderExerciseRow = (ex: ExerciseDbItem) => {
    const isChecked = pickedIds.includes(ex.id);
    return (
      <TouchableOpacity
        key={ex.id}
        style={[styles.pickRow, isChecked && styles.pickRowActive]}
        onPress={() => toggleExercisePick(ex.id)}
        activeOpacity={0.8}
      >
        <View style={[styles.checkbox, isChecked && styles.checkboxActive]}>
          {isChecked && <Check size={14} color={INK} strokeWidth={3} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.exName}>{ex.name}</Text>
          <Text style={styles.exSub}>
            {ex.targetMuscle} · {ex.equipment}
          </Text>
        </View>
        <View style={styles.badgePill}>
          <Text style={styles.exBadge}>{ex.bodyPart}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navigation Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (step === 2 ? setStep(1) : router.back())}
          style={styles.iconBtn}
        >
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.stepLabel}>
            {step === 1 ? 'STEP 1 · CHOOSE FOCUS' : 'STEP 2 · BUILD SESSION'}
          </Text>
          <Text style={styles.headerTitle}>
            {step === 1 ? 'Anatomical Body Map' : 'Customize Exercises'}
          </Text>
        </View>

        {step === 1 ? (
          <TouchableOpacity
            onPress={() => setSelectedMuscles([])}
            style={styles.iconBtn}
            accessibilityLabel="Reset selected muscles"
          >
            <RotateCcw size={18} color={MUTED} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {step === 1 ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 28 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Physique & Camera Controls Row */}
          <View style={styles.controlsRow}>
            <View style={styles.segmentedGroup}>
              {(['dual', 'front', 'back'] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                    onPress={() => setViewMode(mode)}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {mode === 'dual' ? 'Front + Back' : mode === 'front' ? 'Front' : 'Back'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.physiqueGroup}>
              {(['male', 'female'] as const).map((p) => {
                const active = physique === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.physiqueBtn, active && styles.physiqueBtnActive]}
                    onPress={() => setPhysique(p)}
                  >
                    <Text
                      style={[
                        styles.physiqueText,
                        active && styles.physiqueTextActive,
                      ]}
                    >
                      {p === 'male' ? '♂ Male' : '♀ Female'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Interactive Anatomical Physique SVG Card */}
          <View style={styles.svgCard}>
            <AnatomicalBodyMap
              physique={physique}
              viewMode={viewMode}
              selectedMuscles={selectedMuscles}
              onToggleMuscle={toggleMuscle}
              maxWidth={svgMaxWidth}
            />
            <Text style={styles.svgHint}>
              Tap any muscle group directly on the physique
            </Text>
          </View>

          {/* Selected Focus Chips */}
          {selectedMuscles.length > 0 ? (
            <View style={styles.selectedBar}>
              {selectedMuscles.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.selectedChip}
                  onPress={() => toggleMuscle(m)}
                >
                  <Text style={styles.selectedChipText}>{m}</Text>
                  <X size={13} color={INK} strokeWidth={2.8} />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.emptySelectionBox}>
              <Text style={styles.emptySelectionText}>
                No filter selected — tapping Continue loads the full exercise catalog.
              </Text>
            </View>
          )}

          {/* Continue to Step 2 CTA */}
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleGoToStep2}
            activeOpacity={0.88}
          >
            <Sparkles size={18} color={INK} />
            <Text style={styles.primaryBtnText}>
              Continue · Review Session ({matchingExercises.length} matches)
            </Text>
          </TouchableOpacity>

          {/* GymMane "OR START WITH" Quick Cards */}
          <Text style={styles.microSection}>OR START WITH</Text>
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.kindCard}
              onPress={() => handleQuickKind('warmup')}
              activeOpacity={0.85}
            >
              <View style={styles.kindIcon}>
                <Flame size={18} color={LIME_INK} />
              </View>
              <Text style={styles.kindTitle}>Warmup Flow</Text>
              <Text style={styles.kindHint}>
                Dynamic core & bodyweight prime · 2×12
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.kindCard}
              onPress={() => handleQuickKind('cardio')}
              activeOpacity={0.85}
            >
              <View style={styles.kindIcon}>
                <HeartPulse size={18} color={LIME_INK} />
              </View>
              <Text style={styles.kindTitle}>Cardio Engine</Text>
              <Text style={styles.kindHint}>
                Kettlebell & conditioning circuit · 3×15
              </Text>
            </TouchableOpacity>
          </View>

          {/* Quick Precision Muscle Pills */}
          <Text style={styles.microSection}>ALL MUSCLE GROUPS</Text>
          <View style={styles.chipWrap}>
            {visibleChips.map((m) => {
              const active = selectedMuscles.includes(m);
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleMuscle(m)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: insets.bottom + 96 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Search Input */}
            <View style={styles.searchBox}>
              <Search size={16} color={MUTED} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search any exercise or equipment..."
                placeholderTextColor={MUTED}
                style={styles.searchInput}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color={MUTED} />
                </TouchableOpacity>
              )}
            </View>

            {/* Training Preset Selector */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hChipRow}
            >
              {(Object.keys(PRESET_CONFIG) as SessionPreset[]).map((key) => {
                const active = preset === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setPreset(key)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {PRESET_CONFIG[key].label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Muscle Sub-Filter (when multiple muscles tapped in Step 1) */}
            {selectedMuscles.length > 1 && !searchQuery.trim() && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChipRow}
              >
                <TouchableOpacity
                  style={[styles.filterChip, focusFilter === null && styles.filterChipActive]}
                  onPress={() => setFocusFilter(null)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      focusFilter === null && styles.filterChipTextActive,
                    ]}
                  >
                    All Tapped
                  </Text>
                </TouchableOpacity>
                {selectedMuscles.map((m) => {
                  const active = focusFilter === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setFocusFilter(active ? null : m)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Equipment Filter */}
            {availableEquipment.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChipRow}
              >
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    equipmentFilter === null && styles.filterChipActive,
                  ]}
                  onPress={() => setEquipmentFilter(null)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      equipmentFilter === null && styles.filterChipTextActive,
                    ]}
                  >
                    All Gear
                  </Text>
                </TouchableOpacity>
                {availableEquipment.map((eq) => {
                  const active = equipmentFilter === eq;
                  return (
                    <TouchableOpacity
                      key={eq}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setEquipmentFilter(active ? null : eq)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {eq}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Suggested Picks */}
            {suggestedExercises.length > 0 && (
              <>
                <Text style={styles.microSection}>SUGGESTED PICKS</Text>
                {suggestedExercises.map(renderExerciseRow)}
              </>
            )}

            {/* More Options / Search Results */}
            {otherExercises.length > 0 && (
              <>
                <Text style={styles.microSection}>
                  {searchQuery.trim() ? 'SEARCH RESULTS' : 'MORE OPTIONS'}
                </Text>
                {otherExercises.map(renderExerciseRow)}
              </>
            )}

            {step2Pool.length === 0 && (
              <View style={styles.emptySelectionBox}>
                <Text style={styles.emptySelectionText}>
                  No exercises matched those filters. Clear search or equipment filter.
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Sticky Start Session Bar */}
          <View
            style={[
              styles.stickyFooter,
              { paddingBottom: Math.max(16, insets.bottom + 8) },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.primaryBtn,
                pickedIds.length === 0 && { opacity: 0.45 },
              ]}
              onPress={handleStartPickedSession}
              disabled={pickedIds.length === 0}
              activeOpacity={0.88}
            >
              <Play size={18} color={INK} fill={INK} />
              <Text style={styles.primaryBtnText}>
                Start Session ({pickedIds.length}{' '}
                {pickedIds.length === 1 ? 'Exercise' : 'Exercises'})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CARD_DARK,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  headerCenter: { alignItems: 'center' },
  stepLabel: {
    color: LIME_INK,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  headerTitle: { color: WHITE, fontSize: 16.5, fontWeight: '800', marginTop: 1 },
  scrollContent: { padding: 16, gap: 12 },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  segmentedGroup: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: CARD_DARK,
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: BORDER,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
  },
  segBtnActive: { backgroundColor: LIME },
  segText: { color: MUTED, fontSize: 11.5, fontWeight: '700' },
  segTextActive: { color: INK, fontWeight: '800' },
  physiqueGroup: {
    flexDirection: 'row',
    backgroundColor: CARD_DARK,
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: BORDER,
  },
  physiqueBtn: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
  },
  physiqueBtnActive: { backgroundColor: M_COLORS.lavender },
  physiqueText: { color: MUTED, fontSize: 11, fontWeight: '700' },
  physiqueTextActive: { color: INK, fontWeight: '800' },
  svgCard: {
    backgroundColor: M_COLORS.bone,
    borderRadius: M_RADII.xl,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  svgHint: {
    color: M_COLORS.boneMuted,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 8,
  },
  selectedBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: LIME,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  selectedChipText: {
    color: INK,
    fontSize: 12.5,
    fontWeight: '800',
  },
  emptySelectionBox: {
    backgroundColor: CARD_DARK,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
  },
  emptySelectionText: {
    color: MUTED,
    fontSize: 12,
    textAlign: 'center',
  },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: 15,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: INK, fontSize: 14.5, fontWeight: '800' },
  microSection: {
    color: MUTED,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginTop: 6,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kindCard: {
    flex: 1,
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: BORDER,
  },
  kindIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: M_COLORS.limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  kindTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  kindHint: { color: MUTED, fontSize: 11.5, marginTop: 3, lineHeight: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    backgroundColor: CARD_DARK,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: BORDER,
  },
  chipActive: { backgroundColor: LIME, borderColor: LIME },
  chipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: INK, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CARD_DARK,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: BORDER,
  },
  searchInput: {
    flex: 1,
    color: WHITE,
    fontSize: 14,
    paddingVertical: 0,
  },
  hChipRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    backgroundColor: CARD_DARK,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: BORDER,
  },
  filterChipActive: { backgroundColor: LIME, borderColor: LIME },
  filterChipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: INK, fontWeight: '800' },
  pickRow: {
    backgroundColor: CARD_DARK,
    borderRadius: 15,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderColor: BORDER,
  },
  pickRowActive: {
    borderColor: LIME,
    backgroundColor: M_COLORS.surfaceElevated,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#454B57',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: LIME,
    borderColor: LIME,
  },
  exName: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  exSub: { color: MUTED, fontSize: 11.5, marginTop: 2 },
  badgePill: {
    backgroundColor: M_COLORS.limeSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  exBadge: {
    color: LIME_INK,
    fontSize: 10.5,
    fontWeight: '800',
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: M_COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
});

/**
 * GymDeck Member Mobile - openGym Complete Training, Planning & Analytics Engine
 * Ported from openGym-main (starter.js, plates.js, onerm.js, progression.js,
 * structuralBalance.js, recovery.js, export-csv.js) with MMKV persistence.
 */

import { MMKV } from 'react-native-mmkv';
import { EXERCISE_DATABASE } from '../ai/exerciseDbService';
import type { ExerciseDbItem } from '../ai/types';

const storage = new MMKV({ id: 'gymdeck_opengym_v1' });
const STATE_KEY = 'opengym_state_v1';

export type WeightUnit = 'kg' | 'lb';
export type ProgressionRule = 'linear' | 'double' | 'rpe' | 'none';
export type OneRmFormula = 'epley' | 'brzycki' | 'lombardi' | 'oconner' | 'mayhew' | 'wathan' | 'lander' | 'weighted';
export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface RoutineExerciseSlot {
  exerciseId: string;
  sets: number;
  targetReps: number;
  repRangeMax?: number;
  restSec: number;
  progression: ProgressionRule;
  isTimed?: boolean;
  targetSec?: number;
}

export interface OpenGymRoutine {
  id: string;
  name: string;
  emoji: string;
  exercises: RoutineExerciseSlot[];
}

export interface GymProfile {
  id: string;
  name: string;
  unit: WeightUnit;
  barWeight: number;
  plates: Record<string, number>; // plate size -> pairs owned
}

export interface LoggedSetEntry {
  setNumber: number;
  weight: number;
  reps: number;
  rir?: number; // 0..4 (RPE 10..6)
  completed: boolean;
  isPr?: boolean;
}

export interface CompletedExerciseLog {
  exerciseId: string;
  exerciseName: string;
  bodyPart: string;
  sets: LoggedSetEntry[];
}

export interface CompletedWorkoutLog {
  id: string;
  routineId?: string;
  routineName: string;
  startedAt: string;
  finishedAt: string;
  durationSec: number;
  totalVolume: number;
  unit: WeightUnit;
  prsHit: number;
  exercises: CompletedExerciseLog[];
}

export interface BodyWeightEntry {
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export interface OpenGymState {
  unit: WeightUnit;
  scheduleMode: 'weekly' | 'rotation';
  weeklySchedule: Partial<Record<WeekdayKey, string>>; // weekday -> routineId
  rotationOrder: string[];
  rotationCursor: number;
  routines: OpenGymRoutine[];
  gyms: GymProfile[];
  activeGymId: string;
  history: CompletedWorkoutLog[];
  bodyWeights: BodyWeightEntry[];
  goalWeightKg: number | null;
  oneRmFormula: OneRmFormula;
}

export interface StarterPlanDef {
  id: string;
  title: string;
  goal: string;
  level: string;
  daysPerWeek: number;
  description: string;
  routines: Array<{
    key: string;
    name: string;
    emoji: string;
    day?: WeekdayKey;
    exercises: RoutineExerciseSlot[];
  }>;
}

export const STARTER_PLANS: StarterPlanDef[] = [
  {
    id: 'ppl',
    title: 'Push / Pull / Legs',
    goal: 'Hypertrophy & Strength',
    level: 'Intermediate',
    daysPerWeek: 3,
    description: 'Pressing on Push, pulling on Pull, and lower-body strength on Legs.',
    routines: [
      {
        key: 'push',
        name: 'Push Day',
        emoji: '🔥',
        day: 'mon',
        exercises: [
          { exerciseId: 'ex_bench_press', sets: 4, targetReps: 8, repRangeMax: 10, restSec: 120, progression: 'double' },
          { exerciseId: 'ex_incline_dumbbell', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_overhead_press', sets: 3, targetReps: 8, repRangeMax: 10, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_lateral_raise', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_tricep_rope_pushdown', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
        ],
      },
      {
        key: 'pull',
        name: 'Pull Day',
        emoji: '🧲',
        day: 'wed',
        exercises: [
          { exerciseId: 'ex_lat_pulldown', sets: 4, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_barbell_bent_row', sets: 4, targetReps: 8, repRangeMax: 10, restSec: 120, progression: 'double' },
          { exerciseId: 'ex_seated_cable_row', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_face_pull', sets: 3, targetReps: 15, repRangeMax: 20, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_barbell_curl', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 60, progression: 'double' },
        ],
      },
      {
        key: 'legs',
        name: 'Legs & Core',
        emoji: '🦵',
        day: 'fri',
        exercises: [
          { exerciseId: 'ex_barbell_squat', sets: 4, targetReps: 6, repRangeMax: 8, restSec: 150, progression: 'linear' },
          { exerciseId: 'ex_romanian_deadlift', sets: 3, targetReps: 8, repRangeMax: 10, restSec: 120, progression: 'double' },
          { exerciseId: 'ex_leg_press', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_leg_extension', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_plank', sets: 3, targetReps: 1, restSec: 60, progression: 'none', isTimed: true, targetSec: 45 },
        ],
      },
    ],
  },
  {
    id: '5x5',
    title: '5×5 Strength',
    goal: 'Maximal Strength',
    level: 'Beginner',
    daysPerWeek: 3,
    description: 'Five sets of five on core barbell lifts with linear weight progression.',
    routines: [
      {
        key: '5x5_a',
        name: 'Workout A (Squat / Bench / Row)',
        emoji: '🏋️',
        day: 'mon',
        exercises: [
          { exerciseId: 'ex_barbell_squat', sets: 5, targetReps: 5, restSec: 180, progression: 'linear' },
          { exerciseId: 'ex_bench_press', sets: 5, targetReps: 5, restSec: 180, progression: 'linear' },
          { exerciseId: 'ex_barbell_bent_row', sets: 5, targetReps: 5, restSec: 150, progression: 'linear' },
        ],
      },
      {
        key: '5x5_b',
        name: 'Workout B (Squat / OHP / Deadlift)',
        emoji: '⚡',
        day: 'wed',
        exercises: [
          { exerciseId: 'ex_barbell_squat', sets: 5, targetReps: 5, restSec: 180, progression: 'linear' },
          { exerciseId: 'ex_overhead_press', sets: 5, targetReps: 5, restSec: 180, progression: 'linear' },
          { exerciseId: 'ex_barbell_deadlift', sets: 1, targetReps: 5, restSec: 180, progression: 'linear' },
        ],
      },
    ],
  },
  {
    id: 'upper_lower',
    title: 'Upper / Lower 4-Day',
    goal: 'Balanced Strength & Size',
    level: 'Intermediate',
    daysPerWeek: 4,
    description: 'Hit every muscle twice a week with focused Upper and Lower sessions.',
    routines: [
      {
        key: 'upper_a',
        name: 'Upper Power',
        emoji: '💪',
        day: 'mon',
        exercises: [
          { exerciseId: 'ex_bench_press', sets: 4, targetReps: 6, repRangeMax: 8, restSec: 120, progression: 'linear' },
          { exerciseId: 'ex_barbell_bent_row', sets: 4, targetReps: 6, repRangeMax: 8, restSec: 120, progression: 'linear' },
          { exerciseId: 'ex_overhead_press', sets: 3, targetReps: 8, repRangeMax: 10, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_hammer_curl', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 60, progression: 'double' },
        ],
      },
      {
        key: 'lower_a',
        name: 'Lower Power',
        emoji: '🦵',
        day: 'tue',
        exercises: [
          { exerciseId: 'ex_barbell_squat', sets: 4, targetReps: 6, repRangeMax: 8, restSec: 150, progression: 'linear' },
          { exerciseId: 'ex_romanian_deadlift', sets: 3, targetReps: 8, repRangeMax: 10, restSec: 120, progression: 'double' },
          { exerciseId: 'ex_bulgarian_split_squat', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_seated_calf_raise', sets: 3, targetReps: 15, repRangeMax: 20, restSec: 60, progression: 'double' },
        ],
      },
      {
        key: 'upper_b',
        name: 'Upper Hypertrophy',
        emoji: '🔥',
        day: 'thu',
        exercises: [
          { exerciseId: 'ex_incline_dumbbell', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_lat_pulldown', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_lateral_raise', sets: 4, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_skullcrusher', sets: 3, targetReps: 10, repRangeMax: 12, restSec: 60, progression: 'double' },
        ],
      },
      {
        key: 'lower_b',
        name: 'Lower Hypertrophy',
        emoji: '⚡',
        day: 'fri',
        exercises: [
          { exerciseId: 'ex_barbell_deadlift', sets: 3, targetReps: 5, restSec: 180, progression: 'linear' },
          { exerciseId: 'ex_leg_press', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 90, progression: 'double' },
          { exerciseId: 'ex_lying_leg_curl', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_hanging_leg_raise', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
        ],
      },
    ],
  },
  {
    id: 'home_bw',
    title: 'Home Bodyweight',
    goal: 'Zero Equipment',
    level: 'Beginner',
    daysPerWeek: 3,
    description: 'Full-body strength and conditioning with zero gym equipment needed.',
    routines: [
      {
        key: 'bw_full',
        name: 'Bodyweight Circuit',
        emoji: '🏠',
        day: 'mon',
        exercises: [
          { exerciseId: 'ex_push_up', sets: 4, targetReps: 12, repRangeMax: 20, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_bulgarian_split_squat', sets: 3, targetReps: 12, repRangeMax: 15, restSec: 60, progression: 'double' },
          { exerciseId: 'ex_plank', sets: 3, targetReps: 1, restSec: 45, progression: 'none', isTimed: true, targetSec: 45 },
          { exerciseId: 'ex_burpee', sets: 3, targetReps: 10, repRangeMax: 15, restSec: 60, progression: 'double' },
        ],
      },
    ],
  },
];

export const DEFAULT_GYMS: GymProfile[] = [
  {
    id: 'gym_commercial',
    name: 'Commercial Gym (kg)',
    unit: 'kg',
    barWeight: 20,
    plates: { '25': 6, '20': 6, '15': 4, '10': 6, '5': 6, '2.5': 4, '1.25': 4 },
  },
  {
    id: 'gym_home',
    name: 'Home Garage (lb)',
    unit: 'lb',
    barWeight: 45,
    plates: { '45': 4, '35': 2, '25': 4, '10': 4, '5': 4, '2.5': 4 },
  },
];

export const PLATE_SIZES: Record<WeightUnit, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 2, 1.5, 1.25, 1, 0.5],
  lb: [45, 35, 25, 15, 10, 5, 2.5, 1.25, 1, 0.5],
};

export const FORMULAS: Record<OneRmFormula, (w: number, r: number) => number> = {
  epley: (w, r) => (r <= 1 ? w : w * (1 + r / 30)),
  brzycki: (w, r) => (r <= 1 ? w : (w * 36) / Math.max(1, 37 - r)),
  lombardi: (w, r) => (r <= 1 ? w : w * Math.pow(r, 0.1)),
  oconner: (w, r) => (r <= 1 ? w : w * (1 + r / 40)),
  mayhew: (w, r) => (r <= 1 ? w : (w * 100) / (52.2 + 41.9 * Math.exp(-0.055 * r))),
  wathan: (w, r) => (r <= 1 ? w : (w * 100) / (48.8 + 53.8 * Math.exp(-0.075 * r))),
  lander: (w, r) => (r <= 1 ? w : (w * 100) / Math.max(10, 101.3 - 2.67123 * r)),
  weighted: (w, r) => {
    if (r <= 1) return w;
    const vals = [
      w * (1 + r / 30),
      (w * 36) / Math.max(1, 37 - r),
      w * Math.pow(r, 0.1),
      w * (1 + r / 40),
      (w * 100) / (52.2 + 41.9 * Math.exp(-0.055 * r)),
      (w * 100) / (48.8 + 53.8 * Math.exp(-0.075 * r)),
      (w * 100) / Math.max(10, 101.3 - 2.67123 * r),
    ];
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  },
};

export function estimate1RM(weight: number, reps: number, formula: OneRmFormula = 'epley'): number {
  if (weight <= 0 || reps <= 0) return 0;
  const cappedReps = Math.min(15, reps);
  return Math.round(FORMULAS[formula](weight, cappedReps) * 10) / 10;
}

/**
 * Ported from openGym plates.js: calculates per-side plate breakdown for a total barbell weight.
 */
export function computePlateBreakdown(
  totalWeight: number,
  gym: GymProfile
): { perSide: Array<{ size: number; count: number }>; remainder: number; barOnly: boolean } {
  if (totalWeight <= gym.barWeight) {
    return { perSide: [], remainder: 0, barOnly: true };
  }
  let targetSide = (totalWeight - gym.barWeight) / 2;
  const available = Object.entries(gym.plates)
    .map(([k, v]) => ({ size: Number(k), pairs: Math.floor(v) }))
    .filter((p) => p.size > 0 && p.pairs > 0)
    .sort((a, b) => b.size - a.size);

  const perSide: Array<{ size: number; count: number }> = [];
  for (const plate of available) {
    if (targetSide + 1e-6 < plate.size) continue;
    const needed = Math.min(plate.pairs, Math.floor((targetSide + 1e-6) / plate.size));
    if (needed > 0) {
      perSide.push({ size: plate.size, count: needed });
      targetSide -= needed * plate.size;
    }
  }
  return {
    perSide,
    remainder: Math.round(targetSide * 2 * 100) / 100,
    barOnly: false,
  };
}

export function formatPlateText(totalWeight: number, gym: GymProfile): string {
  const res = computePlateBreakdown(totalWeight, gym);
  if (res.barOnly) return `Bar only (${gym.barWeight} ${gym.unit})`;
  if (res.perSide.length === 0) return `${totalWeight} ${gym.unit}`;
  const list = res.perSide
    .flatMap((p) => Array.from({ length: p.count }, () => String(p.size)))
    .join(' + ');
  return `${list} ${gym.unit} / side`;
}

export const RIR_OPTIONS = [
  { rir: 4, rpe: 6, label: 'RIR 4 (Warm)', color: '#38BDF8', desc: '4+ reps left in tank' },
  { rir: 3, rpe: 7, label: 'RIR 3 (Moderate)', color: '#4ADE80', desc: '3 reps left in tank' },
  { rir: 2, rpe: 8, label: 'RIR 2 (Solid)', color: '#D4F74E', desc: '2 reps left — ideal hypertrophy' },
  { rir: 1, rpe: 9, label: 'RIR 1 (Hard)', color: '#FBBF24', desc: '1 rep left in tank' },
  { rir: 0, rpe: 10, label: 'RIR 0 (Max)', color: '#FF5E62', desc: 'True failure / max effort' },
];

export const WEEKDAYS: Array<{ key: WeekdayKey; label: string }> = [
  { key: 'mon', label: 'Mon' },
  { key: 'tue', label: 'Tue' },
  { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' },
  { key: 'fri', label: 'Fri' },
  { key: 'sat', label: 'Sat' },
  { key: 'sun', label: 'Sun' },
];

export function getTodayWeekdayKey(): WeekdayKey {
  const day = new Date().getDay(); // 0=sun..6=sat
  const map: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[day];
}

function buildInitialState(): OpenGymState {
  const ppl = STARTER_PLANS[0];
  const routines: OpenGymRoutine[] = ppl.routines.map((r, i) => ({
    id: `rt_${r.key}_${i}`,
    name: r.name,
    emoji: r.emoji,
    exercises: r.exercises,
  }));
  const weeklySchedule: Partial<Record<WeekdayKey, string>> = {};
  ppl.routines.forEach((r, i) => {
    if (r.day) weeklySchedule[r.day] = routines[i].id;
  });
  return {
    unit: 'kg',
    scheduleMode: 'rotation',
    weeklySchedule,
    rotationOrder: routines.map((r) => r.id),
    rotationCursor: 0,
    routines,
    gyms: DEFAULT_GYMS,
    activeGymId: DEFAULT_GYMS[0].id,
    history: [],
    bodyWeights: [],
    goalWeightKg: null,
    oneRmFormula: 'epley',
  };
}

export const OpenGymEngine = {
  getState(): OpenGymState {
    try {
      const raw = storage.getString(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.routines)) {
          return { ...buildInitialState(), ...parsed };
        }
      }
    } catch {
      // ignore
    }
    const init = buildInitialState();
    this.saveState(init);
    return init;
  },

  saveState(state: OpenGymState): void {
    storage.set(STATE_KEY, JSON.stringify(state));
  },

  getActiveGym(state: OpenGymState): GymProfile {
    return state.gyms.find((g) => g.id === state.activeGymId) ?? state.gyms[0];
  },

  loadStarterPlan(planId: string): OpenGymState {
    const state = this.getState();
    const plan = STARTER_PLANS.find((p) => p.id === planId);
    if (!plan) return state;

    const now = Date.now();
    const routines: OpenGymRoutine[] = plan.routines.map((r, i) => ({
      id: `rt_${r.key}_${now}_${i}`,
      name: r.name,
      emoji: r.emoji,
      exercises: r.exercises,
    }));
    const weeklySchedule: Partial<Record<WeekdayKey, string>> = {};
    plan.routines.forEach((r, i) => {
      if (r.day) weeklySchedule[r.day] = routines[i].id;
    });

    const next: OpenGymState = {
      ...state,
      routines,
      weeklySchedule,
      rotationOrder: routines.map((r) => r.id),
      rotationCursor: 0,
    };
    this.saveState(next);
    return next;
  },

  getNextRecommendedRoutine(state: OpenGymState): OpenGymRoutine | null {
    if (!state.routines.length) return null;
    if (state.scheduleMode === 'weekly') {
      const todayKey = getTodayWeekdayKey();
      const id = state.weeklySchedule[todayKey];
      if (id) {
        return state.routines.find((r) => r.id === id) ?? null;
      }
      return null;
    }
    const rotId = state.rotationOrder[state.rotationCursor % state.rotationOrder.length];
    return state.routines.find((r) => r.id === rotId) ?? state.routines[0];
  },

  getLastExercisePerformance(
    state: OpenGymState,
    exerciseId: string
  ): CompletedExerciseLog | null {
    for (const workout of state.history) {
      const found = workout.exercises.find((e) => e.exerciseId === exerciseId);
      if (found && found.sets.some((s) => s.completed)) {
        return found;
      }
    }
    return null;
  },

  getProgressionSuggestion(
    state: OpenGymState,
    slot: RoutineExerciseSlot
  ): { suggestedWeight: number; reason: string } {
    const last = this.getLastExercisePerformance(state, slot.exerciseId);
    const step = state.unit === 'lb' ? 5 : 2.5;
    if (!last || last.sets.length === 0) {
      return { suggestedWeight: 0, reason: 'First session — pick a comfortable starting load' };
    }
    const completed = last.sets.filter((s) => s.completed);
    if (!completed.length) {
      return { suggestedWeight: 0, reason: 'No completed sets last time' };
    }
    const maxWeight = Math.max(...completed.map((s) => s.weight));
    if (maxWeight <= 0) {
      return { suggestedWeight: 0, reason: 'Bodyweight — aim to beat last reps' };
    }

    const repCap = slot.repRangeMax ?? slot.targetReps;
    const allHitTop = completed.every((s) => s.reps >= repCap);
    const anyMissed = completed.some((s) => s.reps < slot.targetReps);

    if (slot.progression === 'linear' && !anyMissed) {
      return {
        suggestedWeight: maxWeight + step,
        reason: `Hit all ${slot.targetReps} reps last time → +${step} ${state.unit}`,
      };
    }
    if (slot.progression === 'double' && allHitTop) {
      return {
        suggestedWeight: maxWeight + step,
        reason: `Hit top of ${slot.targetReps}-${repCap} range → +${step} ${state.unit}`,
      };
    }
    if (anyMissed) {
      return {
        suggestedWeight: maxWeight,
        reason: `Repeat ${maxWeight} ${state.unit} until all ${slot.targetReps} reps are clean`,
      };
    }
    return {
      suggestedWeight: maxWeight,
      reason: `Stay at ${maxWeight} ${state.unit} and push for ${repCap} reps`,
    };
  },

  getBest1RM(state: OpenGymState, exerciseId: string): number {
    let best = 0;
    for (const w of state.history) {
      for (const ex of w.exercises) {
        if (ex.exerciseId !== exerciseId) continue;
        for (const s of ex.sets) {
          if (!s.completed || s.weight <= 0 || s.reps <= 0) continue;
          const est = estimate1RM(s.weight, s.reps, state.oneRmFormula);
          if (est > best) best = est;
        }
      }
    }
    return best;
  },

  getSubstituteExercises(exerciseId: string): ExerciseDbItem[] {
    const current = EXERCISE_DATABASE.find((e) => e.id === exerciseId);
    if (!current) return EXERCISE_DATABASE.slice(0, 8);
    return EXERCISE_DATABASE.filter(
      (e) => e.id !== exerciseId && e.bodyPart === current.bodyPart
    );
  },

  recordWorkout(log: CompletedWorkoutLog): OpenGymState {
    const state = this.getState();
    const nextCursor =
      state.rotationOrder.length > 0
        ? (state.rotationCursor + 1) % state.rotationOrder.length
        : 0;
    const next: OpenGymState = {
      ...state,
      history: [log, ...state.history].slice(0, 200),
      rotationCursor: log.routineId ? nextCursor : state.rotationCursor,
    };
    this.saveState(next);
    return next;
  },

  logBodyWeight(weightKg: number): OpenGymState {
    const state = this.getState();
    const today = new Date().toISOString().slice(0, 10);
    const filtered = state.bodyWeights.filter((b) => b.date !== today);
    const next: OpenGymState = {
      ...state,
      bodyWeights: [{ date: today, weightKg }, ...filtered].slice(0, 365),
    };
    this.saveState(next);
    return next;
  },

  getMuscleVolumeLast7Days(state: OpenGymState): Record<string, number> {
    const cutoff = Date.now() - 7 * 86400 * 1000;
    const counts: Record<string, number> = {
      Chest: 0,
      Back: 0,
      Legs: 0,
      Shoulders: 0,
      Arms: 0,
      Core: 0,
    };
    for (const w of state.history) {
      if (new Date(w.finishedAt).getTime() < cutoff) continue;
      for (const ex of w.exercises) {
        const completedSets = ex.sets.filter((s) => s.completed).length;
        if (counts[ex.bodyPart] !== undefined) {
          counts[ex.bodyPart] += completedSets;
        }
      }
    }
    return counts;
  },

  getStructuralBalance(state: OpenGymState) {
    const squat = this.getBest1RM(state, 'ex_barbell_squat');
    const bench = this.getBest1RM(state, 'ex_bench_press');
    const deadlift = this.getBest1RM(state, 'ex_barbell_deadlift');
    const ohp = this.getBest1RM(state, 'ex_overhead_press');
    const row = this.getBest1RM(state, 'ex_barbell_bent_row');

    return [
      {
        label: 'Bench : Squat',
        actual: squat > 0 && bench > 0 ? Number((bench / squat).toFixed(2)) : null,
        target: '0.75',
        detail: 'Upper push vs. lower strength',
      },
      {
        label: 'OHP : Bench',
        actual: bench > 0 && ohp > 0 ? Number((ohp / bench).toFixed(2)) : null,
        target: '0.65',
        detail: 'Shoulder press vs. bench press',
      },
      {
        label: 'Row : Bench',
        actual: bench > 0 && row > 0 ? Number((row / bench).toFixed(2)) : null,
        target: '0.90',
        detail: 'Horizontal pull vs. push balance',
      },
      {
        label: 'Deadlift : Squat',
        actual: squat > 0 && deadlift > 0 ? Number((deadlift / squat).toFixed(2)) : null,
        target: '1.25',
        detail: 'Posterior chain vs. quad squat',
      },
    ];
  },

  getHeatmap84Days(state: OpenGymState): Array<{ date: string; volume: number; count: number }> {
    const byDate: Record<string, { volume: number; count: number }> = {};
    for (const w of state.history) {
      const d = w.finishedAt.slice(0, 10);
      if (!byDate[d]) byDate[d] = { volume: 0, count: 0 };
      byDate[d].volume += w.totalVolume;
      byDate[d].count += 1;
    }
    const out: Array<{ date: string; volume: number; count: number }> = [];
    for (let i = 83; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
      out.push({ date: dt, ...(byDate[dt] ?? { volume: 0, count: 0 }) });
    }
    return out;
  },

  exportCsv(state: OpenGymState): string {
    const rows = ['Date,Routine,Exercise,Set,Weight,Unit,Reps,RIR,Volume'];
    for (const w of state.history) {
      for (const ex of w.exercises) {
        for (const s of ex.sets) {
          if (!s.completed) continue;
          rows.push(
            [
              w.finishedAt.slice(0, 10),
              `"${w.routineName.replace(/"/g, '""')}"`,
              `"${ex.exerciseName.replace(/"/g, '""')}"`,
              s.setNumber,
              s.weight,
              w.unit,
              s.reps,
              s.rir ?? '',
              Math.round(s.weight * s.reps),
            ].join(',')
          );
        }
      }
    }
    return rows.join('\n');
  },
};

/**
 * GymDeck Member Mobile - GymMane Engine
 * Ported from GymMane-main (awards.dart, measures_screen.dart, notes_screen.dart,
 * recap_screen.dart, calculators, circuit_screen.dart, train_screen.dart)
 */

import { MMKV } from 'react-native-mmkv';
import { EXERCISE_DATABASE } from '../ai/exerciseDbService';
import type { ExerciseDbItem } from '../ai/types';
import { OpenGymEngine } from '../opengym/openGymEngine';
import { RunTrackerService } from '../runTrackerService';

const storage = new MMKV({ id: 'gymdeck_gymmane_v1' });
const MEASURES_KEY = 'gymmane_measures_v1';
const NOTES_KEY = 'gymmane_notes_v1';

export type BodyMapMuscle =
  | 'Chest'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Abs'
  | 'Obliques'
  | 'Quads'
  | 'Hamstrings'
  | 'Calves'
  | 'Glutes'
  | 'Lats'
  | 'Upper Back'
  | 'Lower Back';

export interface BodyMeasureEntry {
  id: string;
  date: string; // YYYY-MM-DD
  neckCm?: number;
  shouldersCm?: number;
  chestCm?: number;
  bicepCm?: number;
  forearmCm?: number;
  waistCm?: number;
  hipsCm?: number;
  thighCm?: number;
  calfCm?: number;
  bodyFatPct?: number;
}

export interface JournalNoteEntry {
  id: string;
  createdAt: string;
  title: string;
  body: string;
  tag: 'Training' | 'Recovery' | 'PR' | 'Nutrition';
}

export interface GymManeAward {
  id: string;
  badge: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

export const MUSCLE_TO_BODYPART: Record<BodyMapMuscle, string[]> = {
  Chest: ['Chest'],
  Shoulders: ['Shoulders'],
  Biceps: ['Arms'],
  Triceps: ['Arms'],
  Forearms: ['Arms'],
  Abs: ['Core'],
  Obliques: ['Core'],
  Quads: ['Legs'],
  Hamstrings: ['Legs'],
  Calves: ['Legs'],
  Glutes: ['Legs'],
  Lats: ['Back'],
  'Upper Back': ['Back', 'Shoulders'],
  'Lower Back': ['Back', 'Legs'],
};

const MUSCLE_KEYWORDS: Record<BodyMapMuscle, string[]> = {
  Chest: ['chest', 'pec', 'bench', 'fly', 'push-up'],
  Shoulders: ['deltoid', 'shoulder', 'press', 'lateral raise', 'upright'],
  Biceps: ['bicep', 'curl'],
  Triceps: ['tricep', 'skull', 'pushdown', 'dip', 'extension'],
  Forearms: ['forearm', 'brachialis', 'hammer', 'wrist', 'farmer', 'curl'],
  Abs: ['rectus abdominis', 'abdominal', 'deep core', 'crunch', 'plank', 'leg raise', 'ab '],
  Obliques: ['oblique', 'twist', 'woodchop', 'side', 'core'],
  Quads: ['quad', 'squat', 'lunge', 'leg press', 'leg extension', 'split'],
  Hamstrings: ['hamstring', 'romanian', 'rdl', 'leg curl', 'good morning'],
  Calves: ['calves', 'calf', 'soleus'],
  Glutes: ['glute', 'hip thrust', 'bridge', 'posterior chain', 'squat', 'lunge'],
  Lats: ['latissimus', 'lat', 'pull-up', 'chin-up', 'pulldown', 'row'],
  'Upper Back': ['trapezius', 'rhomboid', 'mid-back', 'rear deltoid', 'face pull', 'shrug', 'row'],
  'Lower Back': ['erector', 'lower back', 'deadlift', 'hyperextension', 'back extension', 'posterior chain'],
};

export function getExercisesForMuscles(muscles: BodyMapMuscle[]): ExerciseDbItem[] {
  if (!muscles.length) return EXERCISE_DATABASE;

  const matched = EXERCISE_DATABASE.filter((ex) => {
    const haystack = `${ex.name} ${ex.targetMuscle} ${ex.secondaryMuscles.join(' ')}`.toLowerCase();
    return muscles.some((m) => {
      const allowedParts = MUSCLE_TO_BODYPART[m] ?? [];
      if (!allowedParts.includes(ex.bodyPart)) return false;
      const keywords = MUSCLE_KEYWORDS[m] ?? [];
      return keywords.some((kw) => haystack.includes(kw));
    });
  });

  if (matched.length > 0) return matched;

  // Fallback to broad bodyPart match if a niche sub-muscle yielded no keyword hits
  const targetParts = new Set(muscles.flatMap((m) => MUSCLE_TO_BODYPART[m] ?? []));
  return EXERCISE_DATABASE.filter((ex) => targetParts.has(ex.bodyPart));
}

export function computeWarmupRamp(workingWeight: number, barWeight = 20) {
  if (workingWeight <= barWeight) {
    return [{ label: 'Warmup', weight: barWeight, reps: 10 }];
  }
  const round2_5 = (v: number) => Math.max(barWeight, Math.round(v / 2.5) * 2.5);
  return [
    { label: 'Bar Warmup', weight: barWeight, reps: 10 },
    { label: '50% Ramp', weight: round2_5(workingWeight * 0.5), reps: 6 },
    { label: '70% Ramp', weight: round2_5(workingWeight * 0.7), reps: 4 },
    { label: '85% Primer', weight: round2_5(workingWeight * 0.85), reps: 2 },
  ];
}

export function computeTdeeAndMacros(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: 'male' | 'female',
  activityMultiplier: number,
  goal: 'cut' | 'maintain' | 'bulk'
) {
  const bmr =
    sex === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  const tdee = Math.round(bmr * activityMultiplier);
  const targetKcal =
    goal === 'cut' ? tdee - 400 : goal === 'bulk' ? tdee + 300 : tdee;
  const proteinG = Math.round(weightKg * 2.0);
  const fatG = Math.round((targetKcal * 0.25) / 9);
  const carbsG = Math.max(
    50,
    Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4)
  );
  return { bmr: Math.round(bmr), tdee, targetKcal, proteinG, carbsG, fatG };
}

export function computeNavyBodyFat(
  sex: 'male' | 'female',
  heightCm: number,
  neckCm: number,
  waistCm: number,
  hipsCm = 95
): number {
  if (heightCm <= 0 || neckCm <= 0 || waistCm <= neckCm) return 0;
  if (sex === 'male') {
    const bf =
      495 /
        (1.0324 -
          0.19077 * Math.log10(waistCm - neckCm) +
          0.15456 * Math.log10(heightCm)) -
      450;
    return Math.max(3, Math.min(55, Math.round(bf * 10) / 10));
  }
  const bf =
    495 /
      (1.29579 -
        0.35004 * Math.log10(Math.max(1, waistCm + hipsCm - neckCm)) +
        0.221 * Math.log10(heightCm)) -
    450;
  return Math.max(6, Math.min(60, Math.round(bf * 10) / 10));
}

export function computeDotsScore(totalKg: number, bodyWeightKg: number, sex: 'male' | 'female'): number {
  if (totalKg <= 0 || bodyWeightKg < 30) return 0;
  const bw = Math.min(210, Math.max(40, bodyWeightKg));
  const c =
    sex === 'male'
      ? [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093]
      : [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706];
  const denom =
    c[0] +
    c[1] * bw +
    c[2] * bw ** 2 +
    c[3] * bw ** 3 +
    c[4] * bw ** 4;
  return Math.round(((totalKg * 500) / Math.max(1, denom)) * 10) / 10;
}

export const GymManeEngine = {
  getMeasures(): BodyMeasureEntry[] {
    try {
      const raw = storage.getString(MEASURES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveMeasure(entry: BodyMeasureEntry): BodyMeasureEntry[] {
    const existing = this.getMeasures().filter((m) => m.date !== entry.date);
    const updated = [entry, ...existing].slice(0, 120);
    storage.set(MEASURES_KEY, JSON.stringify(updated));
    return updated;
  },

  getNotes(): JournalNoteEntry[] {
    try {
      const raw = storage.getString(NOTES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignore
    }
    return [];
  },

  addNote(title: string, body: string, tag: JournalNoteEntry['tag']): JournalNoteEntry[] {
    const note: JournalNoteEntry = {
      id: `note_${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: title.trim() || 'Workout Note',
      body: body.trim(),
      tag,
    };
    const updated = [note, ...this.getNotes()].slice(0, 200);
    storage.set(NOTES_KEY, JSON.stringify(updated));
    return updated;
  },

  deleteNote(id: string): JournalNoteEntry[] {
    const updated = this.getNotes().filter((n) => n.id !== id);
    storage.set(NOTES_KEY, JSON.stringify(updated));
    return updated;
  },

  getGamificationStats() {
    const ogState = OpenGymEngine.getState();
    const runs = RunTrackerService.getHistory();
    const totalSessions = ogState.history.length + runs.length;
    const totalVolume = ogState.history.reduce((a, w) => a + w.totalVolume, 0);
    const totalPrs = ogState.history.reduce((a, w) => a + w.prsHit, 0);
    const runKm = runs.reduce((a, r) => a + r.distanceMeters / 1000, 0);

    const xp = totalSessions * 120 + Math.round(totalVolume / 50) + totalPrs * 60 + Math.round(runKm * 30);
    const level = Math.floor(xp / 500) + 1;
    const levelTitle =
      level >= 20 ? 'Legend' : level >= 12 ? 'Titan' : level >= 7 ? 'Steel' : level >= 3 ? 'Iron' : 'Rookie';
    const nextLevelXp = level * 500;

    const awards: GymManeAward[] = [
      {
        id: 'first_session',
        badge: '🏋️',
        title: 'First Iron',
        description: 'Complete your first logged workout or GPS run',
        unlocked: totalSessions >= 1,
        progressText: `${Math.min(1, totalSessions)}/1`,
      },
      {
        id: 'ten_sessions',
        badge: '🔥',
        title: 'Consistent 10',
        description: 'Log 10 total training sessions',
        unlocked: totalSessions >= 10,
        progressText: `${Math.min(10, totalSessions)}/10`,
      },
      {
        id: 'vol_10k',
        badge: '⚡',
        title: '10,000 Club',
        description: 'Lift 10,000 kg/lb lifetime volume',
        unlocked: totalVolume >= 10000,
        progressText: `${Math.min(10000, Math.round(totalVolume))}/10,000`,
      },
      {
        id: 'pr_hunter',
        badge: '🏆',
        title: 'PR Hunter',
        description: 'Set 5 personal records across any lift',
        unlocked: totalPrs >= 5,
        progressText: `${Math.min(5, totalPrs)}/5`,
      },
      {
        id: 'runner_10k',
        badge: '🏃',
        title: 'Road Runner',
        description: 'Run 10 km total on GPS tracker',
        unlocked: runKm >= 10,
        progressText: `${Math.min(10, Number(runKm.toFixed(1)))}/10 km`,
      },
      {
        id: 'journaler',
        badge: '📓',
        title: 'Mindful Lifter',
        description: 'Write 3 training journal notes',
        unlocked: this.getNotes().length >= 3,
        progressText: `${Math.min(3, this.getNotes().length)}/3`,
      },
    ];

    return {
      xp,
      level,
      levelTitle,
      nextLevelXp,
      totalSessions,
      totalVolume,
      totalPrs,
      runKm,
      awards,
    };
  },

  getMonthlyRecap() {
    const ogState = OpenGymEngine.getState();
    const runs = RunTrackerService.getHistory();
    const monthPrefix = new Date().toISOString().slice(0, 7); // YYYY-MM

    const monthWorkouts = ogState.history.filter((w) =>
      w.finishedAt.startsWith(monthPrefix)
    );
    const monthRuns = runs.filter((r) => r.startedAt.startsWith(monthPrefix));
    const volume = monthWorkouts.reduce((a, w) => a + w.totalVolume, 0);
    const prs = monthWorkouts.reduce((a, w) => a + w.prsHit, 0);
    const km = monthRuns.reduce((a, r) => a + r.distanceMeters / 1000, 0);

    const muscleCounts: Record<string, number> = {};
    for (const w of monthWorkouts) {
      for (const ex of w.exercises) {
        muscleCounts[ex.bodyPart] =
          (muscleCounts[ex.bodyPart] ?? 0) +
          ex.sets.filter((s) => s.completed).length;
      }
    }
    const topMuscle =
      Object.entries(muscleCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Full Body';

    return {
      monthLabel: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      sessions: monthWorkouts.length + monthRuns.length,
      volume: Math.round(volume),
      unit: ogState.unit,
      prs,
      runKm: Number(km.toFixed(1)),
      topMuscle,
    };
  },
};

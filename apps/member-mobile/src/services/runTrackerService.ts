/**
 * GymDeck Member Mobile - RunnerUp-Grade GPS Running, Intervals & Audio Cue Engine
 * Modeled after runnerup-master:
 * - High-accuracy GPS Haversine distance, smoothed current pace, avg pace, elevation gain
 * - Free Run, Target Distance, Target Pace, and structured Interval Workouts
 * - Multilingual Audio Cues (English, Hindi, Bengali) via expo-speech
 * - Split/Lap tracking, Personal Bests, MMKV history, and GPX 1.1 export
 */

import * as Speech from 'expo-speech';
import { MMKV } from 'react-native-mmkv';
import { TutorialLanguage, TUTORIAL_LANGUAGE_META } from './ai/exerciseTranslations';
import { VoiceCoachService } from './ai/voiceCoachService';

const storage = new MMKV({ id: 'gymdeck_run_tracker_v1' });
const RUN_HISTORY_KEY = 'run_history_v1';
const RUN_PREFS_KEY = 'run_prefs_v1';

export type RunMode = 'free' | 'target_distance' | 'target_pace' | 'intervals';
export type AudioCueIntervalMeters = 0 | 500 | 1000;

export interface GpsPoint {
  latitude: number;
  longitude: number;
  altitude: number | null;
  speed: number | null; // m/s
  timestamp: number;
}

export interface RunSplit {
  splitNumber: number;
  distanceMeters: number;
  durationSec: number;
  paceSecPerKm: number;
}

export interface IntervalStep {
  id: string;
  label: string;
  kind: 'warmup' | 'work' | 'rest' | 'cooldown';
  durationSec: number;
}

export interface IntervalWorkoutPreset {
  id: string;
  name: string;
  subtitle: string;
  steps: IntervalStep[];
}

export interface RunSessionRecord {
  id: string;
  startedAt: string;
  mode: RunMode;
  title: string;
  distanceMeters: number;
  durationSec: number;
  avgPaceSecPerKm: number;
  elevationGainMeters: number;
  caloriesBurned: number;
  splits: RunSplit[];
  points: GpsPoint[];
}

export interface RunTrackerPrefs {
  audioCueMeters: AudioCueIntervalMeters;
  targetDistanceKm: number;
  targetPaceSecPerKm: number;
  language: TutorialLanguage;
}

export const DEFAULT_RUN_PREFS: RunTrackerPrefs = {
  audioCueMeters: 1000,
  targetDistanceKm: 5,
  targetPaceSecPerKm: 330, // 5:30 /km
  language: 'en',
};

export function buildIntervalSteps(
  warmupSec: number,
  workSec: number,
  restSec: number,
  repeats: number,
  cooldownSec: number
): IntervalStep[] {
  const steps: IntervalStep[] = [];
  if (warmupSec > 0) {
    steps.push({ id: 'warmup', label: 'Warmup Jog', kind: 'warmup', durationSec: warmupSec });
  }
  for (let i = 1; i <= repeats; i++) {
    steps.push({
      id: `work_${i}`,
      label: `Sprint ${i}/${repeats}`,
      kind: 'work',
      durationSec: workSec,
    });
    if (restSec > 0 && i < repeats) {
      steps.push({
        id: `rest_${i}`,
        label: `Recover ${i}/${repeats}`,
        kind: 'rest',
        durationSec: restSec,
      });
    }
  }
  if (cooldownSec > 0) {
    steps.push({ id: 'cooldown', label: 'Cooldown Walk', kind: 'cooldown', durationSec: cooldownSec });
  }
  return steps;
}

export const INTERVAL_PRESETS: IntervalWorkoutPreset[] = [
  {
    id: 'hiit_30_30',
    name: 'HIIT 30/30 × 8',
    subtitle: '2m warmup • 8×(30s fast / 30s jog) • 2m cooldown',
    steps: buildIntervalSteps(120, 30, 30, 8, 120),
  },
  {
    id: 'tabata_run',
    name: 'Speed Surge 60/45 × 6',
    subtitle: '3m warmup • 6×(60s hard / 45s easy) • 2m cooldown',
    steps: buildIntervalSteps(180, 60, 45, 6, 120),
  },
  {
    id: 'tempo_blocks',
    name: 'Tempo Cruise 3m/1m × 4',
    subtitle: '3m warmup • 4×(3m threshold / 1m walk) • 2m cooldown',
    steps: buildIntervalSteps(180, 180, 60, 4, 120),
  },
];

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatPace(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) {
    return '--:--';
  }
  const total = Math.round(secPerKm);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function estimateRunCalories(distanceMeters: number, weightKg = 72): number {
  const km = distanceMeters / 1000;
  return Math.round(km * weightKg * 1.036);
}

export function buildGpxExport(run: RunSessionRecord): string {
  const trkpts = run.points
    .map(
      (pt) =>
        `      <trkpt lat="${pt.latitude.toFixed(6)}" lon="${pt.longitude.toFixed(6)}">${
          pt.altitude != null ? `<ele>${pt.altitude.toFixed(1)}</ele>` : ''
        }<time>${new Date(pt.timestamp).toISOString()}</time></trkpt>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="GymDeck RunnerUp Engine" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${run.title}</name>
    <time>${run.startedAt}</time>
  </metadata>
  <trk>
    <name>${run.title}</name>
    <type>running</type>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
}

export const RunTrackerService = {
  getPrefs(): RunTrackerPrefs {
    try {
      const raw = storage.getString(RUN_PREFS_KEY);
      if (raw) {
        return { ...DEFAULT_RUN_PREFS, ...JSON.parse(raw) };
      }
    } catch {
      // ignore parse errors
    }
    return {
      ...DEFAULT_RUN_PREFS,
      language: VoiceCoachService.getPreferredLanguage(),
    };
  },

  savePrefs(prefs: RunTrackerPrefs): void {
    storage.set(RUN_PREFS_KEY, JSON.stringify(prefs));
  },

  getHistory(): RunSessionRecord[] {
    try {
      const raw = storage.getString(RUN_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveRun(record: RunSessionRecord): RunSessionRecord[] {
    const existing = this.getHistory();
    const updated = [record, ...existing].slice(0, 100);
    storage.set(RUN_HISTORY_KEY, JSON.stringify(updated));
    return updated;
  },

  deleteRun(id: string): RunSessionRecord[] {
    const updated = this.getHistory().filter((r) => r.id !== id);
    storage.set(RUN_HISTORY_KEY, JSON.stringify(updated));
    return updated;
  },

  getPersonalBests(history: RunSessionRecord[]) {
    const totalMeters = history.reduce((acc, r) => acc + r.distanceMeters, 0);
    const longestRun = history.reduce<RunSessionRecord | null>(
      (best, r) => (!best || r.distanceMeters > best.distanceMeters ? r : best),
      null
    );
    const fastestAvg = history
      .filter((r) => r.distanceMeters >= 500 && r.avgPaceSecPerKm > 0)
      .reduce<RunSessionRecord | null>(
        (best, r) => (!best || r.avgPaceSecPerKm < best.avgPaceSecPerKm ? r : best),
        null
      );
    return {
      totalKm: totalMeters / 1000,
      totalRuns: history.length,
      longestKm: longestRun ? longestRun.distanceMeters / 1000 : 0,
      bestPaceSecPerKm: fastestAvg ? fastestAvg.avgPaceSecPerKm : 0,
    };
  },

  async speakSplitCue(
    distanceMeters: number,
    durationSec: number,
    splitPaceSecPerKm: number,
    language: TutorialLanguage
  ): Promise<void> {
    const km = (distanceMeters / 1000).toFixed(2).replace(/\.00$/, '');
    const mins = Math.floor(durationSec / 60);
    const secs = Math.floor(durationSec % 60);
    const pMin = Math.floor(splitPaceSecPerKm / 60);
    const pSec = Math.round(splitPaceSecPerKm % 60);

    let message = '';
    if (language === 'hi') {
      message = `${km} किलोमीटर पूरे हुए। समय ${mins} मिनट ${secs} सेकंड। गति ${pMin} मिनट ${pSec} सेकंड प्रति किलोमीटर।`;
    } else if (language === 'bn') {
      message = `${km} কিলোমিটার সম্পূর্ণ হয়েছে। সময় ${mins} মিনিট ${secs} সেকেন্ড। গতি ${pMin} মিনিট ${pSec} সেকেন্ড প্রতি কিলোমিটার।`;
    } else {
      message = `Distance ${km} kilometers. Time ${mins} minutes ${secs} seconds. Pace ${pMin} minutes ${pSec} seconds per kilometer.`;
    }

    const locale = TUTORIAL_LANGUAGE_META[language].speechLocale;
    const voice = await VoiceCoachService.findBestVoice(locale);
    Speech.stop();
    Speech.speak(message, {
      language: locale,
      voice,
      rate: language === 'en' ? 0.98 : 0.92,
    });
  },

  async speakIntervalCue(
    step: IntervalStep,
    language: TutorialLanguage
  ): Promise<void> {
    let message = step.label;
    if (language === 'hi') {
      if (step.kind === 'warmup') message = `वॉर्मअप शुरू करें, ${step.durationSec} सेकंड।`;
      else if (step.kind === 'work') message = `तेज़ दौड़ें! ${step.label}, ${step.durationSec} सेकंड।`;
      else if (step.kind === 'rest') message = `आराम करें, धीमी जॉगिंग, ${step.durationSec} सेकंड।`;
      else message = `कूलडाउन शुरू करें, ${step.durationSec} सेकंड।`;
    } else if (language === 'bn') {
      if (step.kind === 'warmup') message = `ওয়ার্মআপ শুরু করুন, ${step.durationSec} সেকেন্ড।`;
      else if (step.kind === 'work') message = `জোরে দৌড়ান! ${step.label}, ${step.durationSec} সেকেন্ড।`;
      else if (step.kind === 'rest') message = `বিশ্রাম নিন, হালকা হাঁটুন, ${step.durationSec} সেকেন্ড।`;
      else message = `কুলডাউন শুরু করুন, ${step.durationSec} সেকেন্ড।`;
    } else {
      if (step.kind === 'warmup') message = `Warmup started for ${step.durationSec} seconds.`;
      else if (step.kind === 'work') message = `Go! ${step.label} for ${step.durationSec} seconds.`;
      else if (step.kind === 'rest') message = `Recover! Easy pace for ${step.durationSec} seconds.`;
      else message = `Cooldown started for ${step.durationSec} seconds.`;
    }

    const locale = TUTORIAL_LANGUAGE_META[language].speechLocale;
    const voice = await VoiceCoachService.findBestVoice(locale);
    Speech.stop();
    Speech.speak(message, {
      language: locale,
      voice,
      rate: language === 'en' ? 0.98 : 0.92,
    });
  },
};

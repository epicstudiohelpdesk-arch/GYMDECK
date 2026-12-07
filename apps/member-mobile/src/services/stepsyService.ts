/**
 * GymDeck Member Mobile - Stepsy Activity, Hardware Pedometer & Analytics Engine
 * Ported from stepsy-master (Util.kt, StreakCalculator.kt, AchievementsData.kt, DayPartsPanel.kt, ReportCompute.kt)
 * Connects natively to Apple CoreMotion CMPedometer via StepsyPedometer bridge + offline MMKV storage.
 */

import { NativeModules, NativeEventEmitter, Platform, PermissionsAndroid } from 'react-native';
import { MMKV } from 'react-native-mmkv';

export type UnitSystem = 'METRIC' | 'IMPERIAL';
export type ReportPeriodKind = 'WEEK' | 'MONTH' | 'SEVEN' | 'THIRTY';

export interface StepsySettings {
  dailyGoal: number; // default 10000
  heightCm: number; // default 174 -> 72.2cm stride
  weightKg: number; // default 72
  stepLengthCm: number;
  unitSystem: UnitSystem;
  isPaused: boolean;
  pausedUntilMs: number | null;
}

export interface StepsyDayEntry {
  date: string; // YYYY-MM-DD
  steps: number;
  hourly?: number[]; // 24 slots
}

export interface MilestoneItem {
  target: number;
  badge: string;
  label: string;
  unlocked: boolean;
  unlockedDate?: string;
}

export interface AchievementStats {
  totalSteps: number;
  daysTracked: number;
  avgStepsPerDay: number;
  goalReachedDays: number;
  currentStreak: number;
  longestStreak: { days: number; start: string; end: string } | null;
  top3Days: Array<{ date: string; steps: number }>;
  bestWeek: { steps: number; start: string; end: string } | null;
  bestMonth: { month: string; steps: number } | null;
  milestones: MilestoneItem[];
  nextMilestone: { target: number; badge: string; label: string; remaining: number; pct: number } | null;
}

export interface DayPartsBreakdown {
  morning: { label: string; steps: number; pct: number };
  afternoon: { label: string; steps: number; pct: number };
  evening: { label: string; steps: number; pct: number };
  night: { label: string; steps: number; pct: number };
}

export interface PeriodReportResult {
  kind: ReportPeriodKind;
  totalSteps: number;
  avgPerDay: number;
  goalDays: number;
  bestDay: { date: string; steps: number } | null;
  bars: Array<{ label: string; date: string; steps: number }>;
  insights: string[];
}

export const STEPS_GOAL_PRESETS = [0, 5000, 7000, 10000];

export const STEPS_MILESTONES = [
  10_000, 50_000, 100_000, 500_000, 750_000,
  1_000_000, 1_500_000, 2_000_000, 3_000_000,
  4_000_000, 5_000_000, 6_000_000, 7_000_000,
  8_000_000, 9_000_000, 10_000_000, 12_500_000,
  15_000_000, 17_500_000, 20_000_000,
];

const MILES_PER_KM = 0.621371;

export function getMilestoneBadge(steps: number): string {
  if (steps >= 20_000_000) return '♾️';
  if (steps >= 17_500_000) return '🛸';
  if (steps >= 15_000_000) return '👽';
  if (steps >= 12_500_000) return '👑';
  if (steps >= 10_000_000) return '🦄';
  if (steps >= 9_000_000) return '💀';
  if (steps >= 8_000_000) return '🐉';
  if (steps >= 7_000_000) return '💫';
  if (steps >= 6_000_000) return '🏆';
  if (steps >= 5_000_000) return '💎';
  if (steps >= 4_000_000) return '👻';
  if (steps >= 3_000_000) return '🚀';
  if (steps >= 2_000_000) return '🥇';
  if (steps >= 1_500_000) return '🧭';
  if (steps >= 1_000_000) return '🗿';
  if (steps >= 750_000) return '🍀';
  if (steps >= 500_000) return '🌟';
  if (steps >= 100_000) return '🔥';
  if (steps >= 50_000) return '💪';
  return '🎯';
}

export function formatShortSteps(steps: number): string {
  if (steps >= 1_000_000) {
    const m = steps / 1_000_000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`;
  }
  if (steps >= 1_000) {
    return `${Math.round(steps / 1_000)}k`;
  }
  return String(steps);
}

export function estimatedStepLengthCm(heightCm: number): number {
  return Math.round(heightCm * 0.415 * 10) / 10;
}

export function stepsToDistance(
  steps: number,
  stepLengthCm: number,
  unitSystem: UnitSystem
): { value: number; formatted: string; unit: string } {
  const km = (steps * stepLengthCm) / 100000;
  const val = unitSystem === 'IMPERIAL' ? km * MILES_PER_KM : km;
  const unit = unitSystem === 'IMPERIAL' ? 'mi' : 'km';
  return {
    value: val,
    formatted: val.toFixed(2),
    unit,
  };
}

export function stepsToCalories(steps: number, weightKg: number): number {
  return Math.floor(steps * weightKg * 0.0005);
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayDateKey(): string {
  return toDateKey(new Date());
}

function buildDefaultSeedHistory(): StepsyDayEntry[] {
  const seedCounts = [7528, 9140, 10820, 6450, 11410, 8230, 10190, 7890, 9650, 11200, 5840, 8910, 10420, 7210];
  const defaultHourly = [
    0, 0, 0, 0, 0, 0, 180, 420, 890, 640, 510, 720,
    980, 610, 430, 520, 490, 840, 1150, 740, 320, 180, 60, 0,
  ];
  const out: StepsyDayEntry[] = [];
  const today = new Date();
  for (let i = 0; i < seedCounts.length; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const scale = seedCounts[i] / 10680;
    const hourly = defaultHourly.map((h) => Math.round(h * scale));
    const sum = hourly.reduce((a, b) => a + b, 0);
    if (sum > 0) hourly[18] += seedCounts[i] - sum;
    out.push({
      date: toDateKey(d),
      steps: seedCounts[i],
      hourly,
    });
  }
  return out.reverse();
}

// MMKV Storage
let storage: MMKV | null = null;
try {
  storage = new MMKV({ id: 'gymdeck-stepsy' });
} catch {
  storage = null;
}

const KEY_SETTINGS = 'stepsy_settings_v1';
const KEY_HISTORY = 'stepsy_history_v1';
const KEY_HW_OFFSET = 'stepsy_manual_offset_today_v1';

const DEFAULT_SETTINGS: StepsySettings = {
  dailyGoal: 10000,
  heightCm: 174,
  weightKg: 72,
  stepLengthCm: estimatedStepLengthCm(174),
  unitSystem: 'METRIC',
  isPaused: false,
  pausedUntilMs: null,
};

let memSettings: StepsySettings = { ...DEFAULT_SETTINGS };
let memHistory: StepsyDayEntry[] = buildDefaultSeedHistory();
let memManualToday = 0;

function readJson<T>(key: string, fallback: T): T {
  try {
    if (storage) {
      const raw = storage.getString(key);
      if (raw) return JSON.parse(raw) as T;
    }
  } catch {
    // ignore
  }
  return fallback;
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (storage) {
      storage.set(key, JSON.stringify(value));
    }
  } catch {
    // ignore
  }
}

const NativePedometer = NativeModules.StepsyPedometer as
  | {
      isStepCountingAvailable: () => Promise<boolean>;
      getAuthorizationStatus: () => Promise<string>;
      queryTodaySteps: () => Promise<{ available: boolean; steps: number; distanceMeters: number }>;
      queryTodayHourlyAndHistory: (
        daysBack: number
      ) => Promise<{ available: boolean; todaySteps: number; hourly: number[]; daily: Record<string, number> }>;
      startLiveUpdates: () => void;
      stopLiveUpdates: () => void;
    }
  | undefined;

export class StepsyService {
  public static getSettings(): StepsySettings {
    const s = readJson<StepsySettings>(KEY_SETTINGS, memSettings);
    // Auto-resume if timed pause elapsed
    if (s.isPaused && s.pausedUntilMs && Date.now() >= s.pausedUntilMs) {
      const resumed = { ...s, isPaused: false, pausedUntilMs: null };
      StepsyService.saveSettings(resumed);
      return resumed;
    }
    return s;
  }

  public static saveSettings(next: StepsySettings): StepsySettings {
    memSettings = next;
    writeJson(KEY_SETTINGS, next);
    return next;
  }

  public static setPaused(paused: boolean, durationMinutes?: number): StepsySettings {
    const cur = StepsyService.getSettings();
    const pausedUntilMs =
      paused && durationMinutes && durationMinutes > 0
        ? Date.now() + durationMinutes * 60_000
        : null;
    if (paused) {
      NativePedometer?.stopLiveUpdates?.();
    }
    return StepsyService.saveSettings({ ...cur, isPaused: paused, pausedUntilMs });
  }

  public static getHistory(): StepsyDayEntry[] {
    const existing = readJson<StepsyDayEntry[] | null>(KEY_HISTORY, null);
    if (existing && existing.length > 0) return existing;
    writeJson(KEY_HISTORY, memHistory);
    return memHistory;
  }

  public static saveHistory(entries: StepsyDayEntry[]): void {
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    memHistory = sorted;
    writeJson(KEY_HISTORY, sorted);
  }

  public static getTodayEntry(): StepsyDayEntry {
    const todayKey = getTodayDateKey();
    const list = StepsyService.getHistory();
    const found = list.find((e) => e.date === todayKey);
    if (found) return found;
    return { date: todayKey, steps: 0, hourly: new Array(24).fill(0) };
  }

  public static addManualSteps(delta: number): StepsyDayEntry {
    const settings = StepsyService.getSettings();
    if (settings.isPaused) {
      return StepsyService.getTodayEntry();
    }
    const todayKey = getTodayDateKey();
    const curManual = readJson<{ date: string; steps: number }>(KEY_HW_OFFSET, {
      date: todayKey,
      steps: memManualToday,
    });
    const nextOffset =
      (curManual.date === todayKey ? curManual.steps : 0) + delta;
    memManualToday = Math.max(0, nextOffset);
    writeJson(KEY_HW_OFFSET, { date: todayKey, steps: memManualToday });

    const list = [...StepsyService.getHistory()];
    const idx = list.findIndex((e) => e.date === todayKey);
    const curHour = new Date().getHours();
    if (idx >= 0) {
      const entry = { ...list[idx] };
      entry.steps = Math.max(0, entry.steps + delta);
      const hourly = entry.hourly ? [...entry.hourly] : new Array(24).fill(0);
      hourly[curHour] = Math.max(0, (hourly[curHour] || 0) + delta);
      entry.hourly = hourly;
      list[idx] = entry;
      StepsyService.saveHistory(list);
      return entry;
    } else {
      const hourly = new Array(24).fill(0);
      hourly[curHour] = Math.max(0, delta);
      const created: StepsyDayEntry = {
        date: todayKey,
        steps: Math.max(0, delta),
        hourly,
      };
      list.push(created);
      StepsyService.saveHistory(list);
      return created;
    }
  }

  /**
   * Syncs real Apple CoreMotion hardware pedometer steps + hourly breakdown into offline history.
   */
  public static async syncHardwarePedometer(): Promise<{
    hardwareActive: boolean;
    authStatus: string;
    today: StepsyDayEntry;
  }> {
    const settings = StepsyService.getSettings();
    if (!NativePedometer) {
      return {
        hardwareActive: false,
        authStatus: 'unavailable',
        today: StepsyService.getTodayEntry(),
      };
    }

    try {
      if (Platform.OS === 'android' && Number(Platform.Version) >= 29) {
        const perm = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION
        );
        if (perm !== PermissionsAndroid.RESULTS.GRANTED) {
          return { hardwareActive: false, authStatus: 'denied', today: StepsyService.getTodayEntry() };
        }
      }
      const available = await NativePedometer.isStepCountingAvailable();
      const authStatus = await NativePedometer.getAuthorizationStatus();
      if (!available) {
        return { hardwareActive: false, authStatus, today: StepsyService.getTodayEntry() };
      }

      const data = await NativePedometer.queryTodayHourlyAndHistory(7);
      if (!data.available) {
        return { hardwareActive: false, authStatus, today: StepsyService.getTodayEntry() };
      }

      const todayKey = getTodayDateKey();
      const manual = readJson<{ date: string; steps: number }>(KEY_HW_OFFSET, {
        date: todayKey,
        steps: 0,
      });
      const manualToday = manual.date === todayKey ? manual.steps : 0;

      const list = [...StepsyService.getHistory()];
      for (const [dateStr, hwSteps] of Object.entries(data.daily || {})) {
        // Update only when hardware reports actual walked steps (or today's live count when unpaused)
        const idx = list.findIndex((e) => e.date === dateStr);
        if (dateStr === todayKey) {
          if (hwSteps > 0 || !settings.isPaused) {
            const mergedSteps = hwSteps > 0 ? hwSteps + manualToday : list[idx]?.steps ?? 0;
            const mergedHourly =
              hwSteps > 0 && Array.isArray(data.hourly) && data.hourly.length === 24
                ? data.hourly
                : list[idx]?.hourly ?? new Array(24).fill(0);
            if (idx >= 0) {
              list[idx] = { date: dateStr, steps: mergedSteps, hourly: mergedHourly };
            } else {
              list.push({ date: dateStr, steps: mergedSteps, hourly: mergedHourly });
            }
          }
        } else if (hwSteps > 0) {
          if (idx >= 0) {
            list[idx] = { ...list[idx], steps: Math.max(list[idx].steps, hwSteps) };
          } else {
            list.push({ date: dateStr, steps: hwSteps });
          }
        }
      }

      StepsyService.saveHistory(list);
      return {
        hardwareActive: true,
        authStatus: await NativePedometer.getAuthorizationStatus(),
        today: StepsyService.getTodayEntry(),
      };
    } catch {
      return {
        hardwareActive: false,
        authStatus: 'denied',
        today: StepsyService.getTodayEntry(),
      };
    }
  }

  public static subscribeLiveUpdates(
    onSteps: (todaySteps: number) => void
  ): () => void {
    const settings = StepsyService.getSettings();
    if (!NativePedometer || settings.isPaused) {
      return () => {};
    }
    try {
      const emitter = new NativeEventEmitter(NativeModules.StepsyPedometer);
      const sub = emitter.addListener(
        'StepsyStepUpdate',
        (payload: { steps?: number }) => {
          const curSettings = StepsyService.getSettings();
          if (curSettings.isPaused || typeof payload?.steps !== 'number') return;
          const todayKey = getTodayDateKey();
          const manual = readJson<{ date: string; steps: number }>(KEY_HW_OFFSET, {
            date: todayKey,
            steps: 0,
          });
          const manualToday = manual.date === todayKey ? manual.steps : 0;
          const total = payload.steps + manualToday;

          const list = [...StepsyService.getHistory()];
          const idx = list.findIndex((e) => e.date === todayKey);
          const curHour = new Date().getHours();
          if (idx >= 0) {
            const delta = Math.max(0, total - list[idx].steps);
            const hourly = list[idx].hourly
              ? [...list[idx].hourly!]
              : new Array(24).fill(0);
            hourly[curHour] = (hourly[curHour] || 0) + delta;
            list[idx] = { date: todayKey, steps: total, hourly };
          } else {
            const hourly = new Array(24).fill(0);
            hourly[curHour] = total;
            list.push({ date: todayKey, steps: total, hourly });
          }
          StepsyService.saveHistory(list);
          onSteps(total);
        }
      );
      NativePedometer.startLiveUpdates();
      return () => {
        sub.remove();
        NativePedometer.stopLiveUpdates();
      };
    } catch {
      return () => {};
    }
  }

  public static computeDayParts(hourly?: number[]): DayPartsBreakdown {
    const slots = hourly && hourly.length === 24 ? hourly : new Array(24).fill(0);
    let morning = 0;
    let afternoon = 0;
    let evening = 0;
    let night = 0;

    for (let h = 0; h < 24; h++) {
      const v = slots[h] || 0;
      if (h >= 6 && h < 12) morning += v;
      else if (h >= 12 && h < 18) afternoon += v;
      else if (h >= 18 && h < 22) evening += v;
      else night += v;
    }

    const total = morning + afternoon + evening + night || 1;
    return {
      morning: { label: 'Morning', steps: morning, pct: Math.round((morning / total) * 100) },
      afternoon: { label: 'Afternoon', steps: afternoon, pct: Math.round((afternoon / total) * 100) },
      evening: { label: 'Evening', steps: evening, pct: Math.round((evening / total) * 100) },
      night: { label: 'Night', steps: night, pct: Math.round((night / total) * 100) },
    };
  }

  public static computeAchievements(): AchievementStats {
    const settings = StepsyService.getSettings();
    const goal = settings.dailyGoal;
    const entries = [...StepsyService.getHistory()].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    let totalSteps = 0;
    let goalReachedDays = 0;
    let longestRun = 0;
    let curRun = 0;
    let runStart = '';
    let bestStreak: AchievementStats['longestStreak'] = null;
    let prevDateMs: number | null = null;

    const weekMap = new Map<string, { steps: number; start: string; end: string }>();
    const monthMap = new Map<string, number>();

    let nextMsIdx = 0;
    const unlockedDates = new Map<number, string>();

    for (const entry of entries) {
      totalSteps += entry.steps;
      while (
        nextMsIdx < STEPS_MILESTONES.length &&
        totalSteps >= STEPS_MILESTONES[nextMsIdx]
      ) {
        unlockedDates.set(STEPS_MILESTONES[nextMsIdx], entry.date);
        nextMsIdx++;
      }

      const dt = new Date(`${entry.date}T00:00:00`);
      const ms = dt.getTime();
      const dow = (dt.getDay() + 6) % 7; // Monday = 0
      const weekStartDt = new Date(dt);
      weekStartDt.setDate(dt.getDate() - dow);
      const weekKey = toDateKey(weekStartDt);
      const curW = weekMap.get(weekKey);
      if (!curW) {
        weekMap.set(weekKey, { steps: entry.steps, start: entry.date, end: entry.date });
      } else {
        curW.steps += entry.steps;
        curW.end = entry.date;
      }

      const monthKey = entry.date.slice(0, 7);
      monthMap.set(monthKey, (monthMap.get(monthKey) || 0) + entry.steps);

      if (goal > 0 && entry.steps >= goal) {
        goalReachedDays++;
        const consecutive =
          prevDateMs !== null && Math.round((ms - prevDateMs) / 86_400_000) === 1;
        if (curRun > 0 && consecutive) {
          curRun++;
        } else {
          curRun = 1;
          runStart = entry.date;
        }
        if (curRun > longestRun) {
          longestRun = curRun;
          bestStreak = { days: longestRun, start: runStart, end: entry.date };
        }
      } else {
        curRun = 0;
      }
      prevDateMs = ms;
    }

    // Current Streak (from today backward)
    const mapByDate = new Map(entries.map((e) => [e.date, e.steps]));
    let currentStreak = 0;
    if (goal > 0) {
      const cursor = new Date();
      const todayKey = toDateKey(cursor);
      if ((mapByDate.get(todayKey) || 0) >= goal) {
        currentStreak++;
      }
      for (let i = 1; i < 365; i++) {
        cursor.setDate(cursor.getDate() - 1);
        const k = toDateKey(cursor);
        if ((mapByDate.get(k) || 0) >= goal) currentStreak++;
        else break;
      }
    }

    const top3Days = [...entries]
      .sort((a, b) => b.steps - a.steps)
      .slice(0, 3)
      .map((e) => ({ date: e.date, steps: e.steps }));

    let bestWeek: AchievementStats['bestWeek'] = null;
    for (const w of weekMap.values()) {
      if (!bestWeek || w.steps > bestWeek.steps) bestWeek = w;
    }

    let bestMonth: AchievementStats['bestMonth'] = null;
    for (const [mKey, steps] of monthMap.entries()) {
      if (!bestMonth || steps > bestMonth.steps) {
        bestMonth = { month: mKey, steps };
      }
    }

    const milestones: MilestoneItem[] = STEPS_MILESTONES.map((target) => ({
      target,
      badge: getMilestoneBadge(target),
      label: formatShortSteps(target),
      unlocked: unlockedDates.has(target),
      unlockedDate: unlockedDates.get(target),
    }));

    const nextTarget = STEPS_MILESTONES.find((t) => totalSteps < t);
    const nextMilestone = nextTarget
      ? {
          target: nextTarget,
          badge: getMilestoneBadge(nextTarget),
          label: formatShortSteps(nextTarget),
          remaining: nextTarget - totalSteps,
          pct: Math.min(100, Math.round((totalSteps / nextTarget) * 100)),
        }
      : null;

    return {
      totalSteps,
      daysTracked: entries.length,
      avgStepsPerDay: entries.length > 0 ? Math.round(totalSteps / entries.length) : 0,
      goalReachedDays,
      currentStreak,
      longestStreak: bestStreak,
      top3Days,
      bestWeek,
      bestMonth,
      milestones,
      nextMilestone,
    };
  }

  public static computePeriodReport(kind: ReportPeriodKind): PeriodReportResult {
    const settings = StepsyService.getSettings();
    const goal = settings.dailyGoal;
    const entries = StepsyService.getHistory();
    const byDate = new Map(entries.map((e) => [e.date, e.steps]));
    const today = new Date();

    const daysCount =
      kind === 'WEEK' || kind === 'SEVEN' ? 7 : kind === 'MONTH' ? 30 : 30;
    const bars: Array<{ label: string; date: string; steps: number }> = [];
    let totalSteps = 0;
    let goalDays = 0;
    let bestDay: { date: string; steps: number } | null = null;
    let activeDays = 0;

    const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let offset = daysCount - 1; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = toDateKey(d);
      const steps = byDate.get(key) || 0;
      totalSteps += steps;
      if (steps > 0) activeDays++;
      if (goal > 0 && steps >= goal) goalDays++;
      if (!bestDay || steps > bestDay.steps) bestDay = { date: key, steps };
      bars.push({
        label: daysCount <= 7 ? shortDays[d.getDay()] : key.slice(8),
        date: key,
        steps,
      });
    }

    const avgPerDay = activeDays > 0 ? Math.round(totalSteps / activeDays) : 0;
    const insights: string[] = [];
    if (goal > 0) {
      insights.push(
        `Hit your ${goal.toLocaleString()} step goal on ${goalDays} of ${daysCount} days.`
      );
    }
    if (bestDay && bestDay.steps > 0) {
      insights.push(
        `Peak day reached ${bestDay.steps.toLocaleString()} steps on ${bestDay.date}.`
      );
    }
    if (avgPerDay >= goal && goal > 0) {
      insights.push('Pace is ahead of target daily step goal!');
    } else if (goal > 0) {
      const gap = goal - avgPerDay;
      insights.push(
        `Add ~${gap.toLocaleString()} steps/day (+${Math.round(gap / 100)} min brisk walk) to average goal.`
      );
    }

    return {
      kind,
      totalSteps,
      avgPerDay,
      goalDays,
      bestDay,
      bars,
      insights,
    };
  }

  public static exportBackupJson(): string {
    return JSON.stringify(
      {
        app: 'GymDeck Stepsy Module',
        exportedAt: new Date().toISOString(),
        settings: StepsyService.getSettings(),
        history: StepsyService.getHistory(),
      },
      null,
      2
    );
  }

  public static exportCsv(): string {
    const rows = StepsyService.getHistory().map((e) => `${e.date},${e.steps}`);
    return ['date,steps', ...rows].join('\n');
  }
}
export default StepsyService;

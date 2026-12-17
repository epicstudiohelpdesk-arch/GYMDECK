/**
 * GymDeck Member Mobile - RunnerUp-Grade GPS Running Tracker
 * Live GPS route map, pace/split analytics, interval workouts, multilingual audio cues & GPX export
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import Svg, { Polyline, Circle, Rect } from 'react-native-svg';
import {
  ChevronLeft,
  Play,
  Pause,
  Square,
  Flag,
  Navigation,
  Timer,
  Flame,
  Mountain,
  Volume2,
  Trophy,
  Share2,
  Trash2,
  Zap,
} from 'lucide-react-native';
import {
  RunTrackerService,
  RunMode,
  RunSessionRecord,
  RunSplit,
  GpsPoint,
  IntervalWorkoutPreset,
  INTERVAL_PRESETS,
  AudioCueIntervalMeters,
  haversineMeters,
  formatDuration,
  formatPace,
  estimateRunCalories,
  buildGpxExport,
} from '../../src/services/runTrackerService';
import { StepsyService } from '../../src/services/stepsyService';
import {
  TutorialLanguage,
  TUTORIAL_LANGUAGE_META,
} from '../../src/services/ai/exerciseTranslations';

import { M_COLORS } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

const LANGUAGES: TutorialLanguage[] = ['en', 'hi', 'bn'];
const TARGET_DISTANCES = [1, 3, 5, 10];
const TARGET_PACES = [270, 300, 330, 360, 390]; // sec/km

function RoutePreviewSvg({ points }: { points: GpsPoint[] }) {
  const width = 300;
  const height = 130;
  const pad = 16;

  const projected = useMemo(() => {
    if (points.length < 2) return null;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    for (const p of points) {
      if (p.latitude < minLat) minLat = p.latitude;
      if (p.latitude > maxLat) maxLat = p.latitude;
      if (p.longitude < minLon) minLon = p.longitude;
      if (p.longitude > maxLon) maxLon = p.longitude;
    }
    const latSpan = Math.max(0.0003, maxLat - minLat);
    const lonSpan = Math.max(0.0003, maxLon - minLon);

    const coords = points.map((p) => {
      const x = pad + ((p.longitude - minLon) / lonSpan) * (width - pad * 2);
      const y = height - pad - ((p.latitude - minLat) / latSpan) * (height - pad * 2);
      return { x, y };
    });

    return {
      polyline: coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '),
      start: coords[0],
      end: coords[coords.length - 1],
    };
  }, [points]);

  return (
    <View style={styles.mapBox}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect x={0} y={0} width={width} height={height} rx={14} fill="#141619" />
        {projected ? (
          <>
            <Polyline
              points={projected.polyline}
              fill="none"
              stroke={LIME}
              strokeWidth={3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx={projected.start.x} cy={projected.start.y} r={5} fill="#38BDF8" />
            <Circle cx={projected.end.x} cy={projected.end.y} r={6} fill={LIME} />
          </>
        ) : (
          <Circle cx={width / 2} cy={height / 2} r={6} fill={LIME} opacity={0.6} />
        )}
      </Svg>
      {!projected && (
        <Text style={styles.mapPlaceholderText}>
          GPS route path will draw here once movement begins
        </Text>
      )}
    </View>
  );
}

export default function RunTrackerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const weightKg = useMemo(() => StepsyService.getSettings().weightKg, []);

  const [activeTab, setActiveTab] = useState<'run' | 'workouts' | 'history'>('run');
  const [prefs, setPrefs] = useState(() => RunTrackerService.getPrefs());
  const [history, setHistory] = useState<RunSessionRecord[]>(() =>
    RunTrackerService.getHistory()
  );

  // Workout mode state
  const [runMode, setRunMode] = useState<RunMode>('free');
  const [selectedInterval, setSelectedInterval] = useState<IntervalWorkoutPreset>(
    INTERVAL_PRESETS[0]
  );

  // Live run state
  const [status, setStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [gpsStatus, setGpsStatus] = useState<'ready' | 'acquiring' | 'denied'>('ready');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [elevationGain, setElevationGain] = useState(0);
  const [currentPaceSec, setCurrentPaceSec] = useState(0);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [splits, setSplits] = useState<RunSplit[]>([]);

  // Interval runtime tracking
  const [intervalIdx, setIntervalIdx] = useState(0);
  const [intervalStepRemaining, setIntervalStepRemaining] = useState(0);

  // Refs for accurate callbacks
  const statusRef = useRef(status);
  statusRef.current = status;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const elapsedRef = useRef(elapsedSec);
  elapsedRef.current = elapsedSec;
  const distanceRef = useRef(distanceMeters);
  distanceRef.current = distanceMeters;
  const lastCueDistanceRef = useRef(0);
  const lastSplitDistanceRef = useRef(0);
  const lastSplitTimeRef = useRef(0);
  const lastAltitudeRef = useRef<number | null>(null);
  const startedAtRef = useRef<string>(new Date().toISOString());
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);

  const updatePrefs = useCallback((patch: Partial<typeof prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      RunTrackerService.savePrefs(next);
      return next;
    });
  }, []);

  // 1-second timer for elapsed time + interval progression
  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);

      if (runMode === 'intervals') {
        setIntervalStepRemaining((rem) => {
          if (rem > 1) return rem - 1;
          // Advance to next interval step
          setIntervalIdx((idx) => {
            const nextIdx = idx + 1;
            const steps = selectedInterval.steps;
            if (nextIdx < steps.length) {
              RunTrackerService.speakIntervalCue(
                steps[nextIdx],
                prefsRef.current.language
              );
              setIntervalStepRemaining(steps[nextIdx].durationSec);
              return nextIdx;
            }
            return idx;
          });
          return 0;
        });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [status, runMode, selectedInterval]);

  const stopGpsWatcher = useCallback(() => {
    if (locationSubRef.current) {
      locationSubRef.current.remove();
      locationSubRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopGpsWatcher();
    };
  }, [stopGpsWatcher]);

  const startGpsWatcher = useCallback(async () => {
    setGpsStatus('acquiring');
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      setGpsStatus('denied');
      Alert.alert(
        'Location Permission Required',
        'Enable location access in Settings so GymDeck can track your GPS route and pace.'
      );
      return false;
    }

    stopGpsWatcher();
    locationSubRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 3,
      },
      (loc) => {
        setGpsStatus('ready');
        if (statusRef.current !== 'running') return;

        const pt: GpsPoint = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          altitude: loc.coords.altitude,
          speed: loc.coords.speed,
          timestamp: loc.timestamp || Date.now(),
        };

        setPoints((prev) => {
          if (prev.length > 0) {
            const last = prev[prev.length - 1];
            const delta = haversineMeters(
              last.latitude,
              last.longitude,
              pt.latitude,
              pt.longitude
            );
            // Filter GPS jitter (< 1m or > 60m jump in 1s)
            if (delta < 1 || delta > 60) {
              return prev;
            }

            const nextDist = distanceRef.current + delta;
            distanceRef.current = nextDist;
            setDistanceMeters(nextDist);

            // Elevation gain
            if (pt.altitude != null && lastAltitudeRef.current != null) {
              const elevDelta = pt.altitude - lastAltitudeRef.current;
              if (elevDelta > 0.5 && elevDelta < 15) {
                setElevationGain((e) => e + elevDelta);
              }
            }
            if (pt.altitude != null) {
              lastAltitudeRef.current = pt.altitude;
            }

            // Current pace from GPS speed or segment delta
            const spd =
              pt.speed && pt.speed > 0.4
                ? pt.speed
                : delta / Math.max(1, (pt.timestamp - last.timestamp) / 1000);
            if (spd > 0.4) {
              setCurrentPaceSec(1000 / spd);
            }

            // 1 km automatic split
            if (nextDist - lastSplitDistanceRef.current >= 1000) {
              const splitDist = nextDist - lastSplitDistanceRef.current;
              const splitDur = Math.max(1, elapsedRef.current - lastSplitTimeRef.current);
              const splitPace = (splitDur / splitDist) * 1000;
              lastSplitDistanceRef.current = nextDist;
              lastSplitTimeRef.current = elapsedRef.current;
              setSplits((s) => [
                ...s,
                {
                  splitNumber: s.length + 1,
                  distanceMeters: splitDist,
                  durationSec: splitDur,
                  paceSecPerKm: splitPace,
                },
              ]);
            }

            // RunnerUp audio cue every 500m / 1000m
            const cueMeters = prefsRef.current.audioCueMeters;
            if (
              cueMeters > 0 &&
              nextDist - lastCueDistanceRef.current >= cueMeters
            ) {
              lastCueDistanceRef.current =
                Math.floor(nextDist / cueMeters) * cueMeters;
              const avgPace =
                nextDist > 0 ? (elapsedRef.current / nextDist) * 1000 : 0;
              RunTrackerService.speakSplitCue(
                nextDist,
                elapsedRef.current,
                avgPace,
                prefsRef.current.language
              );
            }
          } else if (pt.altitude != null) {
            lastAltitudeRef.current = pt.altitude;
          }
          return [...prev, pt];
        });
      }
    );
    return true;
  }, [stopGpsWatcher]);

  const handleStartRun = async () => {
    const ok = await startGpsWatcher();
    if (!ok) return;

    startedAtRef.current = new Date().toISOString();
    setElapsedSec(0);
    setDistanceMeters(0);
    distanceRef.current = 0;
    setElevationGain(0);
    setCurrentPaceSec(0);
    setPoints([]);
    setSplits([]);
    lastCueDistanceRef.current = 0;
    lastSplitDistanceRef.current = 0;
    lastSplitTimeRef.current = 0;
    lastAltitudeRef.current = null;

    if (runMode === 'intervals' && selectedInterval.steps.length > 0) {
      setIntervalIdx(0);
      setIntervalStepRemaining(selectedInterval.steps[0].durationSec);
      RunTrackerService.speakIntervalCue(
        selectedInterval.steps[0],
        prefs.language
      );
    }

    setStatus('running');
  };

  const handlePauseResume = () => {
    setStatus((s) => (s === 'running' ? 'paused' : 'running'));
  };

  const handleManualLap = () => {
    const segDist = Math.max(0, distanceMeters - lastSplitDistanceRef.current);
    const segTime = Math.max(1, elapsedSec - lastSplitTimeRef.current);
    const pace = segDist > 10 ? (segTime / segDist) * 1000 : 0;
    lastSplitDistanceRef.current = distanceMeters;
    lastSplitTimeRef.current = elapsedSec;
    setSplits((s) => [
      ...s,
      {
        splitNumber: s.length + 1,
        distanceMeters: segDist,
        durationSec: segTime,
        paceSecPerKm: pace,
      },
    ]);
  };

  const handleFinishRun = () => {
    stopGpsWatcher();
    setStatus('idle');

    if (elapsedSec < 5 && distanceMeters < 10) {
      return;
    }

    const avgPace =
      distanceMeters > 20 ? (elapsedSec / distanceMeters) * 1000 : 0;
    const title =
      runMode === 'intervals'
        ? selectedInterval.name
        : runMode === 'target_distance'
          ? `${prefs.targetDistanceKm}K Target Run`
          : runMode === 'target_pace'
            ? `Target Pace ${formatPace(prefs.targetPaceSecPerKm)}/km`
            : 'Outdoor GPS Run';

    const record: RunSessionRecord = {
      id: `run_${Date.now()}`,
      startedAt: startedAtRef.current,
      mode: runMode,
      title,
      distanceMeters,
      durationSec: elapsedSec,
      avgPaceSecPerKm: avgPace,
      elevationGainMeters: Math.round(elevationGain),
      caloriesBurned: estimateRunCalories(distanceMeters, weightKg),
      splits,
      points,
    };

    const updated = RunTrackerService.saveRun(record);
    setHistory(updated);
    setActiveTab('history');
  };

  const handleShareRun = async (run: RunSessionRecord) => {
    const gpx = buildGpxExport(run);
    await Share.share({
      title: run.title,
      message: `${run.title}\nDistance: ${(run.distanceMeters / 1000).toFixed(2)} km\nTime: ${formatDuration(run.durationSec)}\nAvg Pace: ${formatPace(run.avgPaceSecPerKm)} /km\n\nGPX Track:\n${gpx.slice(0, 600)}...`,
    });
  };

  const avgPaceSec =
    distanceMeters > 20 ? (elapsedSec / distanceMeters) * 1000 : 0;
  const calories = estimateRunCalories(distanceMeters, weightKg);
  const personalBests = useMemo(
    () => RunTrackerService.getPersonalBests(history),
    [history]
  );

  const activeIntervalStep =
    runMode === 'intervals' ? selectedInterval.steps[intervalIdx] : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>RunnerUp GPS</Text>
          <View style={styles.gpsPill}>
            <Navigation size={11} color={LIME_INK} />
            <Text style={styles.gpsText}>
              {gpsStatus === 'denied'
                ? 'Location Denied'
                : status === 'running'
                  ? 'Live GPS Active'
                  : 'GPS Ready'}
            </Text>
          </View>
        </View>
        <View style={styles.iconBtnPlaceholder} />
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(['run', 'workouts', 'history'] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab === 'run'
                  ? 'Live Run'
                  : tab === 'workouts'
                    ? 'Workouts'
                    : `History (${history.length})`}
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
        {activeTab === 'run' && (
          <>
            {/* Live Route Preview */}
            <RoutePreviewSvg points={points} />

            {/* Interval Banner if in interval mode */}
            {runMode === 'intervals' && activeIntervalStep && (
              <View style={styles.intervalBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.intervalKicker}>
                    {selectedInterval.name} • Step {intervalIdx + 1}/
                    {selectedInterval.steps.length}
                  </Text>
                  <Text style={styles.intervalTitle}>
                    {activeIntervalStep.label}
                  </Text>
                </View>
                <Text style={styles.intervalTimer}>
                  {formatDuration(
                    status === 'idle'
                      ? activeIntervalStep.durationSec
                      : intervalStepRemaining
                  )}
                </Text>
              </View>
            )}

            {/* Primary Distance & Timer Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroRow}>
                <View>
                  <Text style={styles.heroLabel}>DISTANCE (KM)</Text>
                  <Text style={styles.heroValue}>
                    {(distanceMeters / 1000).toFixed(2)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.heroLabel}>ELAPSED TIME</Text>
                  <Text style={styles.heroValue}>
                    {formatDuration(elapsedSec)}
                  </Text>
                </View>
              </View>

              {runMode === 'target_distance' && (
                <View style={styles.targetBarWrap}>
                  <View style={styles.targetBarTrack}>
                    <View
                      style={[
                        styles.targetBarFill,
                        {
                          width: `${Math.min(
                            100,
                            (distanceMeters / (prefs.targetDistanceKm * 1000)) *
                              100
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.targetHint}>
                    Target: {prefs.targetDistanceKm.toFixed(1)} km
                  </Text>
                </View>
              )}

              {runMode === 'target_pace' && (
                <Text style={styles.targetHint}>
                  Target Pace: {formatPace(prefs.targetPaceSecPerKm)} /km •{' '}
                  {avgPaceSec > 0
                    ? avgPaceSec <= prefs.targetPaceSecPerKm
                      ? 'On Pace'
                      : 'Slightly Behind'
                    : 'Start running to measure'}
                </Text>
              )}
            </View>

            {/* 4-Metric Bento Grid */}
            <View style={styles.metricsGrid}>
              <View style={styles.metricCard}>
                <Timer size={16} color={LIME_INK} />
                <Text style={styles.metricValue}>
                  {formatPace(currentPaceSec)}
                </Text>
                <Text style={styles.metricLabel}>Current Pace</Text>
              </View>
              <View style={styles.metricCard}>
                <Zap size={16} color="#38BDF8" />
                <Text style={styles.metricValue}>{formatPace(avgPaceSec)}</Text>
                <Text style={styles.metricLabel}>Avg Pace (/km)</Text>
              </View>
              <View style={styles.metricCard}>
                <Mountain size={16} color="#A78BFA" />
                <Text style={styles.metricValue}>
                  {Math.round(elevationGain)}m
                </Text>
                <Text style={styles.metricLabel}>Elev Gain</Text>
              </View>
              <View style={styles.metricCard}>
                <Flame size={16} color="#FF5E62" />
                <Text style={styles.metricValue}>{calories}</Text>
                <Text style={styles.metricLabel}>Calories</Text>
              </View>
            </View>

            {/* Audio Cue & Language Strip */}
            <View style={styles.audioCard}>
              <View style={styles.audioHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Volume2 size={16} color={LAV_INK} />
                  <Text style={styles.audioTitle}>Voice Split Cues</Text>
                </View>
                <View style={styles.langRow}>
                  {LANGUAGES.map((langCode) => {
                    const active = prefs.language === langCode;
                    return (
                      <TouchableOpacity
                        key={langCode}
                        style={[styles.langPill, active && styles.langPillActive]}
                        onPress={() => updatePrefs({ language: langCode })}
                      >
                        <Text
                          style={[
                            styles.langPillText,
                            active && styles.langPillTextActive,
                          ]}
                        >
                          {TUTORIAL_LANGUAGE_META[langCode].shortLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.cueFreqRow}>
                {([0, 500, 1000] as AudioCueIntervalMeters[]).map((m) => {
                  const active = prefs.audioCueMeters === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[styles.freqPill, active && styles.freqPillActive]}
                      onPress={() => updatePrefs({ audioCueMeters: m })}
                    >
                      <Text
                        style={[
                          styles.freqText,
                          active && styles.freqTextActive,
                        ]}
                      >
                        {m === 0 ? 'Muted' : m === 500 ? 'Every 0.5 km' : 'Every 1.0 km'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Controls */}
            <View style={styles.controlsRow}>
              {status === 'idle' ? (
                <TouchableOpacity
                  style={styles.startBtn}
                  onPress={handleStartRun}
                  activeOpacity={0.85}
                >
                  <Play size={20} color={INK} fill={INK} />
                  <Text style={styles.startBtnText}>Start GPS Run</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={handlePauseResume}
                  >
                    {status === 'running' ? (
                      <Pause size={18} color={WHITE} />
                    ) : (
                      <Play size={18} color={LIME_INK} />
                    )}
                    <Text style={styles.secondaryBtnText}>
                      {status === 'running' ? 'Pause' : 'Resume'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={handleManualLap}
                  >
                    <Flag size={17} color={LAV_INK} />
                    <Text style={styles.secondaryBtnText}>Lap</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.finishBtn}
                    onPress={handleFinishRun}
                  >
                    <Square size={16} color={M_COLORS.white} fill={M_COLORS.white} />
                    <Text style={styles.finishBtnText}>Finish</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Live Splits Table */}
            {splits.length > 0 && (
              <View style={styles.splitsCard}>
                <Text style={styles.sectionTitle}>Kilometer Splits</Text>
                {splits.map((s) => (
                  <View key={s.splitNumber} style={styles.splitRow}>
                    <Text style={styles.splitIdx}>Lap {s.splitNumber}</Text>
                    <Text style={styles.splitMeta}>
                      {(s.distanceMeters / 1000).toFixed(2)} km
                    </Text>
                    <Text style={styles.splitMeta}>
                      {formatDuration(s.durationSec)}
                    </Text>
                    <Text style={styles.splitPace}>
                      {formatPace(s.paceSecPerKm)} /km
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {activeTab === 'workouts' && (
          <>
            <Text style={styles.sectionTitle}>Run Mode</Text>
            <View style={styles.modeGrid}>
              {(
                [
                  { id: 'free', label: 'Free Run' },
                  { id: 'target_distance', label: 'Target Distance' },
                  { id: 'target_pace', label: 'Target Pace' },
                  { id: 'intervals', label: 'Intervals (HIIT)' },
                ] as { id: RunMode; label: string }[]
              ).map((m) => {
                const active = runMode === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.modeCard, active && styles.modeCardActive]}
                    onPress={() => setRunMode(m.id)}
                  >
                    <Text
                      style={[
                        styles.modeCardText,
                        active && styles.modeCardTextActive,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {runMode === 'target_distance' && (
              <View style={styles.configCard}>
                <Text style={styles.configTitle}>Select Target Distance</Text>
                <View style={styles.chipRow}>
                  {TARGET_DISTANCES.map((km) => {
                    const active = prefs.targetDistanceKm === km;
                    return (
                      <TouchableOpacity
                        key={km}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => updatePrefs({ targetDistanceKm: km })}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {km} km
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {runMode === 'target_pace' && (
              <View style={styles.configCard}>
                <Text style={styles.configTitle}>Select Target Pace</Text>
                <View style={styles.chipRow}>
                  {TARGET_PACES.map((sec) => {
                    const active = prefs.targetPaceSecPerKm === sec;
                    return (
                      <TouchableOpacity
                        key={sec}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => updatePrefs({ targetPaceSecPerKm: sec })}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {formatPace(sec)}/km
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {runMode === 'intervals' && (
              <View style={{ gap: 10 }}>
                <Text style={styles.sectionTitle}>
                  RunnerUp Interval Workouts
                </Text>
                {INTERVAL_PRESETS.map((preset) => {
                  const active = selectedInterval.id === preset.id;
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.presetCard,
                        active && styles.presetCardActive,
                      ]}
                      onPress={() => setSelectedInterval(preset)}
                    >
                      <Text style={styles.presetTitle}>{preset.name}</Text>
                      <Text style={styles.presetSub}>{preset.subtitle}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              style={styles.startBtn}
              onPress={() => setActiveTab('run')}
            >
              <Text style={styles.startBtnText}>Ready on Live Run Tab</Text>
            </TouchableOpacity>
          </>
        )}

        {activeTab === 'history' && (
          <>
            {/* Personal Bests */}
            <View style={styles.pbCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Trophy size={18} color={LIME_INK} />
                <Text style={styles.sectionTitle}>Personal Bests</Text>
              </View>
              <View style={styles.pbGrid}>
                <View style={styles.pbItem}>
                  <Text style={styles.pbVal}>
                    {personalBests.totalKm.toFixed(1)} km
                  </Text>
                  <Text style={styles.pbLbl}>Total Distance</Text>
                </View>
                <View style={styles.pbItem}>
                  <Text style={styles.pbVal}>
                    {personalBests.longestKm.toFixed(2)} km
                  </Text>
                  <Text style={styles.pbLbl}>Longest Run</Text>
                </View>
                <View style={styles.pbItem}>
                  <Text style={styles.pbVal}>
                    {formatPace(personalBests.bestPaceSecPerKm)}
                  </Text>
                  <Text style={styles.pbLbl}>Best Pace</Text>
                </View>
              </View>
            </View>

            {history.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No recorded runs yet. Start a GPS run to log splits and routes!
                </Text>
              </View>
            ) : (
              history.map((run) => (
                <View key={run.id} style={styles.historyCard}>
                  <View style={styles.historyTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyTitle}>{run.title}</Text>
                      <Text style={styles.historyDate}>
                        {new Date(run.startedAt).toLocaleString()}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleShareRun(run)}
                      style={styles.smallIconBtn}
                    >
                      <Share2 size={16} color={LAV_INK} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        setHistory(RunTrackerService.deleteRun(run.id))
                      }
                      style={styles.smallIconBtn}
                    >
                      <Trash2 size={16} color="#FF5E62" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.historyStats}>
                    <Text style={styles.historyStat}>
                      {(run.distanceMeters / 1000).toFixed(2)} km
                    </Text>
                    <Text style={styles.historyStat}>
                      {formatDuration(run.durationSec)}
                    </Text>
                    <Text style={styles.historyStat}>
                      {formatPace(run.avgPaceSecPerKm)} /km
                    </Text>
                    <Text style={styles.historyStat}>
                      {run.caloriesBurned} kcal
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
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
  iconBtnPlaceholder: { width: 40, height: 40 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  gpsPill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  gpsText: { color: LIME_INK, fontSize: 11, fontWeight: '600' },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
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
  tabText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: INK, fontWeight: '800' },
  scrollContent: { padding: 16, gap: 12 },
  mapBox: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 8,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  mapPlaceholderText: {
    color: MUTED,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 2,
  },
  intervalBanner: {
    backgroundColor: M_COLORS.lavenderSoft,
    borderWidth: 1,
    borderColor: M_COLORS.lavender,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  intervalKicker: { color: LAV_INK, fontSize: 11, fontWeight: '700' },
  intervalTitle: { color: WHITE, fontSize: 16, fontWeight: '800', marginTop: 2 },
  intervalTimer: { color: LAV_INK, fontSize: 24, fontWeight: '900' },
  heroCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    gap: 12,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLabel: { color: MUTED, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  heroValue: { color: WHITE, fontSize: 34, fontWeight: '900', marginTop: 2 },
  targetBarWrap: { gap: 6 },
  targetBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: M_COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  targetBarFill: { height: '100%', backgroundColor: LIME },
  targetHint: { color: LIME_INK, fontSize: 12, fontWeight: '600' },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: '48.3%',
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    gap: 4,
  },
  metricValue: { color: WHITE, fontSize: 20, fontWeight: '800', marginTop: 4 },
  metricLabel: { color: MUTED, fontSize: 11.5, fontWeight: '600' },
  audioCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    gap: 10,
  },
  audioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  audioTitle: { color: WHITE, fontSize: 13, fontWeight: '700' },
  langRow: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: M_COLORS.surfaceElevated,
    padding: 3,
    borderRadius: 10,
  },
  langPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  langPillActive: { backgroundColor: LIME },
  langPillText: { color: MUTED, fontSize: 11, fontWeight: '800' },
  langPillTextActive: { color: INK },
  cueFreqRow: { flexDirection: 'row', gap: 8 },
  freqPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
  },
  freqPillActive: { backgroundColor: M_COLORS.lavenderSoft, borderWidth: 1, borderColor: LAV_INK },
  freqText: { color: MUTED, fontSize: 11.5, fontWeight: '700' },
  freqTextActive: { color: LAV_INK },
  controlsRow: { flexDirection: 'row', gap: 10 },
  startBtn: {
    flex: 1,
    backgroundColor: LIME,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startBtnText: { color: INK, fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  secondaryBtnText: { color: WHITE, fontSize: 14, fontWeight: '700' },
  finishBtn: {
    flex: 1,
    backgroundColor: M_COLORS.coralHot,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  finishBtnText: { color: M_COLORS.white, fontSize: 14, fontWeight: '800' },
  splitsCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  sectionTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
  },
  splitIdx: { color: LAV_INK, fontSize: 12.5, fontWeight: '700', width: 52 },
  splitMeta: { color: MUTED, fontSize: 12.5 },
  splitPace: { color: WHITE, fontSize: 12.5, fontWeight: '800' },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  modeCard: {
    width: '48.3%',
    backgroundColor: CARD_DARK,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
  },
  modeCardActive: { backgroundColor: LIME, borderColor: LIME },
  modeCardText: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  modeCardTextActive: { color: INK, fontWeight: '800' },
  configCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  configTitle: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  chipActive: { backgroundColor: LIME },
  chipText: { color: MUTED, fontSize: 12.5, fontWeight: '700' },
  chipTextActive: { color: INK, fontWeight: '800' },
  presetCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  presetCardActive: { borderColor: LIME, backgroundColor: M_COLORS.limeSoft },
  presetTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  presetSub: { color: MUTED, fontSize: 12, marginTop: 4 },
  pbCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  pbGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  pbItem: { alignItems: 'center', flex: 1 },
  pbVal: { color: LAV_INK, fontSize: 17, fontWeight: '900' },
  pbLbl: { color: MUTED, fontSize: 11, marginTop: 2 },
  emptyCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: { color: MUTED, fontSize: 13, textAlign: 'center' },
  historyCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  historyTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  historyDate: { color: MUTED, fontSize: 11.5, marginTop: 2 },
  smallIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
    paddingTop: 8,
  },
  historyStat: { color: MUTED, fontSize: 12.5, fontWeight: '700' },
});

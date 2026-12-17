/**
 * GymDeck Member Mobile - Stepsy Activity, Pedometer, Reports & Milestones Screen
 * Ported from stepsy-master with live Apple CoreMotion CMPedometer hardware integration
 * Styled in Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + Crisp White (#FFFFFF) Bento UI
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
  Alert,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  Footprints,
  Flame,
  MapPin,
  Target,
  Pause,
  Play,
  Trophy,
  Download,
  RefreshCw,
  Clock,
  Plus,
} from 'lucide-react-native';
import {
  StepsyService,
  StepsySettings,
  StepsyDayEntry,
  ReportPeriodKind,
  STEPS_GOAL_PRESETS,
  stepsToDistance,
  stepsToCalories,
  estimatedStepLengthCm,
} from '../../src/services/stepsyService';

import { M_COLORS } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lavender;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function StepsTrackerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'today' | 'reports' | 'milestones' | 'settings'>('today');
  const [settings, setSettings] = useState<StepsySettings>(() => StepsyService.getSettings());
  const [todayEntry, setTodayEntry] = useState<StepsyDayEntry>(() => StepsyService.getTodayEntry());
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [hwStatus, setHwStatus] = useState<'checking' | 'live' | 'offline'>('checking');
  const [reportKind, setReportKind] = useState<ReportPeriodKind>('SEVEN');

  // Settings local form inputs
  const [customGoalInput, setCustomGoalInput] = useState(String(settings.dailyGoal));
  const [heightInput, setHeightInput] = useState(String(settings.heightCm));
  const [weightInput, setWeightInput] = useState(String(settings.weightKg));

  const syncHardware = useCallback(async () => {
    const res = await StepsyService.syncHardwarePedometer();
    setTodayEntry(res.today);
    setHwStatus(res.hardwareActive ? 'live' : 'offline');
  }, []);

  useEffect(() => {
    syncHardware();
    const unsub = StepsyService.subscribeLiveUpdates((liveTotal) => {
      setTodayEntry(StepsyService.getTodayEntry());
    });
    return unsub;
  }, [syncHardware]);

  const distance = useMemo(
    () => stepsToDistance(todayEntry.steps, settings.stepLengthCm, settings.unitSystem),
    [todayEntry.steps, settings.stepLengthCm, settings.unitSystem]
  );
  const burnedKcal = useMemo(
    () => stepsToCalories(todayEntry.steps, settings.weightKg),
    [todayEntry.steps, settings.weightKg]
  );
  const goalPct =
    settings.dailyGoal > 0
      ? Math.min(100, Math.round((todayEntry.steps / settings.dailyGoal) * 100))
      : 100;
  const multiplierText =
    settings.dailyGoal > 0
      ? `×${(todayEntry.steps / settings.dailyGoal).toFixed(1)}`
      : '';

  const dayParts = useMemo(
    () => StepsyService.computeDayParts(todayEntry.hourly),
    [todayEntry.hourly]
  );

  const achievements = useMemo(
    () => StepsyService.computeAchievements(),
    [todayEntry.steps, settings.dailyGoal]
  );

  const periodReport = useMemo(
    () => StepsyService.computePeriodReport(reportKind),
    [reportKind, todayEntry.steps, settings.dailyGoal]
  );

  const handleTogglePause = (minutes?: number) => {
    const next = StepsyService.setPaused(!settings.isPaused, minutes);
    setSettings(next);
  };

  const handleAddSteps = (delta: number) => {
    if (settings.isPaused) {
      Alert.alert('Counting Paused', 'Resume step counting first to add steps.');
      return;
    }
    const updated = StepsyService.addManualSteps(delta);
    setTodayEntry(updated);
  };

  const handleSaveCalibration = (goalOverride?: number) => {
    const parsedGoal = goalOverride ?? Math.max(0, parseInt(customGoalInput, 10) || 0);
    const parsedHeight = Math.min(230, Math.max(120, parseInt(heightInput, 10) || 174));
    const parsedWeight = Math.min(220, Math.max(35, parseInt(weightInput, 10) || 72));
    const stepLengthCm = estimatedStepLengthCm(parsedHeight);

    const updated = StepsyService.saveSettings({
      ...settings,
      dailyGoal: parsedGoal,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      stepLengthCm,
    });
    setSettings(updated);
    setCustomGoalInput(String(parsedGoal));
    Alert.alert(
      'Settings Saved',
      `Goal: ${parsedGoal.toLocaleString()} steps • Stride: ${stepLengthCm} cm`
    );
  };

  const handleExport = async (format: 'json' | 'csv') => {
    const payload =
      format === 'json' ? StepsyService.exportBackupJson() : StepsyService.exportCsv();
    await Share.share({
      title: `Stepsy Backup (${format.toUpperCase()})`,
      message: payload,
    });
  };

  const hourly = todayEntry.hourly && todayEntry.hourly.length === 24
    ? todayEntry.hourly
    : new Array(24).fill(0);
  const maxHourVal = Math.max(100, ...hourly);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Stepsy Activity</Text>
          <View style={styles.statusPill}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: settings.isPaused ? '#D97706' : hwStatus === 'live' ? LAV_INK : '#9CA3AF' },
              ]}
            />
            <Text style={styles.statusText}>
              {settings.isPaused
                ? 'Counting Paused'
                : hwStatus === 'live'
                ? 'CoreMotion Hardware Live'
                : 'Offline Sensor Ready'}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={syncHardware} style={styles.iconBtn}>
          <RefreshCw size={18} color={WHITE} />
        </TouchableOpacity>
      </View>

      {/* 4-Tab Bar */}
      <View style={styles.tabBar}>
        {[
          { key: 'today', label: 'Today' },
          { key: 'reports', label: 'Reports' },
          { key: 'milestones', label: 'Badges' },
          { key: 'settings', label: 'Goals' },
        ].map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(t.key as any)}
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
            {/* Hero Volt-Lime Steps Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTop}>
                <Text style={styles.heroDate}>{todayEntry.date}</Text>
                {multiplierText ? (
                  <View style={styles.multPill}>
                    <Text style={styles.multText}>{multiplierText}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.heroSteps}>
                {todayEntry.steps.toLocaleString()}
              </Text>
              <Text style={styles.heroStepsLabel}>STEPS TODAY</Text>

              {/* Progress Bar */}
              <View style={styles.goalTrack}>
                <View style={[styles.goalFill, { width: `${goalPct}%` }]} />
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricChip}>
                  <MapPin size={14} color={LIME} />
                  <Text style={styles.metricChipText}>
                    {distance.formatted} {distance.unit}
                  </Text>
                </View>

                <View style={styles.metricChip}>
                  <Flame size={14} color={LIME} />
                  <Text style={styles.metricChipText}>{burnedKcal} kcal</Text>
                </View>

                <TouchableOpacity
                  style={styles.metricChip}
                  onPress={() => setActiveTab('settings')}
                >
                  <Target size={14} color={LIME} />
                  <Text style={styles.metricChipText}>
                    {settings.dailyGoal > 0
                      ? `${settings.dailyGoal.toLocaleString()}`
                      : 'No Goal'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Pause / Timed Pause & Quick Walk Log */}
              <View style={styles.heroActions}>
                <TouchableOpacity
                  style={[styles.pauseBtn, settings.isPaused && styles.pauseBtnResume]}
                  onPress={() => handleTogglePause()}
                >
                  {settings.isPaused ? (
                    <Play size={15} color={INK} />
                  ) : (
                    <Pause size={15} color={M_COLORS.white} />
                  )}
                  <Text
                    style={[
                      styles.pauseBtnText,
                      settings.isPaused && { color: INK },
                    ]}
                  >
                    {settings.isPaused ? 'Resume' : 'Pause'}
                  </Text>
                </TouchableOpacity>

                {[250, 500, 1000].map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    style={styles.addStepBtn}
                    onPress={() => handleAddSteps(amt)}
                  >
                    <Plus size={12} color={INK} />
                    <Text style={styles.addStepText}>{amt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Streak Callout Strip (StreakCalculator) */}
            {achievements.currentStreak > 0 && (
              <View style={styles.streakBanner}>
                <Text style={styles.streakEmoji}>🔥</Text>
                <Text style={styles.streakText}>
                  {achievements.currentStreak}-day walking streak! Keep hitting{' '}
                  {settings.dailyGoal.toLocaleString()} steps/day.
                </Text>
              </View>
            )}

            {/* 24-Hour Interactive Bar Chart */}
            <View style={styles.darkCard}>
              <View style={styles.cardTopRow}>
                <Text style={styles.cardTitle}>Hourly Activity</Text>
                <Text style={styles.hourInspect}>
                  {selectedHour !== null
                    ? `${String(selectedHour).padStart(2, '0')}:00 • ${hourly[selectedHour]} steps`
                    : 'Tap a bar to inspect'}
                </Text>
              </View>

              <View style={styles.hourChart}>
                {hourly.map((val, h) => {
                  const pct = Math.max(4, Math.round((val / maxHourVal) * 100));
                  const isSel = selectedHour === h;
                  return (
                    <TouchableOpacity
                      key={h}
                      style={styles.hourCol}
                      onPress={() => setSelectedHour(isSel ? null : h)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.hourBar,
                          {
                            height: `${pct}%`,
                            backgroundColor: isSel
                              ? INK
                              : val > 0
                              ? LAV_INK
                              : '#E5E8F0',
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.hourAxis}>
                <Text style={styles.axisLbl}>12 AM</Text>
                <Text style={styles.axisLbl}>6 AM</Text>
                <Text style={styles.axisLbl}>12 PM</Text>
                <Text style={styles.axisLbl}>6 PM</Text>
                <Text style={styles.axisLbl}>11 PM</Text>
              </View>
            </View>

            {/* Day Parts Panel */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Time of Day Breakdown</Text>
              {[dayParts.morning, dayParts.afternoon, dayParts.evening, dayParts.night].map(
                (part) => (
                  <View key={part.label} style={styles.partRow}>
                    <Text style={styles.partLabel}>{part.label}</Text>
                    <View style={styles.partTrack}>
                      <View
                        style={[
                          styles.partFill,
                          { width: `${Math.max(4, part.pct)}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.partVal}>
                      {part.steps.toLocaleString()} ({part.pct}%)
                    </Text>
                  </View>
                )
              )}
            </View>
          </>
        )}

        {activeTab === 'reports' && (
          <>
            <View style={styles.periodRow}>
              {[
                { key: 'WEEK', label: '7 Days' },
                { key: 'MONTH', label: '30 Days' },
              ].map((p) => {
                const active = reportKind === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.periodBtn, active && styles.periodBtnActive]}
                    onPress={() => setReportKind(p.key as ReportPeriodKind)}
                  >
                    <Text
                      style={[
                        styles.periodText,
                        active && styles.periodTextActive,
                      ]}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Report Summary Bento */}
            <View style={styles.reportHero}>
              <View style={styles.repStat}>
                <Text style={styles.repVal}>
                  {periodReport.totalSteps.toLocaleString()}
                </Text>
                <Text style={styles.repLbl}>Total Steps</Text>
              </View>
              <View style={styles.repStat}>
                <Text style={styles.repVal}>
                  {periodReport.avgPerDay.toLocaleString()}
                </Text>
                <Text style={styles.repLbl}>Avg / Day</Text>
              </View>
              <View style={styles.repStat}>
                <Text style={styles.repVal}>{periodReport.goalDays}</Text>
                <Text style={styles.repLbl}>Goal Days</Text>
              </View>
            </View>

            {/* Multi-Day Chart */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>
                Step Trend ({periodReport.bars.length} Days)
              </Text>
              <View style={styles.repChart}>
                {(() => {
                  const maxB = Math.max(
                    settings.dailyGoal || 1000,
                    ...periodReport.bars.map((b) => b.steps)
                  );
                  return periodReport.bars.map((b, i) => {
                    const hPct = Math.max(5, Math.round((b.steps / maxB) * 100));
                    const hit =
                      settings.dailyGoal > 0 && b.steps >= settings.dailyGoal;
                    return (
                      <View key={b.date} style={styles.repCol}>
                        <View style={styles.repTrack}>
                          <View
                            style={[
                              styles.repBar,
                              {
                                height: `${hPct}%`,
                                backgroundColor: hit ? LAV_INK : '#CBD5E1',
                              },
                            ]}
                          />
                        </View>
                        {(periodReport.bars.length <= 7 || i % 5 === 0) && (
                          <Text style={styles.repDayLbl}>{b.label}</Text>
                        )}
                      </View>
                    );
                  });
                })()}
              </View>
            </View>

            {/* Insights */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Stepsy Insights</Text>
              {periodReport.insights.map((ins, i) => (
                <Text key={i} style={styles.insightLine}>
                  • {ins}
                </Text>
              ))}
            </View>
          </>
        )}

        {activeTab === 'milestones' && (
          <>
            {/* Records Card */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Personal Records</Text>
              <View style={styles.recordRow}>
                <View>
                  <Text style={styles.recTitle}>Best Week</Text>
                  <Text style={styles.recSub}>
                    {achievements.bestWeek
                      ? `${achievements.bestWeek.start} → ${achievements.bestWeek.end}`
                      : '-'}
                  </Text>
                </View>
                <Text style={styles.recVal}>
                  {(achievements.bestWeek?.steps || 0).toLocaleString()}
                </Text>
              </View>

              <View style={styles.recordRow}>
                <View>
                  <Text style={styles.recTitle}>Most Active Month</Text>
                  <Text style={styles.recSub}>
                    {achievements.bestMonth?.month || '-'}
                  </Text>
                </View>
                <Text style={styles.recVal}>
                  {(achievements.bestMonth?.steps || 0).toLocaleString()}
                </Text>
              </View>

              <View style={styles.recordRow}>
                <View>
                  <Text style={styles.recTitle}>Longest Goal Streak</Text>
                  <Text style={styles.recSub}>
                    {achievements.longestStreak
                      ? `${achievements.longestStreak.start} → ${achievements.longestStreak.end}`
                      : 'Reach daily goal consecutively'}
                  </Text>
                </View>
                <Text style={styles.recVal}>
                  {achievements.longestStreak?.days || 0} days
                </Text>
              </View>

              <View style={styles.recordRow}>
                <View>
                  <Text style={styles.recTitle}>Total Lifetime Steps</Text>
                  <Text style={styles.recSub}>
                    Across {achievements.daysTracked} tracked days
                  </Text>
                </View>
                <Text style={styles.recVal}>
                  {achievements.totalSteps.toLocaleString()}
                </Text>
              </View>
            </View>

            {/* Next Milestone Card */}
            {achievements.nextMilestone && (
              <View style={styles.nextBadgeCard}>
                <View style={styles.nextBadgeLeft}>
                  <Text style={styles.nextEyebrow}>NEXT MILESTONE</Text>
                  <Text style={styles.nextStepsLeft}>
                    {achievements.nextMilestone.remaining.toLocaleString()} steps to{' '}
                    {achievements.nextMilestone.label}
                  </Text>
                  <View style={styles.goalTrack}>
                    <View
                      style={[
                        styles.goalFill,
                        { width: `${achievements.nextMilestone.pct}%` },
                      ]}
                    />
                  </View>
                </View>
                <View style={styles.nextBadgeIcon}>
                  <Text style={{ fontSize: 28 }}>
                    {achievements.nextMilestone.badge}
                  </Text>
                </View>
              </View>
            )}

            {/* Top 3 Days */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Top 3 Days</Text>
              {achievements.top3Days.map((d, idx) => (
                <View key={d.date} style={styles.recordRow}>
                  <Text style={styles.recTitle}>
                    #{idx + 1} • {d.date}
                  </Text>
                  <Text style={styles.recVal}>{d.steps.toLocaleString()}</Text>
                </View>
              ))}
            </View>

            {/* 20 Stepsy Milestone Badges Grid */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>
                Milestones ({achievements.milestones.filter((m) => m.unlocked).length} / 20)
              </Text>
              <View style={styles.badgeGrid}>
                {achievements.milestones.map((m) => (
                  <View
                    key={m.target}
                    style={[
                      styles.badgeTile,
                      m.unlocked && styles.badgeTileUnlocked,
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 24,
                        opacity: m.unlocked ? 1 : 0.28,
                      }}
                    >
                      {m.badge}
                    </Text>
                    <Text
                      style={[
                        styles.badgeLbl,
                        m.unlocked && { color: LAV_INK },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {activeTab === 'settings' && (
          <>
            {/* Daily Goal Presets */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Daily Step Goal</Text>
              <View style={styles.presetRow}>
                {STEPS_GOAL_PRESETS.map((p) => {
                  const active = settings.dailyGoal === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[styles.presetBtn, active && styles.presetBtnActive]}
                      onPress={() => handleSaveCalibration(p)}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          active && styles.presetTextActive,
                        ]}
                      >
                        {p === 0 ? 'Off' : p.toLocaleString()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  placeholder="Custom daily step goal"
                  placeholderTextColor={MUTED}
                  value={customGoalInput}
                  onChangeText={setCustomGoalInput}
                />
                <TouchableOpacity
                  style={styles.applyBtn}
                  onPress={() => handleSaveCalibration()}
                >
                  <Text style={styles.applyBtnText}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Body Calibration & Units */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Body & Stride Calibration</Text>
              <Text style={styles.calNote}>
                Stepsy Formula: stride = height × 0.415 ({settings.stepLengthCm} cm) •
                kcal = steps × weight × 0.0005
              </Text>

              <View style={styles.twoCol}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.fieldLbl}>Height (cm)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={heightInput}
                    onChangeText={setHeightInput}
                  />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.fieldLbl}>Weight (kg)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={weightInput}
                    onChangeText={setWeightInput}
                  />
                </View>
              </View>

              <View style={styles.periodRow}>
                {(['METRIC', 'IMPERIAL'] as const).map((u) => {
                  const active = settings.unitSystem === u;
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[styles.periodBtn, active && styles.periodBtnActive]}
                      onPress={() => {
                        const updated = StepsyService.saveSettings({
                          ...settings,
                          unitSystem: u,
                        });
                        setSettings(updated);
                      }}
                    >
                      <Text
                        style={[
                          styles.periodText,
                          active && styles.periodTextActive,
                        ]}
                      >
                        {u === 'METRIC' ? 'Metric (km)' : 'Imperial (mi)'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.saveCalBtn}
                onPress={() => handleSaveCalibration()}
              >
                <Text style={styles.saveCalText}>Save Calibration</Text>
              </TouchableOpacity>
            </View>

            {/* Timed Pause */}
            <View style={styles.darkCard}>
              <View style={styles.cardTopRow}>
                <Text style={styles.cardTitle}>Timed Pause</Text>
                <Clock size={16} color={LAV_INK} />
              </View>
              <View style={styles.presetRow}>
                {[15, 60, 120].map((mins) => (
                  <TouchableOpacity
                    key={mins}
                    style={styles.presetBtn}
                    onPress={() => {
                      const next = StepsyService.setPaused(true, mins);
                      setSettings(next);
                      Alert.alert(
                        'Counting Paused',
                        `Step tracking paused for ${mins} minutes.`
                      );
                    }}
                  >
                    <Text style={styles.presetText}>
                      {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Backup & Export */}
            <View style={styles.darkCard}>
              <Text style={styles.cardTitle}>Stepsy Data Export & Backup</Text>
              <View style={styles.twoCol}>
                <TouchableOpacity
                  style={styles.exportBtn}
                  onPress={() => handleExport('json')}
                >
                  <Download size={16} color={INK} />
                  <Text style={styles.exportBtnText}>Export JSON</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.exportBtn, { backgroundColor: M_COLORS.lime }]}
                  onPress={() => handleExport('csv')}
                >
                  <Download size={16} color={INK} />
                  <Text style={styles.exportBtnText}>Export CSV</Text>
                </TouchableOpacity>
              </View>
            </View>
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
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { color: LAV_INK, fontSize: 11, fontWeight: '600' },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
  },
  tabPillActive: { backgroundColor: LIME, borderColor: LIME },
  tabText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: INK },
  scrollContent: { padding: 16, gap: 14 },
  heroCard: {
    backgroundColor: LIME,
    borderRadius: 26,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  heroTop: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroDate: { color: '#343A26', fontSize: 12, fontWeight: '700' },
  multPill: {
    backgroundColor: INK,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  multText: { color: LIME, fontSize: 12, fontWeight: '800' },
  heroSteps: {
    color: INK,
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: 4,
  },
  heroStepsLabel: {
    color: '#343A26',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  goalTrack: {
    width: '100%',
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(18,19,21,0.14)',
    overflow: 'hidden',
    marginTop: 4,
  },
  goalFill: { height: '100%', backgroundColor: INK, borderRadius: 5 },
  metricsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 6,
  },
  metricChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: INK,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 14,
  },
  metricChipText: { color: M_COLORS.white, fontSize: 12, fontWeight: '700' },
  heroActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  pauseBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: INK,
    borderRadius: 12,
    paddingVertical: 10,
  },
  pauseBtnResume: { backgroundColor: M_COLORS.white },
  pauseBtnText: { color: M_COLORS.white, fontSize: 12, fontWeight: '800' },
  addStepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: 'rgba(18,19,21,0.12)',
    borderRadius: 12,
    paddingVertical: 10,
  },
  addStepText: { color: INK, fontSize: 12, fontWeight: '800' },
  streakBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 18,
    padding: 14,
  },
  streakEmoji: { fontSize: 20 },
  streakText: { flex: 1, color: WHITE, fontSize: 13, fontWeight: '600' },
  darkCard: {
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  hourInspect: { color: LAV_INK, fontSize: 11, fontWeight: '700' },
  hourChart: {
    height: 110,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    paddingTop: 8,
  },
  hourCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  hourBar: { width: '80%', borderRadius: 3 },
  hourAxis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisLbl: { color: MUTED, fontSize: 10, fontWeight: '600' },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  partLabel: { width: 70, color: MUTED, fontSize: 12, fontWeight: '600' },
  partTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: M_COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  partFill: { height: '100%', backgroundColor: LAV_INK, borderRadius: 4 },
  partVal: { width: 92, color: WHITE, fontSize: 11, fontWeight: '700', textAlign: 'right' },
  periodRow: { flexDirection: 'row', gap: 8 },
  periodBtn: {
    flex: 1,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
  },
  periodBtnActive: { backgroundColor: INK, borderColor: INK },
  periodText: { color: MUTED, fontSize: 13, fontWeight: '700' },
  periodTextActive: { color: M_COLORS.white },
  reportHero: {
    backgroundColor: LIME,
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  repStat: { flex: 1, alignItems: 'center' },
  repVal: { color: INK, fontSize: 20, fontWeight: '900' },
  repLbl: { color: '#343A26', fontSize: 11, fontWeight: '700', marginTop: 2 },
  repChart: {
    height: 130,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingTop: 10,
  },
  repCol: { flex: 1, height: '100%', alignItems: 'center', gap: 4 },
  repTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  repBar: { width: '72%', borderRadius: 4 },
  repDayLbl: { color: MUTED, fontSize: 9.5, fontWeight: '600' },
  insightLine: { color: MUTED, fontSize: 13, lineHeight: 19 },
  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  recTitle: { color: WHITE, fontSize: 14, fontWeight: '700' },
  recSub: { color: MUTED, fontSize: 11, marginTop: 2 },
  recVal: { color: LAV_INK, fontSize: 15, fontWeight: '800' },
  nextBadgeCard: {
    backgroundColor: LIME,
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  nextBadgeLeft: { flex: 1, gap: 6 },
  nextEyebrow: { color: '#343A26', fontSize: 10, fontWeight: '800' },
  nextStepsLeft: { color: INK, fontSize: 15, fontWeight: '800' },
  nextBadgeIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badgeTile: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 16,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  badgeTileUnlocked: {
    borderWidth: 1,
    borderColor: LAV_INK,
    backgroundColor: M_COLORS.lavenderSoft,
  },
  badgeLbl: { color: MUTED, fontSize: 11, fontWeight: '800' },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetBtn: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  presetBtnActive: { backgroundColor: LIME },
  presetText: { color: WHITE, fontSize: 12, fontWeight: '700' },
  presetTextActive: { color: INK },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: WHITE,
    fontSize: 14,
  },
  applyBtn: {
    backgroundColor: LIME,
    paddingHorizontal: 18,
    borderRadius: 12,
    justifyContent: 'center',
  },
  applyBtnText: { color: INK, fontSize: 13, fontWeight: '800' },
  calNote: { color: MUTED, fontSize: 12, lineHeight: 17 },
  twoCol: { flexDirection: 'row', gap: 10 },
  fieldLbl: { color: MUTED, fontSize: 12, fontWeight: '600' },
  saveCalBtn: {
    backgroundColor: LIME,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveCalText: { color: INK, fontSize: 14, fontWeight: '800' },
  exportBtn: {
    flex: 1,
    backgroundColor: LIME,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  exportBtnText: { color: INK, fontSize: 13, fontWeight: '800' },
});

/**
 * GymDeck Member Mobile - GymMane Hub
 * Awards & Levels, Monthly Recap, 10 Body Measurements, Training Journal,
 * Calculators (Warmup Ramp, TDEE/Macros, Navy BF%, DOTS), and Circuit Timer
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
import { useRouter, useFocusEffect } from 'expo-router';
import {
  ChevronLeft,
  Trophy,
  Ruler,
  BookOpen,
  Calculator,
  Share2,
  Trash2,
  Play,
  Square,
} from 'lucide-react-native';
import {
  GymManeEngine,
  BodyMeasureEntry,
  JournalNoteEntry,
  computeWarmupRamp,
  computeTdeeAndMacros,
  computeNavyBodyFat,
  computeDotsScore,
} from '../../src/services/gymmane/gymManeEngine';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function GymManeToolsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [tab, setTab] = useState<'awards' | 'measures' | 'journal' | 'tools'>('awards');
  const [measures, setMeasures] = useState<BodyMeasureEntry[]>(() =>
    GymManeEngine.getMeasures()
  );
  const [notes, setNotes] = useState<JournalNoteEntry[]>(() =>
    GymManeEngine.getNotes()
  );

  // Measure inputs
  const [mChest, setMChest] = useState('');
  const [mWaist, setMWaist] = useState('');
  const [mBicep, setMBicep] = useState('');
  const [mThigh, setMThigh] = useState('');
  const [mNeck, setMNeck] = useState('');
  const [mShoulders, setMShoulders] = useState('');

  // Journal inputs
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteTag, setNoteTag] = useState<JournalNoteEntry['tag']>('Training');

  // Calculators state
  const [rampWeight, setRampWeight] = useState('100');
  const [tdeeWt, setTdeeWt] = useState('72');
  const [tdeeHt, setTdeeHt] = useState('175');
  const [tdeeAge, setTdeeAge] = useState('26');
  const [bfNeck, setBfNeck] = useState('38');
  const [bfWaist, setBfWaist] = useState('82');
  const [dotsTotal, setDotsTotal] = useState('420');

  // Circuit / Tabata Timer
  const [circuitRunning, setCircuitRunning] = useState(false);
  const [circuitPhase, setCircuitPhase] = useState<'WORK' | 'REST'>('WORK');
  const [circuitRound, setCircuitRound] = useState(1);
  const [circuitSec, setCircuitSec] = useState(40);

  useFocusEffect(
    useCallback(() => {
      setMeasures(GymManeEngine.getMeasures());
      setNotes(GymManeEngine.getNotes());
    }, [])
  );

  useEffect(() => {
    if (!circuitRunning) return;
    const id = setInterval(() => {
      setCircuitSec((prev) => {
        if (prev > 1) return prev - 1;
        if (circuitPhase === 'WORK') {
          setCircuitPhase('REST');
          return 20;
        }
        if (circuitRound >= 8) {
          setCircuitRunning(false);
          setCircuitPhase('WORK');
          setCircuitRound(1);
          return 40;
        }
        setCircuitRound((r) => r + 1);
        setCircuitPhase('WORK');
        return 40;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [circuitRunning, circuitPhase, circuitRound]);

  const gamification = useMemo(() => GymManeEngine.getGamificationStats(), [notes]);
  const recap = useMemo(() => GymManeEngine.getMonthlyRecap(), []);

  const warmupSets = useMemo(
    () => computeWarmupRamp(Number(rampWeight) || 0, 20),
    [rampWeight]
  );
  const tdee = useMemo(
    () =>
      computeTdeeAndMacros(
        Number(tdeeWt) || 72,
        Number(tdeeHt) || 175,
        Number(tdeeAge) || 26,
        'male',
        1.55,
        'maintain'
      ),
    [tdeeWt, tdeeHt, tdeeAge]
  );
  const navyBf = useMemo(
    () =>
      computeNavyBodyFat(
        'male',
        Number(tdeeHt) || 175,
        Number(bfNeck) || 38,
        Number(bfWaist) || 82
      ),
    [tdeeHt, bfNeck, bfWaist]
  );
  const dots = useMemo(
    () => computeDotsScore(Number(dotsTotal) || 0, Number(tdeeWt) || 72, 'male'),
    [dotsTotal, tdeeWt]
  );

  const handleSaveMeasures = () => {
    const entry: BodyMeasureEntry = {
      id: `m_${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      chestCm: Number(mChest) || undefined,
      waistCm: Number(mWaist) || undefined,
      bicepCm: Number(mBicep) || undefined,
      thighCm: Number(mThigh) || undefined,
      neckCm: Number(mNeck) || undefined,
      shouldersCm: Number(mShoulders) || undefined,
    };
    setMeasures(GymManeEngine.saveMeasure(entry));
    Alert.alert('Saved', 'Body measurements logged for today.');
  };

  const handleAddNote = () => {
    if (!noteBody.trim()) {
      Alert.alert('Empty Note', 'Write a short training note first.');
      return;
    }
    setNotes(GymManeEngine.addNote(noteTitle, noteBody, noteTag));
    setNoteTitle('');
    setNoteBody('');
  };

  const handleShareRecap = async () => {
    await Share.share({
      title: `GymDeck Recap — ${recap.monthLabel}`,
      message: `My ${recap.monthLabel} Training Recap:\n• Sessions: ${recap.sessions}\n• Volume Lifted: ${recap.volume} ${recap.unit}\n• PRs Hit: ${recap.prs}\n• GPS Run: ${recap.runKm} km\n• Top Focus: ${recap.topMuscle}`,
    });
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
          <Text style={styles.headerTitle}>GymMane Suite</Text>
          <Text style={styles.headerSub}>
            Lv.{gamification.level} {gamification.levelTitle} • {gamification.xp} XP
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(
          [
            { id: 'awards', label: 'Awards', icon: Trophy },
            { id: 'measures', label: 'Measures', icon: Ruler },
            { id: 'journal', label: 'Journal', icon: BookOpen },
            { id: 'tools', label: 'Tools', icon: Calculator },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setTab(t.id)}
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
          { paddingBottom: insets.bottom + 36 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'awards' && (
          <>
            {/* Monthly Recap Story Card */}
            <View style={styles.recapCard}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.recapKicker}>MONTHLY RECAP</Text>
                  <Text style={styles.recapTitle}>{recap.monthLabel}</Text>
                </View>
                <TouchableOpacity style={styles.shareBtn} onPress={handleShareRecap}>
                  <Share2 size={16} color={INK} />
                </TouchableOpacity>
              </View>
              <View style={styles.recapGrid}>
                <View style={styles.recapStat}>
                  <Text style={styles.recapVal}>{recap.sessions}</Text>
                  <Text style={styles.recapLbl}>Sessions</Text>
                </View>
                <View style={styles.recapStat}>
                  <Text style={styles.recapVal}>{recap.volume}</Text>
                  <Text style={styles.recapLbl}>Vol ({recap.unit})</Text>
                </View>
                <View style={styles.recapStat}>
                  <Text style={styles.recapVal}>{recap.prs}</Text>
                  <Text style={styles.recapLbl}>PRs Hit</Text>
                </View>
                <View style={styles.recapStat}>
                  <Text style={styles.recapVal}>{recap.runKm}km</Text>
                  <Text style={styles.recapLbl}>GPS Run</Text>
                </View>
              </View>
            </View>

            {/* Medals */}
            <Text style={styles.sectionTitle}>Medals & Milestones</Text>
            {gamification.awards.map((a) => (
              <View
                key={a.id}
                style={[styles.awardCard, a.unlocked && styles.awardCardUnlocked]}
              >
                <Text style={styles.awardBadge}>{a.badge}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.awardTitle}>{a.title}</Text>
                  <Text style={styles.awardDesc}>{a.description}</Text>
                </View>
                <Text style={styles.awardProg}>
                  {a.unlocked ? 'UNLOCKED' : a.progressText}
                </Text>
              </View>
            ))}
          </>
        )}

        {tab === 'measures' && (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Log Measurements (cm)</Text>
              <View style={styles.grid2}>
                <TextInput style={styles.inputHalf} placeholder="Chest (cm)" placeholderTextColor={MUTED} keyboardType="decimal-pad" value={mChest} onChangeText={setMChest} />
                <TextInput style={styles.inputHalf} placeholder="Waist (cm)" placeholderTextColor={MUTED} keyboardType="decimal-pad" value={mWaist} onChangeText={setMWaist} />
                <TextInput style={styles.inputHalf} placeholder="Bicep (cm)" placeholderTextColor={MUTED} keyboardType="decimal-pad" value={mBicep} onChangeText={setMBicep} />
                <TextInput style={styles.inputHalf} placeholder="Thigh (cm)" placeholderTextColor={MUTED} keyboardType="decimal-pad" value={mThigh} onChangeText={setMThigh} />
                <TextInput style={styles.inputHalf} placeholder="Neck (cm)" placeholderTextColor={MUTED} keyboardType="decimal-pad" value={mNeck} onChangeText={setMNeck} />
                <TextInput style={styles.inputHalf} placeholder="Shoulders (cm)" placeholderTextColor={MUTED} keyboardType="decimal-pad" value={mShoulders} onChangeText={setMShoulders} />
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveMeasures}>
                <Text style={styles.primaryBtnText}>Save Today&apos;s Measurements</Text>
              </TouchableOpacity>
            </View>

            {measures.map((m) => (
              <View key={m.id} style={styles.card}>
                <Text style={styles.measureDate}>{m.date}</Text>
                <Text style={styles.measureText}>
                  {[
                    m.chestCm && `Chest ${m.chestCm}cm`,
                    m.waistCm && `Waist ${m.waistCm}cm`,
                    m.bicepCm && `Bicep ${m.bicepCm}cm`,
                    m.thighCm && `Thigh ${m.thighCm}cm`,
                    m.neckCm && `Neck ${m.neckCm}cm`,
                    m.shouldersCm && `Shoulders ${m.shouldersCm}cm`,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
            ))}
          </>
        )}

        {tab === 'journal' && (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Add Training Note</Text>
              <View style={styles.tagRow}>
                {(['Training', 'Recovery', 'PR', 'Nutrition'] as const).map((tg) => (
                  <TouchableOpacity
                    key={tg}
                    style={[styles.tagChip, noteTag === tg && styles.tagChipActive]}
                    onPress={() => setNoteTag(tg)}
                  >
                    <Text
                      style={[
                        styles.tagText,
                        noteTag === tg && styles.tagTextActive,
                      ]}
                    >
                      {tg}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.input}
                placeholder="Title (optional)"
                placeholderTextColor={MUTED}
                value={noteTitle}
                onChangeText={setNoteTitle}
              />
              <TextInput
                style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
                placeholder="How did the session feel? Cues, sleep, soreness..."
                placeholderTextColor={MUTED}
                multiline
                value={noteBody}
                onChangeText={setNoteBody}
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={handleAddNote}>
                <Text style={styles.primaryBtnText}>Save Note</Text>
              </TouchableOpacity>
            </View>

            {notes.map((n) => (
              <View key={n.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.noteTitle}>{n.title}</Text>
                  <TouchableOpacity
                    onPress={() => setNotes(GymManeEngine.deleteNote(n.id))}
                  >
                    <Trash2 size={15} color="#FF5E62" />
                  </TouchableOpacity>
                </View>
                <Text style={styles.noteMeta}>
                  {n.tag} • {new Date(n.createdAt).toLocaleDateString()}
                </Text>
                <Text style={styles.noteBody}>{n.body}</Text>
              </View>
            ))}
          </>
        )}

        {tab === 'tools' && (
          <>
            {/* Tabata / HIIT Circuit Timer */}
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.sectionTitle}>Circuit / Tabata Timer</Text>
                  <Text style={styles.calcSub}>
                    Round {circuitRound}/8 • {circuitPhase} (40s / 20s)
                  </Text>
                </View>
                <Text style={styles.timerBig}>{circuitSec}s</Text>
              </View>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => setCircuitRunning((r) => !r)}
              >
                {circuitRunning ? (
                  <Square size={16} color={INK} fill={INK} />
                ) : (
                  <Play size={16} color={INK} fill={INK} />
                )}
                <Text style={styles.primaryBtnText}>
                  {circuitRunning ? 'Pause Timer' : 'Start 8-Round Circuit'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Warmup Ramp Generator */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Warm-up Ramp Generator</Text>
              <TextInput
                style={styles.input}
                placeholder="Working weight (kg)"
                placeholderTextColor={MUTED}
                keyboardType="decimal-pad"
                value={rampWeight}
                onChangeText={setRampWeight}
              />
              {warmupSets.map((w) => (
                <View key={w.label} style={styles.rowBetween}>
                  <Text style={styles.calcRowText}>{w.label}</Text>
                  <Text style={styles.calcRowVal}>
                    {w.weight} kg × {w.reps} reps
                  </Text>
                </View>
              ))}
            </View>

            {/* TDEE & Macro Calculator */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>TDEE & Daily Macros</Text>
              <View style={styles.grid3}>
                <TextInput style={styles.inputThird} value={tdeeWt} onChangeText={setTdeeWt} keyboardType="decimal-pad" placeholder="kg" placeholderTextColor={MUTED} />
                <TextInput style={styles.inputThird} value={tdeeHt} onChangeText={setTdeeHt} keyboardType="decimal-pad" placeholder="cm" placeholderTextColor={MUTED} />
                <TextInput style={styles.inputThird} value={tdeeAge} onChangeText={setTdeeAge} keyboardType="number-pad" placeholder="age" placeholderTextColor={MUTED} />
              </View>
              <Text style={styles.calcHighlight}>
                BMR {tdee.bmr} kcal • TDEE {tdee.tdee} kcal
              </Text>
              <Text style={styles.calcSub}>
                Protein {tdee.proteinG}g • Carbs {tdee.carbsG}g • Fat {tdee.fatG}g
              </Text>
            </View>

            {/* Navy Body Fat & DOTS */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Navy Body Fat % & DOTS Score</Text>
              <View style={styles.grid3}>
                <TextInput style={styles.inputThird} value={bfNeck} onChangeText={setBfNeck} keyboardType="decimal-pad" placeholder="Neck cm" placeholderTextColor={MUTED} />
                <TextInput style={styles.inputThird} value={bfWaist} onChangeText={setBfWaist} keyboardType="decimal-pad" placeholder="Waist cm" placeholderTextColor={MUTED} />
                <TextInput style={styles.inputThird} value={dotsTotal} onChangeText={setDotsTotal} keyboardType="decimal-pad" placeholder="SBD kg" placeholderTextColor={MUTED} />
              </View>
              <Text style={styles.calcHighlight}>
                Est. Body Fat: {navyBf}% • DOTS Strength Score: {dots}
              </Text>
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
  tabText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: INK, fontWeight: '800' },
  scrollContent: { padding: 16, gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recapCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 20,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  recapKicker: { color: LIME_INK, fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  recapTitle: { color: WHITE, fontSize: 20, fontWeight: '900', marginTop: 2 },
  shareBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recapGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  recapStat: { alignItems: 'center', flex: 1 },
  recapVal: { color: WHITE, fontSize: 18, fontWeight: '900' },
  recapLbl: { color: MUTED, fontSize: 11, marginTop: 2 },
  sectionTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  awardCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    opacity: 0.65,
  },
  awardCardUnlocked: { opacity: 1, borderWidth: 1, borderColor: LIME_INK },
  awardBadge: { fontSize: 24 },
  awardTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  awardDesc: { color: MUTED, fontSize: 12, marginTop: 2 },
  awardProg: { color: LIME_INK, fontSize: 11, fontWeight: '800' },
  card: {
    backgroundColor: CARD_DARK,
    borderRadius: M_RADII.lg,
    padding: 15,
    gap: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inputHalf: {
    width: '48.5%',
    backgroundColor: M_COLORS.surfaceElevated,
    color: WHITE,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  grid3: { flexDirection: 'row', gap: 8 },
  inputThird: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    color: WHITE,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  input: {
    backgroundColor: M_COLORS.surfaceElevated,
    color: WHITE,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: INK, fontSize: 14, fontWeight: '900' },
  measureDate: { color: LAV_INK, fontSize: 12, fontWeight: '800' },
  measureText: { color: MUTED, fontSize: 13, lineHeight: 19 },
  tagRow: { flexDirection: 'row', gap: 6 },
  tagChip: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
  },
  tagChipActive: { backgroundColor: LIME },
  tagText: { color: MUTED, fontSize: 11.5, fontWeight: '700' },
  tagTextActive: { color: INK, fontWeight: '800' },
  noteTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  noteMeta: { color: LAV_INK, fontSize: 11, fontWeight: '600' },
  noteBody: { color: MUTED, fontSize: 13, lineHeight: 19 },
  timerBig: { color: LAV_INK, fontSize: 28, fontWeight: '900' },
  calcRowText: { color: MUTED, fontSize: 13 },
  calcRowVal: { color: LIME_INK, fontSize: 13, fontWeight: '800' },
  calcHighlight: { color: LAV_INK, fontSize: 14, fontWeight: '800' },
  calcSub: { color: MUTED, fontSize: 12 },
});

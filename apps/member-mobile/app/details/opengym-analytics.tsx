/**
 * GymDeck Member Mobile - openGym Progress, 1RM, Structural Balance, Muscle Map & Export
 */

import React, { useState, useCallback, useMemo } from 'react';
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
  Download,
  Trophy,
  Scale,
  Activity,
  Flame,
} from 'lucide-react-native';
import {
  OpenGymEngine,
  OpenGymState,
  OneRmFormula,
  estimate1RM,
} from '../../src/services/opengym/openGymEngine';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

const FORMULA_OPTIONS: Array<{ id: OneRmFormula; label: string }> = [
  { id: 'epley', label: 'Epley' },
  { id: 'brzycki', label: 'Brzycki' },
  { id: 'weighted', label: 'Weighted Ensemble' },
];

export default function OpenGymAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [state, setState] = useState<OpenGymState>(() => OpenGymEngine.getState());
  const [calcWeight, setCalcWeight] = useState('80');
  const [calcReps, setCalcReps] = useState('8');
  const [weightInput, setWeightInput] = useState('');

  useFocusEffect(
    useCallback(() => {
      setState(OpenGymEngine.getState());
    }, [])
  );

  const muscleVolume = useMemo(
    () => OpenGymEngine.getMuscleVolumeLast7Days(state),
    [state]
  );
  const structuralBalance = useMemo(
    () => OpenGymEngine.getStructuralBalance(state),
    [state]
  );
  const heatmap = useMemo(() => OpenGymEngine.getHeatmap84Days(state), [state]);

  const lifetimeVolume = useMemo(
    () => state.history.reduce((acc, w) => acc + w.totalVolume, 0),
    [state.history]
  );

  const est1Rm = estimate1RM(
    Number(calcWeight) || 0,
    Number(calcReps) || 0,
    state.oneRmFormula
  );

  const handleFormulaChange = (f: OneRmFormula) => {
    const next = { ...state, oneRmFormula: f };
    OpenGymEngine.saveState(next);
    setState(next);
  };

  const handleLogWeight = () => {
    const val = parseFloat(weightInput);
    if (!val || val < 25 || val > 300) {
      Alert.alert('Invalid Weight', 'Enter a valid weight in kg (e.g. 74.5).');
      return;
    }
    const next = OpenGymEngine.logBodyWeight(val);
    setState(next);
    setWeightInput('');
  };

  const handleExportCsv = async () => {
    const csv = OpenGymEngine.exportCsv(state);
    await Share.share({
      title: 'openGym Workouts CSV',
      message: csv,
    });
  };

  const handleExportJson = async () => {
    await Share.share({
      title: 'openGym Full JSON Backup',
      message: JSON.stringify(state, null, 2),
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
          <Text style={styles.headerTitle}>openGym Analytics</Text>
          <Text style={styles.headerSub}>
            {state.history.length} Sessions • {lifetimeVolume.toLocaleString()} {state.unit} Lifted
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 36 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 84-Day Activity Heatmap */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Flame size={17} color={M_COLORS.coral} />
            <Text style={styles.cardTitle}>12-Week Activity Heatmap</Text>
          </View>
          <View style={styles.heatmapGrid}>
            {heatmap.map((cell) => {
              const bg =
                cell.count === 0
                  ? M_COLORS.boneDeep
                  : cell.volume > 5000
                    ? M_COLORS.coral
                    : 'rgba(244, 81, 30, 0.45)';
              return (
                <View
                  key={cell.date}
                  style={[styles.heatCell, { backgroundColor: bg }]}
                />
              );
            })}
          </View>
        </View>

        {/* Muscle Volume & Recovery Map (Last 7 Days) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Activity size={17} color={LAV_INK} />
            <Text style={styles.cardTitle}>7-Day Muscle Volume & Recovery</Text>
          </View>
          {Object.entries(muscleVolume).map(([muscle, sets]) => {
            const pct = Math.min(100, Math.round((sets / 15) * 100));
            const status =
              sets === 0
                ? 'Untrained'
                : sets >= 12
                  ? 'Recovering'
                  : 'Optimal';
            return (
              <View key={muscle} style={styles.barWrap}>
                <View style={styles.rowBetween}>
                  <Text style={styles.barLabel}>{muscle}</Text>
                  <Text style={styles.barValue}>
                    {sets} sets • {status}
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${pct}%` }]} />
                </View>
              </View>
            );
          })}
        </View>

        {/* Estimated 1RM Calculator */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Trophy size={17} color={LIME_INK} />
            <Text style={styles.cardTitle}>Estimated 1RM Calculator</Text>
          </View>

          <View style={styles.chipRow}>
            {FORMULA_OPTIONS.map((opt) => {
              const active = state.oneRmFormula === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => handleFormulaChange(opt.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.calcRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLbl}>Weight ({state.unit})</Text>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                value={calcWeight}
                onChangeText={setCalcWeight}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLbl}>Reps</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={calcReps}
                onChangeText={setCalcReps}
              />
            </View>
            <View style={styles.estBox}>
              <Text style={styles.estLbl}>EST. 1RM</Text>
              <Text style={styles.estVal}>
                {est1Rm} {state.unit}
              </Text>
            </View>
          </View>
        </View>

        {/* Structural Balance Ratios */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Structural Balance Ratios</Text>
          {structuralBalance.map((item) => (
            <View key={item.label} style={styles.balanceRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.balanceLabel}>{item.label}</Text>
                <Text style={styles.balanceDetail}>{item.detail}</Text>
              </View>
              <Text style={styles.balanceActual}>
                {item.actual !== null ? item.actual : '--'} / {item.target}
              </Text>
            </View>
          ))}
        </View>

        {/* Body Weight Tracker */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Scale size={17} color={LAV_INK} />
            <Text style={styles.cardTitle}>Body Weight Log</Text>
          </View>
          <View style={styles.weightRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Today's weight (kg)"
              placeholderTextColor={MUTED}
              keyboardType="decimal-pad"
              value={weightInput}
              onChangeText={setWeightInput}
            />
            <TouchableOpacity style={styles.logBtn} onPress={handleLogWeight}>
              <Text style={styles.logBtnText}>Log</Text>
            </TouchableOpacity>
          </View>
          {state.bodyWeights.slice(0, 5).map((bw) => (
            <View key={bw.date} style={styles.bwRow}>
              <Text style={styles.bwDate}>{bw.date}</Text>
              <Text style={styles.bwVal}>{bw.weightKg} kg</Text>
            </View>
          ))}
        </View>

        {/* Export CSV / JSON */}
        <View style={styles.exportRow}>
          <TouchableOpacity style={styles.exportBtn} onPress={handleExportCsv}>
            <Download size={16} color={INK} />
            <Text style={styles.exportText}>Export CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.exportBtnSecondary} onPress={handleExportJson}>
            <Download size={16} color={LAV_INK} />
            <Text style={styles.exportTextSecondary}>Export JSON</Text>
          </TouchableOpacity>
        </View>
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
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 18, fontWeight: '800' },
  headerSub: { color: LAV_INK, fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  scrollContent: { padding: 16, gap: 14 },
  card: {
    backgroundColor: CARD_DARK,
    borderRadius: M_RADII.lg,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: WHITE, fontSize: 15.5, fontWeight: '800' },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    backgroundColor: M_COLORS.bone,
    padding: 10,
    borderRadius: 14,
  },
  heatCell: {
    width: 14,
    height: 14,
    borderRadius: 4,
  },
  barWrap: { gap: 5 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { color: WHITE, fontSize: 13, fontWeight: '700' },
  barValue: { color: MUTED, fontSize: 12 },
  barTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: M_COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: M_COLORS.lavender, borderRadius: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
  },
  chipActive: { backgroundColor: LIME },
  chipText: { color: MUTED, fontSize: 11.5, fontWeight: '700' },
  chipTextActive: { color: INK, fontWeight: '800' },
  calcRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  inputLbl: { color: MUTED, fontSize: 11, marginBottom: 4 },
  input: {
    backgroundColor: M_COLORS.surfaceElevated,
    color: WHITE,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
  },
  estBox: {
    backgroundColor: M_COLORS.lavender,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
  },
  estLbl: { color: 'rgba(18,19,21,0.72)', fontSize: 10, fontWeight: '800' },
  estVal: { color: M_COLORS.darkInk, fontSize: 16, fontWeight: '900', marginTop: 2 },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
    paddingTop: 10,
  },
  balanceLabel: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  balanceDetail: { color: MUTED, fontSize: 11.5, marginTop: 2 },
  balanceActual: { color: LIME_INK, fontSize: 13.5, fontWeight: '800' },
  weightRow: { flexDirection: 'row', gap: 8 },
  logBtn: {
    backgroundColor: LIME,
    paddingHorizontal: 18,
    borderRadius: M_RADII.pill,
    justifyContent: 'center',
  },
  logBtnText: { color: INK, fontSize: 13.5, fontWeight: '900' },
  bwRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  bwDate: { color: MUTED, fontSize: 12.5 },
  bwVal: { color: WHITE, fontSize: 12.5, fontWeight: '700' },
  exportRow: { flexDirection: 'row', gap: 10 },
  exportBtn: {
    flex: 1,
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  exportText: { color: INK, fontSize: 13.5, fontWeight: '900' },
  exportBtnSecondary: {
    flex: 1,
    backgroundColor: CARD_DARK,
    borderRadius: M_RADII.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  exportTextSecondary: { color: LAV_INK, fontSize: 13.5, fontWeight: '800' },
});

/**
 * GymDeck Member Mobile — Fitness Progress & Measurements Screen
 * Hybrid Obsidian + Warm Bone Physical Metrics + Volt-Lime/Lavender Milestones
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Scale,
  Ruler,
  Award,
  Plus,
} from 'lucide-react-native';
import {
  useWeightHistory,
  useBodyMeasurements,
  useMilestones,
  useLogWeight,
} from '../../src/hooks';
import { MemberSubHeader } from '../../src/components/common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII } from '../../src/theme/memberTheme';

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { data: weightLogs, isLoading: wtLoading, refetch: refetchWt } = useWeightHistory();
  const { data: measurements } = useBodyMeasurements();
  const { data: milestones } = useMilestones();
  const logWeightMutation = useLogWeight();

  const [newWeight, setNewWeight] = useState('');
  const [showLogInput, setShowLogInput] = useState(false);

  const handleSaveWeight = async () => {
    const num = parseFloat(newWeight);
    if (!num || num < 30 || num > 300) {
      Alert.alert('Invalid Weight', 'Please enter a valid weight in kilograms (e.g. 78.5).');
      return;
    }

    try {
      await logWeightMutation.mutateAsync(num);
      setNewWeight('');
      setShowLogInput(false);
      Alert.alert('Success', 'Weight measurement saved.');
    } catch {
      Alert.alert('Error', 'Failed to save weight log.');
    }
  };

  const weights = weightLogs || [];
  const latestWeight = weights[0]?.weightKg || 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <MemberSubHeader
        eyebrow="BODY ANALYTICS"
        title="Fitness Progress"
        topInset={insets.top}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 20, 32) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={wtLoading}
            onRefresh={() => {
              void refetchWt();
            }}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        {/* Warm Bone Weight Hero Card (Image 2 Tactile Card) */}
        <View style={styles.boneHeroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <View style={styles.eyebrowRow}>
                <Scale size={14} color={M_COLORS.coral} strokeWidth={2.2} />
                <Text style={styles.boneEyebrow}>CURRENT BODY WEIGHT</Text>
              </View>
              <View style={styles.weightNumRow}>
                <Text style={[styles.bigWeight, M_FONT.tabular]}>
                  {latestWeight > 0 ? latestWeight.toFixed(1) : '--'}
                </Text>
                <Text style={styles.unitText}>kg</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setShowLogInput(!showLogInput)}
              style={styles.addLogBtn}
              accessibilityRole="button"
              accessibilityLabel="Log new body weight"
              activeOpacity={0.82}
            >
              <Plus size={16} color={M_COLORS.lime} strokeWidth={2.5} />
              <Text style={styles.addLogText}>Log Weight</Text>
            </TouchableOpacity>
          </View>

          {showLogInput && (
            <View style={styles.logInputContainer}>
              <TextInput
                style={styles.weightInput}
                placeholder="e.g. 78.5"
                placeholderTextColor={M_COLORS.boneMuted}
                keyboardType="numeric"
                value={newWeight}
                onChangeText={setNewWeight}
              />
              <TouchableOpacity
                onPress={handleSaveWeight}
                disabled={logWeightMutation.isPending}
                style={styles.saveWeightBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.saveWeightText}>
                  {logWeightMutation.isPending ? 'Saving...' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Historical Logs List */}
          <View style={styles.weightHistoryBox}>
            <Text style={styles.historySubtitle}>Recent Weight Log History</Text>
            {weights.length === 0 ? (
              <Text style={styles.emptyLogText}>No weight entries recorded yet.</Text>
            ) : (
              weights.slice(0, 5).map((w) => (
                <View key={w.id} style={styles.weightLogRow}>
                  <Text style={styles.logDate}>{w.date}</Text>
                  <Text style={[styles.logVal, M_FONT.tabular]}>
                    {w.weightKg.toFixed(1)} kg {w.bmi ? `· BMI ${w.bmi}` : ''}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Body Measurements Card */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ruler size={16} color={M_COLORS.lavenderInk} />
            <Text style={styles.sectionTitle}>Body Circumference Measurements</Text>
          </View>

          <View style={styles.measurementCard}>
            {measurements && measurements[0] ? (
              <View style={styles.gridContainer}>
                <View style={styles.gridItem}>
                  <Text style={styles.gridLabel}>CHEST</Text>
                  <Text style={[styles.gridVal, M_FONT.tabular]}>
                    {measurements[0].chestCm} cm
                  </Text>
                </View>
                <View style={styles.gridItem}>
                  <Text style={styles.gridLabel}>WAIST</Text>
                  <Text style={[styles.gridVal, M_FONT.tabular]}>
                    {measurements[0].waistCm} cm
                  </Text>
                </View>
                <View style={styles.gridItem}>
                  <Text style={styles.gridLabel}>ARMS</Text>
                  <Text style={[styles.gridVal, M_FONT.tabular]}>
                    {measurements[0].armsCm} cm
                  </Text>
                </View>
                <View style={styles.gridItem}>
                  <Text style={styles.gridLabel}>THIGHS</Text>
                  <Text style={[styles.gridVal, M_FONT.tabular]}>
                    {measurements[0].thighsCm} cm
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.noDataText}>No measurement data available.</Text>
            )}
          </View>
        </View>

        {/* Milestones Card */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Award size={16} color={M_COLORS.limeInk} />
            <Text style={styles.sectionTitle}>Fitness Milestones & Badges</Text>
          </View>

          <View style={styles.milestonesList}>
            {(milestones || []).length === 0 ? (
              <View style={styles.measurementCard}>
                <Text style={styles.noDataText}>
                  Complete workouts and check-ins to unlock milestone badges.
                </Text>
              </View>
            ) : (
              (milestones || []).map((m) => (
                <View key={m.id} style={styles.milestoneCard}>
                  <View style={styles.msIconCircle}>
                    <Award size={20} color={M_COLORS.darkInk} />
                  </View>
                  <View style={styles.msTextWrapper}>
                    <Text style={styles.msTitle}>{m.title}</Text>
                    <Text style={styles.msDesc}>{m.description}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  boneHeroCard: {
    backgroundColor: M_COLORS.bone,
    borderRadius: M_RADII.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
    marginBottom: 24,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  boneEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: M_COLORS.coral,
  },
  weightNumRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
    gap: 6,
  },
  bigWeight: {
    fontSize: 40,
    fontWeight: '900',
    color: M_COLORS.boneInk,
    letterSpacing: -1,
  },
  unitText: {
    fontSize: 18,
    fontWeight: '800',
    color: M_COLORS.coral,
  },
  addLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: M_RADII.pill,
    gap: 6,
    minHeight: 42,
  },
  addLogText: {
    color: M_COLORS.offWhite,
    fontSize: 13,
    fontWeight: '800',
  },
  logInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.boneBorder,
  },
  weightInput: {
    flex: 1,
    height: 44,
    backgroundColor: M_COLORS.white,
    borderColor: M_COLORS.boneBorder,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: M_COLORS.boneInk,
    fontSize: 15,
    fontWeight: '700',
  },
  saveWeightBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: M_RADII.pill,
    backgroundColor: M_COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveWeightText: {
    color: M_COLORS.white,
    fontWeight: '800',
    fontSize: 13.5,
  },
  weightHistoryBox: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.boneBorder,
    gap: 8,
  },
  historySubtitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.boneMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  emptyLogText: {
    fontSize: 12.5,
    color: M_COLORS.boneMuted,
  },
  weightLogRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logDate: {
    fontSize: 13,
    fontWeight: '600',
    color: M_COLORS.boneMuted,
  },
  logVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  section: {
    marginBottom: 22,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  measurementCard: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    padding: 16,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    width: '48%',
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 16,
    padding: 14,
  },
  gridLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: M_COLORS.lavenderInk,
  },
  gridVal: {
    fontSize: 20,
    fontWeight: '900',
    color: M_COLORS.text,
    marginTop: 4,
  },
  noDataText: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
  },
  milestonesList: {
    gap: 10,
  },
  milestoneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 18,
    padding: 14,
    gap: 14,
  },
  msIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: M_COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msTextWrapper: {
    flex: 1,
  },
  msTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  msDesc: {
    fontSize: 12.5,
    color: M_COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
});

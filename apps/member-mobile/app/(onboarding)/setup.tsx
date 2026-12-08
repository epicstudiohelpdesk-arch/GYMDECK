/**
 * GymDeck Member Mobile - Progressive Onboarding Setup
 * Stages: Personal Info -> Objectives -> Experience -> Training -> Nutrition -> Permissions -> Gym Link -> Init -> Complete
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  ShieldCheck,
  Sparkles,
  QrCode,
} from 'lucide-react-native';
import { useAuthStore } from '../../src/store';
import { FastAppStorage } from '../../src/services/storage';

const BG = '#121315';
const CARD = '#1D1F22';
const BORDER = '#26292E';
const LIME = '#D4F74E';
const WHITE = '#FFFFFF';
const MUTED = '#8E929B';

const OBJECTIVES = [
  'Muscle Building',
  'Fat Loss',
  'Strength Development',
  'General Fitness',
  'Endurance',
  'Overall Health',
] as const;

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
const ENVIRONMENTS = ['Gym', 'Home', 'Both'] as const;
const DIETS = ['Non-vegetarian', 'Vegetarian', 'Vegan', 'Other'] as const;

export default function OnboardingSetupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, setOnboarded } = useAuthStore();

  const [stage, setStage] = useState(0);
  const [name, setName] = useState(user?.fullName || '');
  const [dob, setDob] = useState('');
  const [heightCm, setHeightCm] = useState('175');
  const [weightKg, setWeightKg] = useState('75');
  const [units, setUnits] = useState<'metric' | 'imperial'>('metric');
  const [primaryGoal, setPrimaryGoal] = useState<string>('Muscle Building');
  const [secondaryGoals, setSecondaryGoals] = useState<string[]>([]);
  const [experience, setExperience] = useState<string>('Intermediate');
  const [trainingDays, setTrainingDays] = useState('4');
  const [durationMin, setDurationMin] = useState('60');
  const [environment, setEnvironment] = useState<string>('Gym');
  const [diet, setDiet] = useState<string>('Non-vegetarian');
  const [allergies, setAllergies] = useState('');
  const [gymCode, setGymCode] = useState('');
  const [gymStatus, setGymStatus] = useState<'skipped' | 'pending_verification'>('skipped');

  const TOTAL_STAGES = 8;

  const toggleSecondary = (g: string) => {
    if (g === primaryGoal) return;
    setSecondaryGoals((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  };

  const handleFinish = () => {
    FastAppStorage.setString(
      'member_onboarding_profile_v1',
      JSON.stringify({
        name: name.trim() || 'Member',
        dob,
        heightCm: Number(heightCm) || 175,
        weightKg: Number(weightKg) || 75,
        units,
        primaryGoal,
        secondaryGoals,
        experience,
        trainingDays: Number(trainingDays) || 4,
        durationMin: Number(durationMin) || 60,
        environment,
        diet,
        allergies,
        gymCode: gymCode.trim(),
        gymStatus,
        completedAt: new Date().toISOString(),
      })
    );
    setOnboarded(true);
    router.replace('/(main)/(tabs)');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (stage > 0 ? setStage(stage - 1) : router.back())}
          style={styles.iconBtn}
        >
          <ChevronLeft size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.stepTag}>
            STEP {stage + 1} OF {TOTAL_STAGES}
          </Text>
          <Text style={styles.headerTitle}>Personalize GymDeck</Text>
        </View>
        <TouchableOpacity onPress={handleFinish}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${((stage + 1) / TOTAL_STAGES) * 100}%` },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {stage === 0 && (
          <View style={styles.section}>
            <Text style={styles.title}>Personal Information</Text>
            <Text style={styles.sub}>
              Used for accurate calorie targets, workout volume, and pace metrics.
            </Text>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={MUTED}
              style={styles.input}
            />
            <Text style={styles.label}>Date of Birth (Optional)</Text>
            <TextInput
              value={dob}
              onChangeText={setDob}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={MUTED}
              style={styles.input}
            />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Height ({units === 'metric' ? 'cm' : 'in'})</Text>
                <TextInput
                  value={heightCm}
                  onChangeText={setHeightCm}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Weight ({units === 'metric' ? 'kg' : 'lb'})</Text>
                <TextInput
                  value={weightKg}
                  onChangeText={setWeightKg}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>
            <View style={styles.row}>
              {(['metric', 'imperial'] as const).map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[styles.pill, units === u && styles.pillActive]}
                  onPress={() => setUnits(u)}
                >
                  <Text style={[styles.pillText, units === u && styles.pillTextActive]}>
                    {u === 'metric' ? 'Metric (kg / cm)' : 'Imperial (lb / in)'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {stage === 1 && (
          <View style={styles.section}>
            <Text style={styles.title}>Fitness Objectives</Text>
            <Text style={styles.sub}>Select one primary goal and optional secondary goals.</Text>
            {OBJECTIVES.map((obj) => {
              const isPrimary = primaryGoal === obj;
              const isSec = secondaryGoals.includes(obj);
              return (
                <TouchableOpacity
                  key={obj}
                  style={[
                    styles.optionCard,
                    (isPrimary || isSec) && styles.optionCardActive,
                  ]}
                  onPress={() => setPrimaryGoal(obj)}
                  onLongPress={() => toggleSecondary(obj)}
                >
                  <Text style={styles.optionTitle}>{obj}</Text>
                  <Text style={styles.optionBadge}>
                    {isPrimary ? 'PRIMARY' : isSec ? 'SECONDARY' : 'TAP TO SELECT'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {stage === 2 && (
          <View style={styles.section}>
            <Text style={styles.title}>Experience Level</Text>
            <Text style={styles.sub}>
              Personalizes recommendations without restricting the exercise library.
            </Text>
            {LEVELS.map((lvl) => (
              <TouchableOpacity
                key={lvl}
                style={[styles.optionCard, experience === lvl && styles.optionCardActive]}
                onPress={() => setExperience(lvl)}
              >
                <Text style={styles.optionTitle}>{lvl}</Text>
                {experience === lvl && <Check size={18} color={LIME} />}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {stage === 3 && (
          <View style={styles.section}>
            <Text style={styles.title}>Training Preferences</Text>
            <Text style={styles.label}>Training Days per Week</Text>
            <TextInput
              value={trainingDays}
              onChangeText={setTrainingDays}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Session Duration (minutes)</Text>
            <TextInput
              value={durationMin}
              onChangeText={setDurationMin}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Training Environment</Text>
            <View style={styles.row}>
              {ENVIRONMENTS.map((env) => (
                <TouchableOpacity
                  key={env}
                  style={[styles.pill, environment === env && styles.pillActive]}
                  onPress={() => setEnvironment(env)}
                >
                  <Text style={[styles.pillText, environment === env && styles.pillTextActive]}>
                    {env}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {stage === 4 && (
          <View style={styles.section}>
            <Text style={styles.title}>Nutrition Preferences</Text>
            <View style={styles.wrap}>
              {DIETS.map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[styles.pill, diet === d && styles.pillActive]}
                  onPress={() => setDiet(d)}
                >
                  <Text style={[styles.pillText, diet === d && styles.pillTextActive]}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Allergies or Dietary Restrictions (Optional)</Text>
            <TextInput
              value={allergies}
              onChangeText={setAllergies}
              placeholder="e.g. Lactose, Peanuts"
              placeholderTextColor={MUTED}
              style={styles.input}
            />
          </View>
        )}

        {stage === 5 && (
          <View style={styles.section}>
            <Text style={styles.title}>Permissions</Text>
            <Text style={styles.sub}>
              GymDeck requests permissions only when you use each feature. Denying any permission never breaks unrelated features.
            </Text>
            {[
              { title: 'Physical Activity & Motion', desc: 'Offline step counting and walking streaks.' },
              { title: 'Location (GPS)', desc: 'Running route, distance, and pace tracking.' },
              { title: 'Camera & Photos', desc: 'Meal calorie scanning, equipment ID, and private progress photos.' },
              { title: 'Microphone', desc: 'Voice-to-text food logging and audio coaching.' },
            ].map((p) => (
              <View key={p.title} style={styles.infoCard}>
                <ShieldCheck size={18} color={LIME} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoTitle}>{p.title}</Text>
                  <Text style={styles.infoSub}>{p.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {stage === 6 && (
          <View style={styles.section}>
            <Text style={styles.title}>Connect Your Gym (Optional)</Text>
            <Text style={styles.sub}>
              GymDeck Members works 100% independently. Connect a GymDeck-enabled gym to unlock attendance, dues, and store orders.
            </Text>
            <Text style={styles.label}>Gym Invitation Code</Text>
            <TextInput
              value={gymCode}
              onChangeText={(t) => {
                setGymCode(t);
                setGymStatus(t.trim() ? 'pending_verification' : 'skipped');
              }}
              placeholder="e.g. GYM-2026-ALPHA"
              placeholderTextColor={MUTED}
              style={styles.input}
            />
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => router.push('/(onboarding)/gym-linking' as any)}
            >
              <QrCode size={16} color={LIME} />
              <Text style={styles.secondaryBtnText}>Scan Gym QR / Search Gyms</Text>
            </TouchableOpacity>
          </View>
        )}

        {stage === 7 && (
          <View style={styles.section}>
            <View style={styles.completeIcon}>
              <Sparkles size={28} color={BG} />
            </View>
            <Text style={styles.title}>Environment Ready</Text>
            <Text style={styles.sub}>
              Your local exercise database, anatomical body map, nutrition engine, and offline storage are initialized.
            </Text>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryRow}>Primary Goal: {primaryGoal}</Text>
              <Text style={styles.summaryRow}>Experience: {experience}</Text>
              <Text style={styles.summaryRow}>
                Schedule: {trainingDays} days/week · {durationMin} min · {environment}
              </Text>
              <Text style={styles.summaryRow}>Diet: {diet}</Text>
              <Text style={styles.summaryRow}>
                Gym Connection: {gymStatus === 'pending_verification' ? 'Pending Verification' : 'Standalone Mode'}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
        {stage < TOTAL_STAGES - 1 ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={() => setStage(stage + 1)}>
            <Text style={styles.primaryBtnText}>Continue</Text>
            <ChevronRight size={18} color={BG} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.primaryBtn} onPress={handleFinish}>
            <Dumbbell size={18} color={BG} />
            <Text style={styles.primaryBtnText}>ENTER MY DASHBOARD</Text>
          </TouchableOpacity>
        )}
      </View>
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
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: CARD,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  stepTag: { color: LIME, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { color: WHITE, fontSize: 16, fontWeight: '800' },
  skipText: { color: MUTED, fontSize: 13, fontWeight: '700' },
  progressTrack: {
    height: 3,
    backgroundColor: CARD,
    marginHorizontal: 16,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: LIME },
  scroll: { padding: 16 },
  section: { gap: 12 },
  title: { color: WHITE, fontSize: 22, fontWeight: '800' },
  sub: { color: MUTED, fontSize: 13, lineHeight: 19 },
  label: { color: WHITE, fontSize: 12.5, fontWeight: '700', marginTop: 4 },
  input: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: WHITE,
    fontSize: 14,
  },
  row: { flexDirection: 'row', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flex: 1,
    minWidth: 100,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  pillActive: { backgroundColor: LIME, borderColor: LIME },
  pillText: { color: MUTED, fontSize: 12.5, fontWeight: '700' },
  pillTextActive: { color: BG, fontWeight: '800' },
  optionCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionCardActive: { borderColor: LIME, backgroundColor: '#20241D' },
  optionTitle: { color: WHITE, fontSize: 14.5, fontWeight: '700' },
  optionBadge: { color: LIME, fontSize: 10, fontWeight: '800' },
  infoCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  infoTitle: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  infoSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingVertical: 12,
  },
  secondaryBtnText: { color: LIME, fontSize: 13.5, fontWeight: '700' },
  completeIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginVertical: 8,
  },
  summaryCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  summaryRow: { color: WHITE, fontSize: 13.5, fontWeight: '600' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: BG,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E2024',
  },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: BG, fontSize: 15, fontWeight: '800' },
});

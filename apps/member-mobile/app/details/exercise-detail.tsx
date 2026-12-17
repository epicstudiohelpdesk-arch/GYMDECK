/**
 * GymDeck Member Mobile - Exercise Details Screen
 * Shows 2D/3D demonstration, voice readout, primary/secondary muscles,
 * step-by-step instructions, posture cues, and Add to Workout / Start actions.
 */

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  Play,
  Plus,
  Volume2,
  Dumbbell,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react-native';
import { EXERCISE_DATABASE } from '../../src/services/ai/exerciseDbService';
import { ExerciseTutorialPlayer } from '../../src/components/ai/ExerciseTutorialPlayer';
import { VoiceCoachService } from '../../src/services/ai/voiceCoachService';
import { OpenGymEngine } from '../../src/services/opengym/openGymEngine';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD = M_COLORS.surface;
const BORDER = M_COLORS.border;
const LIME = M_COLORS.lime;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function ExerciseDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [isSpeaking, setIsSpeaking] = useState(false);

  const exercise = useMemo(
    () => EXERCISE_DATABASE.find((e) => e.id === id) || EXERCISE_DATABASE[0],
    [id]
  );

  const handleVoiceReadout = async () => {
    setIsSpeaking(true);
    try {
      await VoiceCoachService.speakSteps(
        exercise.instructions,
        [],
        VoiceCoachService.getPreferredLanguage()
      );
    } finally {
      setIsSpeaking(false);
    }
  };

  const handleStartExercise = () => {
    const state = OpenGymEngine.getState();
    const customId = `rt_ex_${Date.now()}`;
    OpenGymEngine.saveState({
      ...state,
      routines: [
        {
          id: customId,
          name: exercise.name,
          emoji: '🏋️',
          exercises: [
            {
              exerciseId: exercise.id,
              sets: 3,
              targetReps: 10,
              repRangeMax: 12,
              restSec: 90,
              progression: 'double',
            },
          ],
        },
        ...state.routines,
      ],
    });
    router.push(`/details/opengym-session?routineId=${customId}` as any);
  };

  const handleAddToWorkout = () => {
    const state = OpenGymEngine.getState();
    const target = state.routines[0];
    if (!target) {
      handleStartExercise();
      return;
    }
    const already = target.exercises.some((e) => e.exerciseId === exercise.id);
    if (!already) {
      const updated = state.routines.map((r, idx) =>
        idx === 0
          ? {
              ...r,
              exercises: [
                ...r.exercises,
                {
                  exerciseId: exercise.id,
                  sets: 3,
                  targetReps: 10,
                  repRangeMax: 12,
                  restSec: 90,
                  progression: 'double' as const,
                },
              ],
            }
          : r
      );
      OpenGymEngine.saveState({ ...state, routines: updated });
    }
    Alert.alert('Added to Workout', `${exercise.name} added to "${target.name}".`);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
          <Text style={styles.tag}>{exercise.bodyPart.toUpperCase()}</Text>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {exercise.name}
          </Text>
        </View>
        <TouchableOpacity onPress={handleVoiceReadout} style={styles.iconBtn}>
          <Volume2 size={18} color={isSpeaking ? M_COLORS.limeInk : WHITE} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 96 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.boneStageCard}>
          <ExerciseTutorialPlayer
            itemId={exercise.id}
            label={exercise.name}
            instructions={exercise.instructions}
          />
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaPill}>
            <Dumbbell size={13} color={M_COLORS.lavenderInk} />
            <Text style={styles.metaText}>{exercise.equipment}</Text>
          </View>
          <View style={styles.metaPill}>
            <Text style={styles.metaText}>{exercise.difficulty}</Text>
          </View>
          <View style={styles.metaPill}>
            <Text style={styles.metaText}>3×10–12 · 90s rest</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Target Muscles</Text>
          <Text style={styles.primaryMuscle}>Primary: {exercise.targetMuscle}</Text>
          {exercise.secondaryMuscles.length > 0 && (
            <Text style={styles.secondaryMuscle}>
              Secondary: {exercise.secondaryMuscles.join(', ')}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Step-by-Step Execution</Text>
          {exercise.instructions.map((step, idx) => (
            <View key={idx} style={styles.stepRow}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{idx + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <View style={styles.cueHeader}>
            <CheckCircle2 size={16} color={M_COLORS.limeInk} />
            <Text style={styles.cardTitle}>Posture Guidance</Text>
          </View>
          <Text style={styles.cueText}>
            Brace your core, maintain neutral spine alignment, and control the eccentric phase for 2–3 seconds.
          </Text>
          <View style={[styles.cueHeader, { marginTop: 12 }]}>
            <AlertTriangle size={16} color="#F59E0B" />
            <Text style={styles.cardTitle}>Common Mistakes</Text>
          </View>
          <Text style={styles.cueText}>
            Avoid using momentum, rushing the lowering phase, or locking joints aggressively at the top.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleAddToWorkout}>
          <Plus size={18} color={M_COLORS.darkInk} />
          <Text style={styles.secondaryBtnText}>Add to Workout</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleStartExercise}>
          <Play size={18} color={M_COLORS.darkInk} fill={M_COLORS.darkInk} />
          <Text style={styles.primaryBtnText}>Start Exercise</Text>
        </TouchableOpacity>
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
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  tag: { color: M_COLORS.coral, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '800' },
  scroll: { padding: 16, gap: 12 },
  boneStageCard: {
    backgroundColor: M_COLORS.bone,
    borderRadius: M_RADII.xl,
    padding: 8,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
    overflow: 'hidden',
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
  },
  metaText: { color: WHITE, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: CARD,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 8,
  },
  cardTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  primaryMuscle: { color: M_COLORS.coral, fontSize: 13.5, fontWeight: '800' },
  secondaryMuscle: { color: MUTED, fontSize: 12.5 },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: M_COLORS.darkInk, fontSize: 11.5, fontWeight: '900' },
  stepText: { flex: 1, color: M_COLORS.textSecondary, fontSize: 13.5, lineHeight: 19.5 },
  cueHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cueText: { color: MUTED, fontSize: 12.5, lineHeight: 18 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: BG,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: M_COLORS.lavender,
    borderRadius: M_RADII.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { color: M_COLORS.darkInk, fontSize: 13.5, fontWeight: '800' },
  primaryBtn: {
    flex: 1,
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: M_COLORS.darkInk, fontSize: 14, fontWeight: '900' },
});

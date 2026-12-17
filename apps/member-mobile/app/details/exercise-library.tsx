/**
 * GymDeck Member Mobile - ExerciseDB Movement Encyclopedia Screen
 * Ported from GYMDECK_AI_ML_MODEL/exercisedb-api-main
 * Styled in Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + White Bento UI
 */

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  Search,
  BookOpen,
  Dumbbell,
  ChevronDown,
  ChevronUp,
  Bookmark,
  Activity,
} from 'lucide-react-native';
import {
  ExerciseDbService,
  EXERCISE_DATABASE,
} from '../../src/services/ai/exerciseDbService';
import { ExerciseTutorialPlayer } from '../../src/components/ai/ExerciseTutorialPlayer';
import { getTutorialFrames } from '../../src/services/ai/tutorialFrames';
import {
  EXERCISE_TRANSLATIONS,
  TutorialLanguage,
} from '../../src/services/ai/exerciseTranslations';
import { VoiceCoachService } from '../../src/services/ai/voiceCoachService';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function ExerciseLibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { muscle } = useLocalSearchParams<{ muscle?: string }>();

  const initialBodyPart = (() => {
    if (!muscle) return 'All';
    const m = muscle.toLowerCase();
    if (m.includes('chest')) return 'Chest';
    if (m.includes('shoulder')) return 'Shoulders';
    if (m.includes('bicep') || m.includes('tricep') || m.includes('forearm')) return 'Arms';
    if (m.includes('abs') || m.includes('oblique') || m.includes('core')) return 'Core';
    if (m.includes('quad') || m.includes('hamstring') || m.includes('calv') || m.includes('glute') || m.includes('leg')) return 'Legs';
    if (m.includes('lat') || m.includes('back')) return 'Back';
    return 'All';
  })();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBodyPart, setSelectedBodyPart] = useState(initialBodyPart);
  const [selectedEquipment, setSelectedEquipment] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(
    EXERCISE_DATABASE[0].id
  );
  const [savedIds, setSavedIds] = useState<string[]>(() =>
    ExerciseDbService.getSavedIds()
  );
  const [tutorialLang, setTutorialLang] = useState<TutorialLanguage>(() =>
    VoiceCoachService.getPreferredLanguage()
  );
  const [activeSpokenStep, setActiveSpokenStep] = useState<number | null>(null);

  const bodyParts = ExerciseDbService.getBodyParts();
  const equipmentFilters = ExerciseDbService.getEquipmentFilters();

  const exercises = useMemo(
    () =>
      ExerciseDbService.filterExercises(
        searchQuery,
        selectedBodyPart,
        selectedEquipment
      ),
    [searchQuery, selectedBodyPart, selectedEquipment, savedIds]
  );

  const handleToggleSave = (id: string) => {
    setSavedIds(ExerciseDbService.toggleSavedId(id));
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
          <Text style={styles.headerTitle}>ExerciseDB Catalog</Text>
          <View style={styles.offlinePill}>
            <BookOpen size={11} color={LIME_INK} />
            <Text style={styles.offlineText}>
              {EXERCISE_DATABASE.length} Structured Movements
            </Text>
          </View>
        </View>
        <View style={styles.iconBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Input */}
        <View style={styles.searchBox}>
          <Search size={17} color={MUTED} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercise, target muscle, or equipment..."
            placeholderTextColor={MUTED}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Body Part Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {bodyParts.map((part) => {
            const active = selectedBodyPart === part;
            return (
              <TouchableOpacity
                key={part}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setSelectedBodyPart(part)}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {part}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Equipment Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {equipmentFilters.map((eq) => {
            const active = selectedEquipment === eq;
            return (
              <TouchableOpacity
                key={eq}
                style={[styles.eqPill, active && styles.eqPillActive]}
                onPress={() => setSelectedEquipment(eq)}
              >
                <Text
                  style={[
                    styles.eqText,
                    active && styles.eqTextActive,
                  ]}
                >
                  {eq}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Exercise Cards */}
        {exercises.map((ex) => {
          const isOpen = expandedId === ex.id;
          const isSaved = savedIds.includes(ex.id);
          const thumb = getTutorialFrames(ex.id)?.[0];

          return (
            <View key={ex.id} style={styles.card}>
              <TouchableOpacity
                style={styles.cardHeader}
                onPress={() => setExpandedId(isOpen ? null : ex.id)}
                activeOpacity={0.8}
              >
                {thumb ? (
                  <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#F4F5F7', padding: 4, alignItems: 'center', justifyContent: 'center' }}>
                    <Image
                      source={thumb}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="contain"
                    />
                  </View>
                ) : (
                  <View style={styles.iconCircle}>
                    <Dumbbell size={18} color={INK} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {tutorialLang !== 'en' && EXERCISE_TRANSLATIONS[ex.id]?.[tutorialLang]
                      ? EXERCISE_TRANSLATIONS[ex.id][tutorialLang].name
                      : ex.name}
                  </Text>
                  <Text style={styles.cardSub}>
                    {ex.bodyPart} • {ex.targetMuscle} • {ex.equipment}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleToggleSave(ex.id)}
                  style={styles.saveIconBtn}
                >
                  <Bookmark
                    size={17}
                    color={isSaved ? LIME : MUTED}
                    fill={isSaved ? LIME : 'none'}
                  />
                </TouchableOpacity>

                {isOpen ? (
                  <ChevronUp size={18} color={MUTED} />
                ) : (
                  <ChevronDown size={18} color={MUTED} />
                )}
              </TouchableOpacity>

              {isOpen && (() => {
                const localized =
                  tutorialLang !== 'en'
                    ? EXERCISE_TRANSLATIONS[ex.id]?.[tutorialLang]
                    : undefined;
                const displaySteps = localized?.instructions ?? ex.instructions;
                const displayTips = localized?.tips ?? ex.tips;

                return (
                <View style={styles.cardBody}>
                  <ExerciseTutorialPlayer
                    itemId={ex.id}
                    height={230}
                    label="Animated Form Guide"
                    instructions={ex.instructions}
                    tips={ex.tips}
                    language={tutorialLang}
                    onLanguageChange={setTutorialLang}
                    onActiveStepChange={setActiveSpokenStep}
                  />

                  <View style={styles.metaRow}>
                    <View style={styles.metaBadge}>
                      <Text style={styles.metaText}>{ex.difficulty}</Text>
                    </View>
                    {ex.defaultSetsReps && (
                      <View style={styles.metaBadge}>
                        <Text style={styles.metaText}>{ex.defaultSetsReps}</Text>
                      </View>
                    )}
                    {ex.caloriesPerSet && (
                      <View style={styles.metaBadge}>
                        <Text style={styles.metaText}>
                          ~{ex.caloriesPerSet} kcal/set
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.secLabel}>
                    Secondary: {ex.secondaryMuscles.join(', ')}
                  </Text>

                  <Text style={styles.subHeading}>Execution Steps</Text>
                  {displaySteps.map((step, i) => {
                    const isSpoken = activeSpokenStep === i;
                    return (
                      <View
                        key={i}
                        style={[
                          styles.stepRow,
                          isSpoken && styles.stepRowActive,
                        ]}
                      >
                        <Text style={styles.stepNum}>{i + 1}.</Text>
                        <Text
                          style={[
                            styles.stepText,
                            isSpoken && styles.stepTextActive,
                          ]}
                        >
                          {step}
                        </Text>
                      </View>
                    );
                  })}

                  <View style={styles.tipsBox}>
                    <Text style={styles.tipsText}>
                      Pro Cues: {displayTips.join(' ')}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[styles.launchPoseBtn, { backgroundColor: M_COLORS.lavender, marginBottom: 8 }]}
                    onPress={() => router.push(`/details/exercise-detail?id=${ex.id}` as any)}
                  >
                    <BookOpen size={15} color={INK} />
                    <Text style={styles.launchPoseText}>
                      Open Full Exercise Guide & Start
                    </Text>
                  </TouchableOpacity>

                  {ex.poseCoachExercise && (
                    <TouchableOpacity
                      style={styles.launchPoseBtn}
                      onPress={() =>
                        router.push(
                          `/details/ai-rep-counter?exercise=${ex.poseCoachExercise}` as any
                        )
                      }
                    >
                      <Activity size={16} color={INK} />
                      <Text style={styles.launchPoseText}>
                        Train with AI Rep Coach
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                );
              })()}
            </View>
          );
        })}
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
  iconBtnPlaceholder: { width: 40, height: 40 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  offlinePill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  offlineText: { color: LIME_INK, fontSize: 11, fontWeight: '600' },
  scrollContent: { padding: 16, gap: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  searchInput: { flex: 1, color: WHITE, fontSize: 14 },
  filterPill: {
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  filterPillActive: { backgroundColor: LIME, borderColor: LIME },
  filterText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  filterTextActive: { color: INK },
  eqPill: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
  },
  eqPillActive: { backgroundColor: M_COLORS.lavender, borderColor: M_COLORS.lavender },
  eqText: { color: MUTED, fontSize: 11, fontWeight: '700' },
  eqTextActive: { color: INK, fontWeight: '800' },
  card: {
    backgroundColor: CARD_DARK,
    borderRadius: M_RADII.lg,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: M_COLORS.bone,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  cardSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  saveIconBtn: { padding: 4 },
  cardBody: {
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
    paddingTop: 12,
    gap: 8,
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaBadge: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  metaText: { color: LAV_INK, fontSize: 11, fontWeight: '700' },
  secLabel: { color: MUTED, fontSize: 12, fontWeight: '600' },
  subHeading: { color: WHITE, fontSize: 13, fontWeight: '700', marginTop: 2 },
  stepRow: { flexDirection: 'row', gap: 8, paddingVertical: 3, paddingHorizontal: 6, borderRadius: 8 },
  stepRowActive: { backgroundColor: M_COLORS.limeSoft, borderLeftWidth: 2, borderLeftColor: LIME_INK },
  stepNum: { color: LIME_INK, fontSize: 13, fontWeight: '800' },
  stepText: { flex: 1, color: MUTED, fontSize: 13, lineHeight: 18 },
  stepTextActive: { color: WHITE, fontWeight: '600' },
  tipsBox: {
    backgroundColor: M_COLORS.surfaceElevated,
    padding: 11,
    borderRadius: 12,
    marginTop: 2,
  },
  tipsText: { color: WHITE, fontSize: 12, lineHeight: 17 },
  launchPoseBtn: {
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 4,
  },
  launchPoseText: { color: INK, fontSize: 13, fontWeight: '900' },
});

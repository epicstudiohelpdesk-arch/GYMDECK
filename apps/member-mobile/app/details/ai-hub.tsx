/**
 * GymDeck Member Mobile - AI Fitness & Nutrition Studio Hub
 * Central offline Bento hub connecting all 5 GYMDECK_AI_ML_MODEL engines:
 * 1. CalScanner + CalorieMate (/details/meal-tracker)
 * 2. Gym Machine Classifier (/details/ai-equipment)
 * 3. AI Pose & Rep Coach + Chatbot (/details/ai-rep-counter)
 * 4. ExerciseDB Encyclopedia (/details/exercise-library)
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  ChevronLeft,
  Sparkles,
  Camera,
  Utensils,
  Activity,
  BookOpen,
  ChevronRight,
  MessageSquare,
  Send,
  Flame,
} from 'lucide-react-native';
import { getTodayMealTotals, DAILY_VALUES } from '../../src/services/offlineFoodAi';
import { PoseCoachService } from '../../src/services/ai/poseCoachService';
import { EXERCISE_DATABASE } from '../../src/services/ai/exerciseDbService';
import { GYM_EQUIPMENT_CATALOG } from '../../src/services/ai/gymMachineService';

import { M_COLORS } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function AiHubScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [mealTotals, setMealTotals] = useState(() => getTodayMealTotals());
  const [burnedKcal, setBurnedKcal] = useState(() =>
    PoseCoachService.getTodayBurnedCalories()
  );
  const [coachPrompt, setCoachPrompt] = useState('');
  const [coachReply, setCoachReply] = useState(
    'Ask me about squat depth, bicep curl form, protein targets, or any gym machine!'
  );

  useFocusEffect(
    useCallback(() => {
      setMealTotals(getTodayMealTotals());
      setBurnedKcal(PoseCoachService.getTodayBurnedCalories());
    }, [])
  );

  const handleAskCoach = () => {
    const q = coachPrompt.trim();
    if (!q) return;
    setCoachReply(PoseCoachService.askFitnessCoach(q));
    setCoachPrompt('');
  };

  const colGap = 12;
  const colWidth = (Math.min(width, 460) - 32 - colGap) / 2;

  const modules = [
    {
      title: 'Meal & Nutrition AI',
      subtitle: 'Camera, Gallery & Text Macros + Micros',
      badge: 'CalScanner + Mate',
      route: '/details/meal-tracker',
      icon: Utensils,
      variant: 'lime' as const,
    },
    {
      title: 'Machine Classifier',
      subtitle: `${GYM_EQUIPMENT_CATALOG.length} Equipment + Video`,
      badge: 'EfficientNet-B0',
      route: '/details/ai-equipment',
      icon: Camera,
      variant: 'white' as const,
    },
    {
      title: 'Pose & Rep Coach',
      subtitle: 'Auto-Recognize & Count Reps',
      badge: 'BiLSTM + MediaPipe',
      route: '/details/ai-rep-counter',
      icon: Activity,
      variant: 'dark' as const,
    },
    {
      title: 'ExerciseDB Catalog',
      subtitle: `${EXERCISE_DATABASE.length} Movements & Cues`,
      badge: 'Offline DB',
      route: '/details/exercise-library',
      icon: BookOpen,
      variant: 'dark' as const,
    },
  ];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Fixed Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.iconBtn}
          activeOpacity={0.75}
        >
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>GymDeck AI Studio</Text>
          <View style={styles.offlinePill}>
            <Sparkles size={11} color={LAV_INK} />
            <Text style={styles.offlineText}>5 Offline ML Engines Ready</Text>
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
      >
        {/* Daily AI Balance Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroEyebrow}>TODAY'S AI TELEMETRY</Text>
              <Text style={styles.heroTitle}>Smart Fitness & Fuel</Text>
            </View>
            <View style={styles.burnBadge}>
              <Flame size={14} color={LIME} />
              <Text style={styles.burnBadgeText}>+{burnedKcal} burn</Text>
            </View>
          </View>

          <View style={styles.heroStats}>
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatVal}>{mealTotals.calories}</Text>
              <Text style={styles.heroStatLbl}>Intake kcal</Text>
            </View>
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatVal}>{mealTotals.proteinG}g</Text>
              <Text style={styles.heroStatLbl}>
                Protein / {DAILY_VALUES.proteinG}g
              </Text>
            </View>
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatVal}>{mealTotals.count}</Text>
              <Text style={styles.heroStatLbl}>Meals Logged</Text>
            </View>
          </View>
        </View>

        {/* 2x2 Bento Module Grid */}
        <View style={[styles.bentoGrid, { gap: colGap }]}>
          {modules.map((mod) => {
            const Icon = mod.icon;
            const isLime = mod.variant === 'lime';
            const isWhite = mod.variant === 'white';
            const isDark = mod.variant === 'dark';
            return (
              <TouchableOpacity
                key={mod.route}
                style={[
                  styles.moduleCard,
                  { width: colWidth },
                  isLime && { backgroundColor: LIME },
                  isWhite && { backgroundColor: M_COLORS.lavender },
                  isDark && { backgroundColor: CARD_DARK, borderWidth: 1, borderColor: M_COLORS.border },
                ]}
                onPress={() => router.push(mod.route as any)}
                activeOpacity={0.85}
              >
                <View style={styles.moduleTop}>
                  <View
                    style={[
                      styles.moduleIconWrap,
                      {
                        backgroundColor: isDark ? LIME : M_COLORS.white,
                      },
                    ]}
                  >
                    <Icon size={20} color={INK} />
                  </View>
                  <ChevronRight
                    size={18}
                    color={isDark ? MUTED : '#3A3E45'}
                  />
                </View>

                <View>
                  <View
                    style={[
                      styles.modBadge,
                      {
                        backgroundColor: isDark
                          ? M_COLORS.limeSoft
                          : 'rgba(17,19,24,0.1)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modBadgeText,
                        { color: isDark ? LIME_INK : INK },
                      ]}
                    >
                      {mod.badge}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.moduleTitle,
                      { color: isDark ? WHITE : INK },
                    ]}
                  >
                    {mod.title}
                  </Text>
                  <Text
                    style={[
                      styles.moduleSub,
                      { color: isDark ? MUTED : '#3F3A4D' },
                    ]}
                  >
                    {mod.subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Quick Offline AI Trainer Chat */}
        <View style={styles.chatCard}>
          <View style={styles.chatHeader}>
            <MessageSquare size={16} color={LAV_INK} />
            <Text style={styles.chatTitle}>Ask AI Trainer (Offline)</Text>
          </View>
          <Text style={styles.chatBubble}>{coachReply}</Text>
          <View style={styles.chatInputRow}>
            <TextInput
              style={styles.chatInput}
              placeholder="Ask about form, squats, biceps, or protein..."
              placeholderTextColor={MUTED}
              value={coachPrompt}
              onChangeText={setCoachPrompt}
              onSubmitEditing={handleAskCoach}
              returnKeyType="send"
            />
            <TouchableOpacity style={styles.sendBtn} onPress={handleAskCoach}>
              <Send size={16} color={INK} />
            </TouchableOpacity>
          </View>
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
  iconBtnPlaceholder: { width: 40, height: 40 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  offlinePill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  offlineText: { color: LAV_INK, fontSize: 11, fontWeight: '600' },
  scrollContent: { padding: 16, gap: 14 },
  heroCard: {
    backgroundColor: LIME,
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroEyebrow: {
    color: '#343A26',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  heroTitle: { color: INK, fontSize: 20, fontWeight: '800', marginTop: 2 },
  burnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: INK,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
  },
  burnBadgeText: { color: M_COLORS.white, fontSize: 12, fontWeight: '700' },
  heroStats: { flexDirection: 'row', justifyContent: 'space-between' },
  heroStatCol: { flex: 1 },
  heroStatVal: { color: INK, fontSize: 20, fontWeight: '800' },
  heroStatLbl: { color: '#343A26', fontSize: 11, fontWeight: '700', marginTop: 2 },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  moduleCard: {
    borderRadius: 24,
    padding: 16,
    minHeight: 164,
    justifyContent: 'space-between',
  },
  moduleTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  moduleIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 6,
  },
  modBadgeText: { fontSize: 10, fontWeight: '800' },
  moduleTitle: { fontSize: 15, fontWeight: '800' },
  moduleSub: { fontSize: 11, fontWeight: '500', marginTop: 3 },
  chatCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 16,
    gap: 12,
  },
  chatHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chatTitle: { color: WHITE, fontSize: 15, fontWeight: '700' },
  chatBubble: {
    color: M_COLORS.text,
    fontSize: 13.5,
    lineHeight: 19,
    backgroundColor: M_COLORS.surfaceElevated,
    padding: 13,
    borderRadius: 14,
  },
  chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chatInput: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: WHITE,
    fontSize: 13,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

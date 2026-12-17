import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ChevronLeft,
  Camera,
  Image as ImageIcon,
  X,
  Sparkles,
  CheckCircle2,
  PlusCircle,
  Trash2,
  BookmarkPlus,
  Plus,
} from 'lucide-react-native';
import {
  analyzeMealText,
  analyzeMealImage,
  scaleReportPortion,
  saveMealLog,
  getMealLogs,
  deleteMealLog,
  getMealTemplates,
  saveMealAsTemplate,
  getWeeklyNutritionHistory,
  DAILY_VALUES,
  MealAnalysisReport,
  MealTemplateItem,
} from '../../src/services/offlineFoodAi';
import type { MealType } from '../../src/services/ai/types';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

const QUICK_PROMPTS = [
  '2 eggs, 80g oats, 1 banana',
  '150g chicken breast, 180g rice, 100g broccoli',
  '100g paneer, 2 roti, 1 bowl dal',
  '1 scoop whey, 250ml milk, 1 tbsp peanut butter',
];

const MEAL_TYPES: { id: MealType; label: string }[] = [
  { id: 'BREAKFAST', label: 'Breakfast' },
  { id: 'LUNCH', label: 'Lunch' },
  { id: 'DINNER', label: 'Dinner' },
  { id: 'SNACK', label: 'Snack' },
];

const PORTION_MULTIPLIERS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function MealTrackerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'scan' | 'library' | 'weekly'>('scan');
  const [mealType, setMealType] = useState<MealType>('LUNCH');
  const [mealText, setMealText] = useState('');
  const [contextNote, setContextNote] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [contextImage, setContextImage] = useState<string | null>(null);
  const [report, setReport] = useState<MealAnalysisReport | null>(null);
  const [savedMeals, setSavedMeals] = useState<MealAnalysisReport[]>(() => getMealLogs());
  const [templates, setTemplates] = useState<MealTemplateItem[]>(() => getMealTemplates());
  const [justSaved, setJustSaved] = useState(false);

  const weeklyHistory = useMemo(
    () => getWeeklyNutritionHistory(DAILY_VALUES.calories),
    [savedMeals],
  );

  const handleAnalyzeText = useCallback(
    (inputOverride?: string, typeOverride?: MealType) => {
      const text = (inputOverride ?? mealText).trim();
      if (!text) {
        Alert.alert('Enter a meal', 'Type what you ate, e.g. "2 eggs, 100g oats".');
        return;
      }
      setJustSaved(false);
      const res = analyzeMealText(text, {
        mealType: typeOverride ?? mealType,
        contextImageUri: contextImage ?? undefined,
        contextNote: contextNote.trim() || undefined,
      });
      setReport(res);
    },
    [mealText, mealType, contextImage, contextNote],
  );

  const handleCaptureImage = useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Permission', 'Allow camera access in Settings to capture meals.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const uri = result.assets[0].uri;
      setSelectedImage(uri);
      setJustSaved(false);
      setReport(
        analyzeMealImage(uri, 'camera', mealText, {
          mealType,
          contextImageUri: contextImage ?? undefined,
          contextNote: contextNote.trim() || undefined,
        }),
      );
    }
  }, [mealText, mealType, contextImage, contextNote]);

  const handleUploadImage = useCallback(
    async (isContext = false) => {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Library Permission', 'Allow photo access in Settings.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        const uri = result.assets[0].uri;
        if (isContext) {
          setContextImage(uri);
          if (report) {
            setReport(
              analyzeMealImage(selectedImage || uri, 'upload', mealText || report.rawInput, {
                mealType,
                contextImageUri: uri,
                contextNote: contextNote.trim() || 'Nutrition label attached',
              }),
            );
          }
        } else {
          setSelectedImage(uri);
          setJustSaved(false);
          setReport(
            analyzeMealImage(uri, 'upload', mealText, {
              mealType,
              contextImageUri: contextImage ?? undefined,
              contextNote: contextNote.trim() || undefined,
            }),
          );
        }
      }
    },
    [mealText, mealType, contextImage, contextNote, report, selectedImage],
  );

  const handleScalePortion = useCallback(
    (mult: number) => {
      if (!report) return;
      setJustSaved(false);
      setReport(scaleReportPortion(report, mult));
    },
    [report],
  );

  const handleSaveMeal = useCallback(() => {
    if (!report) return;
    const updated = saveMealLog(report);
    setSavedMeals(updated);
    setJustSaved(true);
  }, [report]);

  const handleSaveTemplate = useCallback(() => {
    if (!report) return;
    const updated = saveMealAsTemplate(report);
    setTemplates(updated);
    Alert.alert('Saved to Meal Library', `"${report.title}" added for 1-tap re-logging.`);
  }, [report]);

  const handleQuickLogTemplate = useCallback(
    (tpl: MealTemplateItem) => {
      const generated = analyzeMealText(tpl.rawInput, {
        mealType: tpl.mealType,
        source: 'template',
      });
      generated.title = tpl.title;
      setMealType(tpl.mealType);
      setMealText(tpl.rawInput);
      setReport(generated);
      setJustSaved(false);
      setActiveTab('scan');
    },
    [],
  );

  const handleDeleteMeal = useCallback((id: string) => {
    const updated = deleteMealLog(id);
    setSavedMeals(updated);
  }, []);

  const microRows = report
    ? [
        {
          label: 'Dietary Fiber',
          val: `${report.micro.fiberG} g`,
          pct: Math.min(100, Math.round((report.micro.fiberG / DAILY_VALUES.fiberG) * 100)),
        },
        {
          label: 'Natural Sugar',
          val: `${report.micro.sugarG} g`,
          pct: Math.min(100, Math.round((report.micro.sugarG / 50) * 100)),
        },
        {
          label: 'Vitamin A',
          val: `${report.micro.vitaminAMcg} mcg`,
          pct: Math.min(100, Math.round((report.micro.vitaminAMcg / DAILY_VALUES.vitaminAMcg) * 100)),
        },
        {
          label: 'Vitamin C',
          val: `${report.micro.vitaminCMg} mg`,
          pct: Math.min(100, Math.round((report.micro.vitaminCMg / DAILY_VALUES.vitaminCMg) * 100)),
        },
        {
          label: 'Vitamin D',
          val: `${report.micro.vitaminDMcg} mcg`,
          pct: Math.min(100, Math.round((report.micro.vitaminDMcg / DAILY_VALUES.vitaminDMcg) * 100)),
        },
        {
          label: 'Vitamin B12',
          val: `${report.micro.vitaminB12Mcg} mcg`,
          pct: Math.min(100, Math.round((report.micro.vitaminB12Mcg / DAILY_VALUES.vitaminB12Mcg) * 100)),
        },
        {
          label: 'Iron',
          val: `${report.micro.ironMg} mg`,
          pct: Math.min(100, Math.round((report.micro.ironMg / DAILY_VALUES.ironMg) * 100)),
        },
        {
          label: 'Calcium',
          val: `${report.micro.calciumMg} mg`,
          pct: Math.min(100, Math.round((report.micro.calciumMg / DAILY_VALUES.calciumMg) * 100)),
        },
        {
          label: 'Potassium',
          val: `${report.micro.potassiumMg} mg`,
          pct: Math.min(100, Math.round((report.micro.potassiumMg / DAILY_VALUES.potassiumMg) * 100)),
        },
        {
          label: 'Magnesium',
          val: `${report.micro.magnesiumMg} mg`,
          pct: Math.min(100, Math.round((report.micro.magnesiumMg / DAILY_VALUES.magnesiumMg) * 100)),
        },
        {
          label: 'Zinc',
          val: `${report.micro.zincMg} mg`,
          pct: Math.min(100, Math.round((report.micro.zincMg / DAILY_VALUES.zincMg) * 100)),
        },
        {
          label: 'Sodium',
          val: `${report.micro.sodiumMg} mg`,
          pct: Math.min(100, Math.round((report.micro.sodiumMg / DAILY_VALUES.sodiumMg) * 100)),
        },
      ]
    : [];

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
          <Text style={styles.headerTitle}>AI Meal & Nutrition</Text>
          <View style={styles.offlinePill}>
            <View style={styles.offlineDot} />
            <Text style={styles.offlineText}>CalScanner + CalorieMate ML</Text>
          </View>
        </View>
        <View style={styles.iconBtnPlaceholder} />
      </View>

      {/* Segmented Navigation Bar */}
      <View style={styles.tabBar}>
        {[
          { key: 'scan', label: 'AI Analyzer' },
          { key: 'library', label: `Library (${templates.length})` },
          { key: 'weekly', label: `Log (${savedMeals.length})` },
        ].map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(t.key as any)}
            >
              <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 32 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {activeTab === 'scan' && (
            <>
              {/* Meal Type Row */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {MEAL_TYPES.map((mt) => {
                  const selected = mealType === mt.id;
                  return (
                    <TouchableOpacity
                      key={mt.id}
                      style={[styles.mealTypeChip, selected && styles.mealTypeChipActive]}
                      onPress={() => setMealType(mt.id)}
                    >
                      <Text
                        style={[
                          styles.mealTypeText,
                          selected && styles.mealTypeTextActive,
                        ]}
                      >
                        {mt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Capture / Upload Bento Row */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionCard, styles.actionCardLime]}
                  onPress={handleCaptureImage}
                  activeOpacity={0.82}
                >
                  <View style={styles.actionIconDark}>
                    <Camera size={22} color={LIME} />
                  </View>
                  <Text style={styles.actionTitleDark}>Capture Meal</Text>
                  <Text style={styles.actionSubDark}>Camera Vision</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionCard, styles.actionCardDark]}
                  onPress={() => handleUploadImage(false)}
                  activeOpacity={0.82}
                >
                  <View style={styles.actionIconLight}>
                    <ImageIcon size={22} color={INK} />
                  </View>
                  <Text style={styles.actionTitleLight}>Upload Photo</Text>
                  <Text style={styles.actionSubLight}>Gallery Scan</Text>
                </TouchableOpacity>
              </View>

              {/* Primary + Context Image Preview */}
              {(selectedImage || contextImage) && (
                <View style={styles.previewRow}>
                  {selectedImage && (
                    <View style={styles.previewCard}>
                      <Image source={{ uri: selectedImage }} style={styles.previewImg} />
                      <TouchableOpacity
                        style={styles.clearImgBtn}
                        onPress={() => setSelectedImage(null)}
                      >
                        <X size={14} color={WHITE} />
                      </TouchableOpacity>
                    </View>
                  )}
                  {contextImage && (
                    <View style={[styles.previewCard, { width: 110, flex: 0 }]}>
                      <Image source={{ uri: contextImage }} style={styles.previewImg} />
                      <TouchableOpacity
                        style={styles.clearImgBtn}
                        onPress={() => setContextImage(null)}
                      >
                        <X size={14} color={WHITE} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* Textual Meal Input Card + CalorieMate Context Note */}
              <View style={styles.inputCard}>
                <Text style={styles.sectionLabel}>Describe Meal or Photo Context</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. 2 eggs, 80g oats, 1 banana"
                  placeholderTextColor={MUTED}
                  value={mealText}
                  onChangeText={setMealText}
                  multiline
                  returnKeyType="done"
                />

                <View style={styles.contextRow}>
                  <TextInput
                    style={styles.contextInput}
                    placeholder="Optional label note (e.g. +1 tbsp olive oil)"
                    placeholderTextColor={MUTED}
                    value={contextNote}
                    onChangeText={setContextNote}
                  />
                  <TouchableOpacity
                    style={styles.contextPhotoBtn}
                    onPress={() => handleUploadImage(true)}
                  >
                    <Plus size={16} color={LIME_INK} />
                    <Text style={styles.contextPhotoText}>Label</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {QUICK_PROMPTS.map((prompt) => (
                    <TouchableOpacity
                      key={prompt}
                      style={styles.chip}
                      onPress={() => {
                        setMealText(prompt);
                        handleAnalyzeText(prompt);
                      }}
                    >
                      <Text style={styles.chipText}>{prompt}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <TouchableOpacity
                  style={styles.analyzeBtn}
                  onPress={() => handleAnalyzeText()}
                  activeOpacity={0.85}
                >
                  <Sparkles size={18} color={INK} />
                  <Text style={styles.analyzeBtnText}>Analyze Proportionate Nutrition</Text>
                </TouchableOpacity>
              </View>

              {/* Proportionate AI Nutrition Report */}
              {report && (
                <View style={styles.reportSection}>
                  <View style={styles.macroCard}>
                    <View style={styles.macroHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.badgeLine}>
                          <Text style={styles.macroEyebrow}>{report.mealType}</Text>
                          <View style={styles.scoreBadge}>
                            <Text style={styles.scoreText}>
                              Score {report.healthScore}/100
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.macroTitle} numberOfLines={2}>
                          {report.title}
                        </Text>
                      </View>
                      <View style={styles.calBadge}>
                        <Text style={styles.calBadgeNum}>{report.totalCalories}</Text>
                        <Text style={styles.calBadgeUnit}>
                          ±{report.uncertaintyPct.calories}% kcal
                        </Text>
                      </View>
                    </View>

                    {/* Portion Multiplier Strip (CalorieMate) */}
                    <View style={styles.multRow}>
                      {PORTION_MULTIPLIERS.map((mult) => {
                        const active = report.portionMultiplier === mult;
                        return (
                          <TouchableOpacity
                            key={mult}
                            style={[styles.multBtn, active && styles.multBtnActive]}
                            onPress={() => handleScalePortion(mult)}
                          >
                            <Text style={[styles.multText, active && styles.multTextActive]}>
                              {mult}x
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {/* Proportionate Macro Bar */}
                    <View style={styles.ratioBar}>
                      <View
                        style={[
                          styles.ratioSeg,
                          {
                            flex: Math.max(1, report.macroRatio.proteinPct),
                            backgroundColor: '#121315',
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.ratioSeg,
                          {
                            flex: Math.max(1, report.macroRatio.carbsPct),
                            backgroundColor: '#4F6D1A',
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.ratioSeg,
                          {
                            flex: Math.max(1, report.macroRatio.fatPct),
                            backgroundColor: '#9BB83B',
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.macroGrid}>
                      <View style={styles.macroBox}>
                        <Text style={styles.macroVal}>{report.totalProteinG}g</Text>
                        <Text style={styles.macroName}>
                          Protein ({report.macroRatio.proteinPct}%)
                        </Text>
                      </View>
                      <View style={styles.macroBox}>
                        <Text style={styles.macroVal}>{report.totalCarbsG}g</Text>
                        <Text style={styles.macroName}>
                          Carbs ({report.macroRatio.carbsPct}%)
                        </Text>
                      </View>
                      <View style={styles.macroBox}>
                        <Text style={styles.macroVal}>{report.totalFatG}g</Text>
                        <Text style={styles.macroName}>
                          Fats ({report.macroRatio.fatPct}%)
                        </Text>
                      </View>
                    </View>

                    <View style={styles.reportActionsRow}>
                      <TouchableOpacity
                        style={[styles.saveBtn, { flex: 1 }, justSaved && styles.saveBtnDone]}
                        onPress={handleSaveMeal}
                        disabled={justSaved}
                        activeOpacity={0.85}
                      >
                        {justSaved ? (
                          <CheckCircle2 size={18} color={INK} />
                        ) : (
                          <PlusCircle size={18} color={M_COLORS.white} />
                        )}
                        <Text style={[styles.saveBtnText, justSaved && { color: INK }]}>
                          {justSaved ? 'Recorded' : 'Record Meal'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.tplSaveBtn}
                        onPress={handleSaveTemplate}
                      >
                        <BookmarkPlus size={18} color={INK} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Itemized Breakdown */}
                  <View style={styles.detailCard}>
                    <Text style={styles.detailTitle}>Food Composition</Text>
                    {report.items.map((item, idx) => (
                      <View key={`${item.foodId}_${idx}`} style={styles.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemSub}>
                            {item.quantityLabel} • P {item.proteinG}g • C {item.carbsG}g • F{' '}
                            {item.fatG}g
                          </Text>
                        </View>
                        <Text style={styles.itemCal}>{item.calories} kcal</Text>
                      </View>
                    ))}
                  </View>

                  {/* Vitamins & Minerals */}
                  <View style={styles.detailCard}>
                    <Text style={styles.detailTitle}>
                      Vitamins, Minerals & Micros (% Daily Value)
                    </Text>
                    {microRows.map((row) => (
                      <View key={row.label} style={styles.microRow}>
                        <View style={styles.microTop}>
                          <Text style={styles.microLabel}>{row.label}</Text>
                          <Text style={styles.microVal}>
                            {row.val} ({row.pct}%)
                          </Text>
                        </View>
                        <View style={styles.microTrack}>
                          <View
                            style={[
                              styles.microFill,
                              { width: `${Math.max(4, row.pct)}%` },
                            ]}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}

          {activeTab === 'library' && (
            <View style={styles.detailCard}>
              <Text style={styles.detailTitle}>Meal Library Templates (1-Tap Load)</Text>
              {templates.map((tpl) => (
                <TouchableOpacity
                  key={tpl.id}
                  style={styles.tplRow}
                  onPress={() => handleQuickLogTemplate(tpl)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{tpl.title}</Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {tpl.rawInput}
                    </Text>
                    <Text style={styles.tplMacros}>
                      {tpl.totalCalories} kcal • P {tpl.totalProteinG}g • C {tpl.totalCarbsG}g • F{' '}
                      {tpl.totalFatG}g
                    </Text>
                  </View>
                  <View style={styles.useTplPill}>
                    <Text style={styles.useTplText}>Load</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {activeTab === 'weekly' && (
            <>
              <View style={styles.detailCard}>
                <Text style={styles.detailTitle}>7-Day Calorie Intake Adherence</Text>
                <View style={styles.weekChart}>
                  {weeklyHistory.map((d) => (
                    <View key={d.dateKey} style={styles.weekCol}>
                      <Text style={styles.weekNum}>
                        {d.calories > 0 ? d.calories : '-'}
                      </Text>
                      <View style={styles.weekTrack}>
                        <View
                          style={[
                            styles.weekFill,
                            { height: `${Math.max(6, d.pct)}%` },
                          ]}
                        />
                      </View>
                      <Text style={styles.weekDay}>{d.dayLabel}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.historyCard}>
                <Text style={styles.detailTitle}>
                  Recorded Meals ({savedMeals.length})
                </Text>
                {savedMeals.length === 0 ? (
                  <Text style={styles.itemSub}>
                    No meals recorded yet. Analyze a meal to log it!
                  </Text>
                ) : (
                  savedMeals.map((meal) => (
                    <View key={meal.id} style={styles.historyRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName}>
                          {meal.title} ({meal.mealType || 'MEAL'})
                        </Text>
                        <Text style={styles.itemSub}>
                          {meal.totalCalories} kcal • P {meal.totalProteinG}g • C{' '}
                          {meal.totalCarbsG}g • F {meal.totalFatG}g
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDeleteMeal(meal.id)}
                        style={styles.deleteBtn}
                      >
                        <Trash2 size={18} color={MUTED} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  offlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: LIME_INK },
  offlineText: { color: LIME_INK, fontSize: 11, fontWeight: '600' },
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
  tabPillText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  tabPillTextActive: { color: INK },
  scrollContent: { padding: 16, gap: 14 },
  mealTypeChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  mealTypeChipActive: { backgroundColor: INK, borderColor: INK },
  mealTypeText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  mealTypeTextActive: { color: M_COLORS.white },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionCard: { flex: 1, borderRadius: 22, padding: 16, gap: 8 },
  actionCardLime: { backgroundColor: LIME },
  actionCardDark: { backgroundColor: M_COLORS.lavender },
  actionIconDark: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconLight: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: M_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitleDark: { color: INK, fontSize: 15, fontWeight: '800' },
  actionSubDark: { color: 'rgba(18,19,21,0.72)', fontSize: 12, fontWeight: '600' },
  actionTitleLight: { color: INK, fontSize: 15, fontWeight: '800' },
  actionSubLight: { color: 'rgba(18,19,21,0.72)', fontSize: 12, fontWeight: '600' },
  previewRow: { flexDirection: 'row', gap: 10 },
  previewCard: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: CARD_DARK,
    position: 'relative',
  },
  previewImg: { width: '100%', height: 150, resizeMode: 'cover' },
  clearImgBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputCard: {
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 22,
    padding: 16,
    gap: 11,
  },
  sectionLabel: { color: WHITE, fontSize: 14, fontWeight: '700' },
  textInput: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 14,
    padding: 12,
    color: WHITE,
    fontSize: 14,
    minHeight: 58,
    textAlignVertical: 'top',
  },
  contextRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  contextInput: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: WHITE,
    fontSize: 13,
  },
  contextPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  contextPhotoText: { color: LIME_INK, fontSize: 12, fontWeight: '700' },
  chipsRow: { gap: 8 },
  chip: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
  },
  chipText: { color: MUTED, fontSize: 12, fontWeight: '600' },
  analyzeBtn: {
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  analyzeBtnText: { color: INK, fontSize: 15, fontWeight: '800' },
  reportSection: { gap: 14 },
  macroCard: { backgroundColor: LIME, borderRadius: 24, padding: 18, gap: 13 },
  macroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  badgeLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroEyebrow: {
    color: '#343A26',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  scoreBadge: {
    backgroundColor: 'rgba(18,19,21,0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  scoreText: { color: INK, fontSize: 10, fontWeight: '800' },
  macroTitle: { color: INK, fontSize: 17, fontWeight: '800', marginTop: 3 },
  calBadge: {
    backgroundColor: INK,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  calBadgeNum: { color: LIME, fontSize: 18, fontWeight: '800' },
  calBadgeUnit: { color: M_COLORS.white, fontSize: 10, fontWeight: '600' },
  multRow: { flexDirection: 'row', gap: 6 },
  multBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(18,19,21,0.1)',
    alignItems: 'center',
  },
  multBtnActive: { backgroundColor: INK },
  multText: { color: INK, fontSize: 12, fontWeight: '700' },
  multTextActive: { color: LIME },
  ratioBar: {
    height: 10,
    borderRadius: 5,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  ratioSeg: { height: '100%', borderRadius: 4 },
  macroGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  macroBox: { flex: 1 },
  macroVal: { color: INK, fontSize: 17, fontWeight: '800' },
  macroName: { color: '#343A26', fontSize: 11, fontWeight: '700' },
  reportActionsRow: { flexDirection: 'row', gap: 8 },
  saveBtn: {
    backgroundColor: INK,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnDone: { backgroundColor: M_COLORS.white },
  saveBtnText: { color: M_COLORS.white, fontSize: 14, fontWeight: '700' },
  tplSaveBtn: {
    width: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(18,19,21,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCard: {
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  detailTitle: { color: WHITE, fontSize: 15, fontWeight: '700' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  itemName: { color: WHITE, fontSize: 14, fontWeight: '600' },
  itemSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  itemCal: { color: LIME_INK, fontSize: 14, fontWeight: '700', marginLeft: 8 },
  microRow: { gap: 5 },
  microTop: { flexDirection: 'row', justifyContent: 'space-between' },
  microLabel: { color: MUTED, fontSize: 12, fontWeight: '600' },
  microVal: { color: LAV_INK, fontSize: 12, fontWeight: '700' },
  microTrack: { height: 6, borderRadius: 3, backgroundColor: M_COLORS.surfaceElevated, overflow: 'hidden' },
  microFill: { height: '100%', borderRadius: 3, backgroundColor: LAV_INK },
  tplRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
    gap: 10,
  },
  tplMacros: { color: LAV_INK, fontSize: 12, fontWeight: '700', marginTop: 3 },
  useTplPill: {
    backgroundColor: LIME,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
  },
  useTplText: { color: INK, fontSize: 12, fontWeight: '800' },
  weekChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
    paddingTop: 10,
  },
  weekCol: { flex: 1, alignItems: 'center', gap: 6 },
  weekNum: { color: MUTED, fontSize: 10, fontWeight: '600' },
  weekTrack: {
    width: 18,
    height: 92,
    borderRadius: 9,
    backgroundColor: M_COLORS.surfaceElevated,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  weekFill: { width: '100%', backgroundColor: M_COLORS.coral, borderRadius: 9 },
  weekDay: { color: WHITE, fontSize: 11, fontWeight: '700' },
  historyCard: {
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  deleteBtn: { padding: 6 },
});

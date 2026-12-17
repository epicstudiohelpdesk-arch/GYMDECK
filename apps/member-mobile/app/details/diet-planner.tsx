/**
 * GymDeck Member Mobile - Offline Diet Chart Planner
 * Create, edit, and save daily meal schedules (Breakfast, Lunch, Dinner, Snacks).
 */

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, CheckCircle2, Plus, Trash2, Utensils } from 'lucide-react-native';
import { FastAppStorage } from '../../src/services/storage';
import { SyncOutbox } from '../../src/services/storage/syncOutbox';
import { analyzeMealText, saveMealLog } from '../../src/services/offlineFoodAi';
import type { MealType } from '../../src/services/ai/types';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD = M_COLORS.surface;
const BORDER = M_COLORS.border;
const LIME = M_COLORS.lime;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

type MealSlot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';

interface DietItem {
  id: string;
  slot: MealSlot;
  food: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const STORAGE_KEY = 'member_diet_plan_v1';
const SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

function loadPlan(): DietItem[] {
  const raw = FastAppStorage.getString(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export default function DietPlannerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<DietItem[]>(loadPlan);
  const [slot, setSlot] = useState<MealSlot>('Breakfast');
  const [food, setFood] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, it) => ({
          calories: acc.calories + it.calories,
          protein: acc.protein + it.proteinG,
          carbs: acc.carbs + it.carbsG,
          fat: acc.fat + it.fatG,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [items]
  );

  const saveItems = (next: DietItem[]) => {
    setItems(next);
    FastAppStorage.setString(STORAGE_KEY, JSON.stringify(next));
  };

  const handleLogToday = (it: DietItem) => {
    const mealTypeMap: Record<MealSlot, MealType> = {
      Breakfast: 'BREAKFAST',
      Lunch: 'LUNCH',
      Dinner: 'DINNER',
      Snacks: 'SNACK',
    };
    const report = analyzeMealText(it.food, { mealType: mealTypeMap[it.slot] });
    report.totalCalories = it.calories;
    report.totalProteinG = it.proteinG;
    report.totalCarbsG = it.carbsG;
    report.totalFatG = it.fatG;
    saveMealLog(report);
    SyncOutbox.enqueue('nutrition', { dietItemId: it.id, calories: it.calories });
    Alert.alert('Logged to Daily Balance', `${it.food} (${it.calories} kcal) added.`);
  };

  const handleAdd = () => {
    if (!food.trim()) {
      Alert.alert('Enter food', 'Please enter a food item name.');
      return;
    }
    const cal = Number(calories) || 300;
    const pro = Number(protein) || 20;
    const next: DietItem[] = [
      ...items,
      {
        id: `diet_${Date.now()}`,
        slot,
        food: food.trim(),
        calories: cal,
        proteinG: pro,
        carbsG: Math.round((cal * 0.4) / 4),
        fatG: Math.round((cal * 0.25) / 9),
      },
    ];
    saveItems(next);
    setFood('');
    setCalories('');
    setProtein('');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.tag}>NUTRITION</Text>
          <Text style={styles.headerTitle}>Diet Chart Planner</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Daily Plan Summary</Text>
          <View style={styles.summaryRow}>
            <View style={styles.stat}>
              <Text style={styles.statVal}>{totals.calories}</Text>
              <Text style={styles.statLbl}>kcal</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statVal}>{totals.protein}g</Text>
              <Text style={styles.statLbl}>Protein</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statVal}>{totals.carbs}g</Text>
              <Text style={styles.statLbl}>Carbs</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statVal}>{totals.fat}g</Text>
              <Text style={styles.statLbl}>Fat</Text>
            </View>
          </View>
          <Text style={styles.disclaimer}>
            Personal meal planner for reference only — not a medical prescription.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add Meal Item</Text>
          <View style={styles.slotRow}>
            {SLOTS.map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.slotChip, slot === s && styles.slotChipActive]}
                onPress={() => setSlot(s)}
              >
                <Text style={[styles.slotText, slot === s && styles.slotTextActive]}>
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={food}
            onChangeText={setFood}
            placeholder="Food & portion (e.g. 150g Grilled Chicken + Rice)"
            placeholderTextColor={MUTED}
            style={styles.input}
          />
          <View style={styles.row}>
            <TextInput
              value={calories}
              onChangeText={setCalories}
              placeholder="Calories (kcal)"
              placeholderTextColor={MUTED}
              keyboardType="numeric"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={protein}
              onChangeText={setProtein}
              placeholder="Protein (g)"
              placeholderTextColor={MUTED}
              keyboardType="numeric"
              style={[styles.input, { flex: 1 }]}
            />
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleAdd}>
            <Plus size={16} color={M_COLORS.darkInk} />
            <Text style={styles.primaryBtnText}>Add to {slot}</Text>
          </TouchableOpacity>
        </View>

        {SLOTS.map((s) => {
          const slotItems = items.filter((i) => i.slot === s);
          return (
            <View key={s} style={styles.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Utensils size={15} color={M_COLORS.limeInk} />
                <Text style={styles.cardTitle}>{s}</Text>
              </View>
              {slotItems.length === 0 ? (
                <Text style={styles.emptyText}>No items scheduled for {s}.</Text>
              ) : (
                slotItems.map((it) => (
                  <View key={it.id} style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{it.food}</Text>
                      <Text style={styles.itemSub}>
                        {it.calories} kcal · P {it.proteinG}g · C {it.carbsG}g · F {it.fatG}g
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleLogToday(it)}
                      style={{
                        backgroundColor: M_COLORS.limeSoft,
                        paddingHorizontal: 9,
                        paddingVertical: 5,
                        borderRadius: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <CheckCircle2 size={13} color={M_COLORS.limeInk} />
                      <Text style={{ color: M_COLORS.limeInk, fontSize: 11, fontWeight: '700' }}>
                        Log
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => saveItems(items.filter((x) => x.id !== it.id))}
                    >
                      <Trash2 size={16} color={MUTED} />
                    </TouchableOpacity>
                  </View>
                ))
              )}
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
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CARD,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  tag: { color: M_COLORS.limeInk, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { color: WHITE, fontSize: 16, fontWeight: '800' },
  scroll: { padding: 16, gap: 12 },
  summaryCard: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 10,
  },
  summaryTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center' },
  statVal: { color: M_COLORS.lavenderInk, fontSize: 18, fontWeight: '800' },
  statLbl: { color: MUTED, fontSize: 11 },
  disclaimer: { color: MUTED, fontSize: 11 },
  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 10,
  },
  cardTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  slotRow: { flexDirection: 'row', gap: 6 },
  slotChip: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  slotChipActive: { backgroundColor: LIME, borderColor: LIME },
  slotText: { color: MUTED, fontSize: 11.5, fontWeight: '700' },
  slotTextActive: { color: M_COLORS.darkInk, fontWeight: '800' },
  input: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: WHITE,
    fontSize: 13.5,
  },
  row: { flexDirection: 'row', gap: 8 },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: M_COLORS.darkInk, fontSize: 13.5, fontWeight: '800' },
  emptyText: { color: MUTED, fontSize: 12 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  itemName: { color: WHITE, fontSize: 13.5, fontWeight: '700' },
  itemSub: { color: MUTED, fontSize: 11.5, marginTop: 2 },
});

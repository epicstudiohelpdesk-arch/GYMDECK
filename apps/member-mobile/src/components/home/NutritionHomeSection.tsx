import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  Camera,
  Mic,
  Search,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Info,
} from 'lucide-react-native';
import { M_COLORS, M_FONT, M_RADII } from '../../theme/memberTheme';

interface NutritionHomeSectionProps {
  caloriesConsumed: number;
  calorieTarget: number;
  proteinG: number;
  proteinTargetG: number;
  carbsG: number;
  carbsTargetG: number;
  fatG: number;
  fatTargetG: number;
  mealsLoggedCount: number;
  onScanMeal: () => void;
  onVoiceLog: () => void;
  onManualSearch: () => void;
  onOpenFoodDiary: () => void;
  onOpenDietPlan: () => void;
}

function CalorieDonut({ consumed, target }: { consumed: number; target: number }) {
  const size = 92;
  const stroke = 13;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = target > 0 ? Math.min(1, consumed / target) : 0;
  const consumedLen = circ * pct;

  return (
    <View style={styles.donutWrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={M_COLORS.lavender}
          strokeOpacity={0.28}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={M_COLORS.lime}
          strokeWidth={stroke}
          strokeDasharray={`${consumedLen} ${circ}`}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
      </Svg>
      <View style={styles.donutCenter}>
        <Text style={[styles.donutPct, M_FONT.tabular]}>
          {Math.round(pct * 100)}%
        </Text>
      </View>
    </View>
  );
}

export const NutritionHomeSection = React.memo(function NutritionHomeSection({
  caloriesConsumed,
  calorieTarget,
  proteinG,
  proteinTargetG,
  carbsG,
  carbsTargetG,
  fatG,
  fatTargetG,
  mealsLoggedCount,
  onScanMeal,
  onVoiceLog,
  onManualSearch,
  onOpenFoodDiary,
  onOpenDietPlan,
}: NutritionHomeSectionProps) {
  const hasLogs = caloriesConsumed > 0 || mealsLoggedCount > 0;
  const remainingCalories = Math.max(0, calorieTarget - caloriesConsumed);

  const renderMacro = (label: string, val: number, target: number, color: string) => {
    const pct = Math.min(100, Math.round((val / Math.max(target, 1)) * 100));
    return (
      <View style={styles.macroCol} key={label}>
        <View style={styles.macroHeader}>
          <Text style={styles.macroLabel}>{label}</Text>
          <Text style={[styles.macroVal, M_FONT.tabular]}>
            {val}g <Text style={styles.macroTarget}>/ {target}g</Text>
          </Text>
        </View>
        <View style={styles.macroTrack}>
          <View style={[styles.macroFill, { width: `${pct}%`, backgroundColor: color }]} />
        </View>
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>AI NUTRITION CENTRE</Text>
      <Text style={styles.heading}>Fuel your progress</Text>
      <Text style={styles.subheading}>
        Understand your nutrition and make smarter food choices.
      </Text>

      <View style={styles.card}>
        {/* 3 Clear Quick Actions */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionTile}
            onPress={onScanMeal}
            activeOpacity={0.82}
          >
            <View style={[styles.actionIcon, { backgroundColor: M_COLORS.lime }]}>
              <Camera size={18} color={M_COLORS.darkInk} strokeWidth={2.2} />
            </View>
            <Text style={styles.actionLabel}>Scan a Meal</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionTile}
            onPress={onVoiceLog}
            activeOpacity={0.82}
          >
            <View style={[styles.actionIcon, { backgroundColor: M_COLORS.lavender }]}>
              <Mic size={18} color={M_COLORS.darkInk} strokeWidth={2.2} />
            </View>
            <Text style={styles.actionLabel}>Describe Voice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionTile}
            onPress={onManualSearch}
            activeOpacity={0.82}
          >
            <View style={[styles.actionIcon, { backgroundColor: M_COLORS.lavenderSoft }]}>
              <Search size={18} color={M_COLORS.lavenderInk} strokeWidth={2.2} />
            </View>
            <Text style={styles.actionLabel}>Search Food</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.divider} />

        {/* Daily Nutrition Summary (Image 1 Left Ring Card) OR Clean Empty State */}
        {hasLogs ? (
          <View style={styles.summaryWrap}>
            <View style={styles.donutCardRow}>
              <View style={styles.donutStatsCol}>
                <View style={styles.dotLine}>
                  <View style={[styles.legendDot, { backgroundColor: M_COLORS.lime }]} />
                  <View>
                    <Text style={[styles.legendVal, M_FONT.tabular]}>
                      {calorieTarget.toLocaleString()} Kcal
                    </Text>
                    <Text style={styles.legendLbl}>Target</Text>
                  </View>
                </View>

                <View style={styles.dotLine}>
                  <View style={[styles.legendDot, { backgroundColor: M_COLORS.lavender }]} />
                  <View>
                    <Text style={[styles.legendVal, M_FONT.tabular]}>
                      {caloriesConsumed.toLocaleString()} Kcal
                    </Text>
                    <Text style={styles.legendLbl}>Logged</Text>
                  </View>
                </View>

                <View style={styles.dotLine}>
                  <View style={[styles.legendDot, { backgroundColor: M_COLORS.coral }]} />
                  <View>
                    <Text style={[styles.legendVal, M_FONT.tabular]}>
                      {remainingCalories.toLocaleString()} Kcal
                    </Text>
                    <Text style={styles.legendLbl}>Remaining</Text>
                  </View>
                </View>
              </View>

              <CalorieDonut consumed={caloriesConsumed} target={calorieTarget} />
            </View>

            <View style={styles.macrosRow}>
              {renderMacro('Protein', proteinG, proteinTargetG, M_COLORS.lime)}
              {renderMacro('Carbs', carbsG, carbsTargetG, M_COLORS.lavender)}
              {renderMacro('Fats', fatG, fatTargetG, M_COLORS.coral)}
            </View>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Start tracking what you eat.</Text>
            <Text style={styles.emptySub}>
              Log a meal by photo, voice, or search to review estimated calories and macros before saving.
            </Text>
            <TouchableOpacity
              style={styles.emptyCta}
              onPress={onOpenFoodDiary}
              activeOpacity={0.84}
            >
              <Text style={styles.emptyCtaText}>Log your first meal</Text>
              <ChevronRight size={14} color={M_COLORS.darkInk} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        )}

        {/* AI Estimation Transparency Note */}
        <View style={styles.noteRow}>
          <Info size={13} color={M_COLORS.textMuted} strokeWidth={2} />
          <Text style={styles.noteText}>
            AI meal scans provide editable nutrition estimates before you confirm and save.
          </Text>
        </View>

        {/* Diary & Diet Links */}
        <View style={styles.footerLinks}>
          <TouchableOpacity
            style={styles.footerLinkBtn}
            onPress={onOpenFoodDiary}
            activeOpacity={0.78}
          >
            <BookOpen size={14} color={M_COLORS.limeInk} strokeWidth={2} />
            <Text style={styles.footerLinkText}>Food Diary & History</Text>
          </TouchableOpacity>

          <View style={styles.linkDot} />

          <TouchableOpacity
            style={styles.footerLinkBtn}
            onPress={onOpenDietPlan}
            activeOpacity={0.78}
          >
            <CalendarDays size={14} color={M_COLORS.lavenderInk} strokeWidth={2} />
            <Text style={styles.footerLinkText}>Diet Chart</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
    paddingHorizontal: 18,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: M_COLORS.limeInk,
    marginBottom: 3,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    marginTop: 3,
    marginBottom: 12,
    lineHeight: 18,
  },
  card: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionTile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    gap: 7,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: M_COLORS.text,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: M_COLORS.border,
    marginVertical: 14,
  },
  summaryWrap: {
    gap: 14,
  },
  donutCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 18,
    padding: 14,
  },
  donutStatsCol: {
    gap: 9,
  },
  dotLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  legendLbl: {
    fontSize: 10.5,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  donutWrap: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutPct: {
    fontSize: 15,
    fontWeight: '900',
    color: M_COLORS.text,
  },
  macrosRow: {
    flexDirection: 'row',
    gap: 12,
  },
  macroCol: {
    flex: 1,
    gap: 5,
  },
  macroHeader: {
    gap: 1,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
  },
  macroVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  macroTarget: {
    fontSize: 11,
    fontWeight: '500',
    color: M_COLORS.textMuted,
  },
  macroTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: M_COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyBox: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 16,
    padding: 14,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptySub: {
    fontSize: 12.5,
    color: M_COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  emptyCta: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.lime,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
  },
  emptyCtaText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  noteText: {
    flex: 1,
    fontSize: 11.5,
    color: M_COLORS.textMuted,
    lineHeight: 16,
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
  },
  footerLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  footerLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: M_COLORS.text,
  },
  linkDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: M_COLORS.border,
  },
});

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Activity, Award } from 'lucide-react-native';
import type { FitnessMilestone } from '../../types';
import { M_COLORS, M_FONT, M_RADII } from '../../theme/memberTheme';

export interface DailyActivityBar {
  dayLabel: string;
  minutes: number;
  isToday: boolean;
}

interface WeeklyActivitySectionProps {
  weeklyBars: DailyActivityBar[];
  totalSessions: number;
  totalMinutes: number;
  currentStreak: number;
  latestMilestone: FitnessMilestone | null;
  onOpenAnalytics: () => void;
}

export const WeeklyActivitySection = React.memo(function WeeklyActivitySection({
  weeklyBars,
  totalSessions,
  totalMinutes,
  currentStreak,
  latestMilestone,
  onOpenAnalytics,
}: WeeklyActivitySectionProps) {
  const maxMinutes = Math.max(30, ...weeklyBars.map((b) => b.minutes));
  const peakDay = weeklyBars.reduce(
    (best, cur) => (cur.minutes > best ? cur.minutes : best),
    0,
  );
  const hasActivity = totalSessions > 0 || totalMinutes > 0;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.eyebrow}>ACTIVITY & MILESTONES</Text>
          <Text style={styles.heading}>Your Weekly Activity</Text>
        </View>
      </View>

      {/* Image 2 Right Stone Capsule Chart Card ("Yearly Stats" Style) */}
      <View style={styles.stoneCard}>
        <View style={styles.stoneTopRow}>
          <View>
            <Text style={styles.stoneTitle}>Weekly Stats</Text>
            {hasActivity && (
              <Text style={[styles.stoneSub, M_FONT.tabular]}>
                {totalSessions} workouts · {totalMinutes} min · {currentStreak}d streak
              </Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.seeAllPill}
            onPress={onOpenAnalytics}
            activeOpacity={0.82}
          >
            <Text style={styles.seeAllPillText}>See All</Text>
          </TouchableOpacity>
        </View>

        {hasActivity ? (
          <View style={styles.chartRow}>
            {weeklyBars.map((bar) => {
              const barH = Math.max(
                14,
                Math.round((bar.minutes / maxMinutes) * 82),
              );
              const isHighlight =
                bar.minutes > 0 && (bar.isToday || bar.minutes === peakDay);
              return (
                <View key={bar.dayLabel} style={styles.barCol}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: barH,
                          backgroundColor: isHighlight
                            ? M_COLORS.coralHot
                            : bar.minutes > 0
                              ? '#8D847E'
                              : '#D0C6BF',
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.dayLabel,
                      isHighlight && styles.dayLabelHighlight,
                    ]}
                  >
                    {bar.dayLabel}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <Activity size={18} color={M_COLORS.coral} strokeWidth={2.2} />
            <View style={styles.emptyTextCol}>
              <Text style={styles.emptyTitle}>No training sessions logged this week.</Text>
              <Text style={styles.emptySub}>
                Complete your first workout to unlock weekly duration trends and milestones.
              </Text>
            </View>
          </View>
        )}

        {latestMilestone && (
          <View style={styles.milestoneRow}>
            <Award size={15} color={M_COLORS.coral} strokeWidth={2.3} />
            <Text style={styles.milestoneText} numberOfLines={1}>
              Milestone: {latestMilestone.title}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: M_COLORS.lavenderInk,
    marginBottom: 3,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.5,
  },
  stoneCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  stoneTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stoneTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  stoneSub: {
    fontSize: 12,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
    marginTop: 2,
  },
  seeAllPill: {
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
  },
  seeAllPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: M_COLORS.white,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingHorizontal: 4,
  },
  barCol: {
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  barTrack: {
    height: 84,
    justifyContent: 'flex-end',
  },
  barFill: {
    width: 22,
    borderRadius: 11,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: M_COLORS.boneMuted,
  },
  dayLabelHighlight: {
    color: M_COLORS.coralHot,
    fontWeight: '900',
  },
  emptyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 16,
    padding: 13,
  },
  emptyTextCol: {
    flex: 1,
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  emptySub: {
    fontSize: 12,
    color: M_COLORS.boneMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.boneBorder,
  },
  milestoneText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: M_COLORS.boneInk,
  },
});

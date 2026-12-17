/**
 * GymDeck Member Mobile — Workout History Screen
 * Obsidian Command Shell + Lavender/Lime Stats Cards
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Dumbbell, Calendar, Clock, CheckCircle } from 'lucide-react-native';
import { useWorkoutHistory } from '../../src/hooks';
import { MemberSubHeader } from '../../src/components/common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII } from '../../src/theme/memberTheme';

export default function WorkoutHistoryScreen() {
  const insets = useSafeAreaInsets();
  const { data: history, isLoading, refetch, isRefetching } = useWorkoutHistory();

  if (isLoading && !history) {
    return (
      <View style={[styles.root, styles.center]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
      </View>
    );
  }

  const items = history || [];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <MemberSubHeader
        eyebrow="TRAINING LOGS"
        title="Workout History"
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
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Dumbbell size={28} color={M_COLORS.darkInk} />
            </View>
            <Text style={styles.emptyTitle}>No Workout History</Text>
            <Text style={styles.emptyDesc}>
              You haven&apos;t completed any tracked workout sessions yet. Start a workout from Home or Activity to record your sets.
            </Text>
          </View>
        ) : (
          <View style={styles.historyList}>
            {items.map((item) => {
              const formattedDate = new Date(item.date).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });

              return (
                <View key={item.id} style={styles.historyCard}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.routineTitle}>{item.routineTitle}</Text>
                    <View style={styles.completedPill}>
                      <CheckCircle size={12} color={M_COLORS.limeInk} />
                      <Text style={styles.completedText}>LOGGED</Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Calendar size={13} color={M_COLORS.textSecondary} />
                      <Text style={styles.metaText}>{formattedDate}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Clock size={13} color={M_COLORS.textSecondary} />
                      <Text style={[styles.metaText, M_FONT.tabular]}>
                        {item.durationMinutes} mins
                      </Text>
                    </View>
                  </View>

                  <View style={styles.statsBanner}>
                    <View style={styles.statCol}>
                      <Text style={[styles.statNum, M_FONT.tabular, { color: M_COLORS.limeInk }]}>
                        {item.totalSetsCompleted}
                      </Text>
                      <Text style={styles.statLabel}>Sets Completed</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statCol}>
                      <Text style={[styles.statNum, M_FONT.tabular, { color: M_COLORS.lavenderInk }]}>
                        {item.totalVolumeKg.toLocaleString()} kg
                      </Text>
                      <Text style={styles.statLabel}>Total Volume</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  emptyCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.xl,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 28,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptyDesc: {
    fontSize: 13.5,
    color: M_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  historyList: {
    gap: 12,
  },
  historyCard: {
    backgroundColor: M_COLORS.surface,
    borderColor: M_COLORS.border,
    borderWidth: 1,
    borderRadius: M_RADII.lg,
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  routineTitle: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  completedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.limeSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  completedText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: M_COLORS.limeInk,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12.5,
    color: M_COLORS.textSecondary,
  },
  statsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 16,
    paddingVertical: 12,
    marginTop: 12,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: M_COLORS.border,
  },
  statNum: {
    fontSize: 18,
    fontWeight: '900',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.textSecondary,
    marginTop: 2,
  },
});

/**
 * GymDeck Owner Mobile - Trainers & Coaching Staff Screen
 *
 * Standalone operational route (/trainers).
 * Powered by InPlaceTrainersView with full athletic performance desk intelligence,
 * KPIs, local SQLite synchronization & onboarding workflows.
 */

import React from 'react';
import { StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme';
import { InPlaceTrainersView } from '../src/components/InPlaceTrainersView';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function TrainersScreen() {
  const { isDark, colors } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="always"
        nestedScrollEnabled
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        <InPlaceTrainersView isDark={isDark} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 60,
  },
});

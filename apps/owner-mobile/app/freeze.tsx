/**
 * GymDeck Owner Mobile - Freeze / Pause Membership Lifecycle Screen
 *
 * Standalone operational route (/freeze) accessed via More Hub or deep link.
 * Powered by InPlaceFreezeView with full retention intelligence, KPIs & quick actions.
 */

import React from 'react';
import { StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme';
import { InPlaceFreezeView } from '../src/components/InPlaceFreezeView';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function FreezeMembershipScreen() {
  const router = useRouter();
  const { isDark, colors } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
        <InPlaceFreezeView isDark={isDark} onClose={() => router.back()} />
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

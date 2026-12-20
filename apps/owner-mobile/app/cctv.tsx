/**
 * GymDeck Owner Mobile - CCTV Surveillance Screen
 * Standalone operational route (/cctv).
 */

import React from 'react';
import { StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme';
import { InPlaceCCTVView } from '../src/components/InPlaceCCTVView';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function CCTVScreen() {
  const { isDark, colors } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]} edges={['top']}>
      <ScrollView
        scrollEnabled={false}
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
        <InPlaceCCTVView isDark={isDark} />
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

/**
 * GymDeck Owner Mobile - CCTV Surveillance Screen
 * Standalone operational route (/cctv).
 */

import React from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme';
import { InPlaceCCTVView } from '../src/components/InPlaceCCTVView';

export default function CCTVScreen() {
  const { isDark } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="always"
        nestedScrollEnabled
        scrollEventThrottle={16}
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

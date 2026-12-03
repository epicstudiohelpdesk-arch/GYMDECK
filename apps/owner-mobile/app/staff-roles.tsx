/**
 * GymDeck Owner Mobile - Staff & Role-Based Access Governance Screen
 *
 * Standalone operational route (/staff-roles).
 * Powered by InPlaceStaffRolesView with workforce metrics, RBAC tiers & staff onboarding.
 */

import React from 'react';
import { StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme';
import { InPlaceStaffRolesView } from '../src/components/InPlaceStaffRolesView';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function StaffRolesScreen() {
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
        <InPlaceStaffRolesView isDark={isDark} />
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

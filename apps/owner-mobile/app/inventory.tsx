/**
 * GymDeck Owner Mobile - Inventory & Pro-Shop Catalog Screen
 * Standalone operational route (/inventory).
 */

import React from 'react';
import { StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/theme';
import { InPlaceInventoryView, InventoryWorkspaceTab } from '../src/components/InPlaceInventoryView';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function InventoryScreen() {
  const { isDark, colors } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab: InventoryWorkspaceTab =
    tab === 'suppliers' || tab === 'orders' ? tab : 'inventory';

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
        <InPlaceInventoryView isDark={isDark} initialTab={initialTab} />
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

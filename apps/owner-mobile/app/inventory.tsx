/**
 * GymDeck Owner Mobile - Inventory & Pro-Shop Catalog Screen
 * Standalone operational route (/inventory).
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/theme';
import { InPlaceInventoryView, InventoryWorkspaceTab } from '../src/components/InPlaceInventoryView';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function InventoryScreen() {
  const { isDark } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab: InventoryWorkspaceTab =
    tab === 'suppliers' || tab === 'orders' ? tab : 'inventory';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]} edges={['top']}>
      <InPlaceInventoryView
        isDark={isDark}
        initialTab={initialTab}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

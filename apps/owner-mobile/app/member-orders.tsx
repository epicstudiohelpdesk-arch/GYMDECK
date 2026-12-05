/**
 * GymDeck Owner Mobile - Member Store Orders & Sales Analytics Screen
 * Standalone operational route (/member-orders) matching the Inventory page architecture.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/theme';
import { InPlaceMemberOrdersView } from '../src/components/MemberShopOrdersHub';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';

export default function MemberOrdersScreen() {
  const { isDark } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();
  const { tab, orderId } = useLocalSearchParams<{ tab?: string; orderId?: string }>();
  const initialTab =
    tab === 'transactions' || tab === 'analytics' ? tab : 'orders';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]} edges={['top']}>
      <InPlaceMemberOrdersView
        isDark={isDark}
        initialTab={initialTab}
        initialOrderId={orderId}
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

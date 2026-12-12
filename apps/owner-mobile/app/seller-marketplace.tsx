import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/theme';
import { OwnerMarketplaceView } from '../src/components/OwnerMarketplaceView';

export default function SellerMarketplaceScreen() {
  const { isDark } = useTheme();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialScreen =
    tab === 'orders' || tab === 'catalog' || tab === 'payouts' || tab === 'analytics' || tab === 'settings'
      ? tab
      : 'dashboard';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]} edges={['top']}>
      <OwnerMarketplaceView isDark={isDark} initialScreen={initialScreen} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});

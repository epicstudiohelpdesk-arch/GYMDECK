import React from 'react';
import { StyleSheet, View } from 'react-native';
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
    <View style={[styles.container, { backgroundColor: isDark ? '#0F1115' : '#FAF9F7' }]}>
      <OwnerMarketplaceView isDark={isDark} initialScreen={initialScreen} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});

import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme';
import { OwnerMarketplaceView } from '../src/components/OwnerMarketplaceView';

export default function SellerMarketplaceScreen() {
  const { isDark } = useTheme();
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]} edges={['top']}>
      <OwnerMarketplaceView isDark={isDark} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});

/**
 * GymDeck Member Mobile - Gym Supplement Store
 * Requires live connected gym backend for stock verification and order confirmation.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, ShoppingBag, Store } from 'lucide-react-native';

const BG = '#121315';
const CARD = '#1D1F22';
const BORDER = '#26292E';
const LIME = '#D4F74E';
const WHITE = '#FFFFFF';
const MUTED = '#8E929B';

export default function GymStoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.tag}>CONNECTED GYM</Text>
          <Text style={styles.headerTitle}>Supplement Store</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
      >
        <View style={styles.emptyCard}>
          <View style={styles.iconCircle}>
            <Store size={26} color={LIME} />
          </View>
          <Text style={styles.title}>Connect a Gym to Browse Store</Text>
          <Text style={styles.sub}>
            Supplement inventory, pricing, and order confirmations require an active connection to your gym's GymDeck catalog.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push('/(onboarding)/gym-linking' as any)}
          >
            <ShoppingBag size={16} color={BG} />
            <Text style={styles.primaryBtnText}>Connect Gym</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CARD,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  tag: { color: LIME, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { color: WHITE, fontSize: 16, fontWeight: '800' },
  scroll: { padding: 16 },
  emptyCard: {
    backgroundColor: CARD,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(212, 247, 78, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: WHITE, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  sub: { color: MUTED, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  primaryBtnText: { color: BG, fontSize: 14, fontWeight: '800' },
});

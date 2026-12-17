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

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD = M_COLORS.surface;
const BORDER = M_COLORS.border;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function GymStoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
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
            <Store size={26} color={LIME_INK} />
          </View>
          <Text style={styles.title}>Connect a Gym to Browse Store</Text>
          <Text style={styles.sub}>
            Supplement inventory, pricing, and order confirmations require an active connection to your gym's GymDeck catalog.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push('/(onboarding)/gym-linking' as any)}
          >
            <ShoppingBag size={16} color={INK} />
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
  tag: { color: LIME_INK, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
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
    backgroundColor: M_COLORS.limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: WHITE, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  sub: { color: MUTED, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingHorizontal: 22,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  primaryBtnText: { color: INK, fontSize: 14, fontWeight: '800' },
});

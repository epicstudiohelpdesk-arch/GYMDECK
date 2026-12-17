/**
 * GymDeck Member Mobile - Gym Fee Payment Proof Submission
 * Submits external payment reference for owner/backend verification.
 * Never marks submitted proof as confirmed payment without server authorization.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Clock, Send } from 'lucide-react-native';
import { SyncOutbox } from '../../src/services/storage/syncOutbox';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD = M_COLORS.surface;
const BORDER = M_COLORS.border;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function GymPaymentsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmitProof = () => {
    if (!reference.trim() || !amount.trim()) {
      Alert.alert('Missing Details', 'Enter both the amount and transaction reference.');
      return;
    }
    SyncOutbox.enqueue('payment_proof', {
      reference: reference.trim(),
      amount: Number(amount) || 0,
    });
    setSubmitted(true);
    Alert.alert(
      'Verification Pending',
      'Your payment reference is queued and awaiting gym owner / server verification.'
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.tag}>GYM BILLING</Text>
          <Text style={styles.headerTitle}>Fee Payment Proof</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Instructions</Text>
          <Text style={styles.sub}>
            Complete your membership payment externally using your gym's authorized UPI or bank details, then submit the transaction reference below. Status updates only after owner verification.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Amount Paid</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="e.g. 1500"
            placeholderTextColor={MUTED}
            keyboardType="numeric"
            style={styles.input}
          />
          <Text style={styles.label}>Transaction Reference / UTR</Text>
          <TextInput
            value={reference}
            onChangeText={setReference}
            placeholder="Enter bank / UPI reference ID"
            placeholderTextColor={MUTED}
            style={styles.input}
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmitProof}>
            <Send size={16} color={INK} />
            <Text style={styles.primaryBtnText}>Submit for Verification</Text>
          </TouchableOpacity>
        </View>

        {submitted && (
          <View style={styles.pendingBanner}>
            <Clock size={16} color="#F59E0B" />
            <Text style={styles.pendingText}>
              Verification Pending — Awaiting authoritative gym confirmation.
            </Text>
          </View>
        )}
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
  scroll: { padding: 16, gap: 12 },
  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 10,
  },
  cardTitle: { color: WHITE, fontSize: 15, fontWeight: '800' },
  sub: { color: MUTED, fontSize: 12.5, lineHeight: 18 },
  label: { color: WHITE, fontSize: 12.5, fontWeight: '700' },
  input: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: WHITE,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: { color: INK, fontSize: 14, fontWeight: '800' },
  pendingBanner: {
    backgroundColor: CARD,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F59E0B',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pendingText: { flex: 1, color: '#F59E0B', fontSize: 12.5, fontWeight: '700' },
});

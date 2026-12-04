/**
 * GymDeck Owner Mobile - Finance Pay Fees & Outgoing Payouts Studio
 *
 * Clean, executive payout & expense recording view shown when the
 * "Pay Fees" tab is active on the Finance screen.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import {
  Users,
  Dumbbell,
  Package,
  Building2,
  QrCode,
  Banknote,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react-native';
import { formatCurrency } from '../utils/currency';

export type PayoutCategoryId = 'trainer' | 'staff' | 'vendor' | 'utility';
export type PayoutRailId = 'UPI' | 'CASH';

const PAYOUT_CATEGORIES: {
  id: PayoutCategoryId;
  label: string;
  desc: string;
  icon: typeof Dumbbell;
}[] = [
  { id: 'trainer', label: 'Trainer Payout', desc: 'PT & session share', icon: Dumbbell },
  { id: 'staff', label: 'Staff Salary', desc: 'Front-desk & ops', icon: Users },
  { id: 'vendor', label: 'Vendor Bill', desc: 'Supplements & gear', icon: Package },
  { id: 'utility', label: 'Rent & Utilities', desc: 'Facility & power', icon: Building2 },
];

const PAYOUT_RAILS: {
  id: PayoutRailId;
  label: string;
  desc: string;
  icon: typeof QrCode;
}[] = [
  { id: 'UPI', label: 'UPI / Bank', desc: 'Instant transfer', icon: QrCode },
  { id: 'CASH', label: 'Cash Desk', desc: 'Counter tender', icon: Banknote },
];

export interface FinancePayFeesStudioProps {
  isDark: boolean;
}

export const FinancePayFeesStudio: React.FC<FinancePayFeesStudioProps> = ({ isDark }) => {
  const [category, setCategory] = useState<PayoutCategoryId>('trainer');
  const [payeeName, setPayeeName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [rail, setRail] = useState<PayoutRailId>('UPI');
  const [lastRecorded, setLastRecorded] = useState<{
    payee: string;
    amount: number;
    categoryLabel: string;
    railLabel: string;
  } | null>(null);

  const parsedAmount = Math.max(0, Number(amountInput.replace(/[^0-9.]/g, '')) || 0);
  const selectedCategoryObj =
    PAYOUT_CATEGORIES.find((c) => c.id === category) ?? PAYOUT_CATEGORIES[0];
  const selectedRailObj = PAYOUT_RAILS.find((r) => r.id === rail) ?? PAYOUT_RAILS[0];

  const cardSurface = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#1E293B' : '#E2E8F0',
  };

  const subtleSurface = {
    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
    borderColor: isDark ? '#334155' : '#E2E8F0',
  };

  const handleRecordPayout = () => {
    if (!payeeName.trim()) {
      Alert.alert('Payee Required', 'Please enter the recipient or vendor name.');
      return;
    }
    if (parsedAmount <= 0) {
      Alert.alert('Valid Amount Required', 'Please enter a payout amount greater than ₹0.');
      return;
    }

    setLastRecorded({
      payee: payeeName.trim(),
      amount: parsedAmount,
      categoryLabel: selectedCategoryObj.label,
      railLabel: selectedRailObj.label,
    });
    setPayeeName('');
    setAmountInput('');
    setReferenceNote('');
  };

  return (
    <View style={styles.container}>
      {/* 1. Payout Category Card */}
      <View style={[styles.card, cardSurface]}>
        <View style={[styles.cardHeader, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
          <Text style={[styles.cardTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
            PAYOUT CATEGORY
          </Text>
          <Text style={[styles.cardSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
            Select expense or settlement type
          </Text>
        </View>

        <View style={styles.categoryGrid}>
          {PAYOUT_CATEGORIES.map((item) => {
            const isSelected = category === item.id;
            const IconComp = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => setCategory(item.id)}
                delayPressIn={0}
                activeOpacity={0.82}
                style={[
                  styles.categoryTile,
                  isSelected
                    ? {
                        backgroundColor: isDark ? '#1E293B' : '#0F172A',
                        borderColor: isDark ? '#475569' : '#0F172A',
                      }
                    : subtleSurface,
                ]}
              >
                <View
                  style={[
                    styles.categoryIconBox,
                    {
                      backgroundColor: isSelected
                        ? 'rgba(255,255,255,0.14)'
                        : isDark
                        ? '#0F172A'
                        : '#FFFFFF',
                      borderColor: isSelected
                        ? 'rgba(255,255,255,0.2)'
                        : isDark
                        ? '#334155'
                        : '#E2E8F0',
                    },
                  ]}
                >
                  <IconComp
                    size={16}
                    color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                    strokeWidth={2.2}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={[
                      styles.categoryLabel,
                      { color: isSelected ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.categoryDesc,
                      {
                        color: isSelected
                          ? 'rgba(255,255,255,0.72)'
                          : isDark
                          ? '#94A3B8'
                          : '#64748B',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.desc}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 2. Payee & Amount Details Card */}
      <View style={[styles.card, cardSurface]}>
        <View style={[styles.cardHeader, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
          <Text style={[styles.cardTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
            PAYEE &amp; AMOUNT DETAILS
          </Text>
          <Text style={[styles.cardSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
            Recipient, disbursement amount &amp; reference
          </Text>
        </View>

        <View style={styles.fieldsStack}>
          <View>
            <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              RECIPIENT / VENDOR NAME
            </Text>
            <TextInput
              value={payeeName}
              onChangeText={setPayeeName}
              placeholder="e.g. Rahul Verma or PowerGrid Utilities"
              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
              style={[
                styles.input,
                subtleSurface,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
            />
          </View>

          <View style={styles.twoColRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                AMOUNT (₹)
              </Text>
              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                style={[
                  styles.input,
                  subtleSurface,
                  { color: isDark ? '#F8FAFC' : '#0F172A', fontWeight: '800' },
                ]}
              />
            </View>
            <View style={{ flex: 1.3 }}>
              <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                REFERENCE / NOTE
              </Text>
              <TextInput
                value={referenceNote}
                onChangeText={setReferenceNote}
                placeholder="Invoice # or month"
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                style={[
                  styles.input,
                  subtleSurface,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              />
            </View>
          </View>
        </View>
      </View>

      {/* 3. Settlement Rail & Summary Card */}
      <View style={[styles.card, cardSurface]}>
        <View style={[styles.cardHeader, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
          <Text style={[styles.cardTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
            DISBURSEMENT RAIL
          </Text>
          <Text style={[styles.cardSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
            Choose how funds are settled
          </Text>
        </View>

        <View style={styles.railsRow}>
          {PAYOUT_RAILS.map((item) => {
            const isSelected = rail === item.id;
            const IconComp = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => setRail(item.id)}
                delayPressIn={0}
                activeOpacity={0.82}
                style={[
                  styles.railCard,
                  isSelected
                    ? {
                        backgroundColor: isDark ? '#1E293B' : '#0F172A',
                        borderColor: isDark ? '#475569' : '#0F172A',
                      }
                    : subtleSurface,
                ]}
              >
                <View
                  style={[
                    styles.categoryIconBox,
                    {
                      backgroundColor: isSelected
                        ? 'rgba(255,255,255,0.14)'
                        : isDark
                        ? '#0F172A'
                        : '#FFFFFF',
                      borderColor: isSelected
                        ? 'rgba(255,255,255,0.2)'
                        : isDark
                        ? '#334155'
                        : '#E2E8F0',
                    },
                  ]}
                >
                  <IconComp
                    size={16}
                    color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                    strokeWidth={2.2}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={[
                      styles.categoryLabel,
                      { color: isSelected ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.categoryDesc,
                      {
                        color: isSelected
                          ? 'rgba(255,255,255,0.72)'
                          : isDark
                          ? '#94A3B8'
                          : '#64748B',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.desc}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Black Summary Strip */}
        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Category</Text>
            <Text style={styles.summaryVal}>{selectedCategoryObj.label}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Settlement Rail</Text>
            <Text style={styles.summaryVal}>{selectedRailObj.label}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryTotalRow}>
            <Text style={styles.summaryTotalLabel}>TOTAL PAYOUT</Text>
            <Text style={styles.summaryTotalAmount}>{formatCurrency(parsedAmount)}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleRecordPayout}
          delayPressIn={0}
          activeOpacity={0.85}
          style={styles.submitBtn}
        >
          <ArrowUpRight size={17} color="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.submitBtnText}>Record Payout</Text>
        </TouchableOpacity>

        {lastRecorded && (
          <View
            style={[
              styles.receiptBanner,
              {
                backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5',
                borderColor: isDark ? 'rgba(16,185,129,0.3)' : '#A7F3D0',
              },
            ]}
          >
            <CheckCircle2 size={16} color="#10B981" strokeWidth={2.3} />
            <Text style={[styles.receiptText, { color: isDark ? '#A7F3D0' : '#065F46' }]}>
              Recorded {formatCurrency(lastRecorded.amount)} to {lastRecorded.payee} ({lastRecorded.categoryLabel} · {lastRecorded.railLabel}).
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginTop: 18,
    gap: 16,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: {
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  cardTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  cardSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  categoryTile: {
    width: '48.3%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1.2,
  },
  categoryIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  categoryDesc: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  fieldsStack: {
    gap: 12,
    marginTop: 14,
  },
  fieldLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  railsRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 10,
    marginTop: 14,
  },
  railCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1.2,
  },
  summaryBox: {
    marginTop: 14,
    backgroundColor: '#0B0F19',
    borderColor: '#1E293B',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  summaryVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginVertical: 4,
  },
  summaryTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTotalLabel: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: '#FFFFFF',
  },
  summaryTotalAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#34D399',
  },
  submitBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 13,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  receiptBanner: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  receiptText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
});

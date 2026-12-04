/**
 * GymDeck Owner Mobile - Finance Billing Studio Cards
 *
 * Mirrors the desktop CollectFees.jsx right-hand Billing Studio in a clean,
 * spacious, mobile-ergonomic layout:
 * 1. Select a Member to Begin (or Selected Member Summary)
 * 2. Fee Itemization & Invoice (with real local Gym Plans picker & discount strip)
 * 3. Payment Options & Settlement (2x2 payment mode rails & Collect action)
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import {
  User,
  Users,
  Layers,
  CreditCard,
  FileText,
  Plus,
  Trash2,
  ChevronDown,
  ShieldCheck,
  QrCode,
  Banknote,
  Building2,
  Check,
  Pencil,
  X,
  Calendar,
  Landmark,
  ArrowUpRight,
} from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MMKV } from 'react-native-mmkv';
import Svg, { Rect } from 'react-native-svg';
import { useAuthStore } from '../store/authStore';
import { apiClient } from '../services/api/client';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../utils/qrMatrix';
import { Avatar } from './ui';
import { useLocalPlans } from '../hooks/useLocalPlans';
import { formatCurrency } from '../utils/currency';

const billingProfileStorage = new MMKV({ id: 'gymdeck_gym_profile_storage' });

export interface SelectedBillingMember {
  id: string;
  fullName: string;
  memberCode: string;
  phone: string;
  membershipStatus: string;
  profilePhotoUrl?: string | null;
  gender?: string | null;
  daysExpiredAgo?: number | null;
}

interface InvoiceLineItem {
  id: number;
  name: string;
  qty: number;
  price: number;
}

type PaymentModeId = 'UPI' | 'Cash';

interface FinanceBillingStudioProps {
  isDark: boolean;
  selectedMember: SelectedBillingMember | null;
  onClearMember: () => void;
  onCollectPayment: (member: { id: string; fullName: string; memberCode: string }) => void;
  activeCard?: 'member' | 'invoice' | 'settlement' | null;
  onBrowseDirectory?: () => void;
}

const PAYMENT_MODES: {
  id: PaymentModeId;
  label: string;
  desc: string;
  note: string;
  icon: typeof QrCode;
}[] = [
  {
    id: 'UPI',
    label: 'UPI QR',
    desc: 'Instant Scan & Pay',
    note: 'Direct merchant UPI settlement via GPay, PhonePe, Paytm, or BHIM.',
    icon: QrCode,
  },
  {
    id: 'Cash',
    label: 'Cash Desk',
    desc: 'Counter Tender',
    note: 'Immediate front-desk cash collection with instant digital receipt.',
    icon: Banknote,
  },
];

export const FinanceBillingStudio: React.FC<FinanceBillingStudioProps> = ({
  isDark,
  selectedMember,
  onClearMember,
  onCollectPayment,
  activeCard,
  onBrowseDirectory,
}) => {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const gymId = user?.gymId || 'default';
  const profileStorageKey = `gymdeck_profile_v1_${gymId}`;

  const [upiId, setUpiId] = useState<string>(() => {
    try {
      const raw = billingProfileStorage.getString(profileStorageKey);
      if (raw) return JSON.parse(raw)?.upiId?.trim() || '';
    } catch {
      // ignore
    }
    return '';
  });
  const [upiHolder, setUpiHolder] = useState<string>(() => {
    try {
      const raw = billingProfileStorage.getString(profileStorageKey);
      if (raw) return JSON.parse(raw)?.upiHolder?.trim() || '';
    } catch {
      // ignore
    }
    return '';
  });

  const [hasPaymentMethod, setHasPaymentMethod] = useState<boolean>(() => {
    try {
      const raw = billingProfileStorage.getString(profileStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Boolean(parsed?.upiId?.trim() || parsed?.inflowAccountNumber?.trim());
      }
    } catch {
      // ignore
    }
    return false;
  });

  useFocusEffect(
    React.useCallback(() => {
      try {
        const raw = billingProfileStorage.getString(profileStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          setUpiId(parsed?.upiId?.trim() || '');
          setUpiHolder(parsed?.upiHolder?.trim() || '');
          setHasPaymentMethod(
            Boolean(parsed?.upiId?.trim() || parsed?.inflowAccountNumber?.trim())
          );
        }
      } catch {
        // ignore
      }
      if (!user?.gymId) return;
      let cancelled = false;
      (async () => {
        try {
          const res = await apiClient.get<{
            success: boolean;
            data?: { profileData?: { upiId?: string; upiHolder?: string; inflowAccountNumber?: string } };
          }>('/owner/gym-profile');
          const pd = res.data?.data?.profileData;
          if (!cancelled && pd) {
            setUpiId(pd?.upiId?.trim() || '');
            setUpiHolder(pd?.upiHolder?.trim() || '');
            setHasPaymentMethod(
              Boolean(pd?.upiId?.trim() || pd?.inflowAccountNumber?.trim())
            );
          }
        } catch {
          // ignore network fallback
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [profileStorageKey, user?.gymId])
  );

  const upiQrMatrix = useMemo(() => {
    if (!upiId) return null;
    const payload = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
      upiHolder || user?.gymName || 'GymDeck'
    )}&cu=INR`;
    return getQRMatrix(payload);
  }, [upiId, upiHolder, user?.gymName]);

  const { plans = [] } = useLocalPlans({ activeOnly: true });

  const [invoiceItems, setInvoiceItems] = useState<InvoiceLineItem[]>([]);
  const [discountMode, setDiscountMode] = useState<'amount' | 'percent'>('amount');
  const [discountInput, setDiscountInput] = useState('');
  const [isDiscountOpen, setIsDiscountOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentModeId>('UPI');
  const [isPlanPickerOpen, setIsPlanPickerOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const qrBackdropAnim = useRef(new Animated.Value(0)).current;
  const qrSheetAnim = useRef(new Animated.Value(600)).current;

  const openQrModal = () => {
    setIsQrModalOpen(true);
    qrBackdropAnim.setValue(0);
    qrSheetAnim.setValue(600);
    Animated.parallel([
      Animated.timing(qrBackdropAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(qrSheetAnim, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeQrModal = () => {
    Animated.parallel([
      Animated.timing(qrBackdropAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(qrSheetAnim, {
        toValue: 600,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsQrModalOpen(false);
    });
  };
  const [planSearch, setPlanSearch] = useState('');

  // Auto-seed default renewal line item when a member is selected and invoice is empty
  useEffect(() => {
    if (selectedMember && invoiceItems.length === 0 && plans.length > 0) {
      const firstPlan = plans[0];
      const numericPrice = Math.max(0, Number(firstPlan.price) || 0);
      setInvoiceItems([
        {
          id: Date.now(),
          name: `${firstPlan.planName} (${firstPlan.durationDays}d Renewal)`,
          qty: 1,
          price: numericPrice,
        },
      ]);
    }
  }, [selectedMember, plans]);

  const invoiceNumber = useMemo(() => {
    if (!selectedMember) return 'INV-2026-8492';
    let hash = 0;
    for (let i = 0; i < selectedMember.id.length; i++) {
      hash = (hash * 31 + selectedMember.id.charCodeAt(i)) % 9000;
    }
    return `INV-2026-${1000 + Math.abs(hash)}`;
  }, [selectedMember]);

  const subtotal = useMemo(
    () => invoiceItems.reduce((sum, item) => sum + item.qty * item.price, 0),
    [invoiceItems]
  );

  const discountValue = useMemo(() => {
    const raw = Math.max(0, Number(discountInput) || 0);
    if (discountMode === 'percent') {
      return Math.min(subtotal, Math.round((subtotal * Math.min(100, raw)) / 100));
    }
    return Math.min(subtotal, raw);
  }, [discountInput, discountMode, subtotal]);

  const totalPayable = Math.max(0, subtotal - discountValue);

  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    if (!q) return plans;
    return plans.filter(
      (p) =>
        p.planName.toLowerCase().includes(q) ||
        String(p.durationDays).includes(q)
    );
  }, [plans, planSearch]);

  const activePaymentMode =
    PAYMENT_MODES.find((m) => m.id === paymentMethod) ?? PAYMENT_MODES[0];

  const cardSurface = {
    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
  };

  const subtleSurface = {
    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
    borderColor: isDark ? '#334155' : '#E2E8F0',
  };

  if (activeCard === null) {
    return null;
  }

  return (
    <View style={[styles.studioStack, activeCard ? { marginTop: 0 } : null]}>
      {/* ══════════════════════════════════════════════════════════
          CARD 1: SELECT A MEMBER TO BEGIN / SELECTED MEMBER
          ══════════════════════════════════════════════════════════ */}
      {(activeCard === undefined || activeCard === 'member') && (selectedMember ? (
        <View style={[styles.studioCard, cardSurface, { padding: 16 }]}>
          {/* Top Identity Row */}
          <View style={styles.selectedMemberTopRow}>
            <View style={styles.selectedMemberIdentity}>
              <Avatar
                name={selectedMember.fullName}
                photoUrl={selectedMember.profilePhotoUrl}
                gender={selectedMember.gender}
                size="lg"
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={[
                    styles.selectedMemberName,
                    { fontSize: 16, fontWeight: '900', color: isDark ? '#F8FAFC' : '#0F172A' },
                  ]}
                  numberOfLines={1}
                >
                  {selectedMember.fullName}
                </Text>
                <Text
                  style={[
                    styles.selectedMemberMeta,
                    { marginTop: 3, color: isDark ? '#94A3B8' : '#64748B' },
                  ]}
                  numberOfLines={1}
                >
                  {selectedMember.memberCode || 'Member'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClearMember}
              delayPressIn={0}
              style={[
                styles.clearMemberBtn,
                {
                  backgroundColor: isDark ? '#1E293B' : '#0F172A',
                  borderColor: isDark ? '#334155' : '#0F172A',
                },
              ]}
              activeOpacity={0.8}
            >
              <X size={13} color="#FFFFFF" strokeWidth={2.7} />
              <Text style={[styles.clearMemberBtnText, { color: '#FFFFFF', fontWeight: '800' }]}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>

          {/* 2x2 Membership Details Grid */}
          {(() => {
            const daysAgo = selectedMember.daysExpiredAgo;
            const expiryDate = daysAgo != null
              ? new Date(Date.now() - daysAgo * 86400000)
              : new Date();
            const dayNum = expiryDate.getDate();
            const suffix =
              dayNum % 10 === 1 && dayNum !== 11
                ? 'st'
                : dayNum % 10 === 2 && dayNum !== 12
                ? 'nd'
                : dayNum % 10 === 3 && dayNum !== 13
                ? 'rd'
                : 'th';
            const monthlyCycleText = `${dayNum}${suffix} of every month`;
            const expiredAgoText =
              daysAgo != null ? `${daysAgo} ${daysAgo === 1 ? 'day' : 'days'} ago` : 'Active';

            const detailItems = [
              { label: 'MONTHLY EXPIRY CYCLE', value: monthlyCycleText },
              { label: 'MEMBERSHIP EXPIRED', value: expiredAgoText },
              { label: 'ACCOUNT STATUS', value: selectedMember.membershipStatus || 'EXPIRED' },
              { label: 'CONTACT NUMBER', value: selectedMember.phone || 'Not provided' },
            ];

            return (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                {detailItems.map((item) => (
                  <View
                    key={item.label}
                    style={[
                      {
                        width: '48.2%',
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                      },
                      subtleSurface,
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 9.5,
                        fontWeight: '700',
                        letterSpacing: 0.6,
                        color: isDark ? '#64748B' : '#94A3B8',
                      }}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '800',
                        marginTop: 4,
                        color: isDark ? '#F1F5F9' : '#0F172A',
                      }}
                      numberOfLines={1}
                    >
                      {item.value}
                    </Text>
                  </View>
                ))}
              </View>
            );
          })()}

          <View
            style={[
              styles.selectedStatusStrip,
              {
                marginTop: 14,
                backgroundColor: isDark ? 'rgba(225,29,72,0.12)' : '#FFF1F2',
                borderColor: isDark ? 'rgba(225,29,72,0.28)' : '#FECDD3',
              },
            ]}
          >
            <Calendar size={14} color={isDark ? '#FDA4AF' : '#BE123C'} strokeWidth={2.2} />
            <Text style={[styles.selectedStatusText, { color: isDark ? '#FDA4AF' : '#BE123C' }]}>
              {selectedMember.daysExpiredAgo != null
                ? `Expired ${selectedMember.daysExpiredAgo} days ago — ready for renewal & settlement`
                : 'Selected for renewal & fee settlement'}
            </Text>
          </View>
        </View>
      ) : (
        <View style={[styles.studioCard, cardSurface]}>
          <View style={[styles.cardHeaderRow, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
            <View style={styles.cardHeaderLeft}>
              <Text style={[styles.cardHeaderTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                SELECT A MEMBER TO BEGIN
              </Text>
            </View>
            <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#64748B' : '#94A3B8' }}>
              Required
            </Text>
          </View>

          <View
            style={[
              styles.invoiceEmptyBox,
              {
                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#CBD5E1',
              },
            ]}
          >
            <View
              style={[
                styles.invoiceEmptyIconBox,
                {
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <User size={20} color={isDark ? '#94A3B8' : '#0F172A'} strokeWidth={2} />
            </View>
            <Text style={[styles.invoiceEmptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No Member Selected
            </Text>
            <Text style={[styles.invoiceEmptyDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              Pick a member from the Expired Directory to review details and generate a renewal invoice.
            </Text>
          </View>
        </View>
      ))}

      {/* ══════════════════════════════════════════════════════════
          CARD 2: FEE ITEMIZATION & INVOICE
          ══════════════════════════════════════════════════════════ */}
      {(activeCard === undefined || activeCard === 'invoice') && (
      <View style={[styles.studioCard, cardSurface]}>
        <View style={[styles.cardHeaderRow, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
          <View style={styles.cardHeaderLeft}>
            <Text style={[styles.cardHeaderTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              FEE ITEMIZATION &amp; INVOICE
            </Text>
          </View>

          <Text style={[styles.monoChipText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
            {invoiceNumber}
          </Text>
        </View>

        {/* Line Items */}
        {invoiceItems.length === 0 ? (
          <View
            style={[
              styles.invoiceEmptyBox,
              {
                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#CBD5E1',
              },
            ]}
          >
            <View
              style={[
                styles.invoiceEmptyIconBox,
                {
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <FileText size={17} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2} />
            </View>
            <Text style={[styles.invoiceEmptyTitle, { color: isDark ? '#E2E8F0' : '#334155' }]}>
              No Fee Line Items on Invoice
            </Text>
            <Text style={[styles.invoiceEmptyDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              Select an expired member above or use the buttons below to add custom items and gym plans.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, marginTop: 12 }}>
            {invoiceItems.map((item) => {
              const lineTotal = item.qty * item.price;
              return (
                <View key={item.id} style={[styles.lineItemCard, subtleSurface]}>
                  <View style={styles.lineItemTopRow}>
                    <TextInput
                      value={item.name}
                      onChangeText={(val) =>
                        setInvoiceItems((prev) =>
                          prev.map((i) => (i.id === item.id ? { ...i, name: val } : i))
                        )
                      }
                      placeholder="Item or service description..."
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      style={[
                        styles.lineItemNameInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#F8FAFC' : '#0F172A',
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={() =>
                        setInvoiceItems((prev) => prev.filter((i) => i.id !== item.id))
                      }
                      delayPressIn={0}
                      style={[
                        styles.lineDeleteBtn,
                        {
                          backgroundColor: '#DC2626',
                          borderColor: '#DC2626',
                        },
                      ]}
                      activeOpacity={0.8}
                    >
                      <Trash2 size={14} color="#FFFFFF" strokeWidth={2.6} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.lineItemNumsRow}>
                    <View style={{ flex: 0.7 }}>
                      <Text style={[styles.lineNumLabel, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                        QTY
                      </Text>
                      <TextInput
                        value={String(item.qty)}
                        keyboardType="number-pad"
                        onChangeText={(val) => {
                          const parsed = Math.max(1, parseInt(val.replace(/[^0-9]/g, ''), 10) || 1);
                          setInvoiceItems((prev) =>
                            prev.map((i) => (i.id === item.id ? { ...i, qty: parsed } : i))
                          );
                        }}
                        style={[
                          styles.lineNumInput,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#F8FAFC' : '#0F172A',
                          },
                        ]}
                      />
                    </View>

                    <View style={{ flex: 1.2 }}>
                      <Text style={[styles.lineNumLabel, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                        PRICE (₹)
                      </Text>
                      <TextInput
                        value={item.price > 0 ? String(item.price) : ''}
                        placeholder="0"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        keyboardType="numeric"
                        onChangeText={(val) => {
                          const parsed = Math.max(0, Number(val.replace(/[^0-9.]/g, '')) || 0);
                          setInvoiceItems((prev) =>
                            prev.map((i) => (i.id === item.id ? { ...i, price: parsed } : i))
                          );
                        }}
                        style={[
                          styles.lineNumInput,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#F8FAFC' : '#0F172A',
                          },
                        ]}
                      />
                    </View>

                    <View style={{ flex: 1.2 }}>
                      <Text style={[styles.lineNumLabel, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                        TOTAL (₹)
                      </Text>
                      <View
                        style={[
                          styles.lineTotalBox,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.lineTotalText,
                            { color: isDark ? '#F8FAFC' : '#0F172A' },
                          ]}
                          numberOfLines={1}
                        >
                          {formatCurrency(lineTotal)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Action Buttons Row */}
        <View style={styles.invoiceActionsRow}>
          <TouchableOpacity
            onPress={() =>
              setInvoiceItems((prev) => [
                ...prev,
                { id: Date.now(), name: '', qty: 1, price: 0 },
              ])
            }
            activeOpacity={0.78}
            style={[
              styles.addCustomBtn,
              {
                borderColor: isDark ? '#475569' : '#CBD5E1',
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              },
            ]}
          >
            <Plus size={13} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
            <Text style={[styles.addCustomBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
              Add Custom Item
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsPlanPickerOpen((v) => !v)}
            delayPressIn={0}
            activeOpacity={0.82}
            style={[
              styles.addPlanBtn,
              {
                backgroundColor: isDark ? '#1E293B' : '#0F172A',
                borderColor: isDark ? '#334155' : '#0F172A',
              },
            ]}
          >
            <Layers size={14} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={[styles.addPlanBtnText, { color: '#FFFFFF' }]}>
              Gym Plan
            </Text>
            <ChevronDown size={14} color="rgba(255,255,255,0.8)" strokeWidth={2.3} />
          </TouchableOpacity>
        </View>

        {isPlanPickerOpen && (
          <View
            style={[
              {
                marginTop: 10,
                borderRadius: 12,
                borderWidth: 1,
                padding: 10,
              },
              subtleSurface,
            ]}
          >
            <TextInput
              value={planSearch}
              onChangeText={setPlanSearch}
              placeholder="Search plan by name or duration..."
              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
              style={[
                styles.planSearchInput,
                {
                  marginBottom: 8,
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  color: isDark ? '#F8FAFC' : '#0F172A',
                },
              ]}
            />
            {filteredPlans.length === 0 ? (
              <Text style={[styles.planEmptyText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                No active gym plans found.
              </Text>
            ) : (
              filteredPlans.map((p, idx) => (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => {
                    setInvoiceItems((prev) => [
                      ...prev,
                      {
                        id: Date.now() + Math.floor(Math.random() * 1000),
                        name: `${p.planName} (${p.durationDays}d)`,
                        qty: 1,
                        price: Math.max(0, Number(p.price) || 0),
                      },
                    ]);
                    setIsPlanPickerOpen(false);
                    setPlanSearch('');
                  }}
                  delayPressIn={0}
                  style={[
                    styles.planOptionRow,
                    idx === filteredPlans.length - 1 && { borderBottomWidth: 0 },
                    { borderBottomColor: isDark ? '#334155' : '#E2E8F0' },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.planOptionName, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {p.planName}
                    </Text>
                    <Text style={[styles.planOptionMeta, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {p.durationDays} Days Validity
                    </Text>
                  </View>
                  <Text style={[styles.planOptionPrice, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
                    {formatCurrency(Number(p.price) || 0)}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {/* Calculation Summary Strip */}
        <View
          style={[
            styles.summaryStrip,
            {
              backgroundColor: '#0B0F19',
              borderColor: '#1E293B',
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: '#94A3B8' }]}>
              Subtotal
            </Text>
            <Text style={[styles.summaryValue, { color: '#FFFFFF' }]}>
              {formatCurrency(subtotal)}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.summaryLabel, { color: '#94A3B8' }]}>
                Discount
              </Text>
              <TouchableOpacity
                onPress={() => setIsDiscountOpen((v) => !v)}
                delayPressIn={0}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
              >
                <Pencil size={10} color="#818CF8" strokeWidth={2.4} />
                <Text style={[styles.discountEditLink, { color: '#818CF8' }]}>
                  {discountValue > 0 ? 'Edit' : 'Add discount'}
                </Text>
              </TouchableOpacity>
            </View>
            <Text
              style={[
                styles.summaryValue,
                { color: discountValue > 0 ? '#34D399' : '#64748B' },
              ]}
            >
              -{formatCurrency(discountValue)}
            </Text>
          </View>

          {isDiscountOpen && (
            <View
              style={[
                styles.discountEditorBox,
                {
                  backgroundColor: '#1E293B',
                  borderColor: '#334155',
                },
              ]}
            >
              <View style={styles.discountModeRow}>
                {(['amount', 'percent'] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setDiscountMode(m)}
                    style={[
                      styles.discountModeBtn,
                      discountMode === m
                        ? { backgroundColor: '#4F46E5' }
                        : { backgroundColor: '#0F172A' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.discountModeText,
                        { color: discountMode === m ? '#FFFFFF' : '#94A3B8' },
                      ]}
                    >
                      {m === 'amount' ? '₹ Flat' : '% Percent'}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TextInput
                  value={discountInput}
                  onChangeText={setDiscountInput}
                  keyboardType="numeric"
                  placeholder={discountMode === 'percent' ? '10%' : '₹500'}
                  placeholderTextColor="#64748B"
                  style={[
                    styles.discountInput,
                    {
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      color: '#F8FAFC',
                    },
                  ]}
                />
              </View>
            </View>
          )}

          <View style={[styles.summaryDivider, { backgroundColor: 'rgba(255,255,255,0.12)' }]} />

          <View style={styles.netPayableRow}>
            <View>
              <Text style={[styles.netPayableTitle, { color: '#FFFFFF' }]}>
                TOTAL NET PAYABLE
              </Text>
              <Text style={[styles.netPayableSub, { color: '#94A3B8' }]}>
                Direct merchant credit
              </Text>
            </View>
            <Text style={[styles.netPayableAmount, { color: '#34D399' }]}>
              {formatCurrency(totalPayable)}
            </Text>
          </View>
        </View>
      </View>
      )}

      {/* ══════════════════════════════════════════════════════════
          CARD 3: PAYMENT OPTIONS & SETTLEMENT
          ══════════════════════════════════════════════════════════ */}
      {(activeCard === undefined || activeCard === 'settlement') && (
      <View style={[styles.studioCard, cardSurface, { position: 'relative', overflow: 'hidden' }]}>
        <View style={[styles.cardHeaderRow, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
          <View style={styles.cardHeaderLeft}>
            <View>
              <Text style={[styles.cardHeaderTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                PAYMENT OPTIONS &amp; SETTLEMENT
              </Text>
              <Text style={{ fontSize: 10.5, fontWeight: '500', color: isDark ? '#94A3B8' : '#64748B', marginTop: 1 }}>
                Select settlement rail &amp; collect dues
              </Text>
            </View>
          </View>
        </View>

        {/* 2-Column Payment Mode Selector */}
        <View style={[styles.paymentModesGrid, { marginTop: 14, gap: 10 }]}>
          {PAYMENT_MODES.map((mode) => {
            const isSelected = paymentMethod === mode.id;
            const IconComp = mode.icon;
            return (
              <TouchableOpacity
                key={mode.id}
                onPress={() => setPaymentMethod(mode.id)}
                delayPressIn={0}
                activeOpacity={0.82}
                style={[
                  styles.paymentModeCard,
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingVertical: 12,
                    paddingHorizontal: 12,
                    borderRadius: 13,
                    borderWidth: 1.2,
                  },
                  isSelected
                    ? {
                        backgroundColor: isDark ? '#1E293B' : '#0F172A',
                        borderColor: isDark ? '#475569' : '#0F172A',
                      }
                    : {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                ]}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected
                      ? 'rgba(255,255,255,0.14)'
                      : isDark
                      ? '#1E293B'
                      : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: isSelected
                      ? 'rgba(255,255,255,0.2)'
                      : isDark
                      ? '#334155'
                      : '#E2E8F0',
                  }}
                >
                  <IconComp
                    size={16}
                    color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                    strokeWidth={2.3}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.paymentModeLabel,
                      {
                        marginTop: 0,
                        color: isSelected ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {mode.label}
                  </Text>
                  <Text
                    style={[
                      styles.paymentModeDesc,
                      {
                        marginTop: 1,
                        color: isSelected
                          ? 'rgba(255,255,255,0.72)'
                          : isDark
                          ? '#94A3B8'
                          : '#64748B',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {mode.desc}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Structured UPI QR or Cash Desk Settlement Panel */}
        {paymentMethod === 'UPI' && upiQrMatrix ? (
          <View
            style={[
              {
                marginTop: 14,
                padding: 14,
                borderRadius: 14,
                borderWidth: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
              },
              subtleSurface,
            ]}
          >
            <TouchableOpacity
              onPress={openQrModal}
              delayPressIn={0}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel="Expand UPI QR code"
              style={{
                backgroundColor: '#FFFFFF',
                padding: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: isDark ? '#334155' : '#E2E8F0',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Svg
                width={108}
                height={108}
                viewBox={`0 0 ${upiQrMatrix.length + QR_QUIET_ZONE * 2} ${upiQrMatrix.length + QR_QUIET_ZONE * 2}`}
              >
                <Rect
                  x={0}
                  y={0}
                  width={upiQrMatrix.length + QR_QUIET_ZONE * 2}
                  height={upiQrMatrix.length + QR_QUIET_ZONE * 2}
                  fill="#FFFFFF"
                />
                {upiQrMatrix.map((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    if (!cell) return null;
                    const finder = isFinderModule(rIdx, cIdx, upiQrMatrix.length);
                    return (
                      <Rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx + QR_QUIET_ZONE}
                        y={rIdx + QR_QUIET_ZONE}
                        width={1}
                        height={1}
                        rx={finder ? 0.12 : 0.2}
                        fill="#0F172A"
                      />
                    );
                  })
                )}
              </Svg>
            </TouchableOpacity>

            <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
              <View>
                <Text
                  style={{
                    fontSize: 9.5,
                    fontWeight: '800',
                    letterSpacing: 0.7,
                    color: isDark ? '#94A3B8' : '#64748B',
                  }}
                >
                  BENEFICIARY
                </Text>
                <Text
                  style={{
                    color: isDark ? '#F8FAFC' : '#0F172A',
                    fontSize: 13.5,
                    fontWeight: '800',
                    marginTop: 2,
                  }}
                  numberOfLines={1}
                >
                  {upiHolder || user?.gymName || 'GymDeck Merchant'}
                </Text>
              </View>

              <View style={{ height: 1, backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }} />

              <View>
                <Text
                  style={{
                    fontSize: 9.5,
                    fontWeight: '800',
                    letterSpacing: 0.7,
                    color: isDark ? '#94A3B8' : '#64748B',
                  }}
                >
                  MERCHANT UPI ID
                </Text>
                <Text
                  style={{
                    color: isDark ? '#CBD5E1' : '#334155',
                    fontSize: 11.5,
                    fontWeight: '600',
                    marginTop: 2,
                    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                  }}
                  numberOfLines={1}
                >
                  {upiId}
                </Text>
              </View>

              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '600',
                  color: isDark ? '#64748B' : '#94A3B8',
                }}
                numberOfLines={1}
              >
                GPay · PhonePe · Paytm · BHIM
              </Text>
            </View>
          </View>
        ) : (
          <View
            style={[
              {
                marginTop: 14,
                padding: 14,
                borderRadius: 14,
                borderWidth: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              },
              subtleSurface,
            ]}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderWidth: 1,
                borderColor: isDark ? '#334155' : '#E2E8F0',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Banknote size={17} color={isDark ? '#F8FAFC' : '#09090B'} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 0.7,
                  color: isDark ? '#94A3B8' : '#64748B',
                }}
              >
                {activePaymentMode.label.toUpperCase()} SETTLEMENT
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '500',
                  color: isDark ? '#CBD5E1' : '#334155',
                  marginTop: 3,
                  lineHeight: 17,
                }}
              >
                {activePaymentMode.note}
              </Text>
            </View>
          </View>
        )}

        {!hasPaymentMethod && (
          <View style={styles.noPaymentOverlay}>
            <View style={styles.noPaymentDashedBox}>
              <View style={styles.noPaymentIconCircle}>
                <Landmark size={20} color="#FFFFFF" strokeWidth={2.2} />
              </View>
              <Text style={styles.noPaymentTitle}>Add Payment Method</Text>
              <Text style={styles.noPaymentSub}>
                Configure a Merchant UPI or receiving bank account in Gym Profile to start collecting.
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/settings?tab=Banking' as any)}
                activeOpacity={0.85}
                style={styles.noPaymentBtn}
              >
                <Text style={styles.noPaymentBtnText}>Add Payment Method</Text>
                <ArrowUpRight size={14} color="#0F172A" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
      )}

      {isQrModalOpen && upiQrMatrix && (
        <Modal
          visible={isQrModalOpen}
          transparent
          animationType="none"
          onRequestClose={closeQrModal}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <TouchableWithoutFeedback onPress={closeQrModal}>
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: 'rgba(0,0,0,0.56)',
                    opacity: qrBackdropAnim,
                  },
                ]}
              />
            </TouchableWithoutFeedback>
            <Animated.View
              style={[
                {
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  borderTopWidth: 1,
                  paddingHorizontal: 20,
                  paddingTop: 12,
                  paddingBottom: 34,
                  alignItems: 'center',
                  transform: [{ translateY: qrSheetAnim }],
                },
                cardSurface,
              ]}
            >
              <View
                style={{
                  width: 40,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: isDark ? '#334155' : '#CBD5E1',
                  marginBottom: 16,
                }}
              />
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 18,
                }}
              >
                <View>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: isDark ? '#F8FAFC' : '#0F172A' }}>
                    Scan &amp; Pay via UPI
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                    {upiId}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={closeQrModal}
                  delayPressIn={0}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[
                    {
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                    },
                    subtleSurface,
                  ]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <View
                style={{
                  backgroundColor: '#FFFFFF',
                  padding: 16,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                }}
              >
                <Svg
                  width={220}
                  height={220}
                  viewBox={`0 0 ${upiQrMatrix.length + QR_QUIET_ZONE * 2} ${upiQrMatrix.length + QR_QUIET_ZONE * 2}`}
                >
                  <Rect
                    x={0}
                    y={0}
                    width={upiQrMatrix.length + QR_QUIET_ZONE * 2}
                    height={upiQrMatrix.length + QR_QUIET_ZONE * 2}
                    fill="#FFFFFF"
                  />
                  {upiQrMatrix.map((row, rIdx) =>
                    row.map((cell, cIdx) => {
                      if (!cell) return null;
                      const finder = isFinderModule(rIdx, cIdx, upiQrMatrix.length);
                      return (
                        <Rect
                          key={`modal-${rIdx}-${cIdx}`}
                          x={cIdx + QR_QUIET_ZONE}
                          y={rIdx + QR_QUIET_ZONE}
                          width={1}
                          height={1}
                          rx={finder ? 0.12 : 0.2}
                          fill="#0F172A"
                        />
                      );
                    })
                  )}
                </Svg>
              </View>

              <Text style={{ fontSize: 22, fontWeight: '900', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 18 }}>
                {formatCurrency(totalPayable)}
              </Text>
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 4 }}>
                GPay · PhonePe · Paytm · BHIM
              </Text>
            </Animated.View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  studioStack: {
    marginTop: 18,
    paddingHorizontal: 16,
    gap: 16,
  },
  studioCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
  },
  selectHeroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  selectHeroIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectHeroTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  awaitingPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  awaitingPillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  selectHeroDesc: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 16.5,
    marginTop: 4,
  },
  stepsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 13,
    borderTopWidth: 1,
  },
  stepTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  stepIconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepKicker: {
    fontSize: 8.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 1,
  },
  browseDirectoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 12,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  browseDirectoryBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  selectedMemberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  selectedMemberIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  selectedNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedMemberName: {
    fontSize: 14.5,
    fontWeight: '900',
    flexShrink: 1,
  },
  selectedMemberMeta: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  clearMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  clearMemberBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  selectedStatusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  selectedStatusText: {
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 11,
    borderBottomWidth: 1,
    gap: 8,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  stepNumberBadge: {
    width: 21,
    height: 21,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 10.5,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  cardHeaderTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  monoChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  monoChipText: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  invoiceEmptyBox: {
    marginTop: 12,
    borderRadius: 13,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  invoiceEmptyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  invoiceEmptyTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  invoiceEmptyDesc: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 3,
    lineHeight: 16,
  },
  lineItemCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  lineItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lineItemNameInput: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '700',
  },
  lineDeleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineItemNumsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  lineNumLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  lineNumInput: {
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 9,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'right',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  lineTotalBox: {
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 9,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  lineTotalText: {
    fontSize: 12,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  invoiceActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  addCustomBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  addCustomBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  addPlanBtn: {
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addPlanBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  planCountChip: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  planCountChipText: {
    fontSize: 10,
    fontWeight: '900',
  },
  summaryStrip: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  discountEditLink: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  discountEditorBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 8,
  },
  discountModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  discountModeBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },
  discountModeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  discountInput: {
    flex: 1,
    height: 32,
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 9,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  summaryDivider: {
    height: 1,
    marginVertical: 2,
  },
  netPayableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  netPayableTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  netPayableSub: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  netPayableAmount: {
    fontSize: 20,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  surchargeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  surchargeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  paymentModesGrid: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 10,
    marginTop: 12,
  },
  paymentModeCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 11,
  },
  paymentModeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  paymentModeCheck: {
    width: 17,
    height: 17,
    borderRadius: 999,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentModeLabel: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  paymentModeDesc: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
  },
  settlementNoteBox: {
    marginTop: 12,
    borderRadius: 13,
    borderWidth: 1,
    padding: 13,
  },
  settlementNoteKicker: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#818CF8',
    letterSpacing: 0.9,
  },
  settlementNoteBody: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#CBD5E1',
    lineHeight: 16.5,
    marginTop: 4,
    marginBottom: 12,
  },
  settleCollectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#4F46E5',
    height: 42,
    borderRadius: 10,
  },
  settleCollectBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  planModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  planModalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  planModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    marginBottom: 10,
  },
  planModalTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  planSearchInput: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  planEmptyText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 12,
    fontWeight: '600',
  },
  planOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 10,
  },
  planOptionName: {
    fontSize: 13,
    fontWeight: '800',
  },
  planOptionMeta: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  planOptionPrice: {
    fontSize: 13.5,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  noPaymentOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(9, 13, 22, 0.84)',
    padding: 14,
    zIndex: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPaymentDashedBox: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  noPaymentIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  noPaymentTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  noPaymentSub: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  noPaymentBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  noPaymentBtnText: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '800',
  },
});

export default FinanceBillingStudio;

/**
 * GymDeck Owner Mobile - Finance Billing Studio Cards
 *
 * Mirrors the desktop CollectFees.jsx right-hand Billing Studio in a clean,
 * spacious, mobile-ergonomic layout:
 * 1. Select a Member to Begin (or Selected Member Summary)
 * 2. Fee Itemization & Invoice (with real local Gym Plans picker & discount strip)
 * 3. Payment Options & Settlement (2x2 payment mode rails & Collect action)
 */

import React, { useState, useMemo, useEffect } from 'react';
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
} from 'lucide-react-native';
import { Avatar } from './ui';
import { useLocalPlans } from '../hooks/useLocalPlans';
import { formatCurrency } from '../utils/currency';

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

type PaymentModeId = 'UPI' | 'Cash' | 'Card' | 'BankTransfer';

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
    desc: 'Instant Vector QR',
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
  {
    id: 'Card',
    label: 'Card / POS',
    desc: 'Terminal Swipe',
    note: 'Record debit or credit card POS swipe with terminal reference.',
    icon: CreditCard,
  },
  {
    id: 'BankTransfer',
    label: 'Bank IMPS',
    desc: 'NEFT / UTR Transfer',
    note: 'Direct bank-to-bank IMPS/NEFT settlement with UTR verification.',
    icon: Building2,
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
  const { plans = [] } = useLocalPlans({ activeOnly: true });

  const [invoiceItems, setInvoiceItems] = useState<InvoiceLineItem[]>([]);
  const [discountMode, setDiscountMode] = useState<'amount' | 'percent'>('amount');
  const [discountInput, setDiscountInput] = useState('');
  const [isDiscountOpen, setIsDiscountOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentModeId>('UPI');
  const [isPlanPickerOpen, setIsPlanPickerOpen] = useState(false);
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
        <View style={[styles.studioCard, cardSurface]}>
          <View style={styles.selectedMemberTopRow}>
            <View style={styles.selectedMemberIdentity}>
              <Avatar
                name={selectedMember.fullName}
                photoUrl={selectedMember.profilePhotoUrl}
                gender={selectedMember.gender}
                size="md"
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.selectedNameRow}>
                  <Text
                    style={[
                      styles.selectedMemberName,
                      { color: isDark ? '#F8FAFC' : '#0F172A' },
                    ]}
                    numberOfLines={1}
                  >
                    {selectedMember.fullName}
                  </Text>
                  {selectedMember.memberCode ? (
                    <View style={[styles.monoChip, subtleSurface]}>
                      <Text style={[styles.monoChipText, { color: isDark ? '#94A3B8' : '#475569' }]}>
                        {selectedMember.memberCode}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.selectedMemberMeta, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  {selectedMember.phone || 'No phone'} · {selectedMember.membershipStatus}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClearMember}
              style={[styles.clearMemberBtn, subtleSurface]}
              activeOpacity={0.75}
            >
              <X size={13} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
              <Text style={[styles.clearMemberBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.selectedStatusStrip,
              {
                backgroundColor: isDark ? 'rgba(225,29,72,0.12)' : '#FFF1F2',
                borderColor: isDark ? 'rgba(225,29,72,0.28)' : '#FECDD3',
              },
            ]}
          >
            <Calendar size={13} color={isDark ? '#FDA4AF' : '#BE123C'} strokeWidth={2.2} />
            <Text style={[styles.selectedStatusText, { color: isDark ? '#FDA4AF' : '#BE123C' }]}>
              {selectedMember.daysExpiredAgo != null
                ? `Expired ${selectedMember.daysExpiredAgo} days ago — ready for renewal & settlement`
                : 'Selected for renewal & fee settlement'}
            </Text>
          </View>
        </View>
      ) : (
        <View style={[styles.studioCard, cardSurface]}>
          <View style={styles.selectHeroRow}>
            <View
              style={[
                styles.selectHeroIconBox,
                {
                  backgroundColor: isDark ? 'rgba(99,102,241,0.16)' : '#EEF2FF',
                  borderColor: isDark ? 'rgba(99,102,241,0.3)' : '#E0E7FF',
                },
              ]}
            >
              <User size={22} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2} />
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.selectTitleRow}>
                <Text style={[styles.selectHeroTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                  Select a Member to Begin
                </Text>
                <View
                  style={[
                    styles.awaitingPill,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <Text style={[styles.awaitingPillText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    AWAITING SELECTION
                  </Text>
                </View>
              </View>
              <Text style={[styles.selectHeroDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                Choose an expired member from the directory above to review details, renew their plan, and collect outstanding dues.
              </Text>
            </View>
          </View>

          <View style={[styles.stepsGrid, { borderTopColor: isDark ? '#334155' : '#F1F5F9' }]}>
            {[
              { step: 'Step 1', label: 'Choose Member', icon: Users },
              { step: 'Step 2', label: 'Itemize Fees', icon: Layers },
              { step: 'Step 3', label: 'Collect Pay', icon: CreditCard },
            ].map((item) => {
              const IconComp = item.icon;
              return (
                <View key={item.step} style={[styles.stepTile, subtleSurface]}>
                  <View
                    style={[
                      styles.stepIconBox,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <IconComp size={13} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.stepKicker, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                      {item.step}
                    </Text>
                    <Text
                      style={[styles.stepLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {onBrowseDirectory && (
            <TouchableOpacity
              onPress={onBrowseDirectory}
              activeOpacity={0.82}
              style={[
                styles.browseDirectoryBtn,
                {
                  backgroundColor: isDark ? 'rgba(99,102,241,0.16)' : '#EEF2FF',
                  borderColor: isDark ? 'rgba(99,102,241,0.35)' : '#C7D2FE',
                },
              ]}
            >
              <Users size={14} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.3} />
              <Text style={[styles.browseDirectoryBtnText, { color: isDark ? '#C7D2FE' : '#4338CA' }]}>
                Browse Expired Members Directory
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      {/* ══════════════════════════════════════════════════════════
          CARD 2: FEE ITEMIZATION & INVOICE
          ══════════════════════════════════════════════════════════ */}
      {(activeCard === undefined || activeCard === 'invoice') && (
      <View style={[styles.studioCard, cardSurface]}>
        <View style={[styles.cardHeaderRow, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
          <View style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.stepNumberBadge,
                { backgroundColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF' },
              ]}
            >
              <Text style={[styles.stepNumberText, { color: isDark ? '#818CF8' : '#4338CA' }]}>1</Text>
            </View>
            <Text style={[styles.cardHeaderTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              FEE ITEMIZATION &amp; INVOICE
            </Text>
          </View>

          <View style={[styles.monoChip, subtleSurface]}>
            <Text style={[styles.monoChipText, { color: isDark ? '#94A3B8' : '#475569' }]}>
              {invoiceNumber}
            </Text>
          </View>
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
                      style={[
                        styles.lineDeleteBtn,
                        {
                          backgroundColor: isDark ? 'rgba(225,29,72,0.12)' : '#FFF1F2',
                          borderColor: isDark ? 'rgba(225,29,72,0.28)' : '#FECDD3',
                        },
                      ]}
                      activeOpacity={0.75}
                    >
                      <Trash2 size={14} color={isDark ? '#FDA4AF' : '#E11D48'} strokeWidth={2.2} />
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
                        value={String(item.price)}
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
                { id: Date.now(), name: 'Custom Gym Service / Add-on', qty: 1, price: 1000 },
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
            onPress={() => setIsPlanPickerOpen(true)}
            activeOpacity={0.8}
            style={[
              styles.addPlanBtn,
              {
                backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF',
                borderColor: isDark ? 'rgba(99,102,241,0.35)' : '#C7D2FE',
              },
            ]}
          >
            <Layers size={13} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.3} />
            <Text style={[styles.addPlanBtnText, { color: isDark ? '#C7D2FE' : '#4338CA' }]}>
              + Gym Plan
            </Text>
            <View
              style={[
                styles.planCountChip,
                { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' },
              ]}
            >
              <Text style={[styles.planCountChipText, { color: isDark ? '#818CF8' : '#4338CA' }]}>
                {plans.length}
              </Text>
            </View>
            <ChevronDown size={13} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.3} />
          </TouchableOpacity>
        </View>

        {/* Calculation Summary Strip */}
        <View style={[styles.summaryStrip, subtleSurface]}>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              Subtotal
            </Text>
            <Text style={[styles.summaryValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              {formatCurrency(subtotal)}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.summaryLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                Discount
              </Text>
              <TouchableOpacity
                onPress={() => setIsDiscountOpen((v) => !v)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
              >
                <Pencil size={10} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.4} />
                <Text style={[styles.discountEditLink, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
                  {discountValue > 0 ? 'Edit' : 'Add discount'}
                </Text>
              </TouchableOpacity>
            </View>
            <Text
              style={[
                styles.summaryValue,
                { color: discountValue > 0 ? '#10B981' : isDark ? '#64748B' : '#94A3B8' },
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
                  backgroundColor: isDark ? '#1E293B' : '#EEF2FF',
                  borderColor: isDark ? '#334155' : '#C7D2FE',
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
                        ? { backgroundColor: '#0F172A' }
                        : { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.discountModeText,
                        { color: discountMode === m ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569' },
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
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  style={[
                    styles.discountInput,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#CBD5E1',
                      color: isDark ? '#F8FAFC' : '#0F172A',
                    },
                  ]}
                />
              </View>
            </View>
          )}

          <View style={[styles.summaryDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />

          <View style={styles.netPayableRow}>
            <View>
              <Text style={[styles.netPayableTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                TOTAL NET PAYABLE
              </Text>
              <Text style={[styles.netPayableSub, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                Direct merchant credit
              </Text>
            </View>
            <Text style={[styles.netPayableAmount, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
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
      <View style={[styles.studioCard, cardSurface]}>
        <View style={[styles.cardHeaderRow, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
          <View style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.stepNumberBadge,
                { backgroundColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF' },
              ]}
            >
              <Text style={[styles.stepNumberText, { color: isDark ? '#818CF8' : '#4338CA' }]}>2</Text>
            </View>
            <Text style={[styles.cardHeaderTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              PAYMENT OPTIONS &amp; SETTLEMENT
            </Text>
          </View>

          <View
            style={[
              styles.surchargeBadge,
              {
                backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5',
                borderColor: isDark ? 'rgba(16,185,129,0.3)' : '#A7F3D0',
              },
            ]}
          >
            <ShieldCheck size={11} color="#059669" strokeWidth={2.4} />
            <Text style={styles.surchargeBadgeText}>0% Surcharge</Text>
          </View>
        </View>

        {/* 2x2 Payment Mode Grid */}
        <View style={styles.paymentModesGrid}>
          {PAYMENT_MODES.map((mode) => {
            const isSelected = paymentMethod === mode.id;
            const IconComp = mode.icon;
            return (
              <TouchableOpacity
                key={mode.id}
                onPress={() => setPaymentMethod(mode.id)}
                activeOpacity={0.82}
                style={[
                  styles.paymentModeCard,
                  isSelected
                    ? {
                        backgroundColor: isDark ? 'rgba(99,102,241,0.16)' : '#EEF2FF',
                        borderColor: '#4F46E5',
                      }
                    : {
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                ]}
              >
                <View style={styles.paymentModeTopRow}>
                  <IconComp
                    size={16}
                    color={isSelected ? (isDark ? '#818CF8' : '#4F46E5') : isDark ? '#64748B' : '#94A3B8'}
                    strokeWidth={2.3}
                  />
                  {isSelected && (
                    <View style={styles.paymentModeCheck}>
                      <Check size={10} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.paymentModeLabel,
                    { color: isSelected ? (isDark ? '#F8FAFC' : '#0F172A') : isDark ? '#CBD5E1' : '#334155' },
                  ]}
                >
                  {mode.label}
                </Text>
                <Text
                  style={[styles.paymentModeDesc, { color: isDark ? '#64748B' : '#94A3B8' }]}
                  numberOfLines={1}
                >
                  {mode.desc}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Selected Settlement Rail Summary */}
        <View
          style={[
            styles.settlementNoteBox,
            {
              backgroundColor: isDark ? '#0F172A' : '#0F172A',
              borderColor: isDark ? '#334155' : '#1E293B',
            },
          ]}
        >
          <Text style={styles.settlementNoteKicker}>
            {activePaymentMode.label.toUpperCase()} SETTLEMENT RAIL
          </Text>
          <Text style={styles.settlementNoteBody}>{activePaymentMode.note}</Text>

          <TouchableOpacity
            onPress={() => {
              if (!selectedMember) return;
              onCollectPayment({
                id: selectedMember.id,
                fullName: selectedMember.fullName,
                memberCode: selectedMember.memberCode,
              });
            }}
            disabled={!selectedMember}
            activeOpacity={0.85}
            style={[
              styles.settleCollectBtn,
              !selectedMember && { opacity: 0.48 },
            ]}
          >
            <CreditCard size={15} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={styles.settleCollectBtnText}>
              {selectedMember
                ? `Collect ${formatCurrency(totalPayable)} via ${activePaymentMode.label}`
                : 'Select an Expired Member to Collect'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      )}

      {/* Gym Plans Picker Modal */}
      {isPlanPickerOpen && (
        <Modal
          visible={isPlanPickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsPlanPickerOpen(false)}
        >
          <View style={styles.planModalBackdrop}>
            <TouchableWithoutFeedback onPress={() => setIsPlanPickerOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
            <View style={[styles.planModalCard, cardSurface]}>
              <View style={[styles.planModalHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                <Text style={[styles.planModalTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                  Select Gym Plan
                </Text>
                <TouchableOpacity onPress={() => setIsPlanPickerOpen(false)}>
                  <X size={18} color={isDark ? '#94A3B8' : '#64748B'} />
                </TouchableOpacity>
              </View>

              <TextInput
                value={planSearch}
                onChangeText={setPlanSearch}
                placeholder="Search plan by name or duration..."
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                style={[styles.planSearchInput, subtleSurface, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
              />

              <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                {filteredPlans.length === 0 ? (
                  <Text style={[styles.planEmptyText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    No active gym plans found.
                  </Text>
                ) : (
                  filteredPlans.map((p) => (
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
                      style={[
                        styles.planOptionRow,
                        { borderBottomColor: isDark ? '#334155' : '#F1F5F9' },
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
              </ScrollView>
            </View>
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
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  paymentModeCard: {
    width: '48.5%',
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
});

export default FinanceBillingStudio;

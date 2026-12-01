/**
 * GymDeck Owner Mobile - Monetary Collect Fees View
 *
 * Integrated into the Finance screen, matching the desktop Collect Fees (`frontend/CollectFees.jsx`)
 * capability matrix and the mobile design system of GymDeck (Blinkit style, InPlaceMembersView style).
 *
 * Capabilities:
 * - Search member directory (active, expired, defaulters)
 * - Select membership plan (fetched directly from local SQLite useLocalPlans) or custom fee
 * - Quick discount selector (Flat ₹ or %)
 * - 18% GST toggle
 * - Payment Rail selection: Cash Desk, UPI QR, Card / POS, Bank Transfer (with UTR)
 * - Immediate local-first commitment via LocalMutationService.recordPayment / renewMembership
 * - Generates official digital receipt on settlement
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import Svg, { Path, Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Banknote,
  Smartphone,
  CreditCard,
  Building2,
  CheckCircle2,
  Search,
  User,
  Tag,
  Receipt,
  Plus,
  Percent,
  X,
  AlertCircle,
  Clock,
  Layers,
  ArrowRight,
  ShieldCheck,
  Zap,
} from 'lucide-react-native';
import { useLocalMembers } from '../hooks/useLocalMembers';
import { useLocalPlans } from '../hooks/useLocalPlans';
import { LocalMutationService } from '../services/LocalMutationService';
import { OwnerBillingService } from '../services/api/ownerBillingService';
import { useAuthStore } from '../store/authStore';
import { formatCurrency } from '../utils/currency';
import { Avatar } from './ui/Avatar';
import { LedgerListWireframe } from './ui/LoadingSkeleton';
import { StatusBadge } from './StatusBadge';
import { ReceiptData } from '../types';

interface MonetaryCollectFeesViewProps {
  isDark: boolean;
  preSelectedMemberId?: string | null;
  onPaymentSuccess?: (receipt: ReceiptData) => void;
  onCancel?: () => void;
}

const PAYMENT_RAILS = [
  { id: 'CASH', label: 'Cash Desk', sub: 'Instant front register', icon: Banknote, color: '#10B981' },
  { id: 'UPI', label: 'UPI / QR', sub: 'GPay, PhonePe, Paytm', icon: Smartphone, color: '#6366F1' },
  { id: 'CARD', label: 'Card / POS', sub: 'Swipe & chip terminal', icon: CreditCard, color: '#F59E0B' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', sub: 'IMPS / NEFT / UTR', icon: Building2, color: '#0EA5E9' },
] as const;

export const MonetaryCollectFeesView: React.FC<MonetaryCollectFeesViewProps> = ({
  isDark,
  preSelectedMemberId,
  onPaymentSuccess,
  onCancel,
}) => {
  const user = useAuthStore((s) => s.user);
  const gymId = user?.gymId;

  // Local data hooks
  const { members, isLoading: membersLoading } = useLocalMembers();
  const { plans, isLoading: plansLoading } = useLocalPlans({ activeOnly: true });

  // Member selection state
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMember, setSelectedMember] = useState<any | null>(null);

  // Fee configuration
  const [feeType, setFeeType] = useState<'PLAN' | 'CUSTOM'>('PLAN');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [customDescription, setCustomDescription] = useState('Gym Facility Fee');

  // Discount & Taxes
  const [discountType, setDiscountType] = useState<'FLAT' | 'PERCENT'>('FLAT');
  const [discountValue, setDiscountValue] = useState('');
  const [applyGst, setApplyGst] = useState(false);

  // Payment rail & details
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'>('CASH');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Set initial member if passed
  useEffect(() => {
    if (preSelectedMemberId && members.length > 0) {
      const match = members.find((m) => m.id === preSelectedMemberId);
      if (match) setSelectedMember(match);
    }
  }, [preSelectedMemberId, members]);

  // Set default plan if available
  useEffect(() => {
    if (plans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans, selectedPlanId]);

  // Filtered members for selector
  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return members.slice(0, 5);
    const q = memberSearch.toLowerCase();
    return members
      .filter((m) => m.fullName.toLowerCase().includes(q) || m.memberCode.toLowerCase().includes(q) || (m.phone && m.phone.includes(q)))
      .slice(0, 6);
  }, [members, memberSearch]);

  // Selected plan details
  const selectedPlan = useMemo(() => {
    return plans.find((p) => p.id === selectedPlanId);
  }, [plans, selectedPlanId]);

  // Calculation Breakdown
  const calculations = useMemo(() => {
    let base = 0;
    if (feeType === 'PLAN' && selectedPlan) {
      base = parseFloat(selectedPlan.price) || 0;
    } else {
      base = parseFloat(customAmount) || 0;
    }

    const discNum = parseFloat(discountValue) || 0;
    let discountAmount = 0;
    if (discNum > 0) {
      if (discountType === 'FLAT') {
        discountAmount = Math.min(discNum, base);
      } else {
        discountAmount = Math.round((base * Math.min(discNum, 100)) / 100);
      }
    }

    const taxable = Math.max(0, base - discountAmount);
    const gstAmount = applyGst ? Math.round(taxable * 0.18) : 0;
    const finalPayable = Math.max(0, taxable + gstAmount);

    return {
      base,
      discountAmount,
      taxable,
      gstAmount,
      finalPayable,
    };
  }, [feeType, selectedPlan, customAmount, discountType, discountValue, applyGst]);

  // Handle Form Submission
  const handleCollectPayment = async () => {
    if (!selectedMember) {
      Alert.alert('Member Required', 'Please select a member to collect fees from.');
      return;
    }
    if (calculations.finalPayable <= 0) {
      Alert.alert('Invalid Amount', 'The payable amount must be greater than ₹0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const amountPaise = Math.round(calculations.finalPayable * 100);
      const receiptNo = `RCP-${Date.now().toString().slice(-6)}`;
      let paymentRecord: any = null;

      // Check if plan renewal vs generic payment
      if (feeType === 'PLAN' && selectedPlanId) {
        const renewalRes = await LocalMutationService.getInstance().renewMembership({
          memberId: selectedMember.id,
          planId: selectedPlanId,
          paymentAmount: calculations.finalPayable,
          paymentMethod,
          notes: notes || `${selectedPlan?.planName} Renewal`,
          gymId,
        });
        paymentRecord = renewalRes.payment;
      } else {
        paymentRecord = await LocalMutationService.getInstance().recordPayment({
          gymId,
          memberId: selectedMember.id,
          amountMinorUnits: amountPaise,
          paymentMethod,
          transactionReference: referenceNumber || null,
          receiptNumber: receiptNo,
          notes: notes || customDescription,
        });
      }

      // Construct Receipt Data
      const receipt: ReceiptData = {
        receiptNumber: paymentRecord?.receipt_number || receiptNo,
        issuedAt: new Date().toISOString(),
        gym: {
          name: user?.gymName || 'GymDeck Fitness Hub',
          code: gymId?.slice(0, 8).toUpperCase() || 'GD-001',
        },
        member: {
          id: selectedMember.id,
          fullName: selectedMember.fullName,
          memberCode: selectedMember.memberCode,
          phone: selectedMember.phone || '',
          email: selectedMember.email || null,
        },
        payment: {
          id: paymentRecord?.id || `pay_${Date.now()}`,
          amount: calculations.finalPayable.toString(),
          paymentMethod,
          status: 'COMPLETED',
          type: 'PAYMENT',
          paidAt: new Date().toISOString(),
          transactionReference: referenceNumber || null,
        },
        membership:
          feeType === 'PLAN' && selectedPlan
            ? {
                planName: selectedPlan.planName,
                durationDays: selectedPlan.durationDays,
                startDate: new Date().toISOString(),
                endDate: new Date(Date.now() + selectedPlan.durationDays * 86400000).toISOString(),
              }
            : null,
        notes: notes || null,
      };

      Alert.alert('Payment Recorded ✓', `Collected ${formatCurrency(calculations.finalPayable)} successfully.`);
      if (onPaymentSuccess) {
        onPaymentSuccess(receipt);
      }
    } catch (err: any) {
      Alert.alert('Transaction Failed', err?.message || 'Failed to record payment in local ledger.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }]}>
      {/* ── Subheader Banner ── */}
      <View style={[styles.headerBanner, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
        <View style={styles.headerTitleRow}>
          <View style={[styles.badgeIconBox, { backgroundColor: isDark ? '#0284C7' : '#E0F2FE' }]}>
            <Banknote size={18} color={isDark ? '#FFFFFF' : '#0284C7'} strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.headerTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>Fee Collection Desk</Text>
            <Text style={[styles.headerSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Instant offline-first receipting and settlement</Text>
          </View>
          {onCancel && (
            <TouchableOpacity onPress={onCancel} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={18} color={isDark ? '#94A3B8' : '#64748B'} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── 1. Member Selector Card ── */}
        <View style={[styles.card, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <Text style={[styles.cardSectionLabel, { color: isDark ? '#38BDF8' : '#0284C7' }]}>1. MEMBER RECIPIENT</Text>

          {selectedMember ? (
            <View style={[styles.selectedMemberBox, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
              <Avatar name={selectedMember.fullName} photoUrl={selectedMember.profilePhotoUrl} size="md" />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.memberNameText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{selectedMember.fullName}</Text>
                <Text style={[styles.memberMetaText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  {selectedMember.memberCode} · {selectedMember.phone || 'No phone'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedMember(null)}
                style={[styles.changeMemberBtn, { borderColor: isDark ? '#475569' : '#CBD5E1' }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.changeMemberText, { color: isDark ? '#38BDF8' : '#0284C7' }]}>Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <View style={[styles.searchBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                <Search size={16} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2} />
                <TextInput
                  value={memberSearch}
                  onChangeText={setMemberSearch}
                  placeholder="Search member by name, code or phone..."
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  style={[styles.searchInput, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
                />
                {memberSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setMemberSearch('')}>
                    <X size={15} color={isDark ? '#64748B' : '#94A3B8'} />
                  </TouchableOpacity>
                )}
              </View>

              {membersLoading ? (
                <LedgerListWireframe isDark={isDark} count={3} />
              ) : (
                <View style={{ gap: 6 }}>
                  {filteredMembers.map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={[styles.memberOptionRow, { borderColor: isDark ? '#334155' : '#F1F5F9' }]}
                      onPress={() => {
                        setSelectedMember(m);
                        setMemberSearch('');
                      }}
                      activeOpacity={0.7}
                    >
                      <Avatar name={m.fullName} photoUrl={m.profilePhotoUrl} size="sm" />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.optionMemberName, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{m.fullName}</Text>
                        <Text style={[styles.optionMemberCode, { color: isDark ? '#94A3B8' : '#64748B' }]}>{m.memberCode}</Text>
                      </View>
                      <StatusBadge status={m.membershipStatus} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        {/* ── 2. Membership Plan / Fee Item Card ── */}
        <View style={[styles.card, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <View style={styles.cardHeaderFlex}>
            <Text style={[styles.cardSectionLabel, { color: isDark ? '#38BDF8' : '#0284C7' }]}>2. SELECT FEE ITEM</Text>
            <View style={styles.feeTypeSwitch}>
              <TouchableOpacity
                style={[styles.feeTypeBtn, feeType === 'PLAN' && (isDark ? styles.feeTypeActiveDark : styles.feeTypeActiveLight)]}
                onPress={() => setFeeType('PLAN')}
              >
                <Text style={[styles.feeTypeText, feeType === 'PLAN' && styles.feeTypeTextActive]}>Gym Plan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.feeTypeBtn, feeType === 'CUSTOM' && (isDark ? styles.feeTypeActiveDark : styles.feeTypeActiveLight)]}
                onPress={() => setFeeType('CUSTOM')}
              >
                <Text style={[styles.feeTypeText, feeType === 'CUSTOM' && styles.feeTypeTextActive]}>Custom Fee</Text>
              </TouchableOpacity>
            </View>
          </View>

          {feeType === 'PLAN' ? (
            plansLoading ? (
              <ActivityIndicator size="small" color="#0284C7" style={{ marginVertical: 12 }} />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.plansScroll}>
                {plans.map((p) => {
                  const isSelected = selectedPlanId === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.planCard,
                        {
                          backgroundColor: isDark ? (isSelected ? '#0369A1' : '#0F172A') : (isSelected ? '#0284C7' : '#F8FAFC'),
                          borderColor: isSelected ? '#0284C7' : (isDark ? '#334155' : '#E2E8F0'),
                        },
                      ]}
                      onPress={() => setSelectedPlanId(p.id)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.planCardName, { color: isSelected ? '#FFFFFF' : (isDark ? '#F8FAFC' : '#0F172A') }]} numberOfLines={1}>
                        {p.planName}
                      </Text>
                      <Text style={[styles.planCardPrice, { color: isSelected ? '#FACC15' : (isDark ? '#38BDF8' : '#0284C7') }]}>
                        {formatCurrency(parseFloat(p.price) || 0)}
                      </Text>
                      <Text style={[styles.planCardDuration, { color: isSelected ? 'rgba(255,255,255,0.8)' : (isDark ? '#94A3B8' : '#64748B') }]}>
                        {p.durationDays} Days Duration
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )
          ) : (
            <View style={{ gap: 10 }}>
              <View style={[styles.inputGroup, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
                <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Fee Item Description</Text>
                <TextInput
                  value={customDescription}
                  onChangeText={setCustomDescription}
                  placeholder="e.g. Locker Rent, PT Session, Day Pass"
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  style={[styles.textInput, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
                />
              </View>
              <View style={[styles.inputGroup, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
                <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Base Amount (₹)</Text>
                <TextInput
                  value={customAmount}
                  onChangeText={setCustomAmount}
                  placeholder="0.00"
                  keyboardType="numeric"
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  style={[styles.textInput, { color: isDark ? '#F8FAFC' : '#0F172A', fontSize: 18, fontWeight: '800' }]}
                />
              </View>
            </View>
          )}
        </View>

        {/* ── 3. Discount & Tax Breakdown ── */}
        <View style={[styles.card, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <Text style={[styles.cardSectionLabel, { color: isDark ? '#38BDF8' : '#0284C7' }]}>3. DISCOUNTS & TAX</Text>

          <View style={styles.discountRow}>
            <View style={[styles.discountInputBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
              <Tag size={15} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2} />
              <TextInput
                value={discountValue}
                onChangeText={setDiscountValue}
                placeholder={discountType === 'FLAT' ? 'Flat ₹ Discount' : '% Percentage Off'}
                keyboardType="numeric"
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                style={[styles.discountInput, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
              />
            </View>

            <View style={styles.discountToggleGroup}>
              <TouchableOpacity
                style={[styles.discToggleBtn, discountType === 'FLAT' && styles.discToggleActive]}
                onPress={() => setDiscountType('FLAT')}
              >
                <Text style={[styles.discToggleText, discountType === 'FLAT' && styles.discToggleTextActive]}>₹ Flat</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.discToggleBtn, discountType === 'PERCENT' && styles.discToggleActive]}
                onPress={() => setDiscountType('PERCENT')}
              >
                <Text style={[styles.discToggleText, discountType === 'PERCENT' && styles.discToggleTextActive]}>% Off</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 18% GST Switch */}
          <TouchableOpacity
            style={[styles.gstToggleRow, { borderColor: isDark ? '#334155' : '#F1F5F9' }]}
            onPress={() => setApplyGst(!applyGst)}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.gstToggleLabel, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>Add 18% GST</Text>
              <Text style={[styles.gstToggleSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>Generates GST tax invoice receipt</Text>
            </View>
            <View
              style={[
                styles.checkboxBox,
                applyGst && { backgroundColor: '#0284C7', borderColor: '#0284C7' },
                { borderColor: isDark ? '#475569' : '#CBD5E1' },
              ]}
            >
              {applyGst && <CheckCircle2 size={15} color="#FFFFFF" strokeWidth={2.6} />}
            </View>
          </TouchableOpacity>
        </View>

        {/* ── 4. Payment Rail Selection ── */}
        <View style={[styles.card, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <Text style={[styles.cardSectionLabel, { color: isDark ? '#38BDF8' : '#0284C7' }]}>4. PAYMENT RAIL</Text>

          <View style={styles.railsGrid}>
            {PAYMENT_RAILS.map((rail) => {
              const isSelected = paymentMethod === rail.id;
              const IconComp = rail.icon;
              return (
                <TouchableOpacity
                  key={rail.id}
                  style={[
                    styles.railOptionCard,
                    {
                      backgroundColor: isDark ? (isSelected ? 'rgba(2,132,199,0.2)' : '#0F172A') : (isSelected ? '#F0F9FF' : '#F8FAFC'),
                      borderColor: isSelected ? '#0284C7' : (isDark ? '#334155' : '#E2E8F0'),
                    },
                  ]}
                  onPress={() => setPaymentMethod(rail.id as any)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.railIconCircle, { backgroundColor: `${rail.color}20` }]}>
                    <IconComp size={18} color={rail.color} strokeWidth={2.4} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.railLabel, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{rail.label}</Text>
                    <Text style={[styles.railSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>{rail.sub}</Text>
                  </View>
                  {isSelected && <CheckCircle2 size={16} color="#0284C7" strokeWidth={2.5} />}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Reference Number / UTR for online/bank transactions */}
          {(paymentMethod === 'UPI' || paymentMethod === 'BANK_TRANSFER' || paymentMethod === 'CARD') && (
            <View style={[styles.inputGroup, { marginTop: 12, backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
              <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                {paymentMethod === 'UPI' ? 'UPI UTR / Reference ID' : paymentMethod === 'CARD' ? 'POS Slip / Transaction Ref' : 'Bank UTR / IMPS Number'}
              </Text>
              <TextInput
                value={referenceNumber}
                onChangeText={setReferenceNumber}
                placeholder="e.g. 403819284729"
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                style={[styles.textInput, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
              />
            </View>
          )}
        </View>

        {/* ── 5. Monetary Invoice Summary Card ── */}
        <View style={[styles.invoiceSummaryCard, { backgroundColor: isDark ? '#080E14' : '#FFFFFF', borderColor: isDark ? '#334155' : '#CBD5E1' }]}>
          <Text style={styles.invoiceHeaderTitle}>PAYMENT SETTLEMENT BREAKDOWN</Text>

          <View style={styles.invoiceRow}>
            <Text style={[styles.invoiceLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Base Price</Text>
            <Text style={[styles.invoiceValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              {formatCurrency(calculations.base)}
            </Text>
          </View>

          {calculations.discountAmount > 0 && (
            <View style={styles.invoiceRow}>
              <Text style={[styles.invoiceLabel, { color: '#10B981' }]}>
                Discount ({discountType === 'PERCENT' ? `${discountValue}%` : 'Flat'})
              </Text>
              <Text style={[styles.invoiceValue, { color: '#10B981' }]}>
                -{formatCurrency(calculations.discountAmount)}
              </Text>
            </View>
          )}

          {calculations.gstAmount > 0 && (
            <View style={styles.invoiceRow}>
              <Text style={[styles.invoiceLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>GST (18%)</Text>
              <Text style={[styles.invoiceValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                +{formatCurrency(calculations.gstAmount)}
              </Text>
            </View>
          )}

          <View style={[styles.invoiceTotalDivider, { borderTopColor: isDark ? '#334155' : '#E2E8F0' }]} />

          <View style={styles.invoiceRow}>
            <View>
              <Text style={[styles.totalLabel, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>Total Payable</Text>
              <Text style={[styles.totalSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>via {paymentMethod}</Text>
            </View>
            <Text style={[styles.totalAmount, { color: isDark ? '#34D399' : '#059669' }]}>
              {formatCurrency(calculations.finalPayable)}
            </Text>
          </View>

          {/* Settle & Commit CTA Button */}
          <TouchableOpacity
            style={[
              styles.settleBtn,
              (!selectedMember || calculations.finalPayable <= 0 || isSubmitting) && styles.settleBtnDisabled,
            ]}
            onPress={handleCollectPayment}
            disabled={!selectedMember || calculations.finalPayable <= 0 || isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <ShieldCheck size={18} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.settleBtnText}>Confirm & Issue Receipt</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 48,
  },
  headerBanner: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  cardHeaderFlex: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardSectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  selectedMemberBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  memberNameText: {
    fontSize: 14,
    fontWeight: '800',
  },
  memberMetaText: {
    fontSize: 12,
    marginTop: 2,
  },
  changeMemberBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  changeMemberText: {
    fontSize: 12,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  memberOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  optionMemberName: {
    fontSize: 13,
    fontWeight: '700',
  },
  optionMemberCode: {
    fontSize: 11,
    marginTop: 1,
  },
  feeTypeSwitch: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 8,
    padding: 2,
  },
  feeTypeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  feeTypeActiveLight: {
    backgroundColor: '#FFFFFF',
  },
  feeTypeActiveDark: {
    backgroundColor: '#334155',
  },
  feeTypeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  feeTypeTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  plansScroll: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
  },
  planCard: {
    width: 140,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  planCardName: {
    fontSize: 13,
    fontWeight: '800',
  },
  planCardPrice: {
    fontSize: 16,
    fontWeight: '900',
    marginVertical: 4,
  },
  planCardDuration: {
    fontSize: 11,
  },
  inputGroup: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  textInput: {
    fontSize: 14,
    marginTop: 2,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  discountInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 40,
  },
  discountInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 13,
    fontWeight: '600',
  },
  discountToggleGroup: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 8,
    padding: 2,
  },
  discToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
  },
  discToggleActive: {
    backgroundColor: '#0284C7',
  },
  discToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  discToggleTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  gstToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    marginTop: 10,
    borderTopWidth: 1,
  },
  gstToggleLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  gstToggleSub: {
    fontSize: 11,
    marginTop: 1,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railsGrid: {
    gap: 8,
  },
  railOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  railIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  railSub: {
    fontSize: 11,
    marginTop: 1,
  },
  invoiceSummaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  invoiceHeaderTitle: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: '#64748B',
    marginBottom: 4,
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  invoiceValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  invoiceTotalDivider: {
    borderTopWidth: 1,
    marginVertical: 4,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '900',
  },
  totalSub: {
    fontSize: 11,
    marginTop: 1,
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: '900',
  },
  settleBtn: {
    backgroundColor: '#059669',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
    marginTop: 10,
  },
  settleBtnDisabled: {
    opacity: 0.5,
  },
  settleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});

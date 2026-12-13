/**
 * GymDeck Owner Mobile - Finance Pay Fees & Outgoing Payouts Studio
 *
 * Clean, executive payout & expense recording view shown when the
 * "Pay Fees" tab is active on the Finance screen.
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  useWindowDimensions,
  LayoutAnimation,
  ScrollView,
  Modal,
  Animated,
  TouchableWithoutFeedback,
  Easing,
  Share,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import * as FileSystem from 'expo-file-system/legacy';
import {
  Users,
  Dumbbell,
  QrCode,
  Banknote,
  CheckCircle2,
  ArrowUpRight,
  ChevronDown,
  Check,
  Calendar,
  X,
  Download,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { useLocalTrainers } from '../hooks/useLocalTrainers';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../utils/qrMatrix';
import { formatCurrency } from '../utils/currency';

const trainerMetaStorage = new MMKV({ id: 'gymdeck-trainer-meta' });
const staffStorage = new MMKV({ id: 'gymdeck_staff_storage' });
const STAFF_STORAGE_KEY = 'gymdeck_staff_roster';
const LEGACY_MOCK_STAFF_IDS = new Set(['st-01', 'st-02', 'st-03', 'st-04']);

interface TrainerPayrollMeta {
  monthlySalary: number | null;
  payoutDay: string | null;
  ptCommissionPct: string | null;
  customAllowanceLabel: string | null;
  customAllowanceAmount: number | null;
  payrollNotes: string | null;
  upiId: string | null;
}

function readTrainerPayrollMeta(
  trainerId: string,
  phone?: string,
  bio?: string | null,
  fullName?: string | null,
): TrainerPayrollMeta {
  const cleanPhone = (phone || '').replace(/[^0-9+]/g, '');
  const phone10 = cleanPhone.replace(/\D/g, '').slice(-10);
  const nameKey = (fullName || '').trim().toLowerCase();
  let parsedUpiFromBio: string | null = null;
  if (bio) {
    const upiMatch = bio.split('•').map((s) => s.trim()).find((p) => p.toLowerCase().startsWith('upi:'));
    if (upiMatch) parsedUpiFromBio = upiMatch.slice(4).trim() || null;
  }
  try {
    const raw =
      (trainerId ? trainerMetaStorage.getString(`coach_meta_${trainerId}`) : undefined) ||
      (cleanPhone ? trainerMetaStorage.getString(`coach_meta_${cleanPhone}`) : undefined) ||
      (phone10 ? trainerMetaStorage.getString(`coach_meta_${phone10}`) : undefined) ||
      (nameKey ? trainerMetaStorage.getString(`coach_meta_name_${nameKey}`) : undefined);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        monthlySalary: parsed?.monthlySalary != null ? Number(parsed.monthlySalary) : null,
        payoutDay: parsed?.payoutDay || null,
        ptCommissionPct: parsed?.ptCommissionPct || null,
        customAllowanceLabel: parsed?.customAllowanceLabel || null,
        customAllowanceAmount: parsed?.customAllowanceAmount != null ? Number(parsed.customAllowanceAmount) : null,
        payrollNotes: parsed?.payrollNotes || null,
        upiId: parsed?.upiId || parsedUpiFromBio,
      };
    }
  } catch {
    // ignore
  }
  return {
    monthlySalary: null,
    payoutDay: null,
    ptCommissionPct: null,
    customAllowanceLabel: null,
    customAllowanceAmount: null,
    payrollNotes: null,
    upiId: parsedUpiFromBio,
  };
}

export type PayoutCategoryId = 'trainer' | 'staff';
export type PayoutRailId = 'UPI' | 'CASH';

const PAYOUT_CATEGORIES: {
  id: PayoutCategoryId;
  label: string;
  desc: string;
  icon: typeof Dumbbell;
}[] = [
  { id: 'trainer', label: 'Trainer Payout', desc: 'PT & session share', icon: Dumbbell },
  { id: 'staff', label: 'Staff Salary', desc: 'Front-desk & ops', icon: Users },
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
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { trainers = [] } = useLocalTrainers();

  const staffRoster = useMemo(() => {
    try {
      const raw = staffStorage.getString(STAFF_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((s) => s && !LEGACY_MOCK_STAFF_IDS.has(s.id));
        }
      }
    } catch {
      // ignore
    }
    return [] as { id: string; fullName: string; roleLabel: string; monthlySalary?: number }[];
  }, []);

  const [category, setCategory] = useState<PayoutCategoryId>('trainer');
  const [payoutStep, setPayoutStep] = useState<0 | 1 | 2>(0);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>('');
  const [isRecipientDropdownOpen, setIsRecipientDropdownOpen] = useState(false);
  const [payeeName, setPayeeName] = useState('');
  const [baseSalaryInput, setBaseSalaryInput] = useState('');
  const [bonusInput, setBonusInput] = useState('');
  const [deductionInput, setDeductionInput] = useState('');
  const [bonusLabel, setBonusLabel] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [selectedPayrollMeta, setSelectedPayrollMeta] = useState<TrainerPayrollMeta | null>(null);
  const [rail, setRail] = useState<PayoutRailId>('UPI');
  const [isUpiQrModalOpen, setIsUpiQrModalOpen] = useState(false);
  const upiModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const upiModalTranslateY = useRef(new Animated.Value(750)).current;

  useEffect(() => {
    if (isUpiQrModalOpen) {
      const startOffset = Math.max(windowHeight, 750);
      upiModalBackdropAnim.setValue(0);
      upiModalTranslateY.setValue(startOffset);
      Animated.parallel([
        Animated.timing(upiModalBackdropAnim, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(upiModalTranslateY, {
          toValue: 0,
          damping: 24,
          stiffness: 250,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isUpiQrModalOpen]);

  const openUpiQrModal = () => {
    const startOffset = Math.max(windowHeight, 750);
    upiModalBackdropAnim.setValue(0);
    upiModalTranslateY.setValue(startOffset);
    setIsUpiQrModalOpen(true);
  };

  const closeUpiQrModal = () => {
    const endOffset = Math.max(windowHeight, 750);
    Animated.parallel([
      Animated.timing(upiModalBackdropAnim, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(upiModalTranslateY, {
        toValue: endOffset,
        duration: 230,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => setIsUpiQrModalOpen(false));
  };

  const handleDownloadUpiQr = async (upiId: string, upiLink: string, qrMatrix: (boolean | 0 | 1)[][]) => {
    try {
      const size = qrMatrix.length + QR_QUIET_ZONE * 2;
      const rects = qrMatrix
        .map((row, r) =>
          row
            .map((cell, c) =>
              cell
                ? `<rect x="${c + QR_QUIET_ZONE}" y="${r + QR_QUIET_ZONE}" width="1" height="1" fill="#000000"/>`
                : '',
            )
            .join(''),
        )
        .join('');
      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="512" height="512"><rect width="${size}" height="${size}" fill="#FFFFFF"/>${rects}</svg>`;
      const baseDir = (FileSystem as any).cacheDirectory || (FileSystem as any).documentDirectory || '';
      const fileUri = `${baseDir}upi-qr-${upiId.replace(/[^a-zA-Z0-9]/g, '_')}.svg`;
      await FileSystem.writeAsStringAsync(fileUri, svgContent);
      await Share.share({
        url: fileUri,
        message: `Pay ${payeeName || 'Trainer'} (${formatCurrency(parsedAmount)}) via UPI: ${upiId}\n${upiLink}`,
        title: `${payeeName || 'Trainer'} UPI QR`,
      });
    } catch {
      Share.share({
        message: `Pay ${payeeName || 'Trainer'} (${formatCurrency(parsedAmount)}) via UPI: ${upiId}\n${upiLink}`,
        title: `${payeeName || 'Trainer'} UPI QR`,
      }).catch(() => {});
    }
  };
  const [lastRecorded, setLastRecorded] = useState<{
    payee: string;
    amount: number;
    categoryLabel: string;
    railLabel: string;
  } | null>(null);

  const parsedBase = Math.max(0, Number(baseSalaryInput.replace(/[^0-9.]/g, '')) || 0);
  const parsedBonus = Math.max(0, Number(bonusInput.replace(/[^0-9.]/g, '')) || 0);
  const parsedDeduction = Math.max(0, Number(deductionInput.replace(/[^0-9.]/g, '')) || 0);
  const parsedAmount = Math.max(0, parsedBase + parsedBonus - parsedDeduction);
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

  const animateDropdown = () => {
    LayoutAnimation.configureNext({
      duration: 160,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
      delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    });
  };

  const handleSelectCategory = (nextCat: PayoutCategoryId) => {
    if (nextCat === category) return;
    animateDropdown();
    setCategory(nextCat);
    setPayoutStep(0);
    setSelectedRecipientId('');
    setIsRecipientDropdownOpen(false);
    setPayeeName('');
    setBaseSalaryInput('');
    setBonusInput('');
    setDeductionInput('');
    setBonusLabel('');
    setReferenceNote('');
    setSelectedPayrollMeta(null);
  };

  const handleSelectTrainer = (tr: any) => {
    animateDropdown();
    const meta = readTrainerPayrollMeta(tr.id, tr.phone, tr.bio, tr.fullName);
    setSelectedRecipientId(tr.id);
    setPayeeName(tr.fullName || '');
    setBaseSalaryInput(meta.monthlySalary ? String(meta.monthlySalary) : '');
    setBonusInput(meta.customAllowanceAmount ? String(meta.customAllowanceAmount) : '');
    setBonusLabel(meta.customAllowanceLabel || '');
    setDeductionInput('');
    setReferenceNote(meta.payoutDay ? `Monthly Payout (${meta.payoutDay})` : 'Monthly Trainer Payout');
    setSelectedPayrollMeta(meta);
    setIsRecipientDropdownOpen(false);
  };

  const handleSelectStaff = (st: any) => {
    animateDropdown();
    setSelectedRecipientId(st.id);
    setPayeeName(st.fullName || '');
    setBaseSalaryInput(st.monthlySalary ? String(st.monthlySalary) : '');
    setBonusInput('');
    setBonusLabel('');
    setDeductionInput('');
    setReferenceNote(`Monthly Salary · ${st.roleLabel || 'Staff'}`);
    setSelectedPayrollMeta(null);
    setIsRecipientDropdownOpen(false);
  };

  const handleAddQuickBonus = (delta: number) => {
    const next = parsedBonus + delta;
    setBonusInput(String(next));
  };

  const handleRecordPayout = () => {
    if (!payeeName.trim()) {
      Alert.alert('Payee Required', `Please select or enter the ${category === 'trainer' ? 'trainer' : 'staff'} name.`);
      setPayoutStep(0);
      return;
    }
    if (parsedAmount <= 0) {
      Alert.alert('Valid Amount Required', 'Net payout amount must be greater than ₹0.');
      setPayoutStep(1);
      return;
    }

    setLastRecorded({
      payee: payeeName.trim(),
      amount: parsedAmount,
      categoryLabel: selectedCategoryObj.label,
      railLabel: selectedRailObj.label,
    });
    setPayoutStep(0);
    setSelectedRecipientId('');
    setPayeeName('');
    setBaseSalaryInput('');
    setBonusInput('');
    setDeductionInput('');
    setBonusLabel('');
    setReferenceNote('');
    setSelectedPayrollMeta(null);
  };

  return (
    <View style={styles.container}>
      {/* 1. Payout Category Section (Collection Workflow Framed Notch Design) */}
      <View
        style={[
          styles.workflowFramedOuter,
          { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' },
        ]}
      >
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 3 }]}>
          <Svg width={Math.max(windowWidth - 32, 280)} height={80}>
            <Defs>
              <LinearGradient id="payoutFrameBorderGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0%"
                  stopColor={isDark ? '#60A5FA' : '#94A3B8'}
                  stopOpacity="0.95"
                />
                <Stop
                  offset="40%"
                  stopColor={isDark ? '#334155' : '#CBD5E1'}
                  stopOpacity="0.72"
                />
                <Stop
                  offset="78%"
                  stopColor={isDark ? '#334155' : '#CBD5E1'}
                  stopOpacity="0.20"
                />
                <Stop
                  offset="100%"
                  stopColor={isDark ? '#334155' : '#CBD5E1'}
                  stopOpacity="0"
                />
              </LinearGradient>
            </Defs>
            <Path
              d={(() => {
                const w = Math.max(windowWidth - 32, 280);
                const h = 80;
                const p = 0.75;
                const x0 = p;
                const y0 = p;
                const x1 = w - p;
                const y1 = h - p;
                const r = 23;
                const cx = w / 2;
                const dipY = 19;
                const notchLeft = cx - 98;
                const notchRight = cx + 98;
                const flatLeft = cx - 72;
                const flatRight = cx + 72;
                const cpLeft = cx - 84;
                const cpRight = cx + 84;
                return [
                  `M ${x0},${y0 + r}`,
                  `A ${r},${r} 0 0 1 ${x0 + r},${y0}`,
                  `L ${notchLeft},${y0}`,
                  `C ${cpLeft},${y0} ${cpLeft},${dipY} ${flatLeft},${dipY}`,
                  `L ${flatRight},${dipY}`,
                  `C ${cpRight},${dipY} ${cpRight},${y0} ${notchRight},${y0}`,
                  `L ${x1 - r},${y0}`,
                  `A ${r},${r} 0 0 1 ${x1},${y0 + r}`,
                  `L ${x1},${y1 - r}`,
                  `A ${r},${r} 0 0 1 ${x1 - r},${y1}`,
                  `L ${x0 + r},${y1}`,
                  `A ${r},${r} 0 0 1 ${x0},${y1 - r}`,
                  'Z',
                ].join(' ');
              })()}
              stroke="url(#payoutFrameBorderGrad)"
              strokeWidth={1.3}
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </View>

        <View pointerEvents="none" style={styles.workflowNotchLabelWrap}>
          <Text
            style={[
              styles.workflowNotchLabel,
              { color: isDark ? '#93C5FD' : '#334155' },
            ]}
            numberOfLines={1}
          >
            PAYOUT CATEGORY
          </Text>
        </View>

        <View style={styles.categorySegmentedWrap}>
          {(() => {
            const w = Math.max(windowWidth - 52, 260);
            const h = 48;
            const r = 16;
            const cx = w / 2;
            const dipY = 11;
            const notchLeft = cx - 90;
            const notchRight = cx + 90;
            const flatLeft = cx - 68;
            const flatRight = cx + 68;
            const cpLeft = cx - 79;
            const cpRight = cx + 79;

            const leftPath = [
              `M 0,${r}`,
              `A ${r},${r} 0 0 1 ${r},0`,
              `L ${notchLeft},0`,
              `C ${cpLeft},0 ${cpLeft},${dipY} ${flatLeft},${dipY}`,
              `L ${cx},${dipY}`,
              `L ${cx},${h}`,
              `L ${r},${h}`,
              `A ${r},${r} 0 0 1 0,${h - r}`,
              'Z',
            ].join(' ');

            const rightPath = [
              `M ${cx},${dipY}`,
              `L ${flatRight},${dipY}`,
              `C ${cpRight},${dipY} ${cpRight},0 ${notchRight},0`,
              `L ${w - r},0`,
              `A ${r},${r} 0 0 1 ${w},${r}`,
              `L ${w},${h - r}`,
              `A ${r},${r} 0 0 1 ${w - r},${h}`,
              `L ${cx},${h}`,
              'Z',
            ].join(' ');

            const fullOutlinePath = [
              `M 0.6,${r}`,
              `A ${r},${r} 0 0 1 ${r},0.6`,
              `L ${notchLeft},0.6`,
              `C ${cpLeft},0.6 ${cpLeft},${dipY} ${flatLeft},${dipY}`,
              `L ${flatRight},${dipY}`,
              `C ${cpRight},${dipY} ${cpRight},0.6 ${notchRight},0.6`,
              `L ${w - r},0.6`,
              `A ${r},${r} 0 0 1 ${w - 0.6},${r}`,
              `L ${w - 0.6},${h - r}`,
              `A ${r},${r} 0 0 1 ${w - r},${h - 0.6}`,
              `L ${r},${h - 0.6}`,
              `A ${r},${r} 0 0 1 0.6,${h - r}`,
              'Z',
            ].join(' ');

            const selectedFill = isDark ? '#1E293B' : '#0F172A';
            const unselectedFill = isDark ? '#0F172A' : '#FFFFFF';
            const borderColor = isDark ? '#334155' : '#CBD5E1';

            return (
              <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
                <Path d={leftPath} fill={category === 'trainer' ? selectedFill : unselectedFill} />
                <Path d={rightPath} fill={category === 'staff' ? selectedFill : unselectedFill} />
                <Path d={fullOutlinePath} stroke={borderColor} strokeWidth={1.1} fill="none" />
                <Path d={`M ${cx},${dipY} L ${cx},${h}`} stroke={borderColor} strokeWidth={1} />
              </Svg>
            );
          })()}

          {PAYOUT_CATEGORIES.map((item) => {
            const isSelected = category === item.id;
            const IconComp = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => handleSelectCategory(item.id)}
                delayPressIn={0}
                activeOpacity={0.82}
                style={styles.categorySegmentBtn}
              >
                <IconComp
                  size={15}
                  color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.categoryLabel,
                    { color: isSelected ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A' },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Stepper Dock Navigation matching Collect Fees */}
      <View
        style={[
          styles.stepperDockContainer,
          {
            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
            borderColor: isDark ? '#1E293B' : '#E2E8F0',
          },
        ]}
      >
        {(
          [
            { id: 0, num: '1', label: 'Recipient' },
            { id: 1, num: '2', label: 'Breakdown' },
            { id: 2, num: '3', label: 'Settlement' },
          ] as const
        ).map((step) => {
          const isActive = payoutStep === step.id;
          const isDone =
            step.id < payoutStep ||
            (step.id === 0 && Boolean(payeeName.trim())) ||
            (step.id === 1 && parsedAmount > 0 && payoutStep > 1);
          return (
            <TouchableOpacity
              key={step.id}
              onPress={() => {
                animateDropdown();
                setPayoutStep(step.id);
              }}
              activeOpacity={0.85}
              style={[
                styles.stepperDockTab,
                isActive && {
                  backgroundColor: isDark ? '#1E293B' : '#0F172A',
                },
              ]}
            >
              <Text
                style={[
                  styles.stepperDockBadgeText,
                  {
                    color: isActive
                      ? '#FB923C'
                      : isDone
                      ? '#10B981'
                      : isDark
                      ? '#64748B'
                      : '#94A3B8',
                  },
                ]}
              >
                {isDone && !isActive ? '✓' : step.num}
              </Text>
              <Text
                style={[
                  styles.stepperDockLabel,
                  {
                    color: isActive
                      ? '#FFFFFF'
                      : isDark
                      ? '#94A3B8'
                      : '#475569',
                  },
                ]}
                numberOfLines={1}
              >
                {step.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Step 1: Recipient Selection */}
      {payoutStep === 0 && (
        <View style={[styles.card, cardSurface]}>
          <View style={[styles.cardHeader, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
            <Text style={[styles.cardTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              {category === 'trainer' ? 'SELECT TRAINER' : 'SELECT STAFF MEMBER'}
            </Text>
            <Text style={[styles.cardSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              Choose a recipient to auto-load salary &amp; payout schedule
            </Text>
          </View>

          <View style={styles.fieldsStack}>
            <View>
              <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                {category === 'trainer' ? 'TRAINER ROSTER' : 'STAFF ROSTER'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  animateDropdown();
                  setIsRecipientDropdownOpen((prev) => !prev);
                }}
                delayPressIn={0}
                activeOpacity={0.82}
                style={[
                  styles.input,
                  subtleSurface,
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderColor: isRecipientDropdownOpen
                      ? '#0F172A'
                      : isDark
                      ? '#334155'
                      : '#E2E8F0',
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: payeeName ? '800' : '600',
                    color: payeeName
                      ? isDark
                        ? '#FFFFFF'
                        : '#0F172A'
                      : isDark
                      ? '#64748B'
                      : '#94A3B8',
                    flex: 1,
                  }}
                  numberOfLines={1}
                >
                  {payeeName || (category === 'trainer' ? 'Choose trainer from roster' : 'Choose staff from roster')}
                </Text>
                <ChevronDown size={15} color={isDark ? '#94A3B8' : '#475569'} strokeWidth={2.4} />
              </TouchableOpacity>

              {isRecipientDropdownOpen && (
                <View
                  style={{
                    marginTop: 8,
                    maxHeight: 220,
                    borderRadius: 12,
                    borderWidth: 1,
                    overflow: 'hidden',
                    backgroundColor: isDark ? '#111827' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  }}
                >
                  {category === 'trainer' ? (
                    trainers.length === 0 ? (
                      <View style={{ padding: 14, alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#64748B' : '#94A3B8' }}>
                          No trainers found in your gym database
                        </Text>
                      </View>
                    ) : (
                      <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                        {trainers.map((tr) => {
                          const isSel = selectedRecipientId === tr.id;
                          const meta = readTrainerPayrollMeta(tr.id, tr.phone, tr.bio, tr.fullName);
                          return (
                            <TouchableOpacity
                              key={tr.id}
                              onPress={() => handleSelectTrainer(tr)}
                              delayPressIn={0}
                              activeOpacity={0.75}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingHorizontal: 12,
                                paddingVertical: 11,
                                borderBottomWidth: 1,
                                borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                backgroundColor: isSel ? (isDark ? '#1E293B' : '#0F172A') : 'transparent',
                              }}
                            >
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text
                                  style={{
                                    fontSize: 13,
                                    fontWeight: '800',
                                    color: isSel ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A',
                                  }}
                                  numberOfLines={1}
                                >
                                  {tr.fullName}
                                </Text>
                                <Text
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: '600',
                                    color: isSel ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B',
                                    marginTop: 1,
                                  }}
                                  numberOfLines={1}
                                >
                                  {tr.specialization || 'Coach'}
                                  {meta.monthlySalary ? ` · ₹${meta.monthlySalary.toLocaleString('en-IN')}` : ' · Salary not set'}
                                  {meta.payoutDay ? ` · Payout: ${meta.payoutDay}` : ''}
                                </Text>
                              </View>
                              {isSel && <Check size={15} color="#FFFFFF" strokeWidth={2.6} />}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )
                  ) : staffRoster.length === 0 ? (
                    <View style={{ padding: 14, alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#64748B' : '#94A3B8' }}>
                        No staff members appointed yet
                      </Text>
                    </View>
                  ) : (
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                      {staffRoster.map((st) => {
                        const isSel = selectedRecipientId === st.id;
                        return (
                          <TouchableOpacity
                            key={st.id}
                            onPress={() => handleSelectStaff(st)}
                            delayPressIn={0}
                            activeOpacity={0.75}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingHorizontal: 12,
                              paddingVertical: 11,
                              borderBottomWidth: 1,
                              borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                              backgroundColor: isSel ? (isDark ? '#1E293B' : '#0F172A') : 'transparent',
                            }}
                          >
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text
                                style={{
                                  fontSize: 13,
                                  fontWeight: '800',
                                  color: isSel ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A',
                                }}
                                numberOfLines={1}
                              >
                                {st.fullName}
                              </Text>
                              <Text
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: '600',
                                  color: isSel ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B',
                                  marginTop: 1,
                                }}
                                numberOfLines={1}
                              >
                                {st.roleLabel}
                                {st.monthlySalary ? ` · ₹${st.monthlySalary.toLocaleString('en-IN')}` : ''}
                              </Text>
                            </View>
                            {isSel && <Check size={15} color="#FFFFFF" strokeWidth={2.6} />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              )}
            </View>

            {selectedPayrollMeta && (selectedPayrollMeta.payoutDay || selectedPayrollMeta.ptCommissionPct || selectedPayrollMeta.upiId) && (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 11,
                  paddingVertical: 9,
                  borderRadius: 10,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                }}
              >
                {!!selectedPayrollMeta.payoutDay && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Calendar size={12} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A' }}>
                      Payout Date: {selectedPayrollMeta.payoutDay}
                    </Text>
                  </View>
                )}
                {!!selectedPayrollMeta.ptCommissionPct && (
                  <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#94A3B8' : '#475569' }}>
                    · PT Share: {selectedPayrollMeta.ptCommissionPct}
                  </Text>
                )}
                {!!selectedPayrollMeta.upiId && (
                  <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#94A3B8' : '#475569' }}>
                    · UPI: {selectedPayrollMeta.upiId}
                  </Text>
                )}
              </View>
            )}

            <TouchableOpacity
              onPress={() => {
                if (!payeeName.trim()) {
                  Alert.alert('Recipient Required', `Please select a ${category === 'trainer' ? 'trainer' : 'staff member'} first.`);
                  return;
                }
                animateDropdown();
                setPayoutStep(1);
              }}
              activeOpacity={0.85}
              style={[styles.submitBtn, { marginTop: 4, backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
            >
              <Text style={[styles.submitBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                Continue to Breakdown
              </Text>
              <ArrowUpRight size={15} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Step 2: Payee & Amount Breakdown Card */}
      {payoutStep === 1 && (
        <View style={[styles.card, cardSurface]}>
          <View style={[styles.cardHeader, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
            <Text style={[styles.cardTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              PAYEE &amp; AMOUNT DETAILS
            </Text>
            <Text style={[styles.cardSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {payeeName || 'Selected Recipient'} · Salary, custom bonus &amp; deductions
            </Text>
          </View>

          <View style={styles.fieldsStack}>
            <View style={styles.twoColRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  BASE SALARY (₹)
                </Text>
                <TextInput
                  value={baseSalaryInput}
                  onChangeText={setBaseSalaryInput}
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
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  CUSTOM BONUS (₹)
                </Text>
                <TextInput
                  value={bonusInput}
                  onChangeText={setBonusInput}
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
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  DEDUCTIONS (₹)
                </Text>
                <TextInput
                  value={deductionInput}
                  onChangeText={setDeductionInput}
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
                  BONUS / ADJUSTMENT NOTE
                </Text>
                <TextInput
                  value={bonusLabel}
                  onChangeText={setBonusLabel}
                  placeholder="e.g. PT Incentive"
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  style={[
                    styles.input,
                    subtleSurface,
                    { color: isDark ? '#F8FAFC' : '#0F172A' },
                  ]}
                />
              </View>
            </View>

            <View>
              <Text style={[styles.fieldLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                PAYOUT REFERENCE / MONTH
              </Text>
              <TextInput
                value={referenceNote}
                onChangeText={setReferenceNote}
                placeholder="e.g. December Salary · UTR / Voucher #"
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                style={[
                  styles.input,
                  subtleSurface,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              />
            </View>

            <View
              style={{
                padding: 12,
                borderRadius: 12,
                borderWidth: 1,
                backgroundColor: isDark ? '#1E293B' : '#0F172A',
                borderColor: isDark ? '#334155' : '#0F172A',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7, color: 'rgba(255,255,255,0.7)' }}>
                  NET PAYOUT CALCULATION
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: 'rgba(255,255,255,0.88)', marginTop: 2 }} numberOfLines={1}>
                  Base {formatCurrency(parsedBase)} + Bonus {formatCurrency(parsedBonus)} - Ded. {formatCurrency(parsedDeduction)}
                </Text>
              </View>
              <Text style={{ fontSize: 18, fontWeight: '900', color: '#FFFFFF' }}>
                {formatCurrency(parsedAmount)}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                onPress={() => {
                  animateDropdown();
                  setPayoutStep(0);
                }}
                activeOpacity={0.82}
                style={[
                  styles.stepBackBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <Text style={[styles.stepBackBtnText, { color: isDark ? '#CBD5E1' : '#334155' }]}>← Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (parsedAmount <= 0) {
                    Alert.alert('Amount Required', 'Net payout amount must be greater than ₹0.');
                    return;
                  }
                  animateDropdown();
                  setPayoutStep(2);
                }}
                activeOpacity={0.85}
                style={[styles.submitBtn, { flex: 1.5, marginTop: 0, backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
              >
                <Text style={[styles.submitBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                  Next: Settlement
                </Text>
                <ArrowUpRight size={15} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Step 3: Settlement Rail & Summary Card */}
      {payoutStep === 2 && (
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

        {/* Scannable UPI Settlement QR Code (Shown when UPI/Bank rail is active for Trainer) */}
        {rail === 'UPI' && category === 'trainer' && (() => {
          const liveTrainer = trainers.find((t) => t.id === selectedRecipientId);
          const liveMeta = liveTrainer
            ? readTrainerPayrollMeta(liveTrainer.id, liveTrainer.phone, liveTrainer.bio, liveTrainer.fullName)
            : selectedPayrollMeta;
          const cleanUpi = ((liveMeta?.upiId || selectedPayrollMeta?.upiId) || '').trim();
          const hasValidUpi = cleanUpi.includes('@') && cleanUpi.length >= 5;
          const upiString = hasValidUpi
            ? `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(payeeName || 'Coach')}${parsedAmount > 0 ? `&am=${parsedAmount}` : ''}&cu=INR`
            : null;
          const qrMatrix = upiString ? getQRMatrix(upiString) : null;

          if (!qrMatrix) {
            return (
              <View
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <QrCode size={18} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
                <Text style={{ flex: 1, fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                  No UPI ID registered for {payeeName || 'this trainer'} yet. Add it in Trainers → Salary &amp; Payout Setup to generate a scannable QR.
                </Text>
              </View>
            );
          }

          return (
            <>
            <TouchableOpacity
              onPress={openUpiQrModal}
              activeOpacity={0.82}
              style={{
                marginTop: 14,
                padding: 14,
                borderRadius: 14,
                borderWidth: 1,
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <View
                style={{
                  padding: 6,
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <Svg
                  width={92}
                  height={92}
                  viewBox={`0 0 ${qrMatrix.length + QR_QUIET_ZONE * 2} ${qrMatrix.length + QR_QUIET_ZONE * 2}`}
                >
                  <Rect
                    x={0}
                    y={0}
                    width={qrMatrix.length + QR_QUIET_ZONE * 2}
                    height={qrMatrix.length + QR_QUIET_ZONE * 2}
                    fill="#FFFFFF"
                  />
                  {qrMatrix.map((row, rIdx) =>
                    row.map((cell, cIdx) => {
                      if (!cell) return null;
                      const finder = isFinderModule(rIdx, cIdx, qrMatrix.length);
                      return (
                        <Rect
                          key={`fpqr-${rIdx}-${cIdx}`}
                          x={cIdx + QR_QUIET_ZONE}
                          y={rIdx + QR_QUIET_ZONE}
                          width={1}
                          height={1}
                          rx={finder ? 0.1 : 0.16}
                          fill="#000000"
                        />
                      );
                    }),
                  )}
                </Svg>
              </View>

              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <QrCode size={14} color={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={2.4} />
                  <Text style={{ fontSize: 10.5, fontWeight: '900', letterSpacing: 0.6, color: isDark ? '#FFFFFF' : '#0F172A' }}>
                    SCAN TO PAY VIA UPI
                  </Text>
                </View>
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }} numberOfLines={1}>
                  {cleanUpi}
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: isDark ? '#94A3B8' : '#475569' }}>
                  Amount: {formatCurrency(parsedAmount)}
                </Text>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#EA580C', marginTop: 2 }}>
                  Tap to enlarge &amp; download QR →
                </Text>
              </View>
            </TouchableOpacity>

            {isUpiQrModalOpen && (
              <Modal
                visible={isUpiQrModalOpen}
                transparent
                animationType="none"
                onRequestClose={closeUpiQrModal}
              >
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                  <Animated.View
                    style={[
                      StyleSheet.absoluteFill,
                      { opacity: upiModalBackdropAnim, backgroundColor: 'rgba(15, 23, 42, 0.58)' },
                    ]}
                  >
                    <TouchableWithoutFeedback onPress={closeUpiQrModal}>
                      <View style={StyleSheet.absoluteFill} />
                    </TouchableWithoutFeedback>
                  </Animated.View>

                  <Animated.View
                    style={{
                      borderTopLeftRadius: 24,
                      borderTopRightRadius: 24,
                      borderTopWidth: 1,
                      paddingHorizontal: 20,
                      paddingTop: 10,
                      paddingBottom: 30,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      transform: [{ translateY: upiModalTranslateY }],
                    }}
                  >
                    <View style={{ alignItems: 'center', marginBottom: 10 }}>
                      <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: isDark ? '#334155' : '#CBD5E1' }} />
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontSize: 10, fontWeight: '900', letterSpacing: 1, color: '#EA580C' }}>
                          INSTANT UPI SETTLEMENT
                        </Text>
                        <Text style={{ fontSize: 19, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 2 }} numberOfLines={1}>
                          {payeeName || 'Trainer Payout'}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                          Pay {formatCurrency(parsedAmount)} via GPay, PhonePe, or Paytm
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={closeUpiQrModal}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 6,
                          borderWidth: 1,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        }}
                      >
                        <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                      </TouchableOpacity>
                    </View>

                    <View style={{ alignItems: 'center', marginBottom: 18 }}>
                      <View
                        style={{
                          padding: 16,
                          borderRadius: 20,
                          borderWidth: 1.5,
                          backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                          borderColor: isDark ? '#475569' : '#CBD5E1',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <View style={{ padding: 8, borderRadius: 14, backgroundColor: '#FFFFFF' }}>
                          <Svg
                            width={215}
                            height={215}
                            viewBox={`0 0 ${qrMatrix.length + QR_QUIET_ZONE * 2} ${qrMatrix.length + QR_QUIET_ZONE * 2}`}
                          >
                            <Rect
                              x={0}
                              y={0}
                              width={qrMatrix.length + QR_QUIET_ZONE * 2}
                              height={qrMatrix.length + QR_QUIET_ZONE * 2}
                              fill="#FFFFFF"
                            />
                            {qrMatrix.map((row, rIdx) =>
                              row.map((cell, cIdx) => {
                                if (!cell) return null;
                                const finder = isFinderModule(rIdx, cIdx, qrMatrix.length);
                                return (
                                  <Rect
                                    key={`lgqr-${rIdx}-${cIdx}`}
                                    x={cIdx + QR_QUIET_ZONE}
                                    y={rIdx + QR_QUIET_ZONE}
                                    width={1}
                                    height={1}
                                    rx={finder ? 0.1 : 0.18}
                                    fill="#0F172A"
                                  />
                                );
                              }),
                            )}
                          </Svg>
                        </View>

                        <View
                          style={{
                            width: 215,
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 10,
                            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                            borderWidth: 1,
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A' }} numberOfLines={1}>
                            {cleanUpi}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => handleDownloadUpiQr(cleanUpi, upiString!, qrMatrix)}
                        activeOpacity={0.85}
                        style={{
                          flex: 1.4,
                          height: 46,
                          borderRadius: 12,
                          backgroundColor: '#0F172A',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                        }}
                      >
                        <Download size={16} color="#FFFFFF" strokeWidth={2.4} />
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>
                          Download QR
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={closeUpiQrModal}
                        activeOpacity={0.82}
                        style={{
                          flex: 1,
                          height: 46,
                          borderRadius: 12,
                          borderWidth: 1,
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: isDark ? '#CBD5E1' : '#334155' }}>
                          Done
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                </View>
              </Modal>
            )}
            </>
          );
        })()}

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

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <TouchableOpacity
            onPress={() => {
              animateDropdown();
              setPayoutStep(1);
            }}
            activeOpacity={0.82}
            style={[
              styles.stepBackBtn,
              {
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <Text style={[styles.stepBackBtnText, { color: isDark ? '#CBD5E1' : '#334155' }]}>← Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleRecordPayout}
            delayPressIn={0}
            activeOpacity={0.85}
            style={[
              styles.submitBtn,
              {
                flex: 1.5,
                marginTop: 0,
                backgroundColor: isDark ? '#FFFFFF' : '#0F172A',
              },
            ]}
          >
            <ArrowUpRight size={17} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.4} />
            <Text style={[styles.submitBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>Record Payout</Text>
          </TouchableOpacity>
        </View>
      </View>
      )}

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
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginTop: 18,
    gap: 14,
  },
  stepperDockContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  stepperDockTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: 10,
    paddingHorizontal: 8,
  },
  stepperDockBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  stepperDockLabel: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  stepBackBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBackBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  workflowFramedOuter: {
    borderRadius: 24,
    paddingTop: 22,
    paddingHorizontal: 10,
    paddingBottom: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  workflowNotchLabelWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 19,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  workflowNotchLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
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
  categorySegmentedWrap: {
    flexDirection: 'row',
    height: 48,
    position: 'relative',
    overflow: 'hidden',
  },
  categorySegmentBtn: {
    flex: 1,
    height: 48,
    paddingTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  categoryLabel: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  categoryIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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

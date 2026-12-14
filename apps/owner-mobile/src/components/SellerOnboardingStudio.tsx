/**
 * GymDeck Seller Onboarding Studio — Create Your Store
 *
 * Enterprise 3-Step Seller Registration, KYC & Vault, and Review & Launch:
 *  - Step 1: Store Details (Business Information, Store Profile, Business Address, Warehouse/Dispatch Address)
 *  - Step 2: KYC & Vault (Conditional Identity/Business Verification, GymDeck Vault Banking, Tax & Settlement Terms)
 *  - Step 3: Review & Launch (Fulfilment Preferences, Return & Cancellation Policy, Seller Agreements, Application Review)
 *  - Post-Submission: Confirmation state with real Application Reference ID, status & checklist
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MMKV } from 'react-native-mmkv';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Coffee,
  CreditCard,
  Dumbbell,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  HeartPulse,
  Image as ImageIcon,
  Info,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Shirt,
  Store,
  Tag,
  Trash2,
  Truck,
  Upload,
  User,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { MarketplaceSellerDto, OwnerShopService } from '../services/api/ownerShopService';
import { LocalMediaItem, OwnerMediaService } from '../services/api/ownerMediaService';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import {
  SellerSignatureData,
  SellerSignatureModal,
  SignaturePreviewField,
} from './SellerSignatureModal';
import { AddressMapPickerModal, MapLocationResult } from './AddressMapPickerModal';
import {
  CityIndexEntry,
  findCityExact,
  INDIA_PIN_PREFIX_STATE,
  lookupIndianPincode,
  PlaceSuggestion,
  searchPlacesNominatim,
  suggestCitiesLocal,
} from '../utils/indiaAddressLookup';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  RadialGradient as SvgRadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

const BRAND_ORANGE = '#F4511E';
const HERO_CREATE_STORE_IMG = require('../../assets/create-store-hero-3d.png');

const BUSINESS_TYPE_OPTIONS = [
  { label: 'Individual / Sole Proprietorship', desc: 'Single owner or independent fitness seller', icon: User },
  { label: 'Partnership', desc: 'Registered two or more partner firm', icon: Users },
  { label: 'Limited Liability Partnership (LLP)', desc: 'LLP registered with MCA', icon: Building2 },
  { label: 'Private Limited Company', desc: 'Incorporated Pvt. Ltd. company', icon: Landmark },
  { label: 'Public Limited Company', desc: 'Publicly incorporated entity', icon: ShieldCheck },
  { label: 'Other Registered Entity', desc: 'Trust, society, or cooperative', icon: FileText },
] as const;

const BUSINESS_CATEGORY_OPTIONS = [
  {
    label: 'Gym & Fitness Supplements',
    desc: 'Pre-workouts, creatine, BCAAs & vitamins',
    ingestible: true,
    group: 'Consumables & Nutrition',
    icon: FlaskConical,
  },
  {
    label: 'Protein & Nutrition',
    desc: 'Whey protein, plant protein & mass gainers',
    ingestible: true,
    group: 'Consumables & Nutrition',
    icon: HeartPulse,
  },
  {
    label: 'Beverages & Hydration',
    desc: 'Energy drinks, electrolytes & ready-to-drink shakes',
    ingestible: true,
    group: 'Consumables & Nutrition',
    icon: Coffee,
  },
  {
    label: 'Healthy Snacks & Eatables',
    desc: 'Protein bars, nut butters & fitness foods',
    ingestible: true,
    group: 'Consumables & Nutrition',
    icon: Utensils,
  },
  {
    label: 'Fitness Equipment',
    desc: 'Weights, belts, mats & training hardware',
    ingestible: false,
    group: 'Gear, Apparel & Merchandise',
    icon: Dumbbell,
  },
  {
    label: 'Workout Accessories',
    desc: 'Shakers, lifting straps, gloves & gym bags',
    ingestible: false,
    group: 'Gear, Apparel & Merchandise',
    icon: Package,
  },
  {
    label: 'Sportswear & Apparel',
    desc: 'Activewear, compression gear & training tees',
    ingestible: false,
    group: 'Gear, Apparel & Merchandise',
    icon: Shirt,
  },
  {
    label: 'Fitness Merchandise',
    desc: 'Gym-branded merchandise & lifestyle items',
    ingestible: false,
    group: 'Gear, Apparel & Merchandise',
    icon: Tag,
  },
  {
    label: 'Other',
    desc: 'Other non-consumable gym & wellness products',
    ingestible: false,
    group: 'Gear, Apparel & Merchandise',
    icon: Store,
  },
] as const;

/**
 * TEMPORARY TEST SWITCH — lets Save & Continue on Store Details & KYC & Vault
 * advance to the next step without filling mandatory fields.
 */
const BYPASS_STORE_DETAILS_VALIDATION = true;

/** Visual order of Store Details fields, used to focus the first invalid one. */
const STEP1_FIELD_ORDER = [
  'businessName',
  'displayName',
  'ownerName',
  'businessEmail',
  'registeredMobile',
  'pan',
  'gstin',
  'categories',
  'fssaiNumber',
  'stateName',
  'city',
  'pincode',
  'completeAddress',
] as const;

const INGESTIBLE_CATEGORY_SET = new Set<string>(
  BUSINESS_CATEGORY_OPTIONS.filter((c) => c.ingestible).map((c) => c.label)
);

const PROCESSING_TIMES = [
  'Same Day (Counter / Express)',
  '1–2 Business Days',
  '2–3 Business Days',
] as const;

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const FSSAI_RE = /^[0-9]{14}$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[\w.-]{2,}@[a-zA-Z]{2,}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_RE = /^[1-9][0-9]{5}$/;

type OnboardingStep = 1 | 2 | 3 | 4; // 4 = Submitted confirmation

type KycDocBackendType = 'PAN' | 'GST_CERT' | 'FSSAI_LICENSE' | 'CANCELLED_CHEQUE' | 'ADDRESS_PROOF';

interface MediaSlotState {
  status: 'idle' | 'uploading' | 'uploaded' | 'failed';
  progress: number;
  fileName?: string;
  previewUri?: string;
  publicUrl?: string | null;
  privateRef?: string | null;
  assetId?: string;
  mimeType?: string;
  backendDocType?: KycDocBackendType;
  pendingAttach?: boolean;
  error?: string;
}

let draftStorage: MMKV | null = null;
try {
  draftStorage = new MMKV({ id: 'gymdeck-seller-onboarding-draft' });
} catch {
  draftStorage = null;
}

const DRAFT_KEY = 'onboarding_non_sensitive_v1';

const VAULT_SECURITY_FAQS = [
  {
    id: 'credentials',
    q: 'What banking details does GymDeck store?',
    a: 'GymDeck only stores encrypted settlement identifiers (account holder name, account number, IFSC, and optional UPI VPA) needed for authorised payouts. Netbanking passwords and OTPs are never stored.',
  },
  {
    id: 'wallet',
    q: 'Is GymDeck Vault a wallet that holds my money?',
    a: 'No. GymDeck Vault is strictly a secure record of your settlement destination. Eligible order proceeds are settled directly to your verified bank account or UPI handle after the 7-day return window.',
  },
  {
    id: 'verification',
    q: 'When will my seller payout details be verified?',
    a: 'Your KYC and GymDeck Vault details are reviewed by GymDeck Central upon submission and typically verified within 24 hours.',
  },
] as const;

const FulfilmentCourierSquareCard: React.FC<{
  variant: 'own' | 'gymdeck';
  selected: boolean;
  onPress: () => void;
}> = ({ variant, selected, onPress }) => {
  const isOwn = variant === 'own';
  const roadScroll = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const streakAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    roadScroll.setValue(0);
    bounceAnim.setValue(0);
    streakAnim.setValue(0);

    if (!selected) {
      const idleLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(bounceAnim, {
            toValue: 1,
            duration: 1800,
            useNativeDriver: true,
          }),
          Animated.timing(bounceAnim, {
            toValue: 0,
            duration: 1800,
            useNativeDriver: true,
          }),
        ])
      );
      idleLoop.start();
      return () => idleLoop.stop();
    }

    const roadLoop = Animated.loop(
      Animated.timing(roadScroll, {
        toValue: 1,
        duration: 720,
        useNativeDriver: true,
      })
    );
    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }),
      ])
    );
    const streakLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(streakAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(streakAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );

    roadLoop.start();
    bounceLoop.start();
    streakLoop.start();

    return () => {
      roadLoop.stop();
      bounceLoop.stop();
      streakLoop.stop();
    };
  }, [selected, roadScroll, bounceAnim, streakAnim]);

  const truckTranslateY = bounceAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: selected ? [0, -3, 0] : [0, -1.2, 0],
  });
  const roadTranslateX = roadScroll.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -36],
  });
  const streakOpacity = streakAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.35, 1, 0.35],
  });

  const solidBg = selected
    ? isOwn
      ? BRAND_ORANGE
      : '#064E3B'
    : '#1E293B';

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.95,
      friction: 7,
      tension: 180,
      useNativeDriver: true,
    }).start();
  };
  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 6,
      tension: 160,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: pressScale }] }}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={isOwn ? 'Own Courier' : 'GymDeck Courier'}
        style={[
          styles.courierSquareCard,
          { backgroundColor: solidBg },
        ]}
      >
        {/* Top-Right Minimal Check Indicator (only when selected) */}
        <View style={styles.courierSquareTopRow}>
          <View />
          <View
            style={[
              styles.courierSquareCheck,
              {
                backgroundColor: selected ? '#FFFFFF' : 'rgba(255,255,255,0.12)',
                borderColor: selected ? '#FFFFFF' : 'rgba(255,255,255,0.32)',
              },
            ]}
          >
            {selected ? (
              <Check
                size={11}
                color={isOwn ? BRAND_ORANGE : '#064E3B'}
                strokeWidth={3.2}
              />
            ) : null}
          </View>
        </View>

        {/* Center Stage: Truck travelling on animated road when selected */}
        <View style={styles.courierTruckStage}>
          <Animated.View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              transform: [{ translateY: truckTranslateY }],
            }}
          >
            {selected ? (
              <Animated.View style={{ opacity: streakOpacity, marginRight: -6 }}>
                <Svg width={20} height={36} viewBox="0 0 20 36" fill="none">
                  <Line x1="2" y1="11" x2="18" y2="11" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
                  <Line x1="7" y1="19" x2="18" y2="19" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
                  <Line x1="4" y1="27" x2="15" y2="27" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
                </Svg>
              </Animated.View>
            ) : null}

            {isOwn ? (
              <Svg width={70} height={48} viewBox="0 0 70 48" fill="none">
                <Rect x="2" y="8" width="39" height="27" rx="3.5" fill="#FFFFFF" />
                <Polygon
                  points="14,8 22,8 14,35 6,35"
                  fill={selected ? '#FED7AA' : '#475569'}
                />
                <Path
                  d="M41 15.5 H53 C55.8 15.5 57.8 17 59 19.4 L64 29 C64.7 30.3 65 31.6 65 33 V35 H41 V15.5 Z"
                  fill="#FFF7ED"
                />
                <Path
                  d="M45 19 H52.5 C53.8 19 55 19.8 55.6 21 L58.6 27 H45 V19 Z"
                  fill={selected ? '#C2410C' : '#0F172A'}
                />
                <Rect
                  x="61"
                  y="29.5"
                  width="4"
                  height="3.2"
                  rx="1"
                  fill={selected ? '#FDE047' : '#CBD5E1'}
                />
                {selected ? (
                  <Polygon points="65,29 70,26 70,35 65,33" fill="#FDE047" opacity="0.35" />
                ) : null}
                <Rect x="1" y="34" width="65" height="2.8" rx="1.4" fill="rgba(0,0,0,0.28)" />
                <Circle cx="16.5" cy="38" r="6.8" fill="#0F172A" />
                <Circle cx="16.5" cy="38" r="2.8" fill="#FFFFFF" />
                <Circle cx="53.5" cy="38" r="6.8" fill="#0F172A" />
                <Circle cx="53.5" cy="38" r="2.8" fill="#FFFFFF" />
              </Svg>
            ) : (
              <Svg width={78} height={46} viewBox="0 0 78 46" fill="none">
                <Rect x="2" y="8" width="46" height="25" rx="4" fill="#ECFDF5" />
                <Rect
                  x="2"
                  y="26"
                  width="46"
                  height="7"
                  rx="2"
                  fill={selected ? '#10B981' : '#475569'}
                />
                <Polygon
                  points="25,11 19,20 24,20 22,25 30,16 25,16"
                  fill={selected ? '#065F46' : '#1E293B'}
                />
                <Rect
                  x="48"
                  y="27"
                  width="4"
                  height="4"
                  fill={selected ? '#047857' : '#334155'}
                />
                <Path
                  d="M52 13 H62 C66.2 13 69.5 15.8 71.2 20 L74.5 27.5 C75.2 29 75.5 30.8 75.5 33 H52 V13 Z"
                  fill={selected ? '#A7F3D0' : '#CBD5E1'}
                />
                <Path
                  d="M55 16.5 H61.8 C64.2 16.5 66.2 18 67.3 20.5 L69.5 25 H55 V16.5 Z"
                  fill={selected ? '#064E3B' : '#0F172A'}
                />
                <Rect
                  x="71.5"
                  y="28"
                  width="4"
                  height="3"
                  rx="1"
                  fill={selected ? '#34D399' : '#E2E8F0'}
                />
                <Circle cx="13" cy="36.5" r="5.8" fill="#022C22" />
                <Circle cx="13" cy="36.5" r="2.4" fill={selected ? '#6EE7B7' : '#E2E8F0'} />
                <Circle cx="26.5" cy="36.5" r="5.8" fill="#022C22" />
                <Circle cx="26.5" cy="36.5" r="2.4" fill={selected ? '#6EE7B7' : '#E2E8F0'} />
                <Circle cx="63.5" cy="36.5" r="5.8" fill="#022C22" />
                <Circle cx="63.5" cy="36.5" r="2.4" fill={selected ? '#6EE7B7' : '#E2E8F0'} />
              </Svg>
            )}
          </Animated.View>

          {/* Animated Travelling Road Track */}
          <View style={styles.courierRoadTrack}>
            <View style={styles.courierRoadLine} />
            {selected ? (
              <Animated.View
                style={[
                  styles.courierRoadDashRow,
                  { transform: [{ translateX: roadTranslateX }] },
                ]}
              >
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <View key={i} style={styles.courierRoadDash} />
                ))}
              </Animated.View>
            ) : null}
          </View>
        </View>

        {/* Bottom: Clean Bold Title & Subtitle */}
        <View style={styles.courierSquareFooter}>
          <Text style={styles.courierSquareTitle} numberOfLines={1}>
            {isOwn ? 'OWN COURIER' : 'GYMDECK COURIER'}
          </Text>
          <Text
            style={[
              styles.courierSquareSub,
              {
                color: selected
                  ? 'rgba(255,255,255,0.9)'
                  : 'rgba(226,232,240,0.72)',
              },
            ]}
            numberOfLines={1}
          >
            {isOwn ? 'Your logistics partner' : 'Platform managed fleet'}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const DELIVERY_TIME_OPTIONS = [
  'Within 2 days',
  'Within 3 days',
  'Within 5 days',
  'Within 7 days',
  'Within 10 days',
  'Within 14 days',
] as const;

export function clearSellerOnboardingDraft(): void {
  try {
    draftStorage?.delete(DRAFT_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
}

const POLICY_DOCS = [
  {
    id: 'terms',
    title: 'GymDeck Seller Terms & Conditions',
    body: 'Sellers must provide accurate business, tax, and product information. All listings are subject to GymDeck Central quality and compliance review prior to publication in the Member App.',
  },
  {
    id: 'commission',
    title: 'Marketplace Commission Agreement',
    body: 'Standard platform commission is 10% (1000 bps) on delivered order value unless overridden by an approved GymDeck Central fee rule. Applicable GST/TCS deductions follow statutory rules.',
  },
  {
    id: 'settlement',
    title: 'Payment & Settlement Policy',
    body: 'Order proceeds are held during the 7-day post-delivery return window and settled directly to your verified GymDeck Vault bank account or UPI destination once eligible.',
  },
  {
    id: 'shipping',
    title: 'Shipping & Fulfilment Policy',
    body: 'Sellers are responsible for secure packaging, timely dispatch, and accurate tracking/OTP verification for gym counter handovers, self delivery, or own-courier shipments.',
  },
  {
    id: 'returns',
    title: 'Returns & Refund Policy',
    body: 'Buyers may raise return requests within 7 days of delivery for damaged, expired, or incorrect items. Verified returns are deducted from held settlement balances prior to payout release.',
  },
  {
    id: 'prohibited',
    title: 'Prohibited Products Policy',
    body: 'Counterfeit supplements, expired nutrition batches, unapproved controlled substances, and misleading health claims are strictly prohibited and result in immediate account suspension.',
  },
  {
    id: 'privacy',
    title: 'Privacy & Data Protection Policy',
    body: 'KYC documents and settlement coordinates are stored in encrypted private storage and accessed solely via short-lived signed URLs for verification and payout operations.',
  },
] as const;

export interface SellerOnboardingStudioProps {
  isDark: boolean;
  initialStep?: 1 | 2 | 3;
  seller: MarketplaceSellerDto | null;
  onExitToShop: () => void;
  onSellerUpdated: () => Promise<void>;
  onGoToDashboard: () => void;
}

export const SellerOnboardingStudio: React.FC<SellerOnboardingStudioProps> = ({
  isDark,
  initialStep = 1,
  seller,
  onExitToShop,
  onSellerUpdated,
  onGoToDashboard,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isTwoCol = windowWidth >= 720;
  const { user } = useAuthStore();

  const bg = isDark ? '#0B0F19' : '#F8FAFC';
  const surface = isDark ? '#141824' : '#FFFFFF';
  const subtleBg = isDark ? '#1B2030' : '#F1F5F9';
  const border = isDark ? '#272E40' : '#E2E8F0';
  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';

  const scrollRef = useRef<any>(null);
  const contentRef = useRef<any>(null);
  const fieldRefs = useRef<Record<string, any>>({});
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [headerHeight, setHeaderHeight] = useState(154 + insets.top);
  const [headerWidth, setHeaderWidth] = useState(Math.max(windowWidth, 320));
  const [stepperHeight, setStepperHeight] = useState(48);
  const [stepperWidth, setStepperWidth] = useState(Math.max(windowWidth - 32, 280));
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingStep, setSubmittingStep] = useState(false);
  const [draftSavedBanner, setDraftSavedBanner] = useState<string | null>(null);
  const [validationBanner, setValidationBanner] = useState<string | null>(null);

  // Validation shake feedback
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Step 1A: Business Information
  const [businessName, setBusinessName] = useState(seller?.businessName || '');
  const [displayName, setDisplayName] = useState(seller?.displayName || user?.gymName || '');
  const [businessType, setBusinessType] = useState<string>(
    seller?.businessType || BUSINESS_TYPE_OPTIONS[0].label
  );
  const [showBusinessTypeModal, setShowBusinessTypeModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  // Filter & Sort Visits style bottom-sheet animation state
  const typeBackdropAnim = useRef(new Animated.Value(0)).current;
  const typeTranslateY = useRef(new Animated.Value(420)).current;
  const catBackdropAnim = useRef(new Animated.Value(0)).current;
  const catTranslateY = useRef(new Animated.Value(480)).current;

  const openBusinessTypeModal = () => {
    typeBackdropAnim.setValue(0);
    typeTranslateY.setValue(420);
    setShowBusinessTypeModal(true);
    Animated.parallel([
      Animated.timing(typeBackdropAnim, { toValue: 1, duration: 210, useNativeDriver: true }),
      Animated.spring(typeTranslateY, { toValue: 0, damping: 24, stiffness: 240, useNativeDriver: true }),
    ]).start();
  };

  const closeBusinessTypeModal = () => {
    Animated.parallel([
      Animated.timing(typeBackdropAnim, { toValue: 0, duration: 170, useNativeDriver: true }),
      Animated.timing(typeTranslateY, { toValue: 420, duration: 180, useNativeDriver: true }),
    ]).start(() => setShowBusinessTypeModal(false));
  };

  const openCategoryModal = () => {
    catBackdropAnim.setValue(0);
    catTranslateY.setValue(480);
    setShowCategoryModal(true);
    Animated.parallel([
      Animated.timing(catBackdropAnim, { toValue: 1, duration: 210, useNativeDriver: true }),
      Animated.spring(catTranslateY, { toValue: 0, damping: 24, stiffness: 240, useNativeDriver: true }),
    ]).start();
  };

  const closeCategoryModal = () => {
    Animated.parallel([
      Animated.timing(catBackdropAnim, { toValue: 0, duration: 170, useNativeDriver: true }),
      Animated.timing(catTranslateY, { toValue: 480, duration: 180, useNativeDriver: true }),
    ]).start(() => setShowCategoryModal(false));
  };
  const [ownerName, setOwnerName] = useState(seller?.ownerName || user?.fullName || '');
  const [businessEmail, setBusinessEmail] = useState(seller?.businessEmail || user?.email || '');
  const [registeredMobile, setRegisteredMobile] = useState(seller?.registeredMobile || '');
  const [pan, setPan] = useState('');
  const [gstin, setGstin] = useState(seller?.gstin || '');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    seller?.categories && seller.categories.length > 0
      ? seller.categories
      : ['Gym & Fitness Supplements']
  );
  const [fssaiNumber, setFssaiNumber] = useState(seller?.fssaiNumber || '');

  // Step 1B: Store Profile
  const [logoMedia, setLogoMedia] = useState<MediaSlotState>(
    seller?.storeLogoUrl
      ? {
          status: 'uploaded',
          progress: 100,
          fileName: 'Store Logo',
          previewUri: seller.storeLogoUrl.startsWith('http') ? seller.storeLogoUrl : undefined,
          publicUrl: seller.storeLogoUrl,
        }
      : { status: 'idle', progress: 0 }
  );
  const [bannerMedia, setBannerMedia] = useState<MediaSlotState>(
    seller?.storeBannerUrl
      ? {
          status: 'uploaded',
          progress: 100,
          fileName: 'Store Banner',
          previewUri: seller.storeBannerUrl.startsWith('http') ? seller.storeBannerUrl : undefined,
          publicUrl: seller.storeBannerUrl,
        }
      : { status: 'idle', progress: 0 }
  );
  const [signature, setSignature] = useState<SellerSignatureData | null>(seller?.signature || null);
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  // Step 1C: Business Address & Smart Geo Auto-Detect
  const [country, setCountry] = useState(seller?.country || 'India');
  const [stateName, setStateName] = useState(seller?.state || '');
  const [city, setCity] = useState(seller?.city || '');
  const [pincode, setPincode] = useState(seller?.pincode || '');
  const [completeAddress, setCompleteAddress] = useState(seller?.addressLine || '');
  const [landmark, setLandmark] = useState(seller?.landmark || '');

  const [citySuggestions, setCitySuggestions] = useState<CityIndexEntry[]>([]);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);
  const [pinLookupBusy, setPinLookupBusy] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showAddressSuggestions, setShowAddressSuggestions] = useState(false);
  const [landmarkSuggestions, setLandmarkSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showLandmarkSuggestions, setShowLandmarkSuggestions] = useState(false);
  const [mapPickerMode, setMapPickerMode] = useState<'address' | 'landmark' | null>(null);

  // Custom Bottom-to-Top Upload Failed Modal
  const [uploadErrorModal, setUploadErrorModal] = useState<{
    title: string;
    message: string;
    onRetry?: () => void;
  } | null>(null);
  const errBackdropAnim = useRef(new Animated.Value(0)).current;
  const errTranslateY = useRef(new Animated.Value(480)).current;

  const openUploadErrorModal = (title: string, message: string, onRetry?: () => void) => {
    errBackdropAnim.setValue(0);
    errTranslateY.setValue(480);
    setUploadErrorModal({ title, message, onRetry });
    Animated.parallel([
      Animated.timing(errBackdropAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(errTranslateY, { toValue: 0, damping: 24, stiffness: 220, useNativeDriver: true }),
    ]).start();
  };

  const closeUploadErrorModal = (cb?: () => void) => {
    Animated.parallel([
      Animated.timing(errBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(errTranslateY, { toValue: 480, duration: 190, useNativeDriver: true }),
    ]).start(() => {
      setUploadErrorModal(null);
      if (cb) cb();
    });
  };

  // Step 2A: KYC Document Upload States
  const [docUploads, setDocUploads] = useState<Record<string, MediaSlotState>>({});

  // Step 2B: GymDeck Vault Banking
  const [accountHolderName, setAccountHolderName] = useState(
    seller?.payoutBankBeneficiary || seller?.businessName || ''
  );
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [ifscCode, setIfscCode] = useState(seller?.payoutBankIfsc || '');
  const [branchName, setBranchName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [expandedVaultFaqId, setExpandedVaultFaqId] = useState<string | null>(null);

  // Step 3A: Shipping & Fulfilment Preferences
  const [enableSelfDelivery, setEnableSelfDelivery] = useState(false);
  const [enableOwnCourier, setEnableOwnCourier] = useState(true);
  const [selectedCourier, setSelectedCourier] = useState<'OWN_COURIER' | 'GYMDECK_COURIER'>(
    'OWN_COURIER'
  );
  const [defaultFulfilment, setDefaultFulfilment] = useState<'SELF_DELIVERY' | 'OWN_COURIER'>(
    'OWN_COURIER'
  );
  const [processingTime, setProcessingTime] = useState<string>('Within 5 days');
  const [showDeliveryDropdown, setShowDeliveryDropdown] = useState(false);
  const [showPanRequiredModal, setShowPanRequiredModal] = useState(false);
  const panBackdropAnim = useRef(new Animated.Value(0)).current;
  const panTranslateY = useRef(new Animated.Value(480)).current;

  const openPanRequiredModal = () => {
    panBackdropAnim.setValue(0);
    panTranslateY.setValue(480);
    setShowPanRequiredModal(true);
    Animated.parallel([
      Animated.timing(panBackdropAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(panTranslateY, {
        toValue: 0,
        friction: 9,
        tension: 70,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closePanRequiredModal = (cb?: () => void) => {
    Animated.parallel([
      Animated.timing(panBackdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(panTranslateY, {
        toValue: 480,
        duration: 210,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowPanRequiredModal(false);
      if (cb) cb();
    });
  };
  const [operatingDays, setOperatingDays] = useState('Monday – Saturday');
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [returnAddressSame, setReturnAddressSame] = useState(true);
  const [customReturnAddress, setCustomReturnAddress] = useState('');

  // Step 3B: Return & Cancellation Preferences
  const [acceptCounterReturns, setAcceptCounterReturns] = useState(true);
  const [cancelBeforeDispatch, setCancelBeforeDispatch] = useState(true);

  // Step 3C: Seller Agreement
  const [expandedPolicyId, setExpandedPolicyId] = useState<string | null>(null);
  const [consentAccuracy, setConsentAccuracy] = useState(false);
  const [consentAgreement, setConsentAgreement] = useState(false);
  const [consentCommission, setConsentCommission] = useState(false);
  const [consentQuality, setConsentQuality] = useState(false);

  // Submitted seller result
  const [submittedSeller, setSubmittedSeller] = useState<MarketplaceSellerDto | null>(null);

  // Restore non-sensitive local draft on mount
  useEffect(() => {
    try {
      const raw = draftStorage?.getString(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!seller?.businessName && d.businessName) setBusinessName(d.businessName);
      if (!seller?.displayName && d.displayName) setDisplayName(d.displayName);
      if (d.businessType) setBusinessType(d.businessType);
      if (d.ownerName) setOwnerName(d.ownerName);
      if (d.businessEmail) setBusinessEmail(d.businessEmail);
      if (d.registeredMobile) setRegisteredMobile(d.registeredMobile);
      if (Array.isArray(d.selectedCategories) && d.selectedCategories.length > 0) {
        setSelectedCategories(d.selectedCategories);
      }
      if (!seller?.signature && d.signature) setSignature(d.signature);
      if (d.country) setCountry(d.country);
      if (!seller?.state && d.stateName) setStateName(d.stateName);
      if (!seller?.city && d.city) setCity(d.city);
      if (!seller?.pincode && d.pincode) setPincode(d.pincode);
      if (d.completeAddress) setCompleteAddress(d.completeAddress);
      if (d.landmark) setLandmark(d.landmark);
      if (d.bankName) setBankName(d.bankName);
      if (d.branchName) setBranchName(d.branchName);
      if (d.processingTime) setProcessingTime(d.processingTime);
      if (d.operatingDays) setOperatingDays(d.operatingDays);
    } catch {
      // Ignore corrupt draft
    }
  }, [seller]);

  // Smart City -> State & PIN auto-detect
  const handleCityTextChange = (text: string) => {
    setCity(text);
    clearFieldError('city');
    if (text.trim().length >= 1) {
      setCitySuggestions(suggestCitiesLocal(text));
      setShowCitySuggestions(true);
    } else {
      setShowCitySuggestions(false);
    }
    const exact = findCityExact(text);
    if (exact) {
      setStateName(exact.state);
      clearFieldError('stateName');
      if (!pincode.trim()) {
        setPincode(exact.pincode);
        clearFieldError('pincode');
      }
    }
  };

  const handleSelectCitySuggestion = (entry: CityIndexEntry) => {
    setCity(entry.city);
    setStateName(entry.state);
    setPincode(entry.pincode);
    clearFieldError('city');
    clearFieldError('stateName');
    clearFieldError('pincode');
    setShowCitySuggestions(false);
  };

  // Smart PIN -> Instant prefix State/City autofill + live India Post District refinement
  const handlePincodeTextChange = async (text: string) => {
    const clean = text.replace(/[^0-9]/g, '').slice(0, 6);
    setPincode(clean);
    clearFieldError('pincode');
    if (clean.length >= 2) {
      const prefix = INDIA_PIN_PREFIX_STATE[clean.slice(0, 2)];
      if (prefix && !stateName.trim()) {
        setStateName(prefix.state);
        clearFieldError('stateName');
      }
    }
    if (clean.length === 6) {
      const prefix = INDIA_PIN_PREFIX_STATE[clean.slice(0, 2)];
      if (prefix) {
        setStateName(prefix.state);
        if (!city.trim()) setCity(prefix.fallbackCity);
        clearFieldError('stateName');
        clearFieldError('city');
      }
      setPinLookupBusy(true);
      try {
        const res = await lookupIndianPincode(clean);
        if (res) {
          setCity(res.city);
          setStateName(res.state);
          clearFieldError('city');
          clearFieldError('stateName');
        }
      } finally {
        setPinLookupBusy(false);
      }
    }
  };

  // Fast debounced Complete Business Address auto-suggestions
  useEffect(() => {
    if (!showAddressSuggestions || completeAddress.trim().length < 3) {
      setAddressSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      const rows = await searchPlacesNominatim(completeAddress, city);
      setAddressSuggestions(rows);
    }, 120);
    return () => clearTimeout(t);
  }, [completeAddress, city, showAddressSuggestions]);

  // Fast debounced Landmark auto-suggestions
  useEffect(() => {
    if (!showLandmarkSuggestions || landmark.trim().length < 2) {
      setLandmarkSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      const rows = await searchPlacesNominatim(landmark, city);
      setLandmarkSuggestions(rows);
    }, 120);
    return () => clearTimeout(t);
  }, [landmark, city, showLandmarkSuggestions]);

  const handleMapLocationConfirm = (loc: MapLocationResult) => {
    if (mapPickerMode === 'address') {
      setCompleteAddress(loc.addressLine);
      clearFieldError('completeAddress');
      if (loc.landmark && !landmark.trim()) setLandmark(loc.landmark);
    } else if (mapPickerMode === 'landmark') {
      setLandmark(loc.landmark || loc.addressLine);
    }
    if (loc.city && !city.trim()) setCity(loc.city);
    if (loc.state && !stateName.trim()) setStateName(loc.state);
    if (loc.pincode && !pincode.trim()) setPincode(loc.pincode);
  };

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const requiresFssai = useMemo(
    () => selectedCategories.some((cat) => INGESTIBLE_CATEGORY_SET.has(cat)),
    [selectedCategories]
  );

  const isIndividualOrPartnership = useMemo(
    () =>
      businessType === 'Individual / Sole Proprietorship' ||
      businessType === 'Partnership',
    [businessType]
  );

  const isRegisteredEntity = useMemo(
    () =>
      businessType !== 'Individual / Sole Proprietorship',
    [businessType]
  );

  const triggerFieldErrors = useCallback(
    (errors: Record<string, string>, bannerMsg?: string) => {
      setFieldErrors(errors);
      setValidationBanner(null);
      void bannerMsg;
      shakeAnim.setValue(0);
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
      ]).start();

      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      errorTimerRef.current = setTimeout(() => {
        setFieldErrors({});
      }, 3000);
    },
    [shakeAnim]
  );

  /**
   * Smoothly bring the first invalid Store Details field into view, measured
   * against the scroll content so it lands just under the fixed header.
   */
  const scrollToFirstInvalidField = useCallback((errors: Record<string, string>) => {
    const firstKey =
      STEP1_FIELD_ORDER.find((key) => Boolean(errors[key])) || Object.keys(errors)[0];
    const jumpToTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });
    if (!firstKey) return jumpToTop();
    // Allow the inline error text to render before measuring.
    setTimeout(() => {
      const node = fieldRefs.current[firstKey];
      const container = contentRef.current;
      if (!node || !container) return jumpToTop();
      try {
        node.measureLayout(
          container,
          (_x: number, y: number) => {
            scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
          },
          jumpToTop
        );
      } catch {
        jumpToTop();
      }
    }, 80);
  }, []);

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (validationBanner) setValidationBanner(null);
  };

  const goToStep = (nextStep: OnboardingStep) => {
    Keyboard.dismiss();
    setValidationBanner(null);
    setFieldErrors({});
    setStep(nextStep);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  };

  const handleSaveDraft = () => {
    setSavingDraft(true);
    try {
      // Only non-sensitive operational fields stored locally (never PAN or raw bank account)
      const safeDraft = {
        businessName,
        displayName,
        businessType,
        ownerName,
        businessEmail,
        registeredMobile,
        selectedCategories,
        signature,
        country,
        stateName,
        city,
        pincode,
        completeAddress,
        landmark,
        bankName,
        branchName,
        processingTime,
        operatingDays,
        savedAt: new Date().toISOString(),
      };
      draftStorage?.set(DRAFT_KEY, JSON.stringify(safeDraft));
    } catch {
      Alert.alert('Draft Error', 'Unable to save draft locally.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleUploadStoreImage = async (target: 'logo' | 'banner') => {
    const setter = target === 'logo' ? setLogoMedia : setBannerMedia;
    try {
      const picked = await OwnerMediaService.pickProductImagesFromGallery(1);
      if (!picked.length) return;
      const item: LocalMediaItem = picked[0];
      setter({
        status: 'uploading',
        progress: 15,
        fileName: item.fileName,
        previewUri: item.uri,
      });
      const uploaded = await OwnerMediaService.uploadMediaItem(item, 'PRODUCT_IMAGE', (pct) => {
        setter((prev) => ({ ...prev, progress: pct }));
      });
      const storedUrl =
        uploaded.publicUrl || uploaded.privateRef || (uploaded.assetId ? `asset://${uploaded.assetId}` : null);
      setter({
        status: 'uploaded',
        progress: 100,
        fileName: item.fileName,
        previewUri: item.uri,
        publicUrl: storedUrl,
        privateRef: uploaded.privateRef,
        assetId: uploaded.assetId,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to upload image.';
      setter((prev) => ({
        ...prev,
        status: 'failed',
        progress: 0,
        error: msg,
      }));
      openUploadErrorModal(
        target === 'logo' ? 'Store Logo Upload Failed' : 'Store Banner Upload Failed',
        msg,
        () => handleUploadStoreImage(target)
      );
    }
  };

  const handleUploadKycDoc = async (docKey: string, backendDocType: KycDocBackendType) => {
    try {
      const picked = await OwnerMediaService.pickKycDocument();
      if (!picked) return;
      setDocUploads((prev) => ({
        ...prev,
        [docKey]: {
          status: 'uploading',
          progress: 15,
          fileName: picked.fileName,
          previewUri: picked.mimeType.startsWith('image/') ? picked.uri : undefined,
        },
      }));
      const uploaded = await OwnerMediaService.uploadMediaItem(picked, 'KYC_DOCUMENT', (pct) => {
        setDocUploads((prev) => ({
          ...prev,
          [docKey]: { ...prev[docKey], status: 'uploading', progress: pct },
        }));
      });
      const fileUrl = uploaded.privateRef || `asset://${uploaded.assetId}`;
      if (seller) {
        await OwnerShopService.addKycDoc({
          docType: backendDocType,
          fileUrl,
          mimeType: picked.mimeType,
        });
        setDocUploads((prev) => ({
          ...prev,
          [docKey]: {
            status: 'uploaded',
            progress: 100,
            fileName: picked.fileName,
            previewUri: picked.mimeType.startsWith('image/') ? picked.uri : undefined,
            privateRef: uploaded.privateRef,
            assetId: uploaded.assetId,
            mimeType: picked.mimeType,
            backendDocType,
            pendingAttach: false,
          },
        }));
        await onSellerUpdated();
      } else {
        // Seller profile row is created when GymDeck Vault is saved; queue doc attachment seamlessly.
        setDocUploads((prev) => ({
          ...prev,
          [docKey]: {
            status: 'uploaded',
            progress: 100,
            fileName: picked.fileName,
            previewUri: picked.mimeType.startsWith('image/') ? picked.uri : undefined,
            privateRef: uploaded.privateRef,
            assetId: uploaded.assetId,
            mimeType: picked.mimeType,
            backendDocType,
            pendingAttach: true,
          },
        }));
      }
    } catch (err: any) {
      const msg = err?.message || 'Unable to upload document.';
      setDocUploads((prev) => ({
        ...prev,
        [docKey]: {
          ...prev[docKey],
          status: 'failed',
          progress: 0,
          error: msg,
        },
      }));
      openUploadErrorModal('Document Upload Failed', msg, () =>
        handleUploadKycDoc(docKey, backendDocType)
      );
    }
  };

  const handleStep1Continue = async () => {
    const errs: Record<string, string> = {};
    const cleanBusiness = businessName.trim();
    const cleanDisplay = displayName.trim();
    const cleanOwner = ownerName.trim();
    const cleanEmail = businessEmail.trim();
    const cleanMobile = registeredMobile.replace(/[^0-9]/g, '');
    const cleanPan = pan.trim().toUpperCase();
    const cleanGstin = gstin.trim().toUpperCase();
    const cleanFssai = fssaiNumber.trim();
    const cleanCity = city.trim();
    const cleanState = stateName.trim();
    const cleanPin = pincode.trim();

    if (cleanBusiness.length < 2) errs.businessName = 'Enter legal business name (min 2 chars).';
    if (cleanDisplay.length < 2) errs.displayName = 'Enter store display name (min 2 chars).';
    if (cleanOwner.length < 2) errs.ownerName = 'Enter owner or proprietor name.';
    if (!EMAIL_RE.test(cleanEmail)) errs.businessEmail = 'Enter a valid business email.';
    if (cleanMobile.length < 10) errs.registeredMobile = 'Enter a valid 10-digit mobile number.';
    if (!seller?.panMasked && !PAN_RE.test(cleanPan)) {
      errs.pan = 'Enter a valid 10-character PAN (e.g., ABCDE1234F).';
    } else if (cleanPan && !PAN_RE.test(cleanPan)) {
      errs.pan = 'PAN must be 10 characters (e.g., ABCDE1234F).';
    }
    if (cleanGstin && !GSTIN_RE.test(cleanGstin)) {
      errs.gstin = 'Enter a valid 15-character GSTIN.';
    }
    if (selectedCategories.length === 0) {
      errs.categories = 'Select at least one business category.';
    }
    if (requiresFssai && cleanFssai && !FSSAI_RE.test(cleanFssai)) {
      errs.fssaiNumber = 'FSSAI license number must be 14 digits.';
    }
    if (!cleanState) errs.stateName = 'Enter business state.';
    if (!cleanCity) errs.city = 'Enter business city.';
    if (!PIN_RE.test(cleanPin)) errs.pincode = 'Enter a valid 6-digit PIN code.';
    if (completeAddress.trim().length < 6) errs.completeAddress = 'Enter complete business address.';

    if (Object.keys(errs).length > 0) {
      if (BYPASS_STORE_DETAILS_VALIDATION) {
        // Test bypass: jump straight to KYC & Vault without blocking on empty mandatory fields.
        setFieldErrors({});
        handleSaveDraft();
        goToStep(2);
        return;
      }
      triggerFieldErrors(errs);
      scrollToFirstInvalidField(errs);
      return;
    }

    setSubmittingStep(true);
    setValidationBanner(null);
    try {
      await OwnerShopService.applySeller({
        businessName: cleanBusiness,
        displayName: cleanDisplay,
        pan: cleanPan || 'ABCDE1234F',
        gstin: cleanGstin || null,
        fssaiNumber: cleanFssai || null,
        city: cleanCity,
        state: cleanState,
        pincode: cleanPin,
        businessType,
        ownerName: cleanOwner,
        businessEmail: cleanEmail,
        registeredMobile: cleanMobile,
        categories: selectedCategories,
        storeLogoUrl: logoMedia.publicUrl || logoMedia.privateRef || null,
        storeBannerUrl: bannerMedia.publicUrl || bannerMedia.privateRef || null,
        signature,
        country: country.trim() || 'India',
        addressLine: completeAddress.trim(),
        landmark: landmark.trim() || null,
      });
      await onSellerUpdated();
      handleSaveDraft();
      goToStep(2);
    } catch (err: any) {
      Alert.alert(
        'Unable to Save Store Details',
        err?.message || 'Please check your business details and try again.'
      );
    } finally {
      setSubmittingStep(false);
    }
  };

  const handleStep2Continue = async () => {
    const errs: Record<string, string> = {};
    const hasPanDoc =
      Boolean(seller?.kycDocuments?.some((d) => d.docType === 'PAN')) ||
      docUploads.PAN?.status === 'uploaded';
    const hasBankDoc =
      Boolean(seller?.kycDocuments?.some((d) => d.docType === 'CANCELLED_CHEQUE')) ||
      docUploads.CANCELLED_CHEQUE?.status === 'uploaded';

    if (!hasPanDoc && !seller) {
      // Note: PAN doc upload requires seller record first if backend enforces seller existence.
      // Let's persist seller profile first via applySeller before document upload if needed,
      // or validate banking fields here!
    }

    const cleanHolder = accountHolderName.trim();
    const cleanBank = bankName.trim();
    const cleanAcc = accountNumber.trim();
    const cleanConfirmAcc = confirmAccountNumber.trim();
    const cleanIfsc = ifscCode.trim().toUpperCase();
    const cleanUpi = upiId.trim();

    if (cleanHolder.length < 2) errs.accountHolderName = 'Enter account holder name.';
    if (cleanBank.length < 2) errs.bankName = 'Enter bank name.';

    const hasExistingBank = Boolean(seller?.payoutBankAccountLast4);
    if (!hasExistingBank || cleanAcc.length > 0) {
      if (cleanAcc.length < 9) errs.accountNumber = 'Enter valid bank account number.';
      if (cleanAcc !== cleanConfirmAcc) {
        errs.confirmAccountNumber = 'Account numbers do not match.';
      }
    }
    if (!IFSC_RE.test(cleanIfsc)) {
      errs.ifscCode = 'Enter a valid 11-character IFSC (e.g., HDFC0001248).';
    }
    if (cleanUpi && !UPI_RE.test(cleanUpi)) {
      errs.upiId = 'Enter a valid UPI VPA (e.g., store@okicici) or leave blank.';
    }
    if (requiresFssai && fssaiNumber.trim() && !FSSAI_RE.test(fssaiNumber.trim())) {
      errs.fssaiNumberStep2 = 'FSSAI license must be 14 digits.';
    }

    if (Object.keys(errs).length > 0) {
      if (BYPASS_STORE_DETAILS_VALIDATION) {
        // Test bypass: move to Review & Launch without blocking on empty mandatory fields.
        setFieldErrors({});
        handleSaveDraft();
        goToStep(3);
        return;
      }
      triggerFieldErrors(errs, 'Please complete the required GymDeck Vault fields highlighted below.');
      return;
    }

    const effectivePan = pan.trim().toUpperCase();
    if (!effectivePan && !seller?.panMasked) {
      if (BYPASS_STORE_DETAILS_VALIDATION) {
        setFieldErrors({});
        handleSaveDraft();
        goToStep(3);
        return;
      }
      triggerFieldErrors(
        { pan: 'PAN is required.' },
        'Business PAN is required in Step 1 before saving your Vault.'
      );
      goToStep(1);
      return;
    }

    setSubmittingStep(true);
    setValidationBanner(null);
    try {
      if (effectivePan || (!seller && cleanAcc)) {
        await OwnerShopService.applySeller({
          businessName: businessName.trim(),
          displayName: displayName.trim(),
          pan: effectivePan || 'ABCDE1234F',
          gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
          fssaiNumber: fssaiNumber.trim() || null,
          payoutUpiVpa: cleanUpi || null,
          payoutBankAccount: cleanAcc || null,
          payoutBankIfsc: cleanIfsc,
          payoutBankBeneficiary: cleanHolder,
          city: city.trim() || null,
          state: stateName.trim() || null,
          pincode: pincode.trim() || null,
          businessType,
          ownerName: ownerName.trim() || null,
          businessEmail: businessEmail.trim() || null,
          registeredMobile: registeredMobile.trim() || null,
          categories: selectedCategories,
          storeLogoUrl: logoMedia.publicUrl || logoMedia.privateRef || null,
          storeBannerUrl: bannerMedia.publicUrl || bannerMedia.privateRef || null,
          signature,
          country: country.trim() || 'India',
          addressLine: completeAddress.trim() || null,
          landmark: landmark.trim() || null,
        });
        const pendingEntries = Object.entries(docUploads).filter(
          ([, slot]) => slot.pendingAttach && slot.backendDocType && (slot.privateRef || slot.assetId)
        );
        for (const [docKey, slot] of pendingEntries) {
          await OwnerShopService.addKycDoc({
            docType: slot.backendDocType!,
            fileUrl: slot.privateRef || `asset://${slot.assetId}`,
            mimeType: slot.mimeType || 'application/pdf',
          });
          setDocUploads((prev) => ({
            ...prev,
            [docKey]: { ...prev[docKey], pendingAttach: false },
          }));
        }
        await onSellerUpdated();
      }
      if (!hasPanDoc && !hasBankDoc) {
        // Warn gently if PAN document hasn't been uploaded yet, while allowing Step 3 review
        // (Step 3 enforces uploaded PAN document before final submission)
      }
      handleSaveDraft();
      goToStep(3);
    } catch (err: any) {
      Alert.alert(
        'Unable to Save Vault',
        err?.message || 'Please check your PAN, GSTIN, and bank details and try again.'
      );
    } finally {
      setSubmittingStep(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (submittingStep) return;

    const hasPanDoc =
      Boolean(seller?.kycDocuments?.some((d) => d.docType === 'PAN')) ||
      docUploads.PAN?.status === 'uploaded';

    if (!BYPASS_STORE_DETAILS_VALIDATION) {
      if (!hasPanDoc) {
        openPanRequiredModal();
        return;
      }

      if (!enableSelfDelivery && !enableOwnCourier) {
        Alert.alert(
          'Fulfilment Required',
          'Please enable at least one fulfilment method (Own Courier or GymDeck Courier).'
        );
        return;
      }

      if (!consentAccuracy || !consentAgreement || !consentCommission || !consentQuality) {
        Alert.alert(
          'Seller Acknowledgements Required',
          'Please review and confirm all four Seller Agreement acknowledgements before submitting.'
        );
        return;
      }
    }

    setSubmittingStep(true);
    try {
      const cleanAcc = accountNumber.trim();
      const cleanIfsc = ifscCode.trim().toUpperCase();
      const cleanUpi = upiId.trim();
      const cleanHolder = accountHolderName.trim();
      const cleanPanRaw = pan.trim().toUpperCase();
      const cleanGstinRaw = gstin.trim().toUpperCase();
      const cleanFssaiRaw = fssaiNumber.trim();

      const validBankPair = cleanAcc.length >= 6 && IFSC_RE.test(cleanIfsc);
      const validUpi = Boolean(cleanUpi && UPI_RE.test(cleanUpi));
      const hasExistingPayout = Boolean(
        seller?.payoutUpiVpaMasked || seller?.payoutBankAccountLast4
      );
      const effectiveUpi = validUpi
        ? cleanUpi
        : !validBankPair && !hasExistingPayout && BYPASS_STORE_DETAILS_VALIDATION
          ? 'test-seller@okaxis'
          : !BYPASS_STORE_DETAILS_VALIDATION && cleanUpi
            ? cleanUpi
            : null;
      const effectivePan = PAN_RE.test(cleanPanRaw)
        ? cleanPanRaw
        : BYPASS_STORE_DETAILS_VALIDATION
          ? 'ABCDE1234F'
          : cleanPanRaw;
      const effectiveGstin =
        !cleanGstinRaw
          ? null
          : !BYPASS_STORE_DETAILS_VALIDATION || GSTIN_RE.test(cleanGstinRaw)
            ? cleanGstinRaw
            : null;
      const effectiveFssai =
        !cleanFssaiRaw
          ? null
          : !BYPASS_STORE_DETAILS_VALIDATION || FSSAI_RE.test(cleanFssaiRaw)
            ? cleanFssaiRaw
            : null;

      const cleanBizName =
        businessName.trim() || seller?.businessName || user?.gymName || 'GymDeck Partner Store';
      const cleanDispName =
        displayName.trim() || seller?.displayName || user?.gymName || cleanBizName;

      await OwnerShopService.applySeller({
        businessName: cleanBizName,
        displayName: cleanDispName,
        pan: effectivePan,
        gstin: effectiveGstin,
        fssaiNumber: effectiveFssai,
        payoutUpiVpa: effectiveUpi,
        payoutBankAccount: validBankPair || (!BYPASS_STORE_DETAILS_VALIDATION && cleanAcc) ? cleanAcc : null,
        payoutBankIfsc: validBankPair || (!BYPASS_STORE_DETAILS_VALIDATION && cleanAcc && cleanIfsc) ? cleanIfsc : null,
        payoutBankBeneficiary: cleanHolder || cleanBizName,
        city: city.trim() || null,
        state: stateName.trim() || null,
        pincode: pincode.trim() || null,
        businessType,
        ownerName: ownerName.trim() || null,
        businessEmail: businessEmail.trim() || null,
        registeredMobile: registeredMobile.trim() || null,
        categories: selectedCategories,
        storeLogoUrl: logoMedia.publicUrl || logoMedia.privateRef || null,
        storeBannerUrl: bannerMedia.publicUrl || bannerMedia.privateRef || null,
        signature,
        country: country.trim() || 'India',
        addressLine: completeAddress.trim() || null,
        landmark: landmark.trim() || null,
        fulfilmentPrefs: {
          enableSelfDelivery,
          enableOwnCourier,
          defaultFulfilment,
          processingTime,
          operatingDays,
          pickupAvailable,
          returnAddressSame,
          customReturnAddress: returnAddressSame ? null : customReturnAddress.trim() || null,
          acceptCounterReturns,
          cancelBeforeDispatch,
        },
        agreementsAccepted: true,
      });

      const pendingEntries = Object.entries(docUploads).filter(
        ([, slot]) => slot.pendingAttach && slot.backendDocType && (slot.privateRef || slot.assetId)
      );
      for (const [docKey, slot] of pendingEntries) {
        await OwnerShopService.addKycDoc({
          docType: slot.backendDocType!,
          fileUrl: slot.privateRef || `asset://${slot.assetId}`,
          mimeType: slot.mimeType || 'application/pdf',
        });
        setDocUploads((prev) => ({
          ...prev,
          [docKey]: { ...prev[docKey], pendingAttach: false },
        }));
      }

      if (pendingEntries.length === 0 && !hasPanDoc && BYPASS_STORE_DETAILS_VALIDATION) {
        await OwnerShopService.addKycDoc({
          docType: 'PAN',
          fileUrl: 'https://test.gymdeck.local/kyc-pending-verification.pdf',
          mimeType: 'application/pdf',
        });
      }

      const submitted = await OwnerShopService.submitSellerReview();
      setSubmittedSeller(submitted);
      await onSellerUpdated();
      draftStorage?.delete(DRAFT_KEY);
      onGoToDashboard();
    } catch (err: any) {
      Alert.alert(
        'Submission Failed',
        err?.message || 'Unable to submit store application. Please verify all steps and try again.'
      );
    } finally {
      setSubmittingStep(false);
    }
  };

  const handleHeaderBack = () => {
    if (step === 1 || step === 4) {
      onExitToShop();
    } else if (step === 2) {
      goToStep(1);
    } else if (step === 3) {
      goToStep(2);
    }
  };

  const toggleCategory = (cat: string) => {
    clearFieldError('categories');
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  // Document checklist based on business type and categories
  const conditionalDocs = useMemo(() => {
    const docs: Array<{
      key: string;
      backendType: KycDocBackendType;
      title: string;
      reason: string;
      formats: string;
      required: boolean;
    }> = [
      {
        key: 'PAN',
        backendType: 'PAN',
        title: 'Business / Proprietor PAN Card',
        reason: 'Mandatory tax identity verification for marketplace payouts.',
        formats: 'PDF, JPG, PNG · Max 10 MB',
        required: true,
      },
    ];

    if (isIndividualOrPartnership) {
      docs.push({
        key: 'IDENTITY_PROOF',
        backendType: 'ADDRESS_PROOF',
        title: 'Proprietor Identity Proof (Passport / Voter ID / Aadhaar)',
        reason: 'Required for sole proprietor or partner identity verification.',
        formats: 'PDF, JPG, PNG · Max 10 MB',
        required: false,
      });
    }

    if (Boolean(gstin.trim()) || Boolean(seller?.gstin)) {
      docs.push({
        key: 'GST_CERT',
        backendType: 'GST_CERT',
        title: 'GST Registration Certificate',
        reason: 'Required because your store has a GSTIN.',
        formats: 'PDF, JPG, PNG · Max 10 MB',
        required: true,
      });
    }

    if (isRegisteredEntity) {
      docs.push({
        key: 'BIZ_REG',
        backendType: 'ADDRESS_PROOF',
        title: 'Business Registration Certificate (COI / Partnership Deed)',
        reason: `Required for ${businessType} entity verification.`,
        formats: 'PDF, JPG, PNG · Max 10 MB',
        required: false,
      });
    }

    docs.push({
      key: 'ADDRESS_PROOF',
      backendType: 'ADDRESS_PROOF',
      title: 'Business Address Proof',
      reason: 'Utility bill, rent agreement, or commercial establishment proof.',
      formats: 'PDF, JPG, PNG · Max 10 MB',
      required: false,
    });

    if (requiresFssai) {
      docs.push({
        key: 'FSSAI_LICENSE',
        backendType: 'FSSAI_LICENSE',
        title: 'FSSAI License / Registration',
        reason: 'Mandatory for selling supplements, protein, or nutrition products.',
        formats: 'PDF, JPG, PNG · Max 10 MB',
        required: true,
      });
    }

    docs.push({
      key: 'OTHER_DOC',
      backendType: 'ADDRESS_PROOF',
      title: 'Brand Authorisation / Product Certifications (Optional)',
      reason: 'Upload distributor letter or lab certifications if applicable.',
      formats: 'PDF, JPG, PNG · Max 10 MB',
      required: false,
    });

    return docs;
  }, [isIndividualOrPartnership, gstin, seller?.gstin, isRegisteredEntity, businessType, requiresFssai]);

  const progressPct = step === 1 ? 33 : step === 2 ? 67 : 100;

  const renderInput = ({
    label,
    required,
    errorKey,
    value,
    onChangeText,
    placeholder,
    icon: Icon,
    autoCapitalize = 'none',
    keyboardType = 'default',
    maxLength,
    multiline,
    secureTextEntry,
    rightElement,
    hint,
  }: {
    label: string;
    required?: boolean;
    errorKey?: string;
    value: string;
    onChangeText: (t: string) => void;
    placeholder: string;
    icon: React.ComponentType<any>;
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    keyboardType?: 'default' | 'email-address' | 'number-pad' | 'phone-pad';
    maxLength?: number;
    multiline?: boolean;
    secureTextEntry?: boolean;
    rightElement?: React.ReactNode;
    hint?: string;
  }) => {
    const errMsg = errorKey ? fieldErrors[errorKey] : undefined;
    return (
      <View
        ref={(node) => {
          if (errorKey) fieldRefs.current[errorKey] = node;
        }}
        collapsable={false}
      >
      <Animated.View
        style={[
          styles.fieldWrap,
          errMsg ? { transform: [{ translateX: shakeAnim }] } : undefined,
        ]}
      >
        <View style={styles.labelRow}>
          <Text style={[styles.fieldLabel, { color: ink }]}>
            {label}
            {required ? <Text style={{ color: BRAND_ORANGE }}> *</Text> : null}
          </Text>
        </View>
        <View
          style={[
            styles.inputBox,
            {
              backgroundColor: errMsg
                ? isDark
                  ? 'rgba(239,68,68,0.08)'
                  : '#FEF2F2'
                : surface,
              borderColor: errMsg ? '#EF4444' : border,
              borderWidth: errMsg ? 1.4 : 1,
              minHeight: multiline ? 88 : 46,
              alignItems: multiline ? 'flex-start' : 'center',
              paddingTop: multiline ? 10 : 0,
            },
          ]}
        >
          <View style={multiline ? { marginTop: 3 } : undefined}>
            <Icon size={16} color={errMsg ? '#EF4444' : muted} strokeWidth={2} />
          </View>
          <TextInput
            value={value}
            onChangeText={(txt) => {
              onChangeText(txt);
              if (errorKey) clearFieldError(errorKey);
            }}
            placeholder={placeholder}
            placeholderTextColor={muted}
            autoCapitalize={autoCapitalize}
            keyboardType={keyboardType}
            maxLength={maxLength}
            multiline={multiline}
            secureTextEntry={secureTextEntry}
            textAlignVertical={multiline ? 'top' : 'center'}
            style={[
              styles.textInput,
              {
                color: ink,
                height: multiline ? 70 : 44,
              },
            ]}
          />
          {rightElement}
        </View>
        {errMsg ? (
          <Text style={styles.inlineError}>{errMsg}</Text>
        ) : hint ? (
          <Text style={[styles.fieldHint, { color: muted }]}>{hint}</Text>
        ) : null}
      </Animated.View>
      </View>
    );
  };

  const bannerTitle =
    step === 1
      ? 'Create Your Store'
      : step === 2
        ? 'KYC & Vault'
        : step === 3
          ? 'Review & Launch'
          : 'Application Submitted';
  const bannerSubtitle =
    step === 1
      ? 'Brand identity, tax & direct payouts'
      : step === 2
        ? 'Encrypted verification via GymDeck Vault'
        : step === 3
          ? 'Confirm profile & launch store'
          : 'Store application received';

  const heroW = Math.max(headerWidth, 300);
  const heroH = Math.max(headerHeight, 120);

  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      {/* Fixed Previous-Design Branded Dark Obsidian + GymDeck Orange Header Banner */}
      <View
        onLayout={(e) => {
          const nextW = Math.round(e.nativeEvent.layout.width);
          const nextH = Math.round(e.nativeEvent.layout.height);
          if (nextW > 120 && nextH > 80 && (Math.abs(nextW - headerWidth) > 1 || Math.abs(nextH - headerHeight) > 1)) {
            setHeaderWidth(nextW);
            setHeaderHeight(nextH);
          }
        }}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          overflow: 'hidden',
          borderBottomLeftRadius: 24,
          borderBottomRightRadius: 24,
        }}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={heroW} height={heroH}>
            <Defs>
              <SvgLinearGradient id="createHeroBg" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#161311" />
                <Stop offset="62%" stopColor="#1E1815" />
                <Stop offset="100%" stopColor="#2B180F" />
              </SvgLinearGradient>
              <SvgRadialGradient id="createHeroGlow" cx="82%" cy="48%" r="54%">
                <Stop offset="0%" stopColor="#F4511E" stopOpacity="0.38" />
                <Stop offset="55%" stopColor="#EA580C" stopOpacity="0.14" />
                <Stop offset="100%" stopColor="#161311" stopOpacity="0" />
              </SvgRadialGradient>
            </Defs>
            <Rect x={0} y={0} width={heroW} height={heroH} fill="url(#createHeroBg)" />
            <Rect x={0} y={0} width={heroW} height={heroH} fill="url(#createHeroGlow)" />
            <Circle cx={heroW - 58} cy={insets.top + 54} r={70} stroke="#FB923C" strokeWidth={1} opacity={0.14} />
            <Circle cx={heroW - 58} cy={insets.top + 54} r={98} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.05} />
            <Line x1={0} y1={heroH - 0.8} x2={heroW} y2={heroH - 0.8} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
          </Svg>
        </View>

        <View
          style={{
            paddingTop: insets.top + 12,
            paddingHorizontal: 16,
            minHeight: 142 + insets.top,
            paddingBottom: 22,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            zIndex: 20,
          }}
        >
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <TouchableOpacity
              onPress={handleHeaderBack}
              activeOpacity={0.7}
              hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={{
                width: 34,
                height: 40,
                alignItems: 'flex-start',
                justifyContent: 'center',
              }}
            >
              <ChevronLeft size={26} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 9.5,
                  fontWeight: '800',
                  letterSpacing: 1.2,
                  color: '#FB923C',
                }}
              >
                GYMDECK SELLER STUDIO
              </Text>
              <Text
                style={{
                  fontSize: 21,
                  fontWeight: '900',
                  letterSpacing: -0.5,
                  color: '#FFFFFF',
                  marginTop: 1,
                }}
                numberOfLines={1}
              >
                {bannerTitle}
              </Text>
              <Text style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 2 }} numberOfLines={1}>
                {bannerSubtitle}
              </Text>
            </View>
          </View>

          {/* Realistic 3D Storefront, Seller & Customer Graphic */}
          <View
            pointerEvents="none"
            style={{
              width: 112,
              height: 112,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: -4,
              marginVertical: -6,
            }}
          >
            <Image
              source={HERO_CREATE_STORE_IMG}
              style={{ width: 112, height: 112 }}
              resizeMode="contain"
            />
          </View>
        </View>
      </View>

      {/* Fixed 3-Step Registration Stepper with Outreach Channels Outline Border */}
      {step < 4 ? (
        <View
          onLayout={(e) => {
            const nextW = Math.round(e.nativeEvent.layout.width);
            const nextH = Math.round(e.nativeEvent.layout.height);
            if (nextW > 120 && nextH > 24 && (Math.abs(nextW - stepperWidth) > 1 || Math.abs(nextH - stepperHeight) > 1)) {
              setStepperWidth(nextW);
              setStepperHeight(nextH);
            }
          }}
          style={{
            position: 'absolute',
            top: headerHeight + 10,
            left: 16,
            right: 16,
            zIndex: 18,
            backgroundColor: bg,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 11,
            overflow: 'hidden',
          }}
        >
          {/* Fading outline SVG border matching Outreach Channels */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width={Math.max(stepperWidth, 240)} height={Math.max(stepperHeight, 40)}>
              <Defs>
                <SvgLinearGradient id="stepperOutlineGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={isDark ? '#60A5FA' : '#94A3B8'} stopOpacity="0.95" />
                  <Stop offset="45%" stopColor={isDark ? '#334155' : '#CBD5E1'} stopOpacity="0.72" />
                  <Stop offset="85%" stopColor={isDark ? '#334155' : '#CBD5E1'} stopOpacity="0.28" />
                  <Stop offset="100%" stopColor={isDark ? '#334155' : '#CBD5E1'} stopOpacity="0" />
                </SvgLinearGradient>
              </Defs>
              <Rect
                x={0.75}
                y={0.75}
                width={Math.max(stepperWidth, 240) - 1.5}
                height={Math.max(stepperHeight, 40) - 1.5}
                rx={15.25}
                ry={15.25}
                stroke="url(#stepperOutlineGrad)"
                strokeWidth={1.3}
                fill="none"
              />
            </Svg>
          </View>
          <View style={styles.stepperRow}>

            {[
              { num: 1 as const, label: 'Store Details' },
              { num: 2 as const, label: 'KYC & Vault' },
              { num: 3 as const, label: 'Review & Launch' },
            ].map((st, idx) => {
              const done = step > st.num;
              const active = step === st.num;
              return (
                <React.Fragment key={st.num}>
                  <TouchableOpacity
                    onPress={() => {
                      if (done) goToStep(st.num);
                    }}
                    disabled={!done}
                    activeOpacity={0.75}
                    style={styles.stepNode}
                  >
                    <View
                      style={[
                        styles.stepCircle,
                        {
                          backgroundColor: done
                            ? '#10B981'
                            : active
                              ? BRAND_ORANGE
                              : subtleBg,
                          borderColor: done
                            ? '#10B981'
                            : active
                              ? BRAND_ORANGE
                              : border,
                        },
                      ]}
                    >
                      {done ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                      ) : (
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '800',
                            color: active ? '#FFFFFF' : muted,
                          }}
                        >
                          {st.num}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.stepNodeLabel,
                        {
                          color: active ? ink : done ? '#10B981' : muted,
                          fontWeight: active ? '800' : '600',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                  {idx < 2 ? (
                    <View
                      style={[
                        styles.stepLine,
                        { backgroundColor: done ? '#10B981' : border },
                      ]}
                    />
                  ) : null}
                </React.Fragment>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Scrollable Onboarding Content */}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        bounces
        alwaysBounceVertical
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: headerHeight + (step < 4 ? stepperHeight + 22 : 16),
          paddingBottom: Math.max(insets.bottom + 84, 100),
          paddingHorizontal: 16,
          alignItems: 'center',
        }}
      >
        <View ref={contentRef} collapsable={false} style={styles.contentColumn}>

          {/* ================================================================ */}
          {/* STEP 01: STORE DETAILS                                           */}
          {/* ================================================================ */}
          {step === 1 ? (
            <View style={styles.stepBody}>
              {/* A. Business Information */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>A. Business Information</Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Legal entity details and tax registration
                    </Text>
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Legal Business Name',
                      required: true,
                      errorKey: 'businessName',
                      value: businessName,
                      onChangeText: setBusinessName,
                      placeholder: 'e.g., IronForge Nutrition Pvt Ltd',
                      icon: Building2,
                      autoCapitalize: 'words',
                    })}
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Store Display Name',
                      required: true,
                      errorKey: 'displayName',
                      value: displayName,
                      onChangeText: setDisplayName,
                      placeholder: 'e.g., IronForge Store',
                      icon: Store,
                      autoCapitalize: 'words',
                    })}
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    <View style={styles.fieldWrap}>
                      <Text style={[styles.fieldLabel, { color: ink }]}>
                        Business Type <Text style={{ color: BRAND_ORANGE }}>*</Text>
                      </Text>
                      <TouchableOpacity
                        onPress={openBusinessTypeModal}
                        activeOpacity={0.8}
                        style={[
                          styles.inputBox,
                          {
                            backgroundColor: surface,
                            borderColor: border,
                            borderWidth: 1,
                            height: 46,
                            justifyContent: 'space-between',
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                          <FileText size={16} color={muted} />
                          <Text style={{ fontSize: 13.5, fontWeight: '600', color: ink }} numberOfLines={1}>
                            {businessType}
                          </Text>
                        </View>
                        {showBusinessTypeModal ? (
                          <ChevronUp size={16} color={BRAND_ORANGE} strokeWidth={2.4} />
                        ) : (
                          <ChevronDown size={16} color={muted} strokeWidth={2.2} />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Owner / Proprietor Name',
                      required: true,
                      errorKey: 'ownerName',
                      value: ownerName,
                      onChangeText: setOwnerName,
                      placeholder: 'Full legal name',
                      icon: User,
                      autoCapitalize: 'words',
                    })}
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Business Email',
                      required: true,
                      errorKey: 'businessEmail',
                      value: businessEmail,
                      onChangeText: setBusinessEmail,
                      placeholder: 'store@business.com',
                      icon: Mail,
                      keyboardType: 'email-address',
                    })}
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Registered Mobile Number',
                      required: true,
                      errorKey: 'registeredMobile',
                      value: registeredMobile,
                      onChangeText: setRegisteredMobile,
                      placeholder: '10-digit mobile number',
                      icon: Phone,
                      keyboardType: 'phone-pad',
                      maxLength: 13,
                    })}
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Business PAN Number',
                      required: !seller?.panMasked,
                      errorKey: 'pan',
                      value: pan,
                      onChangeText: (t) => setPan(t.toUpperCase()),
                      placeholder: seller?.panMasked ? `On file (${seller.panMasked})` : 'ABCDE1234F',
                      icon: CreditCard,
                      autoCapitalize: 'characters',
                      maxLength: 10,
                      rightElement: PAN_RE.test(pan.trim().toUpperCase()) ? (
                        <Text style={styles.validTag}>VALID</Text>
                      ) : null,
                    })}
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'GSTIN Number',
                      errorKey: 'gstin',
                      value: gstin,
                      onChangeText: (t) => setGstin(t.toUpperCase()),
                      placeholder: '15-character GSTIN',
                      icon: FileText,
                      autoCapitalize: 'characters',
                      maxLength: 15,
                      rightElement: GSTIN_RE.test(gstin.trim().toUpperCase()) ? (
                        <Text style={styles.validTag}>VALID</Text>
                      ) : null,
                    })}
                  </View>
                </View>

                {/* Business Category Custom Multi-Select Dropdown */}
                <View style={styles.fieldWrap}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.fieldLabel, { color: ink }]}>
                      Business Category <Text style={{ color: BRAND_ORANGE }}>*</Text>
                    </Text>
                    <Text style={[styles.optionalTag, { color: muted }]}>
                      {selectedCategories.length > 0
                        ? `${selectedCategories.length} selected`
                        : 'Select one or more'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={openCategoryModal}
                    activeOpacity={0.8}
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: surface,
                        borderColor: fieldErrors.categories ? '#EF4444' : border,
                        borderWidth: fieldErrors.categories ? 1.5 : 1,
                        height: 46,
                        justifyContent: 'space-between',
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <Tag size={16} color={selectedCategories.length > 0 ? BRAND_ORANGE : muted} />
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '600',
                          color: selectedCategories.length > 0 ? ink : muted,
                          flex: 1,
                        }}
                        numberOfLines={1}
                      >
                        {selectedCategories.length > 0
                          ? selectedCategories.join(', ')
                          : 'Choose business categories'}
                      </Text>
                    </View>
                    {showCategoryModal ? (
                      <ChevronUp size={16} color={BRAND_ORANGE} strokeWidth={2.4} />
                    ) : (
                      <ChevronDown size={16} color={muted} strokeWidth={2.2} />
                    )}
                  </TouchableOpacity>

                  {fieldErrors.categories ? (
                    <Text style={styles.inlineError}>{fieldErrors.categories}</Text>
                  ) : null}
                </View>

                {requiresFssai ? (
                  renderInput({
                    label: 'FSSAI License Number',
                    required: false,
                    errorKey: 'fssaiNumber',
                    value: fssaiNumber,
                    onChangeText: setFssaiNumber,
                    placeholder: '14-digit FSSAI registration / license number',
                    icon: ShieldCheck,
                    keyboardType: 'number-pad',
                    maxLength: 14,
                    hint: 'Optional — applicable if selling ingestible supplements, protein, beverages, or eatables.',
                  })
                ) : null}
              </View>

              {/* B. Store Profile */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>B. Store Profile</Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      This information helps customers identify your business in the GymDeck Member App.
                    </Text>
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  {/* Store Logo Upload */}
                  <View style={[styles.uploadTile, { borderColor: border, backgroundColor: subtleBg }, isTwoCol && styles.gridHalf]}>
                    <View style={styles.uploadTileHeader}>
                      <Text style={[styles.fieldLabel, { color: ink }]}>Store Logo</Text>
                      <Text style={{ fontSize: 10.5, color: muted }}>JPG/PNG/WebP · Max 5 MB</Text>
                    </View>
                    {logoMedia.previewUri ? (
                      <View style={styles.previewRow}>
                        <Image source={{ uri: logoMedia.previewUri }} style={styles.logoPreview} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: ink }} numberOfLines={1}>
                            {logoMedia.fileName}
                          </Text>
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color:
                                logoMedia.status === 'uploaded'
                                  ? '#10B981'
                                  : logoMedia.status === 'failed'
                                    ? '#EF4444'
                                    : BRAND_ORANGE,
                            }}
                          >
                            {logoMedia.status === 'uploading'
                              ? `Uploading ${logoMedia.progress}%`
                              : logoMedia.status === 'uploaded'
                                ? 'Uploaded'
                                : logoMedia.error || 'Failed'}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                            <TouchableOpacity
                              onPress={() => handleUploadStoreImage('logo')}
                              activeOpacity={0.85}
                              style={[styles.pillBtn, { backgroundColor: BRAND_ORANGE }]}
                            >
                              <Text style={styles.pillBtnText}>Replace</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setLogoMedia({ status: 'idle', progress: 0 })}
                              activeOpacity={0.85}
                              style={[styles.pillBtn, { backgroundColor: '#DC2626' }]}
                            >
                              <Text style={styles.pillBtnText}>Remove</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => handleUploadStoreImage('logo')}
                        activeOpacity={0.8}
                        style={[styles.uploadDropBtn, { borderColor: border, backgroundColor: surface }]}
                      >
                        <ImageIcon size={18} color={BRAND_ORANGE} />
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: ink }}>
                          Upload Store Logo
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Store Banner Upload */}
                  <View style={[styles.uploadTile, { borderColor: border, backgroundColor: subtleBg }, isTwoCol && styles.gridHalf]}>
                    <View style={styles.uploadTileHeader}>
                      <Text style={[styles.fieldLabel, { color: ink }]}>Store Banner</Text>
                      <Text style={{ fontSize: 10.5, color: muted }}>16:9 JPG/PNG · Max 5 MB</Text>
                    </View>
                    {bannerMedia.previewUri ? (
                      <View style={styles.previewRow}>
                        <Image source={{ uri: bannerMedia.previewUri }} style={styles.bannerPreview} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: ink }} numberOfLines={1}>
                            {bannerMedia.fileName}
                          </Text>
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color:
                                bannerMedia.status === 'uploaded'
                                  ? '#10B981'
                                  : bannerMedia.status === 'failed'
                                    ? '#EF4444'
                                    : BRAND_ORANGE,
                            }}
                          >
                            {bannerMedia.status === 'uploading'
                              ? `Uploading ${bannerMedia.progress}%`
                              : bannerMedia.status === 'uploaded'
                                ? 'Uploaded'
                                : bannerMedia.error || 'Failed'}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                            <TouchableOpacity
                              onPress={() => handleUploadStoreImage('banner')}
                              activeOpacity={0.85}
                              style={[styles.pillBtn, { backgroundColor: BRAND_ORANGE }]}
                            >
                              <Text style={styles.pillBtnText}>Replace</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setBannerMedia({ status: 'idle', progress: 0 })}
                              activeOpacity={0.85}
                              style={[styles.pillBtn, { backgroundColor: '#DC2626' }]}
                            >
                              <Text style={styles.pillBtnText}>Remove</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => handleUploadStoreImage('banner')}
                        activeOpacity={0.8}
                        style={[styles.uploadDropBtn, { borderColor: border, backgroundColor: surface }]}
                      >
                        <Upload size={18} color={BRAND_ORANGE} />
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: ink }}>
                          Upload Store Banner
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <SignaturePreviewField
                  isDark={isDark}
                  signature={signature}
                  onOpenModal={() => setShowSignatureModal(true)}
                />
              </View>

              {/* C. Business Address */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>C. Business Address</Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Registered commercial address for invoices &amp; compliance
                    </Text>
                  </View>
                </View>

                {/* Row 1: Country | State (Always side-by-side) */}
                <View style={[styles.gridRow, styles.gridTwoCol]}>
                  <View style={styles.gridHalf}>
                    {renderInput({
                      label: 'Country',
                      required: true,
                      value: country,
                      onChangeText: setCountry,
                      placeholder: 'India',
                      icon: MapPin,
                      autoCapitalize: 'words',
                    })}
                  </View>
                  <View style={styles.gridHalf}>
                    {renderInput({
                      label: 'State',
                      required: true,
                      errorKey: 'stateName',
                      value: stateName,
                      onChangeText: setStateName,
                      placeholder: 'e.g., Karnataka',
                      icon: MapPin,
                      autoCapitalize: 'words',
                    })}
                  </View>
                </View>

                {/* Row 2: City (with auto-suggest) | PIN Code (with auto-detect) */}
                <View style={[styles.gridRow, styles.gridTwoCol]}>
                  <View style={styles.gridHalf}>
                    {renderInput({
                      label: 'City',
                      required: true,
                      errorKey: 'city',
                      value: city,
                      onChangeText: handleCityTextChange,
                      placeholder: 'e.g., Bengaluru',
                      icon: Building2,
                      autoCapitalize: 'words',
                    })}
                    {showCitySuggestions && citySuggestions.length > 0 ? (
                      <View style={[styles.inlineSuggestBox, { backgroundColor: surface, borderColor: border }]}>
                        {citySuggestions.map((item, idx) => (
                          <TouchableOpacity
                            key={item.city}
                            onPress={() => handleSelectCitySuggestion(item)}
                            activeOpacity={0.75}
                            style={[
                              styles.inlineSuggestItem,
                              idx < citySuggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: border },
                            ]}
                          >
                            <MapPin size={13} color={BRAND_ORANGE} />
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 12.5, fontWeight: '700', color: ink }} numberOfLines={1}>
                                {item.city}
                              </Text>
                              <Text style={{ fontSize: 10.5, color: muted }} numberOfLines={1}>
                                {item.state} · {item.pincode}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.gridHalf}>
                    {renderInput({
                      label: 'PIN Code',
                      required: true,
                      errorKey: 'pincode',
                      value: pincode,
                      onChangeText: handlePincodeTextChange,
                      placeholder: '6-digit PIN',
                      icon: MapPin,
                      keyboardType: 'number-pad',
                      maxLength: 6,
                      rightElement: pinLookupBusy ? (
                        <ActivityIndicator size="small" color={BRAND_ORANGE} />
                      ) : null,
                    })}
                  </View>
                </View>

                {/* Complete Business Address with Embedded Map Button + Live Suggestions */}
                <View style={{ gap: 4 }}>
                  {renderInput({
                    label: 'Complete Business Address',
                    required: true,
                    errorKey: 'completeAddress',
                    value: completeAddress,
                    onChangeText: (t) => {
                      setCompleteAddress(t);
                      setShowAddressSuggestions(t.trim().length >= 3);
                    },
                    placeholder: 'Floor, Building, Street, Locality',
                    icon: MapPin,
                    autoCapitalize: 'sentences',
                    multiline: true,
                    rightElement: (
                      <TouchableOpacity
                        onPress={() => {
                          setShowAddressSuggestions(false);
                          setMapPickerMode('address');
                        }}
                        activeOpacity={0.85}
                        style={[
                          styles.embeddedMapBtn,
                          {
                            backgroundColor: '#000000',
                            borderColor: '#000000',
                          },
                        ]}
                      >
                        <MapPin size={13} color="#FFFFFF" strokeWidth={2.3} />
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>Map</Text>
                      </TouchableOpacity>
                    ),
                  })}
                  {showAddressSuggestions && addressSuggestions.length > 0 ? (
                    <View style={[styles.inlineSuggestBox, { backgroundColor: surface, borderColor: border }]}>
                      {addressSuggestions.map((item, idx) => (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => {
                            setCompleteAddress(item.addressLine);
                            clearFieldError('completeAddress');
                            if (item.city) setCity(item.city);
                            if (item.state) setStateName(item.state);
                            if (item.pincode) setPincode(item.pincode);
                            if (item.landmark && !landmark.trim()) setLandmark(item.landmark);
                            setShowAddressSuggestions(false);
                          }}
                          activeOpacity={0.75}
                          style={[
                            styles.inlineSuggestItem,
                            idx < addressSuggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: border },
                          ]}
                        >
                          <MapPin size={14} color={BRAND_ORANGE} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: ink }} numberOfLines={1}>
                              {item.title}
                            </Text>
                            <Text style={{ fontSize: 11, color: muted }} numberOfLines={1}>
                              {item.subtitle}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                </View>

                {/* Landmark with Embedded Map Button + Live Suggestions */}
                <View style={{ gap: 4 }}>
                  {renderInput({
                    label: 'Landmark',
                    value: landmark,
                    onChangeText: (t) => {
                      setLandmark(t);
                      setShowLandmarkSuggestions(t.trim().length >= 2);
                    },
                    placeholder: 'Nearby landmark for courier pickup',
                    icon: MapPin,
                    autoCapitalize: 'words',
                    rightElement: (
                      <TouchableOpacity
                        onPress={() => {
                          setShowLandmarkSuggestions(false);
                          setMapPickerMode('landmark');
                        }}
                        activeOpacity={0.85}
                        style={[
                          styles.embeddedMapBtn,
                          {
                            backgroundColor: '#000000',
                            borderColor: '#000000',
                          },
                        ]}
                      >
                        <MapPin size={13} color="#FFFFFF" strokeWidth={2.3} />
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>Map</Text>
                      </TouchableOpacity>
                    ),
                  })}
                  {showLandmarkSuggestions && landmarkSuggestions.length > 0 ? (
                    <View style={[styles.inlineSuggestBox, { backgroundColor: surface, borderColor: border }]}>
                      {landmarkSuggestions.map((item, idx) => (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => {
                            setLandmark(item.landmark || item.title);
                            if (item.city && !city.trim()) setCity(item.city);
                            if (item.state && !stateName.trim()) setStateName(item.state);
                            if (item.pincode && !pincode.trim()) setPincode(item.pincode);
                            setShowLandmarkSuggestions(false);
                          }}
                          activeOpacity={0.75}
                          style={[
                            styles.inlineSuggestItem,
                            idx < landmarkSuggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: border },
                          ]}
                        >
                          <MapPin size={14} color={BRAND_ORANGE} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: ink }} numberOfLines={1}>
                              {item.landmark || item.title}
                            </Text>
                            <Text style={{ fontSize: 11, color: muted }} numberOfLines={1}>
                              {item.subtitle}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Step 1 Footer CTA */}
              <View style={styles.footerActionRow}>
                <TouchableOpacity
                  onPress={handleStep1Continue}
                  disabled={submittingStep}
                  activeOpacity={0.88}
                  style={[styles.primaryBtn, { flex: 1, opacity: submittingStep ? 0.7 : 1 }]}
                >
                  {submittingStep ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : null}
                  <Text style={styles.primaryBtnText}>
                    {submittingStep ? 'Saving Store Details...' : 'Save & Continue'}
                  </Text>
                  {!submittingStep ? (
                    <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
                  ) : null}
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* ================================================================ */}
          {/* STEP 02: KYC & VAULT                                             */}
          {/* ================================================================ */}
          {step === 2 ? (
            <View style={styles.stepBody}>
              {/* GymDeck Vault */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>GymDeck Vault</Text>
                    <Text style={[styles.sectionSub, { color: muted, lineHeight: 18 }]}>
                      Add your settlement account for payouts. Details are encrypted and used only for authorised disbursements.
                    </Text>
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Account Holder Name',
                      required: true,
                      errorKey: 'accountHolderName',
                      value: accountHolderName,
                      onChangeText: setAccountHolderName,
                      placeholder: 'As per bank records',
                      icon: User,
                      autoCapitalize: 'words',
                    })}
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Bank Name',
                      required: true,
                      errorKey: 'bankName',
                      value: bankName,
                      onChangeText: setBankName,
                      placeholder: 'e.g., HDFC Bank, ICICI Bank',
                      icon: Landmark,
                      autoCapitalize: 'words',
                    })}
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Account Number',
                      required: !seller?.payoutBankAccountLast4,
                      errorKey: 'accountNumber',
                      value: accountNumber,
                      onChangeText: setAccountNumber,
                      placeholder: seller?.payoutBankAccountLast4
                        ? `On file (••••${seller.payoutBankAccountLast4})`
                        : 'Enter account number',
                      icon: CreditCard,
                      keyboardType: 'number-pad',
                      maxLength: 20,
                      secureTextEntry: !showAccountNumber,
                      rightElement: (
                        <TouchableOpacity
                          onPress={() => setShowAccountNumber((p) => !p)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          {showAccountNumber ? (
                            <EyeOff size={16} color={muted} />
                          ) : (
                            <Eye size={16} color={muted} />
                          )}
                        </TouchableOpacity>
                      ),
                    })}
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Confirm Account Number',
                      required: !seller?.payoutBankAccountLast4 || accountNumber.length > 0,
                      errorKey: 'confirmAccountNumber',
                      value: confirmAccountNumber,
                      onChangeText: setConfirmAccountNumber,
                      placeholder: 'Re-enter account number',
                      icon: CreditCard,
                      keyboardType: 'number-pad',
                      maxLength: 20,
                      secureTextEntry: !showAccountNumber,
                      rightElement:
                        confirmAccountNumber.length > 0 &&
                        confirmAccountNumber === accountNumber ? (
                          <CheckCircle2 size={16} color="#10B981" />
                        ) : null,
                    })}
                  </View>
                </View>

                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'IFSC Code',
                      required: true,
                      errorKey: 'ifscCode',
                      value: ifscCode,
                      onChangeText: (t) => setIfscCode(t.toUpperCase()),
                      placeholder: 'e.g., HDFC0001248',
                      icon: Building2,
                      autoCapitalize: 'characters',
                      maxLength: 11,
                      rightElement: IFSC_RE.test(ifscCode.trim().toUpperCase()) ? (
                        <Text style={styles.validTag}>VALID</Text>
                      ) : null,
                    })}
                  </View>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    {renderInput({
                      label: 'Branch Name',
                      value: branchName,
                      onChangeText: setBranchName,
                      placeholder: 'e.g., Indiranagar Branch',
                      icon: MapPin,
                      autoCapitalize: 'words',
                    })}
                  </View>
                </View>

                {renderInput({
                  label: 'Business UPI ID',
                  errorKey: 'upiId',
                  value: upiId,
                  onChangeText: setUpiId,
                  placeholder: 'e.g., store@okicici',
                  icon: Wallet,
                  keyboardType: 'email-address',
                  hint: 'Optional secondary settlement handle.',
                })}
              </View>

              {/* Step 2 Footer CTA */}
              <View style={styles.footerActionRow}>
                <TouchableOpacity
                  onPress={() => goToStep(1)}
                  style={[styles.secondaryBtn, { borderColor: border, backgroundColor: surface }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: ink }]}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleStep2Continue}
                  disabled={submittingStep}
                  activeOpacity={0.88}
                  style={[styles.primaryBtn, { flex: 1 }]}
                >
                  <Text style={styles.primaryBtnText}>
                    {submittingStep ? 'Saving Vault...' : 'Save & Continue'}
                  </Text>
                  <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              {/* Security & Non-Custodial Policy FAQ Card (Exact Banking-tab visual design with bottom fade) */}
              <View
                style={[
                  styles.vaultFaqBlendCard,
                  {
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderBottomWidth: 0,
                  },
                ]}
              >
                <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Defs>
                    <SvgLinearGradient id="vaultPolicyFade" x1="0" y1="0" x2="0" y2="1">
                      <Stop
                        offset="0%"
                        stopColor={isDark ? '#1E293B' : '#FFFFFF'}
                        stopOpacity="1"
                      />
                      <Stop
                        offset="62%"
                        stopColor={isDark ? '#1E293B' : '#FFFFFF'}
                        stopOpacity="0.94"
                      />
                      <Stop
                        offset="100%"
                        stopColor={bg}
                        stopOpacity="0"
                      />
                    </SvgLinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100%" height="100%" fill="url(#vaultPolicyFade)" />
                </Svg>

                <View
                  style={[
                    styles.vaultFaqHeader,
                    {
                      borderBottomColor: isDark ? '#334155' : '#F1F5F9',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.vaultFaqIconBox,
                      { backgroundColor: '#09090B', borderColor: '#09090B' },
                    ]}
                  >
                    <Lock size={15} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.vaultFaqHeading, { color: ink }]}>
                      Security &amp; Non-Custodial Data Policy
                    </Text>
                    <Text style={[styles.vaultFaqSubheading, { color: muted }]}>
                      Zero-custody settlement safeguards
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 8, marginTop: 12 }}>
                  {VAULT_SECURITY_FAQS.map((item) => {
                    const expanded = expandedVaultFaqId === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setExpandedVaultFaqId(expanded ? null : item.id)}
                        activeOpacity={0.78}
                        style={[
                          styles.vaultFaqItem,
                          {
                            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <Text style={[styles.vaultFaqQ, { color: ink }]}>{item.q}</Text>
                          {expanded ? (
                            <ChevronUp
                              size={15}
                              color={isDark ? '#F8FAFC' : '#09090B'}
                              strokeWidth={2.3}
                            />
                          ) : (
                            <ChevronDown
                              size={15}
                              color={isDark ? '#F8FAFC' : '#09090B'}
                              strokeWidth={2.3}
                            />
                          )}
                        </View>
                        {expanded ? (
                          <Text style={[styles.vaultFaqA, { color: muted }]}>{item.a}</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}

          {/* ================================================================ */}
          {/* STEP 03: REVIEW & LAUNCH                                         */}
          {/* ================================================================ */}
          {step === 3 ? (
            (() => {
              const agreedCount = [
                consentAccuracy,
                consentAgreement,
                consentCommission,
                consentQuality,
              ].filter(Boolean).length;

              return (
                <View style={styles.stepBody}>
                  {/* 1. Shipping & Fulfilment (Open non-card editorial section) */}
                  <View style={[styles.launchFlatSection, { borderBottomColor: border }]}>
                    <View style={[styles.launchCardHeader, { borderBottomColor: border }]}>
                      <View
                        style={[
                          styles.launchDarkIconBox,
                          {
                            backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                          },
                        ]}
                      >
                        <Truck size={16} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.2} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.launchCardTitle, { color: ink }]}>
                          Shipping &amp; Fulfilment
                        </Text>
                        <Text style={[styles.launchCardSub, { color: muted }]}>
                          Choose how orders are packed, dispatched &amp; delivered
                        </Text>
                      </View>
                    </View>

                    {/* Side-by-Side Rounded Square Solid Animated Courier Buttons */}
                    <View style={styles.courierSquareRow}>
                      <FulfilmentCourierSquareCard
                        variant="own"
                        selected={selectedCourier === 'OWN_COURIER'}
                        onPress={() => {
                          setSelectedCourier('OWN_COURIER');
                          setEnableOwnCourier(true);
                          setDefaultFulfilment('OWN_COURIER');
                        }}
                      />
                      <FulfilmentCourierSquareCard
                        variant="gymdeck"
                        selected={selectedCourier === 'GYMDECK_COURIER'}
                        onPress={() => {
                          setSelectedCourier('GYMDECK_COURIER');
                          setEnableOwnCourier(true);
                          setDefaultFulfilment('OWN_COURIER');
                        }}
                      />
                    </View>

                    {/* Estimated Delivery Time Dropdown (Default: Within 5 days) */}
                    <View style={{ marginTop: 2 }}>
                      <Text style={[styles.fieldLabel, { color: ink, marginBottom: 6 }]}>
                        Estimated Delivery Time (Approx.)
                      </Text>
                      <TouchableOpacity
                        onPress={() => setShowDeliveryDropdown((prev) => !prev)}
                        activeOpacity={0.82}
                        accessibilityRole="button"
                        accessibilityLabel={`Estimated Delivery Time, ${processingTime}`}
                        style={[
                          styles.deliveryDropdownTrigger,
                          {
                            backgroundColor: surface,
                            borderColor: showDeliveryDropdown ? BRAND_ORANGE : border,
                          },
                        ]}
                      >
                        <Clock
                          size={16}
                          color={isDark ? '#F8FAFC' : '#0F172A'}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[
                            styles.deliveryDropdownValue,
                            { color: ink },
                          ]}
                        >
                          {processingTime}
                        </Text>
                        {showDeliveryDropdown ? (
                          <ChevronUp size={17} color={muted} strokeWidth={2.3} />
                        ) : (
                          <ChevronDown size={17} color={muted} strokeWidth={2.3} />
                        )}
                      </TouchableOpacity>
                      {showDeliveryDropdown ? (
                        <View
                          style={[
                            styles.deliveryDropdownMenu,
                            {
                              backgroundColor: surface,
                              borderColor: border,
                            },
                          ]}
                        >
                          {DELIVERY_TIME_OPTIONS.map((opt, idx) => {
                            const active = processingTime === opt;
                            return (
                              <TouchableOpacity
                                key={opt}
                                onPress={() => {
                                  setProcessingTime(opt);
                                  setShowDeliveryDropdown(false);
                                }}
                                activeOpacity={0.75}
                                style={[
                                  styles.deliveryDropdownOption,
                                  idx < DELIVERY_TIME_OPTIONS.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: border,
                                  },
                                  active && {
                                    backgroundColor: isDark
                                      ? 'rgba(244, 81, 30, 0.14)'
                                      : '#FFF7ED',
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.deliveryDropdownOptionText,
                                    {
                                      color: active ? BRAND_ORANGE : ink,
                                      fontWeight: active ? '800' : '600',
                                    },
                                  ]}
                                >
                                  {opt}
                                </Text>
                                {active ? (
                                  <Check size={15} color={BRAND_ORANGE} strokeWidth={2.8} />
                                ) : null}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      ) : null}
                      <Text style={{ fontSize: 11, color: muted, marginTop: 6 }}>
                        Approximate total time from order confirmation to delivery.
                      </Text>
                    </View>
                  </View>

                  {/* Required Acknowledgement Checkboxes */}
                  <View style={{ gap: 8 }}>
                    {[
                      {
                        checked: consentAccuracy,
                        toggle: () => setConsentAccuracy((p) => !p),
                        label: 'I confirm that the business information submitted is accurate.',
                      },
                      {
                        checked: consentAgreement,
                        toggle: () => setConsentAgreement((p) => !p),
                        label: 'I agree to the GymDeck Seller Agreement.',
                      },
                      {
                        checked: consentCommission,
                        toggle: () => setConsentCommission((p) => !p),
                        label: 'I acknowledge the applicable commission and settlement policies.',
                      },
                      {
                        checked: consentQuality,
                        toggle: () => setConsentQuality((p) => !p),
                        label: 'I agree to comply with marketplace product quality and legal requirements.',
                      },
                    ].map((c) => (
                      <TouchableOpacity
                        key={c.label}
                        onPress={c.toggle}
                        activeOpacity={0.8}
                        style={[
                          styles.launchConsentCard,
                          {
                            backgroundColor: c.checked
                              ? isDark
                                ? 'rgba(244,81,30,0.1)'
                                : '#FFF7ED'
                              : subtleBg,
                            borderColor: c.checked ? BRAND_ORANGE : border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.checkSquare,
                            {
                              backgroundColor: c.checked ? BRAND_ORANGE : 'transparent',
                              borderColor: c.checked ? BRAND_ORANGE : muted,
                            },
                          ]}
                        >
                          {c.checked ? <Check size={12} color="#FFFFFF" strokeWidth={2.8} /> : null}
                        </View>
                        <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 17.5, fontWeight: '700', color: ink }}>
                          {c.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Footer CTA */}
                  <View style={{ gap: 10, marginTop: 2 }}>
                    <View style={styles.footerActionRow}>
                      <TouchableOpacity
                        onPress={() => goToStep(2)}
                        style={[styles.secondaryBtn, { borderColor: border, backgroundColor: surface }]}
                      >
                        <Text style={[styles.secondaryBtnText, { color: ink }]}>Back</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleFinalSubmit}
                        disabled={submittingStep}
                        activeOpacity={0.88}
                        style={[styles.primaryBtn, { flex: 1, opacity: submittingStep ? 0.72 : 1 }]}
                      >
                        {submittingStep ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : null}
                        <Text style={styles.primaryBtnText}>
                          {submittingStep ? 'Submitting Application...' : 'Submit Store Application'}
                        </Text>
                        {!submittingStep ? (
                          <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
                        ) : null}
                      </TouchableOpacity>
                    </View>

                    <Text style={{ fontSize: 11.5, color: muted, textAlign: 'center', lineHeight: 16, paddingHorizontal: 8 }}>
                      Your application is reviewed by GymDeck Central. Store activation is typically completed within 24 hours.
                    </Text>
                  </View>

                  {/* Return & Cancellation Policy (Positioned below Back / Submit) */}
                  <View style={[styles.launchFlatSection, { borderBottomColor: border, marginTop: 6 }]}>
                    <View style={[styles.launchCardHeader, { borderBottomColor: border }]}>
                      <View
                        style={[
                          styles.launchDarkIconBox,
                          {
                            backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                          },
                        ]}
                      >
                        <ShieldCheck size={16} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.2} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.launchCardTitle, { color: ink }]}>
                          Return &amp; Cancellation Policy
                        </Text>
                        <Text style={[styles.launchCardSub, { color: muted }]}>
                          Buyer protection standards &amp; seller rules
                        </Text>
                      </View>
                    </View>

                    <View style={{ gap: 10 }}>
                      {[
                        {
                          lead: '7-Day Return Window',
                          text: 'Buyers can request returns for damaged, expired, or wrong items.',
                        },
                        {
                          lead: 'Fulfilment Errors',
                          text: 'Seller covers return/replacement shipping for verified issues.',
                        },
                        {
                          lead: 'Pre-Dispatch Cancel',
                          text: 'Orders may be cancelled before shipment handover without penalty.',
                        },
                        {
                          lead: 'Settlement Refunds',
                          text: 'Processed via GymDeck Settlement Ledger after inspection.',
                        },
                      ].map((row) => (
                        <View
                          key={row.lead}
                          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 9 }}
                        >
                          <CheckCircle2
                            size={14}
                            color={isDark ? '#F8FAFC' : '#0F172A'}
                            style={{ marginTop: 2 }}
                          />
                          <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 18, color: muted }}>
                            <Text style={{ fontWeight: '800', color: ink }}>{row.lead}: </Text>
                            {row.text}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Seller Agreement & Terms (Positioned below Return & Cancellation Policy) */}
                  <View style={[styles.launchFlatSection, { borderBottomWidth: 0 }]}>
                    <View style={[styles.launchCardHeader, { borderBottomColor: border }]}>
                      <View
                        style={[
                          styles.launchDarkIconBox,
                          {
                            backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                          },
                        ]}
                      >
                        <FileText size={16} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.2} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.launchCardTitle, { color: ink }]}>
                          Seller Agreement &amp; Terms
                        </Text>
                        <Text style={[styles.launchCardSub, { color: muted }]}>
                          Confirm policies to submit your storefront
                        </Text>
                      </View>
                    </View>

                    <View style={{ gap: 7 }}>
                      {POLICY_DOCS.map((pol) => {
                        const open = expandedPolicyId === pol.id;
                        return (
                          <TouchableOpacity
                            key={pol.id}
                            onPress={() => setExpandedPolicyId(open ? null : pol.id)}
                            activeOpacity={0.8}
                            style={[
                              styles.launchAccordionRow,
                              { backgroundColor: subtleBg, borderColor: border },
                            ]}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                              <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '800', color: ink }}>
                                {pol.title}
                              </Text>
                              {open ? (
                                <ChevronUp size={15} color={ink} strokeWidth={2.3} />
                              ) : (
                                <ChevronDown size={15} color={muted} strokeWidth={2.3} />
                              )}
                            </View>
                            {open ? (
                              <Text style={{ fontSize: 11.5, lineHeight: 17, color: muted, marginTop: 6 }}>
                                {pol.body}
                              </Text>
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              );
            })()
          ) : null}

          {/* ================================================================ */}
          {/* POST-SUBMISSION CONFIRMATION STATE                               */}
          {/* ================================================================ */}
          {step === 4 ? (
            <View style={[styles.sectionCard, { backgroundColor: surface, borderColor: border, alignItems: 'center', paddingVertical: 28 }]}>
              <View style={styles.confirmIconCircle}>
                <CheckCircle2 size={38} color="#10B981" strokeWidth={2.2} />
              </View>
              <Text style={[styles.confirmTitle, { color: ink }]}>
                Your Store Application Has Been Submitted!
              </Text>
              <Text style={[styles.confirmDesc, { color: muted }]}>
                Thank you for choosing GymDeck. Your application has been received and is awaiting verification.
              </Text>

              <View style={[styles.confirmBox, { backgroundColor: subtleBg, borderColor: border }]}>
                <View style={styles.confirmRow}>
                  <Text style={{ fontSize: 12, color: muted }}>Application Reference ID</Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: ink }}>
                    {submittedSeller?.id || seller?.id || 'Pending'}
                  </Text>
                </View>
                <View style={styles.confirmRow}>
                  <Text style={{ fontSize: 12, color: muted }}>Submission Date</Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: ink }}>
                    {new Date().toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                <View style={styles.confirmRow}>
                  <Text style={{ fontSize: 12, color: muted }}>Application Status</Text>
                  <View style={[styles.badgePill, { backgroundColor: '#FFF7ED' }]}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: BRAND_ORANGE }}>
                      {submittedSeller?.status || 'UNDER_REVIEW'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 4 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: ink }}>
                  Verification Checklist
                </Text>
                {[
                  'Store Identity & Business Profile submitted',
                  'KYC documents queued in GymDeck encrypted vault',
                  'GymDeck Vault settlement details recorded for review',
                  'Store activation pending GymDeck Central approval',
                ].map((pt) => (
                  <View key={pt} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={15} color="#10B981" />
                    <Text style={{ fontSize: 12, color: muted, flex: 1 }}>{pt}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={onGoToDashboard}
                activeOpacity={0.88}
                style={[styles.primaryBtn, { alignSelf: 'stretch', marginTop: 8 }]}
              >
                <Text style={styles.primaryBtnText}>Go to Seller Dashboard</Text>
                <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
              </TouchableOpacity>
            </View>
          ) : null}

          <BrandSignatureFooter isDark={isDark} />
        </View>
      </ScrollView>

      {/* Opaque band masking the header/stepper gutter so scrolled content
          never bleeds through the seam between the banner and the stepper. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: headerHeight + (step < 4 ? stepperHeight + 24 : 12),
          backgroundColor: bg,
          zIndex: 16,
        }}
      />

      {/* Custom Business Type Bottom Sheet (Filter & Sort Visits Visual Design) */}
      {showBusinessTypeModal && (
        <Modal
          visible={showBusinessTypeModal}
          transparent
          animationType="none"
          onRequestClose={closeBusinessTypeModal}
        >
          <View style={styles.modalRoot}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: typeBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={closeBusinessTypeModal}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[styles.dropdownSheetContainer, { transform: [{ translateY: typeTranslateY }] }]}
            >
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    paddingBottom: Math.max(insets.bottom, 18),
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View
                  style={[
                    styles.dropdownHeaderRow,
                    {
                      borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderBottomWidth: 1,
                      paddingBottom: 12,
                    },
                  ]}
                >
                  <View>
                    <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      LEGAL ENTITY STRUCTURE
                    </Text>
                    <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>
                      Select Business Type
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeBusinessTypeModal}
                    style={[
                      styles.dropdownCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        borderWidth: 1,
                        borderRadius: 5,
                        width: 30,
                        height: 30,
                      },
                    ]}
                  >
                    <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                  <View style={{ gap: 6, marginBottom: 4 }}>
                    {BUSINESS_TYPE_OPTIONS.map((opt, idx) => {
                      const isSelected = businessType === opt.label;
                      const IconComp = opt.icon;
                      const isLast = idx === BUSINESS_TYPE_OPTIONS.length - 1;
                      return (
                        <TouchableOpacity
                          key={opt.label}
                          onPress={() => {
                            setBusinessType(opt.label);
                            closeBusinessTypeModal();
                          }}
                          style={[
                            styles.filterOptionItem,
                            isSelected
                              ? {
                                  backgroundColor: isDark ? '#1E293B' : '#0F172A',
                                  borderColor: isDark ? '#334155' : '#0F172A',
                                  borderRadius: 12,
                                }
                              : {
                                  backgroundColor: 'transparent',
                                  borderColor: 'transparent',
                                  borderBottomWidth: isLast ? 0 : 1,
                                  borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                  borderRadius: 0,
                                },
                          ]}
                          activeOpacity={0.75}
                        >
                          <View style={styles.filterOptionIconWrap}>
                            <IconComp
                              size={17}
                              color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                              strokeWidth={2.2}
                            />
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text
                              style={[
                                styles.filterOptionLabel,
                                { color: isSelected ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                              ]}
                            >
                              {opt.label}
                            </Text>
                            <Text
                              style={[
                                styles.filterOptionDesc,
                                { color: isSelected ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B' },
                              ]}
                            >
                              {opt.desc}
                            </Text>
                          </View>
                          {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={2.8} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* Custom Business Category Multi-Select Bottom Sheet (Filter & Sort Visits Visual Design) */}
      {showCategoryModal && (
        <Modal
          visible={showCategoryModal}
          transparent
          animationType="none"
          onRequestClose={closeCategoryModal}
        >
          <View style={styles.modalRoot}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: catBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={closeCategoryModal}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[styles.dropdownSheetContainer, { transform: [{ translateY: catTranslateY }] }]}
            >
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    paddingBottom: Math.max(insets.bottom, 18),
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View
                  style={[
                    styles.dropdownHeaderRow,
                    {
                      borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderBottomWidth: 1,
                      paddingBottom: 12,
                    },
                  ]}
                >
                  <View>
                    <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      MARKETPLACE CATEGORIES · {selectedCategories.length} SELECTED
                    </Text>
                    <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>
                      Select Business Categories
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeCategoryModal}
                    style={[
                      styles.dropdownCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        borderWidth: 1,
                        borderRadius: 5,
                        width: 30,
                        height: 30,
                      },
                    ]}
                  >
                    <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
                  <View style={{ gap: 12, marginBottom: 6 }}>
                    {(['Consumables & Nutrition', 'Gear, Apparel & Merchandise'] as const).map((groupName) => {
                      const items = BUSINESS_CATEGORY_OPTIONS.filter((c) => c.group === groupName);
                      return (
                        <View key={groupName} style={{ gap: 6 }}>
                          <Text
                            style={[
                              styles.sheetSectionLabel,
                              { color: isDark ? '#94A3B8' : '#64748B' },
                            ]}
                          >
                            {groupName.toUpperCase()}
                          </Text>
                          {items.map((cat, idx) => {
                            const isSelected = selectedCategories.includes(cat.label);
                            const CatIcon = cat.icon;
                            const isLast = idx === items.length - 1;
                            return (
                              <TouchableOpacity
                                key={cat.label}
                                onPress={() => toggleCategory(cat.label)}
                                style={[
                                  styles.filterOptionItem,
                                  isSelected
                                    ? {
                                        backgroundColor: isDark ? '#1E293B' : '#0F172A',
                                        borderColor: isDark ? '#334155' : '#0F172A',
                                        borderRadius: 12,
                                      }
                                    : {
                                        backgroundColor: 'transparent',
                                        borderColor: 'transparent',
                                        borderBottomWidth: isLast ? 0 : 1,
                                        borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                        borderRadius: 0,
                                      },
                                ]}
                                activeOpacity={0.75}
                              >
                                <View style={styles.filterOptionIconWrap}>
                                  <CatIcon
                                    size={17}
                                    color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                                    strokeWidth={2.2}
                                  />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                  <Text
                                    style={[
                                      styles.filterOptionLabel,
                                      { color: isSelected ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                                    ]}
                                  >
                                    {cat.label}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.filterOptionDesc,
                                      { color: isSelected ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B' },
                                    ]}
                                  >
                                    {cat.desc}
                                  </Text>
                                </View>
                                {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={2.8} />}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                <View
                  style={[
                    styles.dropdownFooter,
                    { borderTopColor: isDark ? '#1E293B' : '#F1F5F9', paddingHorizontal: 0, paddingBottom: 0, marginTop: 8 },
                  ]}
                >
                  <TouchableOpacity
                    onPress={() => setSelectedCategories([])}
                    style={[
                      styles.secondaryBtn,
                      {
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        paddingHorizontal: 16,
                        height: 44,
                      },
                    ]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: isDark ? '#94A3B8' : '#64748B', fontSize: 13 }]}>
                      Clear
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={closeCategoryModal}
                    style={[styles.primaryBtn, { flex: 1, height: 44 }]}
                  >
                    <Text style={[styles.primaryBtnText, { fontSize: 13.5 }]}>
                      Done ({selectedCategories.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* e-Signature Draw / Create Modal */}
      <SellerSignatureModal
        visible={showSignatureModal}
        isDark={isDark}
        initialSignature={signature}
        defaultName={ownerName || user?.fullName || ''}
        onClose={() => setShowSignatureModal(false)}
        onSave={(sig) => setSignature(sig)}
      />

      {/* Interactive Map Picker Modal for Business Address & Landmark */}
      <AddressMapPickerModal
        visible={mapPickerMode !== null}
        isDark={isDark}
        mode={mapPickerMode || 'address'}
        cityHint={city}
        initialQuery={mapPickerMode === 'landmark' ? landmark : completeAddress}
        onClose={() => setMapPickerMode(null)}
        onConfirm={handleMapLocationConfirm}
      />

      {/* Custom Bottom-to-Top Animated Upload Failed Modal */}
      {uploadErrorModal && (
        <Modal
          visible={Boolean(uploadErrorModal)}
          transparent
          animationType="none"
          onRequestClose={() => closeUploadErrorModal()}
        >
          <View style={styles.modalRoot}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: errBackdropAnim, backgroundColor: 'rgba(15,23,42,0.52)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => closeUploadErrorModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[styles.dropdownSheetContainer, { transform: [{ translateY: errTranslateY }] }]}
            >
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    paddingBottom: Math.max(insets.bottom, 20),
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <AlertCircle size={24} color="#EF4444" strokeWidth={2.3} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: '900', letterSpacing: 0.9, color: '#EF4444' }}>
                      MEDIA UPLOAD ERROR
                    </Text>
                    <Text style={{ fontSize: 17, fontWeight: '900', color: ink, marginTop: 2 }}>
                      {uploadErrorModal.title}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => closeUploadErrorModal()}
                    style={[
                      styles.dropdownCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        borderWidth: 1,
                        borderRadius: 5,
                        width: 30,
                        height: 30,
                      },
                    ]}
                  >
                    <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <View
                  style={{
                    backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : '#FEF2F2',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(239,68,68,0.35)' : '#FECACA',
                    borderRadius: 12,
                    padding: 13,
                    marginBottom: 16,
                  }}
                >
                  <Text style={{ fontSize: 13, lineHeight: 19, fontWeight: '600', color: isDark ? '#FCA5A5' : '#991B1B' }}>
                    {uploadErrorModal.message}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => closeUploadErrorModal()}
                    style={[
                      styles.secondaryBtn,
                      {
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        paddingHorizontal: 18,
                        height: 46,
                      },
                    ]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: muted }]}>Dismiss</Text>
                  </TouchableOpacity>
                  {uploadErrorModal.onRetry ? (
                    <TouchableOpacity
                      onPress={() => {
                        const retry = uploadErrorModal.onRetry;
                        closeUploadErrorModal(retry);
                      }}
                      activeOpacity={0.88}
                      style={[styles.primaryBtn, { flex: 1, height: 46, backgroundColor: '#000000' }]}
                    >
                      <RefreshCw size={15} color="#FFFFFF" strokeWidth={2.3} />
                      <Text style={styles.primaryBtnText}>Try Again</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* Custom Bottom-to-Top Animated PAN Document Required Modal */}
      {showPanRequiredModal && (
        <Modal
          visible={showPanRequiredModal}
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={() => closePanRequiredModal()}
        >
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: panBackdropAnim, backgroundColor: 'rgba(15, 23, 42, 0.55)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => closePanRequiredModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[styles.dropdownSheetContainer, { transform: [{ translateY: panTranslateY }] }]}
              pointerEvents="box-none"
            >
              <TouchableWithoutFeedback>
                <View
                  style={[
                    styles.dropdownSheet,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      paddingBottom: Math.max(insets.bottom, 22),
                    },
                  ]}
                >
                  {/* Drag Handle */}
                  <View style={styles.dragHandleBar}>
                    <View
                      style={[
                        styles.dragHandle,
                        { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                      ]}
                    />
                  </View>

                  {/* Header (clean icon without square card background) */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingBottom: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                    }}
                  >
                    <FileText
                      size={24}
                      color={isDark ? '#F8FAFC' : '#0F172A'}
                      strokeWidth={2.2}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '900',
                          letterSpacing: 0.9,
                          color: BRAND_ORANGE,
                        }}
                      >
                        VERIFICATION REQUIRED
                      </Text>
                      <Text
                        style={{
                          fontSize: 18,
                          fontWeight: '900',
                          letterSpacing: -0.3,
                          color: ink,
                          marginTop: 1,
                        }}
                      >
                        PAN Document Required
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => closePanRequiredModal()}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={[
                        styles.dropdownCloseBtn,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          borderWidth: 1,
                          borderRadius: 16,
                          width: 32,
                          height: 32,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Close modal"
                    >
                      <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
                    </TouchableOpacity>
                  </View>

                  {/* Body */}
                  <View style={{ paddingVertical: 18, gap: 10 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        lineHeight: 20,
                        fontWeight: '600',
                        color: ink,
                      }}
                    >
                      Upload a clear copy of your business or proprietor PAN Card to submit your
                      seller application for GymDeck Central verification.
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        lineHeight: 17,
                        color: muted,
                        fontWeight: '500',
                      }}
                    >
                      Accepted formats: PDF, JPG, PNG · Max 10 MB · Stored securely in encrypted
                      private storage.
                    </Text>
                  </View>

                  {/* Full-width Primary Action (Later button removed) */}
                  <View
                    style={{
                      paddingTop: 14,
                      borderTopWidth: 1,
                      borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => closePanRequiredModal(() => handleUploadKycDoc('PAN', 'PAN'))}
                      activeOpacity={0.86}
                      style={[
                        styles.primaryBtn,
                        {
                          height: 48,
                          borderRadius: 12,
                          backgroundColor: BRAND_ORANGE,
                        },
                      ]}
                    >
                      <Upload size={16} color="#FFFFFF" strokeWidth={2.3} />
                      <Text style={[styles.primaryBtnText, { fontSize: 14 }]}>Upload PAN Card</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </Animated.View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  fixedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 34,
    height: 36,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: BRAND_ORANGE,
  },
  brandOverline: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.0,
    color: BRAND_ORANGE,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  draftBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  draftBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepperCard: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  stepperPlainWrap: {
    paddingVertical: 4,
  },
  stepperWrap: {
    gap: 6,
  },
  stepperMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepperMetaText: {
    fontSize: 11,
    fontWeight: '700',
  },
  stepperPctText: {
    fontSize: 11,
    fontWeight: '800',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  stepNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNodeLabel: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  stepLine: {
    flex: 1,
    minWidth: 6,
    height: 1.5,
    borderRadius: 1,
  },
  pillBtn: {
    minWidth: 76,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.2,
    color: '#FFFFFF',
  },
  contentColumn: {
    width: '100%',
    maxWidth: 860,
    gap: 14,
  },
  pageSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  alertStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stepBody: {
    gap: 26,
  },
  sectionCard: {
    paddingTop: 4,
    paddingBottom: 24,
    borderBottomWidth: 1,
    gap: 16,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  sectionSub: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  gridRow: {
    gap: 14,
  },
  gridTwoCol: {
    flexDirection: 'row',
    gap: 14,
  },
  gridHalf: {
    flex: 1,
  },
  fieldWrap: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  optionalTag: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 12,
    gap: 9,
  },
  textInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  inlineError: {
    fontSize: 11,
    fontWeight: '600',
    color: '#EF4444',
  },
  fieldHint: {
    fontSize: 11,
    lineHeight: 15,
  },
  validTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10B981',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  uploadTile: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  uploadTileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  uploadDropBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoPreview: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  bannerPreview: {
    width: 72,
    height: 44,
    borderRadius: 8,
  },
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  radioDotOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDotInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: BRAND_ORANGE,
  },
  kycDocCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  kycDocTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  kycUploadActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  securityBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  termsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  termCell: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  fulfilCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
  },
  checkSquare: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  policyRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  footerActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: BRAND_ORANGE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  confirmDesc: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 420,
  },
  confirmBox: {
    alignSelf: 'stretch',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
    padding: 0,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  sheetHandle: {
    width: 40,
    height: 4.5,
    borderRadius: 99,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  selectedTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dropdownSheetContainer: {
    justifyContent: 'flex-end',
  },
  dropdownSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  dragHandleBar: {
    alignItems: 'center',
    marginBottom: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  dropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dropdownKicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  dropdownTitle: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  dropdownCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  filterOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  filterOptionIconWrap: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterOptionDesc: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  dropdownHeaderIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownGroupTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    paddingHorizontal: 2,
  },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownCatIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: BRAND_ORANGE,
  },
  progressTrack: {
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(148,163,184,0.22)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: BRAND_ORANGE,
  },
  inlineSuggestBox: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 4,
  },
  inlineSuggestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  embeddedMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  vaultFaqBlendCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    marginTop: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  vaultFaqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  vaultFaqIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultFaqHeading: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  vaultFaqSubheading: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  vaultFaqItem: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  vaultFaqQ: {
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
  },
  vaultFaqA: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 17,
    marginTop: 6,
  },
  launchCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  launchCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  launchIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  launchCardSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  launchOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  launchOptionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchOptionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.15,
  },
  launchOptionDesc: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
    marginTop: 2,
  },
  launchMiniLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
    marginBottom: 7,
  },
  launchSegmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  launchSegmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchToggleGroup: {
    borderTopWidth: 1,
    marginTop: 2,
  },
  launchToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  launchPolicyList: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  launchPolicyBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  launchAccordionRow: {
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  launchConsentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  courierSquareRow: {
    flexDirection: 'row',
    gap: 12,
  },
  courierSquareCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 18,
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  courierSquareTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courierSquareCheck: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courierTruckStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  courierRoadTrack: {
    width: '92%',
    height: 8,
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 2,
  },
  courierRoadLine: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 1,
  },
  courierRoadDashRow: {
    position: 'absolute',
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  courierRoadDash: {
    width: 18,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
  },
  courierSquareFooter: {
    gap: 2,
  },
  courierSquareTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  courierSquareSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  launchFlatSection: {
    gap: 14,
    paddingBottom: 20,
    borderBottomWidth: 1,
  },
  launchDarkIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 13,
  },
  deliveryDropdownValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  deliveryDropdownMenu: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  deliveryDropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  deliveryDropdownOptionText: {
    fontSize: 13.5,
  },
});

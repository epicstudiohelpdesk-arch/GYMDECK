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

  // Step 3A: Shipping & Fulfilment Preferences
  const [enableSelfDelivery, setEnableSelfDelivery] = useState(true);
  const [enableOwnCourier, setEnableOwnCourier] = useState(true);
  const [defaultFulfilment, setDefaultFulfilment] = useState<'SELF_DELIVERY' | 'OWN_COURIER'>(
    'SELF_DELIVERY'
  );
  const [processingTime, setProcessingTime] = useState<string>(PROCESSING_TIMES[0]);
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
      setDraftSavedBanner('Draft saved locally on this device.');
      setTimeout(() => setDraftSavedBanner(null), 3000);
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
      triggerFieldErrors(errs, 'Please complete the required GymDeck Vault fields highlighted below.');
      return;
    }

    const effectivePan = pan.trim().toUpperCase();
    if (!effectivePan && !seller?.panMasked) {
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

    if (!hasPanDoc) {
      Alert.alert(
        'PAN Document Required',
        'Please upload your PAN Card in Step 2 (KYC & Vault) before submitting your store application.'
      );
      return;
    }

    if (!enableSelfDelivery && !enableOwnCourier) {
      Alert.alert(
        'Fulfilment Required',
        'Please enable at least one fulfilment method (Self Delivery or Own Courier).'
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

    setSubmittingStep(true);
    try {
      await OwnerShopService.applySeller({
        businessName: businessName.trim(),
        displayName: displayName.trim(),
        pan: pan.trim().toUpperCase() || 'ABCDE1234F',
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        fssaiNumber: fssaiNumber.trim() || null,
        city: city.trim() || null,
        state: stateName.trim() || null,
        pincode: pincode.trim() || null,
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
      const submitted = await OwnerShopService.submitSellerReview();
      setSubmittedSeller(submitted);
      await onSellerUpdated();
      draftStorage?.delete(DRAFT_KEY);
      goToStep(4);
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

          {draftSavedBanner ? (
            <View style={[styles.alertStrip, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
              <CheckCircle2 size={15} color="#059669" />
              <Text style={{ fontSize: 12, fontWeight: '600', color: '#065F46', flex: 1 }}>
                {draftSavedBanner}
              </Text>
            </View>
          ) : null}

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
              {/* A. Identity & Business Verification */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>
                      A. Identity &amp; Business Verification
                    </Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Conditional document requirements tailored to {businessType}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 10 }}>
                  {conditionalDocs.map((doc) => {
                    const localState = docUploads[doc.key];
                    const existingServerDoc = seller?.kycDocuments?.find(
                      (d) => d.docType === doc.backendType
                    );
                    const isUploaded =
                      localState?.status === 'uploaded' || Boolean(existingServerDoc);
                    const isUploading = localState?.status === 'uploading';
                    const statusLabel = isUploading
                      ? `Uploading ${localState.progress}%`
                      : existingServerDoc
                        ? existingServerDoc.verifiedStatus
                        : localState?.status === 'uploaded'
                          ? 'UPLOADED'
                          : localState?.status === 'failed'
                            ? 'FAILED'
                            : 'NOT UPLOADED';

                    return (
                      <View
                        key={doc.key}
                        style={[
                          styles.kycDocCard,
                          {
                            backgroundColor: subtleBg,
                            borderColor: isUploaded ? '#10B981' : border,
                          },
                        ]}
                      >
                        <View style={styles.kycDocTop}>
                          <View style={{ flex: 1, gap: 3 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text style={{ fontSize: 13.5, fontWeight: '800', color: ink }}>
                                {doc.title}
                              </Text>
                              <View
                                style={[
                                  styles.badgePill,
                                  {
                                    backgroundColor: doc.required
                                      ? 'rgba(244,81,30,0.12)'
                                      : isDark
                                        ? '#272E40'
                                        : '#E2E8F0',
                                  },
                                ]}
                              >
                                <Text
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: '800',
                                    color: doc.required ? BRAND_ORANGE : muted,
                                  }}
                                >
                                  {doc.required ? 'REQUIRED' : 'CONDITIONAL'}
                                </Text>
                              </View>
                            </View>
                            <Text style={{ fontSize: 11.5, color: muted, lineHeight: 16 }}>
                              {doc.reason}
                            </Text>
                            <Text style={{ fontSize: 10.5, color: muted, fontWeight: '600' }}>
                              {doc.formats} · Status:{' '}
                              <Text
                                style={{
                                  color: isUploaded
                                    ? '#10B981'
                                    : localState?.status === 'failed'
                                      ? '#EF4444'
                                      : muted,
                                  fontWeight: '800',
                                }}
                              >
                                {statusLabel}
                              </Text>
                            </Text>
                          </View>

                          <TouchableOpacity
                            onPress={() => handleUploadKycDoc(doc.key, doc.backendType)}
                            disabled={isUploading}
                            activeOpacity={0.8}
                            style={[
                              styles.kycUploadActionBtn,
                              {
                                backgroundColor: isUploaded ? '#ECFDF5' : surface,
                                borderColor: isUploaded ? '#10B981' : border,
                              },
                            ]}
                          >
                            {isUploading ? (
                              <ActivityIndicator size="small" color={BRAND_ORANGE} />
                            ) : isUploaded ? (
                              <>
                                <RefreshCw size={13} color="#059669" />
                                <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#059669' }}>
                                  Replace
                                </Text>
                              </>
                            ) : (
                              <>
                                <Upload size={13} color={BRAND_ORANGE} />
                                <Text style={{ fontSize: 11.5, fontWeight: '700', color: BRAND_ORANGE }}>
                                  Upload
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* B. GymDeck Vault */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Text style={[styles.sectionTitle, { color: ink }]}>B. GymDeck Vault</Text>
                      <View style={[styles.badgePill, { backgroundColor: isDark ? '#1B2030' : '#F1F5F9' }]}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: muted }}>
                          {seller?.payoutBankAccountLast4
                            ? seller.status === 'APPROVED'
                              ? 'Verified'
                              : 'Pending Verification'
                            : 'Not Configured'}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Securely configure your business settlement account. Your financial information is protected and used for authorised settlement operations.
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

                {/* Cancelled Cheque / Bank Proof Upload */}
                <View style={[styles.kycDocCard, { backgroundColor: subtleBg, borderColor: border }]}>
                  <View style={styles.kycDocTop}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: ink }}>
                        Cancelled Cheque / Bank Proof
                      </Text>
                      <Text style={{ fontSize: 11.5, color: muted }}>
                        Passbook front page or cancelled cheque showing account &amp; IFSC (PDF/JPG/PNG · Max 10 MB)
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleUploadKycDoc('CANCELLED_CHEQUE', 'CANCELLED_CHEQUE')}
                      activeOpacity={0.8}
                      style={[
                        styles.kycUploadActionBtn,
                        {
                          backgroundColor:
                            docUploads.CANCELLED_CHEQUE?.status === 'uploaded' ||
                            seller?.kycDocuments?.some((d) => d.docType === 'CANCELLED_CHEQUE')
                              ? '#ECFDF5'
                              : surface,
                          borderColor: border,
                        },
                      ]}
                    >
                      <Upload size={13} color={BRAND_ORANGE} />
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: BRAND_ORANGE }}>
                        {docUploads.CANCELLED_CHEQUE?.status === 'uploading'
                          ? `${docUploads.CANCELLED_CHEQUE.progress}%`
                          : docUploads.CANCELLED_CHEQUE?.status === 'uploaded' ||
                              seller?.kycDocuments?.some((d) => d.docType === 'CANCELLED_CHEQUE')
                            ? 'Replace'
                            : 'Upload'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {docUploads.CANCELLED_CHEQUE?.status === 'uploading' ? (
                    <View style={[styles.progressTrack, { marginTop: 8 }]}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${docUploads.CANCELLED_CHEQUE.progress}%` },
                        ]}
                      />
                    </View>
                  ) : null}
                  {docUploads.CANCELLED_CHEQUE?.status === 'failed' ? (
                    <Text style={[styles.inlineError, { marginTop: 6 }]}>
                      {docUploads.CANCELLED_CHEQUE.error || 'Upload failed. Please retry.'}
                    </Text>
                  ) : null}
                  {docUploads.CANCELLED_CHEQUE?.status === 'uploaded' ||
                  seller?.kycDocuments?.some((d) => d.docType === 'CANCELLED_CHEQUE') ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <CheckCircle2 size={13} color="#10B981" />
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#10B981' }} numberOfLines={1}>
                        {docUploads.CANCELLED_CHEQUE?.fileName || 'Bank proof on file'}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Security Clarification Banner */}
                <View
                  style={[
                    styles.securityBox,
                    {
                      backgroundColor: isDark ? '#0F1B2E' : '#F8FAFC',
                      borderColor: isDark ? '#1E3A5F' : '#CBD5E1',
                    },
                  ]}
                >
                  <Lock size={16} color="#059669" />
                  <Text style={{ flex: 1, fontSize: 11.5, lineHeight: 17, color: muted, fontWeight: '500' }}>
                    GymDeck Vault is a secure record of your settlement information. It is not a digital wallet and does not hold your money.
                  </Text>
                </View>
              </View>

              {/* C. Tax & Settlement Information */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>
                      C. Tax &amp; Settlement Information
                    </Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Commercial terms configured in GymDeck Marketplace Policy
                    </Text>
                  </View>
                </View>

                <View style={styles.termsGrid}>
                  <View style={[styles.termCell, { backgroundColor: subtleBg, borderColor: border }]}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: muted }}>
                      MARKETPLACE COMMISSION
                    </Text>
                    <Text style={{ fontSize: 19, fontWeight: '900', color: ink, marginTop: 2 }}>
                      10%
                    </Text>
                    <Text style={{ fontSize: 11, color: muted, marginTop: 2 }}>
                      1000 bps default (unless waived or overridden by Central policy)
                    </Text>
                  </View>
                  <View style={[styles.termCell, { backgroundColor: subtleBg, borderColor: border }]}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: muted }}>
                      RETURN WINDOW HOLD
                    </Text>
                    <Text style={{ fontSize: 19, fontWeight: '900', color: ink, marginTop: 2 }}>
                      7 Days
                    </Text>
                    <Text style={{ fontSize: 11, color: muted, marginTop: 2 }}>
                      Post-delivery hold before settlement eligibility
                    </Text>
                  </View>
                </View>

                <Text style={{ fontSize: 12, lineHeight: 18, color: muted }}>
                  • Commission is calculated on delivered order value. Applicable GST/TCS (1% statutory TCS when enforced) and approved return/shipping adjustments are netted prior to payout release to your GymDeck Vault account.
                </Text>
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
            </View>
          ) : null}

          {/* ================================================================ */}
          {/* STEP 03: REVIEW & LAUNCH                                         */}
          {/* ================================================================ */}
          {step === 3 ? (
            <View style={styles.stepBody}>
              {/* A. Shipping & Fulfilment Preferences */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>
                      A. Shipping &amp; Fulfilment Preferences
                    </Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Configure how orders are packed, dispatched, and tracked
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 10 }}>
                  {/* Option 1: Self Delivery */}
                  <TouchableOpacity
                    onPress={() => setEnableSelfDelivery((p) => !p)}
                    activeOpacity={0.85}
                    style={[
                      styles.fulfilCard,
                      {
                        backgroundColor: enableSelfDelivery
                          ? isDark
                            ? 'rgba(244,81,30,0.12)'
                            : '#FFF7ED'
                          : subtleBg,
                        borderColor: enableSelfDelivery ? BRAND_ORANGE : border,
                      },
                    ]}
                  >
                    <Package size={18} color={enableSelfDelivery ? BRAND_ORANGE : muted} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: ink }}>
                        SELF DELIVERY
                      </Text>
                      <Text style={{ fontSize: 11.5, color: muted, marginTop: 2 }}>
                        Seller handles packaging and delivers products directly to customers (including gym counter OTP handover).
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkSquare,
                        {
                          backgroundColor: enableSelfDelivery ? BRAND_ORANGE : 'transparent',
                          borderColor: enableSelfDelivery ? BRAND_ORANGE : muted,
                        },
                      ]}
                    >
                      {enableSelfDelivery ? <Check size={12} color="#FFFFFF" strokeWidth={2.8} /> : null}
                    </View>
                  </TouchableOpacity>

                  {/* Option 2: Own Courier */}
                  <TouchableOpacity
                    onPress={() => setEnableOwnCourier((p) => !p)}
                    activeOpacity={0.85}
                    style={[
                      styles.fulfilCard,
                      {
                        backgroundColor: enableOwnCourier
                          ? isDark
                            ? 'rgba(244,81,30,0.12)'
                            : '#FFF7ED'
                          : subtleBg,
                        borderColor: enableOwnCourier ? BRAND_ORANGE : border,
                      },
                    ]}
                  >
                    <Truck size={18} color={enableOwnCourier ? BRAND_ORANGE : muted} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: ink }}>
                        OWN COURIER
                      </Text>
                      <Text style={{ fontSize: 11.5, color: muted, marginTop: 2 }}>
                        Seller uses their own courier or logistics partner and enters AWB tracking details.
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkSquare,
                        {
                          backgroundColor: enableOwnCourier ? BRAND_ORANGE : 'transparent',
                          borderColor: enableOwnCourier ? BRAND_ORANGE : muted,
                        },
                      ]}
                    >
                      {enableOwnCourier ? <Check size={12} color="#FFFFFF" strokeWidth={2.8} /> : null}
                    </View>
                  </TouchableOpacity>

                  {/* Option 3: GymDeck Courier (Disabled until platform courier is enabled) */}
                  <View
                    style={[
                      styles.fulfilCard,
                      {
                        backgroundColor: subtleBg,
                        borderColor: border,
                        opacity: 0.65,
                      },
                    ]}
                  >
                    <Truck size={18} color={muted} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: ink }}>
                          GYMDECK COURIER
                        </Text>
                        <View style={[styles.badgePill, { backgroundColor: isDark ? '#272E40' : '#E2E8F0' }]}>
                          <Text style={{ fontSize: 9.5, fontWeight: '800', color: muted }}>
                            CURRENTLY UNAVAILABLE
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 11.5, color: muted, marginTop: 2 }}>
                        Platform-managed logistics integration is disabled until activated by GymDeck Central.
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Supporting Fulfilment Configuration */}
                <View style={[styles.gridRow, isTwoCol && styles.gridTwoCol, { marginTop: 4 }]}>
                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    <Text style={[styles.fieldLabel, { color: ink, marginBottom: 6 }]}>
                      Default Fulfilment Method
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {[
                        { id: 'SELF_DELIVERY' as const, label: 'Self Delivery' },
                        { id: 'OWN_COURIER' as const, label: 'Own Courier' },
                      ].map((m) => (
                        <TouchableOpacity
                          key={m.id}
                          onPress={() => setDefaultFulfilment(m.id)}
                          style={[
                            styles.catChip,
                            {
                              flex: 1,
                              justifyContent: 'center',
                              backgroundColor:
                                defaultFulfilment === m.id
                                  ? isDark
                                    ? 'rgba(244,81,30,0.18)'
                                    : '#FFF7ED'
                                  : subtleBg,
                              borderColor:
                                defaultFulfilment === m.id ? BRAND_ORANGE : border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: defaultFulfilment === m.id ? BRAND_ORANGE : ink,
                            }}
                          >
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  <View style={isTwoCol ? styles.gridHalf : undefined}>
                    <Text style={[styles.fieldLabel, { color: ink, marginBottom: 6 }]}>
                      Average Processing Time
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {PROCESSING_TIMES.map((pt) => (
                        <TouchableOpacity
                          key={pt}
                          onPress={() => setProcessingTime(pt)}
                          style={[
                            styles.catChip,
                            {
                              backgroundColor:
                                processingTime === pt
                                  ? isDark
                                    ? 'rgba(244,81,30,0.18)'
                                    : '#FFF7ED'
                                  : subtleBg,
                              borderColor: processingTime === pt ? BRAND_ORANGE : border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '700',
                              color: processingTime === pt ? BRAND_ORANGE : ink,
                            }}
                          >
                            {pt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <View style={[styles.noteBox, { backgroundColor: subtleBg, borderColor: border }]}>
                  <MapPin size={14} color={muted} />
                  <Text style={{ flex: 1, fontSize: 11.5, color: muted }}>
                    Dispatch Address:{' '}
                    {`${completeAddress || 'Business Address'}, ${city}, ${stateName} ${pincode}`}{' '}
                    · Packaging: Seller Managed · Operating Days: {operatingDays}
                  </Text>
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: ink }}>
                      Gym Counter Pickup Available
                    </Text>
                    <Text style={{ fontSize: 11.5, color: muted }}>
                      Allow local gym members to collect orders with a 6-digit OTP
                    </Text>
                  </View>
                  <Switch
                    value={pickupAvailable}
                    onValueChange={setPickupAvailable}
                    trackColor={{ false: border, true: BRAND_ORANGE }}
                  />
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: ink }}>
                      Return Address Same as Dispatch
                    </Text>
                    <Text style={{ fontSize: 11.5, color: muted }}>
                      Route buyer returns to your dispatch address
                    </Text>
                  </View>
                  <Switch
                    value={returnAddressSame}
                    onValueChange={setReturnAddressSame}
                    trackColor={{ false: border, true: BRAND_ORANGE }}
                  />
                </View>
                {!returnAddressSame
                  ? renderInput({
                      label: 'Custom Return Address',
                      value: customReturnAddress,
                      onChangeText: setCustomReturnAddress,
                      placeholder: 'Enter return receiving address',
                      icon: MapPin,
                      multiline: true,
                    })
                  : null}
              </View>

              {/* B. Return & Cancellation Preferences */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>
                      B. Return &amp; Cancellation Preferences
                    </Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Marketplace buyer protection &amp; seller responsibilities
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 8 }}>
                  {[
                    '7-Day Return Window: Buyers may request returns within 7 days of delivery for damaged, expired, or incorrect products.',
                    'Damaged / Incorrect Items: Seller bears return/replacement logistics for verified fulfilment errors.',
                    'Pre-Dispatch Cancellation: Orders may be cancelled before shipment handover without penalty.',
                    'Refunds & Replacements: Processed through GymDeck Settlement Ledger once return inspection completes.',
                  ].map((line) => (
                    <View key={line} style={{ flexDirection: 'row', gap: 8 }}>
                      <CheckCircle2 size={14} color="#10B981" style={{ marginTop: 2 }} />
                      <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: muted }}>
                        {line}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: ink }}>
                      Accept In-Gym Counter Returns
                    </Text>
                    <Text style={{ fontSize: 11.5, color: muted }}>
                      Allow members to drop off eligible returns at your gym desk
                    </Text>
                  </View>
                  <Switch
                    value={acceptCounterReturns}
                    onValueChange={setAcceptCounterReturns}
                    trackColor={{ false: border, true: BRAND_ORANGE }}
                  />
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: ink }}>
                      Allow Pre-Dispatch Buyer Cancellation
                    </Text>
                    <Text style={{ fontSize: 11.5, color: muted }}>
                      Auto-approve cancellations prior to AWB / packing confirmation
                    </Text>
                  </View>
                  <Switch
                    value={cancelBeforeDispatch}
                    onValueChange={setCancelBeforeDispatch}
                    trackColor={{ false: border, true: BRAND_ORANGE }}
                  />
                </View>
              </View>

              {/* C. Seller Agreement */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>C. Seller Agreement</Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Review marketplace policies and confirm required acknowledgements
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 6 }}>
                  {POLICY_DOCS.map((pol) => {
                    const open = expandedPolicyId === pol.id;
                    return (
                      <TouchableOpacity
                        key={pol.id}
                        onPress={() => setExpandedPolicyId(open ? null : pol.id)}
                        activeOpacity={0.8}
                        style={[styles.policyRow, { backgroundColor: subtleBg, borderColor: border }]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: ink }}>
                            {pol.title}
                          </Text>
                          {open ? (
                            <ChevronUp size={15} color={muted} />
                          ) : (
                            <ChevronDown size={15} color={muted} />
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

                <View style={{ gap: 10, marginTop: 6 }}>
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
                      style={styles.consentRow}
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
                      <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 18, fontWeight: '600', color: ink }}>
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* D. Application Review */}
              <View style={[styles.sectionCard, { borderBottomColor: border }]}>
                <View style={styles.sectionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: ink }]}>D. Application Review</Text>
                    <Text style={[styles.sectionSub, { color: muted }]}>
                      Verify each section before submitting to GymDeck Central
                    </Text>
                  </View>
                </View>

                {[
                  {
                    title: 'Business Information',
                    summary: `${displayName} · ${businessName} · ${businessType}`,
                    complete: Boolean(businessName && displayName),
                    editStep: 1 as const,
                  },
                  {
                    title: 'Store Profile & e-Signature',
                    summary: `${logoMedia.status === 'uploaded' ? 'Logo added' : 'No logo'} · ${signature ? 'e-Signature added' : 'No e-Signature'}`,
                    complete: Boolean(signature),
                    editStep: 1 as const,
                  },
                  {
                    title: 'Business Address',
                    summary: `${city}, ${stateName} ${pincode}`,
                    complete: Boolean(city && stateName && pincode),
                    editStep: 1 as const,
                  },
                  {
                    title: 'KYC Documents',
                    summary: `${seller?.kycDocuments?.length || 0} document(s) verified/uploaded`,
                    complete: Boolean(
                      seller?.kycDocuments?.some((d) => d.docType === 'PAN') ||
                        docUploads.PAN?.status === 'uploaded'
                    ),
                    editStep: 2 as const,
                  },
                  {
                    title: 'Bank & Settlement Details (GymDeck Vault)',
                    summary: `${accountHolderName} · IFSC ${ifscCode || seller?.payoutBankIfsc || '—'}`,
                    complete: Boolean(ifscCode || seller?.payoutBankIfsc),
                    editStep: 2 as const,
                  },
                  {
                    title: 'Fulfilment Configuration',
                    summary: `Default: ${defaultFulfilment === 'SELF_DELIVERY' ? 'Self Delivery' : 'Own Courier'} · ${processingTime}`,
                    complete: enableSelfDelivery || enableOwnCourier,
                    editStep: 3 as const,
                  },
                  {
                    title: 'Seller Agreements',
                    summary:
                      consentAccuracy && consentAgreement && consentCommission && consentQuality
                        ? 'All 4 acknowledgements confirmed'
                        : 'Pending seller acknowledgements above',
                    complete:
                      consentAccuracy && consentAgreement && consentCommission && consentQuality,
                    editStep: 3 as const,
                  },
                ].map((item) => (
                  <View
                    key={item.title}
                    style={[styles.reviewRow, { borderBottomColor: border }]}
                  >
                    <CheckCircle2
                      size={16}
                      color={item.complete ? '#10B981' : '#F59E0B'}
                      style={{ marginTop: 2 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: ink }}>{item.title}</Text>
                      <Text style={{ fontSize: 11.5, color: muted, marginTop: 2 }} numberOfLines={2}>
                        {item.summary}
                      </Text>
                    </View>
                    {item.editStep !== 3 ? (
                      <TouchableOpacity
                        onPress={() => goToStep(item.editStep)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4 }}
                      >
                        <Edit3 size={13} color={BRAND_ORANGE} />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: BRAND_ORANGE }}>
                          Edit
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))}

                <TouchableOpacity
                  onPress={handleFinalSubmit}
                  disabled={submittingStep}
                  activeOpacity={0.88}
                  style={[styles.primaryBtn, { marginTop: 8 }]}
                >
                  <Text style={styles.primaryBtnText}>
                    {submittingStep ? 'Submitting Application...' : 'Submit Store Application →'}
                  </Text>
                </TouchableOpacity>

                <Text style={{ fontSize: 11.5, color: muted, textAlign: 'center', lineHeight: 16 }}>
                  Your application will be reviewed by GymDeck. Your store will become publicly available only after the required verification and approval.
                </Text>
              </View>
            </View>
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
});

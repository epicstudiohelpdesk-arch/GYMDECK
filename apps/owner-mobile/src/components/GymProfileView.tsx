/**
 * GymDeck Owner Mobile - Gym Profile Workspace
 *
 * Designed to mirror Desktop Settings -> Gym Profile (GymProfile.jsx)
 * with well-structured cards, clean button rows, real QR Pass sync,
 * and per-gym persistent storage:
 * - Hero Cover & Overlapping Emblem + Gym Name / Tagline / Verified Badge
 * - 4 Segmented Tabs: General, Contact & Communication, Banking & Settlement, QR Passes
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
  ActivityIndicator,
  Alert,
  Share,
  Platform,
  Image,
  Animated,
  Easing,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { MMKV } from 'react-native-mmkv';
import Svg, { Rect, Defs, LinearGradient, Stop, Pattern, Path } from 'react-native-svg';
import {
  Building2,
  MessageSquare,
  Landmark,
  QrCode,
  BadgeCheck,
  MapPin,
  Globe,
  Clock,
  Layers,
  Lock,
  Plus,
  Trash2,
  Phone,
  Mail,
  MessageCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  ShieldCheck,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sliders,
  X,
  Save,
  Share2,
  ArrowLeft,
  Camera,
  User,
  Image as ImageIcon,
  Info,
} from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { apiClient } from '../services/api/client';
import { OwnerAttendanceService } from '../services/api/ownerAttendanceService';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../utils/qrMatrix';

const profileStorage = new MMKV({ id: 'gymdeck_gym_profile_storage' });

export type GymProfileTabId = 'General' | 'Contact' | 'Banking';

interface BranchItem {
  id: string;
  name: string;
  city: string;
  manager: string;
}

interface GymProfileState {
  name: string;
  tagline: string;
  businessType: string;
  foundedYear: string;
  description: string;
  website: string;
  subdomain: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  openingHours: string;
  closingHours: string;
  weekendOpening: string;
  weekendClosing: string;
  saturdayOpening: string;
  saturdayClosing: string;
  sundayOpening: string;
  sundayClosing: string;
  slotDurationMinutes: string;
  customDurations: string[];
  autoHolidayClosure: boolean;
  branches: BranchItem[];
  primaryPhone: string;
  email: string;
  whatsappNumber: string;
  upiHolder: string;
  upiId: string;
  inflowBankName: string;
  inflowAccountHolder: string;
  inflowAccountNumber: string;
  inflowIfsc: string;
  inflowAccountType: string;
  payoutBankName: string;
  payoutAccountHolder: string;
  payoutAccountNumber: string;
  payoutIfsc: string;
  qrCheckinEnabled: boolean;
  qrTurnstileRelay: boolean;
  qrAudibleChime: boolean;
  isPubliclyActive: boolean;
  coverPhotoUri?: string;
  profilePhotoUri?: string;
}

const BUSINESS_TYPES = [
  'Commercial Gym',
  'Boutique Studio',
  'CrossFit Box',
  'Martial Arts',
  'Wellness Club',
];

const SLOT_DURATIONS = ['60m', '90m', '120m'];

const ALL_INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman & Nicobar Islands', 'Chandigarh', 'Dadra & Nagar Haveli and Daman & Diu',
  'Delhi (NCT)', 'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

const NATIONAL_REGIONAL_HOLIDAYS = [
  { date: '26 Jan', name: 'Republic Day', type: 'National' },
  { date: '14 Mar', name: 'Holi / Doljatra', type: 'Regional' },
  { date: '14 Apr', name: 'Pohela Boishakh / Ambedkar Jayanti', type: 'Regional' },
  { date: '15 Aug', name: 'Independence Day', type: 'National' },
  { date: '02 Oct', name: 'Gandhi Jayanti', type: 'National' },
  { date: '20 Oct', name: 'Diwali / Kali Puja', type: 'Regional' },
  { date: '25 Dec', name: 'Christmas Day', type: 'National' },
];

const FOUNDED_YEARS = Array.from({ length: 2026 - 1950 + 1 }, (_, i) => String(2026 - i));

const COMMUNICATION_FAQS = [
  {
    id: 'delivery',
    q: 'How are notifications and receipts delivered to members?',
    a: 'Messages route through the verified channels configured above—WhatsApp receipts go directly to member WhatsApp, urgent voice/SMS alerts use your facility line, and invoices/welcome packets go via your official email.',
  },
  {
    id: 'channel',
    q: 'How do I update or deactivate a communication channel?',
    a: 'Edit or clear the phone number, WhatsApp number, or email above and tap Save Profile. Leaving any channel blank suspends automated dispatches on that rail.',
  },
  {
    id: 'privacy',
    q: 'How are member contact details protected?',
    a: 'All member records are stored with strict gym-level tenant isolation and zero-knowledge encryption, used solely for gym operations.',
  },
];

const NON_CUSTODIAL_FAQS = [
  {
    id: 'credentials',
    q: 'What banking credentials does GymDeck store?',
    a: 'GymDeck only stores public receiving identifiers (UPI VPA, IFSC, account holder name) needed for fee collection and payroll batch formatting. Netbanking passwords and OTPs are never stored.',
  },
  {
    id: 'settlement',
    q: 'Are member fees settled directly to my gym account?',
    a: 'Yes. UPI QR, cash, POS card swipes, and bank transfers settle directly with your merchant account with 0% GymDeck gateway surcharge.',
  },
];

interface SmoothBottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  isDark: boolean;
  bottomInset: number;
  children: React.ReactNode;
}

const SmoothBottomSheetModal: React.FC<SmoothBottomSheetModalProps> = ({
  visible,
  onClose,
  isDark,
  bottomInset,
  children,
}) => {
  const [rendered, setRendered] = useState(visible);
  const cachedChildrenRef = useRef<React.ReactNode>(children);
  if (visible) {
    cachedChildrenRef.current = children;
  }
  const slideAnim = useRef(new Animated.Value(420)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setRendered(true);
      slideAnim.setValue(420);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 9,
          tension: 70,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 420,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [visible, rendered, fadeAnim, slideAnim]);

  if (!rendered) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.photoSheetRoot}>
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View style={[styles.photoSheetBackdrop, { opacity: fadeAnim }]} />
        </TouchableWithoutFeedback>
        <Animated.View
          style={[
            styles.photoSheetCard,
            {
              backgroundColor: isDark ? '#18181B' : '#FFFFFF',
              borderColor: isDark ? '#27272A' : '#E2E8F0',
              paddingBottom: Math.max(bottomInset, 18),
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View
            style={[
              styles.photoSheetHandle,
              { backgroundColor: isDark ? '#3F3F46' : '#CBD5E1' },
            ]}
          />
          {visible ? children : cachedChildrenRef.current}
        </Animated.View>
      </View>
    </Modal>
  );
};

export interface GymProfileViewProps {
  isDark?: boolean;
  saveSignal?: number;
  section?: 'all' | 'header' | 'body';
  activeTab?: GymProfileTabId;
  onTabChange?: (tab: GymProfileTabId) => void;
  scrollY?: Animated.Value;
  liveHeroName?: string;
  liveHeroTagline?: string;
  onHeroPreviewChange?: (name: string, tagline: string) => void;
}

export const GymProfileView: React.FC<GymProfileViewProps> = ({
  isDark = false,
  saveSignal = 0,
  section = 'all',
  activeTab: controlledTab,
  onTabChange,
  scrollY: externalScrollY,
  liveHeroName,
  liveHeroTagline,
  onHeroPreviewChange,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const gymId = user?.gymId || 'default';
  const storageKey = `gymdeck_profile_v1_${gymId}`;

  const defaultState: GymProfileState = useMemo(
    () => ({
      name: user?.gymName || '',
      tagline: '',
      businessType: 'Commercial Gym',
      foundedYear: '',
      description: '',
      website: '',
      subdomain: `${(user?.gymCode || 'yourgym').toLowerCase().replace(/[^a-z0-9-]/g, '')}.gymdeck.app`,
      address: '',
      city: '',
      state: '',
      pincode: '',
      openingHours: '',
      closingHours: '',
      weekendOpening: '',
      weekendClosing: '',
      saturdayOpening: '',
      saturdayClosing: '',
      sundayOpening: '',
      sundayClosing: '',
      slotDurationMinutes: '',
      customDurations: [],
      autoHolidayClosure: false,
      branches: [],
      primaryPhone: user?.phoneNumber || '',
      email: user?.email || '',
      whatsappNumber: user?.phoneNumber || '',
      upiHolder: user?.gymName || user?.fullName || '',
      upiId: '',
      inflowBankName: '',
      inflowAccountHolder: user?.gymName || user?.fullName || '',
      inflowAccountNumber: '',
      inflowIfsc: '',
      inflowAccountType: 'Current Account',
      payoutBankName: '',
      payoutAccountHolder: user?.gymName || user?.fullName || '',
      payoutAccountNumber: '',
      payoutIfsc: '',
      qrCheckinEnabled: true,
      qrTurnstileRelay: true,
      qrAudibleChime: true,
      isPubliclyActive: true,
      coverPhotoUri: '',
      profilePhotoUri: '',
    }),
    [user?.gymName, user?.gymCode, user?.phoneNumber, user?.email, user?.fullName]
  );

  const [form, setForm] = useState<GymProfileState>(() => {
    try {
      const raw = profileStorage.getString(storageKey);
      if (raw) {
        return { ...defaultState, ...JSON.parse(raw) };
      }
    } catch {
      // Fallback to defaultState
    }
    return defaultState;
  });

  const [savedHeroName, setSavedHeroName] = useState<string>(() => {
    try {
      const raw = profileStorage.getString(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        return typeof parsed?.name === 'string' ? parsed.name.trim() : '';
      }
    } catch {
      // ignore
    }
    return '';
  });

  const [savedHeroTagline, setSavedHeroTagline] = useState<string>(() => {
    try {
      const raw = profileStorage.getString(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        return typeof parsed?.tagline === 'string' ? parsed.tagline.trim() : '';
      }
    } catch {
      // ignore
    }
    return '';
  });

  const getGeneralSnapshot = useCallback(
    (s: GymProfileState) =>
      JSON.stringify({
        name: s.name,
        tagline: s.tagline,
        businessType: s.businessType,
        foundedYear: s.foundedYear,
        description: s.description,
        website: s.website,
        address: s.address,
        city: s.city,
        state: s.state,
        pincode: s.pincode,
        openingHours: s.openingHours,
        closingHours: s.closingHours,
        saturdayOpening: s.saturdayOpening,
        saturdayClosing: s.saturdayClosing,
        sundayOpening: s.sundayOpening,
        sundayClosing: s.sundayClosing,
        slotDurationMinutes: s.slotDurationMinutes,
        customDurations: s.customDurations,
        autoHolidayClosure: s.autoHolidayClosure,
      }),
    []
  );

  const [savedGeneralSnapshot, setSavedGeneralSnapshot] = useState<string>(() =>
    getGeneralSnapshot(form)
  );
  const [noChangesHint, setNoChangesHint] = useState(false);
  const noChangesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasGeneralChanges = useMemo(
    () => getGeneralSnapshot(form) !== savedGeneralSnapshot,
    [form, savedGeneralSnapshot, getGeneralSnapshot]
  );

  const triggerNoChangesHint = useCallback(() => {
    if (noChangesTimerRef.current) clearTimeout(noChangesTimerRef.current);
    setNoChangesHint(true);
    noChangesTimerRef.current = setTimeout(() => {
      setNoChangesHint(false);
    }, 2200);
  }, []);

  const [internalTab, setInternalTab] = useState<GymProfileTabId>('General');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = onTabChange ?? setInternalTab;
  const [bankingFilter, setBankingFilter] = useState<'inflow' | 'outflow'>('inflow');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const [revealedBank, setRevealedBank] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  // Branch, Classification, Year, State, Custom Duration & Weekend Day Modals
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [isBusinessTypeModalOpen, setIsBusinessTypeModalOpen] = useState(false);
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [isStateModalOpen, setIsStateModalOpen] = useState(false);
  const [stateSearch, setStateSearch] = useState('');
  const [isCustomSlotModalOpen, setIsCustomSlotModalOpen] = useState(false);
  const [customSlotInput, setCustomSlotInput] = useState('');
  const [weekendDay, setWeekendDay] = useState<'sat' | 'sun'>('sat');
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState('');
  const [newBranchManager, setNewBranchManager] = useState('');

  // Banking Edit Modal State
  const [bankingModal, setBankingModal] = useState<'upi' | 'inflow' | 'outflow' | null>(null);
  const [isUpiDeleteModalOpen, setIsUpiDeleteModalOpen] = useState(false);
  const [isUpiQrModalOpen, setIsUpiQrModalOpen] = useState(false);
  const [expandedPolicyId, setExpandedPolicyId] = useState<string | null>(null);

  const cityUserEditedRef = useRef(Boolean(form.city.trim()));
  const pincodeUserEditedRef = useRef(Boolean(form.pincode.trim()));

  const [photoSheetTarget, setPhotoSheetTarget] = useState<'cover' | 'avatar' | null>(null);
  const photoSheetSlideAnim = useRef(new Animated.Value(360)).current;
  const photoSheetFadeAnim = useRef(new Animated.Value(0)).current;
  const fallbackScrollY = useRef(new Animated.Value(0)).current;
  const activeScrollY = externalScrollY ?? fallbackScrollY;

  const COLLAPSE_DISTANCE = 144;

  const headerTranslateY = activeScrollY.interpolate({
    inputRange: [0, COLLAPSE_DISTANCE],
    outputRange: [0, -COLLAPSE_DISTANCE],
    extrapolate: 'clamp',
  });
  const coverOpacity = activeScrollY.interpolate({
    inputRange: [COLLAPSE_DISTANCE - 18, COLLAPSE_DISTANCE],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const collapsedTopGradOpacity = activeScrollY.interpolate({
    inputRange: [COLLAPSE_DISTANCE - 18, COLLAPSE_DISTANCE],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const titleTranslateX = activeScrollY.interpolate({
    inputRange: [0, COLLAPSE_DISTANCE],
    outputRange: [0, 34],
    extrapolate: 'clamp',
  });
  const avatarTranslateY = activeScrollY.interpolate({
    inputRange: [0, COLLAPSE_DISTANCE],
    outputRange: [0, 50],
    extrapolate: 'clamp',
  });
  const avatarScale = activeScrollY.interpolate({
    inputRange: [0, COLLAPSE_DISTANCE],
    outputRange: [1, 0.84],
    extrapolate: 'clamp',
  });

  const updateField = useCallback(
    <K extends keyof GymProfileState>(key: K, value: GymProfileState[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setNoChangesHint(false);
      if (key === 'name') {
        onHeroPreviewChange?.(String(value), form.tagline);
      } else if (key === 'tagline') {
        onHeroPreviewChange?.(form.name, String(value));
      }
    },
    [form.name, form.tagline, onHeroPreviewChange]
  );

  const openPhotoSheet = useCallback(
    (target: 'cover' | 'avatar') => {
      setPhotoSheetTarget(target);
      photoSheetSlideAnim.setValue(360);
      photoSheetFadeAnim.setValue(0);
      Animated.parallel([
        Animated.timing(photoSheetFadeAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.timing(photoSheetSlideAnim, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    },
    [photoSheetFadeAnim, photoSheetSlideAnim]
  );

  const closePhotoSheet = useCallback(
    (afterClose?: () => void) => {
      Animated.parallel([
        Animated.timing(photoSheetFadeAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(photoSheetSlideAnim, {
          toValue: 360,
          duration: 210,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        setPhotoSheetTarget(null);
        if (afterClose) {
          setTimeout(afterClose, 60);
        }
      });
    },
    [photoSheetFadeAnim, photoSheetSlideAnim]
  );

  const launchImageSource = useCallback(
    async (target: 'cover' | 'avatar', source: 'library' | 'camera') => {
      try {
        let perm =
          source === 'camera'
            ? await ImagePicker.getCameraPermissionsAsync()
            : await ImagePicker.getMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          perm =
            source === 'camera'
              ? await ImagePicker.requestCameraPermissionsAsync()
              : await ImagePicker.requestMediaLibraryPermissionsAsync();
        }
        if (!perm.granted) {
          Alert.alert(
            source === 'camera' ? 'Camera Access Required' : 'Photo Access Required',
            source === 'camera'
              ? 'Please allow camera access in your device settings to take a photo.'
              : 'Please allow photo library access in your device settings to upload a gym photo.'
          );
          return;
        }
        const options: ImagePicker.ImagePickerOptions = {
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: target === 'cover' ? [16, 9] : [1, 1],
          quality: 0.85,
        };
        const result =
          source === 'camera'
            ? await ImagePicker.launchCameraAsync(options)
            : await ImagePicker.launchImageLibraryAsync(options);
        if (!result.canceled && result.assets?.[0]?.uri) {
          const uri = result.assets[0].uri;
          setForm((prev) => {
            const next =
              target === 'cover'
                ? { ...prev, coverPhotoUri: uri }
                : { ...prev, profilePhotoUri: uri };
            try {
              profileStorage.set(storageKey, JSON.stringify(next));
            } catch {
              // ignore storage write failure
            }
            return next;
          });
        }
      } catch (err: any) {
        Alert.alert('Upload Failed', err?.message || 'Could not select photo.');
      }
    },
    [storageKey]
  );

  const removeProfilePhoto = useCallback(
    (target: 'cover' | 'avatar') => {
      setForm((prev) => {
        const next =
          target === 'cover'
            ? { ...prev, coverPhotoUri: '' }
            : { ...prev, profilePhotoUri: '' };
        try {
          profileStorage.set(storageKey, JSON.stringify(next));
        } catch {
          // ignore storage write failure
        }
        return next;
      });
    },
    [storageKey]
  );

  const formatIndianPhoneInput = useCallback((raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    const localDigits = digits.startsWith('91') ? digits.slice(2) : digits;
    if (!localDigits) return '';
    return `+91 ${localDigits.slice(0, 10)}`;
  }, []);

  // Background auto-fill City & State when 6-digit Indian Pincode is entered (never overwrites user-entered city)
  useEffect(() => {
    const pin = form.pincode.trim();
    if (!/^\d{6}$/.test(pin)) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
        const json = await res.json();
        const po = json?.[0]?.PostOffice?.[0];
        if (!cancelled && po) {
          setForm((prev) => ({
            ...prev,
            city: cityUserEditedRef.current && prev.city.trim() ? prev.city : (po.District || prev.city),
            state: prev.state.trim() ? prev.state : (po.State || prev.state),
          }));
        }
      } catch {
        // Non-blocking background lookup
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.pincode]);

  // Background auto-fill Pincode & State when City is entered (never overwrites user-entered pincode)
  useEffect(() => {
    const city = form.city.trim();
    if (city.length < 3 || !cityUserEditedRef.current) return;
    if (pincodeUserEditedRef.current && /^\d{6}$/.test(form.pincode.trim())) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(city)}`);
        const json = await res.json();
        const po = json?.[0]?.PostOffice?.[0];
        if (!cancelled && po) {
          setForm((prev) => ({
            ...prev,
            pincode: pincodeUserEditedRef.current && prev.pincode.trim() ? prev.pincode : (po.Pincode || prev.pincode),
            state: prev.state.trim() ? prev.state : (po.State || prev.state),
          }));
        }
      } catch {
        // Non-blocking background lookup
      }
    }, 550);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.city]);

  // Hydrate gym profile from cloud database on mount
  useEffect(() => {
    if (!user?.gymId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiClient.get<{
          success: boolean;
          data?: {
            gym?: { name?: string; address?: string; contactPhone?: string; contactEmail?: string };
            profileData?: Partial<GymProfileState>;
          };
        }>('/owner/gym-profile');
        const payload = res.data?.data;
        if (cancelled || !payload) return;
        const dbData = payload.profileData || {};
        if (Object.keys(dbData).length > 0) {
          const mergedFromDb = { ...form, ...dbData };
          setForm(mergedFromDb);
          setSavedGeneralSnapshot(getGeneralSnapshot(mergedFromDb));
          try {
            profileStorage.set(storageKey, JSON.stringify(mergedFromDb));
          } catch {
            // ignore
          }
          const nextHeroName = typeof dbData.name === 'string' ? dbData.name.trim() : '';
          const nextHeroTagline = typeof dbData.tagline === 'string' ? dbData.tagline.trim() : '';
          setSavedHeroName(nextHeroName);
          setSavedHeroTagline(nextHeroTagline);
          onHeroPreviewChange?.(nextHeroName, nextHeroTagline);
        }
      } catch {
        // Non-blocking fallback to local cache
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.gymId, storageKey]);

  const persistProfile = useCallback(
    async (nextState?: GymProfileState) => {
      const toSave = nextState ?? form;
      const trimmedName = toSave.name.trim();
      const trimmedTagline = toSave.tagline.trim();
      try {
        profileStorage.set(storageKey, JSON.stringify(toSave));
        setSavedHeroName(trimmedName);
        setSavedHeroTagline(trimmedTagline);
        setSavedGeneralSnapshot(getGeneralSnapshot(toSave));
        setNoChangesHint(false);
        onHeroPreviewChange?.(toSave.name, toSave.tagline);
      } catch {
        // ignore local cache write failure
      }
      try {
        await apiClient.put('/owner/gym-profile', toSave);
        if (trimmedName) {
          useAuthStore.setState((s) =>
            s.user ? { user: { ...s.user, gymName: trimmedName } } : s
          );
        }
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2200);
      } catch (err: any) {
        Alert.alert(
          'Save Failed',
          err?.response?.data?.error?.message || err?.message || 'Could not save gym profile to database.'
        );
      }
    },
    [form, storageKey, onHeroPreviewChange, getGeneralSnapshot]
  );

  useEffect(() => {
    if (saveSignal > 0) {
      persistProfile();
    }
  }, [saveSignal]);

  // Real Gym Check-In QR Pass query (matching InPlaceDailyCheckinView)
  const { data: qrPassData, isLoading: isQrLoading } = useQuery({
    queryKey: ['gym-checkin-qr', gymId],
    queryFn: async () => {
      if (!user?.gymId) {
        return OwnerAttendanceService.getCachedCheckInQrPass() ?? undefined;
      }
      return OwnerAttendanceService.syncAndCacheCheckInQrPass(user.gymId);
    },
    initialData: () => OwnerAttendanceService.getCachedCheckInQrPass(user?.gymId) ?? undefined,
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(user?.gymId),
  });

  const qrMatrix = useMemo(() => {
    if (!qrPassData?.qrPayload) return null;
    return getQRMatrix(qrPassData.qrPayload);
  }, [qrPassData?.qrPayload]);

  const upiQrPayload = useMemo(() => {
    if (!form.upiId.trim()) return '';
    return `upi://pay?pa=${encodeURIComponent(form.upiId.trim())}&pn=${encodeURIComponent(
      (form.upiHolder || form.name || 'GymDeck').trim()
    )}&cu=INR`;
  }, [form.upiId, form.upiHolder, form.name]);

  const upiQrMatrix = useMemo(() => {
    if (!upiQrPayload) return null;
    return getQRMatrix(upiQrPayload);
  }, [upiQrPayload]);

  const isProfileComplete = Boolean(
    form.name.trim() && form.city.trim() && form.primaryPhone.trim() && form.email.trim()
  );

  const handleCopy = (text: string, id: string) => {
    if (!text) return;
    Share.share({ message: text }).catch(() => {});
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleAddBranch = () => {
    if (!newBranchName.trim()) {
      Alert.alert('Branch Name Required', 'Please enter a branch title.');
      return;
    }
    const nextBranches: BranchItem[] = [
      ...form.branches,
      {
        id: `br-${Date.now()}`,
        name: newBranchName.trim(),
        city: newBranchCity.trim() || form.city || 'Main City',
        manager: newBranchManager.trim() || 'Branch Supervisor',
      },
    ];
    const updated = { ...form, branches: nextBranches };
    setForm(updated);
    persistProfile(updated);
    setNewBranchName('');
    setNewBranchCity('');
    setNewBranchManager('');
    setIsBranchModalOpen(false);
  };

  const handleRemoveBranch = (id: string) => {
    const updated = { ...form, branches: form.branches.filter((b) => b.id !== id) };
    setForm(updated);
    persistProfile(updated);
  };

  const cardSurface = {
    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
  };

  const subtleSurface = {
    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
    borderColor: isDark ? '#334155' : '#E2E8F0',
  };

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';

  const TABS: { id: GymProfileTabId; label: string; icon: typeof Building2 }[] = [
    { id: 'General', label: 'General', icon: Building2 },
    { id: 'Contact', label: 'Contact', icon: MessageSquare },
    { id: 'Banking', label: 'Banking', icon: Landmark },
  ];

  const showHeader = section === 'all' || section === 'header';
  const showBody = section === 'all' || section === 'body';

  return (
    <View style={[styles.root, section === 'header' && { gap: 0 }]} pointerEvents="box-none">
      {showHeader && (
      <View pointerEvents="box-none">
      {/* Plain Top-Left Back Arrow (stays pinned at top-left while header scrolls) */}
      <TouchableOpacity
        onPress={() => router.back()}
        activeOpacity={0.7}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={[styles.coverBackBtn, { top: insets.top + 12 }]}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <ArrowLeft size={22} color="#FFFFFF" strokeWidth={2.3} />
      </TouchableOpacity>

      <Animated.View
        pointerEvents="box-none"
        style={{
          transform: [{ translateY: headerTranslateY }],
        }}
      >
      {/* ════════════════════════════════════════════════════════════════
          1. FULL-BLEED COVER BANNER + OVERLAPPING EMBLEM HERO CARD
          ════════════════════════════════════════════════════════════════ */}
      <View
        style={[
          styles.heroProfileCard,
          {
            backgroundColor: '#141416',
            borderTopWidth: 0,
            borderLeftWidth: 0,
            borderRightWidth: 0,
            borderBottomWidth: 0,
            borderRadius: 0,
          },
        ]}
      >
        {/* Seamless dark-to-warm top-edge backdrop behind cover so left stays dark (#141416) & matches heroInfoBody top seam */}
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="heroTopSeamGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#141416" stopOpacity="1" />
              <Stop offset="100%" stopColor="#2A150D" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroTopSeamGrad)" />
        </Svg>

        {/* Top Black Cover Card — Slides up with header & fades smoothly on scroll */}
        <Animated.View
          style={{
            opacity: coverOpacity,
          }}
        >
          <TouchableOpacity
            onPress={() => openPhotoSheet('cover')}
            activeOpacity={0.88}
            style={[styles.coverBanner, { height: insets.top + 144 }]}
            accessibilityRole="button"
            accessibilityLabel="Upload gym cover photo"
          >
            {form.coverPhotoUri ? (
              <>
                <Image
                  source={{ uri: form.coverPhotoUri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
                <View style={styles.coverPhotoScrim} />
                <View style={styles.coverCamBadge}>
                  <Camera size={13} color="#FFFFFF" strokeWidth={2.3} />
                </View>
              </>
            ) : (
              <>
                <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Defs>
                    <Pattern
                      id="coverGridPattern"
                      width="22"
                      height="22"
                      patternUnits="userSpaceOnUse"
                    >
                      <Path
                        d="M 22 0 L 0 0 0 22"
                        fill="none"
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth="1"
                      />
                    </Pattern>
                  </Defs>
                  <Rect x="0" y="0" width="100%" height="100%" fill="url(#coverGridPattern)" />
                </Svg>
                <View style={styles.coverEmptyHint}>
                  <View style={styles.coverEmptyCamCircle}>
                    <Camera size={12} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <Text style={styles.coverEmptyHintText}>Tap to add cover photo</Text>
                </View>
              </>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Lower Profile Info Body with Dark-to-Orange Blend + Right Overlapping FB/IG Avatar */}
        <View style={styles.heroInfoBody}>
          <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
            <Svg style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="heroSeamlessGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#141416" stopOpacity="1" />
                  <Stop offset="50%" stopColor="#2A150D" stopOpacity="1" />
                  <Stop offset="100%" stopColor="#9A3412" stopOpacity="0.96" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroSeamlessGrad)" />
            </Svg>
          </View>

          {/* Extended gradient covering status-bar cutout only once cover reaches top (scrollY 126..144) */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -insets.top,
              left: 0,
              right: 0,
              bottom: 0,
              opacity: collapsedTopGradOpacity,
              overflow: 'hidden',
            }}
          >
            <Svg style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="heroCollapsedFullGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#141416" stopOpacity="1" />
                  <Stop offset="50%" stopColor="#2A150D" stopOpacity="1" />
                  <Stop offset="100%" stopColor="#9A3412" stopOpacity="0.96" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroCollapsedFullGrad)" />
            </Svg>
          </Animated.View>

          <View style={styles.identityHeaderBody}>
            <View style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
              <Animated.View
                style={{
                  paddingTop: 14,
                  paddingRight: 40,
                  transform: [{ translateX: titleTranslateX }],
                }}
              >
                <View style={styles.gymTitleRow}>
                  <Text style={styles.gymHeroTitle} numberOfLines={1}>
                    {(liveHeroName !== undefined ? liveHeroName : savedHeroName) || 'Gym Name'}
                  </Text>
                  {isProfileComplete && (
                    <BadgeCheck size={15} color="#34D399" strokeWidth={2.3} />
                  )}
                </View>
                <Text style={styles.gymHeroTagline} numberOfLines={1}>
                  {(liveHeroTagline !== undefined ? liveHeroTagline : savedHeroTagline) ||
                    'Facility tagline or slogan'}
                </Text>
                <Text style={styles.heroGymCodeText} numberOfLines={1}>
                  {user?.gymCode || 'LOCKED ACCOUNT'}
                </Text>
              </Animated.View>
            </View>

            <Animated.View
              style={[
                styles.emblemOuterWrap,
                {
                  marginTop: -36,
                  transform: [{ translateY: avatarTranslateY }, { scale: avatarScale }],
                },
              ]}
            >
              <TouchableOpacity
                onPress={() => openPhotoSheet('avatar')}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Upload gym profile picture"
              >
                <View style={styles.emblemCircle}>
                  <View style={styles.emblemInnerClip}>
                    {form.profilePhotoUri ? (
                      <Image
                        source={{ uri: form.profilePhotoUri }}
                        style={styles.emblemImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <User size={30} color="rgba(255,255,255,0.78)" strokeWidth={1.9} />
                    )}
                  </View>
                  {Boolean(form.profilePhotoUri) && (
                    <View style={styles.emblemCamBadge}>
                      <Camera size={11} color="#FFFFFF" strokeWidth={2.3} />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Wide Bottom Center Notch Cutout matching the tab row width */}
          <View style={styles.heroBottomNotchWrap} pointerEvents="none">
            <View
              style={[
                styles.heroBottomNotch,
                { backgroundColor: isDark ? '#090D16' : '#F4F7FB' },
              ]}
            />
          </View>
        </View>
      </View>

      {/* ════════════════════════════════════════════════════════════════
          2. SEGMENTED NAVIGATION TRACK (3 Desktop Tabs)
          ════════════════════════════════════════════════════════════════ */}
      <View
        style={{
          backgroundColor: isDark ? '#090D16' : '#F4F7FB',
          paddingTop: 14,
          paddingBottom: 10,
        }}
      >
      <View style={[styles.tabsContainer, cardSurface]}>
        <View style={styles.tabsRow}>
          {TABS.map((tab) => {
            const IconComp = tab.icon;
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.85}
                style={[
                  styles.tabButton,
                  active
                    ? {
                        backgroundColor: isDark ? '#000000' : '#0F172A',
                        borderColor: isDark ? '#334155' : '#0F172A',
                      }
                    : {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                ]}
              >
                <IconComp
                  size={13}
                  color={active ? '#FFFFFF' : textSecondary}
                  strokeWidth={active ? 2.3 : 1.9}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    { color: active ? '#FFFFFF' : textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      </View>
      </Animated.View>
      </View>
      )}

      {/* ════════════════════════════════════════════════════════════════
          TAB 1: GENERAL (Institutional Profile & Operating Parameters)
          ════════════════════════════════════════════════════════════════ */}
      {showBody && activeTab === 'General' && (
        <View style={styles.tabBodyStack}>
          {/* Institutional Identity */}
          <View style={[styles.sectionCard, cardSurface]}>
            <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
              <View
                style={[
                  styles.sectionIconBox,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <Building2 size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: textPrimary }]}>Institutional Identity</Text>
                <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                  Brand name, slogan, classification &amp; culture
                </Text>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Gym Brand Name</Text>
              <TextInput
                value={form.name}
                onChangeText={(v) => updateField('name', v)}
                placeholder="Enter gym brand name"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary }]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Tagline / Slogan</Text>
              <TextInput
                value={form.tagline}
                onChangeText={(v) => updateField('tagline', v)}
                placeholder="Facility tagline or slogan"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary }]}
              />
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1.35 }}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>Facility Classification</Text>
                <TouchableOpacity
                  onPress={() => setIsBusinessTypeModalOpen(true)}
                  activeOpacity={0.8}
                  style={[styles.dropdownFieldBtn, subtleSurface]}
                >
                  <Text style={[styles.dropdownFieldText, { color: textPrimary }]} numberOfLines={1}>
                    {form.businessType}
                  </Text>
                  <ChevronDown size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.3} />
                </TouchableOpacity>
              </View>

              <View style={{ flex: 0.75 }}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>Founded Year</Text>
                <TouchableOpacity
                  onPress={() => setIsYearModalOpen(true)}
                  activeOpacity={0.8}
                  style={[styles.dropdownFieldBtn, subtleSurface]}
                >
                  <Text
                    style={[
                      styles.dropdownFieldText,
                      { color: form.foundedYear ? textPrimary : textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {form.foundedYear || 'Select Year'}
                  </Text>
                  <ChevronDown size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.3} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Public Facility Description</Text>
              <TextInput
                value={form.description}
                onChangeText={(v) => updateField('description', v)}
                multiline
                numberOfLines={3}
                placeholder="Describe your training floor, specialties, and amenities..."
                placeholderTextColor={textSecondary}
                style={[styles.textAreaBox, subtleSurface, { color: textPrimary }]}
              />
            </View>
          </View>

          {/* Premises & Web Coordinates */}
          <View style={[styles.sectionCard, cardSurface]}>
            <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
              <View
                style={[
                  styles.sectionIconBox,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <MapPin size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: textPrimary }]}>Premises &amp; Web Coordinates</Text>
                <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                  Physical address, portal link &amp; service location
                </Text>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Official Website URL</Text>
              <View style={[styles.inputWithIcon, subtleSurface]}>
                <Globe size={14} color={textSecondary} strokeWidth={2.1} />
                <TextInput
                  value={form.website}
                  onChangeText={(v) => updateField('website', v)}
                  autoCapitalize="none"
                  placeholder="https://yourgym.com"
                  placeholderTextColor={textSecondary}
                  style={[styles.inputWithIconText, { color: textPrimary }]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Street Address</Text>
              <TextInput
                value={form.address}
                onChangeText={(v) => updateField('address', v)}
                placeholder="Floor, building, street name"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary }]}
              />
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>City</Text>
                <TextInput
                  value={form.city}
                  onChangeText={(v) => {
                    cityUserEditedRef.current = Boolean(v.trim());
                    updateField('city', v);
                  }}
                  placeholder="City"
                  placeholderTextColor={textSecondary}
                  style={[styles.inputBox, subtleSurface, { color: textPrimary }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>State / UT</Text>
                <TouchableOpacity
                  onPress={() => setIsStateModalOpen(true)}
                  activeOpacity={0.8}
                  style={[styles.dropdownFieldBtn, subtleSurface]}
                >
                  <Text
                    style={[
                      styles.dropdownFieldText,
                      { color: form.state ? textPrimary : textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {form.state || 'Select State'}
                  </Text>
                  <ChevronDown size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.3} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 0.85 }}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>Pincode</Text>
                <TextInput
                  value={form.pincode}
                  onChangeText={(v) => {
                    pincodeUserEditedRef.current = Boolean(v.trim());
                    updateField('pincode', v);
                  }}
                  keyboardType="number-pad"
                  placeholder="700001"
                  placeholderTextColor={textSecondary}
                  style={[styles.inputBox, subtleSurface, { color: textPrimary }]}
                />
              </View>
              <View style={{ flex: 1.35 }}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>Portal Handle</Text>
                <View style={[styles.inputBox, subtleSurface, { justifyContent: 'center' }]}>
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '600',
                      color: textSecondary,
                      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
                    }}
                    numberOfLines={1}
                  >
                    {form.subdomain}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Operating Hours & Capacity */}
          <View style={[styles.sectionCard, cardSurface]}>
            <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
              <View
                style={[
                  styles.sectionIconBox,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <Clock size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: textPrimary }]}>Operating Hours &amp; Capacity</Text>
                <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                  Floor timings, slot duration &amp; holiday rules
                </Text>
              </View>
            </View>

            <View style={[styles.scheduleGroupBox, subtleSurface]}>
              <Text style={[styles.scheduleGroupLabel, { color: textSecondary }]}>WEEKDAY HOURS (MON – FRI)</Text>
              <View style={styles.scheduleInputsRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.scheduleSubLabel, { color: textSecondary }]}>Open</Text>
                  <TextInput
                    value={form.openingHours}
                    onChangeText={(v) => updateField('openingHours', v)}
                    placeholder="05:30 AM"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, cardSurface, { color: textPrimary }]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.scheduleSubLabel, { color: textSecondary }]}>Close</Text>
                  <TextInput
                    value={form.closingHours}
                    onChangeText={(v) => updateField('closingHours', v)}
                    placeholder="10:30 PM"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, cardSurface, { color: textPrimary }]}
                  />
                </View>
              </View>
            </View>

            <View style={[styles.scheduleGroupBox, subtleSurface]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={[styles.scheduleGroupLabel, { color: textSecondary, marginBottom: 0 }]}>
                  WEEKEND HOURS
                </Text>
                <View style={[styles.weekendDayToggle, cardSurface]}>
                  {(['sat', 'sun'] as const).map((day) => {
                    const active = weekendDay === day;
                    return (
                      <TouchableOpacity
                        key={day}
                        onPress={() => setWeekendDay(day)}
                        style={[
                          styles.weekendDayPill,
                          active && { backgroundColor: '#0F172A' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.weekendDayPillText,
                            { color: active ? '#FFFFFF' : textSecondary },
                          ]}
                        >
                          {day === 'sat' ? 'Saturday' : 'Sunday'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={styles.scheduleInputsRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.scheduleSubLabel, { color: textSecondary }]}>
                    {weekendDay === 'sat' ? 'Saturday Open' : 'Sunday Open'}
                  </Text>
                  <TextInput
                    value={weekendDay === 'sat' ? form.saturdayOpening : form.sundayOpening}
                    onChangeText={(v) =>
                      updateField(weekendDay === 'sat' ? 'saturdayOpening' : 'sundayOpening', v)
                    }
                    placeholder={weekendDay === 'sat' ? '06:30 AM' : '07:00 AM'}
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, cardSurface, { color: textPrimary }]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.scheduleSubLabel, { color: textSecondary }]}>
                    {weekendDay === 'sat' ? 'Saturday Close' : 'Sunday Close'}
                  </Text>
                  <TextInput
                    value={weekendDay === 'sat' ? form.saturdayClosing : form.sundayClosing}
                    onChangeText={(v) =>
                      updateField(weekendDay === 'sat' ? 'saturdayClosing' : 'sundayClosing', v)
                    }
                    placeholder={weekendDay === 'sat' ? '09:30 PM' : '08:00 PM'}
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, cardSurface, { color: textPrimary }]}
                  />
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Standard Workout Slot Duration</Text>
              <View style={[styles.slotSegmentedTrack, subtleSurface]}>
                {[...SLOT_DURATIONS, ...(form.customDurations || [])].map((dur) => {
                  const selected = form.slotDurationMinutes === dur;
                  return (
                    <TouchableOpacity
                      key={dur}
                      onPress={() => updateField('slotDurationMinutes', dur)}
                      style={[
                        styles.slotSegmentedPill,
                        selected && { backgroundColor: '#0F172A' },
                      ]}
                    >
                      <Text style={[styles.choiceChipText, { color: selected ? '#FFFFFF' : textSecondary }]}>
                        {dur}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => setIsCustomSlotModalOpen(true)}
                  style={[
                    styles.slotAddBtn,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#CBD5E1',
                    },
                  ]}
                  activeOpacity={0.8}
                >
                  <Plus size={14} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.5} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.switchRow, subtleSurface]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.switchTitle, { color: textPrimary }]}>
                  National &amp; Regional Holiday Auto-Closure
                </Text>
                <Text style={[styles.switchSub, { color: textSecondary }]}>
                  Automatically pause check-in slots on public holidays
                </Text>
              </View>
              <Switch
                value={form.autoHolidayClosure}
                onValueChange={(v) => updateField('autoHolidayClosure', v)}
                trackColor={{ false: '#CBD5E1', true: '#0F172A' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {form.autoHolidayClosure && (
              <View style={[styles.holidayListBox, subtleSurface]}>
                <Text style={[styles.scheduleGroupLabel, { color: textSecondary, marginBottom: 6 }]}>
                  ACTIVE HOLIDAY SCHEDULE ({NATIONAL_REGIONAL_HOLIDAYS.length} DAYS)
                </Text>
                {NATIONAL_REGIONAL_HOLIDAYS.map((h, idx) => (
                  <View
                    key={h.date}
                    style={[
                      styles.holidayRow,
                      idx < NATIONAL_REGIONAL_HOLIDAYS.length - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: isDark ? '#1E293B' : '#E2E8F0',
                      },
                    ]}
                  >
                    <Text style={[styles.holidayDateText, { color: textPrimary }]}>{h.date}</Text>
                    <Text style={[styles.holidayNameText, { color: textPrimary }]} numberOfLines={1}>
                      {h.name}
                    </Text>
                    <Text style={[styles.holidayTypeText, { color: textSecondary }]}>{h.type}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={() => {
              if (!hasGeneralChanges) {
                triggerNoChangesHint();
                return;
              }
              persistProfile();
            }}
            style={[
              styles.primarySaveBtn,
              !hasGeneralChanges &&
                !savedToast &&
                !noChangesHint && {
                  backgroundColor: isDark ? '#1E293B' : '#E2E8F0',
                  borderWidth: 1,
                  borderColor: isDark ? '#334155' : '#CBD5E1',
                },
              noChangesHint &&
                !savedToast && {
                  backgroundColor: isDark ? '#431407' : '#FFF7ED',
                  borderWidth: 1,
                  borderColor: isDark ? '#9A3412' : '#FDBA74',
                },
              savedToast && { backgroundColor: '#059669' },
            ]}
            activeOpacity={hasGeneralChanges ? 0.85 : 0.7}
          >
            {savedToast ? (
              <>
                <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
                <Text style={styles.primarySaveBtnText}>Saved</Text>
              </>
            ) : noChangesHint ? (
              <>
                <Info size={15} color={isDark ? '#FDBA74' : '#C2410C'} strokeWidth={2.4} />
                <Text
                  style={[
                    styles.primarySaveBtnText,
                    { color: isDark ? '#FED7AA' : '#9A3412' },
                  ]}
                >
                  Insert new data to save
                </Text>
              </>
            ) : (
              <>
                <Save
                  size={15}
                  color={hasGeneralChanges ? '#FFFFFF' : '#64748B'}
                  strokeWidth={2.3}
                />
                <Text
                  style={[
                    styles.primarySaveBtnText,
                    !hasGeneralChanges && { color: isDark ? '#94A3B8' : '#64748B' },
                  ]}
                >
                  Save General Profile
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* ════════════════════════════════════════════════════════════════
          TAB 2: CONTACT & COMMUNICATION
          ════════════════════════════════════════════════════════════════ */}
      {showBody && activeTab === 'Contact' && (
        <View style={styles.tabBodyStack}>
          {/* 1. Phone & Voice Line */}
          <View
            style={[
              styles.contactBlendCard,
              {
                borderColor: isDark ? '#334155' : '#E2E8F0',
                borderBottomWidth: 0,
              },
            ]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="contactCardFade1" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                    <Stop offset="0.58" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="0.96" />
                    <Stop offset="1" stopColor={isDark ? '#090D16' : '#F4F7FB'} stopOpacity="0.12" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#contactCardFade1)" />
              </Svg>
            </View>

            <View style={{ zIndex: 1 }}>
              <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                <View
                  style={[
                    styles.sectionIconBox,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <Phone size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.contactCardHeading, { color: textPrimary }]}>
                    Phone &amp; Voice Line
                  </Text>
                  <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                    Front-desk line for member calls &amp; urgent alerts
                  </Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.contactFieldLabel, { color: textSecondary }]}>
                  PRIMARY CONTACT NUMBER
                </Text>
                <View style={[styles.inputWithIcon, subtleSurface]}>
                  <Phone size={14} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                  <TextInput
                    value={form.primaryPhone}
                    onChangeText={(v) => updateField('primaryPhone', formatIndianPhoneInput(v))}
                    keyboardType="phone-pad"
                    placeholder="+91 98765 43210"
                    placeholderTextColor={textSecondary}
                    style={[styles.contactValueInput, { color: textPrimary }]}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 2. Official Email */}
          <View
            style={[
              styles.contactBlendCard,
              {
                borderColor: isDark ? '#334155' : '#E2E8F0',
                borderBottomWidth: 0,
              },
            ]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="contactCardFade2" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                    <Stop offset="0.58" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="0.96" />
                    <Stop offset="1" stopColor={isDark ? '#090D16' : '#F4F7FB'} stopOpacity="0.12" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#contactCardFade2)" />
              </Svg>
            </View>

            <View style={{ zIndex: 1 }}>
              <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                <View
                  style={[
                    styles.sectionIconBox,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <Mail size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.contactCardHeading, { color: textPrimary }]}>
                    Official Email
                  </Text>
                  <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                    Invoices, welcome packets &amp; security notices
                  </Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.contactFieldLabel, { color: textSecondary }]}>
                  FACILITY EMAIL ADDRESS
                </Text>
                <View style={[styles.inputWithIcon, subtleSurface]}>
                  <Mail size={14} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                  <TextInput
                    value={form.email}
                    onChangeText={(v) => updateField('email', v)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="desk@yourgym.com"
                    placeholderTextColor={textSecondary}
                    style={[styles.contactValueInput, { color: textPrimary }]}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 3. WhatsApp Business Channel */}
          <View
            style={[
              styles.contactBlendCard,
              {
                borderColor: isDark ? '#334155' : '#E2E8F0',
                borderBottomWidth: 0,
              },
            ]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="contactCardFade3" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                    <Stop offset="0.58" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="0.96" />
                    <Stop offset="1" stopColor={isDark ? '#090D16' : '#F4F7FB'} stopOpacity="0.12" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#contactCardFade3)" />
              </Svg>
            </View>

            <View style={{ zIndex: 1 }}>
              <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                <View
                  style={[
                    styles.sectionIconBox,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <MessageCircle size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.contactCardHeading, { color: textPrimary }]}>
                    WhatsApp Business Channel
                  </Text>
                  <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                    Receipts, renewal reminders &amp; member broadcasts
                  </Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.contactFieldLabel, { color: textSecondary }]}>
                  WHATSAPP BUSINESS NUMBER
                </Text>
                <View style={[styles.inputWithIcon, subtleSurface]}>
                  <MessageCircle size={14} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                  <TextInput
                    value={form.whatsappNumber}
                    onChangeText={(v) => updateField('whatsappNumber', formatIndianPhoneInput(v))}
                    keyboardType="phone-pad"
                    placeholder="+91 98765 43210"
                    placeholderTextColor={textSecondary}
                    style={[styles.contactValueInput, { color: textPrimary }]}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 4. Save Contact Channels Button */}
          <TouchableOpacity
            onPress={() => persistProfile()}
            style={[
              styles.primarySaveBtn,
              savedToast && { backgroundColor: '#059669' },
            ]}
            activeOpacity={0.85}
          >
            {savedToast ? (
              <>
                <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
                <Text style={styles.primarySaveBtnText}>Saved</Text>
              </>
            ) : (
              <>
                <Save size={15} color="#FFFFFF" strokeWidth={2.3} />
                <Text style={styles.primarySaveBtnText}>Save Contact Channels</Text>
              </>
            )}
          </TouchableOpacity>

          {/* 5. Communication FAQs (Placed after Save button, with bottom blend) */}
          <View
            style={[
              styles.contactBlendCard,
              {
                borderColor: isDark ? '#334155' : '#E2E8F0',
                borderBottomWidth: 0,
              },
            ]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="contactCardFadeFaq" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                    <Stop offset="0.62" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="0.96" />
                    <Stop offset="1" stopColor={isDark ? '#090D16' : '#F4F7FB'} stopOpacity="0.1" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#contactCardFadeFaq)" />
              </Svg>
            </View>

            <View style={{ zIndex: 1 }}>
              <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                <View
                  style={[
                    styles.sectionIconBox,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <HelpCircle size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.contactCardHeading, { color: textPrimary }]}>
                    Frequently Asked Questions
                  </Text>
                  <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                    How channel routing &amp; member privacy work
                  </Text>
                </View>
              </View>

              <View style={{ gap: 8, marginTop: 12 }}>
                {COMMUNICATION_FAQS.map((faq) => {
                  const open = expandedFaqId === faq.id;
                  return (
                    <TouchableOpacity
                      key={faq.id}
                      onPress={() => setExpandedFaqId(open ? null : faq.id)}
                      style={[styles.faqItem, subtleSurface]}
                      activeOpacity={0.8}
                    >
                      <View style={styles.faqTopRow}>
                        <Text style={[styles.faqQ, { color: textPrimary }]}>{faq.q}</Text>
                        {open ? (
                          <ChevronUp size={15} color={isDark ? '#F8FAFC' : '#0F172A'} />
                        ) : (
                          <ChevronDown size={15} color={isDark ? '#F8FAFC' : '#0F172A'} />
                        )}
                      </View>
                      {open && (
                        <Text style={[styles.faqA, { color: textSecondary }]}>{faq.a}</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      )}

      {/* ════════════════════════════════════════════════════════════════
          TAB 3: BANKING & SETTLEMENT (Receive Money / Send Money)
          ════════════════════════════════════════════════════════════════ */}
      {showBody && activeTab === 'Banking' && (
        <View style={styles.tabBodyStack}>
          {/* Banking Filter Segment Card (Orange Executive Card with Bottom Notch) */}
          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: '#EA580C',
                borderColor: '#C2410C',
                borderBottomWidth: 0,
                paddingBottom: 20,
                position: 'relative',
                overflow: 'hidden',
              },
            ]}
          >
            <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <LinearGradient id="bankingHeaderOrangeGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#F97316" stopOpacity="1" />
                  <Stop offset="55%" stopColor="#EA580C" stopOpacity="1" />
                  <Stop offset="100%" stopColor="#C2410C" stopOpacity="1" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#bankingHeaderOrangeGrad)" />
            </Svg>

            <View style={[styles.sectionHeader, { borderBottomColor: 'rgba(255,255,255,0.2)' }]}>
              <View style={[styles.sectionIconBox, { backgroundColor: '#09090B', borderColor: '#09090B' }]}>
                <Landmark size={16} color="#FFFFFF" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: '#FFFFFF' }]}>Banking, Settlements &amp; Payouts</Text>
                <Text style={[styles.sectionDesc, { color: 'rgba(255,255,255,0.86)' }]}>
                  Direct merchant collections &amp; trainer payroll routing
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.bankingSegmentRow,
                {
                  backgroundColor: 'rgba(15,23,42,0.22)',
                  borderColor: 'rgba(255,255,255,0.22)',
                },
              ]}
            >
              <TouchableOpacity
                onPress={() => setBankingFilter('inflow')}
                style={[
                  styles.bankingSegmentBtn,
                  bankingFilter === 'inflow' && { backgroundColor: '#FFFFFF' },
                ]}
              >
                <ArrowDownLeft size={14} color={bankingFilter === 'inflow' ? '#10B981' : 'rgba(255,255,255,0.85)'} strokeWidth={2.4} />
                <Text style={[styles.bankingSegmentText, { color: bankingFilter === 'inflow' ? '#0F172A' : 'rgba(255,255,255,0.9)' }]}>
                  Receive Money
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setBankingFilter('outflow')}
                style={[
                  styles.bankingSegmentBtn,
                  bankingFilter === 'outflow' && { backgroundColor: '#FFFFFF' },
                ]}
              >
                <ArrowUpRight size={14} color={bankingFilter === 'outflow' ? '#4F46E5' : 'rgba(255,255,255,0.85)'} strokeWidth={2.4} />
                <Text style={[styles.bankingSegmentText, { color: bankingFilter === 'outflow' ? '#0F172A' : 'rgba(255,255,255,0.9)' }]}>
                  Send Money
                </Text>
              </TouchableOpacity>
            </View>

            {/* Bottom Center Notch */}
            <View style={styles.bankingBottomNotchWrap} pointerEvents="none">
              <View
                style={[
                  styles.bankingBottomNotch,
                  { backgroundColor: isDark ? '#090D16' : '#F4F7FB' },
                ]}
              />
            </View>
          </View>

          {bankingFilter === 'inflow' ? (
            <>
              {/* Merchant UPI */}
              <View style={[styles.sectionCard, cardSurface]}>
                <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                  <View style={[styles.sectionIconBox, { backgroundColor: '#09090B', borderColor: '#09090B' }]}>
                    <QrCode size={16} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: textPrimary }]}>Merchant UPI</Text>
                    <Text style={[styles.sectionDesc, { color: textSecondary }]}>Instant countertop scan-and-pay</Text>
                  </View>
                </View>

                {form.upiId ? (
                  <View style={[styles.bankDataBox, subtleSurface, { gap: 10, borderBottomWidth: 0, overflow: 'hidden', position: 'relative' }]}>
                    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Defs>
                        <LinearGradient id="upiInnerFade" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="68%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="100%" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#upiInnerFade)" />
                    </Svg>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.upiMiniIconBox, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <User size={13} color={isDark ? '#F8FAFC' : '#09090B'} strokeWidth={2.2} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.bankDataKicker, { color: textSecondary }]}>BENEFICIARY NAME</Text>
                        <Text style={[styles.bankDataVal, { color: textPrimary }]}>{form.upiHolder || form.name}</Text>
                      </View>
                    </View>

                    <View style={{ height: 1, backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }} />

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.bankDataKicker, { color: textSecondary }]}>MERCHANT UPI ID / VPA</Text>
                        <Text style={[styles.bankMonoVal, { color: textPrimary }]} numberOfLines={1}>{form.upiId}</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setIsUpiQrModalOpen(true)}
                        activeOpacity={0.75}
                        style={[
                          styles.upiCopyPill,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="View scannable UPI QR code"
                      >
                        <QrCode size={16} color={isDark ? '#F8FAFC' : '#09090B'} strokeWidth={2.3} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={[styles.emptyBox, subtleSurface, { borderBottomWidth: 0, overflow: 'hidden', position: 'relative' }]}>
                    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Defs>
                        <LinearGradient id="upiEmptyFade" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="65%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="100%" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#upiEmptyFade)" />
                    </Svg>
                    <View style={[styles.upiEmptyIconCircle, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                      <QrCode size={18} color={isDark ? '#F8FAFC' : '#09090B'} strokeWidth={2.2} />
                    </View>
                    <Text style={[styles.emptyBoxTitle, { color: textPrimary }]}>No UPI Linked</Text>
                    <Text style={[styles.emptyBoxDesc, { color: textSecondary }]}>
                      Link your merchant VPA to accept instant front-desk QR collections.
                    </Text>
                  </View>
                )}

                {form.upiId ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
                    <TouchableOpacity
                      onPress={() => setBankingModal('upi')}
                      style={[styles.cardActionBtn, { flex: 1, marginTop: 0, backgroundColor: '#0F172A', flexDirection: 'row', gap: 7 }]}
                      activeOpacity={0.85}
                    >
                      <QrCode size={14} color="#FFFFFF" strokeWidth={2.2} />
                      <Text style={styles.cardActionBtnText}>Edit UPI</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setIsUpiDeleteModalOpen(true)}
                      style={[
                        styles.upiDeleteBtn,
                        {
                          backgroundColor: '#EF4444',
                          borderColor: '#DC2626',
                        },
                      ]}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel="Delete UPI"
                    >
                      <Trash2 size={16} color="#FFFFFF" strokeWidth={2.3} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => setBankingModal('upi')}
                    style={[styles.cardActionBtn, { backgroundColor: '#0F172A', flexDirection: 'row', gap: 7 }]}
                    activeOpacity={0.85}
                  >
                    <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                    <Text style={styles.cardActionBtnText}>Link Merchant UPI</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Direct Bank Transfer */}
              <View style={[styles.sectionCard, cardSurface]}>
                <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                  <View style={[styles.sectionIconBox, { backgroundColor: '#09090B', borderColor: '#09090B' }]}>
                    <Landmark size={16} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: textPrimary }]}>Direct Bank Transfer</Text>
                    <Text style={[styles.sectionDesc, { color: textSecondary }]}>NEFT / IMPS / RTGS Inflow</Text>
                  </View>
                </View>

                {form.inflowAccountNumber ? (
                  <View style={[styles.bankDataBox, subtleSurface, { borderBottomWidth: 0, overflow: 'hidden', position: 'relative' }]}>
                    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Defs>
                        <LinearGradient id="bankInnerFade" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="68%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="100%" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bankInnerFade)" />
                    </Svg>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={[styles.bankDataVal, { color: textPrimary }]}>{form.inflowBankName || 'Commercial Bank'}</Text>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: textSecondary }}>{form.inflowAccountType}</Text>
                    </View>
                    <Text style={{ fontSize: 11.5, color: textSecondary, marginTop: 2 }}>{form.inflowAccountHolder}</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                      <View>
                        <Text style={[styles.bankDataKicker, { color: textSecondary }]}>ACCOUNT NO.</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                          <Text style={[styles.bankMonoVal, { color: textPrimary }]}>
                            {revealedBank ? form.inflowAccountNumber : `•••• ${form.inflowAccountNumber.slice(-4)}`}
                          </Text>
                          <TouchableOpacity onPress={() => setRevealedBank((v) => !v)}>
                            {revealedBank ? <EyeOff size={13} color={textSecondary} /> : <Eye size={13} color={textSecondary} />}
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.bankDataKicker, { color: textSecondary }]}>IFSC</Text>
                        <Text style={[styles.bankMonoVal, { color: textPrimary, marginTop: 2 }]}>{form.inflowIfsc || '—'}</Text>
                      </View>
                    </View>
                  </View>
                ) : (
                  <View style={[styles.emptyBox, subtleSurface, { borderBottomWidth: 0, overflow: 'hidden', position: 'relative' }]}>
                    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Defs>
                        <LinearGradient id="bankEmptyFade" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="65%" stopColor={isDark ? '#0F172A' : '#F8FAFC'} stopOpacity="0" />
                          <Stop offset="100%" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bankEmptyFade)" />
                    </Svg>
                    <Text style={[styles.emptyBoxDesc, { color: textSecondary }]}>
                      Configure your receiving bank account for direct NEFT/IMPS settlements.
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={() => setBankingModal('inflow')}
                  style={[styles.cardActionBtn, subtleSurface, { borderWidth: 1 }]}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.cardActionBtnText, { color: textPrimary }]}>
                    {form.inflowAccountNumber ? 'Edit Receiving Bank Account' : '+ Add Bank Account'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Card Payments Gateway */}
              <View style={[styles.sectionCard, cardSurface, { position: 'relative', overflow: 'hidden' }]}>
                <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                  <View style={[styles.sectionIconBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FFFBEB', borderColor: isDark ? 'rgba(245,158,11,0.3)' : '#FDE68A' }]}>
                    <CreditCard size={16} color={isDark ? '#FBBF24' : '#B45309'} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: textPrimary }]}>Card Payments Gateway</Text>
                    <Text style={[styles.sectionDesc, { color: textSecondary }]}>POS, Debit &amp; Credit Cards</Text>
                  </View>
                </View>

                <View style={styles.cardRailsRow}>
                  {['Visa', 'Mastercard', 'RuPay', 'Amex'].map((net) => (
                    <View key={net} style={[styles.cardRailChip, subtleSurface]}>
                      <Text style={[styles.cardRailChipText, { color: textPrimary }]}>{net}</Text>
                    </View>
                  ))}
                </View>
                <Text style={[styles.sectionDesc, { color: textSecondary, marginTop: 10, lineHeight: 17 }]}>
                  Accept in-person POS card swipes at the front desk with zero sensitive card credential storage (Tokenized PCI-DSS Level 1).
                </Text>

                {/* Dark Coming Soon Overlay */}
                <View style={styles.cardComingSoonOverlay}>
                  <Text style={styles.cardComingSoonText}>COMING SOON</Text>
                </View>
              </View>
            </>
          ) : (
            <>
              {/* Payout Source Account */}
              <View style={[styles.sectionCard, cardSurface]}>
                <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                  <View style={[styles.sectionIconBox, { backgroundColor: '#0F172A', borderColor: '#0F172A' }]}>
                    <Building2 size={16} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: textPrimary }]}>Payout Source Account</Text>
                    <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                      Designated source for staff &amp; trainer salary batches
                    </Text>
                  </View>
                </View>

                {form.payoutAccountNumber ? (
                  <View style={[styles.bankDataBox, subtleSurface]}>
                    <Text style={[styles.bankDataVal, { color: textPrimary }]}>{form.payoutBankName || 'Disbursing Bank'}</Text>
                    <Text style={{ fontSize: 11.5, color: textSecondary, marginTop: 2 }}>{form.payoutAccountHolder}</Text>
                    <Text style={[styles.bankMonoVal, { color: textPrimary, marginTop: 8 }]}>
                      •••• {form.payoutAccountNumber.slice(-4)} · IFSC: {form.payoutIfsc || '—'}
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.emptyBox, subtleSurface]}>
                    <Text style={[styles.emptyBoxDesc, { color: textSecondary }]}>
                      Designate a corporate source account for preparing trainer &amp; staff payroll batches.
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={() => setBankingModal('outflow')}
                  style={[styles.cardActionBtn, { backgroundColor: '#0F172A' }]}
                  activeOpacity={0.85}
                >
                  <Text style={styles.cardActionBtnText}>
                    {form.payoutAccountNumber ? 'Edit Payout Source Account' : '+ Add Payout Source Account'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Payroll Preparation Note */}
              <View style={[styles.sectionCard, cardSurface]}>
                <View style={[styles.sectionHeader, { borderBottomColor: isDark ? '#334155' : '#F1F5F9' }]}>
                  <View style={[styles.sectionIconBox, subtleSurface]}>
                    <ShieldCheck size={16} color="#10B981" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: textPrimary }]}>Payroll Preparation &amp; Disbursement</Text>
                    <Text style={[styles.sectionDesc, { color: textSecondary }]}>
                      Non-custodial bank portal authorization
                    </Text>
                  </View>
                </View>
                <Text style={[styles.sectionDesc, { color: textSecondary, marginTop: 10, lineHeight: 17 }]}>
                  Disbursement occurs solely when you upload the prepared batch or authorize release inside your bank portal with OTP/biometric approval.
                </Text>
              </View>
            </>
          )}

          {/* Non-Custodial Policy FAQ Card (Blended & Faded Bottom) */}
          <View
            style={[
              styles.contactBlendCard,
              {
                borderColor: isDark ? '#334155' : '#E2E8F0',
                borderBottomWidth: 0,
              },
            ]}
          >
            <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <LinearGradient id="bankingPolicyFade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="1" />
                  <Stop offset="62%" stopColor={isDark ? '#1E293B' : '#FFFFFF'} stopOpacity="0.94" />
                  <Stop offset="100%" stopColor={isDark ? '#090D16' : '#F4F7FB'} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#bankingPolicyFade)" />
            </Svg>

            <View
              style={[
                styles.sectionHeader,
                {
                  borderBottomColor: isDark ? '#334155' : '#F1F5F9',
                },
              ]}
            >
              <View style={[styles.sectionIconBox, { backgroundColor: '#09090B', borderColor: '#09090B' }]}>
                <Lock size={15} color="#FFFFFF" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: textPrimary }]}>Security &amp; Non-Custodial Data Policy</Text>
                <Text style={[styles.sectionDesc, { color: textSecondary }]}>Zero-custody settlement safeguards</Text>
              </View>
            </View>

            <View style={{ gap: 8, marginTop: 12 }}>
              {NON_CUSTODIAL_FAQS.map((item) => {
                const expanded = expandedPolicyId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => setExpandedPolicyId(expanded ? null : item.id)}
                    activeOpacity={0.78}
                    style={[
                      styles.faqItem,
                      subtleSurface,
                      {
                        paddingVertical: 11,
                        paddingHorizontal: 12,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <Text style={[styles.faqQ, { color: textPrimary, flex: 1 }]}>{item.q}</Text>
                      {expanded ? (
                        <ChevronUp size={15} color={isDark ? '#F8FAFC' : '#09090B'} strokeWidth={2.3} />
                      ) : (
                        <ChevronDown size={15} color={isDark ? '#F8FAFC' : '#09090B'} strokeWidth={2.3} />
                      )}
                    </View>
                    {expanded && (
                      <Text style={[styles.faqA, { color: textSecondary, marginTop: 6, lineHeight: 17 }]}>
                        {item.a}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* ════════════════════════════════════════════════════════════════
          MODALS: ADD BRANCH & BANKING ACCOUNT EDIT
          ════════════════════════════════════════════════════════════════ */}
      <SmoothBottomSheetModal
        visible={isYearModalOpen}
        onClose={() => setIsYearModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>Founded Year</Text>
                <TouchableOpacity onPress={() => setIsYearModalOpen(false)}>
                  <X size={18} color={textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                <View style={{ gap: 6 }}>
                  {FOUNDED_YEARS.map((yr) => {
                    const selected = form.foundedYear === yr;
                    return (
                      <TouchableOpacity
                        key={yr}
                        onPress={() => {
                          updateField('foundedYear', yr);
                          setIsYearModalOpen(false);
                        }}
                        style={[
                          styles.dropdownOptionRow,
                          {
                            backgroundColor: selected ? (isDark ? '#0F172A' : '#F1F5F9') : 'transparent',
                            borderColor: selected ? '#0F172A' : isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.dropdownOptionText, { color: textPrimary }]}>{yr}</Text>
                        {selected && <Check size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.5} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={isStateModalOpen}
        onClose={() => setIsStateModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>Select State / UT</Text>
                <TouchableOpacity onPress={() => setIsStateModalOpen(false)}>
                  <X size={18} color={textSecondary} />
                </TouchableOpacity>
              </View>
              <TextInput
                value={stateSearch}
                onChangeText={setStateSearch}
                placeholder="Search Indian state or UT..."
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
              />
              <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                <View style={{ gap: 6 }}>
                  {ALL_INDIAN_STATES_AND_UTS.filter((st) =>
                    st.toLowerCase().includes(stateSearch.trim().toLowerCase())
                  ).map((st) => {
                    const selected = form.state === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        onPress={() => {
                          updateField('state', st);
                          setIsStateModalOpen(false);
                          setStateSearch('');
                        }}
                        style={[
                          styles.dropdownOptionRow,
                          {
                            backgroundColor: selected ? (isDark ? '#0F172A' : '#F1F5F9') : 'transparent',
                            borderColor: selected ? '#0F172A' : isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.dropdownOptionText, { color: textPrimary }]}>{st}</Text>
                        {selected && <Check size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.5} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={isCustomSlotModalOpen}
        onClose={() => setIsCustomSlotModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>Custom Slot Duration</Text>
                <TouchableOpacity onPress={() => setIsCustomSlotModalOpen(false)}>
                  <X size={18} color={textSecondary} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.fieldLabel, { color: textPrimary }]}>
                Enter duration (e.g. 75m or 1h 30m)
              </Text>
              <TextInput
                value={customSlotInput}
                onChangeText={setCustomSlotInput}
                placeholder="e.g. 75m"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 14 }]}
              />
              <TouchableOpacity
                onPress={() => {
                  const val = customSlotInput.trim();
                  if (!val) return;
                  const normalized = /^\d+$/.test(val) ? `${val}m` : val;
                  setForm((prev) => ({
                    ...prev,
                    customDurations: prev.customDurations.includes(normalized)
                      ? prev.customDurations
                      : [...prev.customDurations, normalized],
                    slotDurationMinutes: normalized,
                  }));
                  setCustomSlotInput('');
                  setIsCustomSlotModalOpen(false);
                }}
                style={styles.primarySaveBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.primarySaveBtnText}>Add &amp; Select Duration</Text>
              </TouchableOpacity>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={isBusinessTypeModalOpen}
        onClose={() => setIsBusinessTypeModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>
                  Facility Classification
                </Text>
                <TouchableOpacity onPress={() => setIsBusinessTypeModalOpen(false)}>
                  <X size={18} color={textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={{ gap: 8 }}>
                {BUSINESS_TYPES.map((type) => {
                  const selected = form.businessType === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      onPress={() => {
                        updateField('businessType', type);
                        setIsBusinessTypeModalOpen(false);
                      }}
                      activeOpacity={0.8}
                      style={[
                        styles.dropdownOptionRow,
                        {
                          backgroundColor: selected
                            ? isDark
                              ? '#0F172A'
                              : '#F1F5F9'
                            : 'transparent',
                          borderColor: selected
                            ? '#0F172A'
                            : isDark
                            ? '#334155'
                            : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          { color: textPrimary },
                        ]}
                      >
                        {type}
                      </Text>
                      {selected && (
                        <Check size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.5} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={isBranchModalOpen}
        onClose={() => setIsBranchModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>Add Secondary Branch</Text>
                <TouchableOpacity onPress={() => setIsBranchModalOpen(false)}>
                  <X size={18} color={textSecondary} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Branch Name</Text>
              <TextInput
                value={newBranchName}
                onChangeText={setNewBranchName}
                placeholder="e.g., Salt Lake Sector V Branch"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
              />

              <Text style={[styles.fieldLabel, { color: textPrimary }]}>City / Locality</Text>
              <TextInput
                value={newBranchCity}
                onChangeText={setNewBranchCity}
                placeholder="City"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
              />

              <Text style={[styles.fieldLabel, { color: textPrimary }]}>Branch Manager</Text>
              <TextInput
                value={newBranchManager}
                onChangeText={setNewBranchManager}
                placeholder="Manager name"
                placeholderTextColor={textSecondary}
                style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 16 }]}
              />

              <TouchableOpacity onPress={handleAddBranch} style={styles.primarySaveBtn} activeOpacity={0.85}>
                <Text style={styles.primarySaveBtnText}>Save Branch</Text>
              </TouchableOpacity>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={bankingModal !== null}
        onClose={() => setBankingModal(null)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>
                  {bankingModal === 'upi'
                    ? 'Merchant UPI'
                    : bankingModal === 'inflow'
                    ? 'Receiving Bank Account'
                    : 'Payout Source Account'}
                </Text>
                <TouchableOpacity onPress={() => setBankingModal(null)}>
                  <X size={18} color={textSecondary} />
                </TouchableOpacity>
              </View>

              {bankingModal === 'upi' ? (
                <>
                  <Text style={[styles.fieldLabel, { color: textPrimary }]}>Beneficiary Display Name</Text>
                  <TextInput
                    value={form.upiHolder}
                    onChangeText={(v) => updateField('upiHolder', v)}
                    placeholder="Gym / Merchant Name"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
                  />
                  <Text style={[styles.fieldLabel, { color: textPrimary }]}>Merchant UPI ID / VPA</Text>
                  <TextInput
                    value={form.upiId}
                    onChangeText={(v) => updateField('upiId', v)}
                    autoCapitalize="none"
                    placeholder="gymdeck@hdfcbank"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 16 }]}
                  />
                </>
              ) : (
                <>
                  <Text style={[styles.fieldLabel, { color: textPrimary }]}>Bank Name</Text>
                  <TextInput
                    value={bankingModal === 'inflow' ? form.inflowBankName : form.payoutBankName}
                    onChangeText={(v) =>
                      updateField(bankingModal === 'inflow' ? 'inflowBankName' : 'payoutBankName', v)
                    }
                    placeholder="HDFC Bank / ICICI / SBI"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
                  />
                  <Text style={[styles.fieldLabel, { color: textPrimary }]}>Account Holder</Text>
                  <TextInput
                    value={bankingModal === 'inflow' ? form.inflowAccountHolder : form.payoutAccountHolder}
                    onChangeText={(v) =>
                      updateField(bankingModal === 'inflow' ? 'inflowAccountHolder' : 'payoutAccountHolder', v)
                    }
                    placeholder="Account holder name"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
                  />
                  <Text style={[styles.fieldLabel, { color: textPrimary }]}>Account Number</Text>
                  <TextInput
                    value={bankingModal === 'inflow' ? form.inflowAccountNumber : form.payoutAccountNumber}
                    onChangeText={(v) =>
                      updateField(bankingModal === 'inflow' ? 'inflowAccountNumber' : 'payoutAccountNumber', v)
                    }
                    keyboardType="number-pad"
                    placeholder="Account number"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 10 }]}
                  />
                  <Text style={[styles.fieldLabel, { color: textPrimary }]}>IFSC Code</Text>
                  <TextInput
                    value={bankingModal === 'inflow' ? form.inflowIfsc : form.payoutIfsc}
                    onChangeText={(v) =>
                      updateField(bankingModal === 'inflow' ? 'inflowIfsc' : 'payoutIfsc', v.toUpperCase())
                    }
                    autoCapitalize="characters"
                    placeholder="HDFC0001234"
                    placeholderTextColor={textSecondary}
                    style={[styles.inputBox, subtleSurface, { color: textPrimary, marginBottom: 16 }]}
                  />
                </>
              )}

              <TouchableOpacity
                onPress={() => {
                  persistProfile();
                  setBankingModal(null);
                }}
                style={styles.primarySaveBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.primarySaveBtnText}>Save Banking Details</Text>
              </TouchableOpacity>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={isUpiDeleteModalOpen}
        onClose={() => setIsUpiDeleteModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
        <View style={styles.modalHeader}>
          <Text style={[styles.modalTitle, { color: textPrimary }]}>Remove Merchant UPI</Text>
          <TouchableOpacity onPress={() => setIsUpiDeleteModalOpen(false)}>
            <X size={18} color={textSecondary} />
          </TouchableOpacity>
        </View>
        <Text style={[styles.sectionDesc, { color: textSecondary, fontSize: 12.5, lineHeight: 18, marginBottom: 14 }]}>
          Are you sure you want to remove{' '}
          <Text style={{ fontWeight: '800', color: textPrimary }}>{form.upiId}</Text> from your Merchant UPI?
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity
            onPress={() => setIsUpiDeleteModalOpen(false)}
            style={[
              styles.primarySaveBtn,
              { flex: 1, backgroundColor: isDark ? '#27272A' : '#F1F5F9' },
            ]}
            activeOpacity={0.85}
          >
            <Text style={[styles.primarySaveBtnText, { color: textPrimary }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              const updated = { ...form, upiId: '' };
              setForm(updated);
              persistProfile(updated);
              setIsUpiDeleteModalOpen(false);
            }}
            style={[styles.primarySaveBtn, { flex: 1, backgroundColor: '#EF4444' }]}
            activeOpacity={0.85}
          >
            <Trash2 size={14} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={styles.primarySaveBtnText}>Remove UPI</Text>
          </TouchableOpacity>
        </View>
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={isUpiQrModalOpen}
        onClose={() => setIsUpiQrModalOpen(false)}
        isDark={isDark}
        bottomInset={insets.bottom}
      >
        <View style={styles.modalHeader}>
          <Text style={[styles.modalTitle, { color: textPrimary }]}>Scannable Merchant UPI QR</Text>
          <TouchableOpacity onPress={() => setIsUpiQrModalOpen(false)}>
            <X size={18} color={textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={{ alignItems: 'center', paddingVertical: 6 }}>
          <View
            style={{
              backgroundColor: '#FFFFFF',
              padding: 16,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {upiQrMatrix ? (
              <Svg
                width={196}
                height={196}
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
            ) : null}
          </View>

          <Text style={[styles.bankDataVal, { color: textPrimary, marginTop: 14, fontSize: 15 }]}>
            {form.upiHolder || form.name || 'GymDeck Merchant'}
          </Text>
          <Text style={[styles.bankMonoVal, { color: textSecondary, marginTop: 3 }]}>
            {form.upiId}
          </Text>
          <Text style={[styles.sectionDesc, { color: textSecondary, marginTop: 8, textAlign: 'center' }]}>
            Scan with Google Pay, PhonePe, Paytm, or any BHIM UPI app
          </Text>
        </View>
      </SmoothBottomSheetModal>

      {photoSheetTarget !== null && (
        <Modal
          visible
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={() => closePhotoSheet()}
        >
          <View style={styles.photoSheetRoot}>
            <TouchableWithoutFeedback onPress={() => closePhotoSheet()}>
              <Animated.View
                style={[
                  styles.photoSheetBackdrop,
                  { opacity: photoSheetFadeAnim },
                ]}
              />
            </TouchableWithoutFeedback>

            <Animated.View
              style={[
                styles.photoSheetCard,
                {
                  backgroundColor: isDark ? '#18181B' : '#FFFFFF',
                  borderColor: isDark ? '#27272A' : '#E2E8F0',
                  paddingBottom: Math.max(insets.bottom, 16),
                  transform: [{ translateY: photoSheetSlideAnim }],
                },
              ]}
            >
              <View
                style={[
                  styles.photoSheetHandle,
                  { backgroundColor: isDark ? '#3F3F46' : '#CBD5E1' },
                ]}
              />

              <View style={styles.photoSheetHeader}>
                <View
                  style={[
                    styles.photoSheetIconBox,
                    {
                      backgroundColor: isDark ? '#27272A' : '#FFF7ED',
                      borderColor: isDark ? '#3F3F46' : '#FED7AA',
                    },
                  ]}
                >
                  {photoSheetTarget === 'cover' ? (
                    <ImageIcon size={18} color={isDark ? '#FDBA74' : '#EA580C'} strokeWidth={2.2} />
                  ) : (
                    <User size={18} color={isDark ? '#FDBA74' : '#EA580C'} strokeWidth={2.2} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.photoSheetTitle, { color: textPrimary }]}>
                    {photoSheetTarget === 'cover' ? 'Gym Cover Photo' : 'Gym Profile Photo'}
                  </Text>
                  <Text style={[styles.photoSheetSub, { color: textSecondary }]}>
                    {photoSheetTarget === 'cover'
                      ? 'Widescreen 16:9 banner displayed at the top'
                      : 'Square 1:1 emblem displayed on your profile'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => closePhotoSheet()}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={[
                    styles.photoSheetCloseBtn,
                    { backgroundColor: isDark ? '#27272A' : '#F1F5F9' },
                  ]}
                >
                  <X size={16} color={textSecondary} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <View style={styles.photoSheetActions}>
                <TouchableOpacity
                  onPress={() => {
                    const target = photoSheetTarget;
                    closePhotoSheet(() => launchImageSource(target, 'library'));
                  }}
                  activeOpacity={0.82}
                  style={[
                    styles.photoSheetOption,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: isDark ? '#27272A' : '#E2E8F0',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.photoSheetOptionIcon,
                      { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' },
                    ]}
                  >
                    <ImageIcon size={17} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.1} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.photoSheetOptionTitle, { color: textPrimary }]}>
                      Choose from Photo Library
                    </Text>
                    <Text style={[styles.photoSheetOptionSub, { color: textSecondary }]}>
                      Browse and crop an existing image
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    const target = photoSheetTarget;
                    closePhotoSheet(() => launchImageSource(target, 'camera'));
                  }}
                  activeOpacity={0.82}
                  style={[
                    styles.photoSheetOption,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: isDark ? '#27272A' : '#E2E8F0',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.photoSheetOptionIcon,
                      { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' },
                    ]}
                  >
                    <Camera size={17} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.1} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.photoSheetOptionTitle, { color: textPrimary }]}>
                      Take a Photo
                    </Text>
                    <Text style={[styles.photoSheetOptionSub, { color: textSecondary }]}>
                      Capture directly with your camera
                    </Text>
                  </View>
                </TouchableOpacity>

                {Boolean(
                  photoSheetTarget === 'cover' ? form.coverPhotoUri : form.profilePhotoUri
                ) && (
                  <TouchableOpacity
                    onPress={() => {
                      const target = photoSheetTarget;
                      closePhotoSheet(() => removeProfilePhoto(target));
                    }}
                    activeOpacity={0.82}
                    style={[
                      styles.photoSheetOption,
                      {
                        backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : '#FEF2F2',
                        borderColor: isDark ? 'rgba(239,68,68,0.28)' : '#FECACA',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.photoSheetOptionIcon,
                        { backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2' },
                      ]}
                    >
                      <Trash2 size={17} color="#EF4444" strokeWidth={2.1} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.photoSheetOptionTitle, { color: '#EF4444' }]}>
                        Remove Current Photo
                      </Text>
                      <Text
                        style={[
                          styles.photoSheetOptionSub,
                          { color: isDark ? '#FCA5A5' : '#DC2626' },
                        ]}
                      >
                        Revert to default placeholder
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                onPress={() => closePhotoSheet()}
                activeOpacity={0.82}
                style={[
                  styles.photoSheetCancelBtn,
                  {
                    backgroundColor: isDark ? '#27272A' : '#F1F5F9',
                  },
                ]}
              >
                <Text style={[styles.photoSheetCancelText, { color: textPrimary }]}>Cancel</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 0,
    paddingTop: 0,
    gap: 14,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#059669',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 11,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  heroProfileCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  coverBanner: {
    width: '100%',
    backgroundColor: '#09090B',
    overflow: 'hidden',
    position: 'relative',
  },
  coverPhotoScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  coverEmptyHint: {
    position: 'absolute',
    left: 16,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  coverEmptyCamCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverEmptyHintText: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 11.5,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  coverCamBadge: {
    position: 'absolute',
    left: 16,
    bottom: 12,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(24,24,27,0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBackBtn: {
    position: 'absolute',
    left: 16,
    zIndex: 30,
    padding: 4,
  },
  heroInfoBody: {
    position: 'relative',
  },
  heroGymCodeText: {
    color: '#FDBA74',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.0,
    marginTop: 5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  identityHeaderBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 22,
  },
  emblemOuterWrap: {
    zIndex: 20,
    elevation: 6,
  },
  emblemCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
  },
  emblemInnerClip: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemImage: {
    width: '100%',
    height: '100%',
  },
  emblemCamBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#18181B',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  gymTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  gymHeroTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    flexShrink: 1,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', android: 'sans-serif-medium' }),
  },
  gymHeroTagline: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    fontFamily: Platform.select({ ios: 'AvenirNext-Regular', android: 'sans-serif' }),
  },
  heroQuickMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  heroQuickCol: {
    flex: 1,
    alignItems: 'center',
  },
  heroQuickLabel: {
    color: 'rgba(255,255,255,0.52)',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    textAlign: 'center',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  heroQuickVal: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
    textAlign: 'center',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  tabsContainer: {
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 5,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  tabButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  tabBodyStack: {
    paddingHorizontal: 16,
    gap: 14,
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
  },
  contactBlendCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    overflow: 'hidden',
    position: 'relative',
  },
  contactCardHeading: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', android: 'sans-serif-medium' }),
  },
  contactStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  contactStatusPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  contactFieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  contactValueInput: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  sectionIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', android: 'sans-serif-medium' }),
  },
  sectionDesc: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
    fontFamily: Platform.select({ ios: 'AvenirNext-Regular', android: 'sans-serif' }),
  },
  fieldGroup: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 6,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  inputBox: {
    height: 41,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  dropdownFieldBtn: {
    height: 41,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownFieldText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  dropdownOptionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inputWithIcon: {
    height: 41,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWithIconText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  scheduleGroupBox: {
    marginTop: 12,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  scheduleGroupLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 8,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  scheduleInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  scheduleSubLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 4,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  slotSegmentedTrack: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 11,
    borderWidth: 1,
  },
  slotSegmentedPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  slotAddBtn: {
    width: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekendDayToggle: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  weekendDayPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  weekendDayPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  holidayListBox: {
    marginTop: 10,
    padding: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  holidayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 8,
  },
  holidayDateText: {
    fontSize: 11,
    fontWeight: '700',
    width: 52,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  holidayNameText: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  holidayTypeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  textAreaBox: {
    minHeight: 74,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12,
    fontWeight: '500',
    textAlignVertical: 'top',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  chipsScroll: {
    gap: 7,
    paddingVertical: 2,
  },
  rowChips: {
    flexDirection: 'row',
    gap: 7,
  },
  choiceChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  choiceChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  switchSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 15,
    fontFamily: Platform.select({ ios: 'AvenirNext-Regular', android: 'sans-serif' }),
  },
  smallDarkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallDarkBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  emptyBox: {
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  emptyBoxTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 3,
  },
  emptyBoxDesc: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  branchTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  branchMeta: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  primarySaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#0F172A',
    height: 44,
    borderRadius: 12,
  },
  primarySaveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  shortcutBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  shortcutBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  faqItem: {
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  faqTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  faqQ: {
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
  },
  faqA: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 16.5,
    marginTop: 7,
  },
  bankingSegmentRow: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
  },
  bankingSegmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  bankingSegmentText: {
    fontSize: 12,
    fontWeight: '800',
  },
  activeEmeraldPill: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  activeEmeraldPillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#047857',
  },
  bankDataBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  bankDataKicker: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bankDataVal: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  bankMonoVal: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  cardActionBtn: {
    marginTop: 12,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  cardRailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
  },
  cardRailChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1,
  },
  cardRailChipText: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  portalUrlBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 12,
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  copyChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  copyChipBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  qrStarCard: {
    borderRadius: 20,
    padding: 18,
    backgroundColor: '#0A192F',
    borderWidth: 1,
    borderColor: 'rgba(125,211,252,0.22)',
    alignItems: 'center',
  },
  qrStarTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  qrStarBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(14,165,233,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.35)',
  },
  qrStarBadgeText: {
    color: '#7DD3FC',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  qrStarCodeText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  qrStarCanvas: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 16,
  },
  qrStarGymName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 12,
  },
  qrShareBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 10,
  },
  qrShareBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '800',
  },
  guideStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  guideStepNumBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideStepNumText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: '900',
  },
  heroBottomNotchWrap: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    zIndex: 10,
  },
  heroBottomNotch: {
    width: '100%',
    height: 10,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  bankingBottomNotchWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  bankingBottomNotch: {
    width: 56,
    height: 7,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
  },
  upiMiniIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiCopyPill: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiEmptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  upiDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardComingSoonOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(9, 13, 22, 0.80)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  cardComingSoonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.6,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', android: 'sans-serif-medium' }),
  },
  policyChevronBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  photoSheetBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.56)',
  },
  photoSheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 16,
  },
  photoSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  photoSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  photoSheetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', android: 'sans-serif-medium' }),
  },
  photoSheetSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
    fontFamily: Platform.select({ ios: 'AvenirNext-Regular', android: 'sans-serif' }),
  },
  photoSheetCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSheetActions: {
    gap: 10,
  },
  photoSheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  photoSheetOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSheetOptionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
  photoSheetOptionSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
    fontFamily: Platform.select({ ios: 'AvenirNext-Regular', android: 'sans-serif' }),
  },
  photoSheetCancelBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSheetCancelText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium' }),
  },
});

export default GymProfileView;

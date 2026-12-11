/**
 * GymDeck Owner Mobile - In-Place Trainers & Coaches Directory View
 *
 * Executive, high-clarity Coaching Staff management view.
 * Designed to seamlessly embed inside Home/Finance tabs when 'trainers' is active,
 * or as a standalone screen (/trainers).
 *
 * Features:
 * - Executive Hero Card with obsidian/emerald aura styling & coaching KPI stats
 * - Compact KPI Tiles (Total Coaches, Active Duty, Specialized, PT Clients)
 * - Side-by-side search bar and dropdown filter button (All, Active, Inactive, Specialization)
 * - BottomSheet Filter Modal with count badges
 * - Detailed Coach Cards with specialization badges, phone/email shortcuts, experience tags, and edit actions
 * - Add/Register Coach Modal with specialization picker, contact info, and experience
 * - Clean spacing, NO cross button, executive light/dark theme support
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  TouchableWithoutFeedback,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Image,
  Share,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { WebView as DomWebView } from '@expo/dom-webview';
import * as ImagePicker from 'expo-image-picker';
import { MMKV } from 'react-native-mmkv';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Svg, { Rect, Circle, Path, Defs, LinearGradient, Stop, SvgXml } from 'react-native-svg';
import {
  Dumbbell,
  Search,
  Plus,
  Filter,
  Phone,
  Mail,
  Award,
  ChevronDown,
  ChevronRight,
  Check,
  Star,
  Users,
  Briefcase,
  Flame,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  X,
  User,
  UserPlus,
  AlertCircle,
  ArrowRight,
  Camera,
  UploadCloud,
  Trash2,
  CreditCard,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  MessageCircle,
  Calendar,
  Eye,
  QrCode,
  Edit3,
  Download,
  Maximize2,
} from 'lucide-react-native';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../utils/qrMatrix';
import { optimizePdfFile } from '../utils/pdfOptimizer';
import { getDefaultAvatarXml } from '../utils/avatarGenerator';
import { useLocalTrainers } from '../hooks/useLocalTrainers';
import { DirectoryListWireframe } from './ui/LoadingSkeleton';
import { localMutationService } from '../services/LocalMutationService';
import { isDatabaseOpen } from '../database/LocalDatabaseManager';
import { useAuthStore } from '../store/authStore';
import { TrainerSummary } from '../types';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

export interface InPlaceTrainersViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

type TrainerFilterStatus = 'ALL' | 'ACTIVE' | 'INACTIVE';

const FILTER_DROPDOWN_OPTIONS: { id: TrainerFilterStatus; label: string; sublabel: string }[] = [
  { id: 'ALL', label: 'All Coaches', sublabel: 'Entire registered trainer roster' },
  { id: 'ACTIVE', label: 'Active Roster', sublabel: 'Currently conducting training sessions' },
  { id: 'INACTIVE', label: 'Inactive / On Leave', sublabel: 'Off-duty or archived coaching profiles' },
];

const SPECIALIZATIONS_LIST = [
  'Strength & Conditioning',
  'Functional & CrossFit',
  'Cardio & HIIT',
  'Bodybuilding & Hypertrophy',
  'Yoga & Flexibility',
  'Weight Loss & Nutrition',
  'Rehabilitation & Mobility',
];

const PAYOUT_DATES_LIST = [
  '1st of Month',
  '5th of Month',
  '7th of Month',
  '10th of Month',
  '15th of Month',
  '25th of Month',
  'Last Day of Month',
];

const trainerMetaStorage = new MMKV({ id: 'gymdeck-trainer-meta' });

interface CoachExtendedMeta {
  profilePhoto: string | null;
  whatsappNumber: string | null;
  upiId: string | null;
  displayBio: string | null;
  monthlySalary: number | null;
  payoutDay: string | null;
  ptCommissionPct: string | null;
  customAllowanceLabel: string | null;
  customAllowanceAmount: number | null;
  payrollNotes: string | null;
  documents: {
    idProof?: string | null;
    certification?: string | null;
    resume?: string | null;
    others?: string | null;
  };
}

function getCoachExtendedMeta(coach: TrainerSummary): CoachExtendedMeta {
  let stored: any = null;
  const cleanPhone = (coach.phone || '').replace(/[^0-9+]/g, '');
  const phone10 = cleanPhone.replace(/\D/g, '').slice(-10);
  const nameKey = (coach.fullName || '').trim().toLowerCase();
  try {
    const raw =
      (coach.id ? trainerMetaStorage.getString(`coach_meta_${coach.id}`) : undefined) ||
      (cleanPhone ? trainerMetaStorage.getString(`coach_meta_${cleanPhone}`) : undefined) ||
      (phone10 ? trainerMetaStorage.getString(`coach_meta_${phone10}`) : undefined) ||
      (nameKey ? trainerMetaStorage.getString(`coach_meta_name_${nameKey}`) : undefined);
    if (raw) {
      stored = JSON.parse(raw);
    }
  } catch {
    stored = null;
  }

  let parsedWa: string | null = stored?.whatsappNumber || null;
  let parsedUpi: string | null = stored?.upiId || null;
  let displayBio = coach.bio || null;

  if (displayBio) {
    const parts = displayBio.split('•').map((s) => s.trim());
    const cleanParts: string[] = [];
    for (const part of parts) {
      if (part.toLowerCase().startsWith('whatsapp:')) {
        if (!parsedWa) parsedWa = part.slice(9).trim();
      } else if (part.toLowerCase().startsWith('upi:')) {
        if (!parsedUpi) parsedUpi = part.slice(4).trim();
      } else if (part) {
        cleanParts.push(part);
      }
    }
    displayBio = cleanParts.length > 0 ? cleanParts.join(' • ') : null;
  }

  return {
    profilePhoto: stored?.profilePhoto || (coach as any)?.profilePhotoUrl || (coach as any)?.avatarUrl || null,
    whatsappNumber: parsedWa,
    upiId: parsedUpi,
    displayBio,
    monthlySalary: stored?.monthlySalary != null ? Number(stored.monthlySalary) : null,
    payoutDay: stored?.payoutDay || null,
    ptCommissionPct: stored?.ptCommissionPct || null,
    customAllowanceLabel: stored?.customAllowanceLabel || null,
    customAllowanceAmount: stored?.customAllowanceAmount != null ? Number(stored.customAllowanceAmount) : null,
    payrollNotes: stored?.payrollNotes || null,
    documents: stored?.documents || {},
  };
}

export const InPlaceTrainersView: React.FC<InPlaceTrainersViewProps> = ({ isDark = false }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const gymId = user?.gymId;

  // Local-first trainers hook
  const { trainers = [], isLoading, isBootstrapping, isRefetching, refetch } = useLocalTrainers();
  const showListWireframe =
    isLoading || ((isBootstrapping || isRefetching) && trainers.length === 0);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<TrainerFilterStatus>('ALL');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [selectedCoach, setSelectedCoach] = useState<TrainerSummary | null>(null);

  // Add / Edit Trainer Modal State (3-Page Flow matching Member Directory)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [coachFormMode, setCoachFormMode] = useState<'add' | 'edit'>('add');
  const [editingCoachId, setEditingCoachId] = useState<string | null>(null);
  const [isDirectDocUpload, setIsDirectDocUpload] = useState(false);
  const [regPage, setRegPage] = useState<1 | 2 | 3 | 4>(1);
  const coachScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWhatsApp, setFormWhatsApp] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formUpiId, setFormUpiId] = useState('');
  const [formSpecialization, setFormSpecialization] = useState('Strength & Conditioning');
  const [isSpecialtyDropdownOpen, setIsSpecialtyDropdownOpen] = useState(false);
  const [formExperience, setFormExperience] = useState('3');
  const [formBio, setFormBio] = useState('');
  const [formSalary, setFormSalary] = useState('');
  const [formPayoutDay, setFormPayoutDay] = useState('1st of Month');
  const [isPayoutDayDropdownOpen, setIsPayoutDayDropdownOpen] = useState(false);
  const [formPtCommission, setFormPtCommission] = useState('');
  const [formCustomAllowanceLabel, setFormCustomAllowanceLabel] = useState('');
  const [formCustomAllowanceAmount, setFormCustomAllowanceAmount] = useState('');
  const [formPayrollNotes, setFormPayrollNotes] = useState('');
  const [formProfilePhoto, setFormProfilePhoto] = useState<string | null>(null);
  const [formDocs, setFormDocs] = useState<{
    idProof: string | null;
    certification: string | null;
    resume: string | null;
    others: string | null;
  }>({ idProof: null, certification: null, resume: null, others: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [missingCoachErrors, setMissingCoachErrors] = useState<{
    fullName?: boolean;
    phone?: boolean;
    whatsapp?: boolean;
  }>({});
  const coachShakeAnim = useRef(new Animated.Value(0)).current;
  const coachErrorResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerCoachValidationShake = (fields: {
    fullName?: boolean;
    phone?: boolean;
    whatsapp?: boolean;
  }) => {
    setMissingCoachErrors(fields);
    coachShakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(coachShakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
      Animated.timing(coachShakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();

    if (coachErrorResetRef.current) {
      clearTimeout(coachErrorResetRef.current);
    }
    coachErrorResetRef.current = setTimeout(() => {
      setMissingCoachErrors({});
    }, 2500);
  };

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;
  const profileModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const profileModalTranslateY = useRef(new Animated.Value(750)).current;
  const [previewCoachDoc, setPreviewCoachDoc] = useState<{ label: string; sublabel: string; icon: any; uri: string | null } | null>(null);
  const [isPdfFullscreen, setIsPdfFullscreen] = useState(false);
  const [isQrZoomModalOpen, setIsQrZoomModalOpen] = useState(false);
  const qrBackdropAnim = useRef(new Animated.Value(0)).current;
  const qrTranslateY = useRef(new Animated.Value(500)).current;

  const openQrZoomModal = () => {
    setIsQrZoomModalOpen(true);
    qrBackdropAnim.setValue(0);
    qrTranslateY.setValue(260);
    Animated.parallel([
      Animated.timing(qrBackdropAnim, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(qrTranslateY, {
        toValue: 0,
        duration: 170,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeQrZoomModal = () => {
    Animated.parallel([
      Animated.timing(qrBackdropAnim, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(qrTranslateY, {
        toValue: 500,
        duration: 230,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsQrZoomModalOpen(false);
    });
  };
  const vaultDocBackdropAnim = useRef(new Animated.Value(0)).current;
  const vaultDocTranslateY = useRef(new Animated.Value(750)).current;

  const openCoachVaultDoc = (doc: { label: string; sublabel: string; icon: any; uri: string | null }) => {
    setPreviewCoachDoc(doc);
    setIsPdfFullscreen(false);
    const startOffset = Math.max(screenHeight, 750);
    vaultDocBackdropAnim.setValue(0);
    vaultDocTranslateY.setValue(startOffset);
    Animated.parallel([
      Animated.timing(vaultDocBackdropAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(vaultDocTranslateY, {
        toValue: 0,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeCoachVaultDoc = () => {
    const endOffset = Math.max(screenHeight, 750);
    Animated.parallel([
      Animated.timing(vaultDocBackdropAnim, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(vaultDocTranslateY, {
        toValue: endOffset,
        duration: 250,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setPreviewCoachDoc(null);
      setIsPdfFullscreen(false);
    });
  };

  const openProfileModal = (coach: TrainerSummary) => {
    setSelectedCoach(coach);
    profileModalBackdropAnim.setValue(0);
    profileModalTranslateY.setValue(750);
    Animated.parallel([
      Animated.timing(profileModalBackdropAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(profileModalTranslateY, {
        toValue: 0,
        friction: 9,
        tension: 75,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeProfileModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(profileModalBackdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(profileModalTranslateY, {
        toValue: 750,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setSelectedCoach(null);
      setPreviewCoachDoc(null);
      if (typeof onClosed === 'function') {
        onClosed();
      }
    });
  };

  // Filter Modal Animation Effect
  useEffect(() => {
    if (isFilterDropdownOpen) {
      filterSheetTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(filterSheetTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(filterSheetTranslateY, { toValue: 600, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [isFilterDropdownOpen]);

  // Add Modal Animation Effect
  useEffect(() => {
    if (isAddModalOpen) {
      addModalTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(addModalTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    }
  }, [isAddModalOpen]);

  const closeAddModal = () => {
    Animated.parallel([
      Animated.timing(addModalBackdropAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(addModalTranslateY, { toValue: 750, duration: 240, useNativeDriver: true }),
    ]).start(() => {
      setIsAddModalOpen(false);
      setCoachFormMode('add');
      setEditingCoachId(null);
      setIsDirectDocUpload(false);
      setRegPage(1);
      setIsSpecialtyDropdownOpen(false);
      setIsPayoutDayDropdownOpen(false);
      setMissingCoachErrors({});
    });
  };

  const openEditCoachModal = (coach: TrainerSummary, directDocUpload = false) => {
    const meta = getCoachExtendedMeta(coach);
    setCoachFormMode('edit');
    setEditingCoachId(coach.id);
    setIsDirectDocUpload(directDocUpload);
    setFormFullName(coach.fullName || '');
    setFormPhone(coach.phone || '');
    setFormWhatsApp(meta.whatsappNumber || coach.phone || '');
    setFormEmail(coach.email || '');
    setFormUpiId(meta.upiId || '');
    setFormSpecialization(coach.specialization || 'Strength & Conditioning');
    setFormExperience(coach.experienceYears ? String(coach.experienceYears) : '3');
    setFormBio(meta.displayBio || '');
    setFormSalary(meta.monthlySalary ? String(meta.monthlySalary) : '');
    setFormPayoutDay(meta.payoutDay || '1st of Month');
    setIsPayoutDayDropdownOpen(false);
    setFormPtCommission(meta.ptCommissionPct || '');
    setFormCustomAllowanceLabel(meta.customAllowanceLabel || '');
    setFormCustomAllowanceAmount(meta.customAllowanceAmount ? String(meta.customAllowanceAmount) : '');
    setFormPayrollNotes(meta.payrollNotes || '');
    setFormProfilePhoto(meta.profilePhoto || null);
    setFormDocs({
      idProof: meta.documents?.idProof || null,
      certification: meta.documents?.certification || null,
      resume: meta.documents?.resume || null,
      others: meta.documents?.others || null,
    });
    setRegPage(1);
    setIsSpecialtyDropdownOpen(false);
    setMissingCoachErrors({});
    setIsAddModalOpen(true);
  };

  // Filtered Trainer Dataset
  const filteredTrainers = useMemo(() => {
    return trainers.filter((t) => {
      // Status filter
      if (activeFilter === 'ACTIVE' && !t.isActive) return false;
      if (activeFilter === 'INACTIVE' && t.isActive) return false;

      // Specialization filter (substring match so "Strength" matches "Strength & Conditioning")
      if (
        selectedSpecialty !== 'ALL' &&
        !(t.specialization || '').toLowerCase().includes(selectedSpecialty.toLowerCase())
      ) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = t.fullName?.toLowerCase().includes(q);
        const matchPhone = t.phone?.includes(q);
        const matchSpecialty = t.specialization?.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchSpecialty) return false;
      }
      return true;
    });
  }, [trainers, activeFilter, selectedSpecialty, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeFilter, selectedSpecialty]);

  const totalPages = Math.max(1, Math.ceil(filteredTrainers.length / ITEMS_PER_PAGE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const paginatedTrainers = useMemo(() => {
    const startIndex = (validCurrentPage - 1) * ITEMS_PER_PAGE;
    return filteredTrainers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredTrainers, validCurrentPage]);

  // Aggregate Metrics
  const stats = useMemo(() => {
    const total = trainers.length;
    const active = trainers.filter((t) => t.isActive).length;
    const inactive = total - active;
    const totalClients = trainers.reduce((acc, curr) => acc + (curr.activeClientsCount || 0), 0);
    const specialtiesCount = new Set(
      trainers.map((t) => (t.specialization || '').trim()).filter(Boolean),
    ).size;
    return { total, active, inactive, totalClients, specialtiesCount };
  }, [trainers]);

  const validateCoachPage1 = (): boolean => {
    const cleanPhone = formPhone.replace(/[^0-9+]/g, '');
    const cleanWa = formWhatsApp.replace(/[^0-9+]/g, '');
    const missingName = !formFullName.trim();
    const missingPhone = !cleanPhone || cleanPhone.length < 7;
    const missingWa = !cleanWa || cleanWa.length < 7;
    if (missingName || missingPhone || missingWa) {
      triggerCoachValidationShake({
        fullName: missingName,
        phone: missingPhone,
        whatsapp: missingWa,
      });
      return false;
    }
    setMissingCoachErrors({});
    return true;
  };

  const handleNextCoachPage = () => {
    if (regPage === 1 && !validateCoachPage1()) return;
    if (regPage < 4) {
      setRegPage((prev) => (prev + 1) as 1 | 2 | 3 | 4);
      coachScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  };

  const handlePrevCoachPage = () => {
    if (regPage > 1) {
      setRegPage((prev) => (prev - 1) as 1 | 2 | 3 | 4);
      coachScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  };

  const handleTakeCoachPhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission', 'Please allow camera access in Settings to capture a coach photo.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
        base64: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setFormProfilePhoto(
          asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri
        );
      }
    } catch (e: any) {
      Alert.alert('Camera Error', e?.message || 'Could not capture photo.');
    }
  };

  const handlePickCoachPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
        base64: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setFormProfilePhoto(
          asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri
        );
      }
    } catch (e: any) {
      Alert.alert('Gallery Error', e?.message || 'Could not select photo.');
    }
  };

  const [docSourceTarget, setDocSourceTarget] = useState<'idProof' | 'certification' | 'resume' | 'others' | null>(null);
  const docSourceBackdropAnim = useRef(new Animated.Value(0)).current;
  const docSourceSlideAnim = useRef(new Animated.Value(340)).current;

  // Custom Coach Onboarded Success Modal State
  const [onboardedCoach, setOnboardedCoach] = useState<{
    id?: string;
    mode?: 'onboarded' | 'updated';
    fullName: string;
    phone: string;
    whatsappNumber?: string;
    email?: string;
    upiId?: string;
    monthlySalary?: number | null;
    payoutDay?: string | null;
    specialization: string;
    experienceYears: number;
    profilePhoto?: string | null;
    coachRecord?: TrainerSummary | null;
  } | null>(null);
  const onboardedBackdropAnim = useRef(new Animated.Value(0)).current;
  const onboardedSlideAnim = useRef(new Animated.Value(420)).current;

  const openOnboardedModal = (payload: NonNullable<typeof onboardedCoach>) => {
    setOnboardedCoach(payload);
    onboardedBackdropAnim.setValue(0);
    onboardedSlideAnim.setValue(420);
    Animated.parallel([
      Animated.timing(onboardedBackdropAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(onboardedSlideAnim, {
        toValue: 0,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeOnboardedModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(onboardedBackdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(onboardedSlideAnim, {
        toValue: 420,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setOnboardedCoach(null);
      if (typeof onClosed === 'function') {
        onClosed();
      }
    });
  };

  const openCoachDocPicker = (slot: 'idProof' | 'certification' | 'resume' | 'others') => {
    setDocSourceTarget(slot);
    docSourceBackdropAnim.setValue(0);
    docSourceSlideAnim.setValue(340);
    Animated.parallel([
      Animated.timing(docSourceBackdropAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(docSourceSlideAnim, {
        toValue: 0,
        tension: 68,
        friction: 11,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeCoachDocPicker = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(docSourceBackdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(docSourceSlideAnim, {
        toValue: 340,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setDocSourceTarget(null);
      if (typeof onClosed === 'function') {
        onClosed();
      }
    });
  };

  const handlePickDocFromGallery = async () => {
    const slot = docSourceTarget;
    if (!slot) return;
    closeCoachDocPicker();
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setFormDocs((prev) => ({ ...prev, [slot]: res.assets[0].uri }));
      }
    } catch (e: any) {
      Alert.alert('Gallery Error', e?.message || 'Could not select image.');
    }
  };

  const handlePickDocFromFiles = async () => {
    const slot = docSourceTarget;
    if (!slot) return;
    closeCoachDocPicker();
    try {
      const DocumentPicker = require('expo-document-picker');
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        const pickedAsset = res.assets[0];
        const pickedUri = pickedAsset.uri;
        const isPdf =
          pickedAsset.mimeType === 'application/pdf' ||
          String(pickedAsset.name || pickedUri).toLowerCase().endsWith('.pdf');

        setFormDocs((prev) => ({ ...prev, [slot]: pickedUri }));

        if (isPdf) {
          void optimizePdfFile(pickedUri)
            .then((opt) => {
              if (opt.wasOptimized && opt.uri && opt.uri !== pickedUri) {
                setFormDocs((prev) =>
                  prev[slot] === pickedUri ? { ...prev, [slot]: opt.uri } : prev
                );
              }
            })
            .catch(() => {});
        }
      }
    } catch (e: any) {
      Alert.alert('File Picker Error', e?.message || 'Could not select document.');
    }
  };

  const getCoachDocFileName = (uri: string | null): string => {
    if (!uri) return '';
    try {
      const clean = decodeURIComponent(uri.split('?')[0] || '');
      return clean.split('/').pop() || 'Document';
    } catch {
      return 'Document';
    }
  };

  // Add / Update Trainer Submit
  const handleCreateTrainer = async () => {
    if (!validateCoachPage1()) {
      setRegPage(1);
      return;
    }
    const cleanPhone = formPhone.replace(/[^0-9+]/g, '');
    const cleanWa = formWhatsApp.replace(/[^0-9+]/g, '');

    try {
      setIsSubmitting(true);
      const cleanUpi = formUpiId.trim();
      const upiQrPayload =
        cleanUpi.includes('@') && cleanUpi.length >= 5
          ? `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(formFullName.trim() || 'Coach')}&cu=INR`
          : null;
      const bioExtras = [
        formBio.trim(),
        cleanWa ? `WhatsApp: ${cleanWa}` : '',
        cleanUpi ? `UPI: ${cleanUpi}` : '',
      ]
        .filter(Boolean)
        .join(' • ');

      if (coachFormMode === 'edit' && editingCoachId) {
        if (isDatabaseOpen()) {
          await localMutationService.updateTrainer(
            editingCoachId,
            {
              fullName: formFullName.trim(),
              phone: cleanPhone,
              email: formEmail.trim() || null,
              specialization: formSpecialization,
              experienceYears: Number(formExperience) || 1,
              bio: bioExtras || null,
            },
            gymId
          );
        }

        try {
          const metaPayload = JSON.stringify({
            whatsappNumber: cleanWa,
            upiId: cleanUpi || null,
            upiQrPayload,
            profilePhoto: formProfilePhoto,
            monthlySalary: formSalary.trim() ? Number(formSalary.replace(/[^0-9.]/g, '')) || 0 : null,
            payoutDay: formPayoutDay.trim() || '1st of Month',
            ptCommissionPct: formPtCommission.trim() || null,
            customAllowanceLabel: formCustomAllowanceLabel.trim() || null,
            customAllowanceAmount: formCustomAllowanceAmount.trim() ? Number(formCustomAllowanceAmount.replace(/[^0-9.]/g, '')) || 0 : null,
            payrollNotes: formPayrollNotes.trim() || null,
            documents: formDocs,
          });
          trainerMetaStorage.set(`coach_meta_${editingCoachId}`, metaPayload);
          if (cleanPhone) {
            trainerMetaStorage.set(`coach_meta_${cleanPhone}`, metaPayload);
            const phone10 = cleanPhone.replace(/\D/g, '').slice(-10);
            if (phone10) trainerMetaStorage.set(`coach_meta_${phone10}`, metaPayload);
          }
          const nameKey = formFullName.trim().toLowerCase();
          if (nameKey) trainerMetaStorage.set(`coach_meta_name_${nameKey}`, metaPayload);
        } catch {
          // Non-blocking metadata persistence
        }

        setSelectedCoach((prev) =>
          prev && prev.id === editingCoachId
            ? {
                ...prev,
                fullName: formFullName.trim(),
                phone: cleanPhone,
                email: formEmail.trim() || null,
                specialization: formSpecialization,
                experienceYears: Number(formExperience) || 1,
                bio: bioExtras || null,
              }
            : prev
        );

        const updatedPayload = {
          id: editingCoachId,
          mode: 'updated' as const,
          fullName: formFullName.trim(),
          phone: cleanPhone,
          whatsappNumber: cleanWa || undefined,
          email: formEmail.trim() || undefined,
          upiId: cleanUpi || undefined,
          monthlySalary: formSalary.trim() ? Number(formSalary.replace(/[^0-9.]/g, '')) || null : null,
          payoutDay: formPayoutDay.trim() || '1st of Month',
          specialization: formSpecialization,
          experienceYears: Number(formExperience) || 1,
          profilePhoto: formProfilePhoto,
        };

        await queryClient.invalidateQueries({ queryKey: ['trainers'] });
        await refetch();
        closeAddModal();
        setTimeout(() => openOnboardedModal(updatedPayload), 180);
        return;
      }

      let createdRecord: any = null;
      if (isDatabaseOpen()) {
        createdRecord = await localMutationService.createTrainer({
          gymId,
          fullName: formFullName.trim(),
          phone: cleanPhone,
          email: formEmail.trim() || undefined,
          specialization: formSpecialization,
          experienceYears: Number(formExperience) || 1,
          bio: bioExtras || undefined,
          isActive: true,
        });
      }

      // Persist extended onboarding metadata (photo, docs, WhatsApp, UPI) locally
      try {
        const metaPayload = JSON.stringify({
          whatsappNumber: cleanWa,
          upiId: cleanUpi || null,
          upiQrPayload,
          profilePhoto: formProfilePhoto,
          monthlySalary: formSalary.trim() ? Number(formSalary.replace(/[^0-9.]/g, '')) || 0 : null,
          payoutDay: formPayoutDay.trim() || '1st of Month',
          ptCommissionPct: formPtCommission.trim() || null,
          customAllowanceLabel: formCustomAllowanceLabel.trim() || null,
          customAllowanceAmount: formCustomAllowanceAmount.trim() ? Number(formCustomAllowanceAmount.replace(/[^0-9.]/g, '')) || 0 : null,
          payrollNotes: formPayrollNotes.trim() || null,
          documents: formDocs,
        });
        if (createdRecord?.id) {
          trainerMetaStorage.set(`coach_meta_${createdRecord.id}`, metaPayload);
        }
        if (cleanPhone) {
          trainerMetaStorage.set(`coach_meta_${cleanPhone}`, metaPayload);
          const phone10 = cleanPhone.replace(/\D/g, '').slice(-10);
          if (phone10) trainerMetaStorage.set(`coach_meta_${phone10}`, metaPayload);
        }
        const nameKey = formFullName.trim().toLowerCase();
        if (nameKey) trainerMetaStorage.set(`coach_meta_name_${nameKey}`, metaPayload);
      } catch {
        // Non-blocking metadata persistence
      }

      const savedSnapshot = {
        id: createdRecord?.id,
        fullName: formFullName.trim(),
        phone: cleanPhone,
        whatsappNumber: cleanWa,
        email: formEmail.trim() || undefined,
        upiId: formUpiId.trim() || undefined,
        specialization: formSpecialization,
        experienceYears: Number(formExperience) || 1,
        profilePhoto: formProfilePhoto,
        coachRecord: createdRecord
          ? {
              id: createdRecord.id,
              fullName: formFullName.trim(),
              phone: cleanPhone,
              email: formEmail.trim() || null,
              specialization: formSpecialization,
              experienceYears: Number(formExperience) || 1,
              bio: bioExtras || null,
              isActive: true,
              activeClientsCount: 0,
              activePackagesCount: 0,
              commissionType: 'PERCENTAGE' as const,
              commissionRate: '0',
            }
          : null,
      };

      await queryClient.invalidateQueries({ queryKey: ['trainers'] });
      await refetch();

      closeAddModal();
      setFormFullName('');
      setFormPhone('');
      setFormWhatsApp('');
      setFormEmail('');
      setFormUpiId('');
      setFormBio('');
      setFormProfilePhoto(null);
      setFormDocs({ idProof: null, certification: null, resume: null, others: null });
      setTimeout(() => {
        openOnboardedModal(savedSnapshot);
      }, 260);
    } catch (err: any) {
      Alert.alert('Registration Failed', err?.message || 'Could not save coach profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhoneCall = (phoneNumber?: string) => {
    if (!phoneNumber) return;
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {});
  };

  const handleSendEmail = (email?: string | null) => {
    if (!email) return;
    Linking.openURL(`mailto:${email}`).catch(() => {});
  };

  const handleOpenWhatsApp = (phoneNumber?: string | null) => {
    if (!phoneNumber) return;
    let digits = phoneNumber.replace(/[^0-9]/g, '');
    if (!digits) return;
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    if (digits.length === 10) {
      digits = `91${digits}`;
    }
    Linking.openURL(`https://wa.me/${digits}`).catch(() => {});
  };

  const activeFilterMeta = useMemo(() => {
    return FILTER_DROPDOWN_OPTIONS.find((f) => f.id === activeFilter) || FILTER_DROPDOWN_OPTIONS[0];
  }, [activeFilter]);

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' }]}>
      {/* ── 1. Athletic Performance Hero Card (Notched Enterprise Relay Style) ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={{ position: 'relative' }}>
          {/* Sculpted Top-Middle Inverted Cutout Notch */}
          <View
            style={{
              position: 'absolute',
              top: -1,
              left: 0,
              right: 0,
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10,
              elevation: 10,
            }}
            pointerEvents="none"
          >
            <View
              style={{
                width: 190,
                height: 10,
                borderBottomLeftRadius: 12,
                borderBottomRightRadius: 12,
                backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
              }}
            />
          </View>

          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: '#0B1120',
                borderColor: '#1E3A8A',
                paddingTop: 22,
                paddingBottom: 18,
                paddingHorizontal: 18,
                borderRadius: 18,
              },
            ]}
          >
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="coachHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#0B1120" stopOpacity={1} />
                    <Stop offset="55%" stopColor="#172554" stopOpacity={1} />
                    <Stop offset="100%" stopColor="#1E1B4B" stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#coachHeroGrad)" rx={18} />
                <Circle cx="92%" cy="16%" r="86" fill="none" stroke="rgba(56, 189, 248, 0.14)" strokeWidth={1.5} />
                <Circle cx="92%" cy="16%" r="50" fill="none" stroke="rgba(56, 189, 248, 0.08)" strokeWidth={1} />
              </Svg>
            </View>

            <View style={{ position: 'absolute', right: 12, bottom: -14, opacity: 0.07 }} pointerEvents="none">
              <Dumbbell size={108} color="#FFFFFF" strokeWidth={1.5} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  backgroundColor: 'rgba(56,189,248,0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(56,189,248,0.32)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Dumbbell size={14} color="#38BDF8" strokeWidth={2.3} />
              </View>
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: '#38BDF8' }}>
                COACHING &amp; PERFORMANCE
              </Text>
            </View>

            <Text style={{ fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.5 }}>
              All Trainers
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: '#94A3B8', marginTop: 4 }} numberOfLines={2}>
              Manage coaching roster, specializations &amp; personal training assignments
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.10)',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} color="#34D399" strokeWidth={2.2} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#E2E8F0' }}>
                  {stats.total} Coaches · {stats.active} Active
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setCoachFormMode('add');
                  setEditingCoachId(null);
                  setFormFullName('');
                  setFormPhone('');
                  setFormWhatsApp('');
                  setFormEmail('');
                  setFormUpiId('');
                  setFormBio('');
                  setFormProfilePhoto(null);
                  setFormDocs({ idProof: null, certification: null, resume: null, others: null });
                  setRegPage(1);
                  setIsSpecialtyDropdownOpen(false);
                  setMissingCoachErrors({});
                  setIsAddModalOpen(true);
                }}
                delayPressIn={0}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                  borderRadius: 11,
                }}
              >
                <Plus size={14} color="#0F172A" strokeWidth={2.7} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }}>
                  Add Trainer
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ── 2. 2x2 Executive KPI Summary Grid ── */}
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 14 }}>
        {[
          [
            {
              label: 'TOTAL TRAINERS',
              value: String(stats.total),
              sub: 'Registered staff',
              Icon: Users,
            },
            {
              label: 'PT CLIENTS',
              value: String(stats.totalClients),
              sub: 'Assigned trainees',
              Icon: Award,
            },
          ],
        ].map((row, rowIdx) => (
          <View key={rowIdx} style={{ flexDirection: 'row', gap: 10 }}>
            {row.map((item) => {
              const IconComp = item.Icon;
              return (
                <View
                  key={item.label}
                  style={{
                    flex: 1,
                    borderRadius: 15,
                    padding: 14,
                    borderWidth: 1,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 1.5 },
                    shadowOpacity: 0.04,
                    shadowRadius: 4,
                    elevation: 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.7,
                        color: isDark ? '#94A3B8' : '#64748B',
                      }}
                    >
                      {item.label}
                    </Text>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <IconComp size={15} color={isDark ? '#F8FAFC' : '#000000'} strokeWidth={2.3} />
                    </View>
                  </View>

                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 21,
                      fontWeight: '900',
                      letterSpacing: -0.5,
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      marginTop: 6,
                    }}
                  >
                    {item.value}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '600',
                      color: isDark ? '#64748B' : '#94A3B8',
                      marginTop: 2,
                    }}
                  >
                    {item.sub}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* ── 3. Unified Search & Inline Filter Row ── */}
      <View style={styles.searchFilterRow}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
          <TextInput
            style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
            placeholder="Search coach, discipline, phone..."
            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.filterDropdownTrigger,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: activeFilter !== 'ALL' ? '#F97316' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen((v) => !v)}
          delayPressIn={0}
          activeOpacity={0.8}
        >
          <View style={styles.filterTriggerInner}>
            <Filter
              size={15}
              color={activeFilter !== 'ALL' ? '#F97316' : isDark ? '#CBD5E1' : '#334155'}
              strokeWidth={2.2}
            />
            <Text
              style={[
                styles.filterDropdownLabel,
                {
                  color: activeFilter !== 'ALL' ? '#EA580C' : isDark ? '#FFFFFF' : '#0F172A',
                  fontWeight: activeFilter !== 'ALL' ? '800' : '700',
                },
              ]}
              numberOfLines={1}
            >
              {activeFilter === 'ALL' ? 'Filter' : activeFilter === 'ACTIVE' ? 'Active' : 'Inactive'}
            </Text>
            <ChevronDown
              size={14}
              color={activeFilter !== 'ALL' ? '#EA580C' : '#94A3B8'}
              strokeWidth={2.4}
            />
          </View>
        </TouchableOpacity>
      </View>

      {isFilterDropdownOpen && (
        <Modal
          visible={isFilterDropdownOpen}
          transparent
          animationType="none"
          onRequestClose={() => setIsFilterDropdownOpen(false)}
        >
          <View style={styles.modalRoot}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: filterBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.dropdownSheetContainer,
                { transform: [{ translateY: filterSheetTranslateY }] },
              ]}
            >
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View style={[styles.dropdownHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomWidth: 1, paddingBottom: 12 }]}>
                  <View>
                    <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      ROSTER SORT &amp; FILTERS
                    </Text>
                    <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>
                      Filter Coaching Staff
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setIsFilterDropdownOpen(false)}
                    style={[
                      styles.squareCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <View style={styles.filterOptionsList}>
                  {FILTER_DROPDOWN_OPTIONS.map((opt, idx) => {
                    const isSelected = activeFilter === opt.id;
                    const IconComp = opt.id === 'ALL' ? Users : opt.id === 'ACTIVE' ? CheckCircle2 : AlertCircle;
                    const isLast = idx === FILTER_DROPDOWN_OPTIONS.length - 1;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => {
                          setActiveFilter(opt.id);
                          setIsFilterDropdownOpen(false);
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
                            {opt.sublabel}
                          </Text>
                        </View>
                        {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={2.8} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 4. Main Coaches Card Stream ── */}
      <View style={styles.cardListContainer}>
        {showListWireframe ? (
          <DirectoryListWireframe isDark={isDark} variant="trainer" count={4} />
        ) : filteredTrainers.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <Dumbbell size={32} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No Coaches Found
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery ? 'Try clearing your search query or reset filter options.' : 'Add your first personal trainer or group instructor to get started.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#1E293B' : '#0F172A' }]}
              onPress={() => setIsAddModalOpen(true)}
              delayPressIn={0}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.emptyCtaText}>Add First Coach</Text>
            </TouchableOpacity>
          </View>
        ) : (
          paginatedTrainers.map((coach) => {
            const initials = coach.fullName
              ? coach.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()
              : 'TR';
            const coachMeta = getCoachExtendedMeta(coach);

            return (
              <TouchableOpacity
                key={coach.id}
                onPress={() => openProfileModal(coach)}
                delayPressIn={0}
                activeOpacity={0.86}
                style={[
                  styles.coachCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                {/* Clean Executive Header Row (No green dot, No active tabular) */}
                <View style={styles.coachCardHeader}>
                  <View style={styles.coachAvatarBlock}>
                    <View
                      style={[
                        styles.coachAvatar,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderWidth: 1,
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      {coachMeta.profilePhoto ? (
                        <Image
                          source={{ uri: coachMeta.profilePhoto }}
                          style={styles.coachAvatarImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text style={[styles.coachAvatarText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                          {initials}
                        </Text>
                      )}
                    </View>

                    <View style={styles.coachIdentityText}>
                      <Text style={[styles.coachName, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                        {coach.fullName}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                        <Text style={[styles.coachSpecialty, { color: isDark ? '#94A3B8' : '#475569', marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>
                          {coach.specialization || 'Personal Fitness Coach'}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#64748B' : '#94A3B8' }}>•</Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: isDark ? '#94A3B8' : '#475569' }}>
                          {coach.experienceYears ? `${coach.experienceYears} Yrs Exp` : 'Certified'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Aligned 3-Column Metrics Strip */}
                <View
                  style={[
                    styles.coachDetailsRow,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderWidth: 1,
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={styles.coachDetailItem}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PT CLIENTS
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {coach.activeClientsCount || 0}
                    </Text>
                  </View>
                  <View style={[styles.coachDetailDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
                  <View style={styles.coachDetailItem}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      PACKAGES
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {coach.activePackagesCount || 0}
                    </Text>
                  </View>
                  <View style={[styles.coachDetailDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
                  <View style={[styles.coachDetailItem, { flex: 1.45 }]}>
                    <Text style={[styles.coachDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      CONTACT
                    </Text>
                    <Text style={[styles.coachDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]} numberOfLines={1}>
                      {coach.phone || 'Not listed'}
                    </Text>
                  </View>
                </View>

                {/* Aligned Action Footer */}
                <View style={styles.coachActionFooter}>
                  <TouchableOpacity
                    style={[styles.phoneBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                    onPress={() => openProfileModal(coach)}
                    delayPressIn={0}
                    activeOpacity={0.78}
                  >
                    <User size={13} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.4} />
                    <Text style={[styles.phoneBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      View Profile
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.ptAssignBtn, { backgroundColor: isDark ? '#4F46E5' : '#0F172A', borderColor: isDark ? '#6366F1' : '#0F172A' }]}
                    onPress={() => router.push('/pt' as any)}
                    delayPressIn={0}
                    activeOpacity={0.82}
                  >
                    <Award size={13} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={[styles.ptAssignBtnText, { color: '#FFFFFF' }]}>Assign PT</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      {/* Pagination Bar matching Member Directory */}
      {!showListWireframe && filteredTrainers.length > 0 && (
        <View style={styles.paginationContainer}>
          <TouchableOpacity
            style={[
              styles.pageBtn,
              {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
              validCurrentPage <= 1 && styles.pageBtnDisabled,
            ]}
            disabled={validCurrentPage <= 1}
            onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            <Text
              style={[
                styles.pageBtnText,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
                validCurrentPage <= 1 && { color: isDark ? '#475569' : '#94A3B8' },
              ]}
            >
              ← Prev
            </Text>
          </TouchableOpacity>

          <View style={styles.pageInfoBox}>
            <Text style={[styles.pageInfoText, { color: isDark ? '#F8FAFC' : '#0F172A', fontWeight: '900' }]}>
              {String(validCurrentPage).padStart(2, '0')}/{String(totalPages).padStart(2, '0')}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.pageBtn,
              {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
              validCurrentPage >= totalPages && styles.pageBtnDisabled,
            ]}
            disabled={validCurrentPage >= totalPages}
            onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            <Text
              style={[
                styles.pageBtnText,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
                validCurrentPage >= totalPages && { color: isDark ? '#475569' : '#94A3B8' },
              ]}
            >
              Next →
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 7. Add / Edit Coach Modal (Renders inside own Modal when Profile is closed; overlays Profile when editing) ── */}
      {(() => {
        const renderCoachFormSheet = () => (
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.42)' }]}>
            <TouchableWithoutFeedback onPress={closeAddModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.registrationSheetContainer,
              { transform: [{ translateY: addModalTranslateY }] },
            ]}
            pointerEvents="box-none"
          >
              <View
                style={[
                  styles.registrationSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {/* Drag Handle Bar */}
                <View style={styles.modalDragHandleContainer}>
                  <View
                    style={[
                      styles.modalDragHandle,
                      { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                    ]}
                  />
                </View>

                {/* Executive Header Row */}
                <View
                  style={[
                    styles.registrationHeaderRow,
                    { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.registrationKickerText}>
                      {coachFormMode === 'edit' && regPage === 1 && 'MODIFY REGISTRATION'}
                      {coachFormMode !== 'edit' && regPage === 1 && 'NEW COACH REGISTRATION'}
                      {regPage === 2 && 'IDENTITY CAPTURE'}
                      {regPage === 3 && 'DOCUMENT UPLOAD'}
                      {regPage === 4 && 'PAYROLL & PAYOUT'}
                    </Text>
                    <Text
                      style={[
                        styles.registrationHeaderTitle,
                        { color: isDark ? '#FFFFFF' : '#0F172A' },
                      ]}
                    >
                      {coachFormMode === 'edit' && regPage === 1
                        ? 'Edit Coach Details'
                        : regPage === 1 && 'Register New Coach'}
                      {regPage === 2 && 'Capture Coach Photo'}
                      {regPage === 3 && 'Upload Official Documents'}
                      {regPage === 4 && 'Salary & Payout Setup'}
                    </Text>
                    <Text
                      style={[
                        styles.registrationHeaderSubtitle,
                        { color: isDark ? '#94A3B8' : '#64748B' },
                      ]}
                      numberOfLines={1}
                    >
                      {coachFormMode === 'edit' && regPage === 1
                        ? 'Update coach profile, contact details, UPI & credentials.'
                        : regPage === 1 && 'Start a clean new profile with key trainer info in one focused flow.'}
                      {regPage === 2 && 'Upload a clear profile photo for identification & coaching roster.'}
                      {regPage === 3 && 'Add supporting official documents to complete the coach profile.'}
                      {regPage === 4 && 'Configure monthly base salary, payout date, and custom allowances.'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeAddModal}
                    delayPressIn={0}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={[
                      styles.modalCloseSquare,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>

                {/* Scrollable Registration Content */}
                <ScrollView
                  ref={coachScrollRef}
                  style={styles.registrationScrollView}
                  contentContainerStyle={styles.registrationScrollContent}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  bounces
                >
                  {/* PAGE 1: Identity, Contact, UPI & Discipline */}
                  {regPage === 1 && (
                    <>
                      <View style={styles.formSectionBox}>
                        <Animated.View
                          style={[
                            styles.coachFormField,
                            missingCoachErrors.fullName && { transform: [{ translateX: coachShakeAnim }] },
                          ]}
                        >
                          <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                            Full Name <Text style={{ color: '#EF4444' }}>*</Text>
                          </Text>
                          <TextInput
                            style={[
                              styles.coachFormInput,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: missingCoachErrors.fullName ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                                borderWidth: missingCoachErrors.fullName ? 1.5 : 1,
                                color: isDark ? '#FFFFFF' : '#0F172A',
                              },
                            ]}
                            placeholder="e.g. Vikram Malhotra"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            autoCapitalize="words"
                            value={formFullName}
                            onChangeText={(t) => {
                              setFormFullName(t);
                              if (missingCoachErrors.fullName) setMissingCoachErrors((p) => ({ ...p, fullName: false }));
                            }}
                          />
                        </Animated.View>

                        <View style={styles.coachFormRowTwoCol}>
                          <Animated.View
                            style={[
                              styles.coachFormField,
                              { flex: 1 },
                              missingCoachErrors.phone && { transform: [{ translateX: coachShakeAnim }] },
                            ]}
                          >
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              Contact Number <Text style={{ color: '#EF4444' }}>*</Text>
                            </Text>
                            <TextInput
                              style={[
                                styles.coachFormInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: missingCoachErrors.phone ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                                  borderWidth: missingCoachErrors.phone ? 1.5 : 1,
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="Primary phone"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              keyboardType="phone-pad"
                              value={formPhone}
                              onChangeText={(t) => {
                                setFormPhone(t);
                                if (missingCoachErrors.phone) setMissingCoachErrors((p) => ({ ...p, phone: false }));
                              }}
                            />
                          </Animated.View>

                          <Animated.View
                            style={[
                              styles.coachFormField,
                              { flex: 1 },
                              missingCoachErrors.whatsapp && { transform: [{ translateX: coachShakeAnim }] },
                            ]}
                          >
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              WhatsApp Number <Text style={{ color: '#EF4444' }}>*</Text>
                            </Text>
                            <TextInput
                              style={[
                                styles.coachFormInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: missingCoachErrors.whatsapp ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                                  borderWidth: missingCoachErrors.whatsapp ? 1.5 : 1,
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="WhatsApp phone"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              keyboardType="phone-pad"
                              value={formWhatsApp}
                              onChangeText={(t) => {
                                setFormWhatsApp(t);
                                if (missingCoachErrors.whatsapp) setMissingCoachErrors((p) => ({ ...p, whatsapp: false }));
                              }}
                            />
                          </Animated.View>
                        </View>

                        <View style={styles.coachFormRowTwoCol}>
                          <View style={[styles.coachFormField, { flex: 1.25 }]}>
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              Email Address
                            </Text>
                            <TextInput
                              style={[
                                styles.coachFormInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="coach@gymdeck.io"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              keyboardType="email-address"
                              autoCapitalize="none"
                              value={formEmail}
                              onChangeText={setFormEmail}
                            />
                          </View>

                          <View style={[styles.coachFormField, { flex: 0.75 }]}>
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              Experience
                            </Text>
                            <View
                              style={[
                                styles.coachMetricInputContainer,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <TextInput
                                style={[
                                  styles.coachMetricInputField,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                                placeholder="3"
                                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                keyboardType="numeric"
                                value={formExperience}
                                onChangeText={setFormExperience}
                              />
                              <View style={styles.coachMetricUnitBadge}>
                                <Text style={styles.coachMetricUnitText}>YRS</Text>
                              </View>
                            </View>
                          </View>
                        </View>
                      </View>

                      <View style={styles.formSectionBox}>
                        {/* Primary Specialization Dropdown Menu Button */}
                        <View style={styles.coachFormField}>
                          <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                            Primary Specialization
                          </Text>
                          <TouchableOpacity
                            style={[
                              styles.specialtyDropdownTrigger,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isSpecialtyDropdownOpen
                                  ? '#EA580C'
                                  : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                            onPress={() => setIsSpecialtyDropdownOpen((prev) => !prev)}
                            activeOpacity={0.8}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
                              <Dumbbell size={15} color="#EA580C" strokeWidth={2.3} />
                              <Text
                                style={[
                                  styles.specialtyDropdownTriggerText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                                numberOfLines={1}
                              >
                                {formSpecialization}
                              </Text>
                            </View>
                            <ChevronDown
                              size={16}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              strokeWidth={2.4}
                              style={{
                                transform: [{ rotate: isSpecialtyDropdownOpen ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>

                          {isSpecialtyDropdownOpen && (
                            <View
                              style={[
                                styles.specialtyDropdownMenu,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              {SPECIALIZATIONS_LIST.map((sp, idx) => {
                                const isSel = formSpecialization === sp;
                                return (
                                  <TouchableOpacity
                                    key={sp}
                                    style={[
                                      styles.specialtyDropdownItem,
                                      idx < SPECIALIZATIONS_LIST.length - 1 && {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: isDark ? '#334155' : '#E2E8F0',
                                      },
                                      isSel && {
                                        backgroundColor: isDark ? 'rgba(234,88,12,0.14)' : '#FFF7ED',
                                      },
                                    ]}
                                    onPress={() => {
                                      setFormSpecialization(sp);
                                      setIsSpecialtyDropdownOpen(false);
                                    }}
                                    activeOpacity={0.75}
                                  >
                                    <Text
                                      style={[
                                        styles.specialtyDropdownItemText,
                                        {
                                          color: isSel
                                            ? '#EA580C'
                                            : isDark ? '#E2E8F0' : '#1E293B',
                                          fontWeight: isSel ? '800' : '600',
                                        },
                                      ]}
                                    >
                                      {sp}
                                    </Text>
                                    {isSel && <Check size={15} color="#EA580C" strokeWidth={2.8} />}
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          )}
                        </View>

                        <View style={styles.coachFormField}>
                          <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                            Bio &amp; Certifications
                          </Text>
                          <TextInput
                            style={[
                              styles.coachBioInput,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                                color: isDark ? '#FFFFFF' : '#0F172A',
                              },
                            ]}
                            multiline
                            placeholder="ACE / ISSA certified, strength & conditioning..."
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            value={formBio}
                            onChangeText={setFormBio}
                          />
                        </View>
                      </View>
                    </>
                  )}

                  {/* PAGE 2: Capture Coach Profile Photo */}
                  {regPage === 2 && (
                    <View style={{ gap: 16 }}>
                      <View
                        style={[
                          styles.proPhotoCard,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <TouchableOpacity
                          style={[
                            styles.proAvatarCircle,
                            {
                              backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                              borderColor: formProfilePhoto
                                ? '#10B981'
                                : isDark ? '#475569' : '#CBD5E1',
                            },
                          ]}
                          onPress={handleTakeCoachPhoto}
                          activeOpacity={0.8}
                        >
                          {formProfilePhoto ? (
                            <Image
                              source={{ uri: formProfilePhoto }}
                              style={styles.proAvatarImage}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.proAvatarPlaceholder}>
                              <Camera
                                size={36}
                                color={isDark ? '#64748B' : '#94A3B8'}
                                strokeWidth={1.7}
                              />
                            </View>
                          )}

                          <View
                            style={[
                              styles.proAvatarBadge,
                              {
                                backgroundColor: formProfilePhoto
                                  ? '#10B981'
                                  : isDark ? '#334155' : '#64748B',
                              },
                            ]}
                          >
                            {formProfilePhoto ? (
                              <Check size={12} color="#FFFFFF" strokeWidth={3} />
                            ) : (
                              <Camera size={12} color="#FFFFFF" strokeWidth={2.4} />
                            )}
                          </View>
                        </TouchableOpacity>

                        <View style={{ alignItems: 'center', marginTop: 12, gap: 3 }}>
                          <Text
                            style={[
                              styles.proTitle,
                              { color: isDark ? '#FFFFFF' : '#0F172A' },
                            ]}
                          >
                            {formProfilePhoto ? 'Profile Photo Added' : 'Coach Profile Photo'}
                          </Text>
                          <Text
                            style={[
                              styles.proSubtitle,
                              { color: isDark ? '#94A3B8' : '#64748B' },
                            ]}
                          >
                            {formProfilePhoto
                              ? 'This photo will appear on coach roster cards and trainer assignments.'
                              : 'Capture using device camera or choose from your photo library.'}
                          </Text>
                        </View>

                        <View style={{ width: '100%', gap: 10, marginTop: 18 }}>
                          <View style={styles.proActionRow}>
                            <TouchableOpacity
                              style={[styles.proPrimaryBtn, { backgroundColor: '#EA580C' }]}
                              onPress={handleTakeCoachPhoto}
                              activeOpacity={0.82}
                            >
                              <Camera size={16} color="#FFFFFF" strokeWidth={2.2} />
                              <Text style={styles.proPrimaryBtnText} numberOfLines={1}>
                                {formProfilePhoto ? 'Retake Photo' : 'Take Photo'}
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={[
                                styles.proSecondaryBtn,
                                {
                                  backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                              onPress={handlePickCoachPhoto}
                              activeOpacity={0.82}
                            >
                              <UploadCloud
                                size={16}
                                color={isDark ? '#E2E8F0' : '#334155'}
                                strokeWidth={2.2}
                              />
                              <Text
                                style={[
                                  styles.proSecondaryBtnText,
                                  { color: isDark ? '#E2E8F0' : '#334155' },
                                ]}
                                numberOfLines={1}
                              >
                                Choose Library
                              </Text>
                            </TouchableOpacity>
                          </View>

                          {formProfilePhoto && (
                            <TouchableOpacity
                              style={[
                                styles.proDeletePhotoFullBtn,
                                {
                                  borderColor: isDark ? 'rgba(239,68,68,0.35)' : '#FECACA',
                                  backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : '#FEF2F2',
                                },
                              ]}
                              onPress={() => setFormProfilePhoto(null)}
                              activeOpacity={0.8}
                            >
                              <Trash2 size={14} color="#EF4444" strokeWidth={2.2} />
                              <Text style={styles.proDeletePhotoFullText}>Remove Photo</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    </View>
                  )}

                  {/* PAGE 3: Upload Official Documents */}
                  {regPage === 3 && (
                    <View style={styles.docCardsGrid}>
                      {[
                        [
                          {
                            slot: 'idProof' as const,
                            title: 'Aadhaar / ID',
                            subtitle: 'National ID · Front & Back',
                            icon: CreditCard,
                            uploadLabel: 'Upload Document',
                          },
                          {
                            slot: 'certification' as const,
                            title: 'Coaching Cert',
                            subtitle: 'ACE · ISSA · NSCA',
                            icon: Award,
                            uploadLabel: 'Upload File',
                          },
                        ],
                        [
                          {
                            slot: 'resume' as const,
                            title: 'Resume / CV',
                            subtitle: 'Experience · References',
                            icon: FileText,
                            uploadLabel: 'Upload File',
                          },
                          {
                            slot: 'others' as const,
                            title: 'Other Proofs',
                            subtitle: 'First Aid · CPR · PAN',
                            icon: FolderOpen,
                            uploadLabel: 'Upload File',
                          },
                        ],
                      ].map((row, rIdx) => (
                        <View key={rIdx} style={styles.docCardsRow}>
                          {row.map((cfg) => {
                            const docUri = formDocs[cfg.slot];
                            const isUploaded = Boolean(docUri);
                            const IconComp = cfg.icon;
                            return (
                              <TouchableOpacity
                                key={cfg.slot}
                                style={[
                                  styles.docCommCard,
                                  {
                                    backgroundColor: isUploaded
                                      ? '#059669'
                                      : isDark ? '#1E293B' : '#FFFFFF',
                                    borderColor: isUploaded
                                      ? '#047857'
                                      : isDark ? '#334155' : '#E2E8F0',
                                  },
                                ]}
                                onPress={() => {
                                  if (!isUploaded) {
                                    openCoachDocPicker(cfg.slot);
                                  }
                                }}
                                activeOpacity={isUploaded ? 1 : 0.82}
                              >
                                <View style={styles.docCommCardTop}>
                                  <IconComp
                                    size={20}
                                    color={isUploaded ? '#FFFFFF' : isDark ? '#F8FAFC' : '#000000'}
                                    strokeWidth={2.1}
                                  />
                                </View>

                                <View>
                                  <Text
                                    style={[
                                      styles.docCommTitle,
                                      { color: isUploaded ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {cfg.title}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.docCommDesc,
                                      {
                                        color: isUploaded
                                          ? 'rgba(255,255,255,0.85)'
                                          : isDark ? '#94A3B8' : '#64748B',
                                      },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {isUploaded ? getCoachDocFileName(docUri) : cfg.subtitle}
                                  </Text>
                                </View>

                                <TouchableOpacity
                                  style={[
                                    styles.docCommActionBtn,
                                    {
                                      backgroundColor: isUploaded
                                        ? 'rgba(255,255,255,0.18)'
                                        : isDark ? '#0F172A' : '#F8FAFC',
                                      borderColor: isUploaded
                                        ? 'rgba(255,255,255,0.3)'
                                        : isDark ? '#334155' : '#E2E8F0',
                                    },
                                  ]}
                                  onPress={() => openCoachDocPicker(cfg.slot)}
                                  activeOpacity={0.8}
                                >
                                  <Text
                                    style={[
                                      styles.docCommActionText,
                                      {
                                        color: isUploaded
                                          ? '#FFFFFF'
                                          : isDark ? '#E2E8F0' : '#0F172A',
                                      },
                                    ]}
                                  >
                                    {isUploaded ? 'Replace File' : cfg.uploadLabel}
                                  </Text>
                                </TouchableOpacity>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      ))}
                    </View>
                  )}
                  {/* PAGE 4: Payroll & Payout Schedule */}
                  {regPage === 4 && (() => {
                    const cleanUpi = formUpiId.trim();
                    const hasValidUpi = cleanUpi.includes('@') && cleanUpi.length >= 5;
                    const liveQrMatrix = hasValidUpi
                      ? getQRMatrix(
                          `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(formFullName.trim() || 'Coach')}&cu=INR`,
                        )
                      : null;
                    return (
                      <View style={styles.formSectionBox}>
                        <View style={{ gap: 16 }}>
                          {/* Monthly Base Salary */}
                          <View style={styles.coachFormField}>
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              Monthly Base Salary (₹)
                            </Text>
                            <View
                              style={{
                                height: 48,
                                borderRadius: 12,
                                borderWidth: 1,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingLeft: 14,
                                overflow: 'hidden',
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                              }}
                            >
                              <Text style={{ fontSize: 15, fontWeight: '900', color: isDark ? '#94A3B8' : '#0F172A', marginRight: 8 }}>
                                ₹
                              </Text>
                              <TextInput
                                style={{
                                  flex: 1,
                                  height: '100%',
                                  fontSize: 15,
                                  fontWeight: '800',
                                  paddingVertical: 0,
                                  paddingRight: 10,
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                }}
                                placeholder="e.g. 25000"
                                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                keyboardType="numeric"
                                value={formSalary}
                                onChangeText={setFormSalary}
                              />
                              <View style={styles.coachMetricUnitBadge}>
                                <Text style={styles.coachMetricUnitText}>MO</Text>
                              </View>
                            </View>
                          </View>

                          {/* Monthly Payout Date Dropdown */}
                          <View style={styles.coachFormField}>
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              Monthly Payout Date
                            </Text>
                            <TouchableOpacity
                              style={[
                                styles.specialtyDropdownTrigger,
                                {
                                  height: 48,
                                  borderRadius: 12,
                                  paddingHorizontal: 14,
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isPayoutDayDropdownOpen ? '#0F172A' : isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                              onPress={() => setIsPayoutDayDropdownOpen((prev) => !prev)}
                              activeOpacity={0.8}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                                <Calendar size={16} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                                <Text
                                  style={[styles.specialtyDropdownTriggerText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                  numberOfLines={1}
                                >
                                  {formPayoutDay || '1st of Month'}
                                </Text>
                              </View>
                              <ChevronDown
                                size={16}
                                color={isDark ? '#94A3B8' : '#64748B'}
                                strokeWidth={2.4}
                                style={{ transform: [{ rotate: isPayoutDayDropdownOpen ? '180deg' : '0deg' }] }}
                              />
                            </TouchableOpacity>

                            {isPayoutDayDropdownOpen && (
                              <View
                                style={[
                                  styles.specialtyDropdownMenu,
                                  {
                                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                    borderColor: isDark ? '#334155' : '#E2E8F0',
                                  },
                                ]}
                              >
                                {PAYOUT_DATES_LIST.map((day, idx) => {
                                  const isSel = formPayoutDay === day;
                                  return (
                                    <TouchableOpacity
                                      key={day}
                                      style={[
                                        styles.specialtyDropdownItem,
                                        idx < PAYOUT_DATES_LIST.length - 1 && {
                                          borderBottomWidth: StyleSheet.hairlineWidth,
                                          borderBottomColor: isDark ? '#334155' : '#E2E8F0',
                                        },
                                        isSel && {
                                          backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                                        },
                                      ]}
                                      onPress={() => {
                                        setFormPayoutDay(day);
                                        setIsPayoutDayDropdownOpen(false);
                                      }}
                                      activeOpacity={0.75}
                                    >
                                      <Text
                                        style={[
                                          styles.specialtyDropdownItemText,
                                          {
                                            color: isDark ? '#F8FAFC' : '#0F172A',
                                            fontWeight: isSel ? '800' : '600',
                                          },
                                        ]}
                                      >
                                        {day}
                                      </Text>
                                      {isSel && <Check size={15} color={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={2.8} />}
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            )}
                          </View>

                          {/* UPI ID Input */}
                          <View style={styles.coachFormField}>
                            <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                              UPI ID (For Instant Payouts)
                            </Text>
                            <TextInput
                              style={[
                                styles.coachFormInput,
                                {
                                  height: 48,
                                  borderRadius: 12,
                                  paddingHorizontal: 14,
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: hasValidUpi ? '#0F172A' : isDark ? '#334155' : '#E2E8F0',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="e.g. vikram@okicici or 9876543210@upi"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              autoCapitalize="none"
                              value={formUpiId}
                              onChangeText={setFormUpiId}
                            />
                          </View>

                          {/* Auto-Generated Scannable UPI QR Code */}
                          {liveQrMatrix && (
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 14,
                                padding: 14,
                                borderRadius: 14,
                                borderWidth: 1,
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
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
                                  width={88}
                                  height={88}
                                  viewBox={`0 0 ${liveQrMatrix.length + QR_QUIET_ZONE * 2} ${liveQrMatrix.length + QR_QUIET_ZONE * 2}`}
                                >
                                  <Rect
                                    x={0}
                                    y={0}
                                    width={liveQrMatrix.length + QR_QUIET_ZONE * 2}
                                    height={liveQrMatrix.length + QR_QUIET_ZONE * 2}
                                    fill="#FFFFFF"
                                  />
                                  {liveQrMatrix.map((row, rIdx) =>
                                    row.map((cell, cIdx) => {
                                      if (!cell) return null;
                                      const finder = isFinderModule(rIdx, cIdx, liveQrMatrix.length);
                                      return (
                                        <Rect
                                          key={`pqr-${rIdx}-${cIdx}`}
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
                                  <Text style={{ fontSize: 11, fontWeight: '900', letterSpacing: 0.6, color: isDark ? '#FFFFFF' : '#0F172A' }}>
                                    SCANNABLE UPI QR READY
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }} numberOfLines={1}>
                                  {cleanUpi}
                                </Text>
                                <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', lineHeight: 15 }}>
                                  Verified for instant salary &amp; commission transfers.
                                </Text>
                              </View>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })()}
                </ScrollView>

                {/* Fixed Executive Bottom Bar */}
                <View
                  style={[
                    styles.registrationBottomBar,
                    {
                      borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                      paddingBottom: Math.max(insets.bottom, 16),
                    },
                  ]}
                >
                  {regPage === 1 ? (
                    <TouchableOpacity
                      onPress={closeAddModal}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.registrationCancelBtn,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.registrationCancelBtnText,
                          { color: isDark ? '#CBD5E1' : '#475569' },
                        ]}
                      >
                        Cancel
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={handlePrevCoachPage}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.registrationCancelBtn,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.registrationCancelBtnText,
                          { color: isDark ? '#CBD5E1' : '#475569' },
                        ]}
                      >
                        ← Back
                      </Text>
                    </TouchableOpacity>
                  )}

                  {regPage < 4 ? (
                    <>
                      <TouchableOpacity
                        style={[
                          styles.registrationSubmitBtn,
                          { flex: coachFormMode === 'edit' ? 0.9 : 1.2, backgroundColor: '#0F172A' },
                        ]}
                        onPress={handleNextCoachPage}
                        delayPressIn={0}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.registrationSubmitBtnText}>NEXT</Text>
                        <ArrowRight size={14} color="#FFFFFF" strokeWidth={2.4} />
                      </TouchableOpacity>
                      {coachFormMode === 'edit' && (
                        <TouchableOpacity
                          style={[
                            styles.registrationSubmitBtn,
                            { flex: 1.1, backgroundColor: isDark ? '#4F46E5' : '#EA580C' },
                          ]}
                          onPress={handleCreateTrainer}
                          delayPressIn={0}
                          activeOpacity={0.85}
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <CheckCircle2 size={15} color="#FFFFFF" strokeWidth={2.4} />
                              <Text style={styles.registrationSubmitBtnText}>Save</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </>
                  ) : (
                    <TouchableOpacity
                      style={[
                        styles.registrationSubmitBtn,
                        { backgroundColor: isDark ? '#4F46E5' : '#0F172A' },
                      ]}
                      onPress={handleCreateTrainer}
                      delayPressIn={0}
                      activeOpacity={0.85}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          {coachFormMode === 'edit' ? (
                            <CheckCircle2 size={15} color="#FFFFFF" strokeWidth={2.4} />
                          ) : (
                            <UserPlus size={15} color="#FFFFFF" strokeWidth={2.5} />
                          )}
                          <Text style={styles.registrationSubmitBtnText}>
                            {coachFormMode === 'edit' ? 'Save Changes' : 'Register Coach'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </Animated.View>

          {/* Custom Upload Official Document Source Picker Sheet */}
          {docSourceTarget !== null && (
            <View
              style={[
                styles.docSourceOverlay,
                {
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  zIndex: 9999,
                  elevation: 9999,
                },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => closeCoachDocPicker()}>
                <Animated.View
                  style={[
                    styles.docSourceBackdrop,
                    { opacity: docSourceBackdropAnim },
                  ]}
                />
              </TouchableWithoutFeedback>

              <Animated.View
                style={[
                  styles.docSourceSheet,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    paddingBottom: Math.max(insets.bottom, 20),
                    transform: [{ translateY: docSourceSlideAnim }],
                  },
                ]}
              >
                <View
                  style={[
                    styles.docSourceHandle,
                    { backgroundColor: isDark ? '#475569' : '#CBD5E1' },
                  ]}
                />

                <View style={styles.docSourceHeader}>
                  <Text
                    style={[
                      styles.docSourceTitle,
                      { color: isDark ? '#FFFFFF' : '#0F172A' },
                    ]}
                  >
                    Upload Official Document
                  </Text>
                  <Text
                    style={[
                      styles.docSourceSubtitle,
                      { color: isDark ? '#94A3B8' : '#64748B' },
                    ]}
                  >
                    Choose whether you want to upload a photo from your gallery or browse files (PDF, images, documents) on your device.
                  </Text>
                </View>

                <View style={styles.docSourceOptions}>
                  <TouchableOpacity
                    style={[
                      styles.docSourceOptionBtn,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={handlePickDocFromGallery}
                    activeOpacity={0.82}
                  >
                    <View
                      style={[
                        styles.docSourceOptionIcon,
                        {
                          backgroundColor: isDark ? 'rgba(234, 88, 12, 0.16)' : '#FFF7ED',
                          borderColor: isDark ? 'rgba(234, 88, 12, 0.35)' : '#FED7AA',
                        },
                      ]}
                    >
                      <ImageIcon size={20} color="#EA580C" strokeWidth={2.2} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.docSourceOptionTitle,
                          { color: isDark ? '#FFFFFF' : '#0F172A' },
                        ]}
                      >
                        Gallery
                      </Text>
                      <Text
                        style={[
                          styles.docSourceOptionDesc,
                          { color: isDark ? '#94A3B8' : '#64748B' },
                        ]}
                      >
                        Choose a photo from your photo library
                      </Text>
                    </View>
                    <ChevronRight size={18} color={isDark ? '#64748B' : '#94A3B8'} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.docSourceOptionBtn,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={handlePickDocFromFiles}
                    activeOpacity={0.82}
                  >
                    <View
                      style={[
                        styles.docSourceOptionIcon,
                        {
                          backgroundColor: isDark ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF',
                          borderColor: isDark ? 'rgba(59, 130, 246, 0.35)' : '#BFDBFE',
                        },
                      ]}
                    >
                      <FolderOpen size={20} color="#2563EB" strokeWidth={2.2} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.docSourceOptionTitle,
                          { color: isDark ? '#FFFFFF' : '#0F172A' },
                        ]}
                      >
                        File
                      </Text>
                      <Text
                        style={[
                          styles.docSourceOptionDesc,
                          { color: isDark ? '#94A3B8' : '#64748B' },
                        ]}
                      >
                        Browse PDFs &amp; all device files
                      </Text>
                    </View>
                    <ChevronRight size={18} color={isDark ? '#64748B' : '#94A3B8'} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[
                    styles.docSourceCancelBtn,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                  onPress={() => closeCoachDocPicker()}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.docSourceCancelText,
                      { color: isDark ? '#CBD5E1' : '#475569' },
                    ]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}
        </View>
        );
        return isAddModalOpen && !selectedCoach ? (
          <Modal visible={isAddModalOpen && !selectedCoach} transparent animationType="none" onRequestClose={closeAddModal}>
            {renderCoachFormSheet()}
          </Modal>
        ) : null;
      })()}

      {/* ── 8. Coach Full Profile Modal (Executive Member-Profile Parity) ── */}
      {selectedCoach && (() => {
        const meta = getCoachExtendedMeta(selectedCoach);
        const upiQrMatrix = meta.upiId
          ? getQRMatrix(
              `upi://pay?pa=${meta.upiId}&pn=${encodeURIComponent(selectedCoach.fullName || 'Coach')}&cu=INR`
            )
          : null;
        const docEntries = [
          { key: 'idProof', label: 'Aadhaar / ID', sublabel: 'National ID · Front & Back', icon: CreditCard, uri: meta.documents?.idProof || null },
          { key: 'certification', label: 'Coaching Cert', sublabel: 'ACE · ISSA · NSCA', icon: Award, uri: meta.documents?.certification || null },
          { key: 'resume', label: 'Resume / CV', sublabel: 'Experience · References', icon: FileText, uri: meta.documents?.resume || null },
          { key: 'others', label: 'Other Proofs', sublabel: 'First Aid · CPR · PAN', icon: FolderOpen, uri: meta.documents?.others || null },
        ];

        return (
          <Modal visible={Boolean(selectedCoach)} transparent animationType="none" onRequestClose={() => closeProfileModal()}>
            <View style={styles.modalRoot} pointerEvents="box-none">
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: profileModalBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.52)' }]}>
                <TouchableWithoutFeedback onPress={() => closeProfileModal()}>
                  <View style={StyleSheet.absoluteFill} />
                </TouchableWithoutFeedback>
              </Animated.View>

              <Animated.View
                style={[
                  styles.registrationSheetContainer,
                  { transform: [{ translateY: profileModalTranslateY }] },
                ]}
                pointerEvents="box-none"
              >
                <View
                  style={[
                    styles.registrationSheet,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={styles.modalDragHandleContainer}>
                    <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                  </View>

                  {/* Top Header Matching Member Profile Modal */}
                  <View style={[styles.registrationHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={{ fontSize: 22, fontWeight: '900', letterSpacing: -0.3, color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        Coach Profile
                      </Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '500', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }} numberOfLines={1}>
                        View complete coaching profile, UPI QR &amp; official documents.
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => closeProfileModal()}
                      delayPressIn={0}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={[
                        styles.modalCloseSquare,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.5} />
                    </TouchableOpacity>
                  </View>

                  <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingHorizontal: 4, paddingTop: 6, paddingBottom: 32, gap: 16 }}
                    showsVerticalScrollIndicator={false}
                    bounces
                    nestedScrollEnabled
                  >
                    {/* 1. Luxury Profile Pic Card */}
                    <View style={{ alignItems: 'center', width: '100%' }}>
                      <View style={styles.luxuryProfileCard}>
                        <View style={styles.luxuryProfileCardInnerBorder} pointerEvents="none" />

                        <View style={styles.cardPortraitWrap}>
                          {meta.profilePhoto ? (
                            <Image
                              source={{ uri: meta.profilePhoto }}
                              style={styles.cardPortrait}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.cardPortraitSvgWrap}>
                              <SvgXml
                                xml={getDefaultAvatarXml('male', selectedCoach.fullName || 'Coach')}
                                width="100%"
                                height="100%"
                              />
                            </View>
                          )}
                        </View>

                        <View style={StyleSheet.absoluteFill} pointerEvents="none">
                          <Svg width="100%" height="100%" preserveAspectRatio="none">
                            <Defs>
                              <LinearGradient id="coachCardFade" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0%" stopColor="#030712" stopOpacity="0" />
                                <Stop offset="25%" stopColor="#030712" stopOpacity="0.06" />
                                <Stop offset="45%" stopColor="#030712" stopOpacity="0.38" />
                                <Stop offset="65%" stopColor="#030712" stopOpacity="0.82" />
                                <Stop offset="85%" stopColor="#030712" stopOpacity="0.96" />
                                <Stop offset="100%" stopColor="#030712" stopOpacity="1" />
                              </LinearGradient>
                            </Defs>
                            <Rect x="0" y="0" width="100%" height="100%" fill="url(#coachCardFade)" />
                          </Svg>
                        </View>

                        <View style={styles.cardGlassOverlay} pointerEvents="box-none">
                          <View style={styles.cardIdentity}>
                            <Text style={styles.cardName} numberOfLines={1}>
                              {selectedCoach.fullName || 'Coach Profile'}
                            </Text>
                            <Text style={styles.cardDiscipline} numberOfLines={1}>
                              {selectedCoach.specialization || 'Personal Fitness Coach'}
                            </Text>
                          </View>

                          <View style={styles.cardFooterRefined}>
                            <View style={styles.cardStats}>
                              <View style={styles.statItem}>
                                <Calendar size={14} color="rgba(255, 255, 255, 0.72)" strokeWidth={2} />
                                <Text style={styles.statValue}>
                                  {selectedCoach.experienceYears ? `${selectedCoach.experienceYears} Yrs Exp` : 'Certified'}
                                </Text>
                              </View>
                              <View style={styles.statItem}>
                                <Users size={14} color="rgba(255, 255, 255, 0.72)" strokeWidth={2} />
                                <Text style={styles.statValue}>
                                  {selectedCoach.activeClientsCount || 0} Clients
                                </Text>
                              </View>
                            </View>

                            <TouchableOpacity
                              style={styles.btnCardBottomDownload}
                              onPress={() => {
                                if (!meta.profilePhoto) {
                                  Alert.alert('No Profile Photo', 'This coach does not have an uploaded profile photo to download.');
                                  return;
                                }
                                Share.share({
                                  url: meta.profilePhoto,
                                  title: `${selectedCoach.fullName || 'Coach'} Profile Photo`,
                                }).catch(() => {});
                              }}
                              activeOpacity={0.8}
                            >
                              <Download size={19} color="#FFFFFF" strokeWidth={2.4} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* 2. Executive Coach Dossier Header */}
                    <View
                      style={[
                        styles.dossierHeaderBox,
                        {
                          backgroundColor: isDark ? '#111827' : '#FFFFFF',
                          borderColor: isDark ? '#374151' : '#E5E7EB',
                        },
                      ]}
                    >
                      <View style={styles.dossierHeaderTop}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={[styles.dossierPreTitle, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>
                            COACH DOSSIER
                          </Text>
                          <Text style={[styles.dossierMemberName, { color: isDark ? '#FFFFFF' : '#0B0F19' }]} numberOfLines={1}>
                            {selectedCoach.fullName}
                          </Text>
                        </View>
                        <View style={styles.dossierHeaderBadgeCol}>
                          <View style={[styles.dossierIdBadge, { backgroundColor: isDark ? '#1F2937' : '#0F172A' }]}>
                            <Text style={styles.dossierIdBadgeText}>
                              #{selectedCoach.id ? String(selectedCoach.id).slice(-4).toUpperCase() : 'COACH'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={[styles.dossierQuickBar, { borderTopColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                        <View style={styles.dossierQuickItem}>
                          <Text style={[styles.dossierQuickLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>PT CLIENTS</Text>
                          <Text style={[styles.dossierQuickValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedCoach.activeClientsCount || 0}
                          </Text>
                        </View>
                        <View style={[styles.dossierQuickDivider, { backgroundColor: isDark ? '#1F2937' : '#E5E7EB' }]} />
                        <View style={styles.dossierQuickItem}>
                          <Text style={[styles.dossierQuickLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>PACKAGES</Text>
                          <Text style={[styles.dossierQuickValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedCoach.activePackagesCount || 0}
                          </Text>
                        </View>
                        <View style={[styles.dossierQuickDivider, { backgroundColor: isDark ? '#1F2937' : '#E5E7EB' }]} />
                        <View style={styles.dossierQuickItem}>
                          <Text style={[styles.dossierQuickLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>EXPERIENCE</Text>
                          <Text style={[styles.dossierQuickValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedCoach.experienceYears ? `${selectedCoach.experienceYears} Yrs` : 'Certified'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* 3. Structured Communication & Settlement Channels */}
                    <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                      <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <View style={[styles.dossierSectionIndicator, { backgroundColor: '#0F172A' }]} />
                        <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                          COMMUNICATION &amp; PAYOUT CHANNELS
                        </Text>
                      </View>

                      <View style={styles.dossierTable}>
                        <View style={[styles.dossierTableRow, { borderBottomColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                          <View style={styles.dossierTableCellHalf}>
                            <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>PRIMARY PHONE</Text>
                            <Text style={[styles.dossierCellValueMono, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                              {selectedCoach.phone || '-'}
                            </Text>
                          </View>
                          <View style={styles.dossierTableCellHalf}>
                            <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>WHATSAPP</Text>
                            <Text style={[styles.dossierCellValueMono, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                              {meta.whatsappNumber || selectedCoach.phone || '-'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.dossierTableRowLast}>
                          <View style={styles.dossierTableCellHalf}>
                            <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>OFFICIAL EMAIL</Text>
                            <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]} numberOfLines={1}>
                              {selectedCoach.email || '-'}
                            </Text>
                          </View>
                          <View style={styles.dossierTableCellHalf}>
                            <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>UPI ID</Text>
                            <Text style={[styles.dossierCellValueMono, { color: isDark ? '#FFFFFF' : '#0B0F19' }]} numberOfLines={1}>
                              {meta.upiId || '-'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* 4. Auto-Generated UPI QR Code (Rendered whenever UPI ID is stored, Tap to Enlarge) */}
                    {upiQrMatrix && meta.upiId && (
                      <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                        <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                          <View style={[styles.dossierSectionIndicator, { backgroundColor: '#EA580C' }]} />
                          <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            INSTANT UPI SETTLEMENT QR
                          </Text>
                        </View>

                        <TouchableOpacity
                          onPress={openQrZoomModal}
                          activeOpacity={0.82}
                          style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 }}
                        >
                          <View style={styles.upiQrFrame}>
                            <Svg
                              width={112}
                              height={112}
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
                                      key={`cqr-${rIdx}-${cIdx}`}
                                      x={cIdx + QR_QUIET_ZONE}
                                      y={rIdx + QR_QUIET_ZONE}
                                      width={1}
                                      height={1}
                                      rx={finder ? 0.1 : 0.16}
                                      fill="#000000"
                                    />
                                  );
                                })
                              )}
                            </Svg>
                          </View>

                          <View style={{ flex: 1, justifyContent: 'center', gap: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <QrCode size={15} color="#EA580C" strokeWidth={2.4} />
                              <Text style={{ fontSize: 14, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', letterSpacing: -0.2 }}>
                                Scan to Pay Coach
                              </Text>
                            </View>

                            <View
                              style={{
                                alignSelf: 'flex-start',
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 8,
                                backgroundColor: isDark ? 'rgba(234, 88, 12, 0.14)' : '#FFF7ED',
                                borderWidth: 1,
                                borderColor: isDark ? 'rgba(234, 88, 12, 0.35)' : '#FED7AA',
                                maxWidth: '100%',
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#EA580C' }} numberOfLines={1}>
                                {meta.upiId.trim()}
                              </Text>
                            </View>

                            <Text style={{ fontSize: 11, fontWeight: '500', lineHeight: 15, color: isDark ? '#94A3B8' : '#64748B' }}>
                              Instant PT commission &amp; payout settlement.
                            </Text>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 }}>
                              <Maximize2 size={11} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.3} />
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: isDark ? '#CBD5E1' : '#475569' }}>
                                Tap QR to enlarge
                              </Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* 5. Bio & Certifications */}
                    <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                      <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <View style={[styles.dossierSectionIndicator, { backgroundColor: '#4F46E5' }]} />
                        <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                          BIO &amp; CERTIFICATIONS
                        </Text>
                      </View>
                      <View style={{ padding: 14 }}>
                        <Text style={{ fontSize: 13, fontWeight: '500', lineHeight: 19, color: isDark ? '#E2E8F0' : '#334155' }}>
                          {meta.displayBio || 'No bio or certifications recorded yet.'}
                        </Text>
                      </View>
                    </View>

                    {/* 6. Official Documents Vault (Visible & Tappable like Member Profile) */}
                    <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                      <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <View style={[styles.dossierSectionIndicator, { backgroundColor: '#059669' }]} />
                        <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                          OFFICIAL DOCUMENTS VAULT
                        </Text>
                      </View>

                      <View style={styles.dashDocGridContainer}>
                        {[docEntries.slice(0, 2), docEntries.slice(2, 4)].map((row, rIdx) => (
                          <View key={rIdx} style={styles.dashDocRow}>
                            {row.map((doc) => {
                              const isAvailable = Boolean(doc.uri);
                              const IconComp = doc.icon;
                              return (
                                <TouchableOpacity
                                  key={doc.key}
                                  style={[
                                    styles.dashDocCard,
                                    {
                                      backgroundColor: isAvailable
                                        ? '#059669'
                                        : isDark ? '#1E293B' : '#F8FAFC',
                                      borderColor: isAvailable
                                        ? '#047857'
                                        : isDark ? '#334155' : '#E2E8F0',
                                    },
                                  ]}
                                  onPress={() => {
                                    openCoachVaultDoc({
                                      label: doc.label,
                                      sublabel: doc.sublabel,
                                      icon: doc.icon,
                                      uri: doc.uri,
                                    });
                                  }}
                                  activeOpacity={0.82}
                                >
                                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
                                    <IconComp
                                      size={20}
                                      color={isAvailable ? '#FFFFFF' : isDark ? '#F8FAFC' : '#000000'}
                                      strokeWidth={2.1}
                                    />
                                  </View>

                                  <View style={{ gap: 2 }}>
                                    <Text
                                      style={{
                                        fontSize: 13,
                                        fontWeight: isAvailable ? '800' : '700',
                                        color: isAvailable ? '#FFFFFF' : isDark ? '#CBD5E1' : '#334155',
                                      }}
                                      numberOfLines={1}
                                    >
                                      {doc.label}
                                    </Text>
                                    <Text
                                      style={{
                                        fontSize: 10,
                                        fontWeight: '600',
                                        color: isAvailable ? 'rgba(255,255,255,0.86)' : isDark ? '#64748B' : '#94A3B8',
                                      }}
                                      numberOfLines={1}
                                    >
                                      {isAvailable ? 'Uploaded • Tap to view' : doc.sublabel}
                                    </Text>
                                  </View>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        ))}
                      </View>
                    </View>
                  </ScrollView>

                  {/* Fixed Profile Bottom Action Bar: Solid Black Call, Official Green WhatsApp, Non-Colored Edit */}
                  <View
                    style={[
                      styles.registrationBottomBar,
                      {
                        borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                        paddingTop: 12,
                        paddingBottom: Math.max(insets.bottom, 16),
                      },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => handlePhoneCall(selectedCoach.phone)}
                      delayPressIn={0}
                      activeOpacity={0.85}
                      style={[
                        styles.profileActionBtn,
                        {
                          flex: 0.9,
                          backgroundColor: '#000000',
                          borderColor: '#000000',
                        },
                      ]}
                    >
                      <Phone size={14} color="#FFFFFF" strokeWidth={2.4} />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF' }}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => handleOpenWhatsApp(meta.whatsappNumber || selectedCoach.phone)}
                      delayPressIn={0}
                      activeOpacity={0.85}
                      style={[
                        styles.profileActionBtn,
                        {
                          flex: 1.05,
                          backgroundColor: '#25D366',
                          borderColor: '#25D366',
                        },
                      ]}
                    >
                      <Image
                        source={require('../../assets/whatsapp-logo.png')}
                        style={{ width: 17, height: 17 }}
                        resizeMode="contain"
                      />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF' }}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => openEditCoachModal(selectedCoach)}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.profileActionBtn,
                        {
                          flex: 1.05,
                          backgroundColor: 'transparent',
                          borderColor: isDark ? '#334155' : '#CBD5E1',
                        },
                      ]}
                    >
                      <Edit3 size={14} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }}>
                        Edit
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Animated.View>

              {/* Member-Profile-Style Document Viewer Bottom Sheet */}
              {previewCoachDoc && (() => {
                const uri = previewCoachDoc.uri;
                const isAvailable = Boolean(uri);
                const isPdfPreview =
                  typeof uri === 'string' &&
                  (/\.pdf(\?.*)?$/i.test(uri) || uri.startsWith('data:application/pdf'));
                const IconComp = previewCoachDoc.icon || FileText;
                const fileName = getCoachDocFileName(uri);

                return (
                  <View style={styles.vaultModalRoot}>
                    <Animated.View
                      style={[
                        StyleSheet.absoluteFill,
                        {
                          opacity: vaultDocBackdropAnim,
                          backgroundColor: 'rgba(15, 23, 42, 0.58)',
                        },
                      ]}
                    >
                      <TouchableWithoutFeedback onPress={closeCoachVaultDoc}>
                        <View style={StyleSheet.absoluteFill} />
                      </TouchableWithoutFeedback>
                    </Animated.View>

                    <Animated.View
                      style={[
                        styles.vaultSheetContainer,
                        {
                          backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          paddingBottom: Math.max(insets.bottom, 20),
                          transform: [{ translateY: vaultDocTranslateY }],
                        },
                        isAvailable && isPdfPreview && {
                          height: Math.min(screenHeight * 0.84, 680),
                        },
                      ]}
                    >
                      <View style={styles.modalDragHandleContainer}>
                        <View
                          style={[
                            styles.modalDragHandle,
                            { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                          ]}
                        />
                      </View>

                      <TouchableOpacity
                        onPress={closeCoachVaultDoc}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={[
                          styles.vaultCloseSquare,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <X size={15} color={isDark ? '#CBD5E1' : '#64748B'} strokeWidth={2.4} />
                      </TouchableOpacity>

                      <View style={styles.vaultModalHeaderRow}>
                        <View
                          style={[
                            styles.vaultModalIconBadge,
                            {
                              backgroundColor: isAvailable
                                ? '#2563EB'
                                : isDark ? '#1E293B' : '#F1F5F9',
                            },
                          ]}
                        >
                          <IconComp
                            size={20}
                            color={isAvailable ? '#FFFFFF' : isDark ? '#94A3B8' : '#64748B'}
                            strokeWidth={2.1}
                          />
                        </View>
                        <View style={{ flex: 1, paddingRight: 36 }}>
                          <Text
                            style={{
                              fontSize: 18,
                              fontWeight: '900',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                              marginBottom: 2,
                            }}
                          >
                            {previewCoachDoc.label}
                          </Text>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '600',
                              color: isDark ? '#94A3B8' : '#64748B',
                            }}
                            numberOfLines={1}
                          >
                            {selectedCoach.fullName} • {previewCoachDoc.sublabel}
                          </Text>
                        </View>
                      </View>

                      {isAvailable && uri ? (
                        <>
                          {isPdfPreview ? (
                            <View
                              style={[
                                styles.vaultModalPdfWrap,
                                {
                                  backgroundColor: isDark ? '#0B1120' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.vaultModalPdfToolbar,
                                  {
                                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                                    borderBottomColor: isDark ? '#334155' : '#E2E8F0',
                                  },
                                ]}
                              >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <FileText size={13} color="#2563EB" strokeWidth={2.3} />
                                  <Text
                                    style={{
                                      fontSize: 11,
                                      fontWeight: '800',
                                      color: isDark ? '#E2E8F0' : '#0F172A',
                                      letterSpacing: 0.3,
                                    }}
                                  >
                                    PDF VIEWER
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                                  Pinch to zoom • Scroll pages
                                </Text>
                              </View>

                              <View style={{ flex: 1, position: 'relative' }}>
                                <DomWebView
                                  source={{ uri }}
                                  style={{ flex: 1, backgroundColor: isDark ? '#0B1120' : '#FFFFFF' }}
                                  bounces={false}
                                  showsVerticalScrollIndicator
                                  allowsInlineMediaPlayback
                                />
                                <View style={styles.pdfFullscreenActionsRow}>
                                  <TouchableOpacity
                                    style={styles.pdfFullscreenTriggerBtn}
                                    onPress={() => {
                                      Share.share({ url: uri, title: previewCoachDoc.label }).catch(() => {});
                                    }}
                                    activeOpacity={0.82}
                                  >
                                    <Download size={16} color="#FFFFFF" strokeWidth={2.3} />
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={styles.pdfFullscreenTriggerBtn}
                                    onPress={() => setIsPdfFullscreen(true)}
                                    activeOpacity={0.82}
                                  >
                                    <Maximize2 size={16} color="#FFFFFF" strokeWidth={2.3} />
                                  </TouchableOpacity>
                                </View>
                              </View>
                            </View>
                          ) : (
                            <View
                              style={[
                                styles.vaultModalImageWrap,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <ScrollView
                                style={{ width: '100%', height: '100%' }}
                                contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}
                                maximumZoomScale={4}
                                minimumZoomScale={1}
                                bouncesZoom
                                centerContent
                                showsHorizontalScrollIndicator={false}
                                showsVerticalScrollIndicator={false}
                              >
                                <Image
                                  source={{ uri }}
                                  style={{
                                    width: Math.max(screenWidth - 64, 240),
                                    height: 220,
                                    borderRadius: 8,
                                  }}
                                  resizeMode="contain"
                                />
                              </ScrollView>
                              <View style={styles.pdfFullscreenActionsRow}>
                                <TouchableOpacity
                                  style={styles.pdfFullscreenTriggerBtn}
                                  onPress={() => {
                                    Share.share({ url: uri, title: previewCoachDoc.label }).catch(() => {});
                                  }}
                                  activeOpacity={0.82}
                                >
                                  <Download size={16} color="#FFFFFF" strokeWidth={2.3} />
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}

                          <View
                            style={[
                              styles.vaultMetaCard,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            <View style={styles.vaultMetaRow}>
                              <Text style={[styles.vaultMetaKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                Document Type
                              </Text>
                              <Text style={[styles.vaultMetaVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                {previewCoachDoc.label}
                              </Text>
                            </View>
                            <View style={styles.vaultMetaRow}>
                              <Text style={[styles.vaultMetaKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                File Name
                              </Text>
                              <Text style={[styles.vaultMetaVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                                {fileName}
                              </Text>
                            </View>
                          </View>

                          <TouchableOpacity
                            onPress={closeCoachVaultDoc}
                            style={[
                              styles.registrationSubmitBtn,
                              { flex: undefined, width: '100%', backgroundColor: isDark ? '#4F46E5' : '#0F172A' },
                            ]}
                          >
                            <Text style={styles.registrationSubmitBtnText}>Done</Text>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          <View
                            style={[
                              styles.vaultModalEmptyCard,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            <FileText size={24} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={1.8} />
                            <Text style={[styles.vaultModalEmptyTitle, { color: isDark ? '#E2E8F0' : '#0F172A' }]}>
                              No document on file
                            </Text>
                            <Text style={[styles.vaultModalEmptyDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                              {previewCoachDoc.label} has not been uploaded for this coach yet. You can add it from Edit Coach.
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', gap: 10 }}>
                            <TouchableOpacity
                              onPress={closeCoachVaultDoc}
                              style={[
                                styles.registrationCancelBtn,
                                {
                                  flex: 1,
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                                Close
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => {
                                closeCoachVaultDoc();
                                openEditCoachModal(selectedCoach, true);
                                setRegPage(3);
                              }}
                              style={[
                                styles.registrationSubmitBtn,
                                { flex: 1.2, backgroundColor: isDark ? '#4F46E5' : '#0F172A' },
                              ]}
                            >
                              <UploadCloud size={15} color="#FFFFFF" strokeWidth={2.3} />
                              <Text style={styles.registrationSubmitBtnText}>Upload Now</Text>
                            </TouchableOpacity>
                          </View>
                        </>
                      )}
                    </Animated.View>

                    {/* Fullscreen PDF Modal Covering Entire Screen */}
                    {isPdfFullscreen && isPdfPreview && uri && (
                      <Modal
                        visible={isPdfFullscreen}
                        transparent={false}
                        animationType="fade"
                        onRequestClose={() => setIsPdfFullscreen(false)}
                      >
                        <View style={{ flex: 1, backgroundColor: isDark ? '#0B1120' : '#FFFFFF' }}>
                          <View
                            style={[
                              styles.pdfFullscreenHeader,
                              {
                                paddingTop: Math.max(insets.top, 14),
                                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                                borderBottomColor: isDark ? '#1E293B' : '#E2E8F0',
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 15, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A', flex: 1 }} numberOfLines={1}>
                              {previewCoachDoc.label}
                            </Text>
                            <TouchableOpacity
                              onPress={() => setIsPdfFullscreen(false)}
                              style={[styles.modalCloseSquare, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                            >
                              <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
                            </TouchableOpacity>
                          </View>
                          <DomWebView
                            source={{ uri }}
                            style={{ flex: 1, backgroundColor: isDark ? '#0B1120' : '#FFFFFF' }}
                            bounces={false}
                            showsVerticalScrollIndicator
                          />
                        </View>
                      </Modal>
                    )}
                  </View>
                );
              })()}

              {/* Touchless-Attendance-Styled Enlarged UPI QR Modal */}
              {isQrZoomModalOpen && upiQrMatrix && meta.upiId && (
                <View style={styles.vaultModalRoot}>
                  <Animated.View
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        opacity: qrBackdropAnim,
                        backgroundColor: 'rgba(15, 23, 42, 0.58)',
                      },
                    ]}
                  >
                    <TouchableWithoutFeedback onPress={closeQrZoomModal}>
                      <View style={StyleSheet.absoluteFill} />
                    </TouchableWithoutFeedback>
                  </Animated.View>

                  <Animated.View
                    style={[
                      styles.qrModalSheet,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        paddingBottom: Math.max(insets.bottom, 20),
                        transform: [{ translateY: qrTranslateY }],
                      },
                    ]}
                  >
                    <View style={styles.modalDragHandleContainer}>
                      <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                    </View>

                    <TouchableOpacity
                      onPress={closeQrZoomModal}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={[
                        styles.qrModalCloseSquare,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <X size={15} color={isDark ? '#CBD5E1' : '#64748B'} strokeWidth={2.4} />
                    </TouchableOpacity>

                    <Text style={styles.qrModalKicker}>INSTANT UPI SETTLEMENT</Text>
                    <Text style={[styles.qrModalTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                      {selectedCoach.fullName}
                    </Text>
                    <Text style={[styles.qrModalSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      Scan this QR code with GPay, PhonePe, Paytm or any UPI app to pay {selectedCoach.fullName}.
                    </Text>

                    <View style={styles.qrArtworkOuter}>
                      <View
                        style={[
                          styles.qrNotchedCard,
                          {
                            height: 'auto',
                            padding: 16,
                            borderRadius: 20,
                            borderWidth: 1.5,
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#475569' : '#CBD5E1',
                            gap: 12,
                          },
                        ]}
                      >
                        <View style={[styles.qrArtworkInner, { padding: 8, backgroundColor: '#FFFFFF', borderRadius: 14 }]}>
                          <Svg
                            width={210}
                            height={210}
                            viewBox={`0 0 ${upiQrMatrix.length + QR_QUIET_ZONE * 2} ${upiQrMatrix.length + QR_QUIET_ZONE * 2}`}
                          >
                            <Rect
                              x={0}
                              y={0}
                              width={upiQrMatrix.length + QR_QUIET_ZONE * 2}
                              height={upiQrMatrix.length + QR_QUIET_ZONE * 2}
                              fill="#FFFFFF"
                            />
                            {[
                              [QR_QUIET_ZONE, QR_QUIET_ZONE],
                              [QR_QUIET_ZONE + upiQrMatrix.length - 7, QR_QUIET_ZONE],
                              [QR_QUIET_ZONE, QR_QUIET_ZONE + upiQrMatrix.length - 7],
                            ].map(([ex, ey], idx) => (
                              <React.Fragment key={`ceye-${idx}`}>
                                <Rect x={ex} y={ey} width={7} height={7} rx={1.8} fill="#0F172A" />
                                <Rect x={ex + 1} y={ey + 1} width={5} height={5} rx={1.2} fill="#FFFFFF" />
                                <Rect x={ex + 2} y={ey + 2} width={3} height={3} rx={0.8} fill="#0F172A" />
                              </React.Fragment>
                            ))}
                            {upiQrMatrix.map((row, r) =>
                              row.map((dark, c) => {
                                if (!dark || isFinderModule(r, c, upiQrMatrix.length)) return null;
                                return (
                                  <Rect
                                    key={`cm-${r}-${c}`}
                                    x={QR_QUIET_ZONE + c}
                                    y={QR_QUIET_ZONE + r}
                                    width={1}
                                    height={1}
                                    rx={0.22}
                                    fill="#0F172A"
                                  />
                                );
                              })
                            )}
                          </Svg>
                        </View>

                        <View
                          style={{
                            width: '100%',
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 10,
                            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                            borderWidth: 1,
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            alignItems: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: '800',
                              color: isDark ? '#F8FAFC' : '#0F172A',
                            }}
                            numberOfLines={1}
                          >
                            {meta.upiId.trim()}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.qrModalActionsRow}>
                      <TouchableOpacity
                        style={styles.qrDownloadBtn}
                        onPress={() => {
                          const upiLink = `upi://pay?pa=${meta.upiId!.trim()}&pn=${encodeURIComponent(selectedCoach.fullName || 'Coach')}&cu=INR`;
                          Share.share({
                            message: `Pay ${selectedCoach.fullName} via UPI: ${meta.upiId!.trim()}\n${upiLink}`,
                            title: `${selectedCoach.fullName} UPI Details`,
                          }).catch(() => {});
                        }}
                        activeOpacity={0.85}
                      >
                        <Download size={15} color="#FFFFFF" strokeWidth={2.4} />
                        <Text style={styles.qrDownloadBtnText}>Share UPI</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.qrDoneBtn,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                        onPress={closeQrZoomModal}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.qrDoneBtnText, { color: isDark ? '#CBD5E1' : '#334155' }]}>Done</Text>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                </View>
              )}

              {/* EDIT COACH OVERLAY: Renders Edit Sheet directly on top of Coach Profile Modal */}
              {isAddModalOpen && (
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    { zIndex: 9999, elevation: 9999 },
                  ]}
                  pointerEvents="box-none"
                >
                  <View style={styles.modalRoot} pointerEvents="box-none">
                    <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.42)' }]}>
                      <TouchableWithoutFeedback onPress={closeAddModal}>
                        <View style={StyleSheet.absoluteFill} />
                      </TouchableWithoutFeedback>
                    </Animated.View>
                    <Animated.View
                      style={[
                        styles.registrationSheetContainer,
                        { transform: [{ translateY: addModalTranslateY }] },
                      ]}
                      pointerEvents="box-none"
                    >
                      <View
                        style={[
                          styles.registrationSheet,
                          {
                            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <View style={styles.modalDragHandleContainer}>
                          <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                        </View>
                        <View style={[styles.registrationHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                          <View style={{ flex: 1, paddingRight: 10 }}>
                            <Text style={styles.registrationKickerText}>
                              {regPage === 1 ? 'MODIFY REGISTRATION' : regPage === 2 ? 'IDENTITY CAPTURE' : regPage === 3 ? 'DOCUMENT UPLOAD' : 'PAYROLL & PAYOUT'}
                            </Text>
                            <Text style={[styles.registrationHeaderTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                              {regPage === 1 ? 'Edit Coach Details' : regPage === 2 ? 'Capture Coach Photo' : regPage === 3 ? 'Upload Official Documents' : 'Salary & Payout Setup'}
                            </Text>
                            <Text style={[styles.registrationHeaderSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                              {regPage === 1 ? 'Update coach profile, contact details, UPI & credentials.' : regPage === 2 ? 'Upload a clear profile photo for identification & coaching roster.' : regPage === 3 ? 'Add supporting official documents to complete the coach profile.' : 'Configure monthly base salary, payout date, and custom allowances.'}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={closeAddModal}
                            delayPressIn={0}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            style={[styles.modalCloseSquare, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                          >
                            <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.5} />
                          </TouchableOpacity>
                        </View>
                        <ScrollView
                          ref={coachScrollRef}
                          style={styles.registrationScrollView}
                          contentContainerStyle={styles.registrationScrollContent}
                          showsVerticalScrollIndicator={false}
                          nestedScrollEnabled
                          keyboardShouldPersistTaps="handled"
                          keyboardDismissMode="on-drag"
                          bounces
                        >
                          {regPage === 1 && (
                            <>
                              <View style={styles.formSectionBox}>
                                <Animated.View style={[styles.coachFormField, missingCoachErrors.fullName && { transform: [{ translateX: coachShakeAnim }] }]}>
                                  <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                                    Full Name <Text style={{ color: '#EF4444' }}>*</Text>
                                  </Text>
                                  <TextInput
                                    style={[styles.coachFormInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: missingCoachErrors.fullName ? '#EF4444' : isDark ? '#334155' : '#E2E8F0', borderWidth: missingCoachErrors.fullName ? 1.5 : 1, color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                    placeholder="e.g. Vikram Malhotra"
                                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                    autoCapitalize="words"
                                    value={formFullName}
                                    onChangeText={(t) => { setFormFullName(t); if (missingCoachErrors.fullName) setMissingCoachErrors((p) => ({ ...p, fullName: false })); }}
                                  />
                                </Animated.View>
                                <View style={styles.coachFormRowTwoCol}>
                                  <Animated.View style={[styles.coachFormField, { flex: 1 }, missingCoachErrors.phone && { transform: [{ translateX: coachShakeAnim }] }]}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                                      Contact Number <Text style={{ color: '#EF4444' }}>*</Text>
                                    </Text>
                                    <TextInput
                                      style={[styles.coachFormInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: missingCoachErrors.phone ? '#EF4444' : isDark ? '#334155' : '#E2E8F0', borderWidth: missingCoachErrors.phone ? 1.5 : 1, color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                      placeholder="Primary phone"
                                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                      keyboardType="phone-pad"
                                      value={formPhone}
                                      onChangeText={(t) => { setFormPhone(t); if (missingCoachErrors.phone) setMissingCoachErrors((p) => ({ ...p, phone: false })); }}
                                    />
                                  </Animated.View>
                                  <Animated.View style={[styles.coachFormField, { flex: 1 }, missingCoachErrors.whatsapp && { transform: [{ translateX: coachShakeAnim }] }]}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                                      WhatsApp Number <Text style={{ color: '#EF4444' }}>*</Text>
                                    </Text>
                                    <TextInput
                                      style={[styles.coachFormInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: missingCoachErrors.whatsapp ? '#EF4444' : isDark ? '#334155' : '#E2E8F0', borderWidth: missingCoachErrors.whatsapp ? 1.5 : 1, color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                      placeholder="WhatsApp phone"
                                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                      keyboardType="phone-pad"
                                      value={formWhatsApp}
                                      onChangeText={(t) => { setFormWhatsApp(t); if (missingCoachErrors.whatsapp) setMissingCoachErrors((p) => ({ ...p, whatsapp: false })); }}
                                    />
                                  </Animated.View>
                                </View>
                                <View style={styles.coachFormRowTwoCol}>
                                  <View style={[styles.coachFormField, { flex: 1.25 }]}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>Email Address</Text>
                                    <TextInput
                                      style={[styles.coachFormInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                      placeholder="coach@gymdeck.io"
                                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                      keyboardType="email-address"
                                      autoCapitalize="none"
                                      value={formEmail}
                                      onChangeText={setFormEmail}
                                    />
                                  </View>
                                  <View style={[styles.coachFormField, { flex: 0.75 }]}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>Experience</Text>
                                    <View style={[styles.coachMetricInputContainer, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                                      <TextInput
                                        style={[styles.coachMetricInputField, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                        placeholder="3"
                                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                        keyboardType="numeric"
                                        value={formExperience}
                                        onChangeText={setFormExperience}
                                      />
                                      <View style={styles.coachMetricUnitBadge}><Text style={styles.coachMetricUnitText}>YRS</Text></View>
                                    </View>
                                  </View>
                                </View>
                              </View>
                              <View style={styles.formSectionBox}>
                                <View style={styles.coachFormField}>
                                  <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>Primary Specialization</Text>
                                  <TouchableOpacity
                                    style={[styles.specialtyDropdownTrigger, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isSpecialtyDropdownOpen ? '#EA580C' : isDark ? '#334155' : '#E2E8F0' }]}
                                    onPress={() => setIsSpecialtyDropdownOpen((prev) => !prev)}
                                    activeOpacity={0.8}
                                  >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
                                      <Dumbbell size={15} color="#EA580C" strokeWidth={2.3} />
                                      <Text style={[styles.specialtyDropdownTriggerText, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>{formSpecialization}</Text>
                                    </View>
                                    <ChevronDown size={16} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} style={{ transform: [{ rotate: isSpecialtyDropdownOpen ? '180deg' : '0deg' }] }} />
                                  </TouchableOpacity>
                                  {isSpecialtyDropdownOpen && (
                                    <View style={[styles.specialtyDropdownMenu, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                                      {SPECIALIZATIONS_LIST.map((sp, idx) => {
                                        const isSel = formSpecialization === sp;
                                        return (
                                          <TouchableOpacity
                                            key={sp}
                                            style={[styles.specialtyDropdownItem, idx < SPECIALIZATIONS_LIST.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDark ? '#334155' : '#E2E8F0' }, isSel && { backgroundColor: isDark ? 'rgba(234,88,12,0.14)' : '#FFF7ED' }]}
                                            onPress={() => { setFormSpecialization(sp); setIsSpecialtyDropdownOpen(false); }}
                                            activeOpacity={0.75}
                                          >
                                            <Text style={[styles.specialtyDropdownItemText, { color: isSel ? '#EA580C' : isDark ? '#E2E8F0' : '#1E293B', fontWeight: isSel ? '800' : '600' }]}>{sp}</Text>
                                            {isSel && <Check size={15} color="#EA580C" strokeWidth={2.8} />}
                                          </TouchableOpacity>
                                        );
                                      })}
                                    </View>
                                  )}
                                </View>
                                <View style={styles.coachFormField}>
                                  <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>Bio &amp; Certifications</Text>
                                  <TextInput
                                    style={[styles.coachBioInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                    multiline
                                    placeholder="ACE / ISSA certified, strength & conditioning..."
                                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                    value={formBio}
                                    onChangeText={setFormBio}
                                  />
                                </View>
                              </View>
                            </>
                          )}
                          {regPage === 2 && (
                            <View style={{ gap: 16 }}>
                              <View style={[styles.proPhotoCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                                <TouchableOpacity
                                  style={[styles.proAvatarCircle, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: formProfilePhoto ? '#10B981' : isDark ? '#475569' : '#CBD5E1' }]}
                                  onPress={handleTakeCoachPhoto}
                                  activeOpacity={0.8}
                                >
                                  {formProfilePhoto ? (
                                    <Image source={{ uri: formProfilePhoto }} style={styles.proAvatarImage} resizeMode="cover" />
                                  ) : (
                                    <View style={styles.proAvatarPlaceholder}><Camera size={36} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={1.7} /></View>
                                  )}
                                  <View style={[styles.proAvatarBadge, { backgroundColor: formProfilePhoto ? '#10B981' : isDark ? '#334155' : '#64748B' }]}>
                                    {formProfilePhoto ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : <Camera size={12} color="#FFFFFF" strokeWidth={2.4} />}
                                  </View>
                                </TouchableOpacity>
                                <View style={{ alignItems: 'center', marginTop: 12, gap: 3 }}>
                                  <Text style={[styles.proTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{formProfilePhoto ? 'Profile Photo Added' : 'Coach Profile Photo'}</Text>
                                  <Text style={[styles.proSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                    {formProfilePhoto ? 'This photo will appear on coach roster cards and trainer assignments.' : 'Capture using device camera or choose from your photo library.'}
                                  </Text>
                                </View>
                                <View style={{ width: '100%', gap: 10, marginTop: 18 }}>
                                  <View style={styles.proActionRow}>
                                    <TouchableOpacity style={[styles.proPrimaryBtn, { backgroundColor: '#EA580C' }]} onPress={handleTakeCoachPhoto} activeOpacity={0.82}>
                                      <Camera size={16} color="#FFFFFF" strokeWidth={2.2} />
                                      <Text style={styles.proPrimaryBtnText} numberOfLines={1}>{formProfilePhoto ? 'Retake Photo' : 'Take Photo'}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.proSecondaryBtn, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]} onPress={handlePickCoachPhoto} activeOpacity={0.82}>
                                      <UploadCloud size={16} color={isDark ? '#E2E8F0' : '#334155'} strokeWidth={2.2} />
                                      <Text style={[styles.proSecondaryBtnText, { color: isDark ? '#E2E8F0' : '#334155' }]} numberOfLines={1}>Choose Library</Text>
                                    </TouchableOpacity>
                                  </View>
                                  {formProfilePhoto && (
                                    <TouchableOpacity
                                      style={[styles.proDeletePhotoFullBtn, { borderColor: isDark ? 'rgba(239,68,68,0.35)' : '#FECACA', backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : '#FEF2F2' }]}
                                      onPress={() => setFormProfilePhoto(null)}
                                      activeOpacity={0.8}
                                    >
                                      <Trash2 size={14} color="#EF4444" strokeWidth={2.2} />
                                      <Text style={styles.proDeletePhotoFullText}>Remove Photo</Text>
                                    </TouchableOpacity>
                                  )}
                                </View>
                              </View>
                            </View>
                          )}
                          {regPage === 3 && (
                            <View style={styles.docCardsGrid}>
                              {[
                                [
                                  { slot: 'idProof' as const, title: 'Aadhaar / ID', subtitle: 'National ID · Front & Back', icon: CreditCard, uploadLabel: 'Upload Document' },
                                  { slot: 'certification' as const, title: 'Coaching Cert', subtitle: 'ACE · ISSA · NSCA', icon: Award, uploadLabel: 'Upload File' },
                                ],
                                [
                                  { slot: 'resume' as const, title: 'Resume / CV', subtitle: 'Experience · References', icon: FileText, uploadLabel: 'Upload File' },
                                  { slot: 'others' as const, title: 'Other Proofs', subtitle: 'First Aid · CPR · PAN', icon: FolderOpen, uploadLabel: 'Upload File' },
                                ],
                              ].map((row, rIdx) => (
                                <View key={rIdx} style={styles.docCardsRow}>
                                  {row.map((cfg) => {
                                    const docUri = formDocs[cfg.slot];
                                    const isUploaded = Boolean(docUri);
                                    const IconComp = cfg.icon;
                                    return (
                                      <TouchableOpacity
                                        key={cfg.slot}
                                        style={[styles.docCommCard, { backgroundColor: isUploaded ? '#059669' : isDark ? '#1E293B' : '#FFFFFF', borderColor: isUploaded ? '#047857' : isDark ? '#334155' : '#E2E8F0' }]}
                                        onPress={() => { if (!isUploaded) openCoachDocPicker(cfg.slot); }}
                                        activeOpacity={isUploaded ? 1 : 0.82}
                                      >
                                        <View style={styles.docCommCardTop}>
                                          <IconComp size={20} color={isUploaded ? '#FFFFFF' : isDark ? '#F8FAFC' : '#000000'} strokeWidth={2.1} />
                                        </View>
                                        <View>
                                          <Text style={[styles.docCommTitle, { color: isUploaded ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>{cfg.title}</Text>
                                          <Text style={[styles.docCommDesc, { color: isUploaded ? 'rgba(255,255,255,0.85)' : isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>{isUploaded ? getCoachDocFileName(docUri) : cfg.subtitle}</Text>
                                        </View>
                                        <TouchableOpacity style={[styles.docCommActionBtn, { backgroundColor: isUploaded ? 'rgba(255,255,255,0.18)' : isDark ? '#0F172A' : '#F8FAFC', borderColor: isUploaded ? 'rgba(255,255,255,0.3)' : isDark ? '#334155' : '#E2E8F0' }]} onPress={() => openCoachDocPicker(cfg.slot)} activeOpacity={0.8}>
                                          <Text style={[styles.docCommActionText, { color: isUploaded ? '#FFFFFF' : isDark ? '#E2E8F0' : '#0F172A' }]}>{isUploaded ? 'Replace File' : cfg.uploadLabel}</Text>
                                        </TouchableOpacity>
                                      </TouchableOpacity>
                                    );
                                  })}
                                </View>
                              ))}
                            </View>
                          )}
                          {regPage === 4 && (() => {
                            const cleanUpi = formUpiId.trim();
                            const hasValidUpi = cleanUpi.includes('@') && cleanUpi.length >= 5;
                            const liveQrMatrix = hasValidUpi
                              ? getQRMatrix(
                                  `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(formFullName.trim() || 'Coach')}&cu=INR`,
                                )
                              : null;
                            return (
                              <View style={styles.formSectionBox}>
                                <View style={{ gap: 16 }}>
                                  <View style={styles.coachFormField}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>Monthly Base Salary (₹)</Text>
                                    <View style={[styles.coachMetricInputContainer, { height: 48, backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                                      <Text style={{ fontSize: 15, fontWeight: '900', color: isDark ? '#94A3B8' : '#0F172A', marginRight: 6 }}>₹</Text>
                                      <TextInput
                                        style={[styles.coachMetricInputField, { fontSize: 15, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                        placeholder="e.g. 25000"
                                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                        keyboardType="numeric"
                                        value={formSalary}
                                        onChangeText={setFormSalary}
                                      />
                                      <View style={styles.coachMetricUnitBadge}><Text style={styles.coachMetricUnitText}>MO</Text></View>
                                    </View>
                                  </View>

                                  <View style={styles.coachFormField}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>Monthly Payout Date</Text>
                                    <TouchableOpacity
                                      style={[styles.specialtyDropdownTrigger, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isPayoutDayDropdownOpen ? '#0F172A' : isDark ? '#334155' : '#E2E8F0' }]}
                                      onPress={() => setIsPayoutDayDropdownOpen((prev) => !prev)}
                                      activeOpacity={0.8}
                                    >
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
                                        <Calendar size={15} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.3} />
                                        <Text style={[styles.specialtyDropdownTriggerText, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>{formPayoutDay || '1st of Month'}</Text>
                                      </View>
                                      <ChevronDown size={16} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} style={{ transform: [{ rotate: isPayoutDayDropdownOpen ? '180deg' : '0deg' }] }} />
                                    </TouchableOpacity>
                                    {isPayoutDayDropdownOpen && (
                                      <View style={[styles.specialtyDropdownMenu, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                                        {PAYOUT_DATES_LIST.map((day, idx) => {
                                          const isSel = formPayoutDay === day;
                                          return (
                                            <TouchableOpacity
                                              key={day}
                                              style={[styles.specialtyDropdownItem, idx < PAYOUT_DATES_LIST.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDark ? '#334155' : '#E2E8F0' }, isSel && { backgroundColor: isDark ? '#0F172A' : '#F1F5F9' }]}
                                              onPress={() => { setFormPayoutDay(day); setIsPayoutDayDropdownOpen(false); }}
                                              activeOpacity={0.75}
                                            >
                                              <Text style={[styles.specialtyDropdownItemText, { color: isDark ? '#F8FAFC' : '#0F172A', fontWeight: isSel ? '800' : '600' }]}>{day}</Text>
                                              {isSel && <Check size={15} color={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={2.8} />}
                                            </TouchableOpacity>
                                          );
                                        })}
                                      </View>
                                    )}
                                  </View>

                                  <View style={styles.coachFormField}>
                                    <Text style={[styles.coachFieldLabel, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>UPI ID (For Instant Payouts)</Text>
                                    <TextInput
                                      style={[styles.coachFormInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: hasValidUpi ? '#0F172A' : isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                      placeholder="e.g. vikram@okicici or 9876543210@upi"
                                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                      autoCapitalize="none"
                                      value={formUpiId}
                                      onChangeText={setFormUpiId}
                                    />
                                  </View>

                                  {liveQrMatrix && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 14, borderWidth: 1, backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }}>
                                      <View style={{ padding: 6, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}>
                                        <Svg width={88} height={88} viewBox={`0 0 ${liveQrMatrix.length + QR_QUIET_ZONE * 2} ${liveQrMatrix.length + QR_QUIET_ZONE * 2}`}>
                                          <Rect x={0} y={0} width={liveQrMatrix.length + QR_QUIET_ZONE * 2} height={liveQrMatrix.length + QR_QUIET_ZONE * 2} fill="#FFFFFF" />
                                          {liveQrMatrix.map((row, rIdx) =>
                                            row.map((cell, cIdx) => {
                                              if (!cell) return null;
                                              const finder = isFinderModule(rIdx, cIdx, liveQrMatrix.length);
                                              return <Rect key={`pqr2-${rIdx}-${cIdx}`} x={cIdx + QR_QUIET_ZONE} y={rIdx + QR_QUIET_ZONE} width={1} height={1} rx={finder ? 0.1 : 0.16} fill="#000000" />;
                                            }),
                                          )}
                                        </Svg>
                                      </View>
                                      <View style={{ flex: 1, gap: 4 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                          <QrCode size={14} color={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={2.4} />
                                          <Text style={{ fontSize: 11, fontWeight: '900', letterSpacing: 0.6, color: isDark ? '#FFFFFF' : '#0F172A' }}>SCANNABLE UPI QR READY</Text>
                                        </View>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }} numberOfLines={1}>{cleanUpi}</Text>
                                        <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', lineHeight: 15 }}>Verified for instant salary &amp; commission transfers.</Text>
                                      </View>
                                    </View>
                                  )}
                                </View>
                              </View>
                            );
                          })()}
                        </ScrollView>
                        <View style={[styles.registrationBottomBar, { borderTopColor: isDark ? '#1E293B' : '#F1F5F9', paddingBottom: Math.max(insets.bottom, 16) }]}>
                          {regPage === 1 ? (
                            <TouchableOpacity onPress={closeAddModal} delayPressIn={0} activeOpacity={0.82} style={[styles.registrationCancelBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                              <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>Cancel</Text>
                            </TouchableOpacity>
                          ) : !(isDirectDocUpload && regPage === 3) ? (
                            <TouchableOpacity onPress={handlePrevCoachPage} delayPressIn={0} activeOpacity={0.82} style={[styles.registrationCancelBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                              <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>← Back</Text>
                            </TouchableOpacity>
                          ) : null}
                          {regPage < 4 ? (
                            <>
                              <TouchableOpacity style={[styles.registrationSubmitBtn, { flex: 0.9, backgroundColor: '#0F172A' }]} onPress={handleNextCoachPage} delayPressIn={0} activeOpacity={0.85}>
                                <Text style={styles.registrationSubmitBtnText}>NEXT</Text>
                                <ArrowRight size={14} color="#FFFFFF" strokeWidth={2.4} />
                              </TouchableOpacity>
                              <TouchableOpacity style={[styles.registrationSubmitBtn, { flex: 1.1, backgroundColor: isDark ? '#4F46E5' : '#EA580C' }]} onPress={handleCreateTrainer} delayPressIn={0} activeOpacity={0.85} disabled={isSubmitting}>
                                {isSubmitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : (<><CheckCircle2 size={15} color="#FFFFFF" strokeWidth={2.4} /><Text style={styles.registrationSubmitBtnText}>Save</Text></>)}
                              </TouchableOpacity>
                            </>
                          ) : (
                            <TouchableOpacity style={[styles.registrationSubmitBtn, { backgroundColor: isDark ? '#4F46E5' : '#0F172A' }]} onPress={handleCreateTrainer} delayPressIn={0} activeOpacity={0.85} disabled={isSubmitting}>
                              {isSubmitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : (<><CheckCircle2 size={15} color="#FFFFFF" strokeWidth={2.4} /><Text style={styles.registrationSubmitBtnText}>Save Changes</Text></>)}
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    </Animated.View>
                    {docSourceTarget !== null && (
                      <View style={[styles.docSourceOverlay, { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9999, elevation: 9999 }]}>
                        <TouchableWithoutFeedback onPress={() => closeCoachDocPicker()}>
                          <Animated.View style={[styles.docSourceBackdrop, { opacity: docSourceBackdropAnim }]} />
                        </TouchableWithoutFeedback>
                        <Animated.View style={[styles.docSourceSheet, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0', paddingBottom: Math.max(insets.bottom, 20), transform: [{ translateY: docSourceSlideAnim }] }]}>
                          <View style={[styles.docSourceHandle, { backgroundColor: isDark ? '#475569' : '#CBD5E1' }]} />
                          <View style={styles.docSourceHeader}>
                            <Text style={[styles.docSourceTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Upload Official Document</Text>
                            <Text style={[styles.docSourceSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Choose whether you want to upload a photo from your gallery or browse files (PDF, images, documents) on your device.</Text>
                          </View>
                          <View style={styles.docSourceOptions}>
                            <TouchableOpacity style={[styles.docSourceOptionBtn, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]} onPress={handlePickDocFromGallery} activeOpacity={0.82}>
                              <View style={[styles.docSourceOptionIcon, { backgroundColor: isDark ? 'rgba(234, 88, 12, 0.16)' : '#FFF7ED', borderColor: isDark ? 'rgba(234, 88, 12, 0.35)' : '#FED7AA' }]}><ImageIcon size={20} color="#EA580C" strokeWidth={2.2} /></View>
                              <View style={{ flex: 1 }}><Text style={[styles.docSourceOptionTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Gallery</Text><Text style={[styles.docSourceOptionDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>Choose a photo from your photo library</Text></View>
                              <ChevronRight size={18} color={isDark ? '#64748B' : '#94A3B8'} />
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.docSourceOptionBtn, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]} onPress={handlePickDocFromFiles} activeOpacity={0.82}>
                              <View style={[styles.docSourceOptionIcon, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF', borderColor: isDark ? 'rgba(59, 130, 246, 0.35)' : '#BFDBFE' }]}><FolderOpen size={20} color="#2563EB" strokeWidth={2.2} /></View>
                              <View style={{ flex: 1 }}><Text style={[styles.docSourceOptionTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>File</Text><Text style={[styles.docSourceOptionDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>Browse PDFs &amp; all device files</Text></View>
                              <ChevronRight size={18} color={isDark ? '#64748B' : '#94A3B8'} />
                            </TouchableOpacity>
                          </View>
                          <TouchableOpacity style={[styles.docSourceCancelBtn, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]} onPress={() => closeCoachDocPicker()} activeOpacity={0.8}>
                            <Text style={[styles.docSourceCancelText, { color: isDark ? '#CBD5E1' : '#475569' }]}>Cancel</Text>
                          </TouchableOpacity>
                        </Animated.View>
                      </View>
                    )}
                  </View>
                </Animated.View>
              )}
            </View>
          </Modal>
        );
      })()}

      {/* ── 9. Custom Coach Onboarded Success Modal ── */}
      {onboardedCoach && (
        <Modal visible={Boolean(onboardedCoach)} transparent animationType="none" onRequestClose={() => closeOnboardedModal()}>
          <View style={styles.modalRoot}>
            <TouchableWithoutFeedback onPress={() => closeOnboardedModal()}>
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: onboardedBackdropAnim, backgroundColor: 'rgba(15, 23, 42, 0.52)' }]} />
            </TouchableWithoutFeedback>

            <Animated.View
              style={[
                styles.onboardedSheet,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  paddingBottom: Math.max(insets.bottom, 22),
                  transform: [{ translateY: onboardedSlideAnim }],
                },
              ]}
            >
              <View style={styles.modalDragHandleContainer}>
                <View style={[styles.modalDragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 4 }}>
                <TouchableOpacity
                  onPress={() => closeOnboardedModal()}
                  style={[styles.modalCloseSquare, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              {/* Avatar + Emerald Success Check */}
              <View style={{ alignItems: 'center', marginBottom: 16 }}>
                <View style={{ position: 'relative', marginBottom: 12 }}>
                  <View
                    style={[
                      styles.onboardedAvatar,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: '#10B981',
                      },
                    ]}
                  >
                    {onboardedCoach.profilePhoto ? (
                      <Image
                        source={{ uri: onboardedCoach.profilePhoto }}
                        style={styles.onboardedAvatarImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={{ fontSize: 22, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        {onboardedCoach.fullName
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={styles.onboardedCheckBadge}>
                    <Check size={14} color="#FFFFFF" strokeWidth={3} />
                  </View>
                </View>

                <Text style={{ fontSize: 11, fontWeight: '900', letterSpacing: 1.2, color: '#10B981', textTransform: 'uppercase' }}>
                  {onboardedCoach.mode === 'updated' ? 'COACH PROFILE UPDATED' : 'COACH ONBOARDED'}
                </Text>
                <Text style={{ fontSize: 21, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 3, letterSpacing: -0.3 }}>
                  {onboardedCoach.fullName}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                  {onboardedCoach.specialization} · {onboardedCoach.experienceYears} Yrs Exp
                </Text>
              </View>

              {/* Compact Summary Box */}
              <View
                style={[
                  styles.onboardedSummaryCard,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <View style={styles.onboardedSummaryRow}>
                  <Text style={[styles.onboardedSummaryKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>Contact</Text>
                  <Text style={[styles.onboardedSummaryVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{onboardedCoach.phone}</Text>
                </View>
                {onboardedCoach.whatsappNumber ? (
                  <View style={styles.onboardedSummaryRow}>
                    <Text style={[styles.onboardedSummaryKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>WhatsApp</Text>
                    <Text style={[styles.onboardedSummaryVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{onboardedCoach.whatsappNumber}</Text>
                  </View>
                ) : null}
                {onboardedCoach.email ? (
                  <View style={styles.onboardedSummaryRow}>
                    <Text style={[styles.onboardedSummaryKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>Email</Text>
                    <Text style={[styles.onboardedSummaryVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>{onboardedCoach.email}</Text>
                  </View>
                ) : null}
                {onboardedCoach.upiId ? (
                  <View style={styles.onboardedSummaryRow}>
                    <Text style={[styles.onboardedSummaryKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>UPI ID</Text>
                    <Text style={[styles.onboardedSummaryVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>{onboardedCoach.upiId}</Text>
                  </View>
                ) : null}
                {onboardedCoach.monthlySalary ? (
                  <View style={styles.onboardedSummaryRow}>
                    <Text style={[styles.onboardedSummaryKey, { color: isDark ? '#94A3B8' : '#64748B' }]}>Base Salary</Text>
                    <Text style={[styles.onboardedSummaryVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                      ₹{onboardedCoach.monthlySalary.toLocaleString('en-IN')}/mo · {onboardedCoach.payoutDay || '1st of Month'}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                {onboardedCoach.coachRecord ? (
                  <TouchableOpacity
                    onPress={() => {
                      const rec = onboardedCoach.coachRecord!;
                      closeOnboardedModal(() => openProfileModal(rec));
                    }}
                    style={[
                      styles.registrationCancelBtn,
                      {
                        flex: 1,
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#E2E8F0' : '#0F172A' }]}>
                      View Profile
                    </Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => closeOnboardedModal()}
                  style={[styles.registrationSubmitBtn, { flex: 1.2, backgroundColor: isDark ? '#4F46E5' : '#0F172A' }]}
                >
                  <Check size={15} color="#FFFFFF" strokeWidth={2.8} />
                  <Text style={styles.registrationSubmitBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 48,
    paddingBottom: layout.bottomNavHeight + 64,
  },

  /* 1. Top Section Header Bar */
  topControlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  topTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  iconLeadCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverline: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  topMainHeading: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  topActionCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createRequestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  createRequestBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },

  /* 2. Hero Card */
  heroOuterWrapper: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  heroCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    zIndex: 2,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  heroStatusTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.4,
  },
  heroMetricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
    zIndex: 2,
  },
  heroBigNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 36,
  },
  heroSubLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  heroRightBadge: {
    alignItems: 'flex-end',
  },
  heroRevenueTag: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  heroRevenueAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#F8FAFC',
    marginTop: 1,
  },
  heroBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 2,
  },
  heroStripCol: {
    flex: 1,
    alignItems: 'center',
  },
  heroStripDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  heroStripLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  heroStripValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },

  /* 3. KPI Grid Row */
  kpiGridRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  kpiTileCard: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  kpiIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiSubtext: {
    fontSize: 8,
    fontWeight: '600',
    marginTop: 1,
  },

  /* 4. Search & Filter Bar */
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    paddingVertical: 0,
  },
  filterDropdownTrigger: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  filterTriggerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterDropdownLabel: {
    fontSize: 12.5,
  },

  /* 5. Coach Cards */
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  coachCard: {
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  coachCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  coachAvatarBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  coachAvatar: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coachAvatarImage: {
    width: '100%',
    height: '100%',
  },
  coachAvatarText: {
    fontSize: 15,
    fontWeight: '900',
  },
  coachStatusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  coachStatusPillText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  coachIdentityText: {
    flex: 1,
  },
  coachName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  statusDotTag: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  statusDotText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  coachSpecialty: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  coachDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    marginBottom: 10,
  },
  coachDetailItem: {
    flex: 1,
    alignItems: 'center',
  },
  coachDetailDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
  },
  coachDetailLabel: {
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  coachDetailValue: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 1,
  },
  coachActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  phoneBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconQuickBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ptAssignBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  ptAssignBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },

  /* Empty & Loading */
  loaderBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loaderText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyBox: {
    padding: 30,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    marginTop: 6,
  },
  emptyCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Modal & Sheet */
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 36,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94A3B8',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  sheetSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  sheetOptLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  sheetOptSub: {
    fontSize: 10.5,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  textInput: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  specialtyChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  specialtyChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitCoachBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitCoachBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Executive Registration Bottom Sheet Modal Styles (Aligned with Member Directory Add Member Modal) */
  registrationSheetWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  registrationSheetContainer: {
    height: '92%',
    justifyContent: 'flex-end',
  },
  registrationSheet: {
    height: '100%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 14,
  },
  modalDragHandleContainer: {
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 6,
  },
  modalDragHandle: {
    width: 38,
    height: 4.5,
    borderRadius: 3,
  },
  registrationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginBottom: 12,
  },
  registrationKickerText: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#EA580C',
    textTransform: 'uppercase',
  },
  registrationHeaderTitle: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
    marginBottom: 2,
  },
  registrationHeaderSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  modalCloseSquare: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registrationScrollView: {
    flex: 1,
  },
  registrationScrollContent: {
    paddingTop: 4,
    paddingBottom: 140,
    paddingHorizontal: 4,
    gap: 16,
  },
  formSectionBox: {
    gap: 12,
  },
  coachFormField: {
    gap: 6,
  },
  coachFieldLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  coachFormInput: {
    height: 45,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 13,
    fontSize: 13.5,
    fontWeight: '600',
  },
  coachFormRowTwoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  coachMetricInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 45,
    borderWidth: 1,
    borderRadius: 9,
    overflow: 'hidden',
  },
  coachMetricInputField: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 13,
    fontSize: 13.5,
    fontWeight: '700',
  },
  coachMetricUnitBadge: {
    height: '100%',
    paddingHorizontal: 12,
    minWidth: 42,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#EA580C',
  },
  coachMetricUnitText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  specialtyDropdownTrigger: {
    height: 45,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  specialtyDropdownTriggerText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  specialtyDropdownMenu: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  specialtyDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  specialtyDropdownItemText: {
    fontSize: 13,
  },
  coachBioInput: {
    minHeight: 82,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 19,
    textAlignVertical: 'top',
  },
  proPhotoCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  proAvatarCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  proAvatarImage: {
    width: 108,
    height: 108,
    borderRadius: 54,
  },
  proAvatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  proAvatarBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  proSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 16,
  },
  proActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  proPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 9,
    paddingHorizontal: 12,
  },
  proPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  proSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  proSecondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  proDeletePhotoFullBtn: {
    width: '100%',
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  proDeletePhotoFullText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },
  docCardsGrid: {
    gap: 12,
    paddingHorizontal: 2,
  },
  docCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  docCommCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 140,
  },
  docCommCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  docCommIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCommBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  docCommBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  docCommTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  docCommDesc: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2,
    marginBottom: 10,
  },
  docCommActionBtn: {
    paddingVertical: 7,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCommActionText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  registrationBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  registrationCancelBtn: {
    flex: 0.8,
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
  },
  registrationCancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  registrationSubmitBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 46,
    borderRadius: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  registrationSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  docSourceOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  docSourceBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  docSourceSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 18,
  },
  docSourceHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 16,
  },
  docSourceHeader: {
    marginBottom: 16,
    gap: 5,
  },
  docSourceTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  docSourceSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  docSourceOptions: {
    gap: 10,
    marginBottom: 14,
  },
  docSourceOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  docSourceOptionIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docSourceOptionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  docSourceOptionDesc: {
    fontSize: 12,
    fontWeight: '500',
  },
  docSourceCancelBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docSourceCancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  profileSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  profileModalAvatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileModalAvatarImg: {
    width: '100%',
    height: '100%',
  },
  profileModalAvatarText: {
    fontSize: 17,
    fontWeight: '900',
  },
  profileKpiBox: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  profileKpiLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  profileKpiValue: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 3,
  },
  profileSectionTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  profileDetailList: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  profileDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  profileDetailKey: {
    width: 72,
    fontSize: 12,
    fontWeight: '700',
  },
  profileDetailVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
  profileBioBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 13,
  },
  onboardedSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  onboardedAvatar: {
    width: 72,
    height: 72,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  onboardedAvatarImg: {
    width: '100%',
    height: '100%',
  },
  onboardedCheckBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#10B981',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardedSummaryCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  onboardedSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  onboardedSummaryKey: {
    fontSize: 12,
    fontWeight: '700',
  },
  onboardedSummaryVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
  },
  luxuryProfileCard: {
    position: 'relative',
    width: '94%',
    maxWidth: 340,
    aspectRatio: 0.78,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#111111',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 14,
  },
  luxuryProfileCardInnerBorder: {
    position: 'absolute',
    top: 12,
    bottom: 12,
    left: 12,
    right: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 24,
    zIndex: 30,
  },
  cardPortraitWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  cardPortrait: {
    width: '100%',
    height: '100%',
  },
  cardPortraitSvgWrap: {
    width: '100%',
    height: '100%',
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardGlassOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingBottom: 24,
    zIndex: 20,
    justifyContent: 'flex-end',
  },
  cardIdentity: {
    marginBottom: 12,
  },
  cardName: {
    fontSize: 25,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  cardDiscipline: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FB923C',
    marginTop: 2,
  },
  cardFooterRefined: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  cardStats: {
    flexDirection: 'row',
    gap: 18,
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dossierHeaderBox: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    gap: 14,
  },
  dossierHeaderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  dossierPreTitle: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  dossierMemberName: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
    textTransform: 'uppercase',
  },
  dossierHeaderBadgeCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  dossierIdBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 5,
  },
  dossierIdBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 0.8,
  },
  dossierQuickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  dossierQuickItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  dossierQuickDivider: {
    width: 1,
    height: 22,
  },
  dossierQuickLabel: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  dossierQuickValue: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  dossierSectionCard: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dossierSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  dossierSectionIndicator: {
    width: 3.5,
    height: 12,
    borderRadius: 1.5,
  },
  dossierSectionHeadTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  dossierTable: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  dossierTableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  dossierTableRowLast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    gap: 12,
  },
  dossierTableCellHalf: {
    flex: 1,
    gap: 3,
  },
  dossierCellCaption: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  dossierCellValue: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  dossierCellValueMono: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 0.3,
  },
  upiQrFrame: {
    padding: 8,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dashDocGridContainer: {
    padding: 14,
    gap: 10,
  },
  dashDocRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dashDocCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    minHeight: 104,
    justifyContent: 'space-between',
    gap: 10,
  },
  dashDocViewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  profileActionBtn: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  profileEditHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderWidth: 1,
  },
  vaultModalRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    justifyContent: 'flex-end',
  },
  vaultSheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 16,
  },
  vaultCloseSquare: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  vaultModalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  vaultModalIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultModalPdfWrap: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
  },
  vaultModalPdfToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  vaultModalImageWrap: {
    height: 240,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
    position: 'relative',
  },
  pdfFullscreenActionsRow: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  pdfFullscreenTriggerBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultMetaCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    marginBottom: 14,
  },
  vaultMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  vaultMetaKey: {
    fontSize: 12,
    fontWeight: '700',
  },
  vaultMetaVal: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'right',
  },
  pdfFullscreenOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    backgroundColor: '#000000',
  },
  pdfFullscreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  btnCardBottomDownload: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrModalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    position: 'relative',
  },
  qrModalCloseSquare: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  qrModalKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#4F46E5',
    letterSpacing: 1,
  },
  qrModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 3,
  },
  qrModalSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    marginTop: 3,
    marginBottom: 16,
  },
  qrArtworkOuter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    marginBottom: 18,
  },
  qrNotchedCard: {
    width: 246,
    height: 264,
    alignItems: 'center',
    paddingTop: 15,
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  qrArtworkInner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrNotchCodeWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 29,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  qrNotchCodeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  qrModalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qrDownloadBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#4F46E5',
  },
  qrDownloadBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  qrDoneBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrDoneBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  vaultModalEmptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 26,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  vaultModalEmptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  vaultModalEmptyDesc: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  pageBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  pageBtnDisabled: {
    opacity: 0.45,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  pageInfoBox: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pageInfoText: {
    fontSize: 12,
    fontWeight: '700',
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
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 36,
  },
  dragHandleBar: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  dropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 14,
  },
  dropdownKicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  dropdownTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  squareCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionsList: {
    gap: 6,
  },
  filterOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterOptionIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  filterOptionDesc: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
});

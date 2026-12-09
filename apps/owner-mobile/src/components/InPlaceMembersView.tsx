/**
 * GymDeck Owner Mobile - In-Place Members Directory Page
 *
 * Renders directly inside the homepage scrollable area when "Members" is selected
 * from the category rail under the search bar.
 *
 * Features:
 * - Search bar for instant filtering
 * - Filter pills (All, Active, Expired, Frozen, Inactive)
 * - Profile cards with original profile photos / vector avatars, member code, phone, joined date, expiry
 * - Action buttons: View Profile, Call, WhatsApp
 * - Header with total member count and a Close / Back to Dashboard button
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { CameraView, useCameraPermissions, Camera as ExpoCamera } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Linking,
  Modal,
  TouchableWithoutFeedback,
  Image,
  Animated,
  Easing,
  Platform,
  ScrollView,
  Alert,
  DeviceEventEmitter,
  Share,
  useWindowDimensions,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Search,
  X,
  Phone,
  MessageCircle,
  Eye,
  Users,
  ChevronRight,
  ChevronDown,
  Filter,
  UserCheck,
  UserX,
  User,
  AlertCircle,
  AlertTriangle,
  Dumbbell,
  Check,
  UserPlus,
  Plus,
  Sparkles,
  Mail,
  ShieldCheck,
  Clock,
  PauseCircle,
  Layers,
  ArrowRight,
  UserCircle,
  FileSpreadsheet,
  QrCode,
  Calendar,
  CreditCard,
  Building2,
  Banknote,
  Smartphone,
  MapPin,
  Camera,
  UploadCloud,
  FileText,
  Trash2,
  Percent,
  RefreshCw,
  Zap,
  ZapOff,
  Apple,
  Shield,
  HelpCircle,
  Flame,
  Tag,
  Package,
  Receipt,
  CheckCircle2,
  Download,
  Edit3,
  Snowflake,
  Image as ImageIcon,
  FolderOpen,
  Maximize2,
  Home,
  HeartPulse,
  Send,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import Svg, { Path, Circle, Rect, Defs, LinearGradient, Stop, SvgXml } from 'react-native-svg';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalMembers } from '../hooks/useLocalMembers';
import { useLocalMemberDetail } from '../hooks/useLocalMemberDetail';
import { useLocalPlans } from '../hooks/useLocalPlans';
import { localMutationService } from '../services/LocalMutationService';
import { OwnerMembersService } from '../services/api/ownerMembersService';
import { apiClient } from '../services/api/client';
import { ownerWhatsAppService } from '../services/api/ownerWhatsAppService';
import { ownerEmailService } from '../services/api/ownerEmailService';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../utils/qrMatrix';
import { generateInvoicePdf } from '../utils/invoicePdfGenerator';
import { optimizePdfFile } from '../utils/pdfOptimizer';
import { WebView as DomWebView } from '@expo/dom-webview';
import { isDatabaseOpen } from '../database/LocalDatabaseManager';
import { Avatar } from './ui/Avatar';
import { InPlaceMembersListWireframe, InPlaceMembersPageWireframe } from './ui/LoadingSkeleton';
import { PermissionAccessModal, PermissionAccessType } from './ui/PermissionAccessModal';
import { MemberRegisteredSuccessModal, MemberSuccessData } from './ui/MemberRegisteredSuccessModal';
import { PlanFormModal } from './PlanFormModal';
import { getDefaultAvatarXml } from '../utils/avatarGenerator';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme/spacing';
import { GymMemberSummary } from '../types';
import { useNavigationStateStore, PendingMemberTarget } from '../store/navigationStateStore';
import { useAuthStore } from '../store/authStore';

const billingProfileStorage = new MMKV({ id: 'gymdeck_gym_profile_storage' });

interface InPlaceMembersViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

const ITEMS_PER_PAGE = 10;

export const InPlaceMembersView: React.FC<InPlaceMembersViewProps> = ({ isDark = false, onClose }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const gymDisplayName = authUser?.gymName?.trim() || 'Our Gym';
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [memberFormMode, setMemberFormMode] = useState<'add' | 'edit'>('add');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  // Unified Bottom-to-Top Delete Confirmation & Moved-to-Past-Members Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteModalPhase, setDeleteModalPhase] = useState<'confirm' | 'archived'>('confirm');
  const [deleteMemberTarget, setDeleteMemberTarget] = useState<{
    id: string;
    fullName: string;
    memberCode?: string;
    profilePhotoUrl?: string | null;
    gender?: string | null;
  } | null>(null);
  const [isDeletingMember, setIsDeletingMember] = useState(false);
  const deleteModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const deleteModalTranslateY = useRef(new Animated.Value(420)).current;

  // Custom Document Vault Preview Modal State & Animations
  const [isVaultDocModalOpen, setIsVaultDocModalOpen] = useState(false);
  const [isPdfFullscreen, setIsPdfFullscreen] = useState(false);
  const [selectedVaultDoc, setSelectedVaultDoc] = useState<{
    key: string;
    title: string;
    sublabel: string;
    icon: any;
    doc: any;
  } | null>(null);
  const vaultDocBackdropAnim = useRef(new Animated.Value(0)).current;
  const vaultDocTranslateY = useRef(new Animated.Value(420)).current;

  // View Member Profile Modal State & Animations (Bottom Sheet Modal with Embedded Luxury Profile Card)
  const [isViewMemberModalOpen, setIsViewMemberModalOpen] = useState(false);
  const [selectedMemberForView, setSelectedMemberForView] = useState<any | null>(null);
  const [profileCardImgFailed, setProfileCardImgFailed] = useState(false);

  // Download Confirmation Modal State & Animations
  const [downloadConfirmTarget, setDownloadConfirmTarget] = useState<{
    uri: string;
    title: string;
    fileName: string;
    kind: 'image' | 'pdf';
  } | null>(null);
  const [isDownloadingFile, setIsDownloadingFile] = useState(false);
  const downloadConfirmBackdropAnim = useRef(new Animated.Value(0)).current;
  const downloadConfirmSlideAnim = useRef(new Animated.Value(360)).current;

  const openDownloadConfirmModal = (target: {
    uri: string;
    title: string;
    fileName: string;
    kind: 'image' | 'pdf';
  }) => {
    setDownloadConfirmTarget(target);
    downloadConfirmBackdropAnim.setValue(0);
    downloadConfirmSlideAnim.setValue(360);
    Animated.parallel([
      Animated.timing(downloadConfirmBackdropAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(downloadConfirmSlideAnim, {
        toValue: 0,
        damping: 24,
        stiffness: 250,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDownloadConfirmModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(downloadConfirmBackdropAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(downloadConfirmSlideAnim, {
        toValue: 360,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setDownloadConfirmTarget(null);
      onClosed?.();
    });
  };

  const executeConfirmedDownload = async () => {
    const target = downloadConfirmTarget;
    if (!target || isDownloadingFile) return;
    setIsDownloadingFile(true);
    try {
      const ext = target.kind === 'pdf' ? 'pdf' : 'jpg';
      const safeName = `${target.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}${target.fileName.includes('.') ? '' : `.${ext}`}`;
      const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory || '';
      const destPath = `${baseDir}${safeName}`;

      let shareUri = target.uri;
      if (/^https?:\/\//i.test(target.uri)) {
        const dl = await FileSystem.downloadAsync(target.uri, destPath);
        shareUri = dl.uri;
      } else if (target.uri.startsWith('data:')) {
        const base64Part = target.uri.split(',')[1] || '';
        await FileSystem.writeAsStringAsync(destPath, base64Part, {
          encoding: FileSystem.EncodingType.Base64,
        });
        shareUri = destPath;
      } else if (target.uri.startsWith('file://')) {
        try {
          await FileSystem.copyAsync({ from: target.uri, to: destPath });
          shareUri = destPath;
        } catch {
          shareUri = target.uri;
        }
      }

      closeDownloadConfirmModal(async () => {
        try {
          await Share.share({
            url: shareUri,
            title: target.title,
          });
        } catch (shareErr: any) {
          Alert.alert('Download Saved', `File saved to device storage (${safeName}).`);
        }
      });
    } catch (err: any) {
      Alert.alert('Download Failed', err?.message || 'Could not download file to device.');
    } finally {
      setIsDownloadingFile(false);
    }
  };
  useEffect(() => {
    setProfileCardImgFailed(false);
  }, [selectedMemberForView?.id, selectedMemberForView?.profilePhotoUrl]);
  const { data: memberProfileDetail } = useLocalMemberDetail(
    isViewMemberModalOpen && selectedMemberForView?.id ? String(selectedMemberForView.id) : undefined
  );
  const viewModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const viewModalSheetTranslateY = useRef(new Animated.Value(750)).current;

  // Luxury Member Portrait Card Modal State & Animations (Matching Desktop Exactly)
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [selectedMemberForPhoto, setSelectedMemberForPhoto] = useState<any | null>(null);
  const photoModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const photoModalScaleAnim = useRef(new Animated.Value(0.88)).current;
  const [currentPage, setCurrentPage] = useState(1);

  // Add Member Modal Animations
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalSheetTranslateY = useRef(new Animated.Value(750)).current;

  // Custom Member Success Modal State
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successModalData, setSuccessModalData] = useState<MemberSuccessData | null>(null);

  // Custom Device Permissions Request Modal State
  const [permissionModalVisible, setPermissionModalVisible] = useState(false);
  const [permissionModalType, setPermissionModalType] = useState<PermissionAccessType>('gallery');
  const [permissionCanAskAgain, setPermissionCanAskAgain] = useState(true);
  const pendingPermissionActionRef = useRef<(() => Promise<void> | void) | null>(null);

  const requestCustomPermission = async (
    type: PermissionAccessType,
    action: () => Promise<void> | void
  ) => {
    try {
      if (type === 'camera') {
        const status = await ExpoCamera.getCameraPermissionsAsync();
        if (status?.granted) {
          await action();
          return;
        }
        setPermissionModalType('camera');
        setPermissionCanAskAgain(status?.canAskAgain !== false);
        pendingPermissionActionRef.current = async () => {
          setPermissionModalVisible(false);
          const req = await requestCameraPermission();
          if (req.granted) {
            setTimeout(() => {
              action();
            }, 300);
          } else {
            setPermissionCanAskAgain(false);
            setTimeout(() => {
              setPermissionModalVisible(true);
            }, 400);
          }
        };
        setPermissionModalVisible(true);
      } else {
        // 'gallery' or 'documents'
        let status;
        try {
          status = await ImagePicker.getMediaLibraryPermissionsAsync();
        } catch {
          status = null;
        }

        if (status?.granted) {
          await action();
          return;
        }

        // If status is undetermined, trigger requestMediaLibraryPermissionsAsync directly so iOS native picker prompt appears
        if (!status || status.status === 'undetermined') {
          const directReq = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (directReq.granted) {
            await action();
            return;
          }
        }

        setPermissionModalType(type);
        setPermissionCanAskAgain(status?.canAskAgain !== false);
        pendingPermissionActionRef.current = async () => {
          setPermissionModalVisible(false);
          const req = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (req.granted) {
            setTimeout(() => {
              action();
            }, 300);
          } else {
            setPermissionCanAskAgain(false);
            setTimeout(() => {
              setPermissionModalVisible(true);
            }, 400);
          }
        };
        setPermissionModalVisible(true);
      }
    } catch {
      // Fallback: directly execute action
      await action();
    }
  };

  // Shake & Red Flash Animations for mandatory validation feedback
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const [missingFieldErrors, setMissingFieldErrors] = useState<{ [key: string]: boolean }>({});
  const errorResetTimeoutRef = useRef<any>(null);

  const triggerValidationShake = (fields: string[]) => {
    // Set missing fields active for red border
    const errMap: { [key: string]: boolean } = {};
    fields.forEach((k) => { errMap[k] = true; });
    setMissingFieldErrors(errMap);

    // Run refined subtle horizontal shake animation (small amplitude without clipping)
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();

    // Auto-revert red borders after 2.5 seconds
    if (errorResetTimeoutRef.current) {
      clearTimeout(errorResetTimeoutRef.current);
    }
    errorResetTimeoutRef.current = setTimeout(() => {
      setMissingFieldErrors({});
    }, 2500);
  };

  // New Registration Multi-Page State (Pages 1 - 5 matching desktop exactly)
  const [regPage, setRegPage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const registrationScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const viewMemberScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!isAddMemberModalOpen) return;
    const rafId = requestAnimationFrame(() => {
      registrationScrollRef.current?.scrollTo({ y: 0, animated: false });
    });
    return () => cancelAnimationFrame(rafId);
  }, [regPage, isAddMemberModalOpen]);

  useEffect(() => {
    if (!isViewMemberModalOpen) return;
    const rafId = requestAnimationFrame(() => {
      viewMemberScrollRef.current?.scrollTo({ y: 0, animated: false });
    });
    return () => cancelAnimationFrame(rafId);
  }, [isViewMemberModalOpen, selectedMemberForView?.id]);

  // New Registration Form Fields (Matching Desktop "New Registration" Modal)
  const [formFullName, setFormFullName] = useState('');
  const [formContactNumber, setFormContactNumber] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formDob, setFormDob] = useState('');

  const handleDobChange = (txt: string) => {
    // If user pressed backspace
    if (txt.length < formDob.length) {
      // If deleting the trailing hyphen, also remove the digit before it
      if (formDob.endsWith('-') && !txt.endsWith('-')) {
        setFormDob(txt.slice(0, -1));
        return;
      }
      setFormDob(txt);
      return;
    }

    const digits = txt.replace(/[^0-9]/g, '').slice(0, 8);
    if (digits.length === 0) {
      setFormDob('');
    } else if (digits.length < 4) {
      setFormDob(digits);
    } else if (digits.length === 4) {
      setFormDob(`${digits}-`);
    } else if (digits.length < 6) {
      setFormDob(`${digits.slice(0, 4)}-${digits.slice(4)}`);
    } else if (digits.length === 6) {
      setFormDob(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-`);
    } else {
      setFormDob(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`);
    }
  };
  const [formGender, setFormGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [formWhatsAppNumber, setFormWhatsAppNumber] = useState('');
  const [formHeight, setFormHeight] = useState('');
  const [formHeightUnit, setFormHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [formWeight, setFormWeight] = useState('');
  const [formWeightUnit, setFormWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [formBloodGroup, setFormBloodGroup] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formWhatsAppConsent, setFormWhatsAppConsent] = useState(true);

  // Page 2: Photo & In-Modal Camera Viewfinder
  const [formProfilePhoto, setFormProfilePhoto] = useState<string | null>(null);
  const [isLiveCameraActive, setIsLiveCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('front');
  const [cameraFlash, setCameraFlash] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const liveCameraRef = useRef<CameraView>(null);
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);

  // Page 3: Documents
  const [formDocs, setFormDocs] = useState<{
    aadhaar: string | null;
    residential: string | null;
    health: string | null;
    others: string | null;
  }>({
    aadhaar: null,
    residential: null,
    health: null,
    others: null,
  });

  type DocSlotKey = 'aadhaar' | 'residential' | 'health' | 'others';
  const [docSourceTarget, setDocSourceTarget] = useState<DocSlotKey | null>(null);
  const docSourceBackdropAnim = useRef(new Animated.Value(0)).current;
  const docSourceSlideAnim = useRef(new Animated.Value(520)).current;

  const openDocSourcePicker = (slot: DocSlotKey) => {
    const offscreenY = Math.max(screenHeight * 0.65, 520);
    setDocSourceTarget(slot);
    docSourceBackdropAnim.setValue(0);
    docSourceSlideAnim.setValue(offscreenY);
    Animated.parallel([
      Animated.timing(docSourceBackdropAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(docSourceSlideAnim, {
        toValue: 0,
        damping: 24,
        stiffness: 260,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDocSourcePicker = (onClosed?: () => void) => {
    const offscreenY = Math.max(screenHeight * 0.65, 520);
    Animated.parallel([
      Animated.timing(docSourceBackdropAnim, {
        toValue: 0,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(docSourceSlideAnim, {
        toValue: offscreenY,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setDocSourceTarget(null);
      onClosed?.();
    });
  };

  const buildDocumentRecords = (docs: {
    aadhaar: string | null;
    residential: string | null;
    health: string | null;
    others: string | null;
  }) => {
    const now = new Date().toISOString();
    const entries: Array<{ key: DocSlotKey; documentType: string; displayName: string; url: string | null }> = [
      { key: 'aadhaar', documentType: 'aadhaar', displayName: 'Aadhaar Card', url: docs.aadhaar },
      { key: 'residential', documentType: 'residential', displayName: 'Residential Proof', url: docs.residential },
      { key: 'health', documentType: 'health', displayName: 'Health Certificate', url: docs.health },
      { key: 'others', documentType: 'others', displayName: 'Other Proofs', url: docs.others },
    ];
    return entries
      .filter((e) => Boolean(e.url))
      .map((e) => ({
        documentType: e.documentType,
        type: e.documentType,
        displayName: e.displayName,
        name: e.displayName,
        url: e.url as string,
        createdAt: now,
      }));
  };

  const persistDocumentsImmediately = async (nextDocs: {
    aadhaar: string | null;
    residential: string | null;
    health: string | null;
    others: string | null;
  }) => {
    if (memberFormMode !== 'edit' || !editingMemberId) return;
    const docRecords = buildDocumentRecords(nextDocs);
    const documentsJson = docRecords.length > 0 ? JSON.stringify(docRecords) : null;
    try {
      if (isDatabaseOpen()) {
        await localMutationService.updateMember(editingMemberId, {
          documentsJson,
        });
      }
      setSelectedMemberForView((prev: any) =>
        prev ? { ...prev, documents: docRecords, documentsJson } : prev
      );
      refetch();
      queryClient.invalidateQueries({ queryKey: ['local-member-detail'] });

      OwnerMembersService.updateMember(editingMemberId, {
        documents: docRecords.map(({ documentType, displayName, url }) => ({
          documentType,
          displayName,
          url,
        })),
      }).catch((cloudErr) => {
        console.warn('Instant cloud document sync note:', cloudErr);
      });
    } catch (err) {
      console.warn('Instant document DB save error:', err);
    }
  };

  const applySelectedDocument = (slot: DocSlotKey, uri: string) => {
    const nextDocs = { ...formDocs, [slot]: uri };
    setFormDocs(nextDocs);
    if (missingFieldErrors[slot]) {
      setMissingFieldErrors((prev) => ({ ...prev, [slot]: false }));
    }
    void persistDocumentsImmediately(nextDocs);
  };

  const removeDocumentSlot = (slot: DocSlotKey) => {
    const nextDocs = { ...formDocs, [slot]: null };
    setFormDocs(nextDocs);
    void persistDocumentsImmediately(nextDocs);
  };

  const getFileNameFromUri = (uri: string | null): string => {
    if (!uri) return '';
    try {
      const clean = decodeURIComponent(uri.split('?')[0] || '');
      return clean.split('/').pop() || 'Document';
    } catch {
      return 'Document';
    }
  };

  const renderDocUploadCard = (cfg: {
    slot: DocSlotKey;
    title: string;
    subtitle: string;
    required?: boolean;
    icon: any;
    uploadLabel: string;
    isPrimaryEmpty?: boolean;
  }) => {
    const docUri = formDocs[cfg.slot];
    const isUploaded = Boolean(docUri);
    const hasError = Boolean(missingFieldErrors[cfg.slot]);
    const IconComp = cfg.icon;

    return (
      <Animated.View
        style={[
          { flex: 1 },
          hasError && {
            transform: [{ translateX: shakeAnim }],
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.docCommCard,
            {
              backgroundColor: isUploaded
                ? '#059669'
                : isDark
                ? '#1E293B'
                : '#FFFFFF',
              borderColor: hasError
                ? '#EF4444'
                : isUploaded
                ? '#047857'
                : isDark
                ? '#334155'
                : '#E2E8F0',
              borderWidth: hasError ? 1.8 : 1,
            },
          ]}
          onPress={() => {
            if (!isUploaded) {
              openDocSourcePicker(cfg.slot);
            }
          }}
          activeOpacity={isUploaded ? 1 : 0.82}
        >
          <View style={styles.docCommCardTop}>
            <IconComp
              size={20}
              color={
                isUploaded
                  ? '#FFFFFF'
                  : isDark
                  ? '#94A3B8'
                  : '#475569'
              }
              strokeWidth={2.1}
            />
          </View>

          <View style={{ marginTop: 8, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text
                style={[
                  styles.docCommTitle,
                  {
                    color: isUploaded
                      ? '#FFFFFF'
                      : isDark
                      ? '#FFFFFF'
                      : '#0F172A',
                  },
                ]}
                numberOfLines={1}
              >
                {cfg.title}
              </Text>
              {cfg.required && (
                <Text
                  style={[
                    {
                      color: '#EF4444',
                      fontSize: 15,
                      fontWeight: '900',
                      lineHeight: 17,
                    },
                    isUploaded && {
                      textShadowColor: '#FFFFFF',
                      textShadowOffset: { width: 0, height: 0 },
                      textShadowRadius: 2.5,
                    },
                  ]}
                >
                  *
                </Text>
              )}
            </View>
            <Text
              style={[
                styles.docCommDesc,
                {
                  color: isUploaded
                    ? 'rgba(255, 255, 255, 0.85)'
                    : isDark
                    ? '#94A3B8'
                    : '#64748B',
                },
              ]}
              numberOfLines={1}
            >
              {cfg.subtitle}
            </Text>
          </View>

          {isUploaded ? (
            <View style={styles.docUploadedFileBox}>
              <View style={styles.docUploadedFileRow}>
                <FileText size={12} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.docUploadedFileName} numberOfLines={1} ellipsizeMode="tail">
                  {getFileNameFromUri(docUri)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.docUploadedRemoveBtn}
                onPress={() => removeDocumentSlot(cfg.slot)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.8}
                accessibilityLabel={`Remove ${cfg.title}`}
              >
                <X size={11} color="#FFFFFF" strokeWidth={2.8} />
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.docCommActionBtn,
                {
                  backgroundColor: cfg.isPrimaryEmpty
                    ? '#0F172A'
                    : isDark
                    ? '#0F172A'
                    : '#F8FAFC',
                  borderColor: cfg.isPrimaryEmpty
                    ? isDark
                      ? '#334155'
                      : '#0F172A'
                    : isDark
                    ? '#334155'
                    : '#CBD5E1',
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <UploadCloud
                  size={11}
                  color={cfg.isPrimaryEmpty ? '#FFFFFF' : isDark ? '#CBD5E1' : '#334155'}
                  strokeWidth={2.4}
                />
                <Text
                  style={[
                    styles.docCommActionBtnText,
                    {
                      color: cfg.isPrimaryEmpty
                        ? '#FFFFFF'
                        : isDark
                        ? '#CBD5E1'
                        : '#334155',
                    },
                  ]}
                >
                  {cfg.uploadLabel}
                </Text>
              </View>
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const handlePickFromGallery = async () => {
    const slot = docSourceTarget;
    if (!slot) return;
    closeDocSourcePicker();
    const launchGallery = async () => {
      try {
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        });
        if (!res.canceled && res.assets?.[0]?.uri) {
          applySelectedDocument(slot, res.assets[0].uri);
        }
      } catch (e: any) {
        Alert.alert('Error', e?.message || 'Could not select photo from gallery');
      }
    };
    if (Platform.OS === 'ios') {
      await launchGallery();
    } else {
      requestCustomPermission('documents', launchGallery);
    }
  };

  const handlePickFromFiles = async () => {
    const slot = docSourceTarget;
    if (!slot) return;
    closeDocSourcePicker();
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const DocumentPicker = require('expo-document-picker');
      const res = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        const pickedAsset = res.assets[0];
        const pickedUri = pickedAsset.uri;
        const isPdf =
          pickedAsset.mimeType === 'application/pdf' ||
          String(pickedAsset.name || pickedUri).toLowerCase().endsWith('.pdf');

        applySelectedDocument(slot, pickedUri);

        if (isPdf) {
          // Run background PDF compression & optimization (mirrors desktop PdfOptimizer)
          void optimizePdfFile(pickedUri).then((opt) => {
            if (opt.wasOptimized && opt.uri !== pickedUri) {
              setFormDocs((prev) => {
                if (prev[slot] !== pickedUri) return prev;
                const nextDocs = { ...prev, [slot]: opt.uri };
                void persistDocumentsImmediately(nextDocs);
                return nextDocs;
              });
            }
          });
        }
      }
    } catch (e: any) {
      Alert.alert('Error', String(e?.message || e || 'Could not select file from device'));
    }
  };

  // Page 4: Plan & Add-ons
  const [formSelectedPlanId, setFormSelectedPlanId] = useState<string | undefined>(undefined);
  const [formJoiningFee, setFormJoiningFee] = useState<number>(0);
  const [formGstEnabled, setFormGstEnabled] = useState(false);
  const [formGstRate, setFormGstRate] = useState<number>(18);
  const [formSelectedAddons, setFormSelectedAddons] = useState<{ [key: string]: number }>({});
  const [formCustomAddons, setFormCustomAddons] = useState<Array<{ id: string; name: string; amount: number }>>([]);
  const [newCustomAddonName, setNewCustomAddonName] = useState('');
  const [newCustomAddonAmount, setNewCustomAddonAmount] = useState('');
  const [showCustomAddonInput, setShowCustomAddonInput] = useState(false);

  // Page 5: Payment Settlement & Modes
  const [formPaymentMethod, setFormPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'>('CASH');
  const [formSendDigitalReceipt, setFormSendDigitalReceipt] = useState(true);
  const [formUpiIdPush, setFormUpiIdPush] = useState('');
  const [formUpiPushSent, setFormUpiPushSent] = useState(false);
  const [isDynamicQrActive, setIsDynamicQrActive] = useState(false);

  const [formIsSubmitting, setFormIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Load available plans for membership assignment
  const { plans: availablePlans = [], refetch: refetchPlans } = useLocalPlans({ activeOnly: true });

  // Gym Banking UPI Details (synced from MMKV + /owner/gym-profile) for Page 5 Scannable QR
  const [gymUpiId, setGymUpiId] = useState<string>('');
  const [gymUpiHolder, setGymUpiHolder] = useState<string>('');
  const [isUpiQrZoomOpen, setIsUpiQrZoomOpen] = useState(false);
  const upiQrZoomBackdropAnim = useRef(new Animated.Value(0)).current;
  const upiQrZoomScaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (!isAddMemberModalOpen && regPage !== 5) return;
    const gymId = authUser?.gymId || 'default';
    const profileStorageKey = `gymdeck_profile_v1_${gymId}`;
    try {
      const raw = billingProfileStorage.getString(profileStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.upiId) setGymUpiId(String(parsed.upiId).trim());
        if (parsed?.upiHolder) setGymUpiHolder(String(parsed.upiHolder).trim());
      }
    } catch {
      // ignore storage parse errors
    }

    if (!authUser?.gymId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiClient.get<{
          success: boolean;
          data?: { profileData?: { upiId?: string; upiHolder?: string } };
        }>('/owner/gym-profile');
        const pd = res.data?.data?.profileData;
        if (!cancelled && pd) {
          setGymUpiId(pd?.upiId?.trim() || '');
          setGymUpiHolder(pd?.upiHolder?.trim() || '');
        }
      } catch {
        // ignore network fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAddMemberModalOpen, regPage, authUser?.gymId]);

  const page5PayableTotal = useMemo(() => {
    const planPrice = Number(availablePlans.find((p) => p.id === formSelectedPlanId)?.price || 0);
    const addonsSum =
      Object.values(formSelectedAddons).reduce((acc: number, curr: number) => acc + Number(curr || 0), 0) +
      formCustomAddons.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
    const subtotal = planPrice + Number(formJoiningFee || 0) + addonsSum;
    return Math.round(subtotal * (formGstEnabled ? 1 + formGstRate / 100 : 1));
  }, [availablePlans, formSelectedPlanId, formSelectedAddons, formCustomAddons, formJoiningFee, formGstEnabled, formGstRate]);

  const upiQrMatrix = useMemo(() => {
    const cleanUpi = gymUpiId.trim();
    if (!cleanUpi) return null;
    const pn = gymUpiHolder.trim() || gymDisplayName || 'GymDeck';
    const amParam = page5PayableTotal > 0 ? `&am=${page5PayableTotal}` : '';
    const payload = `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(pn)}${amParam}&cu=INR`;
    return getQRMatrix(payload);
  }, [gymUpiId, gymUpiHolder, gymDisplayName, page5PayableTotal]);

  const openUpiQrZoom = () => {
    if (!upiQrMatrix) return;
    setIsUpiQrZoomOpen(true);
    upiQrZoomBackdropAnim.setValue(0);
    upiQrZoomScaleAnim.setValue(0.9);
    Animated.parallel([
      Animated.timing(upiQrZoomBackdropAnim, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(upiQrZoomScaleAnim, {
        toValue: 1,
        damping: 22,
        stiffness: 260,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeUpiQrZoom = () => {
    Animated.parallel([
      Animated.timing(upiQrZoomBackdropAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(upiQrZoomScaleAnim, {
        toValue: 0.92,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsUpiQrZoomOpen(false);
    });
  };

  // Manual Digital Bill Dispatch Modal State (when WhatsApp/Email lines are inactive)
  interface ManualBillTarget {
    memberName: string;
    phone?: string;
    email?: string;
    planName: string;
    totalAmount: number;
    paymentMethod: string;
    billText: string;
    emailBodyText?: string;
    emailSubject: string;
    pdfUri?: string;
    pdfFileName?: string;
    waLineActive: boolean;
    emailLineActive: boolean;
  }
  const [pendingManualBillTarget, setPendingManualBillTarget] = useState<ManualBillTarget | null>(null);
  const [manualBillTarget, setManualBillTarget] = useState<ManualBillTarget | null>(null);
  const [isManualBillModalOpen, setIsManualBillModalOpen] = useState(false);
  const manualBillBackdropAnim = useRef(new Animated.Value(0)).current;
  const manualBillSheetAnim = useRef(new Animated.Value(480)).current;

  const openManualBillModal = (target: ManualBillTarget) => {
    const offscreenY = Math.max(screenHeight * 0.65, 480);
    setManualBillTarget(target);
    setIsManualBillModalOpen(true);
    manualBillBackdropAnim.setValue(0);
    manualBillSheetAnim.setValue(offscreenY);
    Animated.parallel([
      Animated.timing(manualBillBackdropAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(manualBillSheetAnim, {
        toValue: 0,
        damping: 24,
        stiffness: 240,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeManualBillModal = () => {
    const offscreenY = Math.max(screenHeight * 0.65, 480);
    Animated.parallel([
      Animated.timing(manualBillBackdropAnim, {
        toValue: 0,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(manualBillSheetAnim, {
        toValue: offscreenY,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsManualBillModalOpen(false);
      setManualBillTarget(null);
    });
  };

  // In-Modal Plan Configuration Wizard State (uses shared PlanFormModal inline)
  const [isCreatePlanModalOpen, setIsCreatePlanModalOpen] = useState(false);

  const openCreatePlanModal = () => {
    setIsCreatePlanModalOpen(true);
  };

  // Listen to Global Open Event (e.g. from bottom nav or member tab button)
  useEffect(() => {
    const store = useNavigationStateStore.getState();
    if (store.pendingOpenAddMember) {
      store.setPendingOpenAddMember(false);
      setIsAddMemberModalOpen(true);
    }
    const sub = DeviceEventEmitter.addListener('OPEN_ADD_MEMBER_MODAL', () => {
      useNavigationStateStore.getState().setPendingOpenAddMember(false);
      setIsAddMemberModalOpen(true);
    });
    return () => {
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (isAddMemberModalOpen) {
      addModalSheetTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(addModalSheetTranslateY, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(addModalSheetTranslateY, {
          toValue: 750,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isAddMemberModalOpen]);

  useEffect(() => {
    if (isViewMemberModalOpen) {
      viewModalSheetTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(viewModalBackdropAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(viewModalSheetTranslateY, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(viewModalBackdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(viewModalSheetTranslateY, {
          toValue: 750,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isViewMemberModalOpen]);

  const closeViewMemberModal = () => {
    Animated.parallel([
      Animated.timing(viewModalBackdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(viewModalSheetTranslateY, {
        toValue: 750,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsViewMemberModalOpen(false);
      setSelectedMemberForView(null);
    });
  };

  useEffect(() => {
    if (isPhotoModalOpen) {
      photoModalScaleAnim.setValue(0.88);
      Animated.parallel([
        Animated.timing(photoModalBackdropAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.spring(photoModalScaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 65,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(photoModalBackdropAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(photoModalScaleAnim, {
          toValue: 0.9,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isPhotoModalOpen]);

  const closePhotoModal = () => {
    Animated.parallel([
      Animated.timing(photoModalBackdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(photoModalScaleAnim, {
        toValue: 0.88,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsPhotoModalOpen(false);
      setSelectedMemberForPhoto(null);
    });
  };

  const openDeleteModal = () => {
    if (!selectedMemberForView?.id) return;
    const target = {
      id: String(selectedMemberForView.id),
      fullName: selectedMemberForView.fullName || 'Member',
      memberCode: selectedMemberForView.memberCode as string | undefined,
      profilePhotoUrl: (selectedMemberForView.profilePhotoUrl as string | null | undefined) ?? null,
      gender: ((selectedMemberForView as any).gender as string | null | undefined) ?? null,
    };
    setDeleteMemberTarget(target);
    setDeleteModalPhase('confirm');
    deleteModalBackdropAnim.setValue(0);
    deleteModalTranslateY.setValue(420);
    setIsDeleteModalOpen(true);
    Animated.parallel([
      Animated.timing(deleteModalBackdropAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(deleteModalTranslateY, {
        toValue: 0,
        damping: 24,
        stiffness: 240,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDeleteModal = () => {
    const shouldCloseProfileAfter = deleteModalPhase === 'archived' && isViewMemberModalOpen;
    Animated.parallel([
      Animated.timing(deleteModalBackdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(deleteModalTranslateY, {
        toValue: 420,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsDeleteModalOpen(false);
      setDeleteMemberTarget(null);
      setDeleteModalPhase('confirm');
      if (shouldCloseProfileAfter) {
        closeViewMemberModal();
      }
    });
  };

  const handleConfirmPermanentDelete = async () => {
    const targetId = deleteMemberTarget?.id || (selectedMemberForView?.id ? String(selectedMemberForView.id) : '');
    if (!targetId) return;
    setIsDeletingMember(true);

    try {
      // 1. Delete locally from SQLite & enqueue sync outbox mutation
      if (isDatabaseOpen()) {
        await localMutationService.deleteMember(targetId);
      }
      // 2. Call backend cloud service for instant sync if reachable
      try {
        await OwnerMembersService.deleteMember(targetId);
      } catch (cloudErr) {
        // If device is offline, local soft-delete with sync outbox guarantees eventual consistency
        console.warn('Backend delete sync note:', cloudErr);
      }

      // 3. Trigger refetch & invalidate Past Members so deleted member appears there immediately
      queryClient.invalidateQueries({ queryKey: ['local-members'] });
      queryClient.invalidateQueries({ queryKey: ['local-past-members'] });
      refetch();

      // 4. Transition in-place to "Moved to Past Members" without changing modal size
      setDeleteModalPhase('archived');
    } catch (err: any) {
      Alert.alert('Deletion Error', err?.message || 'Failed to delete member profile. Please try again.');
    } finally {
      setIsDeletingMember(false);
    }
  };

  const renderDeleteBottomSheet = () => (
    <View style={styles.movedToPastModalRoot}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: deleteModalBackdropAnim,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
          },
        ]}
      >
        <TouchableWithoutFeedback onPress={isDeletingMember ? undefined : closeDeleteModal}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
      </Animated.View>

      <Animated.View
        style={[
          styles.movedToPastSheet,
          {
            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
            borderColor: isDark ? '#334155' : '#E2E8F0',
            paddingBottom: Math.max(insets.bottom, 20),
            transform: [{ translateY: deleteModalTranslateY }],
          },
        ]}
      >
        <View style={styles.movedToPastHandleBar}>
          <View
            style={[
              styles.movedToPastHandle,
              { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
            ]}
          />
        </View>

        {/* 5px curved square close button on top right */}
        <TouchableOpacity
          onPress={closeDeleteModal}
          disabled={isDeletingMember}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.movedToPastCloseBtn,
            {
              backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <X size={15} color={isDark ? '#CBD5E1' : '#64748B'} strokeWidth={2.4} />
        </TouchableOpacity>

        {deleteModalPhase === 'confirm' ? (
          <>
            <View style={styles.movedToPastKickerRow}>
              <View style={styles.setupGuideKickerBadge}>
                <AlertTriangle size={12} color="#DC2626" strokeWidth={2.6} />
                <Text style={styles.setupGuideKickerText}>CONFIRM ACTION</Text>
              </View>
            </View>

            <Text style={[styles.movedToPastTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Delete Member Record
            </Text>

            <Text style={[styles.movedToPastSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              Are you sure you want to archive{' '}
              <Text style={{ fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                {deleteMemberTarget?.fullName || 'this member'}
              </Text>
              ? Their profile will be removed from the active roster and moved to Past Members.
            </Text>

            <View style={styles.setupGuideActionRow}>
              <TouchableOpacity
                style={[
                  styles.setupGuideCancelBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#CBD5E1',
                  },
                ]}
                onPress={closeDeleteModal}
                activeOpacity={0.8}
                disabled={isDeletingMember}
              >
                <Text style={[styles.setupGuideCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.setupGuideDeleteBtn}
                onPress={handleConfirmPermanentDelete}
                activeOpacity={0.85}
                disabled={isDeletingMember}
              >
                {isDeletingMember ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Trash2 size={14} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={styles.setupGuideDeleteBtnText}>Delete</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.movedToPastTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Moved to Past Members
            </Text>

            <Text style={[styles.movedToPastSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              This profile has been removed from the active roster and stored safely in Past Members.
            </Text>

            <View
              style={[
                styles.movedToPastSummaryCard,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#475569' : '#CBD5E1',
                },
              ]}
            >
              <Avatar
                name={deleteMemberTarget?.fullName || 'Member'}
                photoUrl={deleteMemberTarget?.profilePhotoUrl}
                gender={deleteMemberTarget?.gender || undefined}
                size="md"
                showStatusDot={false}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.movedToPastSummaryName, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
                  numberOfLines={1}
                >
                  {deleteMemberTarget?.fullName || 'Member'}
                </Text>
                <Text
                  style={[styles.movedToPastSummaryMeta, { color: isDark ? '#94A3B8' : '#64748B' }]}
                  numberOfLines={1}
                >
                  {deleteMemberTarget?.memberCode
                    ? `ID: ${deleteMemberTarget.memberCode} • Past Member`
                    : 'Status: Past Member'}
                </Text>
              </View>
            </View>

            <View style={styles.setupGuideActionRow}>
              <TouchableOpacity
                style={[
                  styles.movedToPastDoneBtn,
                  {
                    flex: 1,
                    height: 40,
                    borderRadius: 10,
                    backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                  },
                ]}
                onPress={closeDeleteModal}
                activeOpacity={0.85}
              >
                <Check size={15} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.6} />
                <Text
                  style={[
                    styles.movedToPastDoneBtnText,
                    { color: isDark ? '#0F172A' : '#FFFFFF' },
                  ]}
                >
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </Animated.View>
    </View>
  );

  const [editInitialSnapshot, setEditInitialSnapshot] = useState<string>('');
  const [isDirectDocUpload, setIsDirectDocUpload] = useState(false);

  const buildEditSnapshot = (fields: {
    fullName: string;
    contactNumber: string;
    whatsAppNumber: string;
    email: string;
    dob: string;
    gender: string;
    address: string;
    height: string;
    heightUnit: string;
    weight: string;
    weightUnit: string;
    bloodGroup: string;
    whatsAppConsent: boolean;
    profilePhoto: string | null;
    docs: { aadhaar: string | null; residential: string | null; health: string | null; others: string | null };
    selectedPlanId: string | undefined;
    joiningFee: number;
    gstEnabled: boolean;
    gstRate: number;
    selectedAddons: { [key: string]: number };
    customAddons: Array<{ id: string; name: string; amount: number }>;
    paymentMethod: string;
    sendDigitalReceipt: boolean;
    upiIdPush: string;
  }) => JSON.stringify(fields);

  const hasEditChanges = useMemo(() => {
    if (memberFormMode !== 'edit' || !editInitialSnapshot) return false;
    const currentSnapshot = buildEditSnapshot({
      fullName: formFullName,
      contactNumber: formContactNumber,
      whatsAppNumber: formWhatsAppNumber,
      email: formEmail,
      dob: formDob,
      gender: formGender,
      address: formAddress,
      height: formHeight,
      heightUnit: formHeightUnit,
      weight: formWeight,
      weightUnit: formWeightUnit,
      bloodGroup: formBloodGroup,
      whatsAppConsent: formWhatsAppConsent,
      profilePhoto: formProfilePhoto,
      docs: formDocs,
      selectedPlanId: formSelectedPlanId,
      joiningFee: formJoiningFee,
      gstEnabled: formGstEnabled,
      gstRate: formGstRate,
      selectedAddons: formSelectedAddons,
      customAddons: formCustomAddons,
      paymentMethod: formPaymentMethod,
      sendDigitalReceipt: formSendDigitalReceipt,
      upiIdPush: formUpiIdPush,
    });
    return currentSnapshot !== editInitialSnapshot;
  }, [
    memberFormMode,
    editInitialSnapshot,
    formFullName,
    formContactNumber,
    formWhatsAppNumber,
    formEmail,
    formDob,
    formGender,
    formAddress,
    formHeight,
    formHeightUnit,
    formWeight,
    formWeightUnit,
    formBloodGroup,
    formWhatsAppConsent,
    formProfilePhoto,
    formDocs,
    formSelectedPlanId,
    formJoiningFee,
    formGstEnabled,
    formGstRate,
    formSelectedAddons,
    formCustomAddons,
    formPaymentMethod,
    formSendDigitalReceipt,
    formUpiIdPush,
  ]);

  // Prefill Member Form for Edit Mode (Exact Desktop Logic)
  const openEditMemberModal = (member: any) => {
    if (!member) return;

    // Capture target member attributes cleanly
    const targetId = String(member.id);
    const targetFullName = member.fullName || '';
    const targetPhone = member.phone || '';
    const targetEmail = member.email || '';
    const targetDob = member.dob || '';
    const targetGender =
      member.gender === 'FEMALE' || member.gender === 'Female'
        ? 'Female'
        : member.gender === 'OTHER' || member.gender === 'Other'
        ? 'Other'
        : 'Male';
    const targetWhatsApp = member.alternatePhone || member.phone || '';
    const targetAddress = member.address || '';
    const targetPhoto =
      member.profilePhotoUrl ||
      memberProfileDetail?.member?.profilePhotoUrl ||
      null;

    let extractedHeight = member.height ? String(member.height) : '';
    let extractedWeight = member.weight ? String(member.weight) : '';
    let extractedBlood = member.bloodGroup || '';
    if (member.notes && typeof member.notes === 'string') {
      const parts = member.notes.split('|').map((s: string) => s.trim());
      parts.forEach((p: string) => {
        if (p.startsWith('Height:')) {
          const val = p.replace('Height:', '').trim().split(' ')[0];
          if (!extractedHeight && val) extractedHeight = val;
        } else if (p.startsWith('Weight:')) {
          const val = p.replace('Weight:', '').trim().split(' ')[0];
          if (!extractedWeight && val) extractedWeight = val;
        } else if (p.startsWith('Blood:')) {
          const val = p.replace('Blood:', '').trim();
          if (!extractedBlood && val) extractedBlood = val;
        }
      });
    }

    // Set form edit mode state
    setMemberFormMode('edit');
    setEditingMemberId(targetId);
    setIsDirectDocUpload(false);

    // Prefill Page 1 fields
    setFormFullName(targetFullName);
    setFormContactNumber(targetPhone);
    setFormEmail(targetEmail);
    setFormDob(targetDob);
    setFormGender(targetGender);
    setFormWhatsAppNumber(targetWhatsApp);
    setFormAddress(targetAddress);
    setFormHeight(extractedHeight);
    setFormWeight(extractedWeight);
    setFormBloodGroup(extractedBlood);

    // Prefill Page 2 Profile Photo
    setFormProfilePhoto(targetPhoto);

    // Prefill Page 3 Documents from member / loaded profile detail
    const rawDocs: any[] = [
      ...(((memberProfileDetail as any)?.documents as any[]) || []),
      ...(((memberProfileDetail?.member as any)?.documents as any[]) || []),
      ...((member.documents as any[]) || []),
    ];
    const findPreloadedDoc = (keywords: string[], fallbackKeys: string[]): string | null => {
      const found = rawDocs.find((d) => {
        if (!d) return false;
        const hay = `${d?.documentType || ''} ${d?.type || ''} ${d?.displayName || ''} ${d?.name || ''}`.toLowerCase();
        return keywords.some((k) => hay.includes(k));
      });
      if (found) {
        return found.url || found.fileUrl || found.documentUrl || found.uri || found.path || null;
      }
      for (const k of fallbackKeys) {
        if (member[k]) return member[k];
        if ((memberProfileDetail as any)?.[k]) return (memberProfileDetail as any)[k];
      }
      return null;
    };
    const preloadedDocs = {
      aadhaar: findPreloadedDoc(['aadhaar', 'id_proof', 'identity'], ['aadhaarUrl', 'aadhaarDoc']),
      residential: findPreloadedDoc(['residential', 'address', 'utility', 'lease'], ['residentialUrl', 'addressProofUrl']),
      health: findPreloadedDoc(['health', 'medical', 'fitness', 'noc'], ['healthUrl', 'medicalCertUrl']),
      others: findPreloadedDoc(['other', 'student', 'corporate'], ['otherDocUrl']),
    };
    setFormDocs(preloadedDocs);

    // Prefill Page 4 Membership Plan & Page 5 Payment Method
    const targetPlanId =
      member.membershipPlanId ||
      member.planId ||
      memberProfileDetail?.membership?.planId ||
      (memberProfileDetail as any)?.activeSubscription?.planId ||
      undefined;
    setFormSelectedPlanId(targetPlanId);

    const targetPaymentMethod =
      ((memberProfileDetail as any)?.payments?.[0]?.paymentMethod as 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | undefined) ||
      'CASH';
    setFormPaymentMethod(targetPaymentMethod);

    // Reset Page 4 & 5 transient fee/addon state before capturing edit snapshot
    setFormJoiningFee(0);
    setFormGstEnabled(false);
    setFormGstRate(18);
    setFormSelectedAddons({});
    setFormCustomAddons([]);
    setFormSendDigitalReceipt(true);
    setFormUpiIdPush('');

    setEditInitialSnapshot(
      buildEditSnapshot({
        fullName: targetFullName,
        contactNumber: targetPhone,
        whatsAppNumber: targetWhatsApp,
        email: targetEmail,
        dob: targetDob,
        gender: targetGender,
        address: targetAddress,
        height: extractedHeight,
        heightUnit: formHeightUnit,
        weight: extractedWeight,
        weightUnit: formWeightUnit,
        bloodGroup: extractedBlood,
        whatsAppConsent: formWhatsAppConsent,
        profilePhoto: targetPhoto,
        docs: preloadedDocs,
        selectedPlanId: targetPlanId,
        joiningFee: 0,
        gstEnabled: false,
        gstRate: 18,
        selectedAddons: {},
        customAddons: [],
        paymentMethod: targetPaymentMethod,
        sendDigitalReceipt: true,
        upiIdPush: '',
      })
    );

    // Set page to 1 & clear form errors
    setRegPage(1);
    setFormError(null);

    // Keep Member Profile Modal OPEN as requested!
    // Open Add Member Modal in edit mode immediately overlaying the profile modal
    setIsAddMemberModalOpen(true);
  };

  const resetRegistrationForm = () => {
    setFormFullName('');
    setFormContactNumber('');
    setFormEmail('');
    setFormDob('');
    setFormGender('Male');
    setFormWhatsAppNumber('');
    setFormHeight('');
    setFormWeight('');
    setFormBloodGroup('');
    setFormAddress('');
    setFormSelectedPlanId(undefined);
    setFormProfilePhoto(null);
    setFormDocs({ aadhaar: null, residential: null, health: null, others: null });
    setFormJoiningFee(0);
    setFormGstEnabled(false);
    setFormSelectedAddons({});
    setFormCustomAddons([]);
    setRegPage(1);
    setMemberFormMode('add');
    setEditingMemberId(null);
    setEditInitialSnapshot('');
    setIsDirectDocUpload(false);
    setFormError(null);
  };

  const closeAddMemberModal = (onClosed?: any) => {
    Animated.parallel([
      Animated.timing(addModalBackdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(addModalSheetTranslateY, {
        toValue: 750,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsAddMemberModalOpen(false);
      setRegPage(1);
      setFormError(null);
      if (typeof onClosed === 'function') {
        onClosed();
      }
    });
  };

  // Validation check for mandatory fields per registration page
  const isPageValid = useMemo(() => {
    if (regPage === 1) {
      const hasName = formFullName.trim().length > 0;
      const cleanPhone = formContactNumber.replace(/[^0-9+]/g, '');
      const hasPhone = cleanPhone.length >= 7;
      const cleanWhatsApp = formWhatsAppNumber.replace(/[^0-9+]/g, '');
      const hasWhatsApp = cleanWhatsApp.length >= 7;
      const hasGender = Boolean(formGender);
      return hasName && hasPhone && hasWhatsApp && hasGender;
    }
    if (regPage === 2) {
      // Photo is optional/recommended, always valid to proceed
      return true;
    }
    if (regPage === 3) {
      // Aadhaar Card has mandatory red asterisk (*)
      return Boolean(formDocs.aadhaar);
    }
    if (regPage === 4) {
      // Plan Selection: If plans exist in catalog, a plan must be selected
      if (availablePlans.length > 0) {
        return Boolean(formSelectedPlanId);
      }
      return true;
    }
    if (regPage === 5) {
      return Boolean(formPaymentMethod);
    }
    return true;
  }, [
    regPage,
    formFullName,
    formContactNumber,
    formWhatsAppNumber,
    formGender,
    formAddress,
    formDocs.aadhaar,
    availablePlans.length,
    formSelectedPlanId,
    formPaymentMethod,
  ]);

  const handleNextPage = () => {
    if (regPage === 1) {
      const missing: string[] = [];
      if (!formFullName.trim()) missing.push('fullName');
      const cleanPhone = formContactNumber.replace(/[^0-9+]/g, '');
      if (cleanPhone.length < 7) missing.push('contactNumber');
      const cleanWA = formWhatsAppNumber.replace(/[^0-9+]/g, '');
      if (cleanWA.length < 7) missing.push('whatsAppNumber');

      if (missing.length > 0) {
        triggerValidationShake(missing);
        return;
      }
    } else if (regPage === 3 && memberFormMode !== 'edit') {
      if (!formDocs.aadhaar) {
        triggerValidationShake(['aadhaar']);
        return;
      }
    } else if (regPage === 4 && memberFormMode !== 'edit') {
      if (availablePlans.length > 0 && !formSelectedPlanId) {
        triggerValidationShake(['membershipPlan']);
        return;
      }
    }

    setFormError(null);
    setMissingFieldErrors({});
    if (regPage === 1) {
      setRegPage(2);
    } else if (regPage === 2) {
      setRegPage(3);
    } else if (regPage === 3) {
      setRegPage(4);
    } else if (regPage === 4) {
      setRegPage(5);
    }
  };

  const handlePrevPage = () => {
    setFormError(null);
    if (regPage === 2) setRegPage(1);
    else if (regPage === 3) setRegPage(2);
    else if (regPage === 4) setRegPage(3);
    else if (regPage === 5) setRegPage(4);
  };

  const handleRegisterMember = async () => {
    if (!formPaymentMethod) {
      triggerValidationShake(['paymentMethod']);
      setFormError('Please select a payment method.');
      return;
    }
    if (!formFullName.trim()) {
      setFormError('Please enter the member full name.');
      return;
    }
    const cleanPhone = formContactNumber.replace(/[^0-9+]/g, '');
    if (!cleanPhone || cleanPhone.length < 7) {
      setFormError('Please enter a valid contact number.');
      return;
    }

    setFormIsSubmitting(true);
    setFormError(null);

    try {
      // ─────────────────────────────────────────────────────────────
      // EDIT MEMBER MODE: Update existing member details
      // ─────────────────────────────────────────────────────────────
      if (memberFormMode === 'edit' && editingMemberId) {
        // Compose physical & health notes
        const notesParts: string[] = [];
        if (formHeight) notesParts.push(`Height: ${formHeight} ${formHeightUnit}`);
        if (formWeight) notesParts.push(`Weight: ${formWeight} ${formWeightUnit}`);
        if (formBloodGroup) notesParts.push(`Blood: ${formBloodGroup}`);
        if (formWhatsAppNumber && formWhatsAppNumber !== formContactNumber) {
          notesParts.push(`WhatsApp: ${formWhatsAppNumber}`);
        }
        const notes = notesParts.length > 0 ? notesParts.join(' | ') : undefined;

        const docRecords = buildDocumentRecords(formDocs);
        const documentsJson = docRecords.length > 0 ? JSON.stringify(docRecords) : null;

        if (isDatabaseOpen()) {
          await localMutationService.updateMember(editingMemberId, {
            fullName: formFullName.trim(),
            phone: cleanPhone,
            alternatePhone: formWhatsAppNumber.trim() || null,
            email: formEmail.trim() || null,
            gender: formGender.toUpperCase(),
            dob: formDob.trim() || null,
            address: formAddress.trim() || null,
            profilePhotoUrl: formProfilePhoto || null,
            documentsJson,
            notes: notes || null,
          });

          const existingPlanId =
            selectedMemberForView?.planId ||
            selectedMemberForView?.membershipPlanId ||
            memberProfileDetail?.membership?.planId;
          if (formSelectedPlanId && formSelectedPlanId !== existingPlanId) {
            await localMutationService.assignMemberPlan(editingMemberId, formSelectedPlanId);
          }
        }

        // Also call cloud backend if reachable
        try {
          await OwnerMembersService.updateMember(editingMemberId, {
            fullName: formFullName.trim(),
            phone: cleanPhone,
            alternatePhone: formWhatsAppNumber.trim() || undefined,
            email: formEmail.trim() || undefined,
            gender: formGender.toUpperCase(),
            dob: formDob.trim() || undefined,
            address: formAddress.trim() || '',
            notes: notes || '',
            documents: docRecords.map(({ documentType, displayName, url }) => ({
              documentType,
              displayName,
              url,
            })),
          });
        } catch (cloudErr) {
          console.warn('Backend update sync note:', cloudErr);
        }

        // Refresh roster list
        refetch();
        queryClient.invalidateQueries({ queryKey: ['local-member-detail'] });

        const selectedPlanObj = availablePlans.find((p) => p.id === formSelectedPlanId);
        const computedExpiresAt =
          selectedPlanObj && formSelectedPlanId !== (selectedMemberForView?.planId || memberProfileDetail?.membership?.planId)
            ? new Date(Date.now() + (selectedPlanObj.durationDays || 30) * 24 * 60 * 60 * 1000).toISOString()
            : selectedMemberForView?.expiresAt;

        // Instantly update the currently visible profile modal with the new edited attributes (overwriting/clearing old ones)
        setSelectedMemberForView((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            fullName: formFullName.trim(),
            phone: cleanPhone,
            alternatePhone: formWhatsAppNumber.trim() || undefined,
            email: formEmail.trim() || undefined,
            gender: formGender.toUpperCase(),
            dob: formDob.trim() || undefined,
            address: formAddress.trim() || undefined,
            height: formHeight.trim() || undefined,
            weight: formWeight.trim() || undefined,
            bloodGroup: formBloodGroup.trim() || undefined,
            profilePhotoUrl: formProfilePhoto || undefined,
            documents: docRecords,
            documentsJson,
            notes: notes || undefined,
            planId: formSelectedPlanId || undefined,
            membershipPlanId: formSelectedPlanId || undefined,
            membershipPlan: selectedPlanObj?.planName || undefined,
            expiresAt: computedExpiresAt,
          };
        });

        // Close Add/Edit Member Modal and show Changes Saved modal instantly (auto-closes after 1.2s)
        const updatedName = formFullName.trim();
        const updatedPhone = formContactNumber.trim();
        const updatedPhotoUrl = formProfilePhoto || undefined;
        const selectedPlan = availablePlans.find((p) => p.id === formSelectedPlanId);
        const planName = selectedPlan?.planName;
        const savedMemberId = editingMemberId || undefined;

        setSuccessModalData({
          memberId: savedMemberId,
          fullName: updatedName,
          phone: updatedPhone,
          planName,
          profilePhotoUrl: updatedPhotoUrl,
          isEdit: true,
        });
        setSuccessModalVisible(true);

        closeAddMemberModal(() => {
          resetRegistrationForm();
        });
        return;
      }

      // ─────────────────────────────────────────────────────────────
      // NEW REGISTRATION MODE: Create & Enroll Member
      // ─────────────────────────────────────────────────────────────
      const selectedPlan = availablePlans.find((p) => p.id === formSelectedPlanId);
      const planPrice = selectedPlan ? Number(selectedPlan.price) : 0;
      const addonsTotal = Object.values(formSelectedAddons).reduce((acc, curr) => acc + curr, 0) +
        formCustomAddons.reduce((acc, curr) => acc + curr.amount, 0);
      const subtotal = planPrice + formJoiningFee + addonsTotal;
      const gstAmount = formGstEnabled ? (subtotal * formGstRate) / 100 : 0;
      const totalPayable = Math.round(subtotal + gstAmount);

      // Compose physical & health notes
      const notesParts: string[] = [];
      if (formHeight) notesParts.push(`Height: ${formHeight} ${formHeightUnit}`);
      if (formWeight) notesParts.push(`Weight: ${formWeight} ${formWeightUnit}`);
      if (formBloodGroup) notesParts.push(`Blood: ${formBloodGroup}`);
      if (formWhatsAppNumber && formWhatsAppNumber !== formContactNumber) {
        notesParts.push(`WhatsApp: ${formWhatsAppNumber}`);
      }
      if (formJoiningFee > 0) notesParts.push(`Joining Fee: ₹${formJoiningFee}`);
      if (formGstEnabled) notesParts.push(`GST: ${formGstRate}% (₹${Math.round(gstAmount)})`);
      if (addonsTotal > 0) notesParts.push(`Add-ons: ₹${addonsTotal}`);
      const notes = notesParts.length > 0 ? notesParts.join(' | ') : undefined;

      let createdMemberId: string | undefined = undefined;
      let createdMemberCode: string | undefined = undefined;
      const newDocRecords = buildDocumentRecords(formDocs);
      const newDocumentsJson = newDocRecords.length > 0 ? JSON.stringify(newDocRecords) : undefined;
      if (isDatabaseOpen()) {
        const result = await localMutationService.admitMember({
          fullName: formFullName.trim(),
          phone: cleanPhone,
          alternatePhone: formWhatsAppNumber.trim() || undefined,
          email: formEmail.trim() || undefined,
          gender: formGender.toUpperCase(),
          dob: formDob.trim() || undefined,
          address: formAddress.trim(),
          notes,
          planId: formSelectedPlanId,
          initialPaymentAmount: totalPayable > 0 ? totalPayable : undefined,
          initialPaymentMethod: formSelectedPlanId ? formPaymentMethod : undefined,
          profilePhotoUrl: formProfilePhoto || undefined,
          documentsJson: newDocumentsJson,
        });
        createdMemberId = result?.member?.id;
        createdMemberCode = result?.member?.member_code;
      }

      // Refresh list
      refetch();

      const registeredName = formFullName.trim();
      const registeredPhone = formContactNumber.trim();
      const registeredEmail = formEmail.trim();
      const registeredPhotoUrl = formProfilePhoto || undefined;
      const planName = selectedPlan?.planName;
      const shouldSendReceipt = formSendDigitalReceipt;
      const settledMethod = formPaymentMethod;

      let manualFallback: ManualBillTarget | null = null;
      if (shouldSendReceipt) {
        const receiptDate = new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        const resolvedPlanLabel = planName || 'Standard Membership';
        const billLines = [
          `*${gymDisplayName.toUpperCase()}*`,
          `Official Membership Fee Receipt`,
          `────────────────────────`,
          `Date: ${receiptDate}`,
          `Member: *${registeredName}*`,
          `Plan: ${resolvedPlanLabel}`,
          ``,
          `*Payment Breakdown*`,
          ...(planPrice > 0 ? [`• Membership Plan: ₹${planPrice.toLocaleString('en-IN')}`] : []),
          ...(formJoiningFee > 0 ? [`• Joining Fee: ₹${Number(formJoiningFee).toLocaleString('en-IN')}`] : []),
          ...(addonsTotal > 0 ? [`• Add-ons & Services: ₹${addonsTotal.toLocaleString('en-IN')}`] : []),
          ...(formGstEnabled ? [`• GST (${formGstRate}%): ₹${Math.round(gstAmount).toLocaleString('en-IN')}`] : []),
          `────────────────────────`,
          `*Total Paid: ₹${totalPayable.toLocaleString('en-IN')}*`,
          `Payment Mode: ${settledMethod}`,
          `Status: Active`,
          `────────────────────────`,
          `Welcome to *${gymDisplayName}*! We're excited to support your fitness journey.`,
        ];
        const billText = billLines.join('\n');
        const emailSubject = `Payment Receipt · ${resolvedPlanLabel} — ${gymDisplayName}`;
        const emailBodyLines = [
          `Dear ${registeredName},`,
          ``,
          `Thank you for enrolling with ${gymDisplayName}. Please find your official membership payment receipt below:`,
          ``,
          `OFFICIAL PAYMENT RECEIPT`,
          `----------------------------------------`,
          `Date          : ${receiptDate}`,
          `Member Name   : ${registeredName}`,
          `Plan          : ${resolvedPlanLabel}`,
          ...(planPrice > 0 ? [`Plan Fee      : ₹${planPrice.toLocaleString('en-IN')}`] : []),
          ...(formJoiningFee > 0 ? [`Joining Fee   : ₹${Number(formJoiningFee).toLocaleString('en-IN')}`] : []),
          ...(addonsTotal > 0 ? [`Add-ons       : ₹${addonsTotal.toLocaleString('en-IN')}`] : []),
          ...(formGstEnabled ? [`GST (${formGstRate}%)     : ₹${Math.round(gstAmount).toLocaleString('en-IN')}`] : []),
          `----------------------------------------`,
          `Total Paid    : ₹${totalPayable.toLocaleString('en-IN')}`,
          `Payment Mode  : ${settledMethod}`,
          `Status        : Active`,
          `----------------------------------------`,
          ``,
          `Welcome aboard! Reach out anytime if you need assistance.`,
          ``,
          `Warm regards,`,
          `${gymDisplayName}`,
        ];
        const emailBodyText = emailBodyLines.join('\n');
        const billHtml = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; color: #0f172a;">
            <div style="background: #0f172a; padding: 22px 24px; color: #ffffff;">
              <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.4px; color: #34d399; text-transform: uppercase;">Official Payment Receipt</div>
              <div style="font-size: 20px; font-weight: 800; margin-top: 4px;">${gymDisplayName}</div>
            </div>
            <div style="padding: 22px 24px;">
              <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">Dear <strong>${registeredName}</strong>, thank you for enrolling with us. Here is your payment summary:</p>
              <table style="width: 100%; border-collapse: collapse; font-size: 13.5px;">
                <tr>
                  <td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Receipt Date</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #f1f5f9;">${receiptDate}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Membership Plan</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${resolvedPlanLabel}</td>
                </tr>
                ${planPrice > 0 ? `<tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Plan Fee</td><td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #f1f5f9;">₹${planPrice.toLocaleString('en-IN')}</td></tr>` : ''}
                ${formJoiningFee > 0 ? `<tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Joining Fee</td><td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #f1f5f9;">₹${Number(formJoiningFee).toLocaleString('en-IN')}</td></tr>` : ''}
                ${addonsTotal > 0 ? `<tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Add-ons &amp; Services</td><td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #f1f5f9;">₹${addonsTotal.toLocaleString('en-IN')}</td></tr>` : ''}
                ${formGstEnabled ? `<tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">GST (${formGstRate}%)</td><td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #f1f5f9;">₹${Math.round(gstAmount).toLocaleString('en-IN')}</td></tr>` : ''}
                <tr>
                  <td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Payment Mode</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${settledMethod}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 0 4px; font-size: 15px; font-weight: 800; color: #0f172a;">Total Paid</td>
                  <td style="padding: 12px 0 4px; text-align: right; font-size: 17px; font-weight: 800; color: #059669;">₹${totalPayable.toLocaleString('en-IN')}</td>
                </tr>
              </table>
              <p style="margin: 18px 0 0; font-size: 13px; color: #64748b;">Welcome aboard! Reach out anytime if you need assistance.</p>
            </div>
          </div>
        `;

        const withTimeout = <T,>(promise: Promise<T>, ms = 3000): Promise<T> =>
          Promise.race([
            promise,
            new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
          ]);

        let generatedPdfUri: string | undefined;
        let generatedPdfFileName: string | undefined;
        let generatedPdfBase64: string | undefined;
        try {
          let gymProfileMeta: Record<string, any> = {};
          try {
            const rawGymProfile = billingProfileStorage.getString(
              `gymdeck_profile_v1_${authUser?.gymId || 'default'}`
            );
            if (rawGymProfile) gymProfileMeta = JSON.parse(rawGymProfile) || {};
          } catch {
            gymProfileMeta = {};
          }
          const gymAddressParts = [
            gymProfileMeta.address,
            gymProfileMeta.city,
            gymProfileMeta.state,
            gymProfileMeta.pincode,
          ]
            .map((part) => String(part || '').trim())
            .filter(Boolean);

          const pdfResult = await generateInvoicePdf({
            gymName: gymDisplayName,
            gymAddress: gymAddressParts.join(', ') || undefined,
            gymEmail: gymProfileMeta.email || authUser?.email || undefined,
            gymPhone: gymProfileMeta.primaryPhone || authUser?.phoneNumber || undefined,
            gymTagline: gymProfileMeta.tagline || undefined,
            receiptDate,
            memberName: registeredName,
            memberCode: createdMemberCode,
            memberAddress: formAddress.trim() || undefined,
            phone: registeredPhone || undefined,
            email: registeredEmail || undefined,
            planName: resolvedPlanLabel,
            planDurationDays: selectedPlan?.durationDays ? Number(selectedPlan.durationDays) : undefined,
            planPrice,
            joiningFee: Number(formJoiningFee || 0),
            addonsTotal,
            gstEnabled: formGstEnabled,
            gstRate: formGstRate,
            gstAmount: Math.round(gstAmount),
            totalAmount: totalPayable,
            paymentMethod: settledMethod,
          });
          generatedPdfUri = pdfResult.uri;
          generatedPdfFileName = pdfResult.fileName;
          generatedPdfBase64 = pdfResult.base64;
        } catch (pdfErr) {
          console.warn('Invoice PDF generation note:', pdfErr);
        }

        const [waConnRes, emailOvRes] = await Promise.allSettled([
          withTimeout(ownerWhatsAppService.getConnection(), 8000),
          withTimeout(ownerEmailService.getOverview(), 8000),
        ]);

        const waConn =
          (waConnRes.status === 'fulfilled' ? waConnRes.value : null) ||
          ownerWhatsAppService.getCachedConnection();
        const isWaLineActive = Boolean(
          waConn?.status === 'CONNECTED' ||
          waConn?.connectionStatus === 'CONNECTED' ||
          waConn?.isLive
        );

        const emailOv = emailOvRes.status === 'fulfilled' ? emailOvRes.value : null;
        const relayStatus = String(emailOv?.relayInfo?.status || '').toUpperCase();
        const isEmailLineActive = Boolean(
          emailOv?.relayInfo?.senderEmail &&
          !['DISCONNECTED', 'INACTIVE', 'OFFLINE', 'DISABLED', 'ERROR'].includes(relayStatus) &&
          (emailOv?.quota?.remainingQuota ?? 1) > 0
        );

        const targetWaPhone =
          formWhatsAppNumber.replace(/[^0-9+]/g, '').trim() || cleanPhone;

        let waSent = false;
        let emailSent = false;

        if (isWaLineActive && targetWaPhone) {
          try {
            if (generatedPdfBase64 && generatedPdfFileName) {
              await ownerWhatsAppService.sendReceiptPdf({
                phone: targetWaPhone,
                memberName: registeredName,
                caption: billText,
                pdfBase64: generatedPdfBase64,
                fileName: generatedPdfFileName,
              });
              waSent = true;
            } else if (createdMemberId) {
              await ownerWhatsAppService.send({
                memberIds: [createdMemberId],
                mode: 'SELECTED',
                body: billText,
                title: 'Membership Fee Receipt',
                confirm: true,
              });
              waSent = true;
            }
          } catch (waErr) {
            console.warn('WhatsApp receipt dispatch note:', waErr);
            waSent = false;
          }
        }

        if (isEmailLineActive && registeredEmail) {
          try {
            await ownerEmailService.sendEmail({
              subject: emailSubject,
              bodyHtml: billHtml,
              bodyText: emailBodyText,
              recipients: [
                {
                  email: registeredEmail,
                  name: registeredName,
                },
              ],
              ...(generatedPdfBase64 && generatedPdfFileName
                ? {
                    attachments: [
                      {
                        name: generatedPdfFileName,
                        contentType: 'application/pdf',
                        data: generatedPdfBase64,
                      },
                    ],
                  }
                : {}),
            });
            emailSent = true;
          } catch (emailErr) {
            console.warn('Email receipt dispatch note:', emailErr);
            emailSent = false;
          }
        }

        // Only show the manual bill dispatch modal when the corresponding backend
        // line is NOT active. When both WhatsApp and Email lines are active in the
        // backend, never show the manual bill modal.
        const needsManualWa = Boolean(targetWaPhone && !isWaLineActive);
        const needsManualEmail = Boolean(registeredEmail && !isEmailLineActive);
        if (needsManualWa || needsManualEmail) {
          manualFallback = {
            memberName: registeredName,
            phone: formWhatsAppNumber.trim() || registeredPhone || undefined,
            email: registeredEmail || undefined,
            planName: planName || 'Standard Membership',
            totalAmount: totalPayable,
            paymentMethod: settledMethod,
            billText,
            emailBodyText,
            emailSubject,
            pdfUri: generatedPdfUri,
            pdfFileName: generatedPdfFileName,
            waLineActive: waSent || isWaLineActive,
            emailLineActive: emailSent || isEmailLineActive,
          };
        }
      }
      setPendingManualBillTarget(manualFallback);

      // Close Add Member modal FIRST, then present Custom Success Modal from bottom to top
      closeAddMemberModal(() => {
        resetRegistrationForm();
        setTimeout(() => {
          setSuccessModalData({
            memberId: createdMemberId,
            fullName: registeredName,
            phone: registeredPhone,
            planName,
            profilePhotoUrl: registeredPhotoUrl,
            isEdit: false,
          });
          setSuccessModalVisible(true);
        }, 150);
      });
    } catch (err: any) {
      setFormError(err?.message || 'Failed to register member. Please check fields.');
    } finally {
      setFormIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (!successModalVisible || !successModalData?.isEdit) return;
    const timer = setTimeout(() => {
      setSuccessModalVisible(false);
      setSuccessModalData(null);
    }, 2300);
    return () => clearTimeout(timer);
  }, [successModalVisible, successModalData?.isEdit]);

  const {
    members: allMembers,
    totalCount,
    isLoading,
    isBootstrapping,
    isRefetching,
    refetch,
  } = useLocalMembers({
    search: search.trim(),
    status: 'ACTIVE',
  });

  const showListWireframe = isLoading || ((isBootstrapping || isRefetching) && allMembers.length === 0);
  const showFullPageWireframe = false;

  // Reset to page 1 whenever search changes
  const handleSearchChange = (text: string) => {
    setSearch(text);
    setCurrentPage(1);
  };

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(allMembers.length / ITEMS_PER_PAGE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * ITEMS_PER_PAGE;
  const paginatedMembers = useMemo(() => {
    return allMembers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [allMembers, startIndex]);

  const allMembersRef = useRef(allMembers);
  allMembersRef.current = allMembers;

  // Open Member Profile modal smoothly after redirecting from search, recent admissions, or other tabs
  useEffect(() => {
    let openTimer: ReturnType<typeof setTimeout> | null = null;
    let isCancelled = false;

    const scheduleOpenProfile = (member: PendingMemberTarget) => {
      if (openTimer) clearTimeout(openTimer);
      openTimer = setTimeout(async () => {
        if (isCancelled) return;
        const localMatch = allMembersRef.current.find((item) => item.id === member.id);
        if (localMatch) {
          setSelectedMemberForView(localMatch);
          setIsViewMemberModalOpen(true);
          return;
        }
        if (member.fullName) {
          setSelectedMemberForView(member);
          setIsViewMemberModalOpen(true);
          return;
        }
        try {
          const profile = await OwnerMembersService.getMemberById(member.id);
          if (!isCancelled && profile?.member) {
            setSelectedMemberForView(profile.member);
            setIsViewMemberModalOpen(true);
          }
        } catch {
          // Ignore lookup error if member no longer exists
        }
      }, 220);
    };

    const store = useNavigationStateStore.getState();
    if (store.pendingViewMember) {
      const targetMember = store.pendingViewMember;
      store.setPendingViewMember(null);
      scheduleOpenProfile(targetMember);
    }

    const sub = DeviceEventEmitter.addListener(
      'OPEN_MEMBER_PROFILE_MODAL',
      (member: PendingMemberTarget) => {
        if (!member?.id) return;
        useNavigationStateStore.getState().setPendingViewMember(null);
        scheduleOpenProfile(member);
      },
    );

    return () => {
      isCancelled = true;
      sub.remove();
      if (openTimer) clearTimeout(openTimer);
    };
  }, []);

  const activeMembershipDetail = memberProfileDetail?.membership;
  const resolvedPlanObj =
    availablePlans.find(
      (p) => p.id === (selectedMemberForView?.membershipPlanId || selectedMemberForView?.planId || activeMembershipDetail?.planId)
    ) || null;
  const resolvedPlanName =
    selectedMemberForView?.membershipPlan ||
    resolvedPlanObj?.planName ||
    activeMembershipDetail?.planName ||
    'No Active Plan';
  const resolvedDurationDays = activeMembershipDetail?.durationDays || resolvedPlanObj?.durationDays;

  const resolvedBiometrics = useMemo(() => {
    const rawNotes = selectedMemberForView?.notes || memberProfileDetail?.member?.notes || '';
    let height = selectedMemberForView?.height ? String(selectedMemberForView.height) : '';
    let weight = selectedMemberForView?.weight ? String(selectedMemberForView.weight) : '';
    let bloodGroup = selectedMemberForView?.bloodGroup ? String(selectedMemberForView.bloodGroup) : '';

    if (typeof rawNotes === 'string' && rawNotes.trim()) {
      rawNotes.split('|').map((s: string) => s.trim()).forEach((part: string) => {
        if (part.startsWith('Height:') && !height) {
          height = part.replace('Height:', '').trim();
        } else if (part.startsWith('Weight:') && !weight) {
          weight = part.replace('Weight:', '').trim();
        } else if (part.startsWith('Blood:') && !bloodGroup) {
          bloodGroup = part.replace('Blood:', '').trim();
        }
      });
    }

    const formatMetric = (val: string, defaultUnit: string) => {
      if (!val) return '-';
      return /\s*[a-zA-Z]+$/.test(val) ? val.toUpperCase() : `${val} ${defaultUnit}`;
    };

    return {
      heightDisplay: formatMetric(height, 'CM'),
      weightDisplay: formatMetric(weight, 'KG'),
      bloodDisplay: bloodGroup || '-',
    };
  }, [selectedMemberForView, memberProfileDetail]);
  const resolvedValidUntilRaw =
    activeMembershipDetail?.endDate ||
    selectedMemberForView?.expiresAt ||
    memberProfileDetail?.member?.expiresAt;
  const resolvedValidUntilText = resolvedValidUntilRaw
    ? new Date(resolvedValidUntilRaw).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';
  const resolvedStartDateRaw =
    activeMembershipDetail?.startDate ||
    selectedMemberForView?.joinedAt ||
    memberProfileDetail?.member?.joinedAt;
  const resolvedStartDateText = resolvedStartDateRaw
    ? new Date(resolvedStartDateRaw).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

  const vaultDocuments = useMemo(() => {
    const parseJsonDocs = (raw: unknown): any[] => {
      if (typeof raw !== 'string' || !raw.trim()) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const selectedDocs = (selectedMemberForView as any)?.documents;
    const selectedJsonDocs = parseJsonDocs((selectedMemberForView as any)?.documentsJson);
    const detailDocs = (memberProfileDetail as any)?.documents;
    const detailMemberDocs = (memberProfileDetail?.member as any)?.documents;
    const detailMemberJsonDocs = parseJsonDocs((memberProfileDetail?.member as any)?.documentsJson);

    const rawDocs: any[] =
      Array.isArray(selectedDocs)
        ? selectedDocs
        : selectedJsonDocs.length > 0
        ? selectedJsonDocs
        : [
            ...(Array.isArray(detailDocs) ? detailDocs : []),
            ...(Array.isArray(detailMemberDocs) ? detailMemberDocs : []),
            ...detailMemberJsonDocs,
          ];

    const findDoc = (keywords: string[], directFields: string[]) => {
      for (const field of directFields) {
        const val =
          (selectedMemberForView as any)?.[field] ??
          (memberProfileDetail?.member as any)?.[field];
        if (val) {
          return typeof val === 'string'
            ? { displayName: field, url: val }
            : val;
        }
      }
      return (
        rawDocs.find((doc) => {
          const hay = `${doc?.documentType || ''} ${doc?.type || ''} ${doc?.displayName || ''} ${doc?.name || ''}`.toLowerCase();
          return keywords.some((kw) => hay.includes(kw));
        }) || null
      );
    };

    const defs = [
      {
        key: 'aadhaar',
        title: 'Aadhaar Card',
        sublabel: 'Identity proof',
        icon: CreditCard,
        doc: findDoc(['aadhaar', 'id_proof', 'identity'], ['aadhaarUrl', 'aadhaarDoc']),
      },
      {
        key: 'residential',
        title: 'Residential Proof',
        sublabel: 'Address / ID record',
        icon: Home,
        doc: findDoc(['residential', 'address', 'utility', 'lease', 'pan', 'tax_invoice', 'tax_id'], ['residentialUrl', 'addressProofUrl', 'panUrl', 'panDoc']),
      },
      {
        key: 'health',
        title: 'Health Certificate',
        sublabel: 'Fitness clearance',
        icon: HeartPulse,
        doc: findDoc(['medical', 'health', 'fitness', 'noc'], ['medicalCertUrl', 'healthDoc', 'healthUrl']),
      },
      {
        key: 'others',
        title: 'Other Proofs',
        sublabel: 'Supporting docs',
        icon: FolderOpen,
        doc: findDoc(['other', 'student', 'corporate', 'agreement', 'liability_waiver', 'contract'], ['otherDocUrl', 'agreementUrl', 'agreementDoc']),
      },
    ];

    return defs;
  }, [memberProfileDetail, selectedMemberForView]);

  const handleOpenVaultDocument = (item: {
    key: string;
    title: string;
    sublabel: string;
    icon: any;
    doc: any;
  }) => {
    const offscreenY = Math.max(screenHeight, 800);
    setIsPdfFullscreen(false);
    setSelectedVaultDoc(item);
    vaultDocBackdropAnim.setValue(0);
    vaultDocTranslateY.setValue(offscreenY);
    setIsVaultDocModalOpen(true);
    Animated.parallel([
      Animated.timing(vaultDocBackdropAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(vaultDocTranslateY, {
        toValue: 0,
        damping: 24,
        stiffness: 240,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeVaultDocModal = () => {
    const offscreenY = Math.max(screenHeight, 800);
    Animated.parallel([
      Animated.timing(vaultDocBackdropAnim, {
        toValue: 0,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(vaultDocTranslateY, {
        toValue: offscreenY,
        duration: 260,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsPdfFullscreen(false);
      setIsVaultDocModalOpen(false);
      setSelectedVaultDoc(null);
    });
  };

  const renderVaultDocBottomSheet = () => {
    if (!selectedVaultDoc) return null;
    const isAvailable = Boolean(selectedVaultDoc.doc);
    const IconComp = selectedVaultDoc.icon;
    const docObj = selectedVaultDoc.doc;
    const uri: string | null =
      docObj?.url || docObj?.fileUrl || docObj?.secureUrl || docObj?.uri || null;
    const isHttpLink = typeof uri === 'string' && /^https?:\/\//i.test(uri);
    const isPdfPreview =
      typeof uri === 'string' &&
      (docObj?.mimeType === 'application/pdf' ||
        /\.pdf(\?.*)?$/i.test(uri) ||
        uri.startsWith('data:application/pdf'));
    const isImagePreview =
      !isPdfPreview &&
      typeof uri === 'string' &&
      (docObj?.mimeType?.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(uri) ||
        uri.startsWith('data:image/') ||
        uri.startsWith('file://'));
    const fileName =
      docObj?.displayName || docObj?.name || `${selectedVaultDoc.title}`;
    const docTypeLabel = docObj?.documentType || docObj?.type || selectedVaultDoc.sublabel;
    const fileSizeLabel =
      typeof docObj?.fileSizeBytes === 'number' && docObj.fileSizeBytes > 0
        ? `${(docObj.fileSizeBytes / 1024).toFixed(1)} KB`
        : null;
    const uploadedAtLabel = docObj?.createdAt
      ? new Date(docObj.createdAt).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : null;

    return (
      <View style={styles.movedToPastModalRoot}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: vaultDocBackdropAnim,
              backgroundColor: 'rgba(15, 23, 42, 0.58)',
            },
          ]}
        >
          <TouchableWithoutFeedback onPress={closeVaultDocModal}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        <Animated.View
          style={[
            styles.movedToPastSheet,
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
          <View style={styles.movedToPastHandleBar}>
            <View
              style={[
                styles.movedToPastHandle,
                { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
              ]}
            />
          </View>

          <TouchableOpacity
            onPress={closeVaultDocModal}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[
              styles.movedToPastCloseBtn,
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
                    : isDark
                    ? '#1E293B'
                    : '#F1F5F9',
                  borderColor: isAvailable
                    ? '#2563EB'
                    : isDark
                    ? '#334155'
                    : '#E2E8F0',
                },
              ]}
            >
              <IconComp
                size={20}
                color={isAvailable ? '#FFFFFF' : isDark ? '#94A3B8' : '#64748B'}
                strokeWidth={2.1}
              />
            </View>
            <View style={{ flex: 1, paddingRight: 34 }}>
              <Text style={[styles.movedToPastTitle, { marginBottom: 2, color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                {selectedVaultDoc.title}
              </Text>
              <Text style={[styles.vaultModalSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                {selectedMemberForView?.fullName || 'Member'} • {selectedVaultDoc.sublabel}
              </Text>
            </View>
          </View>

          {isAvailable ? (
            <>
              {isPdfPreview && uri ? (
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
                      <Text style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A', letterSpacing: 0.3 }}>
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
                        style={[
                          styles.pdfFullscreenTriggerBtn,
                          {
                            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.85)',
                            borderColor: 'rgba(255, 255, 255, 0.18)',
                          },
                        ]}
                        onPress={() =>
                          openDownloadConfirmModal({
                            uri,
                            title: selectedVaultDoc.title,
                            fileName: `${selectedMemberForView?.fullName || 'Member'}_${selectedVaultDoc.title}.pdf`,
                            kind: 'pdf',
                          })
                        }
                        activeOpacity={0.82}
                        accessibilityLabel="Download PDF"
                      >
                        <Download size={16} color="#FFFFFF" strokeWidth={2.3} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.pdfFullscreenTriggerBtn,
                          {
                            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.85)',
                            borderColor: 'rgba(255, 255, 255, 0.18)',
                          },
                        ]}
                        onPress={() => setIsPdfFullscreen(true)}
                        activeOpacity={0.82}
                        accessibilityLabel="View PDF in fullscreen"
                      >
                        <Maximize2 size={16} color="#FFFFFF" strokeWidth={2.3} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : isImagePreview && uri ? (
                <View
                  style={[
                    styles.vaultModalImageWrap,
                    {
                      position: 'relative',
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
                      style={[
                        styles.pdfFullscreenTriggerBtn,
                        {
                          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.85)',
                          borderColor: 'rgba(255, 255, 255, 0.18)',
                        },
                      ]}
                      onPress={() =>
                        openDownloadConfirmModal({
                          uri,
                          title: selectedVaultDoc.title,
                          fileName: `${selectedMemberForView?.fullName || 'Member'}_${selectedVaultDoc.title}.jpg`,
                          kind: 'image',
                        })
                      }
                      activeOpacity={0.82}
                      accessibilityLabel="Download image"
                    >
                      <Download size={16} color="#FFFFFF" strokeWidth={2.3} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.pdfFullscreenTriggerBtn,
                        {
                          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.85)',
                          borderColor: 'rgba(255, 255, 255, 0.18)',
                        },
                      ]}
                      onPress={() => setIsPdfFullscreen(true)}
                      activeOpacity={0.82}
                      accessibilityLabel="View image in fullscreen"
                    >
                      <Maximize2 size={16} color="#FFFFFF" strokeWidth={2.3} />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              <View
                style={[
                  styles.vaultModalMetaCard,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#475569' : '#CBD5E1',
                  },
                ]}
              >
                <View style={styles.vaultModalMetaRow}>
                  <Text style={[styles.vaultModalMetaLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    FILE NAME
                  </Text>
                  <Text
                    style={[styles.vaultModalMetaValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
                    numberOfLines={1}
                  >
                    {fileName}
                  </Text>
                </View>
                <View style={[styles.vaultModalMetaDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
                <View style={styles.vaultModalMetaRow}>
                  <Text style={[styles.vaultModalMetaLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    RECORD TYPE
                  </Text>
                  <Text
                    style={[styles.vaultModalMetaValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
                    numberOfLines={1}
                  >
                    {docTypeLabel}
                  </Text>
                </View>
                {(fileSizeLabel || uploadedAtLabel) && (
                  <>
                    <View style={[styles.vaultModalMetaDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
                    <View style={styles.vaultModalMetaRow}>
                      <Text style={[styles.vaultModalMetaLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        {uploadedAtLabel ? 'UPLOADED ON' : 'FILE SIZE'}
                      </Text>
                      <Text style={[styles.vaultModalMetaValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                        {uploadedAtLabel || fileSizeLabel}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              <View style={styles.setupGuideActionRow}>
                <TouchableOpacity
                  style={[
                    styles.setupGuideCancelBtn,
                    {
                      backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                      borderColor: isDark ? '#F8FAFC' : '#0F172A',
                    },
                  ]}
                  onPress={closeVaultDocModal}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.setupGuideCancelBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                    Close
                  </Text>
                </TouchableOpacity>
                {isHttpLink && uri ? (
                  <TouchableOpacity
                    style={[styles.movedToPastDoneBtn, { flex: 1, backgroundColor: '#2563EB' }]}
                    onPress={() => {
                      Linking.openURL(uri).catch(() => {});
                    }}
                    activeOpacity={0.85}
                  >
                    <Eye size={15} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={[styles.movedToPastDoneBtnText, { color: '#FFFFFF' }]}>
                      Open File
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </>
          ) : (
            <>
              <View
                style={[
                  styles.vaultModalEmptyCard,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#475569' : '#CBD5E1',
                  },
                ]}
              >
                <FileText size={22} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={1.8} />
                <Text style={[styles.vaultModalEmptyTitle, { color: isDark ? '#E2E8F0' : '#0F172A' }]}>
                  No document on file
                </Text>
                <Text style={[styles.vaultModalEmptyDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                  {selectedVaultDoc.title} has not been uploaded for this member yet. You can add it from Edit Member.
                </Text>
              </View>

              <View style={styles.setupGuideActionRow}>
                <TouchableOpacity
                  style={[
                    styles.setupGuideCancelBtn,
                    {
                      backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                      borderColor: isDark ? '#F8FAFC' : '#0F172A',
                    },
                  ]}
                  onPress={closeVaultDocModal}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.setupGuideCancelBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                    Close
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.movedToPastDoneBtn,
                    {
                      flex: 1,
                      backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                    },
                  ]}
                  onPress={() => {
                    const memberToEdit = selectedMemberForView;
                    closeVaultDocModal();
                    if (memberToEdit) {
                      openEditMemberModal(memberToEdit);
                      setIsDirectDocUpload(true);
                      setRegPage(3);
                    }
                  }}
                  activeOpacity={0.85}
                >
                  <UploadCloud size={15} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.4} />
                  <Text
                    style={[
                      styles.movedToPastDoneBtnText,
                      { color: isDark ? '#0F172A' : '#FFFFFF' },
                    ]}
                  >
                    Upload Document
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </Animated.View>

        {isAvailable && (isPdfPreview || isImagePreview) && uri && isPdfFullscreen && (
          <View
            style={[
              styles.pdfFullscreenOverlay,
              { backgroundColor: isImagePreview ? '#0B1120' : isDark ? '#0B1120' : '#FFFFFF' },
            ]}
          >
            {isPdfPreview ? (
              <DomWebView
                source={{ uri }}
                style={{
                  flex: 1,
                  marginTop: insets.top,
                  marginBottom: insets.bottom,
                  backgroundColor: isDark ? '#0B1120' : '#FFFFFF',
                }}
                bounces={false}
                showsVerticalScrollIndicator
                allowsInlineMediaPlayback
              />
            ) : (
              <ScrollView
                style={{
                  flex: 1,
                  marginTop: insets.top,
                  marginBottom: insets.bottom,
                }}
                contentContainerStyle={{
                  flexGrow: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                maximumZoomScale={5}
                minimumZoomScale={1}
                bouncesZoom
                centerContent
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
              >
                <Image
                  source={{ uri }}
                  style={{
                    width: screenWidth,
                    height: screenHeight - insets.top - insets.bottom,
                  }}
                  resizeMode="contain"
                />
              </ScrollView>
            )}
            <TouchableOpacity
              style={[
                styles.pdfFullscreenCloseBtn,
                {
                  top: Math.max(insets.top + 12, 20),
                  backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(15, 23, 42, 0.85)',
                  borderColor: 'rgba(255, 255, 255, 0.22)',
                },
              ]}
              onPress={() => setIsPdfFullscreen(false)}
              activeOpacity={0.82}
              accessibilityLabel="Close fullscreen document"
            >
              <X size={18} color="#FFFFFF" strokeWidth={2.6} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const handlePhoneCall = (phoneNumber?: string) => {
    if (!phoneNumber) return;
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {});
  };

  const handleSendEmail = (email?: string | null, name?: string) => {
    if (!email) return;
    const url = `mailto:${email}?subject=${encodeURIComponent(`Greetings from ${gymDisplayName}`)}&body=${encodeURIComponent(`Hello ${name || 'Member'},\n\n`)}`;
    Linking.openURL(url).catch(() => {});
  };

  const handleWhatsApp = (phoneNumber?: string) => {
    if (!phoneNumber) return;
    let digits = phoneNumber.replace(/[^0-9]/g, '');
    if (digits.startsWith('0') && digits.length === 11) {
      digits = digits.slice(1);
    }
    if (digits.length === 10) {
      digits = `91${digits}`;
    }
    const url = `whatsapp://send?phone=${digits}`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://wa.me/${digits}`).catch(() => {});
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return { bg: '#DCFCE7', text: '#166534', border: '#BBF7D0' };
      case 'EXPIRED':
        return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
      case 'FROZEN':
        return { bg: '#E0F2FE', text: '#075985', border: '#BAE6FD' };
      default:
        return { bg: '#F1F5F9', text: '#475569', border: '#E2E8F0' };
    }
  };

const renderRegistrationFormSheet = () => (
    <View style={styles.modalRoot} pointerEvents="box-none">
          {/* Smooth Fade-Only Dim Backdrop */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: addModalBackdropAnim,
                backgroundColor: 'rgba(0, 0, 0, 0.42)',
              },
            ]}
          >
            <TouchableWithoutFeedback onPress={closeAddMemberModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          {/* Bottom Sheet Card sliding up from bottom with Tall Height & Full Form */}
          <Animated.View
            style={[
              styles.registrationSheetContainer,
              {
                transform: [{ translateY: addModalSheetTranslateY }],
              },
            ]}
            pointerEvents="box-none"
          >
            <TouchableWithoutFeedback>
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

                {/* Modal Header (Matching Desktop Top Bar for each page) */}
                <View style={[styles.modalHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9', marginBottom: 12 }]}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.registrationKickerText}>
                      {memberFormMode === 'edit'
                        ? 'MODIFY REGISTRATION'
                        : regPage === 1 && 'NEW REGISTRATION'}
                      {regPage === 2 && 'IDENTITY CAPTURE'}
                      {regPage === 3 && 'DOCUMENT UPLOAD'}
                      {regPage === 4 && 'PLAN SELECTION'}
                      {regPage === 5 && 'PAYMENT SETTLEMENT'}
                    </Text>
                    <Text style={[styles.modalTitle, styles.registrationHeaderTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                      {memberFormMode === 'edit' && regPage === 1
                        ? 'Edit Member Details'
                        : regPage === 1 && 'Add New Member'}
                      {regPage === 2 && 'Capture Member Photo'}
                      {regPage === 3 && 'Upload Member Documents'}
                      {regPage === 4 && 'Membership Planning'}
                      {regPage === 5 && 'Bill Summary & Pay'}
                    </Text>
                    <Text style={[styles.modalSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                      {memberFormMode === 'edit' && regPage === 1
                        ? 'Update profile details, contact information and biometrics.'
                        : regPage === 1 && 'Start a clean new profile with key member info in one focused flow.'}
                      {regPage === 2 && 'Upload a clear profile photo for identification & membership card.'}
                      {regPage === 3 && 'Add supporting documents to complete the member profile.'}
                      {regPage === 4 && 'Select a membership plan and payment schedule for the new member.'}
                      {regPage === 5 && 'Review itemization, select payment mode, and activate member.'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeAddMemberModal}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={[
                      styles.modalCloseSquare,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                {/* Form Error Banner if any */}
                {formError && (
                  <View style={styles.formErrorBanner}>
                    <AlertCircle size={14} color="#EF4444" strokeWidth={2.2} />
                    <Text style={styles.formErrorBannerText}>{formError}</Text>
                  </View>
                )}

                {/* Scrollable Registration Form Content */}
                <ScrollView
                  ref={registrationScrollRef}
                  style={styles.registrationScrollView}
                  contentContainerStyle={styles.registrationScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  scrollEventThrottle={16}
                  decelerationRate="normal"
                  bounces={true}
                  nestedScrollEnabled={true}
                  overScrollMode="always"
                >
                  {/* PAGE 1: Personal Details, Demographics & Metrics */}
                  {regPage === 1 && (
                    <>
                      {/* Section 1: Primary Identity & Contact */}
                      <View style={styles.formSectionBox}>
                        <Animated.View
                          style={[
                            styles.formField,
                            missingFieldErrors.fullName && {
                              transform: [{ translateX: shakeAnim }],
                            },
                          ]}
                        >
                          <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                            Full Name <Text style={{ color: '#EF4444' }}>*</Text>
                          </Text>
                          <TextInput
                            style={[
                              styles.formInput,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: missingFieldErrors.fullName
                                  ? '#EF4444'
                                  : isDark ? '#334155' : '#E2E8F0',
                                borderWidth: missingFieldErrors.fullName ? 1.5 : 1,
                                color: isDark ? '#FFFFFF' : '#0F172A',
                              },
                            ]}
                            placeholder="Enter member name"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            value={formFullName}
                            onChangeText={(txt) => {
                              setFormFullName(txt);
                              if (missingFieldErrors.fullName) {
                                setMissingFieldErrors((prev) => ({ ...prev, fullName: false }));
                              }
                            }}
                            autoCapitalize="words"
                          />
                        </Animated.View>

                        <View style={styles.formRowTwoCol}>
                          <Animated.View
                            style={[
                              styles.formField,
                              { flex: 1 },
                              missingFieldErrors.contactNumber && {
                                transform: [{ translateX: shakeAnim }],
                              },
                            ]}
                          >
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              Contact Number <Text style={{ color: '#EF4444' }}>*</Text>
                            </Text>
                            <TextInput
                              style={[
                                styles.formInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: missingFieldErrors.contactNumber
                                    ? '#EF4444'
                                    : isDark ? '#334155' : '#E2E8F0',
                                  borderWidth: missingFieldErrors.contactNumber ? 1.5 : 1,
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="Primary phone"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              value={formContactNumber}
                              onChangeText={(txt) => {
                                setFormContactNumber(txt);
                                if (missingFieldErrors.contactNumber) {
                                  setMissingFieldErrors((prev) => ({ ...prev, contactNumber: false }));
                                }
                              }}
                              keyboardType="phone-pad"
                            />
                          </Animated.View>

                          <Animated.View
                            style={[
                              styles.formField,
                              { flex: 1 },
                              missingFieldErrors.whatsAppNumber && {
                                transform: [{ translateX: shakeAnim }],
                              },
                            ]}
                          >
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              WhatsApp Number <Text style={{ color: '#EF4444' }}>*</Text>
                            </Text>
                            <TextInput
                              style={[
                                styles.formInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: missingFieldErrors.whatsAppNumber
                                    ? '#EF4444'
                                    : isDark ? '#334155' : '#E2E8F0',
                                  borderWidth: missingFieldErrors.whatsAppNumber ? 1.5 : 1,
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="WhatsApp phone"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              value={formWhatsAppNumber}
                              onChangeText={(txt) => {
                                setFormWhatsAppNumber(txt);
                                if (missingFieldErrors.whatsAppNumber) {
                                  setMissingFieldErrors((prev) => ({ ...prev, whatsAppNumber: false }));
                                }
                              }}
                              keyboardType="phone-pad"
                            />
                          </Animated.View>
                        </View>

                        <View style={styles.formRowTwoCol}>
                          <View style={[styles.formField, { flex: 1.2 }]}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              Email Address
                            </Text>
                            <TextInput
                              style={[
                                styles.formInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="Email address"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              value={formEmail}
                              onChangeText={setFormEmail}
                              keyboardType="email-address"
                              autoCapitalize="none"
                            />
                          </View>

                          <View style={[styles.formField, { flex: 0.8 }]}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              Date of Birth
                            </Text>
                            <TextInput
                              style={[
                                styles.formInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="YYYY-MM-DD"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              value={formDob}
                              onChangeText={handleDobChange}
                              keyboardType="numeric"
                              maxLength={10}
                            />
                          </View>
                        </View>

                        {/* Gender Segmented Picker */}
                        <View style={styles.formField}>
                          <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                            Gender <Text style={{ color: '#EF4444' }}>*</Text>
                          </Text>
                          <View style={styles.genderTabsRow}>
                            {(['Male', 'Female', 'Other'] as const).map((g) => (
                              <TouchableOpacity
                                key={g}
                                style={[
                                  styles.genderTabBtn,
                                  formGender === g
                                    ? { backgroundColor: '#0F172A', borderColor: '#0F172A' }
                                    : {
                                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                        borderColor: isDark ? '#334155' : '#E2E8F0',
                                      },
                                ]}
                                onPress={() => setFormGender(g)}
                                activeOpacity={0.8}
                              >
                                <Text
                                  style={[
                                    styles.genderTabText,
                                    { color: formGender === g ? '#FFFFFF' : isDark ? '#94A3B8' : '#64748B' },
                                  ]}
                                >
                                  {g}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      </View>

                      {/* Section 2: Physical & Health Metrics */}
                      <View style={styles.formSectionBox}>
                        <View style={styles.formRowThreeCol}>
                          {/* Height with unit toggle */}
                          <View style={[styles.formField, { flex: 1 }]}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              Height ({formHeightUnit})
                            </Text>
                            <View
                              style={[
                                styles.metricInputContainer,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <TextInput
                                style={[
                                  styles.metricInputField,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                                placeholder={formHeightUnit === 'cm' ? '175' : '5.9'}
                                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                value={formHeight}
                                onChangeText={setFormHeight}
                                keyboardType="numeric"
                              />
                              <TouchableOpacity
                                style={styles.metricUnitTouchArea}
                                onPress={() => setFormHeightUnit(formHeightUnit === 'cm' ? 'ft' : 'cm')}
                                activeOpacity={0.8}
                              >
                                <Text style={styles.metricUnitBadgeText}>{formHeightUnit}</Text>
                              </TouchableOpacity>
                            </View>
                          </View>

                          {/* Weight with unit toggle */}
                          <View style={[styles.formField, { flex: 1 }]}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              Weight ({formWeightUnit})
                            </Text>
                            <View
                              style={[
                                styles.metricInputContainer,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <TextInput
                                style={[
                                  styles.metricInputField,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                                placeholder={formWeightUnit === 'kg' ? '70' : '154'}
                                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                value={formWeight}
                                onChangeText={setFormWeight}
                                keyboardType="numeric"
                              />
                              <TouchableOpacity
                                style={styles.metricUnitTouchArea}
                                onPress={() => setFormWeightUnit(formWeightUnit === 'kg' ? 'lbs' : 'kg')}
                                activeOpacity={0.8}
                              >
                                <Text style={styles.metricUnitBadgeText}>{formWeightUnit}</Text>
                              </TouchableOpacity>
                            </View>
                          </View>

                          {/* Blood Group */}
                          <View style={[styles.formField, { flex: 1 }]}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                              Blood Group
                            </Text>
                            <TextInput
                              style={[
                                styles.formInput,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                },
                              ]}
                              placeholder="e.g. O+"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                              value={formBloodGroup}
                              onChangeText={setFormBloodGroup}
                              autoCapitalize="characters"
                            />
                          </View>
                        </View>
                      </View>

                      {/* Section 3: Residential Address */}
                      <View style={styles.formSectionBox}>
                        <Animated.View
                          style={[
                            styles.formField,
                            missingFieldErrors.address && {
                              transform: [{ translateX: shakeAnim }],
                            },
                          ]}
                        >
                          <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                            Residential Address
                          </Text>
                          <TextInput
                            style={[
                              styles.formInput,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: missingFieldErrors.address
                                  ? '#EF4444'
                                  : isDark ? '#334155' : '#E2E8F0',
                                borderWidth: missingFieldErrors.address ? 1.5 : 1,
                                color: isDark ? '#FFFFFF' : '#0F172A',
                                height: 60,
                                paddingTop: 8,
                              },
                            ]}
                            placeholder="Complete residential address"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            value={formAddress}
                            onChangeText={(txt) => {
                              setFormAddress(txt);
                              if (missingFieldErrors.address) {
                                setMissingFieldErrors((prev) => ({ ...prev, address: false }));
                              }
                            }}
                            multiline
                          />
                        </Animated.View>
                      </View>

                      {/* Section 4: WhatsApp Consent Toggle (Integrated Desktop Card Footer) */}
                      <TouchableOpacity
                        style={[
                          styles.consentToggleRow,
                          { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' },
                        ]}
                        onPress={() => setFormWhatsAppConsent(!formWhatsAppConsent)}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.consentCheckbox,
                            formWhatsAppConsent && { backgroundColor: '#10B981', borderColor: '#10B981' },
                          ]}
                        >
                          {formWhatsAppConsent && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                        </View>
                        <Image
                          source={require('../../assets/whatsapp-logo.png')}
                          style={{ width: 16, height: 16, marginLeft: 8 }}
                          resizeMode="contain"
                        />
                        <Text style={[styles.consentHeadlineText, { color: isDark ? '#F8FAFC' : '#0F172A', flex: 1, marginLeft: 8 }]}>
                          WhatsApp notifications & updates
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {/* PAGE 2: Capture Member Photo */}
                  {regPage === 2 && (
                    <View style={{ flex: 1, paddingBottom: 40 }}>
                      {isLiveCameraActive ? (
                        /* In-Modal Real Device Camera Screen */
                        <View style={styles.cameraLiveContainer}>
                          <View style={styles.cameraViewfinderScreen}>
                            {/* Real Native Device Camera View */}
                            <CameraView
                              ref={liveCameraRef}
                              facing={cameraFacing}
                              enableTorch={cameraFlash}
                              style={styles.cameraLiveFeed}
                            />

                            {/* Camera HUD Header Overlay */}
                            <View style={styles.cameraHudHeader}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <View style={styles.cameraLiveDot} />
                                <Text style={styles.cameraLiveStatusText}>
                                  {cameraFacing === 'front' ? 'FRONT CAMERA' : 'REAR CAMERA'}
                                </Text>
                              </View>

                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <TouchableOpacity
                                  style={[styles.cameraHudIconBtn, cameraFlash && { backgroundColor: '#F59E0B' }]}
                                  onPress={() => setCameraFlash(!cameraFlash)}
                                  activeOpacity={0.7}
                                >
                                  {cameraFlash ? (
                                    <Zap size={15} color="#000000" strokeWidth={2.4} />
                                  ) : (
                                    <ZapOff size={15} color="#FFFFFF" strokeWidth={2.2} />
                                  )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={styles.cameraHudIconBtn}
                                  onPress={() => setCameraFacing(cameraFacing === 'front' ? 'back' : 'front')}
                                  activeOpacity={0.7}
                                >
                                  <RefreshCw size={15} color="#FFFFFF" strokeWidth={2.2} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={[styles.cameraHudIconBtn, { backgroundColor: 'rgba(239, 68, 68, 0.8)' }]}
                                  onPress={() => setIsLiveCameraActive(false)}
                                  activeOpacity={0.7}
                                >
                                  <X size={15} color="#FFFFFF" strokeWidth={2.5} />
                                </TouchableOpacity>
                              </View>
                            </View>

                            {/* Precision Portrait Framing Guides */}
                            <View style={styles.cameraReticleContainer} pointerEvents="none">
                              <View style={styles.reticleCornerTL} />
                              <View style={styles.reticleCornerTR} />
                              <View style={styles.reticleCornerBL} />
                              <View style={styles.reticleCornerBR} />
                              <View style={styles.portraitOvalGuideline} />
                            </View>

                            {/* Camera Shutter & Controls Bottom Bar */}
                            <View style={styles.cameraHudFooter}>
                              <TouchableOpacity
                                style={styles.cameraShutterOuterRing}
                                onPress={async () => {
                                  try {
                                    if (liveCameraRef.current) {
                                      const photo = await liveCameraRef.current.takePictureAsync({
                                        quality: 0.65,
                                        base64: true,
                                      });
                                      if (photo?.base64) {
                                        setFormProfilePhoto(`data:image/jpeg;base64,${photo.base64}`);
                                      } else if (photo?.uri) {
                                        setFormProfilePhoto(photo.uri);
                                      }
                                    }
                                  } catch (err: any) {
                                    Alert.alert('Capture Failed', err?.message || 'Could not take picture.');
                                  } finally {
                                    setIsLiveCameraActive(false);
                                  }
                                }}
                                activeOpacity={0.8}
                              >
                                <View style={styles.cameraShutterInnerCircle} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        </View>
                      ) : (
                        /* Clean, Professional Member Photo Studio */
                        <View style={{ gap: 16 }}>
                          {/* Main Profile Canvas Box */}
                          <View
                            style={[
                              styles.proPhotoCard,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            {/* Portrait Avatar Circle */}
                            <TouchableOpacity
                              style={[
                                styles.proAvatarCircle,
                                {
                                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                  borderColor: formProfilePhoto
                                    ? '#10B981'
                                    : isDark
                                    ? '#475569'
                                    : '#CBD5E1',
                                },
                              ]}
                              onPress={() => {
                                requestCustomPermission('camera', () => {
                                  setIsLiveCameraActive(true);
                                });
                              }}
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

                              {/* Subtle Corner Badge */}
                              <View
                                style={[
                                  styles.proAvatarBadge,
                                  {
                                    backgroundColor: formProfilePhoto
                                      ? '#10B981'
                                      : isDark
                                      ? '#334155'
                                      : '#64748B',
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

                            {/* Minimal Clean Typography */}
                            <View style={{ alignItems: 'center', marginTop: 12, gap: 3 }}>
                              <Text
                                style={[
                                  styles.proTitle,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                {formProfilePhoto ? 'Profile Photo Added' : 'Member Profile Photo'}
                              </Text>
                              <Text
                                style={[
                                  styles.proSubtitle,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                {formProfilePhoto
                                  ? 'This photo will appear on member records and digital check-in.'
                                  : 'Capture using device camera or choose from your photo library.'}
                              </Text>
                            </View>

                            {/* Action Buttons: Clean & Properly Aligned */}
                            <View style={{ width: '100%', gap: 10, marginTop: 18 }}>
                              <View style={[styles.proActionRow, { marginTop: 0 }]}>
                                <TouchableOpacity
                                  style={[styles.proPrimaryBtn, { backgroundColor: '#EA580C', paddingHorizontal: 12 }]}
                                  onPress={() => {
                                    requestCustomPermission('camera', () => {
                                      setIsLiveCameraActive(true);
                                    });
                                  }}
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
                                      paddingHorizontal: 12,
                                    },
                                  ]}
                                  onPress={async () => {
                                    const pickProfileImage = async () => {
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
                                          if (asset.base64) {
                                            setFormProfilePhoto(`data:image/jpeg;base64,${asset.base64}`);
                                          } else if (asset.uri) {
                                            setFormProfilePhoto(asset.uri);
                                          }
                                        }
                                      } catch (e: any) {
                                        Alert.alert(
                                          'Gallery Error',
                                          e?.message || 'Could not select photo'
                                        );
                                      }
                                    };
                                    if (Platform.OS === 'ios') {
                                      await pickProfileImage();
                                    } else {
                                      requestCustomPermission('gallery', pickProfileImage);
                                    }
                                  }}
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
                                    Choose File
                                  </Text>
                                </TouchableOpacity>
                              </View>

                              {formProfilePhoto && (
                                <TouchableOpacity
                                  style={[
                                    styles.proDeletePhotoFullBtn,
                                    {
                                      backgroundColor: '#DC2626',
                                      borderColor: '#DC2626',
                                    },
                                  ]}
                                  onPress={() => setFormProfilePhoto(null)}
                                  activeOpacity={0.82}
                                >
                                  <Trash2 size={15} color="#FFFFFF" strokeWidth={2.2} />
                                  <Text style={[styles.proDeletePhotoFullText, { color: '#FFFFFF' }]}>
                                    Delete Photo
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>

                          {/* Security & Non-Custodial Data Policy - FAQs */}
                          <View style={{ marginTop: 6, gap: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                              <ShieldCheck size={14} color="#EA580C" strokeWidth={2.4} />
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '800',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                  letterSpacing: 0.2,
                                  textTransform: 'uppercase',
                                }}
                              >
                                Security & Non-Custodial Data Policy
                              </Text>
                            </View>

                            {/* FAQ Item 1: How to click member photo */}
                            <View
                              style={[
                                styles.faqAccordionCard,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <TouchableOpacity
                                style={styles.faqHeaderBtn}
                                onPress={() =>
                                  setExpandedFaqId(expandedFaqId === 'how_to_click' ? null : 'how_to_click')
                                }
                                activeOpacity={0.7}
                              >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                  <Camera size={14} color="#EA580C" strokeWidth={2.2} />
                                  <Text
                                    style={[
                                      styles.faqQuestionText,
                                      { color: isDark ? '#FFFFFF' : '#0F172A' },
                                    ]}
                                  >
                                    How to capture an optimal photo?
                                  </Text>
                                </View>
                                <ChevronDown
                                  size={15}
                                  color={isDark ? '#94A3B8' : '#64748B'}
                                  style={{
                                    transform: [{ rotate: expandedFaqId === 'how_to_click' ? '180deg' : '0deg' }],
                                  }}
                                />
                              </TouchableOpacity>
                              {expandedFaqId === 'how_to_click' && (
                                <View style={styles.faqAnswerBody}>
                                  <Text
                                    style={[
                                      styles.faqAnswerText,
                                      { color: isDark ? '#94A3B8' : '#64748B' },
                                    ]}
                                  >
                                    Align the member's face directly facing the camera with neutral lighting. Avoid dark backlights or heavy caps/sunglasses so facial attributes are clearly recognizable on the member directory and biometric turnstiles.
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* FAQ Item 2: How will photos be used */}
                            <View
                              style={[
                                styles.faqAccordionCard,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <TouchableOpacity
                                style={styles.faqHeaderBtn}
                                onPress={() =>
                                  setExpandedFaqId(expandedFaqId === 'photo_usage' ? null : 'photo_usage')
                                }
                                activeOpacity={0.7}
                              >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                  <UserCheck size={14} color="#EA580C" strokeWidth={2.2} />
                                  <Text
                                    style={[
                                      styles.faqQuestionText,
                                      { color: isDark ? '#FFFFFF' : '#0F172A' },
                                    ]}
                                  >
                                    How will this photo be used?
                                  </Text>
                                </View>
                                <ChevronDown
                                  size={15}
                                  color={isDark ? '#94A3B8' : '#64748B'}
                                  style={{
                                    transform: [{ rotate: expandedFaqId === 'photo_usage' ? '180deg' : '0deg' }],
                                  }}
                                />
                              </TouchableOpacity>
                              {expandedFaqId === 'photo_usage' && (
                                <View style={styles.faqAnswerBody}>
                                  <Text
                                    style={[
                                      styles.faqAnswerText,
                                      { color: isDark ? '#94A3B8' : '#64748B' },
                                    ]}
                                  >
                                    The portrait is strictly used for gym check-in verification, physical membership card printing, and member profile verification in your gym staff directory.
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* FAQ Item 3: Non-Custodial Data Policy */}
                            <View
                              style={[
                                styles.faqAccordionCard,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <TouchableOpacity
                                style={styles.faqHeaderBtn}
                                onPress={() =>
                                  setExpandedFaqId(expandedFaqId === 'data_security' ? null : 'data_security')
                                }
                                activeOpacity={0.7}
                              >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                  <ShieldCheck size={14} color="#EA580C" strokeWidth={2.2} />
                                  <Text
                                    style={[
                                      styles.faqQuestionText,
                                      { color: isDark ? '#FFFFFF' : '#0F172A' },
                                    ]}
                                  >
                                    Non-Custodial Data Policy & privacy?
                                  </Text>
                                </View>
                                <ChevronDown
                                  size={15}
                                  color={isDark ? '#94A3B8' : '#64748B'}
                                  style={{
                                    transform: [{ rotate: expandedFaqId === 'data_security' ? '180deg' : '0deg' }],
                                  }}
                                />
                              </TouchableOpacity>
                              {expandedFaqId === 'data_security' && (
                                <View style={styles.faqAnswerBody}>
                                  <Text
                                    style={[
                                      styles.faqAnswerText,
                                      { color: isDark ? '#94A3B8' : '#64748B' },
                                    ]}
                                  >
                                    GymDeck follows an air-gapped non-custodial storage policy. Member photos and credentials are encrypted on your local SQLite storage and are never sold, centralized, or harvested by third parties.
                                  </Text>
                                </View>
                              )}
                            </View>
                          </View>
                        </View>
                      )}
                    </View>
                  )}

                  {/* PAGE 3: Upload Member Documents */}
                  {regPage === 3 && (
                    <View style={{ flex: 1, paddingBottom: 40, gap: 14 }}>
                      {/* 2x2 Grid of Professional Monochrome / Corporate Surface Cards */}
                      <View style={styles.docCardsGrid}>
                        <View style={styles.docCardsRow}>
                          {renderDocUploadCard({
                            slot: 'aadhaar',
                            title: 'Aadhaar Card',
                            subtitle: 'National ID · Front & Back',
                            required: true,
                            icon: CreditCard,
                            uploadLabel: 'Upload Document',
                            isPrimaryEmpty: true,
                          })}
                          {renderDocUploadCard({
                            slot: 'residential',
                            title: 'Residential Proof',
                            subtitle: 'Utility Bill · Rent Lease',
                            icon: Home,
                            uploadLabel: 'Upload File',
                          })}
                        </View>

                        <View style={styles.docCardsRow}>
                          {renderDocUploadCard({
                            slot: 'health',
                            title: 'Health Certificate',
                            subtitle: 'Medical Clearance · NOC',
                            icon: HeartPulse,
                            uploadLabel: 'Upload File',
                          })}
                          {renderDocUploadCard({
                            slot: 'others',
                            title: 'Other Proofs',
                            subtitle: 'Student ID · Corporate Pass',
                            icon: FolderOpen,
                            uploadLabel: 'Upload File',
                          })}
                        </View>
                      </View>

                      {/* Document Compliance & Non-Custodial Storage FAQs */}
                      <View style={{ marginTop: 8, gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <ShieldCheck size={14} color="#EA580C" strokeWidth={2.4} />
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '800',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                              letterSpacing: 0.2,
                              textTransform: 'uppercase',
                            }}
                          >
                            Document Verification & Privacy FAQs
                          </Text>
                        </View>

                        {/* Doc FAQ 1: Which documents are mandatory */}
                        <View
                          style={[
                            styles.faqAccordionCard,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.faqHeaderBtn}
                            onPress={() =>
                              setExpandedFaqId(expandedFaqId === 'doc_mandatory' ? null : 'doc_mandatory')
                            }
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <CreditCard size={14} color="#EA580C" strokeWidth={2.2} />
                              <Text
                                style={[
                                  styles.faqQuestionText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                Which documents are mandatory for registration?
                              </Text>
                            </View>
                            <ChevronDown
                              size={15}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              style={{
                                transform: [{ rotate: expandedFaqId === 'doc_mandatory' ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>
                          {expandedFaqId === 'doc_mandatory' && (
                            <View style={styles.faqAnswerBody}>
                              <Text
                                style={[
                                  styles.faqAnswerText,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                Only the government-issued identity proof (Aadhaar Card) is required to legally verify member age and KYC. Residential proofs and Health Certificates are recommended optional documents for emergency and liability records.
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Doc FAQ 2: Accepted formats & file size */}
                        <View
                          style={[
                            styles.faqAccordionCard,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.faqHeaderBtn}
                            onPress={() =>
                              setExpandedFaqId(expandedFaqId === 'doc_formats' ? null : 'doc_formats')
                            }
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <UploadCloud size={14} color="#EA580C" strokeWidth={2.2} />
                              <Text
                                style={[
                                  styles.faqQuestionText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                What file formats and sizes are supported?
                              </Text>
                            </View>
                            <ChevronDown
                              size={15}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              style={{
                                transform: [{ rotate: expandedFaqId === 'doc_formats' ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>
                          {expandedFaqId === 'doc_formats' && (
                            <View style={styles.faqAnswerBody}>
                              <Text
                                style={[
                                  styles.faqAnswerText,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                JPG, PNG, and PDF formats up to 10MB per file are supported. Photos taken directly with your camera or chosen from your gallery are automatically optimized for local storage.
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Doc FAQ 3: How documents are stored and encrypted */}
                        <View
                          style={[
                            styles.faqAccordionCard,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.faqHeaderBtn}
                            onPress={() =>
                              setExpandedFaqId(expandedFaqId === 'doc_encryption' ? null : 'doc_encryption')
                            }
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <ShieldCheck size={14} color="#EA580C" strokeWidth={2.2} />
                              <Text
                                style={[
                                  styles.faqQuestionText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                How are member documents protected?
                              </Text>
                            </View>
                            <ChevronDown
                              size={15}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              style={{
                                transform: [{ rotate: expandedFaqId === 'doc_encryption' ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>
                          {expandedFaqId === 'doc_encryption' && (
                            <View style={styles.faqAnswerBody}>
                              <Text
                                style={[
                                  styles.faqAnswerText,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                All attached identification files are saved in your local sandboxed app container and encrypted in GymDeck's local SQLite database. They are never transmitted to unauthorized cloud aggregators.
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  )}

                  {/* PAGE 4: Membership Planning (Plan Selection + Joining Fee + GST + Add-ons) */}
                  {regPage === 4 && (
                    <View style={{ flex: 1, paddingBottom: 50, gap: 14 }}>
                      {/* Section 1: Membership Plan Selection */}
                      <Animated.View
                        style={[
                          {
                            gap: 8,
                            padding: 4,
                            borderRadius: 14,
                            borderWidth: missingFieldErrors.membershipPlan ? 1.5 : 0,
                            borderColor: missingFieldErrors.membershipPlan ? '#EF4444' : 'transparent',
                          },
                          missingFieldErrors.membershipPlan && {
                            transform: [{ translateX: shakeAnim }],
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <CreditCard size={14} color="#EA580C" strokeWidth={2.4} />
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '800',
                              color: missingFieldErrors.membershipPlan ? '#EF4444' : (isDark ? '#FFFFFF' : '#0F172A'),
                              letterSpacing: 0.2,
                              textTransform: 'uppercase',
                            }}
                          >
                            Available Membership Packages
                          </Text>
                        </View>

                        {/* Plan Cards Rendering: Square Cards Side-by-Side / 2-per-page Scroll */}
                        {(() => {
                          const renderPlanSquareCard = (p: any, cardWidth?: number) => {
                            const isPlanSelected = formSelectedPlanId === p.id;
                            let category = 'General';
                            let planJoiningFee = 0;
                            let audience = 'All';
                            let goal = 'Fitness';
                            let durationLabel = `${p.durationDays}D`;

                            if (p.durationDays === 30) durationLabel = '1 Month';
                            else if (p.durationDays === 90) durationLabel = '3 Months';
                            else if (p.durationDays === 180) durationLabel = '6 Months';
                            else if (p.durationDays === 365) durationLabel = '1 Year';

                            const desc = (p as any).description || '';
                            if (desc.includes('||')) {
                              const parts = desc.split('||');
                              category = parts[0] || 'General';
                              planJoiningFee = parseFloat(parts[1]) || 0;
                              audience = parts[2] || 'All';
                              goal = parts[3] || 'Fitness';
                              if (parts.length >= 8 && parts[7]) {
                                durationLabel = parts[7];
                              }
                            }

                            return (
                                <TouchableOpacity
                                key={p.id}
                                style={[
                                  styles.planSquareCard,
                                  cardWidth ? { width: cardWidth } : { flex: 1 },
                                  {
                                    backgroundColor: isPlanSelected
                                      ? '#059669'
                                      : (isDark ? '#1E293B' : '#FFFFFF'),
                                    borderColor: isPlanSelected
                                      ? '#047857'
                                      : (isDark ? '#334155' : '#E2E8F0'),
                                    shadowColor: isPlanSelected ? '#059669' : '#000000',
                                    shadowOffset: { width: 0, height: isPlanSelected ? 4 : 1 },
                                    shadowOpacity: isPlanSelected ? 0.24 : 0.04,
                                    shadowRadius: isPlanSelected ? 8 : 3,
                                    elevation: isPlanSelected ? 4 : 1,
                                  },
                                ]}
                                onPress={() => {
                                  setFormSelectedPlanId(isPlanSelected ? undefined : p.id);
                                  if (missingFieldErrors.membershipPlan) {
                                    setMissingFieldErrors((prev) => ({ ...prev, membershipPlan: false }));
                                  }
                                  if (!isPlanSelected && planJoiningFee > 0 && formJoiningFee === 0) {
                                    setFormJoiningFee(planJoiningFee);
                                  }
                                }}
                                activeOpacity={0.85}
                              >
                                {/* Top Header: Clean Filled Icon + Radio Indicator */}
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <CreditCard
                                    size={19}
                                    color={isPlanSelected ? '#FFFFFF' : (isDark ? '#94A3B8' : '#334155')}
                                    strokeWidth={2.2}
                                  />

                                  <View
                                    style={[
                                      styles.planSquareRadio,
                                      isPlanSelected && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
                                    ]}
                                  >
                                    {isPlanSelected && <Check size={10} color="#059669" strokeWidth={3.5} />}
                                  </View>
                                </View>

                                {/* Middle Content: Plan Name & Tags */}
                                <View style={{ marginTop: 8 }}>
                                  <Text
                                    style={{
                                      fontSize: 13.5,
                                      fontWeight: '800',
                                      color: isPlanSelected ? '#FFFFFF' : (isDark ? '#FFFFFF' : '#0F172A'),
                                      letterSpacing: -0.2,
                                    }}
                                    numberOfLines={1}
                                  >
                                    {p.planName}
                                  </Text>
                                  <Text
                                    style={{
                                      fontSize: 10,
                                      fontWeight: '600',
                                      color: isPlanSelected ? 'rgba(255, 255, 255, 0.85)' : (isDark ? '#94A3B8' : '#64748B'),
                                      marginTop: 2,
                                    }}
                                    numberOfLines={1}
                                  >
                                    {category} · {durationLabel}
                                  </Text>
                                </View>

                                {/* Bottom Pricing & Action Status */}
                                <View style={{ marginTop: 'auto', paddingTop: 8 }}>
                                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
                                    <Text
                                      style={{
                                        fontSize: 16,
                                        fontWeight: '900',
                                        color: isPlanSelected ? '#FFFFFF' : (isDark ? '#FFFFFF' : '#0F172A'),
                                        letterSpacing: -0.3,
                                      }}
                                    >
                                      ₹{Number(p.price).toLocaleString('en-IN')}
                                    </Text>
                                    <Text
                                      style={{
                                        fontSize: 9.5,
                                        fontWeight: '600',
                                        color: isPlanSelected ? 'rgba(255, 255, 255, 0.82)' : (isDark ? '#94A3B8' : '#64748B'),
                                      }}
                                    >
                                      /{p.durationDays}d
                                    </Text>
                                  </View>

                                  <View
                                    style={[
                                      styles.planSquareActionBtn,
                                      {
                                        backgroundColor: isPlanSelected
                                          ? 'rgba(255, 255, 255, 0.18)'
                                          : '#0F172A',
                                        borderColor: isPlanSelected
                                          ? 'rgba(255, 255, 255, 0.34)'
                                          : (isDark ? '#334155' : '#0F172A'),
                                        marginTop: 6,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.planSquareActionText,
                                        { color: '#FFFFFF' },
                                      ]}
                                    >
                                      {isPlanSelected ? 'Selected' : 'Select'}
                                    </Text>
                                  </View>
                                </View>
                              </TouchableOpacity>
                            );
                          };

                          const renderCreatePlanDottedCard = (cardWidth?: number) => (
                            <TouchableOpacity
                              key="add-new-plan-card"
                              style={[
                                styles.planDottedCard,
                                cardWidth ? { width: cardWidth } : { flex: 1 },
                                {
                                  backgroundColor: isDark ? 'rgba(30, 41, 59, 0.4)' : 'rgba(248, 250, 252, 0.8)',
                                  borderColor: isDark ? '#475569' : '#CBD5E1',
                                },
                              ]}
                              onPress={openCreatePlanModal}
                              activeOpacity={0.75}
                            >
                              <Plus size={22} color="#EA580C" strokeWidth={2.6} />
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '800',
                                  color: isDark ? '#FFFFFF' : '#0F172A',
                                  marginTop: 8,
                                  textAlign: 'center',
                                }}
                              >
                                Create New Plan
                              </Text>
                              <Text
                                style={{
                                  fontSize: 9.5,
                                  fontWeight: '500',
                                  color: isDark ? '#94A3B8' : '#64748B',
                                  textAlign: 'center',
                                  marginTop: 2,
                                  paddingHorizontal: 4,
                                }}
                              >
                                Configure custom terms & fees
                              </Text>
                            </TouchableOpacity>
                          );

                          // Case A: 0 plans available
                          if (availablePlans.length === 0) {
                            return (
                              <View style={styles.planSquareRow}>
                                {renderCreatePlanDottedCard()}
                              </View>
                            );
                          }

                          // Case B: Exactly 1 plan available -> Left: Plan card, Right: Dotted + card
                          if (availablePlans.length === 1) {
                            return (
                              <View style={styles.planSquareRow}>
                                {renderPlanSquareCard(availablePlans[0])}
                                {renderCreatePlanDottedCard()}
                              </View>
                            );
                          }

                          // Case C: Exactly 2 plans available -> Left: Plan 1, Right: Plan 2
                          if (availablePlans.length === 2) {
                            return (
                              <View style={styles.planSquareRow}>
                                {renderPlanSquareCard(availablePlans[0])}
                                {renderPlanSquareCard(availablePlans[1])}
                              </View>
                            );
                          }

                          // Case D: More than 2 plans available -> Horizontal scrollable, 2 cards per page view
                          const itemWidth = Math.floor((screenWidth - 50) / 2);
                          return (
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={{ gap: 10, paddingVertical: 2, paddingRight: 4 }}
                              decelerationRate="normal"
                              nestedScrollEnabled
                              directionalLockEnabled
                            >
                              {availablePlans.map((p) => renderPlanSquareCard(p, itemWidth))}
                              {renderCreatePlanDottedCard(itemWidth)}
                            </ScrollView>
                          );
                        })()}
                      </Animated.View>

                      {/* Section 2: One-Time Joining Fee Card */}
                      <View
                        style={[
                          styles.proSurfaceCard,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <CreditCard size={18} color="#EA580C" strokeWidth={2.2} />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.proSectionHeaderTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                              One-Time Joining Fee
                            </Text>
                            <Text style={[styles.proSectionHeaderDesc, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                              Discretionary admission & onboarding charge
                            </Text>
                          </View>
                        </View>

                        {/* Scaled Input & Quick Amount Presets */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 11 }}>
                          <View
                            style={[
                              styles.proInputWrapper,
                              {
                                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            <Text style={styles.proInputPrefix}>₹</Text>
                            <TextInput
                              style={[styles.proInputFieldText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                              value={String(formJoiningFee)}
                              onChangeText={(val) => setFormJoiningFee(Number(val.replace(/[^0-9]/g, '')) || 0)}
                              keyboardType="numeric"
                              placeholder="0"
                              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            />
                          </View>

                          <View style={{ flexDirection: 'row', gap: 5 }}>
                            {[0, 500, 1000, 1500].map((amount) => {
                              const isAmountActive = formJoiningFee === amount;
                              return (
                                <TouchableOpacity
                                  key={amount}
                                  style={[
                                    styles.proPresetPill,
                                    isAmountActive
                                      ? { backgroundColor: '#0F172A', borderColor: '#0F172A' }
                                      : {
                                          backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                          borderColor: isDark ? '#334155' : '#E2E8F0',
                                        },
                                  ]}
                                  onPress={() => setFormJoiningFee(amount)}
                                  activeOpacity={0.8}
                                >
                                  <Text
                                    style={[
                                      styles.proPresetPillText,
                                      {
                                        color: isAmountActive
                                          ? '#FFFFFF'
                                          : isDark
                                          ? '#CBD5E1'
                                          : '#475569',
                                      },
                                    ]}
                                  >
                                    ₹{amount}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      </View>

                      {/* Section 3: GST Tax Control Card */}
                      <View
                        style={[
                          styles.proSurfaceCard,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 8 }}>
                            <Percent size={18} color="#EA580C" strokeWidth={2.3} />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.proSectionHeaderTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                                GST Tax
                              </Text>
                              <Text style={[styles.proSectionHeaderDesc, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                                Goods & Services Tax levy on billable items
                              </Text>
                            </View>
                          </View>

                          <TouchableOpacity
                            style={[
                              styles.proToggleBtn,
                              {
                                backgroundColor: formGstEnabled
                                  ? (isDark ? '#064E3B' : '#ECFDF5')
                                  : (isDark ? '#0F172A' : '#F1F5F9'),
                                borderColor: formGstEnabled
                                  ? (isDark ? '#047857' : '#A7F3D0')
                                  : (isDark ? '#334155' : '#E2E8F0'),
                              },
                            ]}
                            onPress={() => setFormGstEnabled(!formGstEnabled)}
                            activeOpacity={0.8}
                          >
                            <View
                              style={[
                                styles.consentCheckbox,
                                { width: 14, height: 14, borderRadius: 3.5 },
                                formGstEnabled && { backgroundColor: '#10B981', borderColor: '#10B981' },
                              ]}
                            >
                              {formGstEnabled && <Check size={10} color="#FFFFFF" strokeWidth={3.5} />}
                            </View>
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '800',
                                color: formGstEnabled
                                  ? '#059669'
                                  : isDark
                                  ? '#CBD5E1'
                                  : '#475569',
                              }}
                            >
                              {formGstEnabled ? 'Enabled' : 'Apply Tax'}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {formGstEnabled && (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              marginTop: 11,
                              paddingTop: 10,
                              borderTopWidth: 1,
                              borderTopColor: isDark ? '#334155' : '#F1F5F9',
                            }}
                          >
                            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: '700', color: isDark ? '#CBD5E1' : '#475569' }}>
                                Custom GST
                              </Text>
                              <View
                                style={[
                                  styles.proInputWrapper,
                                  {
                                    flex: 1,
                                    maxWidth: 110,
                                    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                    borderColor: isDark ? '#334155' : '#E2E8F0',
                                  },
                                ]}
                              >
                                <TextInput
                                  style={[styles.proInputFieldText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                                  value={formGstRate > 0 ? String(formGstRate) : ''}
                                  onChangeText={(val) => {
                                    const cleaned = val.replace(/[^0-9.]/g, '');
                                    const parsed = parseFloat(cleaned);
                                    setFormGstRate(!cleaned || isNaN(parsed) ? 0 : Math.min(parsed, 100));
                                  }}
                                  keyboardType="decimal-pad"
                                  placeholder="18"
                                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                />
                                <Text style={[styles.proInputPrefix, { marginLeft: 2, marginRight: 0 }]}>%</Text>
                              </View>
                            </View>

                            {/* Tax Amount Display */}
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'baseline',
                                gap: 4,
                                paddingHorizontal: 9,
                                paddingVertical: 4.5,
                                borderRadius: 6,
                                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                borderWidth: 1,
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                              }}
                            >
                              <Text style={{ fontSize: 10, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '700' }}>
                                Tax:
                              </Text>
                              <Text style={{ fontSize: 12, color: isDark ? '#FFFFFF' : '#0F172A', fontWeight: '900' }}>
                                ₹{Math.round(
                                  ((Number(availablePlans.find((p) => p.id === formSelectedPlanId)?.price || 0) +
                                    Number(formJoiningFee || 0) +
                                    Object.values(formSelectedAddons).reduce((acc: number, curr: number) => acc + Number(curr || 0), 0) +
                                    formCustomAddons.reduce((acc, curr) => acc + Number(curr.amount || 0), 0)) *
                                    formGstRate) /
                                    100
                                ).toLocaleString('en-IN')}
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>

                      {/* Section 4: Add-on Amenities & Services Card */}
                      <View
                        style={[
                          styles.proSurfaceCard,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Package size={18} color="#EA580C" strokeWidth={2.2} />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.proSectionHeaderTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                              Add-on Amenities & Services
                            </Text>
                            <Text style={[styles.proSectionHeaderDesc, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                              Locker, personal training, spa, or custom charges
                            </Text>
                          </View>
                        </View>

                        {/* Preset Addons List */}
                        <View style={{ gap: 8, marginTop: 12 }}>
                          {[
                            { id: 'locker', name: 'Personal Locker', sub: 'Assigned safe locker in changing room', fee: 500, icon: Shield },
                            { id: 'pt', name: 'PT Starter Pack', sub: '3 One-on-one personal training sessions', fee: 1500, icon: Dumbbell },
                            { id: 'diet', name: 'Diet Consultation', sub: 'Customized nutritional meal breakdown', fee: 800, icon: Apple },
                            { id: 'sauna', name: 'Steam & Sauna', sub: 'Full wellness & recovery suite access', fee: 600, icon: Flame },
                          ].map((addon) => {
                            const isChecked = formSelectedAddons[addon.id] !== undefined;
                            return (
                              <TouchableOpacity
                                key={addon.id}
                                style={[
                                  styles.proAddonItemRow,
                                  {
                                    backgroundColor: isChecked
                                      ? (isDark ? 'rgba(16, 185, 129, 0.08)' : '#F0FDF4')
                                      : (isDark ? '#0F172A' : '#F8FAFC'),
                                    borderColor: isChecked
                                      ? (isDark ? '#059669' : '#10B981')
                                      : (isDark ? '#334155' : '#E2E8F0'),
                                  },
                                ]}
                                onPress={() => {
                                  const next = { ...formSelectedAddons };
                                  if (isChecked) delete next[addon.id];
                                  else next[addon.id] = addon.fee;
                                  setFormSelectedAddons(next);
                                }}
                                activeOpacity={0.8}
                              >
                                <View
                                  style={[
                                    styles.consentCheckbox,
                                    isChecked && { backgroundColor: '#10B981', borderColor: '#10B981' },
                                  ]}
                                >
                                  {isChecked && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                                </View>

                                <View
                                  style={[
                                    styles.proIconBox,
                                    {
                                      width: 28,
                                      height: 28,
                                      borderRadius: 6,
                                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                      borderColor: isDark ? '#334155' : '#E2E8F0',
                                    },
                                  ]}
                                >
                                  <addon.icon size={13} color={isChecked ? '#10B981' : (isDark ? '#94A3B8' : '#64748B')} strokeWidth={2.2} />
                                </View>

                                <View style={{ flex: 1 }}>
                                  <Text style={[styles.proAddonTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                    {addon.name}
                                  </Text>
                                  <Text style={[styles.proAddonSub, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                                    {addon.sub}
                                  </Text>
                                </View>

                                <View
                                  style={[
                                    styles.proAddonFeeBadge,
                                    {
                                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                      borderColor: isDark ? '#334155' : '#E2E8F0',
                                    },
                                  ]}
                                >
                                  <Text style={[styles.proAddonFeeText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                    +₹{addon.fee}
                                  </Text>
                                </View>
                              </TouchableOpacity>
                            );
                          })}

                          {/* Custom Addons List */}
                          {formCustomAddons.map((ca) => (
                            <View
                              key={ca.id}
                              style={[
                                styles.proAddonItemRow,
                                {
                                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              <Tag size={13} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
                              <Text style={[styles.proAddonTitle, { flex: 1, color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                {ca.name}
                              </Text>
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981', marginRight: 8 }}>
                                +₹{ca.amount}
                              </Text>
                              <TouchableOpacity onPress={() => setFormCustomAddons(formCustomAddons.filter((x) => x.id !== ca.id))}>
                                <Trash2 size={14} color="#EF4444" strokeWidth={2} />
                              </TouchableOpacity>
                            </View>
                          ))}

                          {/* Custom Addon Input Bar */}
                          {showCustomAddonInput ? (
                            <View style={{ gap: 8, marginTop: 4 }}>
                              <TextInput
                                style={[
                                  styles.formInput,
                                  {
                                    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                    borderColor: isDark ? '#334155' : '#E2E8F0',
                                    color: isDark ? '#FFFFFF' : '#0F172A',
                                  },
                                ]}
                                placeholder="Service name (e.g. Gym Bag / Towel Kit)"
                                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                value={newCustomAddonName}
                                onChangeText={setNewCustomAddonName}
                              />
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <TextInput
                                  style={[
                                    styles.formInput,
                                    {
                                      flex: 1,
                                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                      borderColor: isDark ? '#334155' : '#E2E8F0',
                                      color: isDark ? '#FFFFFF' : '#0F172A',
                                    },
                                  ]}
                                  placeholder="Fee (INR)"
                                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                  value={newCustomAddonAmount}
                                  onChangeText={setNewCustomAddonAmount}
                                  keyboardType="numeric"
                                />
                                <TouchableOpacity
                                  style={[
                                    styles.proPresetPill,
                                    {
                                      backgroundColor: '#0F172A',
                                      borderColor: '#0F172A',
                                      paddingHorizontal: 16,
                                      justifyContent: 'center',
                                    },
                                  ]}
                                  onPress={() => {
                                    if (newCustomAddonName.trim() && Number(newCustomAddonAmount) > 0) {
                                      setFormCustomAddons([
                                        ...formCustomAddons,
                                        {
                                          id: Date.now().toString(),
                                          name: newCustomAddonName.trim(),
                                          amount: Number(newCustomAddonAmount),
                                        },
                                      ]);
                                      setNewCustomAddonName('');
                                      setNewCustomAddonAmount('');
                                      setShowCustomAddonInput(false);
                                    }
                                  }}
                                >
                                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>Add</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={[
                                styles.proAddCustomBtn,
                                {
                                  borderColor: isDark ? '#334155' : '#CBD5E1',
                                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                },
                              ]}
                              onPress={() => setShowCustomAddonInput(true)}
                              activeOpacity={0.8}
                            >
                              <Plus size={13} color={isDark ? '#94A3B8' : '#475569'} strokeWidth={2.4} />
                              <Text style={[styles.proAddCustomBtnText, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                                Add Custom Service / Fee
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>

                      {/* Section 5: Plan Policies & Membership FAQs */}
                      <View style={{ marginTop: 4, gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <ShieldCheck size={14} color="#EA580C" strokeWidth={2.4} />
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '800',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                              letterSpacing: 0.2,
                              textTransform: 'uppercase',
                            }}
                          >
                            Membership Planning & Billing FAQs
                          </Text>
                        </View>

                        {/* FAQ 1: Can membership plans be upgraded or changed later? */}
                        <View
                          style={[
                            styles.faqAccordionCard,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.faqHeaderBtn}
                            onPress={() =>
                              setExpandedFaqId(expandedFaqId === 'plan_upgrade' ? null : 'plan_upgrade')
                            }
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <CreditCard size={14} color="#EA580C" strokeWidth={2.2} />
                              <Text
                                style={[
                                  styles.faqQuestionText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                Can a member upgrade or change plans later?
                              </Text>
                            </View>
                            <ChevronDown
                              size={15}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              style={{
                                transform: [{ rotate: expandedFaqId === 'plan_upgrade' ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>
                          {expandedFaqId === 'plan_upgrade' && (
                            <View style={styles.faqAnswerBody}>
                              <Text
                                style={[
                                  styles.faqAnswerText,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                Yes. You can renew, extend, or upgrade the membership tier at any time from the member profile screen. Any remaining term can be prorated or extended automatically.
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* FAQ 2: When does the membership start and expire? */}
                        <View
                          style={[
                            styles.faqAccordionCard,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.faqHeaderBtn}
                            onPress={() =>
                              setExpandedFaqId(expandedFaqId === 'plan_expiry' ? null : 'plan_expiry')
                            }
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <Clock size={14} color="#EA580C" strokeWidth={2.2} />
                              <Text
                                style={[
                                  styles.faqQuestionText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                When does the membership start and expire?
                              </Text>
                            </View>
                            <ChevronDown
                              size={15}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              style={{
                                transform: [{ rotate: expandedFaqId === 'plan_expiry' ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>
                          {expandedFaqId === 'plan_expiry' && (
                            <View style={styles.faqAnswerBody}>
                              <Text
                                style={[
                                  styles.faqAnswerText,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                By default, membership duration starts today upon payment settlement. GymDeck calculates the expiry date automatically based on the package days and tracks automated renewal alerts.
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* FAQ 3: How are taxes and joining fees accounted for? */}
                        <View
                          style={[
                            styles.faqAccordionCard,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.faqHeaderBtn}
                            onPress={() =>
                              setExpandedFaqId(expandedFaqId === 'plan_tax' ? null : 'plan_tax')
                            }
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <ShieldCheck size={14} color="#EA580C" strokeWidth={2.2} />
                              <Text
                                style={[
                                  styles.faqQuestionText,
                                  { color: isDark ? '#FFFFFF' : '#0F172A' },
                                ]}
                              >
                                How are taxes and one-time joining fees recorded?
                              </Text>
                            </View>
                            <ChevronDown
                              size={15}
                              color={isDark ? '#94A3B8' : '#64748B'}
                              style={{
                                transform: [{ rotate: expandedFaqId === 'plan_tax' ? '180deg' : '0deg' }],
                              }}
                            />
                          </TouchableOpacity>
                          {expandedFaqId === 'plan_tax' && (
                            <View style={styles.faqAnswerBody}>
                              <Text
                                style={[
                                  styles.faqAnswerText,
                                  { color: isDark ? '#94A3B8' : '#64748B' },
                                ]}
                              >
                                All line items—membership fee, joining fee, taxes, and add-on services—are itemized on the final tax invoice, stored securely in local SQLite records, and summarized in your daily revenue reports.
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  )}

                  {/* PAGE 5: Payment Settlement & Bill Summary */}
                  {regPage === 5 && (
                    <View style={{ paddingBottom: 24, gap: 14 }}>
                      {/* Official Tax Invoice Itemization Card */}
                      <View
                        style={[
                          styles.proBillCard,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        {/* Subtle Geometric Watermark on Bottom Right (Enlarged) */}
                        <View style={styles.proBillWatermark} pointerEvents="none">
                          <Svg width={220} height={220} viewBox="0 0 220 220" fill="none">
                            <Circle cx={160} cy={160} r={105} stroke={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={1.2} strokeOpacity={isDark ? 0.05 : 0.045} strokeDasharray="4 4" />
                            <Circle cx={160} cy={160} r={75} stroke={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={1.4} strokeOpacity={isDark ? 0.06 : 0.055} />
                            <Circle cx={160} cy={160} r={45} stroke={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={1} strokeOpacity={isDark ? 0.05 : 0.04} />
                            <Rect x={105} y={105} width={110} height={110} rx={22} transform="rotate(25 160 160)" stroke={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={1.2} strokeOpacity={isDark ? 0.05 : 0.045} />
                            <Path d="M110 220 L220 110 M135 220 L220 135 M160 220 L220 160 M185 220 L220 185" stroke={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={1.2} strokeOpacity={isDark ? 0.06 : 0.055} />
                          </Svg>
                        </View>

                        {/* Official Bill Header */}
                        <View style={styles.proBillHeader}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Receipt size={20} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.2} />
                            <View>
                              <Text style={[styles.proSectionHeaderTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                INVOICE ITEMIZATION
                              </Text>
                              <Text style={[styles.proSectionHeaderDesc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                Official bill breakdown & charges
                              </Text>
                            </View>
                          </View>

                          <View style={{ alignItems: 'flex-end' }}>
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: '700',
                                color: isDark ? '#94A3B8' : '#64748B',
                                fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                                letterSpacing: 0.3,
                              }}
                            >
                              #TX-GD-REC-24B
                            </Text>
                          </View>
                        </View>

                        {/* Bill Column Header */}
                        <View
                          style={[
                            styles.proBillColumnsHeader,
                            {
                              backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <Text style={[styles.proBillColTitle, { color: isDark ? '#94A3B8' : '#64748B', flex: 1 }]}>
                            DESCRIPTION
                          </Text>
                          <Text style={[styles.proBillColTitle, { color: isDark ? '#94A3B8' : '#64748B', textAlign: 'right' }]}>
                            AMOUNT (INR)
                          </Text>
                        </View>

                        {/* Itemized Rows */}
                        <View style={styles.proBillTable}>
                          {/* Row 1: Membership Plan */}
                          <View
                            style={[
                              styles.proBillTableRow,
                              { borderBottomColor: isDark ? 'rgba(51, 65, 85, 0.5)' : '#F1F5F9' },
                            ]}
                          >
                            <View style={{ flex: 1, paddingRight: 10 }}>
                              <Text style={[styles.proBillItemName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                {availablePlans.find((p) => p.id === formSelectedPlanId)?.planName || 'Standard Membership Tier'}
                              </Text>
                              <Text style={[styles.proBillItemSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                Primary subscription access fee
                              </Text>
                            </View>
                            <Text style={[styles.proBillItemPrice, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                              ₹{Number(availablePlans.find((p) => p.id === formSelectedPlanId)?.price || 0).toLocaleString('en-IN')}
                            </Text>
                          </View>

                          {/* Row 2: Joining Fee */}
                          <View
                            style={[
                              styles.proBillTableRow,
                              { borderBottomColor: isDark ? 'rgba(51, 65, 85, 0.5)' : '#F1F5F9' },
                            ]}
                          >
                            <View style={{ flex: 1, paddingRight: 10 }}>
                              <Text style={[styles.proBillItemName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                One-Time Joining Fee
                              </Text>
                              <Text style={[styles.proBillItemSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                Registration & profile onboarding charge
                              </Text>
                            </View>
                            <Text style={[styles.proBillItemPrice, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                              ₹{Number(formJoiningFee || 0).toLocaleString('en-IN')}
                            </Text>
                          </View>

                          {/* Row 3: Add-on Amenities (if any selected) */}
                          {(Object.values(formSelectedAddons).reduce((acc: number, curr: number) => acc + Number(curr || 0), 0) +
                            formCustomAddons.reduce((acc, curr) => acc + Number(curr.amount || 0), 0) > 0) && (
                            <View
                              style={[
                                styles.proBillTableRow,
                                { borderBottomColor: isDark ? 'rgba(51, 65, 85, 0.5)' : '#F1F5F9' },
                              ]}
                            >
                              <View style={{ flex: 1, paddingRight: 10 }}>
                                <Text style={[styles.proBillItemName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                  Add-on Amenities & Services
                                </Text>
                                <Text style={[styles.proBillItemSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                  Selected facility & coaching add-ons
                                </Text>
                              </View>
                              <Text style={[styles.proBillItemPrice, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                ₹{(
                                  Object.values(formSelectedAddons).reduce((acc: number, curr: number) => acc + Number(curr || 0), 0) +
                                  formCustomAddons.reduce((acc, curr) => acc + Number(curr.amount || 0), 0)
                                ).toLocaleString('en-IN')}
                              </Text>
                            </View>
                          )}

                          {/* Row 4: Taxes & Levies */}
                          <View
                            style={[
                              styles.proBillTableRow,
                              { borderBottomColor: isDark ? 'rgba(51, 65, 85, 0.5)' : '#F1F5F9' },
                            ]}
                          >
                            <View style={{ flex: 1, paddingRight: 10 }}>
                              <Text style={[styles.proBillItemName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                Taxes & Surcharges
                              </Text>
                              <Text style={[styles.proBillItemSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                {formGstEnabled ? `GST applied at ${formGstRate}%` : 'Standard inclusive taxation (0% applied)'}
                              </Text>
                            </View>
                            <Text style={[styles.proBillItemPrice, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                              ₹{formGstEnabled
                                ? Math.round(
                                    ((Number(availablePlans.find((p) => p.id === formSelectedPlanId)?.price || 0) +
                                      Number(formJoiningFee || 0) +
                                      Object.values(formSelectedAddons).reduce((acc: number, curr: number) => acc + Number(curr || 0), 0) +
                                      formCustomAddons.reduce((acc, curr) => acc + Number(curr.amount || 0), 0)) *
                                      formGstRate) /
                                      100
                                  ).toLocaleString('en-IN')
                                : '0'}
                            </Text>
                          </View>
                        </View>

                        {/* Official Grand Total Banner Styled in Black */}
                        <View
                          style={[
                            styles.proBillTotalBanner,
                            {
                              backgroundColor: '#0F172A',
                              borderColor: '#1E293B',
                            },
                          ]}
                        >
                          <View>
                            <Text style={[styles.proBillTotalLabel, { color: '#FFFFFF' }]}>
                              Total Amount Payable
                            </Text>
                            <Text style={[styles.proBillTotalSub, { color: '#94A3B8' }]}>
                              Final net invoice balance
                            </Text>
                          </View>

                          <Text
                            style={[
                              styles.proBillTotalNumber,
                              { color: '#FFFFFF' },
                            ]}
                          >
                            ₹{Math.round(
                              (Number(availablePlans.find((p) => p.id === formSelectedPlanId)?.price || 0) +
                                Number(formJoiningFee || 0) +
                                Object.values(formSelectedAddons).reduce((acc: number, curr: number) => acc + Number(curr || 0), 0) +
                                formCustomAddons.reduce((acc, curr) => acc + Number(curr.amount || 0), 0)) *
                                (formGstEnabled ? 1 + formGstRate / 100 : 1)
                            ).toLocaleString('en-IN')}
                          </Text>
                        </View>
                      </View>

                      {/* Right/Bottom: Payment Mode Selection */}
                      <View style={[styles.controlBoxCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                          <Text style={[styles.controlBoxTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Select Payment Mode</Text>
                        </View>

                        {/* Mode 1: Cash Settlement */}
                        <TouchableOpacity
                          style={[
                            styles.paymentModeOptionBox,
                            formPaymentMethod === 'CASH' && !isDynamicQrActive
                              ? { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5', borderColor: '#10B981', borderWidth: 1.5 }
                              : { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' },
                          ]}
                          onPress={() => {
                            setFormPaymentMethod('CASH');
                            setIsDynamicQrActive(false);
                          }}
                          activeOpacity={0.8}
                        >
                          <Banknote size={22} color="#059669" strokeWidth={2.2} />
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.paymentModeTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Cash Settlement</Text>
                            <Text style={[styles.paymentModeSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Collect physical currency at desk</Text>
                          </View>
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              borderWidth: 1.5,
                              borderColor: formPaymentMethod === 'CASH' && !isDynamicQrActive ? '#059669' : isDark ? '#475569' : '#CBD5E1',
                              backgroundColor: formPaymentMethod === 'CASH' && !isDynamicQrActive ? '#059669' : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {formPaymentMethod === 'CASH' && !isDynamicQrActive && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                          </View>
                        </TouchableOpacity>

                        {/* Mode 2: UPI / Scan QR */}
                        <TouchableOpacity
                          style={[
                            styles.paymentModeOptionBox,
                            formPaymentMethod === 'UPI' || isDynamicQrActive
                              ? { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5', borderColor: '#10B981', borderWidth: 1.5 }
                              : { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' },
                            { marginTop: 10 },
                          ]}
                          onPress={() => {
                            setFormPaymentMethod('UPI');
                            setIsDynamicQrActive(true);
                          }}
                          activeOpacity={0.8}
                        >
                          <QrCode size={22} color="#059669" strokeWidth={2.2} />
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.paymentModeTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>UPI / Scan QR</Text>
                            <Text style={[styles.paymentModeSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Scan gym banking QR code</Text>
                          </View>
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              borderWidth: 1.5,
                              borderColor: formPaymentMethod === 'UPI' || isDynamicQrActive ? '#059669' : isDark ? '#475569' : '#CBD5E1',
                              backgroundColor: formPaymentMethod === 'UPI' || isDynamicQrActive ? '#059669' : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {(formPaymentMethod === 'UPI' || isDynamicQrActive) && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                          </View>
                        </TouchableOpacity>

                        {/* Mode 3: Card Terminal (Coming Soon Disabled) */}
                        <View style={[styles.paymentModeOptionBox, styles.paymentModeDisabled, { marginTop: 10 }]}>
                          <CreditCard size={22} color="#94A3B8" strokeWidth={2.2} />
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.paymentModeTitle, { color: '#94A3B8' }]}>Card Terminal</Text>
                            <Text style={[styles.paymentModeSubtitle, { color: '#94A3B8' }]}>POS reader swipe, tap & chip processing</Text>
                          </View>
                          <View style={styles.tagComingSoon}><Text style={styles.tagComingSoonText}>COMING SOON</Text></View>
                        </View>

                        {/* Live Scannable Banking UPI QR Display (Clickable to Zoom) */}
                        {isDynamicQrActive && (
                          <View
                            style={[
                              styles.qrOverlayBox,
                              {
                                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                borderColor: isDark ? '#334155' : '#E2E8F0',
                                marginTop: 12,
                              },
                            ]}
                          >
                            {upiQrMatrix ? (
                              <>
                                <View style={styles.qrInnerRow}>
                                  <TouchableOpacity
                                    onPress={openUpiQrZoom}
                                    activeOpacity={0.82}
                                    style={{
                                      backgroundColor: '#FFFFFF',
                                      padding: 10,
                                      borderRadius: 12,
                                      borderWidth: 1,
                                      borderColor: isDark ? '#334155' : '#CBD5E1',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <Svg
                                      width={98}
                                      height={98}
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
                                              key={`p5qr-${rIdx}-${cIdx}`}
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
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
                                      <Maximize2 size={10} color="#0F172A" strokeWidth={2.5} />
                                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#0F172A' }}>
                                        Tap to Zoom
                                      </Text>
                                    </View>
                                  </TouchableOpacity>

                                  <View style={{ flex: 1, marginLeft: 14, justifyContent: 'center' }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                                      <View style={styles.greenPulseDot} />
                                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669', letterSpacing: 0.5 }}>
                                        SCANNABLE UPI QR
                                      </Text>
                                    </View>
                                    <Text style={[styles.qrBeneficiaryName, { color: isDark ? '#FFFFFF' : '#0F172A', fontSize: 14, fontWeight: '800' }]} numberOfLines={1}>
                                      {gymUpiHolder || gymDisplayName}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.qrBeneficiaryVpa,
                                        {
                                          color: isDark ? '#94A3B8' : '#475569',
                                          fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                                          fontSize: 11.5,
                                          marginTop: 2,
                                        },
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {gymUpiId}
                                    </Text>
                                    {page5PayableTotal > 0 && (
                                      <Text style={{ fontSize: 13, fontWeight: '900', color: isDark ? '#34D399' : '#059669', marginTop: 6 }}>
                                        ₹{page5PayableTotal.toLocaleString('en-IN')}
                                      </Text>
                                    )}
                                    <View style={{ flexDirection: 'row', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
                                      {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
                                        <View key={app} style={styles.appPill}><Text style={styles.appPillText}>{app}</Text></View>
                                      ))}
                                    </View>
                                  </View>
                                </View>
                                <Text style={[styles.qrHelpNote, { color: isDark ? '#94A3B8' : '#64748B', marginTop: 10 }]}>
                                  Tap QR to enlarge. Ask member to scan with any UPI app to pay.
                                </Text>
                              </>
                            ) : (
                              <View
                                style={{
                                  backgroundColor: '#0F172A',
                                  borderRadius: 12,
                                  borderWidth: 1.5,
                                  borderColor: '#DC2626',
                                  padding: 14,
                                  flexDirection: 'row',
                                  alignItems: 'flex-start',
                                  gap: 12,
                                }}
                              >
                                <View
                                  style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 17,
                                    backgroundColor: '#DC2626',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginTop: 1,
                                  }}
                                >
                                  <AlertTriangle size={17} color="#FFFFFF" strokeWidth={2.4} />
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>
                                    Merchant UPI ID Not Configured
                                  </Text>
                                  <Text style={{ fontSize: 11.5, color: '#CBD5E1', lineHeight: 16.5, marginTop: 3 }}>
                                    Add your UPI ID in Gym Profile → Banking to generate a live scannable payment QR code.
                                  </Text>
                                </View>
                              </View>
                            )}
                          </View>
                        )}
                      </View>

                      {/* Digital Receipt Toggle */}
                      <TouchableOpacity
                        style={[
                          styles.consentToggleRow,
                          {
                            backgroundColor: formSendDigitalReceipt
                              ? '#0F172A'
                              : isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: formSendDigitalReceipt
                              ? '#059669'
                              : isDark ? '#334155' : '#E2E8F0',
                            borderWidth: 1.5,
                            paddingVertical: 14,
                            paddingHorizontal: 14,
                            borderRadius: 14,
                          },
                        ]}
                        onPress={() => setFormSendDigitalReceipt(!formSendDigitalReceipt)}
                        activeOpacity={0.85}
                      >
                        <View
                          style={[
                            styles.consentCheckbox,
                            {
                              width: 22,
                              height: 22,
                              borderRadius: 6,
                              borderColor: formSendDigitalReceipt ? '#059669' : isDark ? '#475569' : '#CBD5E1',
                              backgroundColor: formSendDigitalReceipt ? '#059669' : 'transparent',
                            },
                          ]}
                        >
                          {formSendDigitalReceipt && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                        </View>
                        <View style={{ flex: 1, marginLeft: 12, paddingRight: 8 }}>
                          <Text
                            style={[
                              styles.consentHeadlineText,
                              {
                                color: formSendDigitalReceipt ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A',
                                fontWeight: '800',
                                fontSize: 14,
                              },
                            ]}
                          >
                            Generate & Send Digital Receipt
                          </Text>
                          <Text
                            style={{
                              fontSize: 11.5,
                              color: formSendDigitalReceipt ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B',
                              marginTop: 2,
                              lineHeight: 16,
                            }}
                          >
                            Creates PDF bill & delivers via active WhatsApp or Email.
                          </Text>
                        </View>
                        <Send
                          size={19}
                          color={formSendDigitalReceipt ? '#34D399' : isDark ? '#64748B' : '#94A3B8'}
                          strokeWidth={2.3}
                        />
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ height: 24 }} />
                </ScrollView>

                {/* Shared Action Footer (Fixed at bottom of modal with Safe Area insets) */}
                <View
                  style={[
                    styles.registrationBottomBar,
                    memberFormMode === 'edit' && regPage > 1 && {
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: 10,
                    },
                    {
                      borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                      paddingBottom: Math.max(insets.bottom, 16),
                    },
                  ]}
                >
                  {memberFormMode === 'edit' ? (
                    regPage === 1 ? (
                      <>
                        <TouchableOpacity
                          style={[
                            styles.registrationCancelBtn,
                            {
                              flex: 1,
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 5,
                            },
                          ]}
                          onPress={handleNextPage}
                          activeOpacity={0.85}
                        >
                          <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                            NEXT
                          </Text>
                          <ArrowRight size={14} color={isDark ? '#FFFFFF' : '#0F172A'} strokeWidth={2.4} />
                        </TouchableOpacity>

                        {hasEditChanges && (
                          <TouchableOpacity
                            style={[styles.registrationSubmitBtn, { flex: 1 }]}
                            onPress={handleRegisterMember}
                            disabled={formIsSubmitting}
                            activeOpacity={0.85}
                          >
                            {formIsSubmitting ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <>
                                <CheckCircle2
                                  size={15}
                                  color="#FFFFFF"
                                  strokeWidth={2.4}
                                />
                                <Text style={styles.registrationSubmitBtnText}>
                                  Save Changes
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        )}
                      </>
                    ) : (
                      <>
                        {(hasEditChanges || isDirectDocUpload) && (
                          <TouchableOpacity
                            style={[styles.registrationSubmitBtn, { flex: undefined, width: '100%' }]}
                            onPress={() => {
                              if (isDirectDocUpload && !hasEditChanges) {
                                const emptyDocs: string[] = [];
                                if (!formDocs.aadhaar) emptyDocs.push('aadhaar');
                                if (!formDocs.residential) emptyDocs.push('residential');
                                if (!formDocs.health) emptyDocs.push('health');
                                if (!formDocs.others) emptyDocs.push('others');
                                triggerValidationShake(emptyDocs.length > 0 ? emptyDocs : ['aadhaar']);
                                return;
                              }
                              handleRegisterMember();
                            }}
                            disabled={formIsSubmitting}
                            activeOpacity={0.85}
                          >
                            {formIsSubmitting ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <>
                                <CheckCircle2
                                  size={15}
                                  color="#FFFFFF"
                                  strokeWidth={2.4}
                                />
                                <Text style={styles.registrationSubmitBtnText}>
                                  Save Changes
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        )}

                        {!isDirectDocUpload && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                            <TouchableOpacity
                              style={[
                                styles.registrationCancelBtn,
                                {
                                  flex: 1,
                                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                              onPress={handlePrevPage}
                              activeOpacity={0.85}
                            >
                              <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                                ← Back
                              </Text>
                            </TouchableOpacity>
                            {regPage < 5 && (
                              <TouchableOpacity
                                style={[
                                  styles.registrationSubmitBtn,
                                  { flex: 1 },
                                ]}
                                onPress={handleNextPage}
                                activeOpacity={0.85}
                              >
                                <Text style={styles.registrationSubmitBtnText}>
                                  NEXT
                                </Text>
                                <ArrowRight
                                  size={14}
                                  color="#FFFFFF"
                                  strokeWidth={2.4}
                                />
                              </TouchableOpacity>
                            )}
                          </View>
                        )}
                      </>
                    )
                  ) : (
                    <>
                      {regPage === 1 ? (
                        <TouchableOpacity
                          style={[
                            styles.registrationCancelBtn,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={closeAddMemberModal}
                        >
                          <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                            Cancel
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={[
                            styles.registrationCancelBtn,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={handlePrevPage}
                        >
                          <Text style={[styles.registrationCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                            ← Back
                          </Text>
                        </TouchableOpacity>
                      )}

                      {regPage < 5 ? (
                        <TouchableOpacity
                          style={styles.registrationSubmitBtn}
                          onPress={handleNextPage}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.registrationSubmitBtnText}>
                            NEXT
                          </Text>
                          <ArrowRight
                            size={14}
                            color="#FFFFFF"
                            strokeWidth={2.4}
                          />
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={styles.registrationSubmitBtn}
                          onPress={handleRegisterMember}
                          disabled={formIsSubmitting}
                          activeOpacity={0.85}
                        >
                          {formIsSubmitting ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <UserPlus
                                size={15}
                                color="#FFFFFF"
                                strokeWidth={2.4}
                              />
                              <Text style={styles.registrationSubmitBtnText}>
                                Save & Finish
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </Animated.View>

          {/* Custom Device Permission Access Request Modal Rendered Directly Inside Registration Sheet */}
          <PermissionAccessModal
            visible={permissionModalVisible}
            type={permissionModalType}
            isDark={isDark}
            canAskAgain={permissionCanAskAgain}
            onClose={() => setPermissionModalVisible(false)}
            onGrantPermission={async () => {
              if (pendingPermissionActionRef.current) {
                await pendingPermissionActionRef.current();
              }
            }}
          />

          {/* Full 4-Step Plan Configuration Modal (Identical to Plans Page Add Plan Modal) */}
          <PlanFormModal
            visible={isCreatePlanModalOpen}
            isDark={isDark}
            inline={true}
            mode="create"
            showAlertOnSave={false}
            onClose={() => setIsCreatePlanModalOpen(false)}
            onSaved={async (savedPlan) => {
              await refetchPlans();
              if (savedPlan?.id) {
                setFormSelectedPlanId(savedPlan.id);
                if (missingFieldErrors.membershipPlan) {
                  setMissingFieldErrors((prev) => ({ ...prev, membershipPlan: false }));
                }
              }
            }}
          />

          {/* In-Modal UPI QR Zoom Overlay */}
          {isUpiQrZoomOpen && upiQrMatrix && (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  zIndex: 99998,
                  elevation: 99998,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 22,
                },
              ]}
            >
              <TouchableWithoutFeedback onPress={closeUpiQrZoom}>
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: 'rgba(0,0,0,0.68)', opacity: upiQrZoomBackdropAnim },
                  ]}
                />
              </TouchableWithoutFeedback>

              <Animated.View
                style={[
                  {
                    width: '100%',
                    maxWidth: 340,
                    borderRadius: 22,
                    borderWidth: 1.5,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    padding: 20,
                    alignItems: 'center',
                    transform: [{ scale: upiQrZoomScaleAnim }],
                  },
                ]}
              >
                <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669', letterSpacing: 1 }}>
                      MERCHANT UPI QR
                    </Text>
                    <Text style={{ fontSize: 17, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 2 }} numberOfLines={1}>
                      {gymUpiHolder || gymDisplayName}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeUpiQrZoom}
                    style={[
                      styles.modalCloseSquare,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={16} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.5} />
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
                            key={`zoomqr-${rIdx}-${cIdx}`}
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

                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: isDark ? '#CBD5E1' : '#334155',
                    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                    marginTop: 14,
                  }}
                  numberOfLines={1}
                >
                  {gymUpiId}
                </Text>
                {page5PayableTotal > 0 && (
                  <Text style={{ fontSize: 18, fontWeight: '900', color: isDark ? '#34D399' : '#059669', marginTop: 6 }}>
                    Pay ₹{page5PayableTotal.toLocaleString('en-IN')}
                  </Text>
                )}
                <Text style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', marginTop: 6, textAlign: 'center' }}>
                  Scan using GPay, PhonePe, Paytm, or any BHIM UPI app
                </Text>
              </Animated.View>
            </View>
          )}

          {/* Smooth Bottom-to-Top Document Source Picker Overlay (Gallery vs File) */}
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
              <TouchableWithoutFeedback onPress={() => closeDocSourcePicker()}>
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
                    Upload Photo or File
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
                    onPress={handlePickFromGallery}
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
                    onPress={handlePickFromFiles}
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
                        Browse PDFs & all device files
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
                  onPress={() => closeDocSourcePicker()}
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

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }]}>
      {showFullPageWireframe ? (
        <InPlaceMembersPageWireframe isDark={isDark} />
      ) : (
        <>
      {/* 1. Executive Filled Header Card with Increased Height & Watermark */}
      <View
        style={[
          styles.headerCard,
          {
            backgroundColor: isDark ? '#090D16' : '#0B1120',
            borderColor: isDark ? '#1E293B' : '#1E293B',
          },
        ]}
      >
        {/* Subtle Watermark Brand Logo Attached to Inner Bottom Right */}
        <View style={styles.watermarkLogo} pointerEvents="none">
          <Svg width={88} height={88} viewBox="0 0 24 24" fill="none">
            <Path
              d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
              stroke="#94A3B8"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.16}
            />
            <Circle
              cx="9"
              cy="7"
              r="4"
              stroke="#94A3B8"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.16}
            />
            <Path
              d="M22 21v-2a4 4 0 0 0-3-3.87"
              stroke="#94A3B8"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.16}
            />
            <Path
              d="M16 3.13a4 4 0 0 1 0 7.75"
              stroke="#94A3B8"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.16}
            />
          </Svg>
        </View>

        <View style={styles.headerCardTop}>
          <View style={{ flex: 1, zIndex: 1 }}>
            <Text style={styles.headerOverline}>
              DIRECTORY & ROSTER
            </Text>
            <Text style={styles.headerTitle}>
              Member Directory
            </Text>
            <Text style={styles.headerSubtitle}>
              Identity, contact, membership & profile records
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Professional "Add New Member" Action Card with Sculpted Cutout */}
      <View style={styles.addNewMemberOuterWrapper}>
        <View
          style={[
            styles.addNewMemberBanner,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          {/* Subtle Background Watermark Graphic attached to bottom */}
          <View style={styles.addMemberWatermark} pointerEvents="none">
            <UserPlus
              size={54}
              color={isDark ? '#94A3B8' : '#64748B'}
              strokeWidth={1.5}
              opacity={0.12}
            />
          </View>

          {/* Left Content with Non-Boxed Modern Icon attached to bottom */}
          <View style={styles.addMemberLeftContent}>
            {/* Non-boxed modern professional icon aligned near bottom */}
            <View style={styles.addMemberModernIconWrapper}>
              <UserPlus size={22} color="#F97316" strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[styles.addMemberTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                New Admission
              </Text>
              <Text style={[styles.addMemberSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                Register new client, assign plan & collect fee
              </Text>
            </View>
          </View>

          {/* Sculpted Cutout Pocket for the Button */}
          <View
            style={[
              styles.buttonCutoutPocket,
              {
                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <TouchableOpacity
              style={styles.addMemberSquaredBtn}
              onPress={() => setIsAddMemberModalOpen(true)}
              activeOpacity={0.85}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={3} />
              <Text style={styles.addMemberCtaText}>Add Member</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 3. Search & E-Commerce Filter Row (Side-by-side equal height) */}
      <View style={styles.searchFilterRow}>
        {/* Search Bar on the left */}
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <Search size={16} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2} />
          <TextInput
            style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
            placeholder="Search name, phone, ID..."
            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
            value={search}
            onChangeText={handleSearchChange}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => handleSearchChange('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={14} color={isDark ? '#94A3B8' : '#64748B'} />
            </TouchableOpacity>
          )}
        </View>

        {/* Total Active Members Count */}
        <View
          style={[
            styles.activeTotalBadge,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          accessibilityLabel={`Total active members: ${totalCount}`}
        >
          <Text
            style={[
              styles.activeTotalText,
              { color: isDark ? '#E2E8F0' : '#0F172A' },
            ]}
            numberOfLines={1}
          >
            Total: {totalCount}
          </Text>
        </View>
      </View>
        </>
      )}

      {/* Modern "New Registration" Member Admission Modal (Matching Desktop New Registration Exactly) */}
      {isAddMemberModalOpen && !isViewMemberModalOpen && (
      <Modal
        visible={isAddMemberModalOpen && !isViewMemberModalOpen}
        transparent
        animationType="none"
        onRequestClose={closeAddMemberModal}
      >
        {renderRegistrationFormSheet()}
      </Modal>
      )}

      {/* MEMBER PROFILE Modal: Bottom Sheet Modal sliding up with Luxury Profile Card inside */}
      {isViewMemberModalOpen && (
      <Modal
        visible={isViewMemberModalOpen}
        transparent
        animationType="none"
        onRequestClose={closeViewMemberModal}
      >
        <View style={styles.modalRoot}>
          {/* Smooth Fade-Only Dim Backdrop */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: viewModalBackdropAnim,
                backgroundColor: 'rgba(0, 0, 0, 0.52)',
              },
            ]}
          >
            <TouchableWithoutFeedback onPress={closeViewMemberModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          {/* Bottom Sheet Card sliding up from bottom with matching height & styling */}
          <Animated.View
            style={[
              styles.registrationSheetContainer,
              {
                transform: [{ translateY: viewModalSheetTranslateY }],
              },
            ]}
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

              {/* Modal Top Header with Close Button */}
              <View style={[styles.modalHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9', marginBottom: 12 }]}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.modalTitle, { fontSize: 22, fontWeight: '900', letterSpacing: -0.3, color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                    Member Profile
                  </Text>
                  <Text style={[styles.modalSubtitle, { color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }]} numberOfLines={1}>
                    View complete membership profile and card.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={closeViewMemberModal}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[
                    styles.modalCloseSquare,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              {/* High-Performance Smooth Scrollable Container */}
              <ScrollView
                ref={viewMemberScrollRef}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: 4,
                  paddingTop: 8,
                  paddingBottom: 70,
                  gap: 16,
                }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                scrollEventThrottle={16}
                decelerationRate="normal"
                bounces={true}
                nestedScrollEnabled={true}
                overScrollMode="always"
              >
                  {/* TOP SECTION: The Luxury Profile Card (Preserved as requested) */}
                  <View style={{ alignItems: 'center', width: '100%' }}>
                    <View style={styles.luxuryProfileCard}>
                      {/* Inner Border Inset */}
                      <View style={styles.luxuryProfileCardInnerBorder} pointerEvents="none" />

                      {/* Full-Bleed Portrait Background */}
                      <View style={styles.cardPortraitWrap}>
                        {(selectedMemberForView?.profilePhotoUrl || memberProfileDetail?.member?.profilePhotoUrl) && !profileCardImgFailed ? (
                          <Image
                            source={{ uri: selectedMemberForView?.profilePhotoUrl || memberProfileDetail?.member?.profilePhotoUrl }}
                            style={styles.cardPortrait}
                            resizeMode="cover"
                            onError={() => setProfileCardImgFailed(true)}
                          />
                        ) : (
                          <View style={styles.cardPortraitSvgWrap}>
                            <SvgXml
                              xml={getDefaultAvatarXml(
                                (selectedMemberForView as any)?.gender,
                                selectedMemberForView?.fullName || 'Member'
                              )}
                              width="100%"
                              height="100%"
                            />
                          </View>
                        )}
                      </View>

                      {/* Smooth Faded Dark Gradient Overlay */}
                      <View style={StyleSheet.absoluteFill} pointerEvents="none">
                        <Svg width="100%" height="100%" preserveAspectRatio="none">
                          <Defs>
                            <LinearGradient id="desktopExactCardFade" x1="0" y1="0" x2="0" y2="1">
                              <Stop offset="0%" stopColor="#030712" stopOpacity="0" />
                              <Stop offset="22%" stopColor="#030712" stopOpacity="0.04" />
                              <Stop offset="38%" stopColor="#030712" stopOpacity="0.28" />
                              <Stop offset="52%" stopColor="#030712" stopOpacity="0.62" />
                              <Stop offset="68%" stopColor="#030712" stopOpacity="0.88" />
                              <Stop offset="82%" stopColor="#030712" stopOpacity="0.97" />
                              <Stop offset="100%" stopColor="#030712" stopOpacity="1" />
                            </LinearGradient>
                          </Defs>
                          <Rect x="0" y="0" width="100%" height="100%" fill="url(#desktopExactCardFade)" />
                        </Svg>
                      </View>

                      {/* Frosted Glass Overlay with Identity, Bio, Stats & Download */}
                      <View style={styles.cardGlassOverlay} pointerEvents="box-none">
                        <View style={styles.cardContent}>
                          {/* Identity Section */}
                          <View style={styles.cardIdentity}>
                            <View style={styles.cardNameRow}>
                              <Text style={styles.cardName} numberOfLines={1}>
                                {selectedMemberForView?.fullName || 'Member Record'}
                              </Text>
                            </View>
                          </View>

                          {/* Footer Refined */}
                          <View style={styles.cardFooterRefined}>
                            <View style={styles.cardStats}>
                              <View style={styles.statItem}>
                                <Calendar size={15} color="rgba(255, 255, 255, 0.65)" strokeWidth={2} />
                                <Text style={styles.statValue}>
                                  {selectedMemberForView?.createdAt
                                    ? new Date(selectedMemberForView.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                                    : 'May 2026'}
                                </Text>
                              </View>

                              <View style={styles.statItem}>
                                <User size={15} color="rgba(255, 255, 255, 0.65)" strokeWidth={2} />
                                <Text style={styles.statValue}>
                                  #{selectedMemberForView?.memberCode || (selectedMemberForView?.id ? String(selectedMemberForView.id).slice(-4) : '1972')}
                                </Text>
                              </View>
                            </View>

                            {/* Download Button */}
                            <TouchableOpacity
                              style={styles.btnCardBottomDownload}
                              onPress={() => {
                                const photoUri = selectedMemberForView?.profilePhotoUrl || memberProfileDetail?.member?.profilePhotoUrl;
                                if (!photoUri || profileCardImgFailed) {
                                  Alert.alert('No Profile Photo', 'This member does not have an uploaded profile photo to download.');
                                  return;
                                }
                                openDownloadConfirmModal({
                                  uri: photoUri,
                                  title: 'Profile Photo',
                                  fileName: `${selectedMemberForView?.fullName || 'Member'}_Profile_Photo.jpg`,
                                  kind: 'image',
                                });
                              }}
                              activeOpacity={0.8}
                            >
                              <Download size={19} color="#FFFFFF" strokeWidth={2.4} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* ───────────────────────────────────────────────────────────── */}
                  {/* EXECUTIVE MEMBER INTELLIGENCE DOSSIER (Bold Professional Spec) */}
                  {/* ───────────────────────────────────────────────────────────── */}

                  {/* 1. Header Card: Identity Barcode, Primary Name & Membership Status */}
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
                          MEMBER DOSSIER
                        </Text>
                        <Text style={[styles.dossierMemberName, { color: isDark ? '#FFFFFF' : '#0B0F19' }]} numberOfLines={1}>
                          {selectedMemberForView?.fullName || 'UNREGISTERED MEMBER'}
                        </Text>
                      </View>

                      <View style={styles.dossierHeaderBadgeCol}>
                        <View style={[styles.dossierIdBadge, { backgroundColor: isDark ? '#1F2937' : '#0F172A' }]}>
                          <Text style={styles.dossierIdBadgeText}>
                            {selectedMemberForView?.memberCode || (selectedMemberForView?.id ? `GD-${String(selectedMemberForView.id).slice(-4)}` : 'GD-RECORD')}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Quick Executive Metadata Bar */}
                    <View style={[styles.dossierQuickBar, { borderTopColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                      <View style={styles.dossierQuickItem}>
                        <Text style={[styles.dossierQuickLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>ENROLLED</Text>
                        <Text style={[styles.dossierQuickValue, { color: isDark ? '#F9FAFB' : '#111827' }]}>
                          {selectedMemberForView?.joinedAt
                            ? new Date(selectedMemberForView.joinedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                            : selectedMemberForView?.createdAt
                            ? new Date(selectedMemberForView.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                            : '-'}
                        </Text>
                      </View>

                      <View style={[styles.dossierQuickDivider, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]} />

                      <View style={styles.dossierQuickItem}>
                        <Text style={[styles.dossierQuickLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>PLAN TIER</Text>
                        <Text style={[styles.dossierQuickValue, { color: isDark ? '#F9FAFB' : '#111827' }]} numberOfLines={1}>
                          {resolvedPlanName}
                        </Text>
                      </View>

                      <View style={[styles.dossierQuickDivider, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]} />

                      <View style={styles.dossierQuickItem}>
                        <Text style={[styles.dossierQuickLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>VALID UNTIL</Text>
                        <Text style={[styles.dossierQuickValue, { color: isDark ? '#F9FAFB' : '#111827' }]}>
                          {resolvedValidUntilText}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* 2. Structured Section: PRIMARY BIOMETRICS & PERSONAL SPECS */}
                  <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                    <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                      <View style={[styles.dossierSectionIndicator, { backgroundColor: '#0F172A' }]} />
                      <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                        BIOMETRIC & PERSONAL SPECIFICATIONS
                      </Text>
                    </View>

                    <View style={styles.dossierTable}>
                      {/* Row 1: Full Name & Member ID */}
                      <View style={[styles.dossierTableRow, { borderBottomColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>FULL NAME</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.fullName || '-'}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>INTERNAL ID</Text>
                          <Text style={[styles.dossierCellValueMono, { color: isDark ? '#F3F4F6' : '#0F172A' }]}>
                            {selectedMemberForView?.memberCode || (selectedMemberForView?.id ? `GD-${String(selectedMemberForView.id).slice(-4)}` : '-')}
                          </Text>
                        </View>
                      </View>

                      {/* Row 2: Date of Birth, Age & Gender */}
                      <View style={[styles.dossierTableRow, { borderBottomColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                        <View style={styles.dossierTableCellThird}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>DATE OF BIRTH</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.dob || '-'}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellThird}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>AGE</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.dob
                              ? `${Math.max(0, new Date().getFullYear() - new Date(selectedMemberForView.dob).getFullYear())} YRS`
                              : '-'}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellThird}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>GENDER</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.gender || '-'}
                          </Text>
                        </View>
                      </View>

                      {/* Row 3: Height, Weight & Blood Group */}
                      <View style={styles.dossierTableRowLast}>
                        <View style={styles.dossierTableCellThird}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>HEIGHT</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {resolvedBiometrics.heightDisplay}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellThird}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>WEIGHT</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {resolvedBiometrics.weightDisplay}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellThird}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>BLOOD GROUP</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {resolvedBiometrics.bloodDisplay}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* 3. Structured Section: DIRECT CONTACT CHANNELS */}
                  <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                    <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                      <View style={[styles.dossierSectionIndicator, { backgroundColor: '#0F172A' }]} />
                      <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                        COMMUNICATION CHANNELS & RESIDENCE
                      </Text>
                    </View>

                    <View style={styles.dossierTable}>
                      {/* Row 1: Primary & Alternate Phone */}
                      <View style={[styles.dossierTableRow, { borderBottomColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>PRIMARY PHONE</Text>
                          <Text style={[styles.dossierCellValueMono, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.phone || '-'}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>ALTERNATE CONTACT</Text>
                          <Text style={[styles.dossierCellValueMono, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.alternatePhone || '-'}
                          </Text>
                        </View>
                      </View>

                      {/* Row 2: Email & WhatsApp */}
                      <View style={[styles.dossierTableRow, { borderBottomColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>OFFICIAL EMAIL</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]} numberOfLines={1}>
                            {selectedMemberForView?.email || '-'}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>WHATSAPP</Text>
                          <Text style={[styles.dossierCellValueMono, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {selectedMemberForView?.whatsAppNumber ||
                              selectedMemberForView?.alternatePhone ||
                              selectedMemberForView?.phone ||
                              '-'}
                          </Text>
                        </View>
                      </View>

                      {/* Row 3: Physical Address */}
                      <View style={styles.dossierTableRowLast}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>REGISTERED ADDRESS</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19', lineHeight: 20 }]}>
                            {selectedMemberForView?.address || '-'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* 4. Structured Section: ENROLLMENT & MEMBERSHIP ACCREDITATION */}
                  <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                    <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                      <View style={[styles.dossierSectionIndicator, { backgroundColor: '#0F172A' }]} />
                      <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                        MEMBERSHIP STATUS
                      </Text>
                    </View>

                    <View style={styles.dossierTable}>
                      <View style={[styles.dossierTableRow, { borderBottomColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>ASSIGNED SUBSCRIPTION</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19', fontWeight: '800' }]}>
                            {resolvedPlanName}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>CONTRACT TERM</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {resolvedDurationDays ? `${resolvedDurationDays} DAYS` : '-'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.dossierTableRowLast}>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>COMMENCEMENT DATE</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {resolvedStartDateText}
                          </Text>
                        </View>
                        <View style={styles.dossierTableCellHalf}>
                          <Text style={[styles.dossierCellCaption, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>TERMINATION / EXPIRY</Text>
                          <Text style={[styles.dossierCellValue, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                            {resolvedValidUntilText}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* 5. Structured Section: DOCUMENTS VAULT */}
                  <View style={[styles.dossierSectionCard, { backgroundColor: isDark ? '#111827' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
                    <View style={[styles.dossierSectionHead, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomColor: isDark ? '#334155' : '#E2E8F0' }]}>
                      <View style={[styles.dossierSectionIndicator, { backgroundColor: '#0F172A' }]} />
                      <Text style={[styles.dossierSectionHeadTitle, { color: isDark ? '#FFFFFF' : '#0B0F19' }]}>
                        DOCUMENTS VAULT
                      </Text>
                    </View>

                    {/* Clean Executive 2x2 Document Grid */}
                    <View style={styles.dashDocGridContainer}>
                      {[vaultDocuments.slice(0, 2), vaultDocuments.slice(2, 4)].map((row, rowIdx) => (
                        <View key={`doc-row-${rowIdx}`} style={styles.dashDocRow}>
                          {row.map((item) => {
                            const IconComp = item.icon;
                            const isAvailable = Boolean(item.doc);
                            return (
                              <TouchableOpacity
                                key={item.key}
                                style={[
                                  styles.dashDocCard,
                                  {
                                    backgroundColor: isAvailable
                                      ? isDark
                                        ? '#1D4ED8'
                                        : '#2563EB'
                                      : isDark
                                      ? '#1E293B'
                                      : '#F8FAFC',
                                    borderColor: isAvailable
                                      ? isDark
                                        ? '#3B82F6'
                                        : '#1D4ED8'
                                      : isDark
                                      ? '#334155'
                                      : '#E2E8F0',
                                    borderWidth: isAvailable ? 1.5 : 1,
                                    shadowColor: isAvailable ? '#2563EB' : '#000000',
                                    shadowOffset: { width: 0, height: isAvailable ? 4 : 1 },
                                    shadowOpacity: isAvailable ? 0.22 : 0.03,
                                    shadowRadius: isAvailable ? 8 : 2,
                                    elevation: isAvailable ? 3 : 0,
                                  },
                                ]}
                                onPress={() => handleOpenVaultDocument(item)}
                                activeOpacity={0.78}
                                accessibilityRole="button"
                                accessibilityLabel={`${item.title}${isAvailable ? ', available' : ', not uploaded'}`}
                              >
                                <View style={styles.dashDocCardTop}>
                                  <IconComp
                                    size={20}
                                    color={
                                      isAvailable
                                        ? '#FFFFFF'
                                        : isDark
                                        ? '#64748B'
                                        : '#94A3B8'
                                    }
                                    strokeWidth={2.1}
                                  />
                                </View>
                                <View style={{ gap: 3 }}>
                                  <Text
                                    style={[
                                      styles.dashDocName,
                                      {
                                        color: isAvailable
                                          ? '#FFFFFF'
                                          : isDark
                                          ? '#CBD5E1'
                                          : '#334155',
                                        fontWeight: isAvailable ? '800' : '700',
                                      },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {item.title}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.dashDocSublabel,
                                      {
                                        color: isAvailable
                                          ? 'rgba(255, 255, 255, 0.84)'
                                          : isDark
                                          ? '#64748B'
                                          : '#94A3B8',
                                      },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {isAvailable ? 'Uploaded • Tap to view' : item.sublabel}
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

                {/* Always-Visible Bottom Actions Bar (Safe Area protected for iOS & Android) */}
                <View
                  style={[
                    styles.viewMemberBottomBar,
                    {
                      borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                      paddingBottom: Math.max(insets.bottom, 16),
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    },
                  ]}
                >
                  {/* Delete Button (Solid red with white icon & label) */}
                  <TouchableOpacity
                    style={[
                      styles.viewMemberDeleteBtn,
                      {
                        backgroundColor: '#DC2626',
                        borderColor: '#DC2626',
                      },
                    ]}
                    onPress={openDeleteModal}
                    activeOpacity={0.85}
                  >
                    <Trash2 size={15} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={[styles.viewMemberDeleteBtnText, { color: '#FFFFFF' }]}>Delete</Text>
                  </TouchableOpacity>

                  {/* Edit Member Button (Right side, matching Next button position & style) */}
                  <TouchableOpacity
                    style={styles.viewMemberEditBtn}
                    onPress={() => openEditMemberModal(selectedMemberForView)}
                    activeOpacity={0.85}
                  >
                    <Edit3 size={15} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.viewMemberEditBtnText}>Edit Member</Text>
                  </TouchableOpacity>
                </View>
              </View>
          </Animated.View>

          {/* DOCUMENT VAULT PREVIEW OVERLAY (Renders over the open Member Profile Modal) */}
          {isVaultDocModalOpen && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { zIndex: 99999, elevation: 99999 },
              ]}
              pointerEvents="box-none"
            >
              {renderVaultDocBottomSheet()}
            </View>
          )}

          {/* DELETE CONFIRMATION & MOVED TO PAST MEMBERS OVERLAY (Renders over the open Member Profile Modal) */}
          {isDeleteModalOpen && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { zIndex: 99999, elevation: 99999 },
              ]}
              pointerEvents="box-none"
            >
              {renderDeleteBottomSheet()}
            </View>
          )}

          {/* EDIT MEMBER OVERLAY: Renders the Registration / Edit Sheet on top of the Member Profile Modal */}
          {isAddMemberModalOpen && (
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { zIndex: 9999, elevation: 9999 },
              ]}
              pointerEvents="box-none"
            >
              {renderRegistrationFormSheet()}
            </Animated.View>
          )}

          {/* CHANGES SAVED OVERLAY: Renders on top of the open Member Profile Modal */}
          <MemberRegisteredSuccessModal
            inline
            visible={successModalVisible}
            data={successModalData}
            isDark={isDark}
            onClose={() => {
              setSuccessModalVisible(false);
              setSuccessModalData(null);
            }}
          />

          {/* DOWNLOAD CONFIRMATION OVERLAY */}
          {downloadConfirmTarget && (
            <View
              style={[
                styles.docSourceOverlay,
                {
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  zIndex: 999999,
                  elevation: 999999,
                },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => !isDownloadingFile && closeDownloadConfirmModal()}>
                <Animated.View
                  style={[
                    styles.docSourceBackdrop,
                    { opacity: downloadConfirmBackdropAnim },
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
                    transform: [{ translateY: downloadConfirmSlideAnim }],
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
                    Download {downloadConfirmTarget.title}?
                  </Text>
                  <Text
                    style={[
                      styles.docSourceSubtitle,
                      { color: isDark ? '#94A3B8' : '#64748B' },
                    ]}
                  >
                    This will download and save the {downloadConfirmTarget.kind === 'pdf' ? 'PDF document' : 'image'} to your device.
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                  <TouchableOpacity
                    style={[
                      styles.docSourceCancelBtn,
                      {
                        flex: 1,
                        backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => closeDownloadConfirmModal()}
                    disabled={isDownloadingFile}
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
                  <TouchableOpacity
                    style={[
                      styles.docSourceCancelBtn,
                      {
                        flex: 1.2,
                        backgroundColor: '#2563EB',
                        borderColor: '#2563EB',
                        flexDirection: 'row',
                        gap: 8,
                      },
                    ]}
                    onPress={executeConfirmedDownload}
                    disabled={isDownloadingFile}
                    activeOpacity={0.85}
                  >
                    {isDownloadingFile ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Download size={16} color="#FFFFFF" strokeWidth={2.4} />
                        <Text style={[styles.docSourceCancelText, { color: '#FFFFFF' }]}>
                          Download
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </View>
          )}
        </View>
      </Modal>
      )}



      {/* 3. Members List (Paginated: 10 per page) */}
      {!showFullPageWireframe && (
        <>
      {showListWireframe ? (
        <InPlaceMembersListWireframe isDark={isDark} count={4} />
      ) : paginatedMembers.length === 0 ? (
        <View style={[styles.emptyContainer, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <Users size={32} color={isDark ? '#475569' : '#CBD5E1'} strokeWidth={1.5} />
          <Text style={[styles.emptyTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
            No members found
          </Text>
          <Text style={[styles.emptySubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
            {search ? `No members match "${search}".` : 'No members found under this status filter.'}
          </Text>
        </View>
      ) : (
        <View style={styles.membersList}>
          {paginatedMembers.map((member: GymMemberSummary) => {
            const statusStyle = getStatusColor(member.membershipStatus);
            const joinedText = member.joinedAt
              ? new Date(member.joinedAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
              : 'N/A';

            return (
              <View
                key={member.id}
                style={[
                  styles.memberCard,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {/* Top Row: Avatar + Name/Code */}
                <View style={styles.memberTopRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedMemberForView(member);
                      setIsViewMemberModalOpen(true);
                    }}
                    activeOpacity={0.8}
                    style={{ borderRadius: 21 }}
                  >
                    <Avatar
                      name={member.fullName}
                      photoUrl={member.profilePhotoUrl}
                      gender={(member as any).gender}
                      size="md"
                      showStatusDot={false}
                    />
                  </TouchableOpacity>

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.memberName, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                      {member.fullName}
                    </Text>
                    <Text style={[styles.memberCode, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {member.memberCode} · Joined {joinedText}
                    </Text>
                  </View>
                </View>

                {/* Info Bar: Membership Expiration / Validity */}
                {member.expiresAt ? (
                  <View style={[styles.infoBar, { borderTopColor: isDark ? '#334155' : '#F1F5F9' }]}>
                    <Text style={[styles.infoText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      Validity: <Text style={{ fontWeight: '700', color: isDark ? '#F8FAFC' : '#0F172A' }}>Expires {new Date(member.expiresAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
                    </Text>
                  </View>
                ) : null}

                {/* Bottom Actions: View Profile (Clean View Button), Call, WhatsApp, Email */}
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.viewProfileBtn, { backgroundColor: '#0F172A' }]}
                    onPress={() => {
                      setSelectedMemberForView(member);
                      setIsViewMemberModalOpen(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Eye size={13} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.viewProfileBtnText}>View</Text>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    {/* 1. Phone Call Button */}
                    {member.phone && member.phone !== '0000000000' && (
                      <TouchableOpacity
                        style={[styles.quickActionBtn, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                        onPress={() => handlePhoneCall(member.phone)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Phone size={13} color={isDark ? '#E2E8F0' : '#475569'} strokeWidth={2} />
                      </TouchableOpacity>
                    )}

                    {/* 2. Email Button */}
                    {member.email ? (
                      <TouchableOpacity
                        style={[styles.quickActionBtn, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                        onPress={() => handleSendEmail(member.email, member.fullName)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Mail size={13} color={isDark ? '#E2E8F0' : '#475569'} strokeWidth={2} />
                      </TouchableOpacity>
                    ) : null}

                    {/* 3. Official WhatsApp PNG Button */}
                    {member.phone && member.phone !== '0000000000' && (
                      <TouchableOpacity
                        style={[styles.whatsappActionBtn, { backgroundColor: '#25D366', borderColor: '#20BA5A' }]}
                        onPress={() => handleWhatsApp(member.alternatePhone || member.phone)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        activeOpacity={0.8}
                      >
                        <Image
                          source={require('../../assets/whatsapp-logo.png')}
                          style={{ width: 17, height: 17 }}
                          resizeMode="contain"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* 4. Pagination Controls Bar (10 members per page) */}
      {allMembers.length > ITEMS_PER_PAGE && (
        <View style={styles.paginationContainer}>
          <TouchableOpacity
            style={[
              styles.pageBtn,
              validCurrentPage <= 1 && styles.pageBtnDisabled,
              { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
            ]}
            onPress={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={validCurrentPage <= 1}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.pageBtnText,
                { color: validCurrentPage <= 1 ? (isDark ? '#475569' : '#94A3B8') : (isDark ? '#F8FAFC' : '#0F172A') },
              ]}
            >
              ← Prev
            </Text>
          </TouchableOpacity>

          <View style={styles.pageInfoBox}>
            <Text style={[styles.pageInfoText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
              Page <Text style={{ fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>{String(validCurrentPage).padStart(2, '0')}</Text>/<Text style={{ fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>{String(totalPages).padStart(2, '0')}</Text>
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.pageBtn,
              validCurrentPage >= totalPages && styles.pageBtnDisabled,
              { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' },
            ]}
            onPress={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={validCurrentPage >= totalPages}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.pageBtnText,
                { color: validCurrentPage >= totalPages ? (isDark ? '#475569' : '#94A3B8') : (isDark ? '#F8FAFC' : '#0F172A') },
              ]}
            >
              Next →
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 5. Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>
        </>
      )}

      {/* 6. Custom Device Permission Access Request Modal */}
      <PermissionAccessModal
        visible={permissionModalVisible}
        type={permissionModalType}
        isDark={isDark}
        canAskAgain={permissionCanAskAgain}
        onClose={() => setPermissionModalVisible(false)}
        onGrantPermission={async () => {
          if (pendingPermissionActionRef.current) {
            await pendingPermissionActionRef.current();
          }
        }}
      />

      {/* 6B. Unified Bottom-to-Top Delete Confirm & "Moved to Past Members" Modal (fallback when profile modal is closed) */}
      {isDeleteModalOpen && !isViewMemberModalOpen && (
        <Modal
          visible={isDeleteModalOpen && !isViewMemberModalOpen}
          transparent
          animationType="none"
          onRequestClose={isDeletingMember ? undefined : closeDeleteModal}
        >
          {renderDeleteBottomSheet()}
        </Modal>
      )}

      {/* 7. Member Registered / Updated Success Modal (Custom Bottom-Sheet) */}
      {!isViewMemberModalOpen && (
        <MemberRegisteredSuccessModal
          visible={successModalVisible}
          data={successModalData}
          isDark={isDark}
          onClose={() => {
            setSuccessModalVisible(false);
            setSuccessModalData(null);
          }}
          onDismissed={() => {
            if (pendingManualBillTarget) {
              const target = pendingManualBillTarget;
              setPendingManualBillTarget(null);
              openManualBillModal(target);
            }
          }}
          onViewProfile={(memberId) => {
            const found = allMembers.find((m) => m.id === memberId);
            if (found) {
              setSelectedMemberForView(found);
              setIsViewMemberModalOpen(true);
            }
          }}
        />
      )}

      {/* 8. Manual Bill Dispatch Modal (Shown when WhatsApp / Email automated line is inactive) */}
      {isManualBillModalOpen && manualBillTarget && (
        <Modal
          visible={isManualBillModalOpen}
          transparent
          animationType="none"
          onRequestClose={closeManualBillModal}
          statusBarTranslucent
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <TouchableWithoutFeedback onPress={closeManualBillModal}>
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: 'rgba(0,0,0,0.52)', opacity: manualBillBackdropAnim },
                ]}
              />
            </TouchableWithoutFeedback>

            <Animated.View
              style={[
                {
                  borderTopLeftRadius: 22,
                  borderTopRightRadius: 22,
                  borderTopWidth: 1.5,
                  borderLeftWidth: 1.5,
                  borderRightWidth: 1.5,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  paddingHorizontal: 18,
                  paddingTop: 10,
                  paddingBottom: Math.max(insets.bottom + 14, 28),
                  transform: [{ translateY: manualBillSheetAnim }],
                },
              ]}
            >
              <View style={{ alignItems: 'center', paddingVertical: 5 }}>
                <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: isDark ? '#334155' : '#CBD5E1' }} />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 10 }}>
                  <Receipt size={22} color={isDark ? '#34D399' : '#059669'} strokeWidth={2.3} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669', letterSpacing: 1 }}>
                      DIGITAL RECEIPT
                    </Text>
                    <Text style={{ fontSize: 18, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 1 }}>
                      Send Bill Manually
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={closeManualBillModal}
                  style={[
                    styles.modalCloseSquare,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#CBD5E1',
                    },
                  ]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              <View
                style={{
                  borderRadius: 14,
                  borderWidth: 1.5,
                  padding: 13,
                  marginBottom: 14,
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#CBD5E1',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15.5, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }} numberOfLines={1}>
                      {manualBillTarget.memberName}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }} numberOfLines={1}>
                      {manualBillTarget.planName}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 16.5, fontWeight: '900', color: isDark ? '#34D399' : '#059669' }}>
                      ₹{manualBillTarget.totalAmount.toLocaleString('en-IN')}
                    </Text>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                      {manualBillTarget.paymentMethod}
                    </Text>
                  </View>
                </View>

                <View style={{ height: 1, backgroundColor: isDark ? '#334155' : '#E2E8F0' }} />

                <Text style={{ fontSize: 11.5, fontWeight: '500', color: isDark ? '#CBD5E1' : '#475569' }} numberOfLines={1}>
                  Automated line offline. Share PDF receipt below.
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    height: 46,
                    borderRadius: 11,
                    backgroundColor: '#059669',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                  onPress={() => {
                    let digits = String(manualBillTarget.phone || '').replace(/[^0-9]/g, '');
                    if (digits.length === 10) digits = `91${digits}`;
                    const encoded = encodeURIComponent(manualBillTarget.billText);
                    if (digits) {
                      const appUrl = `whatsapp://send?phone=${digits}&text=${encoded}`;
                      Linking.openURL(appUrl).catch(() => {
                        Linking.openURL(`https://wa.me/${digits}?text=${encoded}`).catch(() => {});
                      });
                    } else {
                      Linking.openURL(`https://wa.me/?text=${encoded}`).catch(() => {});
                    }
                  }}
                  activeOpacity={0.85}
                >
                  <MessageCircle size={17} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
                    Send WhatsApp
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    height: 46,
                    borderRadius: 11,
                    backgroundColor: '#2563EB',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                  onPress={() => {
                    const mailUrl = `mailto:${manualBillTarget.email || ''}?subject=${encodeURIComponent(
                      manualBillTarget.emailSubject
                    )}&body=${encodeURIComponent(manualBillTarget.emailBodyText || manualBillTarget.billText)}`;
                    Linking.openURL(mailUrl).catch(() => {});
                  }}
                  activeOpacity={0.85}
                >
                  <Mail size={17} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
                    Send Email
                  </Text>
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
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: layout.bottomNavHeight + 64, // Ensures full clearance above floating/bottom nav
  },
  headerCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 20,
    minHeight: 96,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  watermarkLogo: {
    position: 'absolute',
    right: 6,
    bottom: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerOverline: {
    color: '#FB923C',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 3,
  },
  /* Professional Add New Member Action Card with Sculpted Cutout */
  addNewMemberOuterWrapper: {
    marginBottom: 16,
    position: 'relative',
    overflow: 'visible',
  },
  addNewMemberBanner: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
    paddingRight: 10,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 74,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  addMemberWatermark: {
    position: 'absolute',
    bottom: -6,
    left: 4,
    opacity: 0.6,
  },
  addMemberLeftContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginRight: 10,
  },
  addMemberModernIconWrapper: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 2,
  },
  addMemberTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  addMemberSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  /* Sculpted Inset Cutout Pocket hugging the Squared Button */
  buttonCutoutPocket: {
    padding: 3,
    borderRadius: 8,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  /* New Registration Bottom Sheet Modal Styles (Desktop Replica) */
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
  modalCloseSquare: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registrationTagsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
  },
  registrationTagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  registrationTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  formErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    marginBottom: 12,
  },
  formErrorBannerText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  registrationScrollView: {
    flex: 1,
  },
  registrationScrollContent: {
    paddingTop: 4,
    paddingBottom: 60,
    paddingHorizontal: 6,
    gap: 16,
  },
  formSectionBox: {
    gap: 12,
  },
  formField: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  formInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    fontSize: 13.5,
  },
  formRowTwoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  formRowThreeCol: {
    flexDirection: 'row',
    gap: 10,
  },
  genderTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderTabBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderTabText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  metricInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderWidth: 1,
    borderRadius: 9,
    overflow: 'hidden',
  },
  metricInputField: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 13.5,
  },
  metricUnitTouchArea: {
    height: '100%',
    paddingHorizontal: 12,
    minWidth: 42,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#EA580C',
  },
  metricUnitBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  /* Professional Plan Selection & Membership Planning Styles (Matching Document Upload Theme) */
  /* Plan Square Cards Layout (Side-by-Side & Horizontal Scrollable) */
  planSquareRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  planSquareCard: {
    borderRadius: 14,
    borderWidth: 1.2,
    padding: 12,
    minHeight: 142,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  planSquareRadio: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planSquareActionBtn: {
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planSquareActionText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  planDottedCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 12,
    minHeight: 142,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planDottedIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Official Tax Invoice & Bill Breakdown Styles */
  proBillCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  proBillWatermark: {
    position: 'absolute',
    right: -25,
    bottom: -30,
    opacity: 0.95,
  },
  proBillHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  proBillReceiptBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
  },
  proBillReceiptText: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  proBillColumnsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 4,
  },
  proBillColTitle: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  proBillTable: {
    gap: 0,
  },
  proBillTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  proBillItemName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  proBillItemSub: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  proBillItemPrice: {
    fontSize: 13,
    fontWeight: '800',
  },
  proBillTotalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 12,
  },
  proBillTotalLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  proBillTotalSub: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  proBillTotalNumber: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  proSurfaceCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  proIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proSectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  proSectionHeaderDesc: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  proToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  proInlineWaiveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  proInlineWaiveText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  proInputWrapper: {
    flex: 1.1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 8,
  },
  proInputPrefix: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#64748B',
    marginRight: 3,
  },
  proInputFieldText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    padding: 0,
  },
  proPresetPill: {
    paddingHorizontal: 7.5,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proPresetPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  proMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
  },
  proMetaPillText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  proCardActionBtn: {
    paddingVertical: 7,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proCardActionBtnText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  proAddonItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8.5,
    borderWidth: 1,
    gap: 9,
  },
  proAddonTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  proAddonSub: {
    fontSize: 9.5,
    marginTop: 1,
  },
  proAddonFeeBadge: {
    paddingHorizontal: 6.5,
    paddingVertical: 2.5,
    borderRadius: 5,
    borderWidth: 1,
  },
  proAddonFeeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  proAddCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 4,
  },
  proAddCustomBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
    planSelectorCard: {
    width: 135,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.2,
    gap: 4,
  },
  planSelectorTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  planSelectorPrice: {
    fontSize: 15,
    fontWeight: '900',
  },
  planSelectorDuration: {
    fontSize: 11,
    fontWeight: '600',
  },
  consentToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  consentCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentHeadlineText: {
    fontSize: 12,
    fontWeight: '600',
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
    height: 44,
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
    height: 44,
    backgroundColor: '#0F172A',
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
  registrationSubmitBtnDisabled: {
    backgroundColor: '#334155',
    opacity: 0.45,
    shadowOpacity: 0,
    elevation: 0,
  },
  registrationSubmitBtnTextDisabled: {
    color: '#94A3B8',
  },
  /* In-Modal Professional Camera Screen Styles */
  cameraLiveContainer: {
    width: '100%',
    height: 445,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  cameraViewfinderScreen: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000000',
    justifyContent: 'space-between',
  },
  cameraLiveFeed: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  cameraFlashOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    zIndex: 99,
  },
  cameraHudHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    zIndex: 10,
  },
  cameraStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cameraLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },
  cameraLiveStatusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  cameraHudIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraReticleContainer: {
    position: 'absolute',
    top: 55,
    bottom: 85,
    left: 18,
    right: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleCornerTL: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 26,
    height: 26,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderColor: '#EA580C',
  },
  reticleCornerTR: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 26,
    height: 26,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
    borderColor: '#EA580C',
  },
  reticleCornerBL: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 26,
    height: 26,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
    borderColor: '#EA580C',
  },
  reticleCornerBR: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
    borderColor: '#EA580C',
  },
  portraitOvalGuideline: {
    width: 155,
    height: 200,
    borderRadius: 77.5,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    borderStyle: 'dashed',
  },
  reticleGuidanceText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 12,
    letterSpacing: 0.2,
    textShadowColor: '#000',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  cameraHudFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 16,
    zIndex: 10,
  },
  cameraShutterOuterRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  cameraShutterInnerCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#EA580C',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  /* Professional Page 2 Photo Studio Styles */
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
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  proSubtitle: {
    fontSize: 11,
    fontWeight: '400',
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 15,
  },
  proActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginTop: 18,
  },
  proPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 9,
  },
  proPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  proSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 9,
    borderWidth: 1,
  },
  proSecondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  proDeleteBtn: {
    width: 42,
    height: 42,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  /* FAQ Accordion Styles matching Security Policy */
  faqAccordionCard: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  faqHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  faqQuestionText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  faqAnswerBody: {
    paddingHorizontal: 12,
    paddingBottom: 11,
    paddingTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148, 163, 184, 0.2)',
  },
  faqAnswerText: {
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 16,
  },
  /* Page 3 Communication Hub-Styled Document Cards */
  docCardsGrid: {
    gap: 12,
    paddingHorizontal: 5,
    overflow: 'visible',
  },
  docCardsRow: {
    flexDirection: 'row',
    gap: 10,
    overflow: 'visible',
  },
  docCommCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 140,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  docCommCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  docCommDesc: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
    marginBottom: 8,
  },
  docCommActionBtn: {
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCommActionBtnText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  docUploadedFileBox: {
    marginTop: 10,
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.32)',
    borderWidth: 1,
    borderRadius: 3,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 30,
    justifyContent: 'center',
  },
  docUploadedFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 0,
  },
  docUploadedFileName: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  docUploadedRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docUploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  docUploadIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCardTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  docCardSubtitle: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2,
  },
  requiredPill: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  requiredPillText: {
    color: '#EF4444',
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  docTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  docTriggerBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: '500',
    lineHeight: 14,
  },
  /* Page 4 & 5 Controls & Billing Styles */
  controlBoxCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  miniIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBoxTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  controlBoxSubtitle: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  discretionaryBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  discretionaryBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
  },
  priceInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  currencyPrefix: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
    marginRight: 4,
  },
  priceInputNumber: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    padding: 0,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  presetChipActive: {
    backgroundColor: '#0F172A',
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  presetChipTextActive: {
    color: '#FFFFFF',
  },
  addonRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 6,
  },
  addonNameText: {
    fontSize: 12,
    fontWeight: '700',
  },
  addonFeeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  addCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 8,
  },
  addCustomBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#6366F1',
  },
  invoiceItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceItemName: {
    fontSize: 12,
    fontWeight: '700',
  },
  invoiceItemSub: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  invoiceItemAmount: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  totalAmountPayableBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 10,
  },
  totalLabel: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  totalSubtext: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  totalBigAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#059669',
  },
  paymentModeOptionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  paymentModeDisabled: {
    opacity: 0.55,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
  },
  paymentModeIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentModeTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  paymentModeSubtitle: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  tagDirectDesk: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagDirectDeskText: {
    color: '#059669',
    fontSize: 9.5,
    fontWeight: '800',
  },
  tagInstant: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagInstantText: {
    color: '#4F46E5',
    fontSize: 9.5,
    fontWeight: '800',
  },
  tagComingSoon: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagComingSoonText: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '800',
  },
  qrOverlayBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 10,
  },
  qrInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qrCodeBox: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  qrLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  greenPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  qrLiveText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#059669',
  },
  qrBeneficiaryTitle: {
    fontSize: 11,
    fontWeight: '800',
  },
  qrBeneficiaryName: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  qrBeneficiaryVpa: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  appPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  appPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#475569',
  },
  qrHelpNote: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 8,
  },
  automatedBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  automatedBadgeText: {
    color: '#059669',
    fontSize: 9.5,
    fontWeight: '800',
  },
  /* Squared Add Member Button with 5px Corner Curves */
  addMemberSquaredBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
    elevation: 2,
  },
  addMemberCtaText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
  },
  activeTotalBadge: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeTotalText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  dropdownSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 12,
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
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginBottom: 16,
  },
  modalHeaderIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modalSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  modalCloseCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownOptionsContainer: {
    gap: 9,
  },
  dropdownOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.2,
  },
  optionIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBadge: {
    backgroundColor: '#EA580C',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  primaryBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  dropdownOptionLabel: {
    fontSize: 14,
    letterSpacing: -0.2,
  },
  dropdownOptionDesc: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '500',
  },
  selectedCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  unselectedCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.8,
    marginLeft: 8,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyContainer: {
    padding: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  membersList: {
    gap: 10,
  },
  memberCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberName: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  memberCode: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  infoBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  infoText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  viewProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  viewProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  quickActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  whatsappActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  pageBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  pageBtnDisabled: {
    opacity: 0.45,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pageInfoBox: {
    alignItems: 'center',
  },
  pageInfoText: {
    fontSize: 12,
  },
  pageSubText: {
    fontSize: 10.5,
    marginTop: 1,
  },
  /* Luxury Profile Card Modal (Direct 1:1 Desktop Architecture & UX/UI) */
  luxuryModalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  luxuryProfileCard: {
    position: 'relative',
    width: '94%',
    maxWidth: 350,
    aspectRatio: 0.68,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: '#111111',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
    flexDirection: 'column',
  },
  luxuryProfileCardInnerBorder: {
    position: 'absolute',
    top: 14,
    bottom: 14,
    left: 14,
    right: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 36,
    zIndex: 30,
    pointerEvents: 'none',
  },
  btnCardTopClose: {
    position: 'absolute',
    top: 24,
    right: 24,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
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
    paddingHorizontal: 28,
    paddingBottom: 28,
    zIndex: 20,
    justifyContent: 'flex-end',
  },
  cardContent: {
    gap: 8,
  },
  cardIdentity: {
    marginBottom: 12,
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  cardName: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
    lineHeight: 31,
    flexShrink: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
  },
  cardVerifyCheck: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBio: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 18.5,
    fontWeight: '400',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  cardFooterRefined: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  cardStats: {
    flexDirection: 'row',
    gap: 20,
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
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
  /* Member Intelligence Dashboard Modal Styles (Desktop 1:1 Match) */
  profileDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    width: '94%',
    maxWidth: 350,
  },
  profileDeleteBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#EF4444',
    letterSpacing: 0.3,
  },
  dashMainHeaderBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  dashMemberFullName: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  dashBadgeId: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  dashBadgeIdText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  dashStatusBadgeActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 99,
  },
  dashStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#059669',
  },
  dashStatusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.3,
  },
  // Executive Dossier Spec Styles (Bold & Professional)
  dossierHeaderBox: {
    padding: 16,
    borderRadius: 8,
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
    fontSize: 22,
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
    borderRadius: 4,
  },
  dossierIdBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 0.8,
  },
  dossierStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
  },
  dossierStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  dossierStatusText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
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
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  dossierSectionCard: {
    borderRadius: 8,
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
  dossierTableCellThird: {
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
  dossierDocVerifiedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  dossierDocVerifiedText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  dossierDocPendingBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  dossierDocPendingText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D97706',
  },
  dossierDocSignedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  dossierDocSignedText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
  },
  dashDocSignedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dashPanelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    columnGap: 16,
  },
  dashGridCol: {
    width: '46%',
    gap: 3,
  },
  dashDataLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dashDataValue: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  dashMemberIdPill: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  dashMemberIdPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 0.5,
  },
  dashPlanDistinguishedBadge: {
    backgroundColor: '#F5F3FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  dashPlanDistinguishedText: {
    color: '#4F46E5',
    fontSize: 11.5,
    fontWeight: '800',
  },
  dashRemainingDaysPill: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  dashRemainingDaysText: {
    color: '#4F46E5',
    fontSize: 11.5,
    fontWeight: '800',
  },
  dashDocGridContainer: {
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 12,
  },
  dashDocViewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  dashDocRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 12,
  },
  dashDocCard: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  dashDocCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dashDocIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashDocName: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  dashDocSublabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  dashDocStatusVerified: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.3,
  },
  dashDocStatusPending: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 0.3,
  },
  dashDocStatusSigned: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.3,
  },
  viewMemberBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
  },
  viewMemberDeleteBtn: {
    flex: 0.8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  viewMemberDeleteBtnText: {
    color: '#EF4444',
    fontSize: 13.5,
    fontWeight: '700',
  },
  viewMemberEditBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0F172A',
  },
  viewMemberEditBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  /* ───────────────────────────────────────────────────────────── */
  /* SETUP GUIDE STYLE DELETION CONFIRMATION MODAL STYLES         */
  /* ───────────────────────────────────────────────────────────── */
  setupGuideModalContainer: {
    width: '90%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  setupGuideCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 20,
    position: 'relative',
  },
  setupGuideCloseBtn: {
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
  setupGuideKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  setupGuideKickerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: '#FEE2E2',
  },
  setupGuideKickerText: {
    color: '#DC2626',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  setupGuideTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  setupGuideSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 14,
  },
  compactSecurityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 18,
  },
  compactSecurityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#DC2626',
  },
  compactSecurityText: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  setupGuideActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  setupGuideCancelBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupGuideCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  setupGuideDeleteBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  setupGuideDeleteBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  /* Bottom-to-Top "Moved to Past Members" Sheet */
  movedToPastModalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  movedToPastSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 20,
    position: 'relative',
  },
  movedToPastHandleBar: {
    alignItems: 'center',
    marginBottom: 14,
  },
  movedToPastHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  movedToPastCloseBtn: {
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
  movedToPastKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  movedToPastTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  movedToPastSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 18,
    marginBottom: 14,
  },
  movedToPastSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dotted',
    marginBottom: 16,
  },
  movedToPastSummaryName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  movedToPastSummaryMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  movedToPastDoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 10,
  },
  movedToPastDoneBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  vaultModalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  vaultModalIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultModalSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  vaultModalImageWrap: {
    height: 236,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 14,
    padding: 8,
  },
  vaultModalImage: {
    width: '100%',
    height: 180,
    borderRadius: 8,
  },
  vaultModalMetaCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dotted',
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 16,
  },
  vaultModalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 9,
  },
  vaultModalMetaLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  vaultModalMetaValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '700',
  },
  vaultModalMetaDivider: {
    height: 1,
  },
  vaultModalEmptyCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dotted',
    paddingHorizontal: 18,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  vaultModalEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  vaultModalEmptyDesc: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 18,
    textAlign: 'center',
  },
  vaultModalPdfWrap: {
    flex: 1,
    minHeight: 340,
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
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  pdfFullscreenActionsRow: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pdfFullscreenTriggerBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  pdfFullscreenOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999999,
    elevation: 999999,
  },
  pdfFullscreenCloseBtn: {
    position: 'absolute',
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 8,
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
});


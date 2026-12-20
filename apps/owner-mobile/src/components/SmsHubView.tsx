/**
 * GymDeck Owner Mobile - SMS Line Workspace
 *
 * Clean, modern, and well-organized DLT SMS Gateway workspace matching the
 * visual hierarchy, ergonomics, and tactile polish of WhatsApp Line & Email Line:
 *
 * 1. Signature Cobalt/Sky Carrier Hero Command Card:
 *    - Sculpted top-middle cutout notch
 *    - Deep Cobalt-to-Sky gradient (#0F172A -> #1D4ED8 -> #0284C7)
 *    - Subtle watermark SMS vector & DLT Sender ID badge (GYMDCK)
 *    - Animated Sync button
 * 2. High-Impact 3-Tile Stats Strip (DISPATCHED, DELIVERY RATE, CREDITS LEFT)
 * 3. Tactile Segmented Tab Switcher [Broadcast, Automations, Logs]
 * 4. 4-Step Broadcast Composer:
 *    - Step 1: Campaign Intent & DLT Template Preset Picker
 *    - Step 2: Target Audience Segment Pills & Multi-Select Member Directory
 *    - Step 3: SMS Editor with Smart Variable Chips & Live GSM-7/Unicode Segment Counter
 *    - Step 4: Authentic Carrier SMS Bubble Preview + Prominent Dispatch Action
 * 5. Automations Tab: Pre-built DLT SMS triggers with toggle switches & expandable previews
 * 6. Logs Tab: Filterable transmission ledger with Delivery Inspection drilldown modal
 * 7. BrandSignatureFooter with bottom nav clearance
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Animated,
  Switch,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
} from 'react-native';
import Svg, { Path, Circle, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  MessageSquare,
  Send,
  Bell,
  History,
  RefreshCw,
  ShieldCheck,
  CheckCheck,
  Clock,
  Megaphone,
  Users,
  ChevronDown,
  ChevronUp,
  Search,
  Check,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  X,
  Zap,
  Sparkles,
  FileText,
  Smartphone,
  Filter,
  Calendar,
  Hash,
  Radio,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { useAuthStore } from '../store/authStore';
import { OwnerMembersService } from '../services/api/ownerMembersService';
import { LocalDatabaseManager } from '../database/LocalDatabaseManager';
import { MemberRepository } from '../database/repositories/MemberRepository';
import { Avatar, WorkspaceHubWireframe } from './ui';
import { ComingSoonCutoutOverlay } from './ui/ComingSoonCutoutOverlay';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme/spacing';

interface SmsHubViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

const smsStorage = new MMKV({ id: 'gymdeck_sms_line_storage' });
const SMS_LOGS_KEY = 'gymdeck_sms_logs_v1';
const SMS_AUTOMATIONS_KEY = 'gymdeck_sms_automations_v1';

const TABS = [
  { id: 'compose', label: 'Broadcast', icon: Send },
  { id: 'automation', label: 'Automations', icon: Bell },
  { id: 'history', label: 'Logs', icon: History },
] as const;

interface SmsCampaignPreset {
  id: string;
  label: string;
  desc: string;
  badge: string;
  dltCategory: 'Transactional' | 'Service Implicit' | 'Service Explicit';
  dltTemplateId: string;
  icon: any;
  body: string;
}

const SMS_CAMPAIGN_PRESETS: SmsCampaignPreset[] = [
  {
    id: 'renewal',
    label: 'Renewal Alert',
    desc: 'Membership expiry reminder before due date',
    badge: 'Urgent',
    dltCategory: 'Service Implicit',
    dltTemplateId: 'DLT-11071689012',
    icon: Clock,
    body: 'Hi {{member_name}}, your {{plan_name}} at {{gym_name}} expires on {{expiry_date}}. Renew at the front desk or app to keep access active. - GYMDCK',
  },
  {
    id: 'receipt',
    label: 'Fee Receipt',
    desc: 'Instant payment confirmation & balance update',
    badge: 'Billing',
    dltCategory: 'Transactional',
    dltTemplateId: 'DLT-11071689045',
    icon: CreditCard,
    body: 'Payment received! Thank you {{member_name}} for paying {{due_amount}} at {{gym_name}}. Your {{plan_name}} is active until {{expiry_date}}. - GYMDCK',
  },
  {
    id: 'announcement',
    label: 'Facility Notice',
    desc: 'Holiday hours, maintenance & schedule alerts',
    badge: 'Broadcast',
    dltCategory: 'Service Implicit',
    dltTemplateId: 'DLT-11071689088',
    icon: Megaphone,
    body: 'Notice from {{gym_name}}: Please check updated gym hours and schedule updates in your Member App. Thank you, {{member_name}}! - GYMDCK',
  },
  {
    id: 'overdue',
    label: 'Overdue Reminder',
    desc: 'Polite pending fee follow-up SMS',
    badge: 'Recovery',
    dltCategory: 'Service Implicit',
    dltTemplateId: 'DLT-11071689104',
    icon: AlertCircle,
    body: 'Reminder from {{gym_name}}: {{member_name}}, you have a pending balance of {{due_amount}} for {{plan_name}}. Please clear dues at reception. - GYMDCK',
  },
  {
    id: 'custom',
    label: 'Custom DLT SMS',
    desc: 'Compose a custom carrier-approved message',
    badge: 'Custom',
    dltCategory: 'Service Explicit',
    dltTemplateId: 'DLT-11071689999',
    icon: FileText,
    body: 'Hi {{member_name}}, ',
  },
];

const AUDIENCE_SEGMENTS = [
  { id: 'all', label: 'All Active', desc: 'All active members with valid phone' },
  { id: 'expiring', label: 'Expiring Soon', desc: 'Renewals due within 7 days' },
  { id: 'due', label: 'Payment Due', desc: 'Members with pending balance' },
  { id: 'custom', label: 'Custom Select', desc: 'Pick specific recipients' },
] as const;

const SMART_VARIABLES = [
  { token: '{{member_name}}', label: 'Member' },
  { token: '{{gym_name}}', label: 'Gym' },
  { token: '{{plan_name}}', label: 'Plan' },
  { token: '{{expiry_date}}', label: 'Expiry' },
  { token: '{{due_amount}}', label: 'Amount' },
];

interface SmsMemberItem {
  id: string;
  name: string;
  phone: string;
  status: string;
  planName?: string;
  expiryDate?: string;
  dueAmount?: number;
  avatarUrl?: string;
}

interface SmsAutomationItem {
  id: string;
  title: string;
  description: string;
  triggerLabel: string;
  dltId: string;
  enabled: boolean;
  sampleText: string;
}

interface SmsDispatchLog {
  id: string;
  title: string;
  dltTemplateId: string;
  senderId: string;
  body: string;
  recipientCount: number;
  segmentsPerMsg: number;
  creditsUsed: number;
  status: 'DELIVERED' | 'QUEUED' | 'FAILED';
  createdAt: string;
  recipientsPreview: string[];
}

const DEFAULT_AUTOMATIONS: SmsAutomationItem[] = [
  {
    id: 'auto-receipt',
    title: 'Instant Fee Receipt SMS',
    description: 'Sends a DLT transactional SMS immediately when a payment is recorded.',
    triggerLabel: 'On Payment Collected',
    dltId: 'DLT-9045',
    enabled: true,
    sampleText: 'Payment received! Thank you {{member_name}} for paying {{due_amount}} at {{gym_name}}.',
  },
  {
    id: 'auto-expiry-3d',
    title: '3-Day Expiry Alert',
    description: 'Notifies members 3 days before their active membership plan expires.',
    triggerLabel: '3 Days Before Expiry',
    dltId: 'DLT-9012',
    enabled: true,
    sampleText: 'Hi {{member_name}}, your {{plan_name}} at {{gym_name}} expires on {{expiry_date}}. Renew soon!',
  },
  {
    id: 'auto-overdue',
    title: 'Overdue Balance Follow-up',
    description: 'Sends a polite payment reminder 48 hours after a due date is missed.',
    triggerLabel: '48h After Due Date',
    dltId: 'DLT-9104',
    enabled: false,
    sampleText: 'Reminder from {{gym_name}}: {{member_name}}, pending balance of {{due_amount}} is due.',
  },
  {
    id: 'auto-welcome',
    title: 'Welcome & Check-In PIN',
    description: 'Dispatches onboarding link and QR check-in code to newly enrolled members.',
    triggerLabel: 'On Member Enrollment',
    dltId: 'DLT-9077',
    enabled: true,
    sampleText: 'Welcome to {{gym_name}}, {{member_name}}! Your membership is active. Show your QR at reception.',
  },
];

const INITIAL_LOGS: SmsDispatchLog[] = [
  {
    id: 'sms-log-1',
    title: 'Renewal Alert',
    dltTemplateId: 'DLT-11071689012',
    senderId: 'GYMDCK',
    body: 'Hi Aarav, your Pro Annual Plan at GymDeck expires on 28 Dec. Renew at the front desk or app to keep access active. - GYMDCK',
    recipientCount: 14,
    segmentsPerMsg: 1,
    creditsUsed: 14,
    status: 'DELIVERED',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    recipientsPreview: ['Aarav Sharma', 'Riya Patel', 'Kabir Verma'],
  },
  {
    id: 'sms-log-2',
    title: 'Fee Receipt',
    dltTemplateId: 'DLT-11071689045',
    senderId: 'GYMDCK',
    body: 'Payment received! Thank you Rohan for paying ₹2,500 at GymDeck. Your Quarterly Plan is active until 20 Mar. - GYMDCK',
    recipientCount: 6,
    segmentsPerMsg: 1,
    creditsUsed: 6,
    status: 'DELIVERED',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    recipientsPreview: ['Rohan Mehta', 'Sneha Iyer'],
  },
];

/**
 * Compute SMS encoding (GSM-7 vs Unicode) and segment count.
 */
function analyzeSmsSegments(text: string): {
  length: number;
  isUnicode: boolean;
  perSegmentLimit: number;
  segments: number;
} {
  const length = text.length;
  // Basic GSM-7 check: ASCII printable + common GSM chars
  const isUnicode = /[^\x20-\x7E\r\n€£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|]/.test(text);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;

  if (length === 0) {
    return { length: 0, isUnicode, perSegmentLimit: singleLimit, segments: 1 };
  }
  const segments = length <= singleLimit ? 1 : Math.ceil(length / multiLimit);
  return {
    length,
    isUnicode,
    perSegmentLimit: segments === 1 ? singleLimit : multiLimit,
    segments,
  };
}

export const SmsHubView: React.FC<SmsHubViewProps> = ({ isDark = false }) => {
  const user = useAuthStore((s) => s.user);
  const gymName = user?.gymName || 'GymDeck Fitness';

  const [activeTab, setActiveTab] = useState<'compose' | 'automation' | 'history'>('compose');
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  // Composer State
  const [selectedPresetId, setSelectedPresetId] = useState<string>('renewal');
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [activeSegment, setActiveSegment] = useState<'all' | 'expiring' | 'due' | 'custom'>('all');
  const [messageBody, setMessageBody] = useState<string>(SMS_CAMPAIGN_PRESETS[0].body);
  const [members, setMembers] = useState<SmsMemberItem[]>([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [showMemberPickerModal, setShowMemberPickerModal] = useState(false);

  // Dispatch Modal
  const [dispatchModalStep, setDispatchModalStep] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [dispatchStatusMsg, setDispatchStatusMsg] = useState('');
  const [dispatchedCount, setDispatchedCount] = useState(0);

  // Automations State
  const [automations, setAutomations] = useState<SmsAutomationItem[]>(() => {
    try {
      const raw = smsStorage.getString(SMS_AUTOMATIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_AUTOMATIONS;
  });
  const [expandedAutoId, setExpandedAutoId] = useState<string | null>(null);

  // Logs State
  const [logs, setLogs] = useState<SmsDispatchLog[]>(() => {
    try {
      const raw = smsStorage.getString(SMS_LOGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_LOGS;
  });
  const [logStatusFilter, setLogStatusFilter] = useState<'ALL' | 'DELIVERED' | 'QUEUED' | 'FAILED'>('ALL');
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [inspectLog, setInspectLog] = useState<SmsDispatchLog | null>(null);

  // Toast State
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const syncSpinAnim = useRef(new Animated.Value(0)).current;

  const showToast = useCallback((msg: string) => {
    setToastNotice(msg);
    setTimeout(() => setToastNotice(null), 2600);
  }, []);

  // Persist automations & logs
  useEffect(() => {
    try {
      smsStorage.set(SMS_AUTOMATIONS_KEY, JSON.stringify(automations));
    } catch {
      // ignore
    }
  }, [automations]);

  useEffect(() => {
    try {
      smsStorage.set(SMS_LOGS_KEY, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs]);

  // Load members from API or local SQLite fallback
  const loadMembersData = useCallback(async () => {
    setIsSyncing(true);
    Animated.loop(
      Animated.timing(syncSpinAnim, { toValue: 1, duration: 700, useNativeDriver: true })
    ).start();

    try {
      let mapped: SmsMemberItem[] = [];
      try {
        const res = await OwnerMembersService.getMembers(undefined, 'ALL', 100, 0);
        if (res?.members?.length) {
          mapped = res.members
            .filter((m: any) => Boolean(m.phone || m.mobile))
            .map((m: any) => ({
              id: String(m.id),
              name: m.fullName || m.name || 'Member',
              phone: String(m.phone || m.mobile || ''),
              status: String(m.membershipStatus || m.status || 'ACTIVE').toUpperCase(),
              planName: m.planName || m.activePlanName || 'Membership',
              expiryDate: m.expiryDate || m.endDate || 'Upcoming',
              dueAmount: Number(m.pendingAmount || m.dueAmount || 0),
              avatarUrl: m.profilePhotoUrl || m.avatarUrl,
            }));
        }
      } catch {
        // Fallback to local SQLite
        const gymId = useAuthStore.getState().user?.gymId;
        const dbManager = LocalDatabaseManager.getInstance();
        if (gymId && dbManager.isOpen()) {
          const repo = new MemberRepository(dbManager);
          const localList = await repo.list({ gymId, limit: 100 });
          mapped = localList
            .filter((m: any) => Boolean(m.phone))
            .map((m: any) => ({
              id: String(m.id),
              name: m.name || 'Member',
              phone: String(m.phone || ''),
              status: String(m.status || 'ACTIVE').toUpperCase(),
              planName: 'Membership',
              expiryDate: 'Upcoming',
              dueAmount: 0,
              avatarUrl: m.profilePhotoUrl || undefined,
            }));
        }
      }
      setMembers(mapped);
    } finally {
      setLoading(false);
      setIsSyncing(false);
      syncSpinAnim.stopAnimation();
      syncSpinAnim.setValue(0);
    }
  }, [syncSpinAnim]);

  useEffect(() => {
    loadMembersData();
  }, [loadMembersData]);

  // Derived audience
  const segmentMembers = useMemo(() => {
    switch (activeSegment) {
      case 'expiring':
        return members.filter((m) => m.status.includes('EXPIR'));
      case 'due':
        return members.filter((m) => (m.dueAmount ?? 0) > 0 || m.status.includes('DUE'));
      case 'custom':
        return members.filter((m) => selectedMemberIds.includes(m.id));
      case 'all':
      default:
        return members.filter((m) => m.status !== 'INACTIVE');
    }
  }, [activeSegment, members, selectedMemberIds]);

  const filteredPickerMembers = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.phone.toLowerCase().includes(q)
    );
  }, [members, memberSearchQuery]);

  const activePreset = useMemo(
    () => SMS_CAMPAIGN_PRESETS.find((p) => p.id === selectedPresetId) || SMS_CAMPAIGN_PRESETS[0],
    [selectedPresetId]
  );

  const smsAnalysis = useMemo(() => analyzeSmsSegments(messageBody), [messageBody]);

  // Preview text with resolved variables
  const previewText = useMemo(() => {
    const sample = segmentMembers[0] || members[0];
    return messageBody
      .replace(/\{\{member_name\}\}/g, sample?.name?.split(' ')[0] || 'Aarav')
      .replace(/\{\{gym_name\}\}/g, gymName)
      .replace(/\{\{plan_name\}\}/g, sample?.planName || 'Pro Annual')
      .replace(/\{\{expiry_date\}\}/g, sample?.expiryDate || '31 Dec')
      .replace(/\{\{due_amount\}\}/g, sample?.dueAmount ? `₹${sample.dueAmount}` : '₹1,500');
  }, [messageBody, segmentMembers, members, gymName]);

  // Quota & Stats
  const totalCredits = 1000;
  const dispatchedCountTotal = useMemo(
    () => logs.reduce((acc, l) => acc + l.creditsUsed, 0),
    [logs]
  );
  const remainingCredits = Math.max(0, totalCredits - dispatchedCountTotal);
  const deliveryRate = useMemo(() => {
    if (logs.length === 0) return '100%';
    const delivered = logs.filter((l) => l.status === 'DELIVERED').length;
    return `${Math.round((delivered / logs.length) * 100)}%`;
  }, [logs]);

  const handleSelectPreset = (preset: SmsCampaignPreset) => {
    setSelectedPresetId(preset.id);
    setMessageBody(preset.body);
    setShowPresetModal(false);
  };

  const handleInsertVariable = (token: string) => {
    setMessageBody((prev) => `${prev}${prev.endsWith(' ') || prev.length === 0 ? '' : ' '}${token}`);
  };

  const toggleMemberSelect = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDispatchSms = async () => {
    if (!messageBody.trim()) {
      showToast('Enter an SMS message before dispatching');
      return;
    }
    const targetCount = Math.max(segmentMembers.length, activeSegment === 'custom' ? 0 : 1);
    if (activeSegment === 'custom' && selectedMemberIds.length === 0) {
      showToast('Select at least one recipient');
      return;
    }

    const totalCost = targetCount * smsAnalysis.segments;
    setDispatchedCount(targetCount);
    setDispatchModalStep('sending');

    setTimeout(() => {
      const newLog: SmsDispatchLog = {
        id: `sms-${Date.now().toString(36)}`,
        title: activePreset.label,
        dltTemplateId: activePreset.dltTemplateId,
        senderId: 'GYMDCK',
        body: previewText,
        recipientCount: targetCount,
        segmentsPerMsg: smsAnalysis.segments,
        creditsUsed: totalCost,
        status: 'DELIVERED',
        createdAt: new Date().toISOString(),
        recipientsPreview:
          segmentMembers.slice(0, 3).map((m) => m.name).length > 0
            ? segmentMembers.slice(0, 3).map((m) => m.name)
            : ['Active Gym Members'],
      };
      setLogs((prev) => [newLog, ...prev]);
      setDispatchStatusMsg(
        `Queued ${targetCount} DLT SMS ${targetCount === 1 ? 'message' : 'messages'} (${totalCost} credits) via GYMDCK.`
      );
      setDispatchModalStep('success');
      if (activeSegment === 'custom') setSelectedMemberIds([]);
    }, 650);
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (logStatusFilter !== 'ALL' && l.status !== logStatusFilter) return false;
      if (logSearchQuery.trim()) {
        const q = logSearchQuery.toLowerCase();
        return (
          l.title.toLowerCase().includes(q) ||
          l.body.toLowerCase().includes(q) ||
          l.dltTemplateId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, logStatusFilter, logSearchQuery]);

  const toggleAutomation = (id: string) => {
    setAutomations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
    showToast('Automation rule updated');
  };

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#080E14' : '#F8FAFC', overflow: 'hidden' }]}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      {toastNotice ? (
        <View style={styles.floatingToast}>
          <CheckCircle2 size={15} color="#38BDF8" />
          <Text style={styles.floatingToastText}>{toastNotice}</Text>
        </View>
      ) : null}

      {/* ============================================================ */}
      {/* 1. SIGNATURE COBALT/SKY SMS CARRIER HERO CARD                */}
      {/* ============================================================ */}
      <View style={styles.heroSection}>
        <View style={styles.heroCardOuterWrapper}>
          {/* Sculpted Top-Middle Cutout Notch */}
          <View style={styles.heroTopCutoutWrapper} pointerEvents="none">
            <View
              style={[
                styles.heroTopCutoutNotch,
                { backgroundColor: isDark ? '#080E14' : '#F8FAFC' },
              ]}
            />
          </View>

          <View style={styles.smsHeroCard}>
            <View style={styles.meshAura} pointerEvents="none">
              <Svg width="100%" height="100%" viewBox="0 0 360 160" preserveAspectRatio="none" fill="none">
                <Defs>
                  <LinearGradient id="smsHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#0F172A" />
                    <Stop offset="50%" stopColor="#1D4ED8" />
                    <Stop offset="100%" stopColor="#0284C7" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#smsHeroGrad)" rx="18" />
                <Circle cx="330" cy="22" r="92" fill="#38BDF8" fillOpacity="0.14" />
                <Circle cx="35" cy="145" r="70" fill="#FFFFFF" fillOpacity="0.04" />
              </Svg>
            </View>

            <View style={styles.heroWatermark} pointerEvents="none">
              <MessageSquare size={108} color="rgba(255, 255, 255, 0.08)" strokeWidth={1.5} />
            </View>

            {/* Top Row: Brand Badge + Live Carrier Pill */}
            <View style={styles.heroTopRow}>
              <View style={styles.brandTitleRow}>
                <View style={styles.brandLogoBox}>
                  <MessageSquare size={15} color="#FFFFFF" strokeWidth={2.4} />
                </View>
                <Text style={styles.brandBadgeText}>SMS LINE</Text>
              </View>

              <View style={styles.carrierOnlinePill}>
                <View style={styles.carrierPulseDot} />
                <Text style={styles.carrierOnlineText}>DLT ACTIVE</Text>
              </View>
            </View>

            {/* Main Title & Subtext */}
            <View style={styles.heroContent}>
              <Text style={styles.heroMainTitle} numberOfLines={1} adjustsFontSizeToFit>
                DLT Carrier Gateway
              </Text>
              <Text style={styles.heroSubText} numberOfLines={2}>
                High-priority transactional alerts, fee receipts & instant SMS broadcasts
              </Text>
            </View>

            {/* Bottom Actions Row */}
            <View style={styles.heroActionsRow}>
              <View style={styles.heroSenderPill}>
                <ShieldCheck size={13} color="#7DD3FC" strokeWidth={2.3} />
                <Text style={styles.heroSenderText} numberOfLines={1}>
                  Sender ID: GYMDCK · Verified
                </Text>
              </View>

              <TouchableOpacity
                style={styles.heroRefreshBtn}
                onPress={loadMembersData}
                activeOpacity={0.8}
                disabled={isSyncing}
              >
                <Animated.View
                  style={{
                    transform: [
                      {
                        rotate: syncSpinAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  }}
                >
                  <RefreshCw size={12} color="#FFFFFF" strokeWidth={2.4} />
                </Animated.View>
                <Text style={styles.heroRefreshText}>Sync</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ============================================================ */}
      {/* 2. STATS STRIP: 3 BALANCED GLASS TILES                       */}
      {/* ============================================================ */}
      <View style={styles.statsStrip}>
        <View style={[styles.statTile, isDark && styles.statTileDark]}>
          <Text style={styles.statOverline}>DISPATCHED</Text>
          <Text style={[styles.statNumber, isDark && styles.textWhite]}>
            {dispatchedCountTotal}
          </Text>
          <Text style={styles.statCaption}>SMS units</Text>
        </View>

        <View style={[styles.statTile, isDark && styles.statTileDark]}>
          <Text style={styles.statOverline}>DELIVERY RATE</Text>
          <Text style={[styles.statNumber, { color: '#2563EB' }]}>{deliveryRate}</Text>
          <Text style={styles.statCaption}>Carrier ACK</Text>
        </View>

        <View style={[styles.statTile, isDark && styles.statTileDark]}>
          <Text style={styles.statOverline}>CREDITS LEFT</Text>
          <Text style={[styles.statNumber, { color: '#10B981' }]}>{remainingCredits}</Text>
          <Text style={styles.statCaption}>of {totalCredits} SMS</Text>
        </View>
      </View>

      {/* ============================================================ */}
      {/* 3. TACTILE SEGMENTED SUB-NAVIGATION                          */}
      {/* ============================================================ */}
      <View style={styles.subTabsContainer}>
        <View style={[styles.subTabsTrack, isDark && styles.subTabsTrackDark]}>
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.subTabItem, active && styles.subTabItemActive]}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.8}
              >
                <Icon
                  size={13}
                  color={active ? '#FFFFFF' : isDark ? '#94A3B8' : '#64748B'}
                  strokeWidth={active ? 2.5 : 2}
                />
                <Text
                  style={[
                    styles.subTabText,
                    active && styles.subTabTextActive,
                    isDark && !active && { color: '#94A3B8' },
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

      {/* ============================================================ */}
      {/* 4. WORKSPACE BODY                                            */}
      {/* ============================================================ */}
      <View style={styles.workspaceBody}>
        {loading ? (
          <WorkspaceHubWireframe isDark={isDark} variant="workspace" />
        ) : activeTab === 'compose' ? (
          <View style={styles.tabContent}>
            {/* STEP 1: DLT Template Preset */}
            <View style={[styles.contentCard, isDark && styles.contentCardDark]}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderLeft}>
                  <View style={[styles.stepDot, isDark ? styles.stepDotDark : styles.stepDotLight]}>
                    <Text style={[styles.stepDotText, isDark ? styles.textWhite : { color: '#0F172A' }]}>1</Text>
                  </View>
                  <Text style={[styles.cardTitle, isDark && styles.textWhite]}>
                    DLT Campaign Intent
                  </Text>
                </View>

                <View style={[styles.dltPill, { backgroundColor: isDark ? '#1E3A8A' : '#EFF6FF' }]}>
                  <Text style={[styles.dltPillText, { color: isDark ? '#93C5FD' : '#1D4ED8' }]}>
                    {activePreset.dltCategory}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.presetTrigger, isDark && styles.presetTriggerDark]}
                onPress={() => setShowPresetModal(true)}
                activeOpacity={0.8}
              >
                <View style={styles.presetTriggerLeft}>
                  <View style={[styles.presetIconBox, { backgroundColor: isDark ? '#1E293B' : '#EFF6FF' }]}>
                    <activePreset.icon size={16} color="#2563EB" strokeWidth={2.3} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.presetLabel, isDark && styles.textWhite]}>
                      {activePreset.label}
                    </Text>
                    <Text style={styles.presetDesc} numberOfLines={1}>
                      {activePreset.desc} · {activePreset.dltTemplateId}
                    </Text>
                  </View>
                </View>
                <ChevronDown size={16} color={isDark ? '#94A3B8' : '#64748B'} />
              </TouchableOpacity>
            </View>

            {/* STEP 2: Target Audience */}
            <View style={[styles.contentCard, isDark && styles.contentCardDark]}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderLeft}>
                  <View style={[styles.stepDot, isDark ? styles.stepDotDark : styles.stepDotLight]}>
                    <Text style={[styles.stepDotText, isDark ? styles.textWhite : { color: '#0F172A' }]}>2</Text>
                  </View>
                  <Text style={[styles.cardTitle, isDark && styles.textWhite]}>
                    Target Audience
                  </Text>
                </View>

                <View style={[styles.recipientCountBadge, { backgroundColor: isDark ? '#0F2942' : '#E0F2FE' }]}>
                  <Users size={11} color="#0284C7" strokeWidth={2.4} />
                  <Text style={[styles.recipientCountText, { color: '#0284C7' }]}>
                    {segmentMembers.length} {segmentMembers.length === 1 ? 'Member' : 'Members'}
                  </Text>
                </View>
              </View>

              <View style={styles.segmentGrid}>
                {AUDIENCE_SEGMENTS.map((seg) => {
                  const isSel = activeSegment === seg.id;
                  return (
                    <TouchableOpacity
                      key={seg.id}
                      style={[
                        styles.segmentChip,
                        isDark && styles.segmentChipDark,
                        isSel && styles.segmentChipActive,
                      ]}
                      onPress={() => {
                        setActiveSegment(seg.id);
                        if (seg.id === 'custom') setShowMemberPickerModal(true);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.segmentChipText,
                          isDark && { color: '#CBD5E1' },
                          isSel && styles.segmentChipTextActive,
                        ]}
                      >
                        {seg.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activeSegment === 'custom' && (
                <TouchableOpacity
                  style={[styles.customPickBanner, isDark && styles.customPickBannerDark]}
                  onPress={() => setShowMemberPickerModal(true)}
                  activeOpacity={0.8}
                >
                  <Search size={14} color="#2563EB" strokeWidth={2.3} />
                  <Text style={[styles.customPickBannerText, isDark && { color: '#93C5FD' }]}>
                    {selectedMemberIds.length > 0
                      ? `${selectedMemberIds.length} member(s) selected · Tap to edit`
                      : 'Tap to search & pick members from directory'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* STEP 3: SMS Composer & Segment Counter */}
            <View style={[styles.contentCard, isDark && styles.contentCardDark]}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderLeft}>
                  <View style={[styles.stepDot, isDark ? styles.stepDotDark : styles.stepDotLight]}>
                    <Text style={[styles.stepDotText, isDark ? styles.textWhite : { color: '#0F172A' }]}>3</Text>
                  </View>
                  <Text style={[styles.cardTitle, isDark && styles.textWhite]}>
                    SMS Message
                  </Text>
                </View>

                <View
                  style={[
                    styles.encodingBadge,
                    {
                      backgroundColor: smsAnalysis.isUnicode
                        ? isDark ? '#451A03' : '#FEF3C7'
                        : isDark ? '#064E3B' : '#DCFCE7',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.encodingBadgeText,
                      { color: smsAnalysis.isUnicode ? '#D97706' : '#059669' },
                    ]}
                  >
                    {smsAnalysis.isUnicode ? 'UNICODE' : 'GSM-7'} · {smsAnalysis.segments} SMS
                  </Text>
                </View>
              </View>

              {/* Smart Variable Quick-Tags */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.variableRow}
              >
                {SMART_VARIABLES.map((v) => (
                  <TouchableOpacity
                    key={v.token}
                    style={[styles.variableChip, isDark && styles.variableChipDark]}
                    onPress={() => handleInsertVariable(v.token)}
                    activeOpacity={0.75}
                  >
                    <Sparkles size={10} color="#2563EB" strokeWidth={2.4} />
                    <Text style={[styles.variableChipText, isDark && { color: '#93C5FD' }]}>
                      +{v.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={[styles.messageInput, isDark && styles.messageInputDark]}
                multiline
                placeholder="Type your SMS broadcast message..."
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                value={messageBody}
                onChangeText={setMessageBody}
                textAlignVertical="top"
              />

              <View style={styles.counterFooter}>
                <Text style={styles.counterMeta}>
                  {smsAnalysis.length} / {smsAnalysis.segments * smsAnalysis.perSegmentLimit} chars
                </Text>
                <Text style={[styles.counterMeta, { fontWeight: '700', color: '#2563EB' }]}>
                  Est. Cost: {Math.max(segmentMembers.length, activeSegment === 'custom' ? 0 : 1) * smsAnalysis.segments} credits
                </Text>
              </View>
            </View>

            {/* STEP 4: Authentic Carrier SMS Bubble Preview + Dispatch */}
            <View style={[styles.contentCard, isDark && styles.contentCardDark]}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderLeft}>
                  <View style={[styles.stepDot, isDark ? styles.stepDotDark : styles.stepDotLight]}>
                    <Text style={[styles.stepDotText, isDark ? styles.textWhite : { color: '#0F172A' }]}>4</Text>
                  </View>
                  <Text style={[styles.cardTitle, isDark && styles.textWhite]}>
                    Live Handset Preview
                  </Text>
                </View>
                <Text style={styles.previewSubTag}>iOS / Android Carrier</Text>
              </View>

              <View style={[styles.phonePreviewSurface, isDark && styles.phonePreviewSurfaceDark]}>
                <View style={styles.smsHeaderRow}>
                  <View style={styles.smsSenderAvatar}>
                    <Text style={styles.smsSenderAvatarText}>GD</Text>
                  </View>
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.smsSenderName, isDark && styles.textWhite]}>
                        AD-GYMDCK
                      </Text>
                      <ShieldCheck size={12} color="#2563EB" strokeWidth={2.5} />
                    </View>
                    <Text style={styles.smsSenderMeta}>Text Message · Now</Text>
                  </View>
                </View>

                <View style={[styles.smsBubble, isDark && styles.smsBubbleDark]}>
                  <Text style={[styles.smsBubbleText, isDark && { color: '#E2E8F0' }]}>
                    {previewText || 'Your SMS preview will appear here...'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.dispatchBtn}
                onPress={handleDispatchSms}
                activeOpacity={0.85}
              >
                <Send size={16} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.dispatchBtnText}>Dispatch SMS Broadcast</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : activeTab === 'automation' ? (
          /* ═══════════════════════════════════════════════════════════
             TAB 2: AUTOMATED DLT SMS TRIGGERS
          ═══════════════════════════════════════════════════════════ */
          <View style={styles.tabContent}>
            <View style={[styles.infoBanner, isDark && styles.infoBannerDark]}>
              <Zap size={16} color="#2563EB" strokeWidth={2.4} />
              <Text style={[styles.infoBannerText, isDark && { color: '#CBD5E1' }]}>
                DLT-registered automated triggers fire instantly on billing, expiry, and member check-in events.
              </Text>
            </View>

            {automations.map((auto) => {
              const isExpanded = expandedAutoId === auto.id;
              return (
                <View key={auto.id} style={[styles.contentCard, isDark && styles.contentCardDark]}>
                  <View style={styles.autoTopRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <Text style={[styles.autoTitle, isDark && styles.textWhite]}>
                          {auto.title}
                        </Text>
                      </View>
                      <Text style={styles.autoDesc}>{auto.description}</Text>

                      <View style={styles.autoTagRow}>
                        <View style={[styles.autoTriggerPill, isDark && { backgroundColor: '#1E293B' }]}>
                          <Clock size={10} color="#0284C7" />
                          <Text style={styles.autoTriggerText}>{auto.triggerLabel}</Text>
                        </View>
                        <View style={[styles.autoDltPill, isDark && { backgroundColor: '#1E3A8A' }]}>
                          <Hash size={10} color="#2563EB" />
                          <Text style={styles.autoDltText}>{auto.dltId}</Text>
                        </View>
                      </View>
                    </View>

                    <Switch
                      value={auto.enabled}
                      onValueChange={() => toggleAutomation(auto.id)}
                      trackColor={{ false: isDark ? '#334155' : '#CBD5E1', true: '#2563EB' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.expandPreviewBtn}
                    onPress={() => setExpandedAutoId(isExpanded ? null : auto.id)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.expandPreviewText}>
                      {isExpanded ? 'Hide Template' : 'Preview SMS Template'}
                    </Text>
                    {isExpanded ? (
                      <ChevronUp size={13} color="#2563EB" />
                    ) : (
                      <ChevronDown size={13} color="#2563EB" />
                    )}
                  </TouchableOpacity>

                  {isExpanded && (
                    <View style={[styles.autoSampleBox, isDark && styles.autoSampleBoxDark]}>
                      <Text style={[styles.autoSampleText, isDark && { color: '#CBD5E1' }]}>
                        {auto.sampleText}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ) : (
          /* ═══════════════════════════════════════════════════════════
             TAB 3: SMS TRANSMISSION LOGS
          ═══════════════════════════════════════════════════════════ */
          <View style={styles.tabContent}>
            <View style={[styles.searchBarBox, isDark && styles.searchBarBoxDark]}>
              <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} />
              <TextInput
                style={[styles.searchBarInput, isDark && styles.textWhite]}
                placeholder="Search DLT ID, campaign or message..."
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                value={logSearchQuery}
                onChangeText={setLogSearchQuery}
              />
            </View>

            <View style={styles.filterPillsRow}>
              {(['ALL', 'DELIVERED', 'QUEUED', 'FAILED'] as const).map((st) => {
                const active = logStatusFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.filterPill,
                      isDark && styles.filterPillDark,
                      active && styles.filterPillActive,
                    ]}
                    onPress={() => setLogStatusFilter(st)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        isDark && { color: '#94A3B8' },
                        active && styles.filterPillTextActive,
                      ]}
                    >
                      {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {filteredLogs.length === 0 ? (
              <View style={[styles.contentCard, isDark && styles.contentCardDark, { alignItems: 'center', paddingVertical: 28 }]}>
                <MessageSquare size={28} color="#94A3B8" strokeWidth={1.6} />
                <Text style={[styles.emptyTitle, isDark && styles.textWhite]}>No SMS Logs Found</Text>
                <Text style={styles.emptyDesc}>Dispatched SMS broadcasts will appear here.</Text>
              </View>
            ) : (
              filteredLogs.map((log) => (
                <TouchableOpacity
                  key={log.id}
                  style={[styles.contentCard, isDark && styles.contentCardDark]}
                  onPress={() => setInspectLog(log)}
                  activeOpacity={0.8}
                >
                  <View style={styles.logHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.logTitle, isDark && styles.textWhite]}>{log.title}</Text>
                      <Text style={styles.logDate}>
                        {new Date(log.createdAt).toLocaleString()} · {log.dltTemplateId}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.logStatusBadge,
                        {
                          backgroundColor:
                            log.status === 'DELIVERED'
                              ? isDark ? '#064E3B' : '#DCFCE7'
                              : log.status === 'QUEUED'
                              ? isDark ? '#1E3A8A' : '#DBEAFE'
                              : isDark ? '#7F1D1D' : '#FEE2E2',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.logStatusText,
                          {
                            color:
                              log.status === 'DELIVERED'
                                ? '#059669'
                                : log.status === 'QUEUED'
                                ? '#2563EB'
                                : '#DC2626',
                          },
                        ]}
                      >
                        {log.status}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.logBodyPreview, isDark && { color: '#CBD5E1' }]} numberOfLines={2}>
                    {log.body}
                  </Text>

                  <View style={styles.logFooterRow}>
                    <Text style={styles.logMetaChip}>
                      {log.recipientCount} {log.recipientCount === 1 ? 'recipient' : 'recipients'}
                    </Text>
                    <Text style={styles.logMetaChip}>
                      {log.creditsUsed} credits ({log.segmentsPerMsg} seg/msg)
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </View>

      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>
      </View>

      <ComingSoonCutoutOverlay
        notchLabel="SMS LINE · DLT GATEWAY"
        headline={'COMING\nSOON'}
        tagline="High-priority DLT SMS broadcasts, automated fee receipts & instant expiry alerts."
        accentColor="#38BDF8"
        highlights={['DLT Verified', 'Auto Triggers', 'Bulk Broadcast']}
        icon={<MessageSquare size={28} color="#38BDF8" strokeWidth={2} />}
      />

      {/* ============================================================ */}
      {/* MODALS: PRESET PICKER, MEMBER PICKER, DISPATCH, LOG INSPECT  */}
      {/* ============================================================ */}

      {/* 1. Preset Picker Modal */}
      <Modal visible={showPresetModal} transparent animationType="fade" onRequestClose={() => setShowPresetModal(false)}>
        <TouchableWithoutFeedback onPress={() => setShowPresetModal(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalSheet, isDark && styles.modalSheetDark]}>
                <View style={styles.sheetHandle} />
                <Text style={[styles.sheetTitle, isDark && styles.textWhite]}>Select DLT SMS Template</Text>
                <Text style={styles.sheetSubtitle}>Pre-approved carrier templates for instant delivery</Text>

                <ScrollView style={{ marginTop: 12, maxHeight: 380 }}>
                  <View style={{ gap: 8 }}>
                    {SMS_CAMPAIGN_PRESETS.map((preset) => {
                      const active = selectedPresetId === preset.id;
                      const Icon = preset.icon;
                      return (
                        <TouchableOpacity
                          key={preset.id}
                          style={[
                            styles.presetOptionRow,
                            isDark && styles.presetOptionRowDark,
                            active && styles.presetOptionRowActive,
                          ]}
                          onPress={() => handleSelectPreset(preset)}
                        >
                          <View style={[styles.presetIconBox, { backgroundColor: isDark ? '#1E293B' : '#EFF6FF' }]}>
                            <Icon size={16} color="#2563EB" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.presetLabel, isDark && styles.textWhite]}>
                              {preset.label}
                            </Text>
                            <Text style={styles.presetDesc}>{preset.desc}</Text>
                          </View>
                          {active && <Check size={16} color="#2563EB" strokeWidth={2.8} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* 2. Member Picker Modal */}
      <Modal visible={showMemberPickerModal} transparent animationType="fade" onRequestClose={() => setShowMemberPickerModal(false)}>
        <TouchableWithoutFeedback onPress={() => setShowMemberPickerModal(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalSheet, isDark && styles.modalSheetDark, { maxHeight: '80%' }]}>
                <View style={styles.sheetHandle} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={[styles.sheetTitle, isDark && styles.textWhite]}>Select SMS Recipients</Text>
                    <Text style={styles.sheetSubtitle}>{selectedMemberIds.length} selected</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.doneChip}
                    onPress={() => setShowMemberPickerModal(false)}
                  >
                    <Text style={styles.doneChipText}>Done</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.searchBarBox, isDark && styles.searchBarBoxDark, { marginTop: 12 }]}>
                  <Search size={15} color="#94A3B8" />
                  <TextInput
                    style={[styles.searchBarInput, isDark && styles.textWhite]}
                    placeholder="Search member name or phone..."
                    placeholderTextColor="#94A3B8"
                    value={memberSearchQuery}
                    onChangeText={setMemberSearchQuery}
                  />
                </View>

                <ScrollView style={{ marginTop: 10 }}>
                  {filteredPickerMembers.map((m) => {
                    const isSel = selectedMemberIds.includes(m.id);
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.memberPickRow, isDark && { borderBottomColor: '#1E293B' }]}
                        onPress={() => toggleMemberSelect(m.id)}
                      >
                        <Avatar name={m.name} photoUrl={m.avatarUrl} size="sm" />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.memberPickName, isDark && styles.textWhite]}>{m.name}</Text>
                          <Text style={styles.memberPickPhone}>{m.phone}</Text>
                        </View>
                        <View style={[styles.checkboxBox, isSel && styles.checkboxBoxActive]}>
                          {isSel && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                  {filteredPickerMembers.length === 0 && (
                    <Text style={[styles.emptyDesc, { textAlign: 'center', marginVertical: 20 }]}>
                      No members with phone numbers found.
                    </Text>
                  )}
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* 3. Dispatch Status Modal */}
      <Modal
        visible={dispatchModalStep !== 'idle'}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (dispatchModalStep !== 'sending') setDispatchModalStep('idle');
        }}
      >
        <View style={styles.centerModalBackdrop}>
          <View style={[styles.centerModalCard, isDark && styles.modalSheetDark]}>
            {dispatchModalStep === 'sending' ? (
              <>
                <ActivityIndicator size="large" color="#2563EB" />
                <Text style={[styles.centerModalTitle, isDark && styles.textWhite]}>
                  Submitting to DLT Gateway...
                </Text>
                <Text style={styles.centerModalDesc}>
                  Routing {dispatchedCount} SMS {dispatchedCount === 1 ? 'message' : 'messages'} via GYMDCK
                </Text>
              </>
            ) : (
              <>
                <View style={[styles.statusIconCircle, { backgroundColor: '#DCFCE7' }]}>
                  <CheckCircle2 size={28} color="#059669" />
                </View>
                <Text style={[styles.centerModalTitle, isDark && styles.textWhite]}>
                  SMS Broadcast Queued
                </Text>
                <Text style={styles.centerModalDesc}>{dispatchStatusMsg}</Text>
                <TouchableOpacity
                  style={styles.centerModalBtn}
                  onPress={() => setDispatchModalStep('idle')}
                >
                  <Text style={styles.centerModalBtnText}>Continue</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* 4. Log Inspection Modal */}
      <Modal visible={Boolean(inspectLog)} transparent animationType="fade" onRequestClose={() => setInspectLog(null)}>
        <TouchableWithoutFeedback onPress={() => setInspectLog(null)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalSheet, isDark && styles.modalSheetDark]}>
                <View style={styles.sheetHandle} />
                {inspectLog && (
                  <>
                    <Text style={[styles.sheetTitle, isDark && styles.textWhite]}>{inspectLog.title}</Text>
                    <Text style={styles.sheetSubtitle}>
                      Sender: {inspectLog.senderId} · {inspectLog.dltTemplateId}
                    </Text>

                    <View style={[styles.inspectBodyBox, isDark && styles.autoSampleBoxDark]}>
                      <Text style={[styles.inspectBodyText, isDark && { color: '#E2E8F0' }]}>
                        {inspectLog.body}
                      </Text>
                    </View>

                    <View style={styles.inspectStatsRow}>
                      <View style={styles.inspectStatItem}>
                        <Text style={styles.inspectStatLabel}>RECIPIENTS</Text>
                        <Text style={[styles.inspectStatVal, isDark && styles.textWhite]}>
                          {inspectLog.recipientCount}
                        </Text>
                      </View>
                      <View style={styles.inspectStatItem}>
                        <Text style={styles.inspectStatLabel}>SEGMENTS</Text>
                        <Text style={[styles.inspectStatVal, isDark && styles.textWhite]}>
                          {inspectLog.segmentsPerMsg} / msg
                        </Text>
                      </View>
                      <View style={styles.inspectStatItem}>
                        <Text style={styles.inspectStatLabel}>CREDITS</Text>
                        <Text style={[styles.inspectStatVal, { color: '#2563EB' }]}>
                          {inspectLog.creditsUsed}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[styles.centerModalBtn, { marginTop: 14, width: '100%' }]}
                      onPress={() => setInspectLog(null)}
                    >
                      <Text style={styles.centerModalBtnText}>Close Ledger Details</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingBottom: 0,
  },
  textWhite: { color: '#FFFFFF' },
  floatingToast: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    zIndex: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  floatingToastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  /* Hero */
  heroSection: {
    paddingHorizontal: 16,
    paddingTop: 48,
    marginBottom: 14,
  },
  heroCardOuterWrapper: { position: 'relative' },
  heroTopCutoutWrapper: {
    position: 'absolute',
    top: -1,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 99,
    elevation: 10,
  },
  heroTopCutoutNotch: {
    width: 190,
    height: 10,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  smsHeroCard: {
    borderRadius: 18,
    position: 'relative',
    paddingHorizontal: 16,
    paddingVertical: 16,
    overflow: 'hidden',
    backgroundColor: '#1D4ED8',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  meshAura: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroWatermark: {
    position: 'absolute',
    right: -10,
    bottom: -15,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  brandTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogoBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    color: '#FFFFFF',
  },
  carrierOnlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  carrierPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  carrierOnlineText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  heroContent: {
    marginTop: 12,
    marginBottom: 14,
    zIndex: 2,
  },
  heroMainTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: '#FFFFFF',
  },
  heroSubText: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 3,
    lineHeight: 16,
  },
  heroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 2,
  },
  heroSenderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  heroSenderText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.92)',
  },
  heroRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  heroRefreshText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Stats Strip */
  statsStrip: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginTop: 10,
  },
  statTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  statTileDark: {
    backgroundColor: '#0F172A',
    borderColor: '#1E293B',
  },
  statOverline: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  statNumber: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  statCaption: {
    fontSize: 9.5,
    color: '#94A3B8',
    marginTop: 1,
  },

  /* Sub Tabs */
  subTabsContainer: {
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 14,
  },
  subTabsTrack: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
  },
  subTabsTrackDark: { backgroundColor: '#1E293B' },
  subTabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 8,
  },
  subTabItemActive: { backgroundColor: '#0F172A' },
  subTabText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  subTabTextActive: { color: '#FFFFFF', fontWeight: '800' },

  /* Workspace Body */
  workspaceBody: { paddingHorizontal: 16 },
  tabContent: { gap: 12 },
  contentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  contentCardDark: {
    backgroundColor: '#0F172A',
    borderColor: '#1E293B',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stepDot: {
    width: 21,
    height: 21,
    borderRadius: 10.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotLight: { backgroundColor: '#EFF6FF' },
  stepDotDark: { backgroundColor: '#1E3A8A' },
  stepDotText: { fontSize: 11, fontWeight: '800' },
  cardTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  dltPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  dltPillText: { fontSize: 10, fontWeight: '800' },

  presetTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetTriggerDark: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  presetTriggerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  presetIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetLabel: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  presetDesc: { fontSize: 10.5, color: '#64748B', marginTop: 1 },

  recipientCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  recipientCountText: { fontSize: 10.5, fontWeight: '800' },

  segmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  segmentChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  segmentChipDark: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  segmentChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  segmentChipText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  segmentChipTextActive: { color: '#FFFFFF', fontWeight: '800' },

  customPickBanner: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  customPickBannerDark: {
    backgroundColor: '#172554',
    borderColor: '#1D4ED8',
  },
  customPickBannerText: { fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' },

  encodingBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  encodingBadgeText: { fontSize: 9.5, fontWeight: '800' },

  variableRow: { flexDirection: 'row', gap: 6, paddingBottom: 8 },
  variableChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  variableChipDark: {
    backgroundColor: '#172554',
    borderColor: '#1E40AF',
  },
  variableChipText: { fontSize: 10.5, fontWeight: '700', color: '#1D4ED8' },

  messageInput: {
    minHeight: 108,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    fontSize: 13,
    lineHeight: 19,
    color: '#0F172A',
  },
  messageInputDark: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
    color: '#FFFFFF',
  },
  counterFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  counterMeta: { fontSize: 10.5, color: '#64748B' },

  previewSubTag: { fontSize: 10, fontWeight: '600', color: '#94A3B8' },
  phonePreviewSurface: {
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  phonePreviewSurfaceDark: {
    backgroundColor: '#0B1120',
    borderColor: '#1E293B',
  },
  smsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 10,
  },
  smsSenderAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smsSenderAvatarText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  smsSenderName: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  smsSenderMeta: { fontSize: 10, color: '#64748B' },
  smsBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderTopLeftRadius: 4,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  smsBubbleDark: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  smsBubbleText: { fontSize: 12.5, lineHeight: 18, color: '#1E293B' },

  dispatchBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    paddingVertical: 13,
    borderRadius: 11,
  },
  dispatchBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },

  /* Automations */
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderRadius: 11,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  infoBannerDark: {
    backgroundColor: '#172554',
    borderColor: '#1D4ED8',
  },
  infoBannerText: { flex: 1, fontSize: 11.5, lineHeight: 16, color: '#1E3A8A', fontWeight: '600' },
  autoTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  autoTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  autoDesc: { fontSize: 11.5, color: '#64748B', lineHeight: 16 },
  autoTagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  autoTriggerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  autoTriggerText: { fontSize: 10, fontWeight: '700', color: '#0284C7' },
  autoDltPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
  },
  autoDltText: { fontSize: 10, fontWeight: '700', color: '#2563EB' },
  expandPreviewBtn: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148,163,184,0.2)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  expandPreviewText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  autoSampleBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  autoSampleBoxDark: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  autoSampleText: { fontSize: 11.5, lineHeight: 17, color: '#334155' },

  /* Logs */
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
  },
  searchBarBoxDark: {
    backgroundColor: '#0F172A',
    borderColor: '#1E293B',
  },
  searchBarInput: { flex: 1, fontSize: 12.5, color: '#0F172A' },
  filterPillsRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillDark: { backgroundColor: '#0F172A', borderColor: '#1E293B' },
  filterPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  filterPillText: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  filterPillTextActive: { color: '#FFFFFF' },

  logHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  logTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  logDate: { fontSize: 10.5, color: '#64748B', marginTop: 2 },
  logStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  logStatusText: { fontSize: 9.5, fontWeight: '800' },
  logBodyPreview: { fontSize: 12, color: '#475569', lineHeight: 17, marginTop: 8 },
  logFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148,163,184,0.18)',
  },
  logMetaChip: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 10 },
  emptyDesc: { fontSize: 12, color: '#64748B', marginTop: 4 },

  /* Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: 32,
  },
  modalSheetDark: {
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderColor: '#1E293B',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  sheetSubtitle: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  presetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetOptionRowDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  presetOptionRowActive: { borderColor: '#2563EB' },

  doneChip: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  doneChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  memberPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  memberPickName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  memberPickPhone: { fontSize: 11, color: '#64748B', marginTop: 1 },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },

  centerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  centerModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
  },
  statusIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerModalTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginTop: 12, textAlign: 'center' },
  centerModalDesc: { fontSize: 12, color: '#64748B', marginTop: 6, textAlign: 'center', lineHeight: 17 },
  centerModalBtn: {
    marginTop: 16,
    backgroundColor: '#2563EB',
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  centerModalBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  inspectBodyBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inspectBodyText: { fontSize: 12.5, lineHeight: 18, color: '#1E293B' },
  inspectStatsRow: { flexDirection: 'row', marginTop: 14, gap: 10 },
  inspectStatItem: { flex: 1, alignItems: 'center' },
  inspectStatLabel: { fontSize: 9, fontWeight: '800', color: '#64748B' },
  inspectStatVal: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginTop: 3 },
});

export default SmsHubView;

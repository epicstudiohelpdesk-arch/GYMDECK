/**
 * GymDeck Owner Mobile - CCTV & Security Surveillance Workspace
 *
 * Redesigned & reorganized for clean mobile ergonomics and executive clarity:
 * 1. Signature Obsidian-Cyan Security Hero Card with sculpted top cutout notch,
 *    E2E Encrypted live beacon, NVR status, and quick Add Camera / Sync actions.
 * 2. 3-Tile Balanced KPI Strip (CAMERAS, RECORDING, NVR STORAGE).
 * 3. Tactile Segmented Tab Switcher [Live Feeds, Events, NVR & Setup].
 * 4. Live Feeds: Search + Zone Filter + List/Grid toggle, viewfinder stream cards,
 *    quick Snapshot / Record toggle, and interactive Stream Inspector Modal.
 * 5. Events: Motion & security detection timeline with zone & severity tags.
 * 6. NVR & Setup: Edge Gateway telemetry, storage bar, and recording policy switches.
 */

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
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
  Switch,
} from 'react-native';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Video,
  Search,
  Plus,
  Filter,
  Camera,
  Server,
  Wifi,
  ChevronDown,
  Check,
  ShieldCheck,
  Radio,
  HardDrive,
  Maximize2,
  RefreshCw,
  Bell,
  LayoutGrid,
  List,
  Volume2,
  VolumeX,
  Disc,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Sliders,
  X,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { ComingSoonCutoutOverlay } from './ui/ComingSoonCutoutOverlay';
import { layout } from '../theme';

const cctvStorage = new MMKV({ id: 'gymdeck_cctv_storage' });
const STORAGE_KEY = 'gymdeck_cctv_nodes';
const SETTINGS_KEY = 'gymdeck_cctv_settings_v1';

export interface CameraNode {
  id: string;
  name: string;
  location: string;
  ipAddress: string;
  streamUrl: string;
  status: 'ONLINE' | 'RECORDING' | 'OFFLINE';
  fps: number;
  resolution: string;
  bitrate: string;
  brand?: string;
}

const PRESET_ZONES = [
  'All Zones',
  'Reception & Entry',
  'Main Workout Floor',
  'Free Weights Area',
  'Cardio Section',
  'Locker & Hallway',
];

const CAMERA_BRANDS = ['Hikvision', 'Dahua', 'CP Plus', 'Uniview', 'Generic RTSP'];
const RESOLUTIONS = ['1080p FHD', '2K QHD', '4K UHD'];

const DEFAULT_CAMERAS: CameraNode[] = [
  {
    id: 'cam-01',
    name: 'CAM 01 · Main Reception Gate',
    location: 'Reception & Entry',
    ipAddress: '192.168.1.101',
    streamUrl: 'rtsp://192.168.1.101:554/live/ch0',
    status: 'RECORDING',
    fps: 30,
    resolution: '1080p FHD',
    bitrate: '4.2 Mbps',
    brand: 'Hikvision',
  },
  {
    id: 'cam-02',
    name: 'CAM 02 · Cardio Arena North',
    location: 'Cardio Section',
    ipAddress: '192.168.1.102',
    streamUrl: 'rtsp://192.168.1.102:554/live/ch0',
    status: 'ONLINE',
    fps: 25,
    resolution: '1080p FHD',
    bitrate: '3.6 Mbps',
    brand: 'Hikvision',
  },
  {
    id: 'cam-03',
    name: 'CAM 03 · Free Weights Floor',
    location: 'Free Weights Area',
    ipAddress: '192.168.1.103',
    streamUrl: 'rtsp://192.168.1.103:554/live/ch0',
    status: 'RECORDING',
    fps: 30,
    resolution: '2K QHD',
    bitrate: '6.1 Mbps',
    brand: 'Dahua',
  },
  {
    id: 'cam-04',
    name: 'CAM 04 · Strength Turf West',
    location: 'Main Workout Floor',
    ipAddress: '192.168.1.104',
    streamUrl: 'rtsp://192.168.1.104:554/live/ch0',
    status: 'ONLINE',
    fps: 25,
    resolution: '1080p FHD',
    bitrate: '3.8 Mbps',
    brand: 'CP Plus',
  },
];

const SECURITY_EVENTS = [
  {
    id: 'evt-1',
    title: 'Entry Turnstile Motion Triggered',
    camera: 'CAM 01 · Main Reception Gate',
    zone: 'Reception & Entry',
    time: '12 mins ago',
    severity: 'INFO' as const,
  },
  {
    id: 'evt-2',
    title: 'High-Bitrate Motion Clip Archived',
    camera: 'CAM 03 · Free Weights Floor',
    zone: 'Free Weights Area',
    time: '48 mins ago',
    severity: 'INFO' as const,
  },
  {
    id: 'evt-3',
    title: 'After-Hours Zone Perimeter Check',
    camera: 'CAM 04 · Strength Turf West',
    zone: 'Main Workout Floor',
    time: '3 hours ago',
    severity: 'ALERT' as const,
  },
];

const TABS = [
  { id: 'feeds', label: 'Live Feeds', icon: Video },
  { id: 'events', label: 'Events', icon: Bell },
  { id: 'nvr', label: 'NVR & Setup', icon: Server },
] as const;

export interface InPlaceCCTVViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlaceCCTVView: React.FC<InPlaceCCTVViewProps> = ({ isDark = false }) => {
  const [activeTab, setActiveTab] = useState<'feeds' | 'events' | 'nvr'>('feeds');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const [cameras, setCameras] = useState<CameraNode[]>(() => {
    try {
      const raw = cctvStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_CAMERAS;
  });

  const [nvrSettings, setNvrSettings] = useState(() => {
    try {
      const raw = cctvStorage.getString(SETTINGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // fallback
    }
    return {
      continuousRecording: true,
      subStreamMobile: true,
      motionPushAlerts: true,
    };
  });

  useEffect(() => {
    try {
      cctvStorage.set(STORAGE_KEY, JSON.stringify(cameras));
    } catch {
      // ignore
    }
  }, [cameras]);

  useEffect(() => {
    try {
      cctvStorage.set(SETTINGS_KEY, JSON.stringify(nvrSettings));
    } catch {
      // ignore
    }
  }, [nvrSettings]);

  // Filters & Modals
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState('All Zones');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeCamera, setActiveCamera] = useState<CameraNode | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState(true);

  // Add Camera Form
  const [formCamName, setFormCamName] = useState('');
  const [formLocation, setFormLocation] = useState('Reception & Entry');
  const [formBrand, setFormBrand] = useState('Hikvision');
  const [formRtsp, setFormRtsp] = useState('rtsp://192.168.1.105:554/live/ch0');
  const [formResolution, setFormResolution] = useState('1080p FHD');

  // Toast & Sync Spin
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncSpinAnim = useRef(new Animated.Value(0)).current;

  const showToast = useCallback((msg: string) => {
    setToastNotice(msg);
    setTimeout(() => setToastNotice(null), 2400);
  }, []);

  const handleSyncNvr = () => {
    setIsSyncing(true);
    Animated.loop(
      Animated.timing(syncSpinAnim, { toValue: 1, duration: 700, useNativeDriver: true })
    ).start();
    setTimeout(() => {
      setIsSyncing(false);
      syncSpinAnim.stopAnimation();
      syncSpinAnim.setValue(0);
      showToast('Edge NVR matrix synced · All streams healthy');
    }, 650);
  };

  const filteredCameras = useMemo(() => {
    return cameras.filter((c) => {
      if (selectedZone !== 'All Zones' && c.location !== selectedZone) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.ipAddress.includes(q)
        );
      }
      return true;
    });
  }, [cameras, selectedZone, searchQuery]);

  const stats = useMemo(() => {
    const total = cameras.length;
    const recording = cameras.filter((c) => c.status === 'RECORDING').length;
    const online = cameras.filter((c) => c.status !== 'OFFLINE').length;
    return { total, recording, online };
  }, [cameras]);

  const handleToggleRecording = (camId: string) => {
    setCameras((prev) =>
      prev.map((c) => {
        if (c.id !== camId) return c;
        const nextStatus = c.status === 'RECORDING' ? 'ONLINE' : 'RECORDING';
        return { ...c, status: nextStatus };
      })
    );
    showToast('Camera recording state updated');
  };

  const handleDeleteCamera = (camId: string) => {
    setCameras((prev) => prev.filter((c) => c.id !== camId));
    setActiveCamera(null);
    showToast('Camera removed from NVR matrix');
  };

  const handleAddCamera = () => {
    if (!formCamName.trim()) {
      showToast('Please enter a camera label');
      return;
    }
    const newCam: CameraNode = {
      id: `cam-${Date.now().toString(36)}`,
      name: formCamName.trim(),
      location: formLocation,
      ipAddress: '192.168.1.108',
      streamUrl: formRtsp.trim() || 'rtsp://192.168.1.108:554/live/ch0',
      status: 'ONLINE',
      fps: 30,
      resolution: formResolution,
      bitrate: '4.0 Mbps',
      brand: formBrand,
    };
    setCameras((prev) => [newCam, ...prev]);
    setIsAddModalOpen(false);
    setFormCamName('');
    showToast(`${newCam.name} connected`);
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
      {/* 1. SIGNATURE OBSIDIAN-CYAN CCTV HERO COMMAND CARD            */}
      {/* ============================================================ */}
      <View style={styles.heroSection}>
        <View style={styles.heroCardOuterWrapper}>
          <View style={styles.heroTopCutoutWrapper} pointerEvents="none">
            <View
              style={[
                styles.heroTopCutoutNotch,
                { backgroundColor: isDark ? '#080E14' : '#F8FAFC' },
              ]}
            />
          </View>

          <View style={styles.cctvHeroCard}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%" viewBox="0 0 360 165" preserveAspectRatio="none" fill="none">
                <Defs>
                  <LinearGradient id="cctvHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#082F49" />
                    <Stop offset="55%" stopColor="#0F172A" />
                    <Stop offset="100%" stopColor="#0284C7" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#cctvHeroGrad)" rx="18" />
                <Circle cx="330" cy="24" r="88" fill="#38BDF8" fillOpacity="0.12" />
                <Circle cx="45" cy="145" r="65" fill="#FFFFFF" fillOpacity="0.03" />
              </Svg>
            </View>

            <View style={styles.heroWatermark} pointerEvents="none">
              <Video size={108} color="rgba(255, 255, 255, 0.06)" strokeWidth={1.5} />
            </View>

            {/* Top Row */}
            <View style={styles.heroTopRow}>
              <View style={styles.brandTitleRow}>
                <View style={styles.brandLogoBox}>
                  <Video size={15} color="#FFFFFF" strokeWidth={2.4} />
                </View>
                <Text style={styles.brandBadgeText}>CCTV MATRIX</Text>
              </View>

              <View style={styles.encryptedPill}>
                <ShieldCheck size={11} color="#38BDF8" strokeWidth={2.5} />
                <Text style={styles.encryptedPillText}>E2E ENCRYPTED</Text>
              </View>
            </View>

            {/* Hero Body */}
            <View style={styles.heroContent}>
              <Text style={styles.heroMainTitle} numberOfLines={1}>
                Edge NVR Surveillance
              </Text>
              <Text style={styles.heroSubText} numberOfLines={2}>
                {stats.online} of {stats.total} HD feeds online · Local ONVIF & RTSP gateway
              </Text>
            </View>

            {/* Hero Actions */}
            <View style={styles.heroActionsRow}>
              <TouchableOpacity
                style={styles.heroAddBtn}
                onPress={() => setIsAddModalOpen(true)}
                activeOpacity={0.85}
              >
                <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.heroAddBtnText}>Add Camera</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.heroRefreshBtn}
                onPress={handleSyncNvr}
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
                <Text style={styles.heroRefreshText}>Sync NVR</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ============================================================ */}
      {/* 2. BALANCED 3-TILE STATS STRIP                               */}
      {/* ============================================================ */}
      <View style={styles.statsStrip}>
        <View style={[styles.statTile, isDark && styles.statTileDark]}>
          <Text style={styles.statOverline}>LIVE FEEDS</Text>
          <Text style={[styles.statNumber, isDark && styles.textWhite]}>
            {stats.online}/{stats.total}
          </Text>
          <Text style={styles.statCaption}>Online nodes</Text>
        </View>

        <View style={[styles.statTile, isDark && styles.statTileDark]}>
          <Text style={styles.statOverline}>RECORDING</Text>
          <Text style={[styles.statNumber, { color: '#EF4444' }]}>{stats.recording}</Text>
          <Text style={styles.statCaption}>24/7 active</Text>
        </View>

        <View style={[styles.statTile, isDark && styles.statTileDark]}>
          <Text style={styles.statOverline}>NVR STORAGE</Text>
          <Text style={[styles.statNumber, { color: '#0284C7' }]}>1.4 TB</Text>
          <Text style={styles.statCaption}>of 4.0 TB</Text>
        </View>
      </View>

      {/* ============================================================ */}
      {/* 3. SEGMENTED TAB SWITCHER                                    */}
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
        {activeTab === 'feeds' ? (
          <View style={styles.tabContent}>
            {/* Search + Zone Filter + View Mode Toggle */}
            <View style={styles.searchFilterRow}>
              <View style={[styles.searchBox, isDark && styles.searchBoxDark]}>
                <Search size={14} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
                <TextInput
                  style={[styles.searchInput, isDark && styles.textWhite]}
                  placeholder="Search camera or IP..."
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCorrect={false}
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.filterTrigger,
                  isDark && styles.searchBoxDark,
                  selectedZone !== 'All Zones' && { borderColor: '#0284C7' },
                ]}
                onPress={() => setIsFilterDropdownOpen(true)}
                activeOpacity={0.8}
              >
                <Filter size={13} color={selectedZone !== 'All Zones' ? '#0284C7' : '#64748B'} />
                <Text
                  style={[
                    styles.filterLabel,
                    isDark && { color: '#CBD5E1' },
                    selectedZone !== 'All Zones' && { color: '#0284C7' },
                  ]}
                  numberOfLines={1}
                >
                  {selectedZone === 'All Zones' ? 'Zone' : selectedZone.split(' ')[0]}
                </Text>
                <ChevronDown size={12} color="#94A3B8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.viewToggleBtn, isDark && styles.searchBoxDark]}
                onPress={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
                activeOpacity={0.8}
              >
                {viewMode === 'list' ? (
                  <LayoutGrid size={15} color={isDark ? '#CBD5E1' : '#334155'} />
                ) : (
                  <List size={15} color={isDark ? '#CBD5E1' : '#334155'} />
                )}
              </TouchableOpacity>
            </View>

            {/* Camera Stream Cards */}
            <View style={viewMode === 'grid' ? styles.gridContainer : styles.listContainer}>
              {filteredCameras.map((cam) => {
                const isRec = cam.status === 'RECORDING';
                return (
                  <View
                    key={cam.id}
                    style={[
                      styles.cameraCard,
                      viewMode === 'grid' && styles.cameraCardGrid,
                      isDark && styles.cameraCardDark,
                    ]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.feedCanvas,
                        viewMode === 'grid' && { height: 112 },
                      ]}
                      onPress={() => setActiveCamera(cam)}
                      activeOpacity={0.9}
                    >
                      {/* Viewfinder Top Overlay */}
                      <View style={styles.cctvOverlayHeader}>
                        <View style={styles.liveIndicatorRow}>
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: isRec ? '#EF4444' : '#10B981' },
                            ]}
                          />
                          <Text style={styles.cctvStatusText}>
                            {isRec ? 'REC' : 'LIVE'}
                          </Text>
                        </View>
                        <Text style={styles.cctvMetaText}>{cam.resolution}</Text>
                      </View>

                      {/* Center Viewfinder */}
                      <View style={styles.feedCenterGraphic}>
                        <Camera size={viewMode === 'grid' ? 22 : 30} color="#334155" strokeWidth={1.6} />
                        {viewMode === 'list' && (
                          <Text style={styles.feedCenterHint}>Tap to inspect live stream</Text>
                        )}
                      </View>

                      {/* Bottom Telemetry */}
                      <View style={styles.cctvOverlayFooter}>
                        <Text style={styles.feedIpText}>{cam.ipAddress}</Text>
                        <Text style={styles.feedBitrateText}>{cam.bitrate}</Text>
                      </View>
                    </TouchableOpacity>

                    {/* Card Footer */}
                    <View style={styles.camCardFooter}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.camTitle, isDark && styles.textWhite]}
                          numberOfLines={1}
                        >
                          {cam.name}
                        </Text>
                        <Text style={styles.camLocation} numberOfLines={1}>
                          {cam.location} · {cam.fps} FPS
                        </Text>
                      </View>

                      {viewMode === 'list' && (
                        <View style={styles.camQuickActions}>
                          <TouchableOpacity
                            style={[
                              styles.smallActionBtn,
                              isDark && styles.smallActionBtnDark,
                              isRec && { borderColor: '#EF4444' },
                            ]}
                            onPress={() => handleToggleRecording(cam.id)}
                          >
                            <Disc size={13} color={isRec ? '#EF4444' : '#64748B'} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.expandBtn, isDark && styles.smallActionBtnDark]}
                            onPress={() => setActiveCamera(cam)}
                          >
                            <Maximize2 size={13} color={isDark ? '#F8FAFC' : '#0F172A'} />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            {filteredCameras.length === 0 && (
              <View style={[styles.contentCard, isDark && styles.cameraCardDark, { alignItems: 'center', paddingVertical: 28 }]}>
                <Video size={28} color="#94A3B8" strokeWidth={1.6} />
                <Text style={[styles.emptyTitle, isDark && styles.textWhite]}>No Cameras Match</Text>
                <Text style={styles.emptyDesc}>Try clearing your search or zone filter.</Text>
              </View>
            )}
          </View>
        ) : activeTab === 'events' ? (
          /* ═══════════════════════════════════════════════════════════
             TAB 2: SECURITY & MOTION EVENTS
          ═══════════════════════════════════════════════════════════ */
          <View style={styles.tabContent}>
            {SECURITY_EVENTS.map((evt) => (
              <View key={evt.id} style={[styles.contentCard, isDark && styles.cameraCardDark]}>
                <View style={styles.eventRow}>
                  <View
                    style={[
                      styles.eventIconBox,
                      {
                        backgroundColor:
                          evt.severity === 'ALERT'
                            ? isDark ? '#451A03' : '#FEF3C7'
                            : isDark ? '#082F49' : '#E0F2FE',
                      },
                    ]}
                  >
                    {evt.severity === 'ALERT' ? (
                      <AlertTriangle size={16} color="#D97706" />
                    ) : (
                      <Radio size={16} color="#0284C7" />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.eventTitle, isDark && styles.textWhite]}>{evt.title}</Text>
                    <Text style={styles.eventMeta}>{evt.camera}</Text>
                    <View style={styles.eventTagRow}>
                      <View style={[styles.eventZoneChip, isDark && { backgroundColor: '#1E293B' }]}>
                        <Text style={styles.eventZoneText}>{evt.zone}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Clock size={11} color="#94A3B8" />
                        <Text style={styles.eventTimeText}>{evt.time}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : (
          /* ═══════════════════════════════════════════════════════════
             TAB 3: NVR & SETUP
          ═══════════════════════════════════════════════════════════ */
          <View style={styles.tabContent}>
            <View style={[styles.contentCard, isDark && styles.cameraCardDark]}>
              <View style={styles.nvrHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.eventIconBox, { backgroundColor: isDark ? '#082F49' : '#E0F2FE' }]}>
                    <HardDrive size={18} color="#0284C7" />
                  </View>
                  <View>
                    <Text style={[styles.eventTitle, isDark && styles.textWhite]}>Local Edge NVR</Text>
                    <Text style={styles.eventMeta}>192.168.1.250 · Uptime 99.98%</Text>
                  </View>
                </View>
                <View style={styles.nvrOnlineBadge}>
                  <Text style={styles.nvrOnlineText}>ONLINE</Text>
                </View>
              </View>

              <View style={styles.storageBarTrack}>
                <View style={[styles.storageBarFill, { width: '35%' }]} />
              </View>
              <View style={styles.storageLabelsRow}>
                <Text style={styles.eventMeta}>1.4 TB Used (14-day rolling archive)</Text>
                <Text style={[styles.eventMeta, { fontWeight: '800', color: '#0284C7' }]}>35%</Text>
              </View>
            </View>

            <View style={[styles.contentCard, isDark && styles.cameraCardDark, { gap: 14 }]}>
              <Text style={[styles.sectionHeading, isDark && styles.textWhite]}>Recording & Stream Policies</Text>

              <View style={styles.settingRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.settingTitle, isDark && styles.textWhite]}>24/7 Continuous Recording</Text>
                  <Text style={styles.eventMeta}>Write main stream to local NVR continuously</Text>
                </View>
                <Switch
                  value={nvrSettings.continuousRecording}
                  onValueChange={(v) => setNvrSettings((s: any) => ({ ...s, continuousRecording: v }))}
                  trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.settingRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.settingTitle, isDark && styles.textWhite]}>Mobile Sub-Stream Optimization</Text>
                  <Text style={styles.eventMeta}>Lower cellular bandwidth usage on iPhone</Text>
                </View>
                <Switch
                  value={nvrSettings.subStreamMobile}
                  onValueChange={(v) => setNvrSettings((s: any) => ({ ...s, subStreamMobile: v }))}
                  trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.settingRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.settingTitle, isDark && styles.textWhite]}>Motion Alert Notifications</Text>
                  <Text style={styles.eventMeta}>Push alerts on after-hours zone triggers</Text>
                </View>
                <Switch
                  value={nvrSettings.motionPushAlerts}
                  onValueChange={(v) => setNvrSettings((s: any) => ({ ...s, motionPushAlerts: v }))}
                  trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            <TouchableOpacity
              style={styles.connectNewBtn}
              onPress={() => setIsAddModalOpen(true)}
              activeOpacity={0.85}
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.connectNewBtnText}>Connect New IP / ONVIF Camera</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>
      </View>

      <ComingSoonCutoutOverlay
        notchLabel="CCTV MATRIX · EDGE NVR"
        headline={'COMING\nSOON'}
        tagline="Live ONVIF & RTSP surveillance feeds, motion event alerts & local NVR cloud relay."
        accentColor="#22D3EE"
        highlights={['Live HD Streams', '24/7 Edge NVR', 'Motion Alerts']}
        icon={<Video size={28} color="#22D3EE" strokeWidth={2} />}
      />

      {/* ============================================================ */}
      {/* MODALS: ZONE FILTER, ADD CAMERA, STREAM INSPECTOR            */}
      {/* ============================================================ */}
      <Modal visible={isFilterDropdownOpen} transparent animationType="fade" onRequestClose={() => setIsFilterDropdownOpen(false)}>
        <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={[styles.sheetContainer, isDark && styles.sheetContainerDark]}>
                <View style={styles.sheetHandle} />
                <Text style={[styles.sheetTitle, isDark && styles.textWhite]}>Filter by Surveillance Zone</Text>
                <Text style={styles.sheetSubtitle}>Select monitored facility location</Text>

                <View style={{ marginTop: 14, gap: 8 }}>
                  {PRESET_ZONES.map((zone) => {
                    const isSelected = selectedZone === zone;
                    return (
                      <TouchableOpacity
                        key={zone}
                        style={[
                          styles.sheetOptionRow,
                          isDark && styles.sheetOptionRowDark,
                          isSelected && styles.sheetOptionRowActive,
                        ]}
                        onPress={() => {
                          setSelectedZone(zone);
                          setIsFilterDropdownOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.sheetOptLabel,
                            isDark && styles.textWhite,
                            isSelected && { color: '#0284C7' },
                          ]}
                        >
                          {zone}
                        </Text>
                        {isSelected && <Check size={16} color="#0284C7" strokeWidth={2.8} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <Modal visible={isAddModalOpen} transparent animationType="fade" onRequestClose={() => setIsAddModalOpen(false)}>
        <TouchableWithoutFeedback onPress={() => setIsAddModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={[styles.sheetContainer, isDark && styles.sheetContainerDark, { maxHeight: '85%' }]}>
                <View style={styles.sheetHandle} />
                <Text style={[styles.sheetTitle, isDark && styles.textWhite]}>Connect CCTV Camera</Text>
                <Text style={styles.sheetSubtitle}>Integrate local IP camera feed via RTSP / ONVIF</Text>

                <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 14 }}>
                  <View style={{ gap: 12 }}>
                    <View>
                      <Text style={styles.inputLabel}>CAMERA LABEL *</Text>
                      <TextInput
                        style={[styles.textInput, isDark && styles.textInputDark]}
                        placeholder="e.g. CAM 05 · Main Dumbbell Rack"
                        placeholderTextColor="#94A3B8"
                        value={formCamName}
                        onChangeText={setFormCamName}
                      />
                    </View>

                    <View>
                      <Text style={styles.inputLabel}>HARDWARE BRAND</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                        {CAMERA_BRANDS.map((b) => {
                          const isSel = formBrand === b;
                          return (
                            <TouchableOpacity
                              key={b}
                              style={[
                                styles.zoneChip,
                                isDark && styles.zoneChipDark,
                                isSel && styles.zoneChipActive,
                              ]}
                              onPress={() => setFormBrand(b)}
                            >
                              <Text style={[styles.zoneChipText, isDark && { color: '#CBD5E1' }, isSel && { color: '#FFFFFF' }]}>
                                {b}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>

                    <View>
                      <Text style={styles.inputLabel}>FACILITY ZONE</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                        {PRESET_ZONES.filter((z) => z !== 'All Zones').map((z) => {
                          const isSel = formLocation === z;
                          return (
                            <TouchableOpacity
                              key={z}
                              style={[
                                styles.zoneChip,
                                isDark && styles.zoneChipDark,
                                isSel && styles.zoneChipActive,
                              ]}
                              onPress={() => setFormLocation(z)}
                            >
                              <Text style={[styles.zoneChipText, isDark && { color: '#CBD5E1' }, isSel && { color: '#FFFFFF' }]}>
                                {z}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>

                    <View>
                      <Text style={styles.inputLabel}>RTSP STREAM URL *</Text>
                      <TextInput
                        style={[styles.textInput, isDark && styles.textInputDark]}
                        placeholder="rtsp://192.168.1.105:554/live/ch0"
                        placeholderTextColor="#94A3B8"
                        autoCapitalize="none"
                        value={formRtsp}
                        onChangeText={setFormRtsp}
                      />
                    </View>

                    <View>
                      <Text style={styles.inputLabel}>TARGET RESOLUTION</Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                        {RESOLUTIONS.map((res) => {
                          const isSel = formResolution === res;
                          return (
                            <TouchableOpacity
                              key={res}
                              style={[
                                styles.zoneChip,
                                isDark && styles.zoneChipDark,
                                isSel && styles.zoneChipActive,
                              ]}
                              onPress={() => setFormResolution(res)}
                            >
                              <Text style={[styles.zoneChipText, isDark && { color: '#CBD5E1' }, isSel && { color: '#FFFFFF' }]}>
                                {res}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <TouchableOpacity style={styles.submitCamBtn} onPress={handleAddCamera}>
                      <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                      <Text style={styles.submitCamBtnText}>Connect & Authenticate</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Stream Inspector Modal */}
      <Modal visible={Boolean(activeCamera)} transparent animationType="fade" onRequestClose={() => setActiveCamera(null)}>
        <TouchableWithoutFeedback onPress={() => setActiveCamera(null)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={[styles.sheetContainer, isDark && styles.sheetContainerDark]}>
                <View style={styles.sheetHandle} />
                {activeCamera && (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.sheetTitle, isDark && styles.textWhite]}>{activeCamera.name}</Text>
                        <Text style={styles.sheetSubtitle}>
                          {activeCamera.location} · {activeCamera.brand || 'ONVIF'}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => setActiveCamera(null)} style={{ padding: 4 }}>
                        <X size={18} color="#94A3B8" />
                      </TouchableOpacity>
                    </View>

                    <View style={[styles.feedCanvas, { height: 190, marginTop: 14, borderRadius: 12 }]}>
                      <View style={styles.cctvOverlayHeader}>
                        <View style={styles.liveIndicatorRow}>
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: activeCamera.status === 'RECORDING' ? '#EF4444' : '#10B981' },
                            ]}
                          />
                          <Text style={styles.cctvStatusText}>
                            {activeCamera.status === 'RECORDING' ? 'REC · LIVE' : 'LIVE STREAM'}
                          </Text>
                        </View>
                        <Text style={styles.cctvMetaText}>
                          {activeCamera.fps} FPS · {activeCamera.resolution}
                        </Text>
                      </View>

                      <View style={styles.feedCenterGraphic}>
                        <Camera size={38} color="#475569" strokeWidth={1.5} />
                        <Text style={styles.feedCenterHint}>{activeCamera.streamUrl}</Text>
                      </View>

                      <View style={styles.cctvOverlayFooter}>
                        <Text style={styles.feedIpText}>{activeCamera.ipAddress}</Text>
                        <Text style={styles.feedBitrateText}>{activeCamera.bitrate}</Text>
                      </View>
                    </View>

                    <View style={styles.inspectorControlsRow}>
                      <TouchableOpacity
                        style={[styles.inspectorBtn, isDark && styles.smallActionBtnDark]}
                        onPress={() => {
                          setIsAudioMuted((m) => !m);
                          showToast(isAudioMuted ? 'Stream audio enabled' : 'Stream audio muted');
                        }}
                      >
                        {isAudioMuted ? (
                          <VolumeX size={15} color="#64748B" />
                        ) : (
                          <Volume2 size={15} color="#0284C7" />
                        )}
                        <Text style={[styles.inspectorBtnText, isDark && styles.textWhite]}>
                          {isAudioMuted ? 'Unmute' : 'Mute'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.inspectorBtn, isDark && styles.smallActionBtnDark]}
                        onPress={() => showToast(`Snapshot saved for ${activeCamera.name}`)}
                      >
                        <Camera size={15} color="#0284C7" />
                        <Text style={[styles.inspectorBtnText, isDark && styles.textWhite]}>Snapshot</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.inspectorBtn, isDark && styles.smallActionBtnDark]}
                        onPress={() => handleDeleteCamera(activeCamera.id)}
                      >
                        <Trash2 size={15} color="#EF4444" />
                        <Text style={[styles.inspectorBtnText, { color: '#EF4444' }]}>Remove</Text>
                      </TouchableOpacity>
                    </View>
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
  floatingToastText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  /* Hero */
  heroSection: { paddingHorizontal: 16, paddingTop: 48, marginBottom: 14 },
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
  cctvHeroCard: {
    borderRadius: 18,
    position: 'relative',
    paddingHorizontal: 16,
    paddingVertical: 16,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    shadowColor: '#082F49',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  heroWatermark: { position: 'absolute', right: -10, bottom: -15 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  brandTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogoBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadgeText: { fontSize: 11, fontWeight: '900', letterSpacing: 1.1, color: '#FFFFFF' },
  encryptedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  encryptedPillText: { fontSize: 9, fontWeight: '800', color: '#38BDF8', letterSpacing: 0.5 },
  heroContent: { marginTop: 12, marginBottom: 14, zIndex: 2 },
  heroMainTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3, color: '#FFFFFF' },
  heroSubText: { fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.82)', marginTop: 3, lineHeight: 16 },
  heroActionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, zIndex: 2 },
  heroAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#0284C7',
  },
  heroAddBtnText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  heroRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroRefreshText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },

  /* Stats Strip */
  statsStrip: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginTop: 10 },
  statTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  statTileDark: { backgroundColor: '#0F172A', borderColor: '#1E293B' },
  statOverline: { fontSize: 8.5, fontWeight: '800', color: '#64748B', letterSpacing: 0.6 },
  statNumber: { fontSize: 17, fontWeight: '900', color: '#0F172A', marginTop: 2 },
  statCaption: { fontSize: 9.5, color: '#94A3B8', marginTop: 1 },

  /* Sub Tabs */
  subTabsContainer: { paddingHorizontal: 16, marginTop: 12, marginBottom: 14 },
  subTabsTrack: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 10, padding: 3 },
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

  /* Workspace */
  workspaceBody: { paddingHorizontal: 16 },
  tabContent: { gap: 12 },

  searchFilterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 40,
  },
  searchBoxDark: { backgroundColor: '#0F172A', borderColor: '#1E293B' },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0F172A' },
  filterTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  filterLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155', maxWidth: 68 },
  viewToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  listContainer: { gap: 12 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cameraCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  cameraCardGrid: { width: '48.4%' },
  cameraCardDark: { backgroundColor: '#0F172A', borderColor: '#1E293B' },

  feedCanvas: {
    height: 158,
    backgroundColor: '#090D16',
    padding: 10,
    justifyContent: 'space-between',
  },
  cctvOverlayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  cctvStatusText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  cctvMetaText: { color: '#94A3B8', fontSize: 9.5, fontWeight: '700' },
  feedCenterGraphic: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  feedCenterHint: { color: '#64748B', fontSize: 10.5, fontWeight: '600' },
  cctvOverlayFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedIpText: { color: '#64748B', fontSize: 10, fontWeight: '600' },
  feedBitrateText: { color: '#38BDF8', fontSize: 10, fontWeight: '700' },

  camCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 8,
  },
  camTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  camLocation: { fontSize: 11, fontWeight: '600', color: '#0284C7', marginTop: 2 },
  camQuickActions: { flexDirection: 'row', gap: 6 },
  smallActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallActionBtnDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  expandBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  contentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 8 },
  emptyDesc: { fontSize: 12, color: '#64748B', marginTop: 3 },

  /* Events */
  eventRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  eventIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  eventMeta: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  eventTagRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  eventZoneChip: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  eventZoneText: { fontSize: 10, fontWeight: '700', color: '#0284C7' },
  eventTimeText: { fontSize: 10.5, color: '#94A3B8' },

  /* NVR */
  nvrHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nvrOnlineBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  nvrOnlineText: { fontSize: 9.5, fontWeight: '800', color: '#059669' },
  storageBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(148,163,184,0.2)',
    marginTop: 14,
    overflow: 'hidden',
  },
  storageBarFill: { height: '100%', backgroundColor: '#0284C7', borderRadius: 4 },
  storageLabelsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  sectionHeading: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  connectNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingVertical: 13,
    borderRadius: 12,
  },
  connectNewBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  /* Modals */
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: 32,
  },
  sheetContainerDark: { backgroundColor: '#0F172A', borderTopWidth: 1, borderColor: '#1E293B' },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  sheetSubtitle: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sheetOptionRowDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  sheetOptionRowActive: { borderColor: '#0284C7' },
  sheetOptLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },

  inputLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.5, marginBottom: 5 },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  textInputDark: { backgroundColor: '#1E293B', borderColor: '#334155', color: '#FFFFFF' },
  zoneChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  zoneChipDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  zoneChipActive: { backgroundColor: '#0284C7', borderColor: '#0284C7' },
  zoneChipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  submitCamBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingVertical: 13,
    borderRadius: 11,
  },
  submitCamBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  inspectorControlsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  inspectorBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inspectorBtnText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
});

export default InPlaceCCTVView;

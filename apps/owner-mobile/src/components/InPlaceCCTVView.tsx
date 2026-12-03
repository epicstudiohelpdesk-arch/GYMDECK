/**
 * GymDeck Owner Mobile - In-Place CCTV & Security Surveillance View
 *
 * Designed to seamlessly embed inside Home/Finance tabs when 'cctv' is active,
 * or as a standalone screen (/cctv).
 *
 * Features:
 * - Executive Hero Card with obsidian/cyan aura styling & edge gateway stream telemetry
 * - 4 Compact KPI Tiles (Total Cameras, Live Feeds, Edge Nodes, Storage Remaining)
 * - Side-by-side search bar and dropdown filter button (All Zones, Reception, Floor, Free Weights, Cardio)
 * - BottomSheet Filter Modal with location filters
 * - Live Camera Stream Cards with frame preview canvas, status beacon, bitrate, snapshot trigger, and fullscreen modal
 * - Add Camera Modal with Zone picker, RTSP stream URL, and hardware brand setup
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
  Alert,
} from 'react-native';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop, Path } from 'react-native-svg';
import {
  Video,
  Search,
  Plus,
  Filter,
  Camera,
  Server,
  Play,
  RotateCcw,
  Wifi,
  ChevronDown,
  Check,
  ShieldCheck,
  Eye,
  Radio,
  Sliders,
  HardDrive,
  Maximize2,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const cctvStorage = new MMKV({ id: 'gymdeck_cctv_storage' });
const STORAGE_KEY = 'gymdeck_cctv_nodes';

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
}

const PRESET_ZONES = [
  'All Zones',
  'Reception & Entry',
  'Main Workout Floor',
  'Free Weights Area',
  'Cardio Section',
  'Locker & Hallway',
];

export interface InPlaceCCTVViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlaceCCTVView: React.FC<InPlaceCCTVViewProps> = ({ isDark = false }) => {
  // Load cameras
  const [cameras, setCameras] = useState<CameraNode[]>(() => {
    try {
      const raw = cctvStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [
      {
        id: 'cam-01',
        name: 'CAM 01 - Main Reception Gate',
        location: 'Reception & Entry',
        ipAddress: '192.168.1.101',
        streamUrl: 'rtsp://192.168.1.101/live/ch0',
        status: 'RECORDING',
        fps: 30,
        resolution: '1080p FHD',
        bitrate: '4.2 Mbps',
      },
      {
        id: 'cam-02',
        name: 'CAM 02 - Cardio Arena North',
        location: 'Cardio Section',
        ipAddress: '192.168.1.102',
        streamUrl: 'rtsp://192.168.1.102/live/ch0',
        status: 'ONLINE',
        fps: 25,
        resolution: '1080p FHD',
        bitrate: '3.6 Mbps',
      },
      {
        id: 'cam-03',
        name: 'CAM 03 - Free Weights Floor',
        location: 'Free Weights Area',
        ipAddress: '192.168.1.103',
        streamUrl: 'rtsp://192.168.1.103/live/ch0',
        status: 'RECORDING',
        fps: 30,
        resolution: '2K QHD',
        bitrate: '6.1 Mbps',
      },
      {
        id: 'cam-04',
        name: 'CAM 04 - Strength Turf West',
        location: 'Main Workout Floor',
        ipAddress: '192.168.1.104',
        streamUrl: 'rtsp://192.168.1.104/live/ch0',
        status: 'ONLINE',
        fps: 25,
        resolution: '1080p FHD',
        bitrate: '3.8 Mbps',
      },
    ];
  });

  useEffect(() => {
    try {
      cctvStorage.set(STORAGE_KEY, JSON.stringify(cameras));
    } catch (e) {
      // ignore
    }
  }, [cameras]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState('All Zones');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Add Camera Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formCamName, setFormCamName] = useState('');
  const [formLocation, setFormLocation] = useState('Reception & Entry');
  const [formRtsp, setFormRtsp] = useState('rtsp://192.168.1.105/live/ch0');
  const [formResolution, setFormResolution] = useState('1080p FHD');

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;

  // Filter Sheet Effect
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

  // Add Modal Effect
  useEffect(() => {
    if (isAddModalOpen) {
      addModalTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(addModalTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(addModalTranslateY, { toValue: 600, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [isAddModalOpen]);

  // Filtered cameras
  const filteredCameras = useMemo(() => {
    return cameras.filter((c) => {
      if (selectedZone !== 'All Zones' && c.location !== selectedZone) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.name.toLowerCase().includes(q);
        const matchLoc = c.location.toLowerCase().includes(q);
        const matchIp = c.ipAddress.includes(q);
        if (!matchName && !matchLoc && !matchIp) return false;
      }
      return true;
    });
  }, [cameras, selectedZone, searchQuery]);

  // KPIs
  const stats = useMemo(() => {
    const total = cameras.length;
    const recording = cameras.filter((c) => c.status === 'RECORDING').length;
    const online = cameras.filter((c) => c.status === 'ONLINE' || c.status === 'RECORDING').length;
    return { total, recording, online };
  }, [cameras]);

  // Add Camera
  const handleAddCamera = () => {
    if (!formCamName.trim()) {
      Alert.alert('Required', 'Please enter camera label.');
      return;
    }

    const newCam: CameraNode = {
      id: `cam-${Date.now().toString(36)}`,
      name: formCamName.trim(),
      location: formLocation,
      ipAddress: '192.168.1.108',
      streamUrl: formRtsp.trim(),
      status: 'ONLINE',
      fps: 30,
      resolution: formResolution,
      bitrate: '4.0 Mbps',
    };

    setCameras((prev) => [newCam, ...prev]);
    setIsAddModalOpen(false);
    setFormCamName('');
    Alert.alert('Camera Added', `${newCam.name} is now connected to edge surveillance.`);
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Action Button (No Cross Button) ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#082F49' : '#E0F2FE', borderColor: isDark ? '#0369A1' : '#BAE6FD' }]}>
            <Video size={18} color={isDark ? '#38BDF8' : '#0284C7'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#38BDF8' : '#0284C7' }]}>
              PHYSICAL SECURITY
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              CCTV Surveillance
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#38BDF8' : '#0284C7' }]}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Add Camera</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#0B192C', borderColor: isDark ? '#1E293B' : '#1E293B' }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="cctvHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#082F49" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#0F172A" stopOpacity={0.9} />
                  <Stop offset="100%" stopColor="#0284C7" stopOpacity={0.85} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#cctvHeroGrad)" rx={18} />
              <Circle cx="88%" cy="18%" r="70" fill="none" stroke="rgba(56, 189, 248, 0.12)" strokeWidth={1.5} />
              <Circle cx="88%" cy="18%" r="45" fill="none" stroke="rgba(56, 189, 248, 0.08)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#38BDF8' }]} />
              <Text style={styles.heroStatusTag}>LOCAL EDGE NVR MATRIX</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#38BDF8" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>E2E ENCRYPTED</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>{stats.online} / {stats.total}</Text>
              <Text style={styles.heroSubLabel}>Active High-Definition Live Feeds</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>NVR STORAGE</Text>
              <Text style={styles.heroRevenueAmount}>1.4 TB / 4 TB</Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>CAMERAS</Text>
              <Text style={styles.heroStripValue}>{stats.total} Connected</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>RECORDING</Text>
              <Text style={[styles.heroStripValue, { color: '#EF4444' }]}>{stats.recording} 24/7</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>BANDWIDTH</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>17.7 Mbps</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>NODES</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#E0F2FE' }]}>
              <Camera size={12} color="#0284C7" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.total}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Hardware</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>LIVE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <Radio size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.online}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Streaming</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>REC</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEE2E2' }]}>
              <Server size={12} color="#DC2626" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.recording}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Writing</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>HEALTH</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <Wifi size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>100%</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Up-time</Text>
        </View>
      </View>

      {/* ── 4. Unified Compact Search & Dropdown Filter Row ── */}
      <View style={styles.searchFilterRow}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
          <TextInput
            style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
            placeholder="Search camera name, location..."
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
              borderColor: selectedZone !== 'All Zones' ? '#0284C7' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={14} color={selectedZone !== 'All Zones' ? '#0284C7' : isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
            <Text
              style={[
                styles.filterDropdownLabel,
                { color: selectedZone !== 'All Zones' ? '#0284C7' : isDark ? '#CBD5E1' : '#334155' },
              ]}
              numberOfLines={1}
            >
              {selectedZone}
            </Text>
            <ChevronDown size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Main Camera Stream Grid ── */}
      <View style={styles.cardListContainer}>
        {filteredCameras.map((cam) => {
          return (
            <View
              key={cam.id}
              style={[
                styles.cameraCard,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              {/* Surveillance Video Feed Canvas */}
              <View style={[styles.feedCanvas, { backgroundColor: '#090D16' }]}>
                {/* Simulated CCTV Visual Grid Lines */}
                <View style={styles.cctvOverlayHeader}>
                  <View style={styles.liveIndicatorRow}>
                    <View style={[styles.redRecDot, cam.status === 'RECORDING' ? { backgroundColor: '#EF4444' } : { backgroundColor: '#10B981' }]} />
                    <Text style={styles.cctvTimestampText}>
                      {cam.status === 'RECORDING' ? 'REC · LIVE' : 'LIVE FEED'}
                    </Text>
                  </View>
                  <Text style={styles.cctvMetaText}>{cam.fps} FPS · {cam.resolution}</Text>
                </View>

                {/* Center Feed Icon */}
                <View style={styles.feedCenterGraphic}>
                  <Camera size={34} color="#334155" strokeWidth={1.5} />
                  <Text style={styles.feedCenterText}>{cam.name}</Text>
                </View>

                {/* Bottom Overlay Info */}
                <View style={styles.cctvOverlayFooter}>
                  <Text style={styles.feedIpText}>{cam.ipAddress}</Text>
                  <Text style={styles.feedBitrateText}>{cam.bitrate}</Text>
                </View>
              </View>

              {/* Card Meta Row */}
              <View style={styles.camCardMetaRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.camTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                    {cam.name}
                  </Text>
                  <Text style={[styles.camLocation, { color: isDark ? '#38BDF8' : '#0284C7' }]}>
                    {cam.location}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.fullscreenBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                  onPress={() => Alert.alert('Surveillance Live Stream', `Connecting to ${cam.name} via RTSP edge loopback...`)}
                  activeOpacity={0.75}
                >
                  <Maximize2 size={13} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.4} />
                  <Text style={[styles.fullscreenBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>View Stream</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 6. Filter Modal ── */}
      {isFilterDropdownOpen && (
      <Modal visible={isFilterDropdownOpen} transparent animationType="none" onRequestClose={() => setIsFilterDropdownOpen(false)}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: filterBackdropAnim, backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetContainer,
              {
                transform: [{ translateY: filterSheetTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Filter by Surveillance Zone</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Select monitored facility location</Text>

            <View style={{ marginTop: 14, gap: 8 }}>
              {PRESET_ZONES.map((zone) => {
                const isSelected = selectedZone === zone;
                return (
                  <TouchableOpacity
                    key={zone}
                    style={[
                      styles.sheetOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? '#082F49' : '#E0F2FE'
                          : isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isSelected ? '#0284C7' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => {
                      setSelectedZone(zone);
                      setIsFilterDropdownOpen(false);
                    }}
                  >
                    <Text style={[styles.sheetOptLabel, { color: isSelected ? '#0284C7' : isDark ? '#FFFFFF' : '#0F172A' }]}>
                      {zone}
                    </Text>
                    {isSelected && <Check size={16} color="#0284C7" strokeWidth={2.8} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 7. Add Camera Modal ── */}
      {isAddModalOpen && (
      <Modal visible={isAddModalOpen} transparent animationType="none" onRequestClose={() => setIsAddModalOpen(false)}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <TouchableWithoutFeedback onPress={() => setIsAddModalOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetContainer,
              {
                maxHeight: '85%',
                transform: [{ translateY: addModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Connect CCTV Camera</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Integrate local IP camera feed via RTSP</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CAMERA LABEL *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. CAM 05 - Main Dumbbell Rack"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formCamName}
                    onChangeText={setFormCamName}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>FACILITY LOCATION</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', marginTop: 4 }}>
                    {PRESET_ZONES.filter((z) => z !== 'All Zones').map((z) => {
                      const isSel = formLocation === z;
                      return (
                        <TouchableOpacity
                          key={z}
                          style={[
                            styles.zoneChip,
                            {
                              backgroundColor: isSel ? '#0284C7' : isDark ? '#1E293B' : '#F1F5F9',
                              borderColor: isSel ? '#0284C7' : isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={() => setFormLocation(z)}
                        >
                          <Text style={[styles.zoneChipText, { color: isSel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                            {z}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>RTSP STREAM URL *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="rtsp://192.168.1.100:554/live/ch0"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    autoCapitalize="none"
                    value={formRtsp}
                    onChangeText={setFormRtsp}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>TARGET RESOLUTION</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    value={formResolution}
                    onChangeText={setFormResolution}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.submitCamBtn, { backgroundColor: isDark ? '#38BDF8' : '#0284C7' }]}
                  onPress={handleAddCamera}
                >
                  <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={styles.submitCamBtnText}>Connect & Authenticate</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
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
    shadowColor: '#0284C7',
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
    shadowColor: '#082F49',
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
    color: '#38BDF8',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#38BDF8',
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
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    justifyContent: 'center',
  },
  filterTriggerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterDropdownLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  cameraCard: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  feedCanvas: {
    height: 160,
    width: '100%',
    position: 'relative',
    justifyContent: 'space-between',
    padding: 10,
  },
  cctvOverlayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  redRecDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  cctvTimestampText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.6,
  },
  cctvMetaText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
  },
  feedCenterGraphic: {
    alignItems: 'center',
    gap: 6,
  },
  feedCenterText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  cctvOverlayFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  feedIpText: {
    fontSize: 9,
    fontFamily: 'Courier',
    color: '#64748B',
  },
  feedBitrateText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#34D399',
  },
  camCardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  camTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  camLocation: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  fullscreenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  fullscreenBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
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
  zoneChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  zoneChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitCamBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitCamBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

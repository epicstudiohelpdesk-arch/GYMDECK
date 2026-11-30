import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions,
  Animated,
  Easing,
  NativeSyntheticEvent,
  NativeScrollEvent,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  Activity,
  Award,
  Wallet,
  UserPlus,
  UserCheck,
  UserMinus,
  RotateCcw,
  Clock,
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Dumbbell,
  Heart,
  Eye,
  Calendar,
  Sparkles,
  PauseCircle,
  BarChart3,
  TrendingUp,
  LineChart,
  DollarSign,
  Receipt,
  ShieldCheck,
  UserCog,
  MessageSquare,
  Mail,
  Smartphone,
  Video,
  Building,
  Package,
  User as UserIcon,
} from 'lucide-react-native';

import { useTheme } from '../../src/theme';
import { useAuthStore } from '../../src/store/authStore';
import { OwnerAnalyticsService } from '../../src/services/api/ownerAnalyticsService';
import { OwnerAttendanceService } from '../../src/services/api/ownerAttendanceService';
import { OwnerMembersService } from '../../src/services/api/ownerMembersService';
import { ownerNotificationService } from '../../src/services/api/ownerNotificationService';
import { AttendanceItem, GymMemberSummary } from '../../src/types';
import { formatCurrency } from '../../src/utils/currency';
import { runMobileConvergenceAudit } from '../../src/utils/auditConvergence';
import Svg, { Path, Rect, Circle, Line, Defs, LinearGradient, Stop, Pattern } from 'react-native-svg';
import { WhatsAppHubView } from '../../src/components/WhatsAppHubView';
import EmailHubView from '../../src/components/EmailHubView';
import { InPlaceMembersView } from '../../src/components/InPlaceMembersView';
import { InPlacePlansView } from '../../src/components/InPlacePlansView';
import { InPlacePastMembersView } from '../../src/components/InPlacePastMembersView';
import { InPlaceExpiringMembersView } from '../../src/components/InPlaceExpiringMembersView';
import { InPlaceFreezeView } from '../../src/components/InPlaceFreezeView';
import { InPlaceTrainersView } from '../../src/components/InPlaceTrainersView';
import { InPlaceStaffRolesView } from '../../src/components/InPlaceStaffRolesView';
import { InPlacePTClientsView } from '../../src/components/InPlacePTClientsView';
import { InPlacePTPackagesView } from '../../src/components/InPlacePTPackagesView';
import { InPlaceCCTVView } from '../../src/components/InPlaceCCTVView';
import { InPlaceInventoryView } from '../../src/components/InPlaceInventoryView';
import { QrScannerModal } from '../../src/components/QrScannerModal';

import {
  SearchBar,
  StatusBadge,
  Avatar,
} from '../../src/components/ui';
import { BrandSignatureFooter } from '../../src/components/BrandSignatureFooter';

// 1. All Icon (Sparkle star with warm yellow fill on active)
const renderAllIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z"
          fill="#FACC15"
          stroke={strokeColor}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Path
          d="M19 2l.8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2z"
          fill="#FACC15"
          stroke={strokeColor}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M19 2l.8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2z"
        stroke={strokeColor}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
    </Svg>
  );
};

// 2. Attendance Icon (Calendar card with binder rings and checkmark)
const renderAttendanceCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        {/* Calendar body in warm yellow */}
        <Rect
          x="3"
          y="4"
          width="18"
          height="17"
          rx="3.5"
          fill="#FACC15"
          stroke={strokeColor}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        {/* Binder rings */}
        <Path d="M8 2v4M16 2v4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        {/* Dividing header line */}
        <Path d="M3 9.5h18" stroke={strokeColor} strokeWidth={1.4} />
        {/* Crisp, high-contrast dark checkmark */}
        <Path
          d="M8 15.2l2.8 2.8 5.2-5.4"
          stroke={strokeColor}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3"
        y="4"
        width="18"
        height="17"
        rx="3.5"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M8 2v4M16 2v4" stroke={strokeColor} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M3 9.5h18" stroke={strokeColor} strokeWidth={1.4} />
      <Path
        d="M8.5 15l2.5 2.5 5-5"
        stroke={strokeColor}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

// 3. Members Icon (Two-tone avatars with depth)
const renderMembersCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d="M16.5 3.3a3.8 3.8 0 0 1 0 7.4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M16 14.5a4.2 4.2 0 0 1 4.5 4.5v1.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx="8.5" cy="7" r="3.8" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} />
        <Path d="M3.5 20.5v-.5a4.8 4.8 0 0 1 4.8-4.8h.4a4.8 4.8 0 0 1 4.8 4.8v.5H3.5z" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="9" cy="7" r="4" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 3.13a4 4 0 0 1 0 7.75" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

// 4. Dues & Fees Icon (Wallet with yellow body & dark clasp flap)
const renderFinanceCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d="M6.5 6V4.5a1.5 1.5 0 0 1 1.5-1.5h8a1.5 1.5 0 0 1 1.5 1.5V6" stroke={strokeColor} strokeWidth={1.4} fill="#FEF9C3" strokeLinecap="round" strokeLinejoin="round" />
        <Rect x="2.5" y="6" width="19" height="14" rx="3.5" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M14 9.8h5.2a2.2 2.2 0 0 1 2.2 2.2v0a2.2 2.2 0 0 1-2.2 2.2H14a1 1 0 0 1-1-1v-2.4a1 1 0 0 1 1-1z" fill={strokeColor} stroke={strokeColor} strokeWidth={1.2} />
        <Circle cx="18.5" cy="12" r="1.3" fill="#FACC15" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="6" width="19" height="14" rx="3.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6 6V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V6" stroke={strokeColor} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M15 10.5h4.5a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2H15" stroke={strokeColor} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="18" cy="12.5" r="1.4" fill={strokeColor} />
    </Svg>
  );
};

// 5. Trainers Icon (Award medal with yellow ribbon)
const renderTrainersCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d="M8.5 14.5l-2 7 5.5-3 5.5 3-2-7" fill="#FACC15" stroke={strokeColor} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx="12" cy="9" r="6" fill="#FACC15" stroke={strokeColor} strokeWidth={1.5} />
        <Circle cx="12" cy="9" r="2.2" fill={strokeColor} />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M8.5 14.5l-2 7 5.5-3 5.5 3-2-7" stroke={strokeColor} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx="12" cy="9" r="6" stroke={strokeColor} strokeWidth={1.5} />
      <Circle cx="12" cy="9" r="2.2" stroke={strokeColor} strokeWidth={1.3} />
    </Svg>
  );
};

// 6. Plans Icon (Membership tier card with badge)
const renderPlansCategoryIcon = (isDark: boolean, active: boolean) => {
  const strokeColor = isDark ? '#F8FAFC' : '#000000';
  if (active) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Rect
          x="2.5"
          y="5"
          width="19"
          height="14"
          rx="3.5"
          fill="#FACC15"
          stroke={strokeColor}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Path d="M2.5 9.5h19" stroke={strokeColor} strokeWidth={1.4} />
        <Rect x="5.5" y="12.5" width="4.5" height="3.5" rx="1" fill={strokeColor} />
        <Path d="M13 14.5h5.5" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect
        x="2.5"
        y="5"
        width="19"
        height="14"
        rx="3.5"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M2.5 9.5h19" stroke={strokeColor} strokeWidth={1.4} />
      <Rect x="5.5" y="12.5" width="4.5" height="3.5" rx="1" stroke={strokeColor} strokeWidth={1.2} />
      <Path d="M13 14.5h5.5" stroke={strokeColor} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
};

/**
 * Idea 3: Gentle Curved Arch Boundary (The Bespoke Architectural Cut)
 * Transitions the colored TODAY'S OPERATIONS wash into the neutral body using an
 * elegant, shallow architectural arch notch with a subtle 1px border gradient
 * and a center minimalist accent pill & micro-dot.
 */
function CuratedSectionBottomDivider({ isDark }: { isDark: boolean }) {
  const { width } = useWindowDimensions();
  const cx = width / 2;
  const height = 24;
  const baseY = 5;
  const dipY = 16;

  const washColor = isDark ? '#0F172A' : '#E6F8F9';
  const bodyColor = isDark ? '#0B0F19' : '#F8FAFC';
  const accentColor = isDark ? '#38BDF8' : '#00838F';

  // Arch notch geometry
  const notchLeft = cx - 55;
  const notchRight = cx + 55;
  const flatLeft = cx - 15;
  const flatRight = cx + 15;
  const cpLeft = cx - 35;
  const cpRight = cx + 35;

  // Closed path for the color wash area
  const washFillPath = `M 0,0 L ${width},0 L ${width},${baseY} L ${notchRight},${baseY} C ${cpRight},${baseY} ${cpRight},${dipY} ${flatRight},${dipY} L ${flatLeft},${dipY} C ${cpLeft},${dipY} ${cpLeft},${baseY} ${notchLeft},${baseY} L 0,${baseY} Z`;

  // Continuous stroke line tracing the architectural boundary
  const strokePath = `M 0,${baseY} L ${notchLeft},${baseY} C ${cpLeft},${baseY} ${cpLeft},${dipY} ${flatLeft},${dipY} L ${flatRight},${dipY} C ${cpRight},${dipY} ${cpRight},${baseY} ${notchRight},${baseY} L ${width},${baseY}`;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          {/* Subtle gradient fading the arch border stroke softly at the screen edges */}
          <LinearGradient id="archBorderGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={accentColor} stopOpacity="0" />
            <Stop offset="8%" stopColor={accentColor} stopOpacity="0.15" />
            <Stop offset="25%" stopColor={accentColor} stopOpacity="0.45" />
            <Stop offset="50%" stopColor={accentColor} stopOpacity="0.8" />
            <Stop offset="75%" stopColor={accentColor} stopOpacity="0.45" />
            <Stop offset="92%" stopColor={accentColor} stopOpacity="0.15" />
            <Stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* 1. Base fill with main body neutral background */}
        <Rect x={0} y={0} width={width} height={height} fill={bodyColor} />

        {/* 2. Architectural curved wash fill */}
        <Path d={washFillPath} fill={washColor} />

        {/* 3. 1px architectural boundary line */}
        <Path
          d={strokePath}
          stroke="url(#archBorderGradient)"
          strokeWidth={1.2}
          fill="none"
        />

        {/* 4. Center minimalist accent pill & micro-dot nested inside the arch dip */}
        <Rect
          x={cx - 14}
          y={dipY - 1}
          width={9}
          height={2}
          rx={1}
          fill={accentColor}
          opacity={0.85}
        />
        <Circle cx={cx} cy={dipY} r={2} fill={accentColor} />
        <Rect
          x={cx + 5}
          y={dipY - 1}
          width={9}
          height={2}
          rx={1}
          fill={accentColor}
          opacity={0.85}
        />
      </Svg>
    </View>
  );
}

interface TwinRingsRefreshSpinnerProps {
  isRefreshing: boolean;
  isDark: boolean;
  scrollY: Animated.Value;
}

/**
 * Custom GymDeck Pull-To-Refresh Loading Symbol Animation:
 * Twin Kinetic Energy Rings & Live Pulse Core.
 * Size: Exactly 30x30px (standard native refresh spinner diameter).
 * Features dual counter-rotating athletic energy arcs around an emerald live floor pulse core.
 */
function TwinRingsRefreshSpinner({
  isRefreshing,
  isDark,
  scrollY,
}: TwinRingsRefreshSpinnerProps) {
  const outerSpinAnim = useRef(new Animated.Value(0)).current;
  const innerSpinAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const androidDropAnim = useRef(new Animated.Value(0)).current;
  const spinLoopsRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isRefreshing) {
      outerSpinAnim.setValue(0);
      innerSpinAnim.setValue(0);
      pulseAnim.setValue(0);

      const outerLoop = Animated.loop(
        Animated.timing(outerSpinAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      const innerLoop = Animated.loop(
        Animated.timing(innerSpinAnim, {
          toValue: 1,
          duration: 500,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 350,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0,
            duration: 350,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );

      spinLoopsRef.current = Animated.parallel([outerLoop, innerLoop, pulseLoop]);
      spinLoopsRef.current.start();

      if (Platform.OS === 'android') {
        Animated.spring(androidDropAnim, {
          toValue: 1,
          friction: 8,
          tension: 60,
          useNativeDriver: true,
        }).start();
      }
    } else {
      spinLoopsRef.current?.stop();
      outerSpinAnim.setValue(0);
      innerSpinAnim.setValue(0);
      pulseAnim.setValue(0);

      if (Platform.OS === 'android') {
        Animated.timing(androidDropAnim, {
          toValue: 0,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    }

    return () => {
      spinLoopsRef.current?.stop();
    };
  }, [isRefreshing]);

  // Outer ring rotation (clockwise)
  const outerContinuous = outerSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const outerPull = scrollY.interpolate({
    inputRange: [-90, 0],
    outputRange: ['360deg', '0deg'],
    extrapolate: 'clamp',
  });
  const outerRotate = isRefreshing ? outerContinuous : outerPull;

  // Inner ring rotation (counter-clockwise)
  const innerContinuous = innerSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });
  const innerPull = scrollY.interpolate({
    inputRange: [-90, 0],
    outputRange: ['0deg', '360deg'],
    extrapolate: 'clamp',
  });
  const innerRotate = isRefreshing ? innerContinuous : innerPull;

  // Core pulse scale
  const coreScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1.25],
  });

  // Opacity on pull down
  const pullOpacity = scrollY.interpolate({
    inputRange: [-45, -10, 0],
    outputRange: [1, 0.4, 0],
    extrapolate: 'clamp',
  });
  const opacity = isRefreshing ? 1 : pullOpacity;

  // Android drop offset
  const androidTranslateY = androidDropAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-45, 12],
  });
  const translateY = Platform.OS === 'android' ? androidTranslateY : 0;

  const outerColor = isDark ? '#38BDF8' : '#00838F';
  const innerColor = isDark ? '#0284C7' : '#00ACC1';
  const coreColor = '#10B981'; // Emerald pulse dot (matching livePulseDot)

  return (
    <Animated.View
      style={[
        styles.ringContainer,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {/* Outer Clockwise Ring */}
      <Animated.View
        style={{
          position: 'absolute',
          transform: [{ rotate: outerRotate }],
        }}
      >
        <Svg width={30} height={30} viewBox="0 0 30 30" fill="none">
          {/* 260° Active Arc */}
          <Path
            d="M 15 2.5 A 12.5 12.5 0 1 1 5.3 22.8"
            stroke={outerColor}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          {/* Orbit Beacon Dot */}
          <Circle cx={15} cy={2.5} r={1.6} fill={outerColor} />
        </Svg>
      </Animated.View>

      {/* Inner Counter-Clockwise Ring */}
      <Animated.View
        style={{
          position: 'absolute',
          transform: [{ rotate: innerRotate }],
        }}
      >
        <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
          {/* 210° Active Arc */}
          <Path
            d="M 10 2 A 8 8 0 1 1 3.2 14.5"
            stroke={innerColor}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      {/* Center Live Floor Pulse Core */}
      <Animated.View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: coreColor,
          transform: [{ scale: isRefreshing ? coreScale : 1 }],
          shadowColor: coreColor,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.6,
          shadowRadius: 3,
          elevation: 2,
        }}
      />
    </Animated.View>
  );
}

// Professional QR Code Vector Icon matching uploaded reference image (Scanner brackets + QR matrix)
function ModernRoundedQrIcon({ size = 25, color = '#1E293B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      {/* 4 Outer Viewfinder Brackets with smooth rounded corners */}
      {/* Top-Left */}
      <Path
        d="M 24 5 H 12 C 8.1 5 5 8.1 5 12 V 24"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Top-Right */}
      <Path
        d="M 76 5 H 88 C 91.9 5 95 8.1 95 12 V 24"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom-Left */}
      <Path
        d="M 5 76 V 88 C 5 91.9 8.1 95 12 95 H 24"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom-Right */}
      <Path
        d="M 95 76 V 88 C 95 91.9 91.9 95 88 95 H 76"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Top-Left Finder Box */}
      <Rect x="18" y="18" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Top-Right Finder Box */}
      <Rect x="64" y="18" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Bottom-Left Finder Box */}
      <Rect x="18" y="64" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Bottom-Right Finder Box */}
      <Rect x="64" y="64" width="18" height="18" rx="3.5" stroke={color} strokeWidth="6" />

      {/* Middle Top-Left & Center Stepped Connection Track */}
      <Path
        d="M 54 18 V 34 H 45 V 50 H 37"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Middle Horizontal Pill */}
      <Path
        d="M 18 50 H 24"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Right Stepped Track */}
      <Path
        d="M 61 44 H 71 V 54 H 82"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bottom Center Stepped Track */}
      <Path
        d="M 54 57 V 73 H 45 V 82"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function OfficialWhatsAppIcon({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"
        fill={color}
      />
    </Svg>
  );
}

// Render helper for Lucide icons inside categories
const renderCategoryLucideIcon = (
  IconComponent: any,
  isDark: boolean,
  active: boolean
) => {
  const strokeColor = active
    ? isDark
      ? '#F8FAFC'
      : '#000000'
    : isDark
    ? '#CBD5E1'
    : '#0F172A';
  return (
    <IconComponent
      size={22}
      color={strokeColor}
      strokeWidth={active ? 2.3 : 1.8}
    />
  );
};

const CATEGORIES = [
  { id: 'members', label: 'Members', renderIcon: renderMembersCategoryIcon },
  { id: 'past-members', label: 'Past Members', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(UserMinus, isDark, active) },
  { id: 'plans', label: 'Plans', renderIcon: renderPlansCategoryIcon },
  { id: 'expiring-memberships', label: 'Expiring', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Clock, isDark, active) },
  { id: 'freeze-pause', label: 'Freeze', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(PauseCircle, isDark, active) },
  { id: 'daily-checkin', label: 'Check-in', renderIcon: renderAttendanceCategoryIcon },
  { id: 'trainers', label: 'Trainers', renderIcon: renderTrainersCategoryIcon },
  { id: 'staff-roles', label: 'Staff Roles', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(UserCog, isDark, active) },
  { id: 'assign-trainer', label: 'PT Clients', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Award, isDark, active) },
  { id: 'pt-packages', label: 'PT Packages', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Dumbbell, isDark, active) },
  { id: 'cctv', label: 'CCTV', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Video, isDark, active) },
  { id: 'inventory', label: 'Inventory', renderIcon: (isDark: boolean, active: boolean) => renderCategoryLucideIcon(Package, isDark, active) },
];

export default function OwnerHomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { colors, typography, radii, shadows, layout, isDark } = useTheme();

  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const mainScrollRef = useRef<any>(null);

  // When Home button in the bottom navbar is clicked, redirect cleanly to root Home screen
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('NAVIGATE_TO_HOME_ROOT', () => {
      setActiveCategory(null);
      setSearchQuery('');
      mainScrollRef.current?.scrollTo?.({ y: 0, animated: true });
    });
    return () => {
      sub.remove();
    };
  }, []);

  const isAuthed = Boolean(user?.gymId);

  useEffect(() => {
    runMobileConvergenceAudit().catch(() => {});
  }, []);

  // 1. Executive Analytics Query (Real Data)
  const {
    data: overview,
    isRefetching: isRefetchingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['owner-analytics-overview', user?.gymId, 'this_month'],
    queryFn: () => OwnerAnalyticsService.getOverview('this_month'),
    enabled: isAuthed,
  });

  // 2. Unread Notifications Count (Real Data)
  const {
    data: unreadCount = 0,
    refetch: refetchUnread,
  } = useQuery({
    queryKey: ['owner-unread-notifications'],
    queryFn: () => ownerNotificationService.getUnreadCount(),
    refetchInterval: 30000,
    enabled: isAuthed,
  });

  // 3. Attendance Statistics & On-Floor Count (Real Data)
  const {
    data: attendanceStats,
    refetch: refetchAttendanceStats,
  } = useQuery({
    queryKey: ['owner-attendance-stats', user?.gymId],
    queryFn: () => OwnerAttendanceService.getAttendanceStats(),
    refetchInterval: 20000,
    enabled: isAuthed,
  });

  // 4. Daily Attendance Check-ins (Real Data for Live Floor & Activity)
  const {
    data: dailyAttendance,
    refetch: refetchDailyAttendance,
  } = useQuery({
    queryKey: ['owner-daily-attendance-recent', user?.gymId],
    queryFn: () => OwnerAttendanceService.getDailyAttendance(undefined, 10),
    enabled: isAuthed,
  });

  // 5. Recent Member Admissions (Real Data for Recent Activity)
  const {
    data: recentMembersData,
    refetch: refetchRecentMembers,
  } = useQuery({
    queryKey: ['owner-members-recent-admissions', user?.gymId],
    queryFn: () => OwnerMembersService.getMembers(undefined, 'ALL', 5),
    enabled: isAuthed,
  });

  // 6. Inline Instant Member Search Results (When typing in SearchBar)
  const {
    data: searchResults,
    isFetching: isSearching,
  } = useQuery({
    queryKey: ['owner-home-member-search', searchQuery],
    queryFn: () => OwnerMembersService.getMembers(searchQuery, 'ALL', 4),
    enabled: isAuthed && searchQuery.trim().length >= 2,
  });

  // Combined Pull-To-Refresh
  const [isRefreshing, setIsRefreshing] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        refetchOverview(),
        refetchUnread(),
        refetchAttendanceStats(),
        refetchDailyAttendance(),
        refetchRecentMembers(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Check-ins & On Floor Calculations
  const allCheckins: AttendanceItem[] = dailyAttendance?.items ?? [];
  const currentlyOnFloor: AttendanceItem[] = allCheckins.filter((i: AttendanceItem) => !i.checkOutTime);
  const currentlyInsideCount = currentlyOnFloor.length > 0
    ? currentlyOnFloor.length
    : (attendanceStats?.todayCheckIns ?? 0);

  const recentMembers: GymMemberSummary[] = recentMembersData?.members ?? [];
  const totalRevenue = overview?.metrics?.financial?.netPaid ?? 0;
  const transactionCount = overview?.metrics?.financial?.transactionCount ?? 0;
  const expiringSoon = (overview?.metrics as any)?.memberships?.expiringSoon ?? 0;
  const expiredMembers = overview?.metrics?.members?.expired ?? 0;

  const handleCategoryPress = (catId: string) => {
    if (activeCategory === catId) {
      setActiveCategory(null);
      return;
    }
    setActiveCategory(catId);
    switch (catId) {
      case 'dashboard':
        setActiveCategory(null);
        break;
      case 'members':
        // Display in-place directly below the horizontal categories rail, keeping header & bottom bar fixed
        break;
      case 'past-members':
        // Display in-place directly below the horizontal categories rail, keeping header & bottom bar fixed
        break;
      case 'expiring-memberships':
        // Display in-place directly below the horizontal categories rail, keeping header & bottom bar fixed
        break;
      case 'freeze-pause':
        // Display in-place directly below the horizontal categories rail, keeping header & bottom bar fixed
        break;
      case 'plans':
        // Display in-place directly below the horizontal categories rail, keeping header & bottom bar fixed
        break;
      case 'daily-checkin':
        router.push('/attendance' as any);
        break;
      case 'attendance-reports':
      case 'revenue-reports':
      case 'attendance-analytics':
      case 'member-growth':
      case 'trainer-performance':
        router.push('/reports' as any);
        break;
      case 'payments':
      case 'payment-history':
        router.push('/finance' as any);
        break;
      case 'trainers':
      case 'staff-roles':
      case 'assign-trainer':
      case 'pt-packages':
      case 'cctv':
      case 'inventory':
        // Display in-place on homepage directly below horizontal category rail
        break;
      case 'whatsapp-hub':
      case 'email-hub':
        // Display in-place on homepage directly below horizontal buttons
        break;
      case 'sms-hub':
        router.push('/notifications' as any);
        break;
      case 'gym-profile':
        router.push('/settings' as any);
        break;
      case 'account':
        router.push('/account' as any);
        break;
      default:
        break;
    }
  };

  // Smooth Real-Time Header Collapsing (GPU Accelerated via useNativeDriver: true)
  const HEADER_COLLAPSE_DIST = 68;
  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [0, -HEADER_COLLAPSE_DIST],
    extrapolate: 'clamp',
  });

  const topRowOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST * 0.75],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Minimizing scale down animation while scrolling up (1.0 -> 0.72)
  const topRowScale = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [1, 0.72],
    extrapolate: 'clamp',
  });

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isDark ? '#0F172A' : '#E6F8F9' },
      ]}
      edges={['top']}
    >
      <View style={styles.outerScreen}>
        {/* ============================================================ */}
        {/* 1. TOP CONTEXT HEADER (GPU-Driven Real-Time Sync on Scroll)  */}
        {/* ============================================================ */}
        <Animated.View
          style={[
            styles.blinkitHeader,
            {
              backgroundColor: isDark ? '#0F172A' : '#E6F8F9',
              borderBottomColor: isDark ? '#1E293B' : '#CBD5E1',
              transform: [{ translateY: headerTranslateY }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.blinkitHeaderTopRow,
              {
                opacity: topRowOpacity,
                transform: [
                  { scale: topRowScale },
                ],
              },
            ]}
          >
            {/* Left: Gym Name & Owner Name */}
            <View style={[styles.headerTitleCol, { flex: 1 }]}>
              <Text style={styles.headerSubtitleText}>GymDeck in</Text>
              <Text style={styles.headerMainTitle} numberOfLines={1}>
                {user?.gymName || 'My Gym'}
              </Text>
              <TouchableOpacity
                style={styles.locationSelectorRow}
                onPress={() => router.push('/account' as any)}
                activeOpacity={0.7}
              >
                <Text style={styles.locationSelectorText}>
                  {user?.fullName || 'Gym Owner'}
                </Text>
                <ChevronDown size={14} color="#0F172A" style={{ marginLeft: 2 }} />
              </TouchableOpacity>
            </View>

            {/* Right: Profile Avatar Button (Positioned & fixed on top right) */}
            <View style={styles.headerRightActions}>
              <TouchableOpacity
                style={styles.headerProfileBtn}
                onPress={() => router.push('/account' as any)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Account and profile settings"
              >
                <View style={styles.profileAvatarCircle}>
                  <Text style={styles.profileAvatarInitial}>
                    {(user?.fullName || 'Owner').charAt(0).toUpperCase()}
                  </Text>
                </View>
                {unreadCount > 0 && (
                  <View style={styles.profileUnreadDot} />
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Blinkit Search Bar Capsule */}
          <View style={styles.searchBarWrapper}>
            <View style={styles.searchRow}>
              <View style={{ flex: 1 }}>
                <SearchBar
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder='Search "Rahul", "phone", "GD-101"...'
                  onClear={() => setSearchQuery('')}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.headerQrScanBtn,
                  {
                    backgroundColor: isDark ? '#0284C7' : '#0F172A',
                    borderColor: isDark ? '#38BDF8' : '#1E293B',
                  },
                ]}
                onPress={() => setIsQrScannerOpen(true)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Scan QR pass"
              >
                <ModernRoundedQrIcon size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Instant Search Results Dropdown Overlay */}
            {searchQuery.trim().length >= 2 && (
              <View
                style={[
                  styles.searchDropdown,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radii.md,
                  },
                  shadows.medium,
                ]}
              >
                {isSearching ? (
                  <Text style={[typography.caption, { color: colors.textSecondary, padding: 14 }]}>
                    Searching member directory...
                  </Text>
                ) : searchResults?.members && searchResults.members.length > 0 ? (
                  <>
                    {searchResults.members.map((m: GymMemberSummary) => (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.searchResultRow, { borderBottomColor: colors.borderSubtle }]}
                        onPress={() => {
                          setSearchQuery('');
                          router.push(`/members/${m.id}` as any);
                        }}
                        activeOpacity={0.7}
                      >
                        <Avatar name={m.fullName} size="sm" />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={[typography.cardTitle, { color: colors.textPrimary }]}>{m.fullName}</Text>
                          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 1 }]}>
                            {m.memberCode} · {m.phone}
                          </Text>
                        </View>
                        <StatusBadge status={m.membershipStatus} />
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={styles.searchViewAllBtn}
                      onPress={() => {
                        setSearchQuery('');
                        router.push('/members' as any);
                      }}
                    >
                      <Text style={[typography.buttonSmall, { color: colors.primary }]}>
                        View all in Member Directory →
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <Text style={[typography.caption, { color: colors.textMuted, padding: 14, textAlign: 'center' }]}>
                    No members found matching "{searchQuery}"
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* Blinkit Category Horizontal Rail with Active Underline Indicator */}
          <View style={styles.categoryRailWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.categoryRailScroll}
            >
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={styles.categoryTabItem}
                    onPress={() => handleCategoryPress(cat.id)}
                    activeOpacity={0.7}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={`${cat.label} category`}
                  >
                    <View style={styles.categoryIconWrap}>
                      {cat.renderIcon(isDark, isActive)}
                    </View>
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={[
                        styles.categoryTabText,
                        isActive
                          ? [styles.categoryTabTextActive, { color: isDark ? '#F8FAFC' : '#000000' }]
                          : { color: isDark ? '#CBD5E1' : '#0F172A' },
                      ]}
                    >
                      {cat.label}
                    </Text>
                    {isActive && (
                      <View
                        style={[
                          styles.categoryActiveUnderline,
                          { backgroundColor: isDark ? '#38BDF8' : '#000000' },
                        ]}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </Animated.View>

        {/* ============================================================ */}
        {/* SCROLLABLE BODY (Pull-to-refresh starts below fixed header)  */}
        {/* ============================================================ */}
        <Animated.ScrollView
          ref={mainScrollRef}
          style={[
            styles.container,
            { backgroundColor: isDark ? '#0F172A' : '#E6F8F9' },
          ]}
          contentContainerStyle={[styles.scrollContent, { paddingTop: 182 }]}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing || isRefetchingOverview}
              onRefresh={handleRefresh}
              tintColor="transparent"
              colors={['transparent']}
              progressBackgroundColor="transparent"
              style={{ backgroundColor: 'transparent' }}
              progressViewOffset={182}
            />
          }
        >
          {/* Custom Twin Kinetic Energy Rings & Live Core Loading Spinner */}
          <View style={styles.ringSlot} pointerEvents="none">
            <TwinRingsRefreshSpinner
              isRefreshing={isRefreshing || isRefetchingOverview}
              isDark={isDark}
              scrollY={scrollY}
            />
          </View>

          {activeCategory === 'whatsapp-hub' ? (
            /* In-place Desktop-grade WhatsApp Communication Hub */
            <WhatsAppHubView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'email-hub' ? (
            /* In-place Desktop-grade Email Line Workspace */
            <EmailHubView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'members' ? (
            /* In-place Member Directory View replacing operations/recent admissions */
            <InPlaceMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'plans' ? (
            /* In-place Membership Plans Portfolio View matching desktop logic */
            <InPlacePlansView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'past-members' ? (
            /* In-place Past Members Archived & Lapsed Vault View */
            <InPlacePastMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'expiring-memberships' ? (
            /* In-place Expiring Memberships & Retention Command View */
            <InPlaceExpiringMembersView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'freeze-pause' ? (
            /* In-place Freeze & Pause Membership Retention Command View */
            <InPlaceFreezeView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'trainers' ? (
            /* In-place Trainers & Coaching Staff Command View */
            <InPlaceTrainersView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'staff-roles' ? (
            /* In-place Staff Roles & Access Governance View */
            <InPlaceStaffRolesView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'assign-trainer' ? (
            /* In-place Personal Training Clients & Coaching Roster */
            <InPlacePTClientsView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'pt-packages' ? (
            /* In-place PT Packages & Tier Pricing Portfolio */
            <InPlacePTPackagesView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'cctv' ? (
            /* In-place CCTV Surveillance & Security Streams */
            <InPlaceCCTVView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : activeCategory === 'inventory' ? (
            /* In-place Pro-Shop Inventory & Supply Chain Command */
            <InPlaceInventoryView isDark={isDark} onClose={() => setActiveCategory(null)} />
          ) : (
            <>
              {/* ============================================================ */}
              {/* 2. CURATED HERO FEATURE GRID (Blinkit "CELEBRATE" Mosaic)     */}
              {/* Seamlessly blended with header wash color (no card box)      */}
              {/* ============================================================ */}
              <View
                style={[
                  styles.curatedHeroContainer,
                  { backgroundColor: isDark ? '#0F172A' : '#E6F8F9' },
                ]}
              >
          <View style={styles.curatedHeaderRow}>
            <View>
              <Text style={styles.curatedOverline}>TODAY'S OPERATIONS</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                <Text style={styles.curatedTitle}>Floor Command</Text>
              </View>
            </View>
          </View>

          {/* Asymmetric 5-Tile Grid (Mirroring Blinkit 2-column + tall tile) */}
          <View style={styles.curatedTilesGrid}>
            {/* Left Column: TALL Tile (Slate-Blue like "Poshak, Idol & More" in Blinkit) */}
            <TouchableOpacity
              style={styles.tallFeatureTile}
              onPress={() => router.push('/attendance' as any)}
              activeOpacity={0.85}
            >
              <Text style={styles.tallTileOverline}>On Floor Now</Text>

              <View style={styles.tallTileBadgeRow}>
                <View style={styles.tallTileYellowBadge}>
                  <Text style={styles.tallTileBadgeText}>
                    {currentlyInsideCount} Active
                  </Text>
                </View>
              </View>

              <Text style={styles.tallTileSub}>
                Cap: 50 Members
              </Text>

              <View style={styles.tallTileIllustration}>
                <Dumbbell size={32} color="rgba(255, 255, 255, 0.9)" />
              </View>
            </TouchableOpacity>

            {/* Right 2x2 Column Grid */}
            <View style={styles.tileGrid2x2}>
              {/* Row 1 */}
              <View style={styles.tileRow}>
                {/* Tile 2: Today's Cash (Soft Amber) */}
                <TouchableOpacity
                  style={[styles.smallTile, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}
                  onPress={() => router.push('/finance' as any)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.smallTileTitle}>Today's Cash</Text>
                  <Text style={[styles.smallTileValue, { color: '#B45309' }]}>
                    {formatCurrency(totalRevenue)}
                  </Text>
                  <View style={[styles.smallTileChip, { backgroundColor: '#FEF3C7' }]}>
                    <Text style={[styles.smallTileChipText, { color: '#92400E' }]}>{transactionCount} Txns</Text>
                  </View>
                </TouchableOpacity>

                {/* Tile 3: Expired / Dues (Soft Rose) */}
                <TouchableOpacity
                  style={[styles.smallTile, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}
                  onPress={() => router.push('/members' as any)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.smallTileTitle}>Expired / Dues</Text>
                  <Text style={[styles.smallTileValue, { color: '#DC2626' }]}>
                    {expiredMembers} Members
                  </Text>
                  <View style={[styles.smallTileChip, { backgroundColor: '#FEE2E2' }]}>
                    <Text style={[styles.smallTileChipText, { color: '#991B1B' }]}>Defaulters</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Row 2 */}
              <View style={styles.tileRow}>
                {/* Tile 4: Expiring Soon (Soft Green) */}
                <TouchableOpacity
                  style={[styles.smallTile, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}
                  onPress={() => router.push('/members' as any)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.smallTileTitle}>Expiring Soon</Text>
                  <Text style={[styles.smallTileValue, { color: '#15803D' }]}>
                    {expiringSoon} Members
                  </Text>
                  <View style={[styles.smallTileChip, { backgroundColor: '#DCFCE7' }]}>
                    <Text style={[styles.smallTileChipText, { color: '#166534' }]}>Next 3 Days</Text>
                  </View>
                </TouchableOpacity>

                {/* Tile 5: Active Plans (Soft Purple) */}
                <TouchableOpacity
                  style={[styles.smallTile, { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' }]}
                  onPress={() => router.push('/plans' as any)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.smallTileTitle}>Active Plans</Text>
                  <Text style={[styles.smallTileValue, { color: '#7E22CE' }]}>
                    {overview?.metrics.memberships.activeSubscriptions ?? 0}
                  </Text>
                  <View style={[styles.smallTileChip, { backgroundColor: '#F3E8FF' }]}>
                    <Text style={[styles.smallTileChipText, { color: '#6B21A8' }]}>Catalog</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* ============================================================ */}
        {/* GRAPHIC HORIZONTAL LINE DIVIDER (Ending Color Wash Section)  */}
        {/* ============================================================ */}
        <CuratedSectionBottomDivider isDark={isDark} />

        {/* ============================================================ */}
        {/* MAIN BODY SECTIONS                                           */}
        {/* ============================================================ */}
        <View
          style={[
            styles.mainBodyContainer,
            {
              backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
              paddingBottom: layout.bottomNavHeight + 52,
            },
          ]}
        >
          {/* ============================================================ */}
          {/* 3. COMMUNICATION HUB (WhatsApp, SMS, Email Channels)         */}
          {/* ============================================================ */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={styles.sectionMainTitle}>Communication Hub</Text>
                <Text style={styles.sectionSubtitle}>Broadcasts, alerts & client touchpoints</Text>
              </View>
            </View>

            {/* 3 Channel Cards Row: WhatsApp, SMS, Email */}
            <View style={styles.commHubRow}>
              {/* Card 1: WhatsApp (Official WhatsApp Green #25D366 & Official Vector Logo) */}
              <TouchableOpacity
                style={[
                  styles.commCard,
                  {
                    backgroundColor: '#25D366',
                    borderColor: '#20BA5A',
                  },
                ]}
                onPress={() => setActiveCategory('whatsapp-hub')}
                activeOpacity={0.82}
              >
                <View style={styles.commCardTop}>
                  <View style={[styles.commIconBox, { backgroundColor: 'rgba(255, 255, 255, 0.22)' }]}>
                    <OfficialWhatsAppIcon size={22} color="#FFFFFF" />
                  </View>
                </View>
                <View style={{ marginTop: 10 }}>
                  <Text style={[styles.commCardTitle, { color: '#FFFFFF', fontWeight: '900' }]}>
                    WhatsApp
                  </Text>
                  <Text style={[styles.commCardDesc, { color: 'rgba(255, 255, 255, 0.95)' }]} numberOfLines={1}>
                    Instant Line
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Card 2: SMS */}
              <TouchableOpacity
                style={[
                  styles.commCard,
                  {
                    backgroundColor: isDark ? '#1E3A8A' : '#EFF6FF',
                    borderColor: isDark ? '#3B82F6' : '#BFDBFE',
                  },
                ]}
                onPress={() => router.push('/notifications' as any)}
                activeOpacity={0.82}
              >
                <View style={styles.commCardTop}>
                  <View style={[styles.commIconBox, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#DBEAFE' }]}>
                    <Smartphone size={20} color="#2563EB" strokeWidth={2.4} />
                  </View>
                </View>
                <View style={{ marginTop: 10 }}>
                  <Text style={[styles.commCardTitle, { color: isDark ? '#F8FAFC' : '#0F172A', fontWeight: '800' }]}>
                    SMS
                  </Text>
                  <Text style={[styles.commCardDesc, { color: isDark ? '#BFDBFE' : '#1D4ED8' }]} numberOfLines={1}>
                    DLT Gateway
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Card 3: Email */}
              <TouchableOpacity
                style={[
                  styles.commCard,
                  {
                    backgroundColor: isDark ? '#4C1D95' : '#FAF5FF',
                    borderColor: isDark ? '#8B5CF6' : '#E9D5FF',
                  },
                ]}
                onPress={() => setActiveCategory('email-hub')}
                activeOpacity={0.82}
              >
                <View style={styles.commCardTop}>
                  <View style={[styles.commIconBox, { backgroundColor: isDark ? 'rgba(139, 92, 246, 0.2)' : '#F3E8FF' }]}>
                    <Mail size={20} color="#7C3AED" strokeWidth={2.4} />
                  </View>
                </View>
                <View style={{ marginTop: 10 }}>
                  <Text style={[styles.commCardTitle, { color: isDark ? '#F8FAFC' : '#0F172A', fontWeight: '800' }]}>
                    Email
                  </Text>
                  <Text style={[styles.commCardDesc, { color: isDark ? '#DDD6FE' : '#6D28D9' }]} numberOfLines={1}>
                    Postal Mail
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>


        {/* ============================================================ */}
        {/* 6. RECENT ACTIVITY (Chronological Mobile Feed)               */}
        {/* ============================================================ */}
        <View style={[styles.sectionBlock, { marginTop: 36 }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionMainTitle}>Recent Admissions</Text>
            <TouchableOpacity
              onPress={() => {
                setActiveCategory('members');
                mainScrollRef.current?.scrollTo({ y: 0, animated: true });
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.sectionActionLink}>Directory →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.activityFeedList}>
            {/* Card Background Gradient fading to page background at the bottom (matching WhatsApp Hub FAQ card) */}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="admissionsFadeGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop
                      offset="0%"
                      stopColor={isDark ? '#0F172A' : '#FFFFFF'}
                      stopOpacity={1}
                    />
                    <Stop
                      offset="65%"
                      stopColor={isDark ? '#0F172A' : '#FFFFFF'}
                      stopOpacity={1}
                    />
                    <Stop
                      offset="100%"
                      stopColor={isDark ? '#080E14' : '#F8FAFC'}
                      stopOpacity={0.88}
                    />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#admissionsFadeGrad)" rx={18} />
              </Svg>
            </View>

            {recentMembers.length > 0 ? (
              recentMembers.slice(0, 4).map((member: GymMemberSummary, idx: number) => (
                <TouchableOpacity
                  key={member.id}
                  style={[
                    styles.activityFeedRow,
                    idx < Math.min(recentMembers.length, 4) - 1 && styles.activityRowDivider,
                  ]}
                  onPress={() => router.push(`/members/${member.id}` as any)}
                  activeOpacity={0.7}
                >
                  {/* Member Profile Avatar (Real Database Profile Pic or Desktop-Matching SVG Avatar) */}
                  <Avatar
                    name={member.fullName}
                    photoUrl={member.profilePhotoUrl}
                    gender={(member as any).gender}
                    size="md"
                    showStatusDot={false}
                  />

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.activityTitle} numberOfLines={1}>
                      {member.fullName}
                    </Text>
                    <Text style={styles.activityMeta}>
                      {member.memberCode} · Admitted {new Date(member.joinedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </Text>
                  </View>

                  {/* Clean Modern View Action Button replacing the tabular */}
                  <View style={styles.activityViewBtn}>
                    <Eye size={13} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.activityViewBtnText}>View</Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyActivityRow}>
                <Text style={styles.emptyActivityText}>
                  No recent member admissions logged today.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Elegant Brand Signature Footer (Matching Desktop App) */}
        <BrandSignatureFooter isDark={isDark} />
        </View>
        </>
      )}
      </Animated.ScrollView>
      </View>
      {/* QR Scanner Camera Modal */}
      <QrScannerModal
        visible={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        isDark={isDark}
        onScanResult={(data) => {
          // If valid member code e.g. GD-101 or member id, navigate directly
          if (data.startsWith('GD-') || data.startsWith('mem-')) {
            router.push('/attendance' as any);
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  outerScreen: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  ringSlot: {
    position: 'absolute',
    top: -42,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  ringContainer: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 0,
  },

  mainBodyContainer: {
    flex: 1,
  },

  /* 1. Blinkit Top Context Header (Unified Upper Portion) */
  blinkitHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#E6F8F9', // Blinkit fresh cyan/mint wash
    paddingTop: 8,
    paddingHorizontal: 0,
    paddingBottom: 0,
    borderBottomWidth: 1.5,
    zIndex: 50,
  },
  blinkitHeaderTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerSubtitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: -0.2,
  },
  headerMainTitle: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
    marginTop: 1,
  },
  locationSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  locationSelectorText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  cashWalletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  cashIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  cashAmountText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerProfileBtn: {
    position: 'relative',
  },
  profileAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarInitial: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  profileUnreadDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EA4303',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },

  /* Search Bar Wrapper */
  searchBarWrapper: {
    position: 'relative',
    paddingHorizontal: 16,
    marginBottom: 8,
    zIndex: 20,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerQrScanBtn: {
    width: 44,
    height: 44,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchDropdown: {
    position: 'absolute',
    top: 52,
    left: 16,
    right: 74,
    borderWidth: 1,
    zIndex: 30,
    overflow: 'hidden',
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchViewAllBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Category Horizontal Rail */
  categoryRailWrapper: {
    marginTop: 6,
    marginBottom: 0,
    width: '100%',
  },
  categoryRailScroll: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 0,
    paddingHorizontal: 16,
  },
  categoryTabItem: {
    alignItems: 'center',
    paddingBottom: 7,
    width: 68,
    position: 'relative',
  },
  categoryIconWrap: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  categoryTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryTabTextActive: {
    fontWeight: '900',
    color: '#000000',
  },
  categoryActiveUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 2,
    right: 2,
    height: 3,
    backgroundColor: '#000000',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },

  /* 2. Curated Hero Feature Grid (Blinkit "CELEBRATE" Mosaic) */
  curatedHeroContainer: {
    paddingHorizontal: 16,
    paddingTop: 36,
    paddingBottom: 16,
  },
  curatedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  curatedOverline: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#00838F',
  },
  curatedTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#006064',
    letterSpacing: -0.4,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
    marginLeft: 6,
  },
  curatedTilesGrid: {
    flexDirection: 'row',
    gap: 8,
  },

  /* Tall Tile (Left Column) */
  tallFeatureTile: {
    flex: 1.1,
    backgroundColor: '#3B82F6', // Vibrant Slate-Blue like Blinkit's tall tile
    borderRadius: 16,
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 160,
  },
  tallTileOverline: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tallTileBadgeRow: {
    marginVertical: 4,
  },
  tallTileYellowBadge: {
    backgroundColor: '#FACC15', // Bright yellow pill like Blinkit price chip
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  tallTileBadgeText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  tallTileSub: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  tallTileIllustration: {
    alignSelf: 'flex-end',
    marginTop: 8,
  },

  /* 2x2 Grid (Right Column) */
  tileGrid2x2: {
    flex: 2,
    gap: 8,
  },
  tileRow: {
    flexDirection: 'row',
    gap: 8,
  },
  smallTile: {
    flex: 1,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    minHeight: 76,
    justifyContent: 'space-between',
  },
  smallTileTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  smallTileValue: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  smallTileChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  smallTileChipText: {
    fontSize: 9.5,
    fontWeight: '800',
  },

  /* 3. Section Common */
  sectionBlock: {
    marginTop: 22,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionMainTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  sectionActionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EA4303',
  },

  /* Communication Hub 3-Card Row */
  commHubRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  commCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.2,
    padding: 11,
    justifyContent: 'space-between',
    minHeight: 126,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  commCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  commCardDesc: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
    marginBottom: 8,
  },
  commActionBtn: {
    paddingVertical: 5,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commActionBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },

  /* Horizontal Product-Card Rail (Active on Floor) */
  productCardsRail: {
    flexDirection: 'row',
    paddingBottom: 6,
  },
  productCard: {
    width: 144,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginRight: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  productCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  liveFloorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveChipDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
    marginRight: 4,
  },
  liveChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  productAvatarBox: {
    alignItems: 'center',
    marginVertical: 4,
  },
  productMemberName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
    textAlign: 'center',
  },
  productMemberMeta: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 1,
  },
  productCardBtn: {
    marginTop: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productCardBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  emptyFloorCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  emptyFloorIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },

  /* 4. Attention Rail */
  attentionRail: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  attentionCard: {
    width: 250,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginRight: 10,
  },
  attentionCardHeader: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  attentionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  attentionBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  attentionCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  attentionCardDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 15,
  },
  attentionCardActionRow: {
    marginTop: 8,
  },
  attentionCardActionText: {
    fontSize: 11.5,
    fontWeight: '800',
  },

  /* 5. 1-Thumb Quick Action Rail */
  actionRailScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  actionRailItem: {
    alignItems: 'center',
    width: 76,
  },
  actionIconSquircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  actionRailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },

  /* 6. Recent Activity Feed */
  activityFeedList: {
    backgroundColor: 'transparent',
    borderRadius: 18,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 0,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingBottom: 4,
    overflow: 'hidden',
  },
  activityFeedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  activityRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  activityIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFF4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  activityMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  activityViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: '#0F172A',
    gap: 5,
  },
  activityViewBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  emptyActivityRow: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyActivityText: {
    fontSize: 12,
    color: '#94A3B8',
  },
});

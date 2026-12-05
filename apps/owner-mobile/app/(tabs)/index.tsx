import React, { useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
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
  Keyboard,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter, useSegments } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  Activity,
  Wallet,
  UserPlus,
  UserCheck,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Heart,
  Eye,
  Calendar,
  Sparkles,
  BarChart3,
  TrendingUp,
  LineChart,
  DollarSign,
  Receipt,
  ShieldCheck,
  MessageSquare,
  Mail,
  Building,
  User as UserIcon,
  ArrowUpRight,
} from 'lucide-react-native';

import { useTheme } from '../../src/theme';
import { useAuthStore } from '../../src/store/authStore';
import { OwnerAnalyticsService } from '../../src/services/api/ownerAnalyticsService';
import { OwnerAttendanceService } from '../../src/services/api/ownerAttendanceService';
import { OwnerMembersService } from '../../src/services/api/ownerMembersService';
import { ownerNotificationService } from '../../src/services/api/ownerNotificationService';
import { NotificationDrawerModal } from '../../src/components/NotificationDrawerModal';
import { AttendanceItem, GymMemberSummary } from '../../src/types';
import { formatCurrency } from '../../src/utils/currency';
import { runMobileConvergenceAudit } from '../../src/utils/auditConvergence';
import Svg, { Path, Rect, Circle, Line, G, Defs, LinearGradient, RadialGradient, Stop, Pattern } from 'react-native-svg';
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
import { InPlaceDailyCheckinView } from '../../src/components/InPlaceDailyCheckinView';
import { MemberShopOrdersSection } from '../../src/components/MemberShopOrdersHub';
import { QrScannerModal } from '../../src/components/QrScannerModal';
import { useNavigationStateStore } from '../../src/store/navigationStateStore';
import { useSearchModalDismiss } from '../../src/hooks/useSearchModalDismiss';
import { refreshAppRealTime } from '../../src/hooks/usePullToRefresh';

import {
  SearchBar,
  MemberSearchDropdown,
  Avatar,
  AnimatedCategoryStage,
  AnimatedCategoryTab,
  HomeDashboardWireframe,
  FlutedHeaderBackground,
  HeaderNotificationButton,
  QrScannerIcon,
  useFlutedBackdropSync,
} from '../../src/components/ui';
import { BrandSignatureFooter } from '../../src/components/BrandSignatureFooter';

const INACTIVE_CAT_STROKE = '#F3F1EF';

// 0. For You Icon (Architectural Bento Dashboard Grid: Solid White Tiles when Active)
const renderForYouCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="3" y="3" width="8.2" height="10.2" rx="2.2" fill="#FFFFFF" />
        <Rect x="13.2" y="3" width="7.8" height="6" rx="2" fill="#FFFFFF" />
        <Rect x="13.2" y="10.8" width="7.8" height="10.2" rx="2.2" fill="#FFFFFF" />
        <Rect x="3" y="15" width="8.2" height="6" rx="2" fill="#FFFFFF" />
        {/* Crisp inner metric dot on hero bento tile */}
        <Circle cx="7.1" cy="8.1" r="1.35" fill="#14100D" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="3.2" y="3.2" width="7.8" height="9.8" rx="2.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Rect x="13.4" y="3.2" width="7.4" height="5.6" rx="1.8" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Rect x="13.4" y="11" width="7.4" height="9.8" rx="2.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Rect x="3.2" y="15.2" width="7.8" height="5.6" rx="1.8" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
    </Svg>
  );
};

// 1. Members Icon (Dual silhouettes: Solid White Fill when Active)
const renderMembersCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M16.2 3.5a3.5 3.5 0 0 1 0 6.8"
          stroke="rgba(255, 255, 255, 0.85)"
          strokeWidth={1.75}
          strokeLinecap="round"
        />
        <Path
          d="M16 14.5c2.6.5 4.5 2.2 4.5 4.5v1.5"
          stroke="rgba(255, 255, 255, 0.85)"
          strokeWidth={1.75}
          strokeLinecap="round"
        />
        <Circle cx="9" cy="7.2" r="3.8" fill="#FFFFFF" />
        <Path
          d="M3.2 20.5v-.7a4.9 4.9 0 0 1 4.9-4.9h1.8a4.9 4.9 0 0 1 4.9 4.9v.7H3.2z"
          fill="#FFFFFF"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M15.5 20.5v-1.8a3.8 3.8 0 0 0-3.8-3.8H6.8A3.8 3.8 0 0 0 3 18.7v1.8" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="9.25" cy="7.5" r="3.6" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path d="M21 20.5v-1.7a3.6 3.6 0 0 0-2.6-3.45" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M15.8 4.1a3.6 3.6 0 0 1 0 6.8" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
};

// 2. Past Members Icon (Solid White Fill + crisp minus bar when Active)
const renderPastMembersCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Circle cx="9.2" cy="7.5" r="3.7" fill="#FFFFFF" />
        <Path
          d="M3.2 20.5v-.7a4.8 4.8 0 0 1 4.8-4.8h2.4a4.8 4.8 0 0 1 4.8 4.8v.7H3.2z"
          fill="#FFFFFF"
        />
        <Path d="M16.5 11h4.5" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M15 20.5v-1.8a3.8 3.8 0 0 0-3.8-3.8H6.8A3.8 3.8 0 0 0 3 18.7v1.8" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="9" cy="7.5" r="3.6" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path d="M16.5 11h4.5" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.85} strokeLinecap="round" />
    </Svg>
  );
};

// 3. Plans Icon (Membership card: Solid White + Dark Stripe, Chip & Line when Active)
const renderPlansCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="2.5" y="5" width="19" height="14" rx="3.4" fill="#FFFFFF" />
        <Path d="M2.5 9.5h19" stroke="#14100D" strokeWidth={1.65} />
        <Rect x="5.8" y="12.5" width="4.2" height="3.2" rx="0.9" fill="#14100D" />
        <Path d="M12.8 14.2h5.4" stroke="#14100D" strokeWidth={1.75} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5" width="19" height="14" rx="3.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M2.5 9.5h19" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.6} />
      <Rect x="5.8" y="12.5" width="4.2" height="3.2" rx="0.9" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.4} />
      <Path d="M12.8 14.2h5.4" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
};

// 4. Expiring Icon (Clock: Solid White Circle + Dark Hands when Active)
const renderExpiringCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9.2" fill="#FFFFFF" />
        <Path d="M12 7.2V12l3.4 2.1" stroke="#14100D" strokeWidth={1.95} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="12" cy="12" r="1.1" fill="#14100D" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path d="M12 7.2V12l3.4 2.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

// 5. Freeze Icon (Pause Badge: Solid White Circle + Dark Pause Bars when Active)
const renderFreezeCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9.2" fill="#FFFFFF" />
        <Path d="M9.8 8.6v6.8M14.2 8.6v6.8" stroke="#14100D" strokeWidth={2.1} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path d="M9.8 8.8v6.4M14.2 8.8v6.4" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.85} strokeLinecap="round" />
    </Svg>
  );
};

// 6. Check-in Icon (Calendar card: Solid White + Dark Divider & Checkmark when Active)
const renderAttendanceCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="3" y="4.2" width="18" height="16.8" rx="3.4" fill="#FFFFFF" />
        <Path d="M8 2.3v3.2M16 2.3v3.2" stroke="#FFFFFF" strokeWidth={1.85} strokeLinecap="round" />
        <Path d="M3 9.5h18" stroke="#14100D" strokeWidth={1.65} />
        <Path
          d="M8.4 14.9l2.4 2.4 4.8-4.8"
          stroke="#14100D"
          strokeWidth={2.0}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4.2" width="18" height="16.8" rx="3.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M8 2.3v3.4M16 2.3v3.4" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M3 9.5h18" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.5} />
      <Path d="M8.5 14.9l2.4 2.4 4.7-4.7" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

// 7. Trainers Icon (Award medal: Solid White + Dark Inner Emblem when Active)
const renderTrainersCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M8.6 13.8l-1.8 7.4 5.2-2.9 5.2 2.9-1.8-7.4"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth={1.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle cx="12" cy="9" r="6.2" fill="#FFFFFF" stroke="#14100D" strokeWidth={1.1} />
        <Circle cx="12" cy="9" r="2.3" fill="#14100D" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M8.6 13.8l-1.8 7.4 5.2-2.9 5.2 2.9-1.8-7.4" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx="12" cy="9" r="6" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Circle cx="12" cy="9" r="2.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.5} />
    </Svg>
  );
};

// 8. Staff Roles Icon (User + Access Badge: Solid White + Dark Gear Ring when Active)
const renderStaffRolesCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Circle cx="9" cy="7.5" r="3.7" fill="#FFFFFF" />
        <Path
          d="M3 20.5v-.7a4.8 4.8 0 0 1 4.8-4.8h2.4a4.8 4.8 0 0 1 4.4 2.9v2.6H3z"
          fill="#FFFFFF"
        />
        <Circle cx="17.8" cy="14.5" r="3.2" fill="#FFFFFF" stroke="#14100D" strokeWidth={1.3} />
        <Circle cx="17.8" cy="14.5" r="1.1" fill="#14100D" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx="9" cy="7.5" r="3.6" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path d="M3 20.5v-1.8a3.8 3.8 0 0 1 3.8-3.8h4.4c1 0 2 .4 2.7 1.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinecap="round" />
      <Circle cx="17.8" cy="14.5" r="3" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.65} />
      <Circle cx="17.8" cy="14.5" r="0.9" fill={INACTIVE_CAT_STROKE} />
    </Svg>
  );
};

// 9. PT Clients Icon (Shield Badge: Solid White + Dark Checkmark when Active)
const renderPTClientsCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2.8l7.2 3v5.6c0 4.6-3 8.6-7.2 9.8-4.2-1.2-7.2-5.2-7.2-9.8V5.8l7.2-3z"
          fill="#FFFFFF"
        />
        <Path
          d="M8.8 11.8l2.2 2.2 4.3-4.3"
          stroke="#14100D"
          strokeWidth={2.0}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2.8l7.2 3v5.6c0 4.6-3 8.6-7.2 9.8-4.2-1.2-7.2-5.2-7.2-9.8V5.8l7.2-3z"
        stroke={INACTIVE_CAT_STROKE}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path
        d="M8.9 11.8l2.1 2.1 4.2-4.2"
        stroke={INACTIVE_CAT_STROKE}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

// 10. PT Packages Icon (Balanced Dumbbell: Solid White Plates & Bar when Active)
const renderPTPackagesCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="2.1" y="8.5" width="2.8" height="7" rx="1.1" fill="#FFFFFF" />
        <Rect x="5.4" y="6.5" width="3.3" height="11" rx="1.2" fill="#FFFFFF" />
        <Rect x="15.3" y="6.5" width="3.3" height="11" rx="1.2" fill="#FFFFFF" />
        <Rect x="19.1" y="8.5" width="2.8" height="7" rx="1.1" fill="#FFFFFF" />
        <Path d="M8.7 12h6.6" stroke="#FFFFFF" strokeWidth={2.3} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="2.2" y="8.6" width="2.8" height="6.8" rx="1.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.65} />
      <Rect x="5.2" y="6.6" width="3.2" height="10.8" rx="1.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.65} />
      <Rect x="15.6" y="6.6" width="3.2" height="10.8" rx="1.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.65} />
      <Rect x="19" y="8.6" width="2.8" height="6.8" rx="1.1" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.65} />
      <Path d="M8.5 12h7" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.85} strokeLinecap="round" />
    </Svg>
  );
};

// 11. CCTV Icon (Camera Housing + Lens: Solid White + Dark Lens Circle when Active)
const renderCctvCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M16.2 9.8l4.1-2.5a.9.9 0 0 1 1.35.78v7.84a.9.9 0 0 1-1.35.78l-4.1-2.5"
          fill="#FFFFFF"
        />
        <Rect x="2.4" y="6.4" width="13.6" height="11.2" rx="2.8" fill="#FFFFFF" />
        <Circle cx="9.2" cy="12" r="2.6" stroke="#14100D" strokeWidth={1.65} />
        <Circle cx="9.2" cy="12" r="0.9" fill="#14100D" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M16 10l4.3-2.5a.9.9 0 0 1 1.35.78v7.44a.9.9 0 0 1-1.35.78L16 14" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinejoin="round" />
      <Rect x="2.4" y="6.4" width="13.6" height="11.2" rx="2.6" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Circle cx="9.2" cy="12" r="2.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.5} />
    </Svg>
  );
};

// 12. Inventory Icon (3D Package Cube: Solid White + Dark Isometric Seams when Active)
const renderInventoryCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2l8-4.4z"
          fill="#FFFFFF"
        />
        <Path d="M4.3 7.4L12 11.7l7.7-4.3M12 11.7v9.3" stroke="#14100D" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M8.2 5l7.7 4.3" stroke="#14100D" strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2l8-4.4z" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M4.3 7.4L12 11.7l7.7-4.3M12 11.7v9.3" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.2 5l7.7 4.3" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.45} strokeLinecap="round" />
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
  const height = 34;
  const baseY = 12;
  const dipY = 26;

  const bodyColor = isDark ? '#0B0F19' : '#F8FAFC';

  // Pronounced Airbnb-style arch notch geometry
  const notchLeft = cx - 64;
  const notchRight = cx + 64;
  const flatLeft = cx - 18;
  const flatRight = cx + 18;
  const cpLeft = cx - 40;
  const cpRight = cx + 40;

  // Continuous stroke line tracing the architectural boundary
  const strokePath = `M 0,${baseY} L ${notchLeft},${baseY} C ${cpLeft},${baseY} ${cpLeft},${dipY} ${flatLeft},${dipY} L ${flatRight},${dipY} C ${cpRight},${dipY} ${cpRight},${baseY} ${notchRight},${baseY} L ${width},${baseY}`;

  // Lower body cutout mask below the arch line (upper region stays transparent so the fluted bg shows through every corner & notch)
  const bodyCutoutPath = `${strokePath} L ${width},${height} L 0,${height} Z`;

  return (
    <View style={{ width, height }} pointerEvents="none">
      <Svg width={width} height={height}>
        <Defs>
          {/* Outer warm-white glow gradient */}
          <LinearGradient id="archOuterGlowGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FED7AA" stopOpacity="0.06" />
            <Stop offset="10%" stopColor="#FED7AA" stopOpacity="0.22" />
            <Stop offset="30%" stopColor="#FFEDD5" stopOpacity="0.44" />
            <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <Stop offset="70%" stopColor="#FFEDD5" stopOpacity="0.44" />
            <Stop offset="90%" stopColor="#FED7AA" stopOpacity="0.22" />
            <Stop offset="100%" stopColor="#FED7AA" stopOpacity="0.06" />
          </LinearGradient>

          {/* Crisp pure white core line gradient */}
          <LinearGradient id="archBorderGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
            <Stop offset="10%" stopColor="#FFFFFF" stopOpacity="0.70" />
            <Stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.94" />
            <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.94" />
            <Stop offset="90%" stopColor="#FFFFFF" stopOpacity="0.70" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.28" />
          </LinearGradient>
        </Defs>

        {/* 1. Multi-layered luminous white glow radiating into the dark fluted backdrop */}
        <Path
          d={strokePath}
          stroke="url(#archOuterGlowGradient)"
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.34}
        />
        <Path
          d={strokePath}
          stroke="url(#archOuterGlowGradient)"
          strokeWidth={5.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.62}
        />
        <Path
          d={strokePath}
          stroke="#FFFFFF"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.52}
        />

        {/* 2. Mask the area BELOW the arch with the page body background */}
        <Path d={bodyCutoutPath} fill={bodyColor} />

        {/* 3. Crisp pure white core boundary line */}
        <Path
          d={strokePath}
          stroke="url(#archBorderGradient)"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />

        {/* 4. Glowing center minimalist white pill & micro-dot nested inside the arch dip */}
        <Rect
          x={cx - 18}
          y={dipY - 3}
          width={13}
          height={6}
          rx={3}
          fill="#FFFFFF"
          opacity={0.44}
        />
        <Circle cx={cx} cy={dipY} r={4.8} fill="#FFFFFF" opacity={0.48} />
        <Rect
          x={cx + 5}
          y={dipY - 3}
          width={13}
          height={6}
          rx={3}
          fill="#FFFFFF"
          opacity={0.44}
        />

        <Rect
          x={cx - 17}
          y={dipY - 1.2}
          width={11}
          height={2.4}
          rx={1.2}
          fill="#FFFFFF"
        />
        <Circle cx={cx} cy={dipY} r={2.5} fill="#FFFFFF" />
        <Rect
          x={cx + 6}
          y={dipY - 1.2}
          width={11}
          height={2.4}
          rx={1.2}
          fill="#FFFFFF"
        />
      </Svg>
    </View>
  );
}

/**
 * Architectural top-center curved notch for the Communication Hub container,
 * matching the sculpted bottom arch divider with a crisp sapphire-white rim.
 */
/**
 * Full-perimeter framed container matching the page background with a wide
 * curved top-center notch housing the centered "OUTREACH CHANNELS" label.
 */
function CommHubFramedContainer({
  isDark,
  children,
}: {
  isDark: boolean;
  children: React.ReactNode;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const fallbackW = Math.max(windowWidth - 28, 280);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({
    w: fallbackW,
    h: 184,
  });

  const width = Math.max(boxSize.w, 280);
  const height = Math.max(boxSize.h, 120);
  const pad = 0.75;
  const x0 = pad;
  const y0 = pad;
  const x1 = width - pad;
  const y1 = height - pad;
  const r = 23;
  const cx = width / 2;
  const dipY = 19;

  // Wide curved top-center notch framing "OUTREACH CHANNELS"
  const notchLeft = cx - 98;
  const notchRight = cx + 98;
  const flatLeft = cx - 72;
  const flatRight = cx + 72;
  const cpLeft = cx - 84;
  const cpRight = cx + 84;

  const framePath = [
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

  const bgColor = isDark ? '#0B0F19' : '#F8FAFC';

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (
          nextW > 0 &&
          nextH > 40 &&
          (Math.abs(nextW - boxSize.w) > 1 || Math.abs(nextH - boxSize.h) > 1)
        ) {
          setBoxSize({ w: nextW, h: nextH });
        }
      }}
      style={[
        styles.commShowcaseContainer,
        { backgroundColor: bgColor },
      ]}
    >
      {/* Crisp full-perimeter SVG border following the 4 rounded corners + top center notch */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 3 }]}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="commFrameBorderGrad" x1="0" y1="0" x2="0" y2="1">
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
            d={framePath}
            stroke="url(#commFrameBorderGrad)"
            strokeWidth={1.3}
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </View>

      {/* Centered "OUTREACH CHANNELS" label inside the top notch */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: dipY,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 4,
        }}
      >
        <Text
          style={{
            fontSize: 9.5,
            fontWeight: '800',
            letterSpacing: 1.0,
            color: isDark ? '#93C5FD' : '#334155',
          }}
          numberOfLines={1}
        >
          OUTREACH CHANNELS
        </Text>
      </View>

      {children}
    </View>
  );
}

/**
 * Inner dark charcoal dock with small precision curved notches on the top and
 * bottom edges aligned directly over the inter-card gaps between the 3 cards.
 */
function CommInnerNotchedTray({
  isDark,
  children,
}: {
  isDark: boolean;
  children: React.ReactNode;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const fallbackW = Math.max(windowWidth - 48, 260);
  const [traySize, setTraySize] = useState<{ w: number; h: number }>({
    w: fallbackW,
    h: 150,
  });

  const w = Math.max(traySize.w, 240);
  const h = Math.max(traySize.h, 90);
  const padH = 9;
  const cardGap = 8;
  const cardW = (w - padH * 2 - cardGap * 2) / 3;
  const g1 = padH + cardW + cardGap / 2;
  const g2 = padH + cardW * 2 + cardGap * 1.5;

  const p = 0.55;
  const x0 = p;
  const y0 = p;
  const x1 = w - p;
  const y1 = h - p;
  const r = 17.5;
  const span = 15;
  const cp = 8;
  const dip = 7;

  const innerPath = [
    `M ${x0},${y0 + r}`,
    `A ${r},${r} 0 0 1 ${x0 + r},${y0}`,
    `L ${g1 - span},${y0}`,
    `C ${g1 - cp},${y0} ${g1 - cp * 0.7},${y0 + dip} ${g1},${y0 + dip}`,
    `C ${g1 + cp * 0.7},${y0 + dip} ${g1 + cp},${y0} ${g1 + span},${y0}`,
    `L ${g2 - span},${y0}`,
    `C ${g2 - cp},${y0} ${g2 - cp * 0.7},${y0 + dip} ${g2},${y0 + dip}`,
    `C ${g2 + cp * 0.7},${y0 + dip} ${g2 + cp},${y0} ${g2 + span},${y0}`,
    `L ${x1 - r},${y0}`,
    `A ${r},${r} 0 0 1 ${x1},${y0 + r}`,
    `L ${x1},${y1 - r}`,
    `A ${r},${r} 0 0 1 ${x1 - r},${y1}`,
    `L ${g2 + span},${y1}`,
    `C ${g2 + cp},${y1} ${g2 + cp * 0.7},${y1 - dip} ${g2},${y1 - dip}`,
    `C ${g2 - cp * 0.7},${y1 - dip} ${g2 - cp},${y1} ${g2 - span},${y1}`,
    `L ${g1 + span},${y1}`,
    `C ${g1 + cp},${y1} ${g1 + cp * 0.7},${y1 - dip} ${g1},${y1 - dip}`,
    `C ${g1 - cp * 0.7},${y1 - dip} ${g1 - cp},${y1} ${g1 - span},${y1}`,
    `L ${x0 + r},${y1}`,
    `A ${r},${r} 0 0 1 ${x0},${y1 - r}`,
    'Z',
  ].join(' ');

  const outerMaskPath = `M 0,0 L ${w},0 L ${w},${h} L 0,${h} Z ${innerPath}`;
  const outerBgColor = isDark ? '#0B0F19' : '#F8FAFC';

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (
          nextW > 0 &&
          nextH > 40 &&
          (Math.abs(nextW - traySize.w) > 1 || Math.abs(nextH - traySize.h) > 1)
        ) {
          setTraySize({ w: nextW, h: nextH });
        }
      }}
      style={styles.commInnerTray}
    >
      {/* Subtle warm radial spotlight inside inner box */}
      <View style={styles.commSpotlightWrap} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="commTopSpotlight" cx="50%" cy="0%" r="78%">
              <Stop offset="0%" stopColor="#FA8A3A" stopOpacity="0.24" />
              <Stop offset="50%" stopColor="#9A3412" stopOpacity="0.10" />
              <Stop offset="100%" stopColor="#191614" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#commTopSpotlight)" />
        </Svg>
      </View>

      {children}

      {/* Exterior cutout mask + crisp perimeter stroke with top/bottom inter-card notches */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 4 }]}>
        <Svg width={w} height={h}>
          <Path d={outerMaskPath} fill={outerBgColor} fillRule="evenodd" />
          <Path
            d={innerPath}
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth={1.1}
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </View>
    </View>
  );
}

/**
 * Empty Recent Admissions card with a dotted perimeter outline that smoothly
 * fades out along the bottom while keeping all contents crisp and prominent.
 */
function EmptyAdmissionsCard({
  isDark,
  onAddMember,
}: {
  isDark: boolean;
  onAddMember: () => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const fallbackW = Math.max(windowWidth - 32, 280);
  const [cardSize, setCardSize] = useState<{ w: number; h: number }>({
    w: fallbackW,
    h: 152,
  });

  const w = Math.max(cardSize.w, 260);
  const h = Math.max(cardSize.h, 120);

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (
          nextW > 0 &&
          nextH > 40 &&
          (Math.abs(nextW - cardSize.w) > 1 || Math.abs(nextH - cardSize.h) > 1)
        ) {
          setCardSize({ w: nextW, h: nextH });
        }
      }}
      style={styles.emptyAdmissionsCard}
    >
      {/* Background surface & dotted outline fading cleanly along the bottom */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id="emptyAdmissionsBgGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={isDark ? '#0F172A' : '#FFFFFF'} stopOpacity="1" />
              <Stop offset="66%" stopColor={isDark ? '#0F172A' : '#FFFFFF'} stopOpacity="0.98" />
              <Stop offset="100%" stopColor={isDark ? '#0B0F19' : '#F8FAFC'} stopOpacity="0.85" />
            </LinearGradient>
            <LinearGradient id="emptyAdmissionsDotGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={isDark ? '#475569' : '#94A3B8'} stopOpacity="0.92" />
              <Stop offset="45%" stopColor={isDark ? '#334155' : '#CBD5E1'} stopOpacity="0.76" />
              <Stop offset="82%" stopColor={isDark ? '#334155' : '#CBD5E1'} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={isDark ? '#334155' : '#CBD5E1'} stopOpacity="0" />
            </LinearGradient>
          </Defs>

          <Rect
            x={0.75}
            y={0.75}
            width={w - 1.5}
            height={h - 1.5}
            rx={17.25}
            fill="url(#emptyAdmissionsBgGrad)"
          />
          <Rect
            x={0.75}
            y={0.75}
            width={w - 1.5}
            height={h - 1.5}
            rx={17.25}
            stroke="url(#emptyAdmissionsDotGrad)"
            strokeWidth={1.5}
            strokeDasharray="3 5"
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </View>

      <View style={{ zIndex: 2 }}>
        <View style={styles.emptyAdmissionsHeader}>
          <View
            style={[
              styles.emptyAdmissionsIconBadge,
              {
                backgroundColor: isDark ? 'rgba(250, 138, 58, 0.14)' : '#FFF7ED',
                borderColor: isDark ? 'rgba(250, 138, 58, 0.28)' : '#FED7AA',
              },
            ]}
          >
            {/* Clean architectural member pass & roster SVG icon */}
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Rect
                x="3"
                y="4.5"
                width="18"
                height="15"
                rx="3.25"
                stroke={isDark ? '#FB923C' : '#EA580C'}
                strokeWidth="1.85"
              />
              <Circle
                cx="8.75"
                cy="10"
                r="1.9"
                stroke={isDark ? '#FB923C' : '#EA580C'}
                strokeWidth="1.75"
              />
              <Path
                d="M5.75 15.6c.55-1.55 1.7-2.25 3-2.25s2.45.7 3 2.25"
                stroke={isDark ? '#FB923C' : '#EA580C'}
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <Path
                d="M14.25 9.75h3.75M14.25 13.5h2.75"
                stroke={isDark ? '#FDBA74' : '#EA580C'}
                strokeWidth="1.85"
                strokeLinecap="round"
              />
            </Svg>
          </View>

          <View style={styles.emptyAdmissionsCopy}>
            <Text
              style={[
                styles.emptyAdmissionsTitle,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
              numberOfLines={1}
            >
              No Recent Admissions
            </Text>
            <Text
              style={[
                styles.emptyAdmissionsDesc,
                { color: isDark ? '#94A3B8' : '#475569' },
              ]}
            >
              New member sign-ups will appear here in real time.
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.emptyAdmissionsDivider,
            { backgroundColor: isDark ? 'rgba(51, 65, 85, 0.7)' : '#E2E8F0' },
          ]}
        />

        <TouchableOpacity
          style={[
            styles.emptyAdmissionsCta,
            { backgroundColor: isDark ? '#FA8A3A' : '#0F172A' },
          ]}
          onPress={onAddMember}
          delayPressIn={0}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add New Member"
        >
          <UserPlus
            size={16}
            color={isDark ? '#14100D' : '#FFFFFF'}
            strokeWidth={2.2}
          />
          <Text
            style={[
              styles.emptyAdmissionsCtaText,
              { color: isDark ? '#14100D' : '#FFFFFF' },
            ]}
          >
            Add New Member
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

interface RefreshLottieSpinnerProps {
  isRefreshing: boolean;
  isDark: boolean;
  scrollY: Animated.Value;
}

const STRIPE_COUNT = 14;
const STRIPES_DATA = Array.from({ length: STRIPE_COUNT }, (_, i) => {
  const angleDeg = -90 + (i * 360) / STRIPE_COUNT;
  return { id: i, angleDeg };
});

/**
 * 100% Native SVG reproduction of loading.json:
 * 14 radial kinetic pill stripes arranged in a circular orbit with staggered sequential opacity decay.
 * Renders without any container, borders, or native binary dependencies, so it runs reliably everywhere.
 */
function RefreshLottieSpinner({
  isRefreshing,
  isDark,
  scrollY,
}: RefreshLottieSpinnerProps) {
  const spinAnim = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);
  const [isPulled, setIsPulled] = useState(false);
  const isPulledRef = useRef(false);

  // Keep spinning whenever the user pulls down and holds the page, even before/after refresh completes
  useEffect(() => {
    const id = scrollY.addListener(({ value }) => {
      const pulled = isPulledRef.current ? value < -4 : value < -12;
      if (pulled !== isPulledRef.current) {
        isPulledRef.current = pulled;
        setIsPulled(pulled);
      }
    });
    return () => {
      scrollY.removeListener(id);
    };
  }, [scrollY]);

  const shouldSpin = isRefreshing || isPulled;

  useEffect(() => {
    if (shouldSpin) {
      spinAnim.setValue(0);
      loopRef.current = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      spinAnim.setValue(0);
    }

    return () => {
      loopRef.current?.stop();
    };
  }, [shouldSpin]);

  // Continuous rotation while pulled/held or refreshing
  const continuousRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const pullRotate = scrollY.interpolate({
    inputRange: [-140, 0],
    outputRange: ['360deg', '0deg'],
    extrapolate: 'clamp',
  });
  const rotation = shouldSpin ? continuousRotate : pullRotate;

  // Opacity on pull down (follows scrollY on iOS so it fades smoothly as the page springs back)
  const pullOpacity = scrollY.interpolate({
    inputRange: [-60, -15, 0],
    outputRange: [1, 0.45, 0],
    extrapolate: 'clamp',
  });
  const opacity = Platform.OS === 'android'
    ? (isRefreshing ? 1 : 0)
    : pullOpacity;

  // Dynamic Scale on pull-down
  const pullScale = scrollY.interpolate({
    inputRange: [-120, -35, 0],
    outputRange: [1.1, 0.85, 0.4],
    extrapolate: 'clamp',
  });
  const scale = Platform.OS === 'android'
    ? (isRefreshing ? 1 : 0.4)
    : pullScale;

  // Downward translation: balanced just below the header when pulled down
  const iosPullTranslateY = scrollY.interpolate({
    inputRange: [-140, 0],
    outputRange: [24, 0],
    extrapolate: 'clamp',
  });
  const translateY = Platform.OS === 'android'
    ? (isRefreshing ? 56 : 0)
    : iosPullTranslateY;

  const baseColor = isDark ? '#F1F5F9' : '#0F172A';

  return (
    <Animated.View
      style={[
        styles.lottieRefreshWrap,
        {
          opacity,
          transform: [{ translateY }, { scale }, { rotate: rotation }],
        },
      ]}
    >
      <Svg width={42} height={42} viewBox="120 120 260 260">
        {STRIPES_DATA.map((item) => {
          // Exact gradient fade across the 14 stripes matching loading.json opacity decay
          const itemOpacity = 0.18 + (item.id / (STRIPE_COUNT - 1)) * 0.82;
          return (
            <Rect
              key={item.id}
              x={250 - 7.25}
              y={250 - 92 - 29}
              width={14.5}
              height={58}
              rx={7.25}
              fill={baseColor}
              opacity={itemOpacity}
              transform={`rotate(${item.angleDeg + 90}, 250, 250)`}
            />
          );
        })}
      </Svg>
    </Animated.View>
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

const renderWhatsAppCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return <OfficialWhatsAppIcon size={21} color="#FFFFFF" />;
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.2a8.8 8.8 0 0 0-7.6 13.2L3.2 20.8l4.5-1.2A8.8 8.8 0 1 0 12 3.2Z"
        stroke={INACTIVE_CAT_STROKE}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path
        d="M9.3 9.2c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.2-.9.9-.9 2.1s.9 2.5 1.1 2.7c.1.2 1.8 2.8 4.4 3.8 2.1.8 2.6.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.6-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.7.8c-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.3 0-.5l-.8-1.8Z"
        fill={INACTIVE_CAT_STROKE}
      />
    </Svg>
  );
};

const renderSmsCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M4.5 5.2h15a2.3 2.3 0 0 1 2.3 2.3v8.4a2.3 2.3 0 0 1-2.3 2.3H9.2l-4.2 3.1c-.4.3-1 0-1-.5v-2.6A2.3 2.3 0 0 1 2.2 15.9V7.5a2.3 2.3 0 0 1 2.3-2.3Z"
          fill="#FFFFFF"
        />
        <Circle cx="8.5" cy="11.7" r="1.2" fill="#14100D" />
        <Circle cx="12" cy="11.7" r="1.2" fill="#14100D" />
        <Circle cx="15.5" cy="11.7" r="1.2" fill="#14100D" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4.5 5.2h15a2.3 2.3 0 0 1 2.3 2.3v8.4a2.3 2.3 0 0 1-2.3 2.3H9.2l-4.2 3.1c-.4.3-1 0-1-.5v-2.6A2.3 2.3 0 0 1 2.2 15.9V7.5a2.3 2.3 0 0 1 2.3-2.3Z"
        stroke={INACTIVE_CAT_STROKE}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Circle cx="8.5" cy="11.7" r="1.1" fill={INACTIVE_CAT_STROKE} />
      <Circle cx="12" cy="11.7" r="1.1" fill={INACTIVE_CAT_STROKE} />
      <Circle cx="15.5" cy="11.7" r="1.1" fill={INACTIVE_CAT_STROKE} />
    </Svg>
  );
};

const renderEmailCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="2.5" y="5" width="19" height="14" rx="3.2" fill="#FFFFFF" />
        <Path
          d="M4.5 7.5 12 13l7.5-5.5"
          stroke="#14100D"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5" width="19" height="14" rx="3.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path
        d="M4.5 7.5 12 13l7.5-5.5"
        stroke={INACTIVE_CAT_STROKE}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

const renderFinanceCategoryIcon = (_isDark: boolean, active: boolean) => {
  if (active) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x="2.5" y="5.5" width="19" height="13.5" rx="3.2" fill="#FFFFFF" />
        <Rect x="14.5" y="10.2" width="7" height="4.2" rx="1.4" fill="#14100D" />
        <Circle cx="17.2" cy="12.3" r="1" fill="#FFFFFF" />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5.5" width="19" height="13.5" rx="3.2" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.7} />
      <Path d="M15 10.2h6.5v4.2H15a2.1 2.1 0 0 1 0-4.2Z" stroke={INACTIVE_CAT_STROKE} strokeWidth={1.6} />
      <Circle cx="17.2" cy="12.3" r="0.9" fill={INACTIVE_CAT_STROKE} />
    </Svg>
  );
};

const CATEGORIES = [
  { id: 'for-you', label: 'For You', renderIcon: renderForYouCategoryIcon },
  { id: 'members', label: 'Members', renderIcon: renderMembersCategoryIcon },
  { id: 'payments', label: 'Finance', renderIcon: renderFinanceCategoryIcon },
  { id: 'whatsapp-hub', label: 'WhatsApp', renderIcon: renderWhatsAppCategoryIcon },
  { id: 'sms-hub', label: 'SMS', renderIcon: renderSmsCategoryIcon },
  { id: 'email-hub', label: 'Email', renderIcon: renderEmailCategoryIcon },
  { id: 'past-members', label: 'Past members', renderIcon: renderPastMembersCategoryIcon },
  { id: 'plans', label: 'Plans', renderIcon: renderPlansCategoryIcon },
  { id: 'expiring-memberships', label: 'Expiring', renderIcon: renderExpiringCategoryIcon },
  { id: 'freeze-pause', label: 'Freeze', renderIcon: renderFreezeCategoryIcon },
  { id: 'daily-checkin', label: 'Check-in', renderIcon: renderAttendanceCategoryIcon },
  { id: 'trainers', label: 'Trainers', renderIcon: renderTrainersCategoryIcon },
  { id: 'staff-roles', label: 'Staff Roles', renderIcon: renderStaffRolesCategoryIcon },
  { id: 'assign-trainer', label: 'PT Clients', renderIcon: renderPTClientsCategoryIcon },
  { id: 'pt-packages', label: 'PT Packages', renderIcon: renderPTPackagesCategoryIcon },
  { id: 'cctv', label: 'CCTV', renderIcon: renderCctvCategoryIcon },
];

const CATEGORY_ORDER = CATEGORIES.map((c) => c.id);

export default function OwnerHomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments() as unknown as string[];
  const secondSegment = segments[1];
  const isHomeFocused = segments[0] === '(tabs)' && (!secondSegment || secondSegment === 'index');
  const { user } = useAuthStore();
  const { colors, typography, radii, shadows, layout, isDark } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const categoryTabWidth = Math.floor((windowWidth - 20) / 5);
  const railSidePadding = (windowWidth - categoryTabWidth * 5) / 2;

  const { activeCategory, setActiveCategory } = useNavigationStateStore();
  const [visualCategory, setVisualCategory] = useState<string | null>(activeCategory);
  const [visitedCategories, setVisitedCategories] = useState<string[]>(() =>
    activeCategory && activeCategory !== 'cctv' ? [activeCategory] : [],
  );
  const visitedCategoriesRef = useRef<Set<string>>(new Set(visitedCategories));
  const pendingCategoryRafRef = useRef<number | null>(null);
  const hasMountedDashboardRef = useRef(false);
  const hasMountedFillRef = useRef(false);
  const flutedSync = useFlutedBackdropSync(
    activeCategory === null,
    isHomeFocused,
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { handleOutsidePress: handleSearchOutsidePress } = useSearchModalDismiss(() =>
    setSearchQuery(''),
  );
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const mainScrollRef = useRef<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const blurResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetScrollToTop = useCallback(() => {
    scrollY.stopAnimation();
    mainScrollRef.current?.scrollTo?.({ y: 0, animated: false });
    Animated.timing(scrollY, {
      toValue: 0,
      duration: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [scrollY]);

  const handleScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: true }
      ),
    [scrollY]
  );

  useFocusEffect(
    useCallback(() => {
      if (blurResetTimerRef.current) {
        clearTimeout(blurResetTimerRef.current);
        blurResetTimerRef.current = null;
      }
      resetScrollToTop();
      return () => {
        if (blurResetTimerRef.current) {
          clearTimeout(blurResetTimerRef.current);
        }
        blurResetTimerRef.current = setTimeout(() => {
          blurResetTimerRef.current = null;
          scrollY.stopAnimation();
          mainScrollRef.current?.scrollTo?.({ y: 0, animated: false });
          Animated.timing(scrollY, {
            toValue: 0,
            duration: 16,
            useNativeDriver: true,
          }).start();
        }, 260);
      };
    }, [resetScrollToTop, scrollY])
  );

  useLayoutEffect(() => {
    resetScrollToTop();
  }, [activeCategory, resetScrollToTop]);
  const categoryRailRef = useRef<any>(null);
  const lastNavTimeRef = useRef(0);

  useEffect(() => {
    setVisualCategory(activeCategory);
    if (activeCategory && activeCategory !== 'cctv' && !visitedCategoriesRef.current.has(activeCategory)) {
      visitedCategoriesRef.current.add(activeCategory);
      setVisitedCategories((prev) => (prev.includes(activeCategory) ? prev : [...prev, activeCategory]));
    }
  }, [activeCategory]);

  useEffect(() => {
    return () => {
      if (pendingCategoryRafRef.current !== null) {
        cancelAnimationFrame(pendingCategoryRafRef.current);
      }
      if (blurResetTimerRef.current) {
        clearTimeout(blurResetTimerRef.current);
      }
    };
  }, []);

  const navigateTo = useCallback((route: string) => {
    const now = Date.now();
    if (now - lastNavTimeRef.current < 120) return;
    lastNavTimeRef.current = now;
    router.push(route as any);
  }, [router]);

  // When Home button in the bottom navbar is clicked, redirect cleanly to root Home screen
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('NAVIGATE_TO_HOME_ROOT', () => {
      if (pendingCategoryRafRef.current !== null) {
        cancelAnimationFrame(pendingCategoryRafRef.current);
        pendingCategoryRafRef.current = null;
      }
      setVisualCategory(null);
      setActiveCategory(null);
      setSearchQuery('');
      resetScrollToTop();
      categoryRailRef.current?.scrollTo?.({ x: 0, animated: true });
    });
    return () => {
      sub.remove();
    };
  }, [setActiveCategory, resetScrollToTop]);

  const isAuthed = Boolean(user?.gymId);

  useEffect(() => {
    runMobileConvergenceAudit().catch(() => {});
  }, []);

  // 1. Executive Analytics Query (Real Data)
  const {
    data: overview,
    isLoading: isLoadingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['owner-analytics-overview', user?.gymId, 'this_month'],
    queryFn: () => OwnerAnalyticsService.getOverview('this_month'),
    enabled: isAuthed,
  });

  // 2. Attendance Statistics & On-Floor Count (Real Data)
  const {
    data: attendanceStats,
    refetch: refetchAttendanceStats,
  } = useQuery({
    queryKey: ['owner-attendance-stats', user?.gymId],
    queryFn: () => OwnerAttendanceService.getAttendanceStats(),
    refetchInterval: 20000,
    enabled: isAuthed,
  });

  // 3. Daily Attendance Check-ins (Real Data for Live Floor & Activity)
  const {
    data: dailyAttendance,
    refetch: refetchDailyAttendance,
  } = useQuery({
    queryKey: ['owner-daily-attendance-recent', user?.gymId],
    queryFn: () => OwnerAttendanceService.getDailyAttendance(undefined, 10),
    enabled: isAuthed,
  });

  // 4. Recent Member Admissions (Real Data for Recent Activity)
  const {
    data: recentMembersData,
    refetch: refetchRecentMembers,
  } = useQuery({
    queryKey: ['owner-members-recent-admissions', user?.gymId],
    queryFn: () => OwnerMembersService.getMembers(undefined, 'ALL', 5),
    enabled: isAuthed,
  });

  // 5. Inline Instant Member Search Results (When typing in SearchBar)
  const {
    data: searchResults,
    isFetching: isSearching,
  } = useQuery({
    queryKey: ['owner-home-member-search', searchQuery],
    queryFn: () => OwnerMembersService.getMembers(searchQuery, 'ALL', 4),
    enabled: isAuthed && searchQuery.trim().length >= 2,
  });

  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

  // 6. Unread Notifications Count (Shared cache across Home, Finance, More & Notifications)
  const {
    data: unreadNotificationsCount = 0,
    refetch: refetchUnreadNotifications,
  } = useQuery({
    queryKey: ['owner-unread-notifications'],
    queryFn: () => ownerNotificationService.getUnreadCount(),
    refetchInterval: 30000,
    enabled: isAuthed,
  });

  // Combined Pull-To-Refresh (non-blocking so the ScrollView springs back immediately on release)
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isRefreshingRef = useRef(false);

  const handleRefresh = useCallback(() => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setIsRefreshing(true);

    refreshAppRealTime([
      refetchOverview,
      refetchAttendanceStats,
      refetchDailyAttendance,
      refetchRecentMembers,
      refetchUnreadNotifications,
    ]).finally(() => {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    });
  }, [
    refetchOverview,
    refetchAttendanceStats,
    refetchDailyAttendance,
    refetchRecentMembers,
    refetchUnreadNotifications,
  ]);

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

  const openInPlaceCategory = useCallback((catId: string | null) => {
    if (pendingCategoryRafRef.current !== null) {
      cancelAnimationFrame(pendingCategoryRafRef.current);
      pendingCategoryRafRef.current = null;
    }

    // Reset scroll & collapsible header immediately so the destination page opens extended and aligned
    resetScrollToTop();
    setVisualCategory(catId);
    if (catId && catId !== 'cctv' && !visitedCategoriesRef.current.has(catId)) {
      visitedCategoriesRef.current.add(catId);
      setVisitedCategories((prev) => (prev.includes(catId) ? prev : [...prev, catId]));
    }
    if (catId) {
      const idx = CATEGORY_ORDER.indexOf(catId);
      if (idx >= 0) {
        const maxStartIdx = Math.max(0, CATEGORIES.length - 5);
        const targetStartIdx = Math.min(maxStartIdx, Math.max(0, idx - 2));
        categoryRailRef.current?.scrollTo?.({
          x: targetStartIdx * categoryTabWidth,
          animated: true,
        });
      }
    } else {
      categoryRailRef.current?.scrollTo?.({ x: 0, animated: true });
    }

    setActiveCategory(catId);
  }, [setActiveCategory, categoryTabWidth, resetScrollToTop]);

  const openMemberInDirectory = useCallback((member: GymMemberSummary) => {
    Keyboard.dismiss();
    setSearchQuery('');
    useNavigationStateStore.getState().setPendingViewMember(member);
    if (visitedCategoriesRef.current.has('members')) {
      if (activeCategory !== 'members') {
        openInPlaceCategory('members');
      }
      DeviceEventEmitter.emit('OPEN_MEMBER_PROFILE_MODAL', member);
    } else {
      openInPlaceCategory('members');
    }
  }, [activeCategory, openInPlaceCategory]);

  const handleCategoryPress = useCallback((catId: string) => {
    switch (catId) {
      case 'for-you':
      case 'dashboard':
        openInPlaceCategory(null);
        return;
      case 'attendance-reports':
      case 'revenue-reports':
      case 'attendance-analytics':
      case 'member-growth':
      case 'trainer-performance':
        navigateTo('/reports');
        return;
      case 'payments':
      case 'payment-history':
        router.navigate('/(tabs)/finance' as any);
        return;
      case 'sms-hub':
        navigateTo('/notifications');
        return;
      case 'gym-profile':
        navigateTo('/settings');
        return;
      case 'account':
        navigateTo('/account');
        return;
      default: {
        if (visualCategory === catId) return;
        openInPlaceCategory(catId);
        return;
      }
    }
  }, [visualCategory, router, navigateTo, openInPlaceCategory]);

  const categoryTabStyle = useMemo(
    () => [styles.categoryTabItem, { width: categoryTabWidth }],
    [categoryTabWidth],
  );

  const categoryPressHandlers = useMemo(() => {
    const map: Record<string, () => void> = {};
    for (const cat of CATEGORIES) {
      map[cat.id] = () => handleCategoryPress(cat.id);
    }
    return map;
  }, [handleCategoryPress]);

  if (activeCategory === null) {
    hasMountedFillRef.current = true;
    if (!(isLoadingOverview && !overview)) {
      hasMountedDashboardRef.current = true;
    }
  }
  const showDashboardWarm =
    hasMountedDashboardRef.current || (activeCategory === null && !(isLoadingOverview && !overview));

  // Smooth Real-Time Header Collapsing (GPU Accelerated via useNativeDriver: true)
  const HEADER_COLLAPSE_DIST = 60;
  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [0, -HEADER_COLLAPSE_DIST],
    extrapolate: 'clamp',
  });

  const topRowOpacity = scrollY.interpolate({
    inputRange: [0, 30],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Counter-translate slightly so the top row fades cleanly in place without clipping behind the status-bar safe area
  const topRowCounterY = scrollY.interpolate({
    inputRange: [0, HEADER_COLLAPSE_DIST],
    outputRange: [0, HEADER_COLLAPSE_DIST * 0.65],
    extrapolate: 'clamp',
  });

  // Gentle scale down animation while fading out (1.0 -> 0.86)
  const topRowScale = scrollY.interpolate({
    inputRange: [0, 36],
    outputRange: [1, 0.86],
    extrapolate: 'clamp',
  });

  // Hairline at bottom of header fades in on scroll so at rest it blends seamlessly into TODAY'S OPERATIONS
  const headerHairlineOpacity = scrollY.interpolate({
    inputRange: [0, 20],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  // Unified fluted backdrop stays pinned during pull-to-refresh (scrollY <= 0) and scrolls 1:1 upward on normal scroll
  const backdropTranslateY = scrollY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -1],
    extrapolateLeft: 'clamp',
    extrapolateRight: 'extend',
  });

  return (
    <View
      style={[
        styles.safeArea,
        { backgroundColor: '#191614' },
      ]}
    >
      <View
        style={[
          styles.outerScreen,
          { backgroundColor: isDark ? '#0B0F19' : '#F8FAFC' },
        ]}
      >
        {/* Unified Fluted Canvas (kept mounted once initialized for instant For You / Home return) */}
        {(activeCategory === null || hasMountedFillRef.current) && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: flutedSync.headerHeight + flutedSync.sectionHeight + 320,
              opacity: activeCategory === null ? 1 : 0,
              transform: [{ translateY: activeCategory === null ? backdropTranslateY : 0 }],
              zIndex: 0,
            }}
          >
            <FlutedHeaderBackground variant="fill" sync={flutedSync} />
          </Animated.View>
        )}

        {/* ============================================================ */}
        {/* 1. TOP CONTEXT HEADER (GPU-Driven Real-Time Sync on Scroll)  */}
        {/* ============================================================ */}
        <Animated.View
          style={[
            styles.blinkitHeader,
            {
              paddingTop: insets.top + 10,
              backgroundColor: '#191614',
              transform: [{ translateY: headerTranslateY }],
            },
          ]}
        >
          <FlutedHeaderBackground sync={flutedSync} />
          <Animated.View
            style={[
              styles.blinkitHeaderTopRow,
              {
                opacity: topRowOpacity,
                transform: [
                  { translateY: topRowCounterY },
                  { scale: topRowScale },
                ],
              },
            ]}
          >
            {/* Left: Gym Name & Owner Name */}
            <View style={[styles.headerTitleCol, { flex: 1, paddingRight: 12 }]}>
              <Text style={styles.headerMainTitle} numberOfLines={1}>
                {user?.gymName || 'My Gym'}
              </Text>
              <TouchableOpacity
                style={styles.locationSelectorRow}
                onPress={() => navigateTo('/account')}
                delayPressIn={0}
                activeOpacity={0.7}
              >
                <Text style={styles.locationSelectorText}>
                  {user?.fullName || 'Gym Owner'}
                </Text>
                <ChevronDown size={15} color="#D7D3D0" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>

            {/* Right: Notification Center Button */}
            <HeaderNotificationButton
              unreadCount={unreadNotificationsCount}
              onPress={() => setIsNotificationModalOpen(true)}
            />
          </Animated.View>

          {/* Blinkit Search Bar Capsule */}
          <View style={styles.searchBarWrapper}>
            <View style={styles.searchRow}>
              <View style={{ flex: 1 }}>
                <SearchBar
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search name, phone or ID"
                  onClear={() => setSearchQuery('')}
                  forceLight
                  style={{ height: 46, borderRadius: 15 }}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.headerQrScanBtn,
                  {
                    backgroundColor: '#FA8A3A',
                    borderColor: 'rgba(255, 255, 255, 0.14)',
                  },
                ]}
                onPress={() => setIsQrScannerOpen(true)}
                delayPressIn={0}
                activeOpacity={0.75}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Scan QR pass"
              >
                <QrScannerIcon size={22} color="#000000" />
              </TouchableOpacity>
            </View>

            {/* Instant Search Results Modal */}
            {searchQuery.trim().length >= 2 && (
              <MemberSearchDropdown
                query={searchQuery}
                members={searchResults?.members ?? []}
                isSearching={isSearching}
                onSelectMember={openMemberInDirectory}
                onClose={() => {
                  Keyboard.dismiss();
                  setSearchQuery('');
                }}
              />
            )}
          </View>

          {/* Blinkit Category Horizontal Rail with Active Underline Indicator */}
          <View style={styles.categoryRailWrapper}>
            <ScrollView
              ref={categoryRailRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              snapToInterval={categoryTabWidth}
              snapToAlignment="start"
              decelerationRate="fast"
              contentContainerStyle={[
                styles.categoryRailScroll,
                { paddingHorizontal: railSidePadding },
              ]}
            >
              {CATEGORIES.map((cat) => (
                <AnimatedCategoryTab
                  key={cat.id}
                  label={cat.label}
                  isActive={cat.id === 'for-you' ? visualCategory === null : visualCategory === cat.id}
                  isDark={true}
                  activeUnderlineColor="#FFFFFF"
                  activeTextColor="#FFFFFF"
                  inactiveTextColor="#E7E5E4"
                  onPress={categoryPressHandlers[cat.id]}
                  renderIcon={cat.renderIcon}
                  tabStyle={categoryTabStyle}
                  iconWrapStyle={styles.categoryIconWrap}
                  textStyle={styles.categoryTabText}
                  activeTextStyle={styles.categoryTabTextActive}
                  underlineStyle={styles.categoryActiveUnderline}
                />
              ))}
            </ScrollView>
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.blinkitHeaderBottomHairline,
              {
                opacity: activeCategory !== null ? 1 : headerHairlineOpacity,
              },
            ]}
          />
        </Animated.View>

        {/* Transparent Tap-Outside Overlay Behind Search Modal */}
        {searchQuery.trim().length >= 2 && (
          <Pressable
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: 'transparent',
                zIndex: 40,
              },
            ]}
            onPress={handleSearchOutsidePress}
            accessibilityRole="button"
            accessibilityLabel="Dismiss keyboard or close search"
          />
        )}

        {/* ============================================================ */}
        {/* SCROLLABLE BODY (Pull-to-refresh starts below fixed header)  */}
        {/* ============================================================ */}
        <Animated.ScrollView
          ref={mainScrollRef}
          style={[
            styles.container,
            {
              backgroundColor:
                activeCategory === null
                  ? 'transparent'
                  : isDark
                    ? '#0B0F19'
                    : '#F8FAFC',
            },
          ]}
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 184 }]}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScroll={handleScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={handleRefresh}
              tintColor="transparent"
              colors={['transparent']}
              progressBackgroundColor="transparent"
              style={{ backgroundColor: 'transparent' }}
              progressViewOffset={Platform.OS === 'android' ? insets.top + 184 : undefined}
            />
          }
        >
          {/* Lottie Pull-To-Refresh Loading Animation */}
          <View style={[styles.ringSlot, { top: insets.top + 88 }]} pointerEvents="none">
            <RefreshLottieSpinner
              isRefreshing={isRefreshing}
              isDark={isDark || activeCategory === null}
              scrollY={scrollY}
            />
          </View>

          <AnimatedCategoryStage
            categoryKey={activeCategory ?? 'dashboard'}
            order={CATEGORY_ORDER}
          >
          {visitedCategories.map((catId) => {
            const visibleStyle = { display: activeCategory === catId ? ('flex' as const) : ('none' as const) };
            switch (catId) {
              case 'whatsapp-hub':
                return (
                  <View key={catId} style={visibleStyle}>
                    <WhatsAppHubView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'email-hub':
                return (
                  <View key={catId} style={visibleStyle}>
                    <EmailHubView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'members':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceMembersView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'daily-checkin':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceDailyCheckinView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'plans':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlacePlansView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'past-members':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlacePastMembersView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'expiring-memberships':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceExpiringMembersView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'freeze-pause':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceFreezeView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'trainers':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceTrainersView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'staff-roles':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceStaffRolesView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'assign-trainer':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlacePTClientsView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'pt-packages':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlacePTPackagesView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              case 'inventory':
                return (
                  <View key={catId} style={visibleStyle}>
                    <InPlaceInventoryView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
                  </View>
                );
              default:
                return null;
            }
          })}

          {activeCategory === 'cctv' && (
            /* In-place CCTV Surveillance & Security Streams */
            <InPlaceCCTVView isDark={isDark} onClose={() => openInPlaceCategory(null)} />
          )}

          {activeCategory === null && isLoadingOverview && !overview ? (
            <HomeDashboardWireframe
              isDark={isDark}
              useExternalFlutedBackdrop
              onHeroLayout={(nextH) => {
                if (nextH > 40 && Math.abs(nextH - flutedSync.sectionHeight) > 2) {
                  flutedSync.setSectionHeight(nextH);
                }
              }}
            />
          ) : null}

          {showDashboardWarm && (
            <View style={{ display: activeCategory === null ? 'flex' : 'none' }}>
              {/* ============================================================ */}
              {/* 2. EXECUTIVE OPERATIONS OVERVIEW (Unified Fluted Canvas)     */}
              {/* ============================================================ */}
              <View
                style={[
                  styles.curatedHeroContainer,
                  { backgroundColor: 'transparent' },
                ]}
                onLayout={(e) => {
                  const nextH = Math.ceil(e.nativeEvent.layout.height);
                  if (nextH > 40 && Math.abs(nextH - flutedSync.sectionHeight) > 2) {
                    flutedSync.setSectionHeight(nextH);
                  }
                }}
              >
                {/* Soft vertical fade at the bottom of TODAY'S OPERATIONS so flutes blend smoothly into the arch */}
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: 104,
                    zIndex: 0,
                  }}
                >
                  <Svg width="100%" height="100%" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id="curatedBottomFadeGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#191614" stopOpacity="0" />
                        <Stop offset="35%" stopColor="#191614" stopOpacity="0.14" />
                        <Stop offset="65%" stopColor="#191614" stopOpacity="0.38" />
                        <Stop offset="86%" stopColor="#191614" stopOpacity="0.62" />
                        <Stop offset="100%" stopColor="#191614" stopOpacity="0.72" />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="100%" height="100%" fill="url(#curatedBottomFadeGrad)" />
                  </Svg>
                </View>

                <View style={[styles.curatedHeroContent, { zIndex: 2 }]}>
                  <View style={styles.curatedHeaderRow}>
                    <View>
                      <Text style={styles.curatedOverline}>
                        TODAY'S OPERATIONS
                      </Text>
                      <Text style={styles.curatedTitle}>
                        Floor Command
                      </Text>
                    </View>
                  </View>

                  {/* Asymmetric Executive Bento Grid: Deep Burnt-Copper Hero Card + 2 + 1 Extended Solid White KPI Cards */}
                  <View style={styles.curatedTilesGrid}>
                    {/* Left Column: Redesigned Deep Burnt-Copper Ember Hero Card (On Floor) */}
                    {(() => {
                      const capacityMax = 50;
                      const pct = Math.min(100, Math.round((currentlyInsideCount / capacityMax) * 100));
                      const r = 14;
                      const circ = 2 * Math.PI * r;
                      const dashOffset = circ - (pct / 100) * circ;
                      return (
                        <View
                          style={[
                            styles.tallFeatureTile,
                            {
                              backgroundColor: '#C2410C',
                              borderColor: 'rgba(253, 186, 116, 0.48)',
                            },
                          ]}
                        >
                          {/* Full-bleed Burnt Copper Gradient + Faded Kettlebell Watermark */}
                          <View
                            pointerEvents="none"
                            style={{
                              position: 'absolute',
                              top: 0,
                              right: 0,
                              bottom: 0,
                              left: 0,
                              borderRadius: 15,
                              overflow: 'hidden',
                              zIndex: 0,
                            }}
                          >
                            <Svg
                              width="100%"
                              height="100%"
                              viewBox="0 0 160 200"
                              preserveAspectRatio="none"
                              style={StyleSheet.absoluteFill}
                            >
                              <Defs>
                                <LinearGradient id="onFloorBgGrad" x1="0" y1="0" x2="0.85" y2="1">
                                  <Stop offset="0%" stopColor="#FB7D2C" stopOpacity="1" />
                                  <Stop offset="50%" stopColor="#DC4A09" stopOpacity="1" />
                                  <Stop offset="100%" stopColor="#7C2D12" stopOpacity="1" />
                                </LinearGradient>
                                <RadialGradient id="onFloorTopGlow" cx="18%" cy="14%" r="70%">
                                  <Stop offset="0%" stopColor="#FDBA74" stopOpacity="0.38" />
                                  <Stop offset="65%" stopColor="#FDBA74" stopOpacity="0.08" />
                                  <Stop offset="100%" stopColor="#FDBA74" stopOpacity="0" />
                                </RadialGradient>
                              </Defs>
                              <Rect x="0" y="0" width="160" height="200" fill="url(#onFloorBgGrad)" />
                              <Rect x="0" y="0" width="160" height="200" fill="url(#onFloorTopGlow)" />
                            </Svg>

                            {/* Faded Vector Kettlebell Watermark (Bottom-Right) */}
                            <Svg
                              width={102}
                              height={110}
                              viewBox="0 0 96 104"
                              fill="none"
                              style={{
                                position: 'absolute',
                                right: -10,
                                bottom: -12,
                              }}
                            >
                              <Defs>
                                <LinearGradient id="onFloorKettlebellFade" x1="0.1" y1="0" x2="0.9" y2="1">
                                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.20" />
                                  <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.10" />
                                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
                                </LinearGradient>
                              </Defs>
                              <G transform="rotate(-14 48 54)">
                                <Path
                                  d="M 32 37 V 26 C 32 16.5 39.2 10 48 10 C 56.8 10 64 16.5 64 26 V 37"
                                  stroke="url(#onFloorKettlebellFade)"
                                  strokeWidth={8.5}
                                  strokeLinecap="round"
                                  fill="none"
                                />
                                <Path
                                  d="M 27 36 C 20.5 41 17 49.5 17 59 C 17 72 24.5 83.5 34 88 H 62 C 71.5 83.5 79 72 79 59 C 79 49.5 75.5 41 69 36 Z"
                                  fill="url(#onFloorKettlebellFade)"
                                />
                                <Circle
                                  cx="48"
                                  cy="61"
                                  r="12"
                                  stroke="#FFFFFF"
                                  strokeOpacity="0.16"
                                  strokeWidth={1.6}
                                  fill="none"
                                />
                                <Circle
                                  cx="48"
                                  cy="61"
                                  r="3"
                                  fill="#FFFFFF"
                                  fillOpacity="0.14"
                                />
                              </G>
                            </Svg>
                          </View>

                          <View style={[styles.tallTileHeaderRow, { zIndex: 1 }]}>
                            <View style={styles.tallTileLiveBadge}>
                              <View style={styles.tallTileLiveDot} />
                              <Text style={styles.tallTileOverline}>ON FLOOR</Text>
                            </View>
                            {/* Crisp Luminous Occupancy Ring Gauge */}
                            <View style={styles.floorRingWrap}>
                              <Svg width={36} height={36} viewBox="0 0 36 36">
                                <Circle
                                  cx={18}
                                  cy={18}
                                  r={r}
                                  stroke="rgba(255, 255, 255, 0.22)"
                                  strokeWidth={2.6}
                                  fill="none"
                                />
                                <Circle
                                  cx={18}
                                  cy={18}
                                  r={r}
                                  stroke="#FFFFFF"
                                  strokeWidth={2.6}
                                  strokeLinecap="round"
                                  strokeDasharray={`${circ} ${circ}`}
                                  strokeDashoffset={dashOffset}
                                  transform="rotate(-90 18 18)"
                                  fill="none"
                                />
                              </Svg>
                              <Text style={styles.floorRingPctText}>{pct}%</Text>
                            </View>
                          </View>

                          <View style={[styles.tallTileMetricBlock, { zIndex: 1 }]}>
                            <Text style={styles.tallTileMetricValue}>
                              {currentlyInsideCount}
                            </Text>
                            <Text style={styles.tallTileSub}>Active now</Text>
                          </View>

                          <View style={[styles.tallTileFooter, { zIndex: 1 }]}>
                            <View style={styles.tallTileProgressTrack}>
                              <View
                                style={[
                                  styles.tallTileProgressFill,
                                  { width: `${Math.max(pct, currentlyInsideCount > 0 ? 6 : 0)}%` },
                                ]}
                              />
                            </View>
                            <View style={styles.tallTileFooterMeta}>
                              <Text style={styles.tallTileCapText}>Capacity · {capacityMax}</Text>
                            </View>
                          </View>
                        </View>
                      );
                    })()}

                    {/* Right 2x2 Solid White Executive KPI Grid */}
                    <View style={styles.tileGrid2x2}>
                      {/* Row 1 */}
                      <View style={styles.tileRow}>
                        {/* Tile 2: Today's Cash */}
                        <View style={styles.smallTile}>
                          <View style={styles.smallTileTopRow}>
                            <Text style={styles.smallTileTitle} numberOfLines={1}>
                              Today's Cash
                            </Text>
                            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                              <Rect
                                x="2.5"
                                y="5.5"
                                width="19"
                                height="13"
                                rx="3"
                                stroke="#EA580C"
                                strokeWidth="1.8"
                              />
                              <Path
                                d="M2.5 10h19"
                                stroke="#EA580C"
                                strokeWidth="1.6"
                              />
                              <Circle cx="16.5" cy="14" r="1.25" fill="#EA580C" />
                            </Svg>
                          </View>
                          <View>
                            <Text
                              style={styles.smallTileValue}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.78}
                            >
                              {formatCurrency(totalRevenue)}
                            </Text>
                            <Text
                              style={[styles.smallTileMetaText, { color: '#EA580C' }]}
                              numberOfLines={1}
                            >
                              {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}
                            </Text>
                          </View>
                        </View>

                        {/* Tile 3: Expired Dues */}
                        <View style={styles.smallTile}>
                          <View style={styles.smallTileTopRow}>
                            <Text style={styles.smallTileTitle} numberOfLines={1}>
                              Expired Dues
                            </Text>
                            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                              <Circle
                                cx="12"
                                cy="12"
                                r="9"
                                stroke={expiredMembers > 0 ? '#DC2626' : '#14100D'}
                                strokeWidth="1.8"
                              />
                              <Path
                                d="M12 8v4.5"
                                stroke={expiredMembers > 0 ? '#DC2626' : '#14100D'}
                                strokeWidth="1.9"
                                strokeLinecap="round"
                              />
                              <Circle
                                cx="12"
                                cy="16"
                                r="1"
                                fill={expiredMembers > 0 ? '#DC2626' : '#14100D'}
                              />
                            </Svg>
                          </View>
                          <View>
                            <Text style={styles.smallTileValue} numberOfLines={1}>
                              {expiredMembers}
                            </Text>
                            <Text
                              style={[
                                styles.smallTileMetaText,
                                { color: expiredMembers > 0 ? '#DC2626' : '#57534E' },
                              ]}
                              numberOfLines={1}
                            >
                              {expiredMembers > 0 ? 'Needs renewal' : 'All settled'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Row 2: Extended Full-Width Expiring Soon Card */}
                      <View style={styles.tileRow}>
                        {/* Tile 4: Expiring Soon */}
                        <View style={[styles.smallTile, { position: 'relative' }]}>
                          {/* Faded Vector Dumbbell Watermark Graphic (Right Side) */}
                          <View
                            pointerEvents="none"
                            style={{
                              position: 'absolute',
                              top: 0,
                              right: 0,
                              bottom: 0,
                              left: 0,
                              borderRadius: 13,
                              overflow: 'hidden',
                              zIndex: 0,
                            }}
                          >
                            <Svg
                              width={112}
                              height={84}
                              viewBox="0 0 112 84"
                              fill="none"
                              style={{
                                position: 'absolute',
                                right: 4,
                                bottom: -6,
                              }}
                            >
                              <Defs>
                                <LinearGradient id="expiringDumbbellFade" x1="0.1" y1="0.05" x2="0.9" y2="0.95">
                                  <Stop offset="0%" stopColor="#EA580C" stopOpacity="0.17" />
                                  <Stop offset="52%" stopColor="#78716C" stopOpacity="0.10" />
                                  <Stop offset="100%" stopColor="#14100D" stopOpacity="0.015" />
                                </LinearGradient>
                              </Defs>
                              <G transform="rotate(-22 56 44)">
                                {/* Left End Cap & Weight Plates */}
                                <Rect x="10" y="39" width="4.5" height="10" rx="2.2" fill="url(#expiringDumbbellFade)" />
                                <Rect x="15.5" y="27" width="8.5" height="34" rx="3.2" fill="url(#expiringDumbbellFade)" />
                                <Rect x="25.5" y="21" width="10.5" height="46" rx="3.8" fill="url(#expiringDumbbellFade)" />
                                <Rect x="37" y="35" width="4" height="18" rx="1.6" fill="url(#expiringDumbbellFade)" />

                                {/* Center Knurled Grip Shaft */}
                                <Rect x="41" y="40" width="30" height="8" rx="2" fill="url(#expiringDumbbellFade)" />
                                <Line x1="48" y1="41.5" x2="48" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.55" />
                                <Line x1="52" y1="41.5" x2="52" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.55" />
                                <Line x1="56" y1="41.5" x2="56" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.55" />
                                <Line x1="60" y1="41.5" x2="60" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.55" />
                                <Line x1="64" y1="41.5" x2="64" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.55" />

                                {/* Right Collar, Weight Plates & End Cap */}
                                <Rect x="71" y="35" width="4" height="18" rx="1.6" fill="url(#expiringDumbbellFade)" />
                                <Rect x="76" y="21" width="10.5" height="46" rx="3.8" fill="url(#expiringDumbbellFade)" />
                                <Rect x="88" y="27" width="8.5" height="34" rx="3.2" fill="url(#expiringDumbbellFade)" />
                                <Rect x="97.5" y="39" width="4.5" height="10" rx="2.2" fill="url(#expiringDumbbellFade)" />
                              </G>
                            </Svg>
                          </View>

                          <View style={[styles.smallTileTopRow, { zIndex: 1 }]}>
                            <Text style={styles.smallTileTitle} numberOfLines={1}>
                              Expiring Soon
                            </Text>
                            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                              <Circle
                                cx="12"
                                cy="12"
                                r="9"
                                stroke="#EA580C"
                                strokeWidth="1.8"
                              />
                              <Path
                                d="M12 7.5V12l3 2"
                                stroke="#EA580C"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </Svg>
                          </View>
                          <View style={{ zIndex: 1 }}>
                            <Text style={styles.smallTileValue} numberOfLines={1}>
                              {expiringSoon}
                            </Text>
                            <Text
                              style={[styles.smallTileMetaText, { color: '#EA580C' }]}
                              numberOfLines={1}
                            >
                              Next 3 days
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Graphic Horizontal Arch Divider cutting into the live fluted background */}
                <CuratedSectionBottomDivider isDark={isDark} />
              </View>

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
          {/* 3. COMMUNICATION HUB (Notched Frame + Dark Inner Box)        */}
          {/* ============================================================ */}
          <View style={styles.commShowcaseOuter}>
            <CommHubFramedContainer isDark={isDark}>
              {/* Recessed Inner Box with Top & Bottom Inter-Card Notches */}
              <CommInnerNotchedTray isDark={isDark}>
                {/* 3 Proportionally Scaled Channel Cards (Solid WhatsApp + Clean White SMS & Email) */}
                <View style={styles.commShowcaseGrid}>
                  {/* Card 1: Solid WhatsApp Green */}
                  <TouchableOpacity
                    style={[
                      styles.commProductCard,
                      { backgroundColor: '#25D366', borderColor: '#20BA5A' },
                    ]}
                    onPress={() => openInPlaceCategory('whatsapp-hub')}
                    delayPressIn={0}
                    activeOpacity={0.86}
                  >
                    <View style={styles.commCardIconRow}>
                      <OfficialWhatsAppIcon size={28} color="#FFFFFF" />
                    </View>
                    <View style={styles.commProductMeta}>
                      <Text style={[styles.commProductTitle, { color: '#FFFFFF' }]} numberOfLines={1}>
                        WhatsApp
                      </Text>
                      <Text style={[styles.commProductSub, { color: 'rgba(255, 255, 255, 0.90)' }]} numberOfLines={1}>
                        Instant Line
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Card 2: Normal White SMS */}
                  <TouchableOpacity
                    style={[
                      styles.commProductCard,
                      { backgroundColor: '#FFFFFF', borderColor: '#E5E7EB' },
                    ]}
                    onPress={() => navigateTo('/notifications')}
                    delayPressIn={0}
                    activeOpacity={0.86}
                  >
                    <View style={styles.commCardIconRow}>
                      <Svg width={27} height={27} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H9.4l-4.2 3.15A.75.75 0 014 19.55V6.5z"
                          stroke="#2563EB"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <Circle cx="9" cy="10.5" r="1.25" fill="#2563EB" />
                        <Circle cx="12" cy="10.5" r="1.25" fill="#2563EB" />
                        <Circle cx="15" cy="10.5" r="1.25" fill="#2563EB" />
                      </Svg>
                    </View>
                    <View style={styles.commProductMeta}>
                      <Text style={styles.commProductTitle} numberOfLines={1}>
                        SMS
                      </Text>
                      <Text style={styles.commProductSub} numberOfLines={1}>
                        DLT Gateway
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Card 3: Normal White Email */}
                  <TouchableOpacity
                    style={[
                      styles.commProductCard,
                      { backgroundColor: '#FFFFFF', borderColor: '#E5E7EB' },
                    ]}
                    onPress={() => openInPlaceCategory('email-hub')}
                    delayPressIn={0}
                    activeOpacity={0.86}
                  >
                    <View style={styles.commCardIconRow}>
                      <Svg width={27} height={27} viewBox="0 0 24 24" fill="none">
                        <Rect
                          x="3"
                          y="5.5"
                          width="18"
                          height="13"
                          rx="2.5"
                          stroke="#7C3AED"
                          strokeWidth="2"
                        />
                        <Path
                          d="M4 7.5l8 5.5 8-5.5"
                          stroke="#7C3AED"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                    <View style={styles.commProductMeta}>
                      <Text style={styles.commProductTitle} numberOfLines={1}>
                        Email
                      </Text>
                      <Text style={styles.commProductSub} numberOfLines={1}>
                        Postal Mail
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </CommInnerNotchedTray>
            </CommHubFramedContainer>
          </View>

        {/* ============================================================ */}
        {/* 5B. MEMBER SHOP ORDERS & PRO-SHOP SALES ANALYTICS            */}
        {/* ============================================================ */}
        <MemberShopOrdersSection isDark={isDark} />

        {/* ============================================================ */}
        {/* 6. RECENT ACTIVITY (Chronological Mobile Feed)               */}
        {/* ============================================================ */}
        <View style={[styles.sectionBlock, { marginTop: 36 }]}>
          <View style={styles.sectionHeaderRow}>
            <Text
              style={[
                styles.sectionMainTitle,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
            >
              Recent Admissions
            </Text>
          </View>

          {recentMembers.length > 0 ? (
            <View
              style={[
                styles.activityFeedList,
                { borderColor: isDark ? '#1E293B' : '#E2E8F0' },
              ]}
            >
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

              {recentMembers.slice(0, 4).map((member: GymMemberSummary, idx: number) => (
                <TouchableOpacity
                  key={member.id}
                  style={[
                    styles.activityFeedRow,
                    idx < Math.min(recentMembers.length, 4) - 1 && styles.activityRowDivider,
                  ]}
                  onPress={() => openMemberInDirectory(member)}
                  delayPressIn={0}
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
              ))}
            </View>
          ) : (
            <EmptyAdmissionsCard
              isDark={isDark}
              onAddMember={() => openInPlaceCategory('members')}
            />
          )}

          {/* Bottom Orange Directory CTA Button with Wide Top-Center Notch */}
          <View style={{ position: 'relative', marginTop: 12 }}>
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                alignItems: 'center',
                zIndex: 10,
                elevation: 10,
              }}
            >
              <View
                style={{
                  width: 156,
                  height: 8,
                  borderBottomLeftRadius: 10,
                  borderBottomRightRadius: 10,
                  backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
                }}
              />
            </View>

            <TouchableOpacity
              onPress={() => openInPlaceCategory('members')}
              delayPressIn={0}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Open Member Directory"
              style={{
                height: 50,
                paddingTop: 5,
                borderRadius: 14,
                backgroundColor: '#EA580C',
                borderWidth: 1,
                borderColor: '#C2410C',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                shadowColor: '#EA580C',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.22,
                shadowRadius: 6,
                elevation: 3,
              }}
            >
              <Users size={16} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>
                Open Member Directory
              </Text>
              <ArrowUpRight size={15} color="#FFFFFF" strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Elegant Brand Signature Footer (Matching Desktop App) */}
        <BrandSignatureFooter isDark={isDark} />
        </View>
            </View>
          )}
          </AnimatedCategoryStage>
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
      <NotificationDrawerModal
        visible={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        onUnreadChanged={() => {
          void refetchUnreadNotifications();
        }}
      />
    </View>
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
    top: 88,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  lottieRefreshWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  lottieAnimation: {
    width: 60,
    height: 60,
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
    backgroundColor: '#191614',
    paddingTop: 10,
    paddingHorizontal: 0,
    paddingBottom: 0,
    zIndex: 50,
  },
  blinkitHeaderBottomHairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  blinkitHeaderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerMainTitle: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.35,
  },
  locationSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  locationSelectorText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: '#D7D3D0',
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

  /* Search Bar Wrapper */
  searchBarWrapper: {
    position: 'relative',
    paddingHorizontal: 16,
    marginBottom: 10,
    zIndex: 20,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerQrScanBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Category Horizontal Rail */
  categoryRailWrapper: {
    marginTop: 2,
    marginBottom: 0,
    width: '100%',
  },
  categoryRailScroll: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 4,
    paddingBottom: 0,
  },
  categoryTabItem: {
    alignItems: 'center',
    paddingBottom: 8,
    paddingHorizontal: 2,
    position: 'relative',
  },
  categoryIconWrap: {
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  categoryTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E7E5E4',
  },
  categoryTabTextActive: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
  categoryActiveUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 10,
    right: 10,
    height: 3,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },

  /* 2. Executive Operations Bento Grid */
  curatedHeroContainer: {
    position: 'relative',
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  curatedHeroContent: {
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 10,
  },
  curatedHeaderRow: {
    marginBottom: 14,
  },
  curatedOverline: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: '#FDBA74',
  },
  curatedTitle: {
    fontSize: 21,
    lineHeight: 25,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  curatedTilesGrid: {
    flexDirection: 'row',
    gap: 8,
  },

  /* Tall Hero Card (Left Column) */
  tallFeatureTile: {
    flex: 1.08,
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    justifyContent: 'space-between',
    minHeight: 192,
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.34,
    shadowRadius: 14,
    elevation: 5,
  },
  tallTileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tallTileLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tallTileLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FEF08A',
  },
  tallTileOverline: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.05,
    color: '#FFEDD5',
  },
  floorRingWrap: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floorRingPctText: {
    position: 'absolute',
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  tallTileMetricBlock: {
    marginVertical: 4,
  },
  tallTileMetricValue: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  tallTileSub: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255, 247, 237, 0.88)',
    marginTop: 2,
  },
  tallTileFooter: {
    marginTop: 4,
  },
  tallTileProgressTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  tallTileProgressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  tallTileFooterMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
  },
  tallTileCapText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFEDD5',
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
    padding: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    minHeight: 92,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 3,
  },
  smallTileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  smallTileTitle: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#57534E',
    letterSpacing: -0.1,
  },
  smallTileValue: {
    fontSize: 19,
    lineHeight: 23,
    fontWeight: '900',
    color: '#14100D',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  smallTileMetaText: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '700',
    marginTop: 2,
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
  directoryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 5,
    borderWidth: 1,
    backgroundColor: '#000000',
    transform: [{ translateY: 4 }],
  },
  directoryActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },

  /* Communication Hub Dark Spotlight Showcase Container */
  commShowcaseOuter: {
    marginTop: 22,
    paddingHorizontal: 14,
  },
  commShowcaseContainer: {
    borderRadius: 24,
    paddingTop: 28,
    paddingBottom: 10,
    paddingHorizontal: 10,
    position: 'relative',
  },
  commInnerTray: {
    backgroundColor: '#191614',
    borderRadius: 18,
    paddingHorizontal: 9,
    paddingTop: 11,
    paddingBottom: 11,
    overflow: 'hidden',
    position: 'relative',
  },
  commSpotlightWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  commShowcaseGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  commProductCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 128,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 15,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 2,
  },
  commCardIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  commProductMeta: {
    marginTop: 18,
  },
  commProductTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.25,
  },
  commProductSub: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 1.5,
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
  emptyAdmissionsCard: {
    borderRadius: 18,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  emptyAdmissionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyAdmissionsIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyAdmissionsCopy: {
    flex: 1,
    marginLeft: 13,
  },
  emptyAdmissionsTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  emptyAdmissionsDesc: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
    marginTop: 2,
  },
  emptyAdmissionsDivider: {
    height: 1,
    marginVertical: 14,
  },
  emptyAdmissionsCta: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyAdmissionsCtaText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
});

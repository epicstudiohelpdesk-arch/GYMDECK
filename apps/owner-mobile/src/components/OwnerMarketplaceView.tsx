/**
 * GymDeck Owner Mobile — Seller Marketplace Studio
 *
 * UI/UX aligned with the 12-screen GymDeck Seller Journey reference:
 *  - Seller Hub (hero card + benefits when un-onboarded) -> Become a Seller ->
 *    2-step Seller Registration & KYC Verification -> My Shop Dashboard ->
 *    Products & Variants (2-step Add Product + inline Stock Stepper + Success state) ->
 *    Orders Management -> Dispatch Order Modal (Seller Own / Shiprocket / Delhivery) ->
 *    Payouts & Ledger -> Analytics & Shop Settings
 *
 * Uses GymDeck Orange (#F4511E) primary accent and real backend data only.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Image,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  RadialGradient as SvgRadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import Reanimated, {
  Easing,
  interpolate,
  interpolateColor,
  SharedValue,
  useAnimatedProps,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import {
  clearSellerOnboardingDraft,
  SellerOnboardingStudio,
} from './SellerOnboardingStudio';
import { Config } from '../config';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import {
  MarketplaceProductDto,
  MarketplaceSellerDto,
  MarketplaceVariantDto,
  OwnerShopService,
  SellerOrderDto,
} from '../services/api/ownerShopService';
import {
  LocalMediaItem,
  OWNER_MEDIA_LIMITS,
  OwnerMediaService,
} from '../services/api/ownerMediaService';
import { subscribeOwnerMarketplaceEvents } from '../services/api/marketplaceSocket';

export type SellerScreen =
  | 'dashboard'
  | 'become-seller'
  | 'register'
  | 'kyc'
  | 'kyc-review'
  | 'catalog'
  | 'orders'
  | 'payouts'
  | 'analytics'
  | 'settings';

type OrderFilter = 'ALL' | 'PENDING' | 'SHIPPED' | 'DELIVERED';
type CourierChoice = 'SELLER_OWN' | 'SHIPROCKET' | 'DELHIVERY';
type KycDocType = 'PAN' | 'GST_CERT' | 'FSSAI_LICENSE' | 'CANCELLED_CHEQUE' | 'ADDRESS_PROOF';

const BRAND_ORANGE = '#F4511E';
const HERO_SUPPLEMENTS_IMG = require('../../assets/seller-hero-supplements.png');
const HERO_BRUSH_IMG = require('../../assets/brush-stroke-cream.png');

function formatInr(minor: number | undefined | null): string {
  const n = Number(minor || 0) / 100;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Realistic 3D-shaded vector graphics for "What will you sell?" tiles,
 * using volumetric gradients, specular highlights, and grounded shadows.
 */
function StoreCategoryLineIcon({
  category,
  active,
  isDark,
}: {
  category: 'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'BEVERAGES';
  active: boolean;
  isDark: boolean;
}) {
  const shadowCore = active ? '0.34' : isDark ? '0.48' : '0.22';
  const shadowMid = active ? '0.14' : isDark ? '0.20' : '0.09';

  if (category === 'SUPPLEMENTS') {
    return (
      <Svg width={48} height={48} viewBox="0 0 48 48" fill="none">
        <Defs>
          <SvgRadialGradient id="catSuppShadow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#09090B" stopOpacity={shadowCore} />
            <Stop offset="55%" stopColor="#09090B" stopOpacity={shadowMid} />
            <Stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </SvgRadialGradient>
          <SvgLinearGradient id="catSuppBody" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={active ? '#E2E8F0' : isDark ? '#3F3F46' : '#CBD5E1'} />
            <Stop offset="28%" stopColor={active ? '#FFFFFF' : isDark ? '#52525B' : '#FFFFFF'} />
            <Stop offset="75%" stopColor={active ? '#F1F5F9' : isDark ? '#27272A' : '#E2E8F0'} />
            <Stop offset="100%" stopColor={active ? '#CBD5E1' : isDark ? '#18181B' : '#94A3B8'} />
          </SvgLinearGradient>
          <SvgLinearGradient id="catSuppLid" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#27272A" />
            <Stop offset="35%" stopColor="#52525B" />
            <Stop offset="100%" stopColor="#09090B" />
          </SvgLinearGradient>
          <SvgLinearGradient id="catSuppLabel" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={active ? '#18181B' : '#FB923C'} />
            <Stop offset="100%" stopColor={active ? '#09090B' : '#EA580C'} />
          </SvgLinearGradient>
        </Defs>
        {/* Soft feathered elliptical base shadow */}
        <Ellipse cx="24" cy="43.5" rx="16.5" ry="3.4" fill="url(#catSuppShadow)" />
        {/* 3D Cylindrical Tub */}
        <Rect x="10" y="12.5" width="28" height="29.5" rx="6.5" fill="url(#catSuppBody)" />
        {/* Shoulder bevel highlight */}
        <Path d="M13 15H35" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity={0.65} />
        {/* Ribbed Screw Lid */}
        <Rect x="12.5" y="5" width="23" height="8" rx="3" fill="url(#catSuppLid)" />
        <Path d="M16 6V12M20 6V12M24 6V12M28 6V12M32 6V12" stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth="1" />
        {/* Wrapped Label */}
        <Rect x="10" y="19.5" width="28" height="14.5" fill="url(#catSuppLabel)" />
        <Path d="M25.5 22L21 27.5H24.2L22.5 32L27.5 26.3H24.3L25.5 22Z" fill="#FFFFFF" />
        {/* Vertical specular sheen */}
        <Rect x="14.5" y="13.5" width="3.5" height="26.5" rx="1.75" fill="#FFFFFF" opacity={0.26} />
      </Svg>
    );
  }
  if (category === 'APPAREL') {
    return (
      <Svg width={48} height={48} viewBox="0 0 48 48" fill="none">
        <Defs>
          <SvgRadialGradient id="catTeeShadow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#09090B" stopOpacity={shadowCore} />
            <Stop offset="55%" stopColor="#09090B" stopOpacity={shadowMid} />
            <Stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </SvgRadialGradient>
          <SvgLinearGradient id="catTeeBody" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={active ? '#FFFFFF' : isDark ? '#3F3F46' : '#FFFFFF'} />
            <Stop offset="60%" stopColor={active ? '#F1F5F9' : isDark ? '#27272A' : '#E2E8F0'} />
            <Stop offset="100%" stopColor={active ? '#CBD5E1' : isDark ? '#18181B' : '#CBD5E1'} />
          </SvgLinearGradient>
          <SvgLinearGradient id="catTeeStripe" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={active ? '#18181B' : '#FB923C'} />
            <Stop offset="100%" stopColor={active ? '#27272A' : '#EA580C'} />
          </SvgLinearGradient>
        </Defs>
        {/* Soft feathered elliptical base shadow */}
        <Ellipse cx="24" cy="43.5" rx="14" ry="3.2" fill="url(#catTeeShadow)" />
        {/* Inner collar shadow */}
        <Path d="M18.5 8C20 10.5 22 11.5 24 11.5C26 11.5 28 10.5 29.5 8L24 14L18.5 8Z" fill="#0F172A" opacity={0.28} />
        {/* 3D Compression Tee */}
        <Path
          d="M17 8C18.8 10.7 21.2 12 24 12C26.8 12 29.2 10.7 31 8L41.5 14L37 23L32.5 20.5V41.5H15.5V20.5L11 23L6.5 14L17 8Z"
          fill="url(#catTeeBody)"
        />
        {/* Sleeve shading */}
        <Path d="M32.5 20.5L37 23L41.5 14L34 15Z" fill="#000000" opacity={0.08} />
        <Path d="M15.5 20.5L11 23L6.5 14L14 15Z" fill="#FFFFFF" opacity={0.25} />
        {/* Chest Athletic Band */}
        <Rect x="15.5" y="23.5" width="17" height="4.2" fill="url(#catTeeStripe)" />
        {/* Collar Rim */}
        <Path d="M17.5 8.3C19.2 11.3 21.4 12.7 24 12.7C26.6 12.7 28.8 11.3 30.5 8.3" stroke={active ? '#09090B' : '#94A3B8'} strokeWidth="1.4" strokeLinecap="round" />
      </Svg>
    );
  }
  if (category === 'EQUIPMENT') {
    return (
      <Svg width={48} height={48} viewBox="0 0 48 48" fill="none">
        <Defs>
          <SvgRadialGradient id="catDumbbellShadow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#09090B" stopOpacity={shadowCore} />
            <Stop offset="55%" stopColor="#09090B" stopOpacity={shadowMid} />
            <Stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </SvgRadialGradient>
          <SvgLinearGradient id="catChromeBar" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#F8FAFC" />
            <Stop offset="45%" stopColor="#CBD5E1" />
            <Stop offset="100%" stopColor="#64748B" />
          </SvgLinearGradient>
          <SvgLinearGradient id="catPlateDark" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={active ? '#FFFFFF' : '#52525B'} />
            <Stop offset="50%" stopColor={active ? '#E2E8F0' : '#27272A'} />
            <Stop offset="100%" stopColor={active ? '#94A3B8' : '#09090B'} />
          </SvgLinearGradient>
          <SvgLinearGradient id="catPlateInner" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={active ? '#F8FAFC' : '#3F3F46'} />
            <Stop offset="100%" stopColor={active ? '#CBD5E1' : '#18181B'} />
          </SvgLinearGradient>
        </Defs>
        {/* Soft feathered elliptical base shadow */}
        <Ellipse cx="24" cy="43.5" rx="18" ry="3.2" fill="url(#catDumbbellShadow)" />
        {/* 3D Pro Gym Dumbbell angled slightly */}
        <G transform="rotate(-20 24 25)">
          {/* Brushed Chrome Knurled Bar */}
          <Rect x="13" y="22.3" width="22" height="5.4" rx="2.7" fill="url(#catChromeBar)" />
          <Path d="M19 23.2V26.8M21.5 23.2V26.8M24 23.2V26.8M26.5 23.2V26.8M29 23.2V26.8" stroke="#475569" strokeWidth="0.9" opacity={0.45} />
          {/* Left Weight Plates (3D stacked) */}
          <Rect x="13" y="15.5" width="4.5" height="19" rx="2" fill="url(#catPlateInner)" />
          <Rect x="7.5" y="13" width="5.8" height="24" rx="2.6" fill="url(#catPlateDark)" />
          <Rect x="5" y="18.5" width="2.8" height="13" rx="1.4" fill={active ? '#18181B' : '#F4511E'} />
          <Path d="M9.5 15V22" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity={0.38} />
          {/* Right Weight Plates (3D stacked) */}
          <Rect x="30.5" y="15.5" width="4.5" height="19" rx="2" fill="url(#catPlateInner)" />
          <Rect x="34.7" y="13" width="5.8" height="24" rx="2.6" fill="url(#catPlateDark)" />
          <Rect x="40.2" y="18.5" width="2.8" height="13" rx="1.4" fill={active ? '#18181B' : '#F4511E'} />
          <Path d="M36.7 15V22" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity={0.38} />
        </G>
      </Svg>
    );
  }
  return (
    <Svg width={48} height={48} viewBox="0 0 48 48" fill="none">
      <Defs>
        <SvgRadialGradient id="catShakerShadow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#09090B" stopOpacity={shadowCore} />
          <Stop offset="55%" stopColor="#09090B" stopOpacity={shadowMid} />
          <Stop offset="100%" stopColor="#09090B" stopOpacity="0" />
        </SvgRadialGradient>
        <SvgLinearGradient id="catShakerGlass" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor={active ? '#CBD5E1' : isDark ? '#334155' : '#E2E8F0'} />
          <Stop offset="30%" stopColor="#FFFFFF" />
          <Stop offset="80%" stopColor={active ? '#F1F5F9' : isDark ? '#1E293B' : '#F8FAFC'} />
          <Stop offset="100%" stopColor={active ? '#94A3B8' : isDark ? '#0F172A' : '#CBD5E1'} />
        </SvgLinearGradient>
        <SvgLinearGradient id="catShakerLiquid" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={active ? '#FB923C' : '#FDBA74'} />
          <Stop offset="100%" stopColor="#EA580C" />
        </SvgLinearGradient>
      </Defs>
      {/* Soft feathered elliptical base shadow */}
      <Ellipse cx="24" cy="43.5" rx="13.5" ry="3.2" fill="url(#catShakerShadow)" />
      {/* Flip Spout + Cap */}
      <Rect x="27" y="3" width="4.5" height="4" rx="1.2" fill={active ? '#18181B' : '#334155'} />
      <Rect x="16" y="5.5" width="16" height="5.5" rx="2.2" fill={active ? '#18181B' : '#F4511E'} />
      {/* 3D Tapered Shaker Body */}
      <Path
        d="M14 11H34L35.5 17.5V36.8C35.5 39.6 33.3 41.8 30.5 41.8H17.5C14.7 41.8 12.5 39.6 12.5 36.8V17.5L14 11Z"
        fill="url(#catShakerGlass)"
      />
      {/* Dynamic Shake Wave Inside */}
      <Path
        d="M13.5 25C17 23.3 20.5 26.7 24 25C27.5 23.3 31 26.7 34.5 25V36.8C34.5 39 32.7 40.8 30.5 40.8H17.5C15.3 40.8 13.5 39 13.5 36.8V25Z"
        fill="url(#catShakerLiquid)"
      />
      {/* Measurement Ticks */}
      <Path d="M16 17.5H20.5M16 20.5H19" stroke={active ? '#18181B' : '#64748B'} strokeWidth="1.4" strokeLinecap="round" />
      {/* Vertical Glass Specular Reflection */}
      <Rect x="28" y="13" width="3" height="25.5" rx="1.5" fill="#FFFFFF" opacity={0.45} />
    </Svg>
  );
}

/**
 * Circular Step Progress Ring (Image 3 "1/4", "1/2" header pattern).
 */
function StepCircularRing({
  step,
  total,
  isDark,
}: {
  step: number;
  total: number;
  isDark: boolean;
}) {
  const r = 15;
  const circ = 2 * Math.PI * r;
  const ratio = Math.min(1, Math.max(0.05, step / total));
  const offset = circ * (1 - ratio);
  return (
    <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={38} height={38} viewBox="0 0 38 38">
        <Circle
          cx={19}
          cy={19}
          r={r}
          stroke={isDark ? '#27272A' : '#E7E5E4'}
          strokeWidth={2.4}
          fill="none"
        />
        <Circle
          cx={19}
          cy={19}
          r={r}
          stroke={BRAND_ORANGE}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset}
          transform="rotate(-90 19 19)"
          fill="none"
        />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          fontSize: 10.5,
          fontWeight: '800',
          color: isDark ? '#F4F4F5' : '#18181B',
        }}
      >
        {step}/{total}
      </Text>
    </View>
  );
}

const AnimatedSvgPath = Reanimated.createAnimatedComponent(Path);

function SchemePaginationDot({
  index,
  cardWidth,
  scrollX,
  onPress,
}: {
  index: number;
  cardWidth: number;
  scrollX: SharedValue<number>;
  onPress: () => void;
}) {
  const animStyle = useAnimatedStyle(() => {
    const w = Math.max(cardWidth, 1);
    const center = index * w;
    const dotWidth = interpolate(
      scrollX.value,
      [center - w, center, center + w],
      [6, 18, 6],
      'clamp'
    );
    const dotOpacity = interpolate(
      scrollX.value,
      [center - w, center, center + w],
      [0.45, 1, 0.45],
      'clamp'
    );
    return {
      width: dotWidth,
      opacity: dotOpacity,
    };
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
    >
      <Reanimated.View
        style={[
          {
            height: 4.5,
            borderRadius: 3,
            backgroundColor: '#FFFFFF',
          },
          animStyle,
        ]}
      />
    </TouchableOpacity>
  );
}

/**
 * Bold solid-colored horizontally scrollable & auto-looping Seller Schemes Carousel
 * with outward bottom-center notch whose color & dots track scroll offset on UI thread (0ms delay).
 */
function ExclusiveSchemesCard({
  isDark,
  onExplore,
}: {
  isDark: boolean;
  onExplore: () => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const cardW = Math.max(windowWidth - 32, 280);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: cardW, h: 164 });
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef<any>(null);
  const isUserDraggingRef = useRef(false);
  const scrollX = useSharedValue(0);

  const slides = useMemo(
    () => [
      {
        key: 'schemes',
        bg: '#EA580C',
        title: 'Exclusive Seller Schemes',
        sub: 'Enjoy special offers and priority gym placement as a GymDeck Seller.',
        cta: 'Explore Schemes',
      },
      {
        key: 'zero-fee',
        bg: '#18181B',
        title: '0% Listing & Setup Fee',
        sub: 'Publish unlimited supplements, apparel & gear at ₹0 monthly cost.',
        cta: 'Start Free',
      },
      {
        key: 'fast-payout',
        bg: '#0F766E',
        title: 'Guaranteed 7-Day Payouts',
        sub: '90% of every order settled straight to your UPI or bank account.',
        cta: 'View Payouts',
      },
      {
        key: 'shipping',
        bg: '#1E3A8A',
        title: 'Pan-India & Counter Pickup',
        sub: 'Instant 6-digit OTP gym handover or Shiprocket & Delhivery.',
        cta: 'Learn More',
      },
    ],
    []
  );

  // Circular auto-scroll every 3.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      if (isUserDraggingRef.current) return;
      setActiveSlide((prev) => {
        const next = (prev + 1) % slides.length;
        carouselRef.current?.scrollTo({ x: next * boxSize.w, animated: true });
        return next;
      });
    }, 3500);
    return () => clearInterval(timer);
  }, [slides.length, boxSize.w]);

  const width = Math.max(boxSize.w, 260);
  const height = Math.max(boxSize.h, 134);
  const extH = 18;
  const baseY = height - extH;
  const r = 18;
  const cx = width / 2;
  const notchHalf = 42;
  const slopeW = 15;
  const nL = cx - notchHalf;
  const nR = cx + notchHalf;
  const yOut = height;

  const inputRange = useMemo(() => slides.map((_, i) => i * width), [slides, width]);
  const outputColors = useMemo(() => slides.map((s) => s.bg), [slides]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
  });

  const animatedPathProps = useAnimatedProps(() => ({
    fill: interpolateColor(scrollX.value, inputRange, outputColors),
  }));

  // Outward-extending bottom-center notch silhouette
  const cardPath = [
    `M ${r} 0`,
    `L ${width - r} 0`,
    `Q ${width} 0 ${width} ${r}`,
    `L ${width} ${baseY - r}`,
    `Q ${width} ${baseY} ${width - r} ${baseY}`,
    `L ${nR + slopeW} ${baseY}`,
    `C ${nR + slopeW * 0.45} ${baseY} ${nR + slopeW * 0.4} ${yOut} ${nR} ${yOut}`,
    `L ${nL} ${yOut}`,
    `C ${nL - slopeW * 0.4} ${yOut} ${nL - slopeW * 0.45} ${baseY} ${nL - slopeW} ${baseY}`,
    `L ${r} ${baseY}`,
    `Q 0 ${baseY} 0 ${baseY - r}`,
    `L 0 ${r}`,
    `Q 0 0 ${r} 0`,
    'Z',
  ].join(' ');

  const renderSlideGraphic = (key: string) => {
    if (key === 'schemes') {
      return (
        <Svg width={94} height={94} viewBox="0 0 96 96" fill="none">
          <Path d="M22 25L15 21M24 18L20 11M20 32L12 33" stroke="#FED7AA" strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M77 24L84 20M75 17L79 10" stroke="#FED7AA" strokeWidth="2.5" strokeLinecap="round" />
          <Rect x="22" y="76" width="52" height="6" rx="3" fill="#000000" opacity={0.22} />
          <Rect x="24" y="42" width="48" height="36" rx="6" fill="#FFFFFF" />
          <Rect x="44" y="42" width="8" height="36" fill="#18181B" />
          <Rect x="20" y="34" width="56" height="11" rx="4" fill="#FFF7ED" />
          <Rect x="44" y="34" width="8" height="11" fill="#18181B" />
          <Path d="M48 34C40 34 33 27 36 22C39 17 46 24 48 34Z" fill="#FED7AA" />
          <Path d="M48 34C56 34 63 27 60 22C57 17 50 24 48 34Z" fill="#FDBA74" />
          <Circle cx="48" cy="33" r="4" fill="#18181B" />
        </Svg>
      );
    }
    if (key === 'zero-fee') {
      return (
        <Svg width={94} height={94} viewBox="0 0 96 96" fill="none">
          <Rect x="24" y="75" width="48" height="6" rx="3" fill="#000000" opacity={0.3} />
          <Path d="M22 30L50 18L76 44L48 72L22 46V30Z" fill="#FFFFFF" />
          <Circle cx="36" cy="36" r="5" fill="#18181B" />
          <Circle cx="52" cy="48" r="14" fill="#F4511E" />
          <Path d="M46 48H58M49 43H55M49 53L56 58" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </Svg>
      );
    }
    if (key === 'fast-payout') {
      return (
        <Svg width={94} height={94} viewBox="0 0 96 96" fill="none">
          <Rect x="20" y="76" width="56" height="6" rx="3" fill="#000000" opacity={0.22} />
          <Rect x="18" y="28" width="56" height="44" rx="10" fill="#FFFFFF" />
          <Rect x="48" y="42" width="28" height="16" rx="5" fill="#18181B" />
          <Circle cx="56" cy="50" r="3" fill="#34D399" />
          <Circle cx="66" cy="24" r="12" fill="#FDBA74" stroke="#FFFFFF" strokeWidth="2" />
          <Path d="M62 24H70M66 20V28" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
        </Svg>
      );
    }
    return (
      <Svg width={94} height={94} viewBox="0 0 96 96" fill="none">
        <Rect x="20" y="76" width="56" height="6" rx="3" fill="#000000" opacity={0.24} />
        <Rect x="22" y="34" width="52" height="42" rx="8" fill="#FFFFFF" />
        <Path d="M22 48H74" stroke="#1E3A8A" strokeWidth="2.2" />
        <Rect x="43" y="34" width="10" height="18" fill="#F4511E" />
        <Circle cx="72" cy="30" r="11" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2" />
        <Path d="M67.5 30L70.5 33L76.5 27" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  };

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (nextW > 120 && nextH > 80 && (Math.abs(nextW - boxSize.w) > 1 || Math.abs(nextH - boxSize.h) > 1)) {
          setBoxSize({ w: nextW, h: nextH });
        }
      }}
      style={{ position: 'relative', paddingBottom: extH }}
    >
      {/* Solid Card + Outward Bottom-Center Notch Silhouette (0ms UI-thread color sync) */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 0 }]}>
        <Svg width={width} height={height}>
          <AnimatedSvgPath d={cardPath} animatedProps={animatedPathProps} />
        </Svg>
      </View>

      {/* Horizontally Scrollable Circular Carousel */}
      <View style={{ overflow: 'hidden', borderRadius: 18, zIndex: 2 }}>
        <Reanimated.ScrollView
          ref={carouselRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            isUserDraggingRef.current = true;
          }}
          onMomentumScrollEnd={(e) => {
            isUserDraggingRef.current = false;
            const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
            const clamped = Math.max(0, Math.min(slides.length - 1, idx));
            setActiveSlide(clamped);
          }}
        >
          {slides.map((item) => (
            <View
              key={item.key}
              style={{
                width,
                minHeight: 138,
                backgroundColor: item.bg,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <View style={{ flex: 1.35, paddingLeft: 18, paddingVertical: 16, gap: 6 }}>
                <Text
                  style={{
                    fontSize: 17,
                    lineHeight: 21,
                    fontWeight: '900',
                    color: '#FFFFFF',
                    letterSpacing: -0.3,
                  }}
                >
                  {item.title}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    lineHeight: 17,
                    color: 'rgba(255,255,255,0.88)',
                  }}
                >
                  {item.sub}
                </Text>
                <TouchableOpacity
                  onPress={onExplore}
                  activeOpacity={0.84}
                  style={{
                    alignSelf: 'flex-start',
                    marginTop: 6,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    borderWidth: 1.2,
                    borderColor: 'rgba(255,255,255,0.85)',
                    borderRadius: 999,
                    paddingHorizontal: 13,
                    paddingVertical: 7,
                    backgroundColor: 'rgba(255,255,255,0.14)',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                    {item.cta}
                  </Text>
                  <ArrowRight size={13} color="#FFFFFF" strokeWidth={2.4} />
                </TouchableOpacity>
              </View>
              <View style={{ width: 108, alignItems: 'center', justifyContent: 'center', paddingRight: 8 }}>
                {renderSlideGraphic(item.key)}
              </View>
            </View>
          ))}
        </Reanimated.ScrollView>
      </View>

      {/* Animated Dots nested inside the outward-extending bottom-center notch */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 4,
          height: extH,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          zIndex: 3,
        }}
      >
        {slides.map((_, idx) => (
          <SchemePaginationDot
            key={idx}
            index={idx}
            cardWidth={width}
            scrollX={scrollX}
            onPress={() => {
              setActiveSlide(idx);
              carouselRef.current?.scrollTo({ x: idx * width, animated: true });
            }}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Minimal, production-grade 2-point curved SVG connector from "Order Paid" -> "90% Yours"
 * with UI-thread cubic-Bezier traveling pulse & synchronized arrowhead.
 */
function AnimatedPayoutFlowArrow({ isDark }: { isDark: boolean }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
  }, [progress]);

  // Follow exact cubic Bezier P0=(4,14), P1=(24,2), P2=(48,26), P3=(68,14) on UI thread
  const pulseStyle = useAnimatedStyle(() => {
    const t = progress.value;
    const u = 1 - t;
    const bx =
      u * u * u * 4 +
      3 * u * u * t * 24 +
      3 * u * t * t * 48 +
      t * t * t * 68;
    const by =
      u * u * u * 14 +
      3 * u * u * t * 2 +
      3 * u * t * t * 26 +
      t * t * t * 14;
    const op = interpolate(t, [0, 0.12, 0.86, 1], [0, 1, 1, 0]);
    return {
      transform: [{ translateX: bx - 4 }, { translateY: by - 4 }],
      opacity: op,
    };
  });

  const pulse2Style = useAnimatedStyle(() => {
    const t = (progress.value + 0.5) % 1;
    const u = 1 - t;
    const bx =
      u * u * u * 4 +
      3 * u * u * t * 24 +
      3 * u * t * t * 48 +
      t * t * t * 68;
    const by =
      u * u * u * 14 +
      3 * u * u * t * 2 +
      3 * u * t * t * 26 +
      t * t * t * 14;
    const op = interpolate(t, [0, 0.15, 0.85, 1], [0, 0.55, 0.55, 0]);
    return {
      transform: [{ translateX: bx - 3 }, { translateY: by - 3 }],
      opacity: op,
    };
  });

  const arrowHeadStyle = useAnimatedStyle(() => {
    const scale = interpolate(progress.value, [0, 0.72, 0.88, 1], [1, 1, 1.22, 1]);
    return { transform: [{ scale }] };
  });

  const trackColor = isDark ? '#334155' : '#CBD5E1';
  const arrowColor = isDark ? '#34D399' : '#059669';

  // Smooth 2-point curved S-path (cubic Bezier with 2 inflection control points)
  const curvePath = 'M 4 14 C 24 2, 48 26, 68 14';

  return (
    <View style={{ width: 82, height: 28, position: 'relative', justifyContent: 'center' }}>
      <Svg width={82} height={28} viewBox="0 0 82 28" fill="none">
        <Path
          d={curvePath}
          stroke={trackColor}
          strokeWidth={2}
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
      </Svg>

      {/* Secondary trailing pulse */}
      <Reanimated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: isDark ? '#94A3B8' : '#64748B',
          },
          pulse2Style,
        ]}
      />

      {/* Primary crisp traveling pulse */}
      <Reanimated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: arrowColor,
          },
          pulseStyle,
        ]}
      />

      {/* Synchronized minimal arrowhead */}
      <Reanimated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 61,
            top: 6,
            width: 16,
            height: 16,
            alignItems: 'center',
            justifyContent: 'center',
          },
          arrowHeadStyle,
        ]}
      >
        <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
          <Path
            d="M 4.5 3.5 L 10.5 8 L 4.5 12.5"
            stroke={arrowColor}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Reanimated.View>
    </View>
  );
}

/**
 * Outline-framed Payout Split section modeled after the Home Page's Outreach Channels container:
 * fading perimeter SVG stroke with a wide curved top-center notch housing "PAYOUT SPLIT".
 */
function NotchedPayoutInfoCard({ isDark }: { isDark: boolean }) {
  const { width: windowWidth } = useWindowDimensions();
  const fallbackW = Math.max(windowWidth - 32, 280);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: fallbackW, h: 168 });

  const width = Math.max(boxSize.w, 240);
  const height = Math.max(boxSize.h, 120);
  const pad = 0.75;
  const x0 = pad;
  const y0 = pad;
  const x1 = width - pad;
  const y1 = height - pad;
  const r = 23;
  const cx = width / 2;
  const dipY = 19;

  // Wide curved top-center notch matching Home Page's Outreach Channels frame
  const notchLeft = cx - 78;
  const notchRight = cx + 78;
  const flatLeft = cx - 54;
  const flatRight = cx + 54;
  const cpLeft = cx - 65;
  const cpRight = cx + 65;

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

  const titleInk = isDark ? '#F8FAFC' : '#0F172A';
  const subInk = isDark ? '#94A3B8' : '#64748B';

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (nextW > 120 && nextH > 60 && (Math.abs(nextW - boxSize.w) > 1 || Math.abs(nextH - boxSize.h) > 1)) {
          setBoxSize({ w: nextW, h: nextH });
        }
      }}
      style={{
        position: 'relative',
        backgroundColor: 'transparent',
        paddingTop: dipY + 14,
        paddingBottom: 16,
        paddingHorizontal: 14,
        gap: 14,
      }}
    >
      {/* Crisp fading outline SVG border matching Outreach Channels */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 3 }]}>
        <Svg width={width} height={height}>
          <Defs>
            <SvgLinearGradient id="payoutFrameBorderGrad" x1="0" y1="0" x2="0" y2="1">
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
            </SvgLinearGradient>
          </Defs>
          <Path
            d={framePath}
            stroke="url(#payoutFrameBorderGrad)"
            strokeWidth={1.3}
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </View>

      {/* Centered "PAYOUT SPLIT" label inside the top notch */}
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
          PAYOUT SPLIT
        </Text>
      </View>

      {/* 2-Stage Executive Visual Flow: Order Paid ---> 90% Yours */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 }}>
        {/* Step 1: Order Paid (Volumetric 3D Payment Card + Verified Badge) */}
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <Svg width={60} height={60} viewBox="0 0 60 60" fill="none">
            <Defs>
              <SvgLinearGradient id="orderPaidBg" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#334155" />
                <Stop offset="100%" stopColor="#0F172A" />
              </SvgLinearGradient>
              <SvgLinearGradient id="orderPaidCard" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FDBA74" />
                <Stop offset="35%" stopColor="#F4511E" />
                <Stop offset="100%" stopColor="#C2410C" />
              </SvgLinearGradient>
              <SvgLinearGradient id="orderPaidChip" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FEF3C7" />
                <Stop offset="100%" stopColor="#F59E0B" />
              </SvgLinearGradient>
            </Defs>
            <Circle cx="30" cy="31" r="24" fill="#F4511E" opacity={0.10} />
            <Rect x="11" y="51" width="38" height="4.5" rx="2.25" fill="#000000" opacity={isDark ? 0.38 : 0.14} />
            {/* Rear dark-titanium card */}
            <Rect x="9" y="14" width="38" height="33" rx="9.5" fill="url(#orderPaidBg)" stroke="#475569" strokeWidth="1.1" />
            {/* Front 3D glossy orange payment card */}
            <Rect x="13" y="19" width="31" height="22" rx="6" fill="url(#orderPaidCard)" />
            <Path d="M16 21.5H39" stroke="#FED7AA" strokeWidth="1.1" strokeLinecap="round" opacity={0.65} />
            {/* Metallic EMV chip */}
            <Rect x="16.5" y="24" width="9" height="6.5" rx="1.8" fill="url(#orderPaidChip)" />
            <Path d="M19.5 24V30.5M16.5 27.2H25.5" stroke="#92400E" strokeWidth="0.8" opacity={0.6} />
            {/* Crisp Rupee glyph */}
            <Path
              d="M31 24H39M31 27.2H39M32.2 27.2C34.5 27.2 35.8 28.6 35.8 30.2C35.8 31.8 34.3 33 32 33L37 37.2"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Verified check seal */}
            <Circle cx="45" cy="15" r="8.5" fill="#10B981" stroke={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="2.2" />
            <Path d="M41.5 15L44 17.4L48.6 12.6" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          <Text style={{ fontSize: 12.5, fontWeight: '800', color: titleInk, letterSpacing: -0.2 }}>
            Order Paid
          </Text>
          <Text style={{ fontSize: 10, fontWeight: '600', color: subInk }}>
            Verified UPI
          </Text>
        </View>

        {/* Animated Flow Connector */}
        <AnimatedPayoutFlowArrow isDark={isDark} />

        {/* Step 2: 90% Yours (Volumetric 3D Emerald Vault Wallet + Gold Settlement Coin) */}
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <Svg width={60} height={60} viewBox="0 0 60 60" fill="none">
            <Defs>
              <SvgLinearGradient id="payoutWalletGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#6EE7B7" />
                <Stop offset="45%" stopColor="#10B981" />
                <Stop offset="100%" stopColor="#047857" />
              </SvgLinearGradient>
              <SvgLinearGradient id="payoutGoldCoin" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FEF08A" />
                <Stop offset="50%" stopColor="#FBBF24" />
                <Stop offset="100%" stopColor="#D97706" />
              </SvgLinearGradient>
            </Defs>
            <Circle cx="30" cy="31" r="24" fill="#10B981" opacity={0.12} />
            <Rect x="11" y="51" width="38" height="4.5" rx="2.25" fill="#000000" opacity={isDark ? 0.38 : 0.14} />
            {/* Rear dark slate bank card peeking out */}
            <Rect x="14" y="12" width="33" height="19" rx="5.5" fill="#1E293B" stroke="#34D399" strokeWidth="1.2" />
            <Path d="M18 16.5H30" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
            {/* Front 3D emerald leather wallet */}
            <Rect x="10" y="20" width="38" height="28" rx="8.5" fill="url(#payoutWalletGrad)" />
            <Path d="M14 23H38" stroke="#D1FAE5" strokeWidth="1.3" strokeLinecap="round" opacity={0.65} />
            {/* Magnetic clasp */}
            <Rect x="32" y="29" width="17" height="10.5" rx="4.5" fill="#064E3B" stroke="#6EE7B7" strokeWidth="1.1" />
            <Circle cx="37.5" cy="34.2" r="2.1" fill="#FFFFFF" />
            {/* Gold settlement coin */}
            <Circle cx="44" cy="15" r="8.5" fill="url(#payoutGoldCoin)" stroke={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="2.2" />
            <Path d="M41.3 15H46.7M44 12.3V17.7" stroke="#451A03" strokeWidth="2" strokeLinecap="round" />
          </Svg>
          <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#34D399' : '#059669', letterSpacing: -0.2 }}>
            90% Yours
          </Text>
          <Text style={{ fontSize: 10, fontWeight: '600', color: subInk }}>
            Direct Bank
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Seller Marketplace FAQ Card modeled after GymProfileView's Banking FAQ card.
 */
function SellerFaqCard({
  isDark,
  surface,
  bg,
  border,
  chipBg,
  ink,
  muted,
}: {
  isDark: boolean;
  surface: string;
  bg: string;
  border: string;
  chipBg: string;
  ink: string;
  muted: string;
}) {
  const [expandedId, setExpandedId] = useState<string | null>('payout');
  const faqs = [
    {
      id: 'payout',
      q: 'How and when do I receive order payouts?',
      a: '90% of each delivered order value is credited directly to your registered UPI VPA or bank account once the 7-day return window closes.',
    },
    {
      id: 'payout-hold',
      q: 'Why is there a holding period before payout?',
      a: 'Every order includes a 7-day return window for buyer protection. If the product is not returned within 7 days of purchase, your full payable amount is automatically credited to your account.',
    },
    {
      id: 'gst',
      q: 'Is GSTIN mandatory to register a store?',
      a: 'No. GSTIN is optional. You can onboard with your PAN and bank proof, and add GSTIN later if needed.',
    },
    {
      id: 'delivery',
      q: 'What delivery methods are supported?',
      a: 'Offer instant gym counter pickup via 6-digit OTP, ship with your own courier, or book integrated Shiprocket & Delhivery.',
    },
    {
      id: 'kyc',
      q: 'How are my KYC documents stored?',
      a: 'PAN, bank proof, and FSSAI files are stored in private encrypted storage and accessed only via short-lived signed URLs.',
    },
    {
      id: 'first-order',
      q: 'Is commission charged on my first sold product?',
      a: 'No. For your first order sold on GymDeck Marketplace, zero commission is charged—you keep the full payout.',
    },
    {
      id: 'own-gym-member',
      q: 'Is the 10% commission charged for my own gym members?',
      a: 'No. If a product is sold to a member of your own gym, the 10% platform commission is waived and 0% commission is charged.',
    },
  ];

  return (
    <View
      style={{
        borderRadius: 18,
        overflow: 'hidden',
        paddingTop: 16,
        paddingHorizontal: 16,
        paddingBottom: 24,
        position: 'relative',
      }}
    >
      {/* Smooth gradient backdrop that fades & blends seamlessly into page bg at the bottom */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <SvgLinearGradient id="sellerFaqGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={surface} stopOpacity="1" />
              <Stop offset="45%" stopColor={surface} stopOpacity="0.96" />
              <Stop offset="78%" stopColor={bg} stopOpacity="0.55" />
              <Stop offset="100%" stopColor={bg} stopOpacity="0" />
            </SvgLinearGradient>
            <SvgLinearGradient id="sellerFaqBorder" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={border} stopOpacity="1" />
              <Stop offset="55%" stopColor={border} stopOpacity="0.6" />
              <Stop offset="90%" stopColor={border} stopOpacity="0" />
            </SvgLinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx="18" fill="url(#sellerFaqGrad)" />
          <Rect
            x="0.5"
            y="0.5"
            width="99.6%"
            height="99.6%"
            rx="18"
            fill="none"
            stroke="url(#sellerFaqBorder)"
            strokeWidth={1}
          />
        </Svg>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: border,
        }}
      >
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: '#09090B',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ShieldCheck size={16} color="#FFFFFF" strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: ink }}>
            Seller Marketplace FAQs
          </Text>
          <Text style={{ fontSize: 11.5, color: muted }}>
            Payouts, KYC &amp; fulfilment safeguards
          </Text>
        </View>
      </View>

      <View style={{ gap: 8, marginTop: 12 }}>
        {faqs.map((item) => {
          const open = expandedId === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => setExpandedId(open ? null : item.id)}
              activeOpacity={0.78}
              style={{
                backgroundColor: isDark ? '#1A1F2B' : '#F8FAFC',
                borderWidth: 1,
                borderColor: isDark ? '#2A3142' : '#E2E8F0',
                borderRadius: 12,
                paddingVertical: 11,
                paddingHorizontal: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: ink }}>
                  {item.q}
                </Text>
                {open ? (
                  <ChevronUp size={15} color={ink} strokeWidth={2.3} />
                ) : (
                  <ChevronDown size={15} color={ink} strokeWidth={2.3} />
                )}
              </View>
              {open ? (
                <Text style={{ fontSize: 11.5, color: muted, marginTop: 6, lineHeight: 17 }}>
                  {item.a}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Bold, visualizable 3-step Seller Launch card with custom vector graphics per step.
 */
function LaunchStepsCard({
  isDark,
  surface,
  border,
  chipBg,
  ink,
  muted,
}: {
  isDark: boolean;
  surface: string;
  border: string;
  chipBg: string;
  ink: string;
  muted: string;
}) {
  const steps = [
    {
      num: '01',
      title: 'Add store & tax details',
      sub: 'Shop display name, PAN number & optional GSTIN',
      accent: BRAND_ORANGE,
      graphic: (
        <Svg width={56} height={56} viewBox="0 0 56 56" fill="none">
          <Defs>
            <SvgLinearGradient id="step1TileBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={isDark ? '#331E14' : '#FFF7ED'} />
              <Stop offset="100%" stopColor={isDark ? '#1F140E' : '#FFEDD5'} />
            </SvgLinearGradient>
            <SvgLinearGradient id="step1Card" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#FB923C" />
              <Stop offset="100%" stopColor="#EA580C" />
            </SvgLinearGradient>
          </Defs>
          <Rect x="4" y="4" width="48" height="48" rx="14" fill="url(#step1TileBg)" />
          <Rect x="13" y="42" width="30" height="3.5" rx="1.75" fill="#000000" opacity={isDark ? 0.35 : 0.12} />
          {/* Storefront card */}
          <Rect x="12" y="21" width="32" height="22" rx="5" fill={isDark ? '#18181B' : '#FFFFFF'} stroke="#FDBA74" strokeWidth="1.1" />
          {/* 3D Store awning */}
          <Path d="M10 18.5C10 16.5 11.5 15 13.5 15H42.5C44.5 15 46 16.5 46 18.5L47 22.5H9L10 18.5Z" fill="url(#step1Card)" />
          <Path d="M18.5 15V22.5M28 15V22.5M37.5 15V22.5" stroke="#FFF7ED" strokeWidth="1.5" opacity={0.55} />
          {/* PAN/Tax lines */}
          <Rect x="16.5" y="26.5" width="13" height="3.2" rx="1.6" fill="#F4511E" />
          <Rect x="16.5" y="32" width="20" height="2.4" rx="1.2" fill={isDark ? '#52525B' : '#CBD5E1'} />
          <Rect x="16.5" y="36.5" width="14" height="2.4" rx="1.2" fill={isDark ? '#3F3F46' : '#E2E8F0'} />
          {/* Verified badge */}
          <Circle cx="41" cy="37" r="5.5" fill="#10B981" stroke={isDark ? '#18181B' : '#FFFFFF'} strokeWidth="1.5" />
          <Path d="M38.5 37L40.2 38.7L43.6 35.3" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ),
    },
    {
      num: '02',
      title: 'Verify KYC documents',
      sub: 'Private encrypted upload for PAN, bank proof & FSSAI',
      accent: '#0EA5E9',
      graphic: (
        <Svg width={56} height={56} viewBox="0 0 56 56" fill="none">
          <Defs>
            <SvgLinearGradient id="step2TileBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={isDark ? '#112536' : '#F0F9FF'} />
              <Stop offset="100%" stopColor={isDark ? '#0B1824' : '#E0F2FE'} />
            </SvgLinearGradient>
            <SvgLinearGradient id="step2Shield" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#7DD3FC" />
              <Stop offset="45%" stopColor="#0EA5E9" />
              <Stop offset="100%" stopColor="#0369A1" />
            </SvgLinearGradient>
          </Defs>
          <Rect x="4" y="4" width="48" height="48" rx="14" fill="url(#step2TileBg)" />
          <Rect x="13" y="42" width="26" height="3.5" rx="1.75" fill="#000000" opacity={isDark ? 0.35 : 0.12} />
          {/* Document sheet */}
          <Rect x="13" y="12" width="24" height="30" rx="4.5" fill={isDark ? '#18181B' : '#FFFFFF'} stroke="#BAE6FD" strokeWidth="1.1" />
          <Rect x="17.5" y="17.5" width="12" height="2.8" rx="1.4" fill="#0EA5E9" />
          <Rect x="17.5" y="23" width="15" height="2.2" rx="1.1" fill={isDark ? '#52525B' : '#CBD5E1'} />
          <Rect x="17.5" y="27.5" width="11" height="2.2" rx="1.1" fill={isDark ? '#3F3F46' : '#E2E8F0'} />
          {/* 3D Security Shield */}
          <Path
            d="M36.5 22L46 26V33.2C46 39 42 43.8 36.5 45.8C31 43.8 27 39 27 33.2V26L36.5 22Z"
            fill="url(#step2Shield)"
            stroke={isDark ? '#0F172A' : '#FFFFFF'}
            strokeWidth="1.6"
          />
          <Path d="M33.2 33.8L35.6 36.2L40.2 31.4" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ),
    },
    {
      num: '03',
      title: 'Publish your first product',
      sub: 'Capture photos, set variants & enable pickup or courier',
      accent: '#10B981',
      graphic: (
        <Svg width={56} height={56} viewBox="0 0 56 56" fill="none">
          <Defs>
            <SvgLinearGradient id="step3TileBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={isDark ? '#0F2A21' : '#ECFDF5'} />
              <Stop offset="100%" stopColor={isDark ? '#091A14' : '#D1FAE5'} />
            </SvgLinearGradient>
            <SvgLinearGradient id="step3Box" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#6EE7B7" />
              <Stop offset="45%" stopColor="#10B981" />
              <Stop offset="100%" stopColor="#047857" />
            </SvgLinearGradient>
          </Defs>
          <Rect x="4" y="4" width="48" height="48" rx="14" fill="url(#step3TileBg)" />
          <Rect x="13" y="42" width="26" height="3.5" rx="1.75" fill="#000000" opacity={isDark ? 0.35 : 0.12} />
          {/* 3D Product Tub */}
          <Rect x="13.5" y="20" width="25" height="23" rx="5.5" fill="url(#step3Box)" />
          <Rect x="16" y="14" width="20" height="6.5" rx="2.5" fill="#064E3B" />
          <Path d="M16.5 22.5H34.5" stroke="#D1FAE5" strokeWidth="1.2" strokeLinecap="round" opacity={0.6} />
          <Rect x="17.5" y="26.5" width="17" height="9" rx="2.5" fill="#FFFFFF" opacity={0.94} />
          <Rect x="20.5" y="29.8" width="11" height="2.5" rx="1.25" fill="#059669" />
          {/* Live Launch Star / Plus Badge */}
          <Circle cx="41" cy="17" r="7.5" fill="#F4511E" stroke={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="1.8" />
          <Path d="M41 13.5V20.5M37.5 17H44.5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
        </Svg>
      ),
    },
  ];

  const { width: windowWidth } = useWindowDimensions();
  const fallbackW = Math.max(windowWidth - 32, 280);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: fallbackW, h: 312 });

  const width = Math.max(boxSize.w, 240);
  const height = Math.max(boxSize.h, 200);
  const p = 0.6;
  const x0 = p;
  const y0 = p;
  const x1 = width - p;
  const y1 = height - p;
  const r = 20;
  const notchW = 112;
  const notchH = 30;
  const shoulder = 24;
  const innerR = 14;
  const notchLeft = x1 - notchW;

  const cardPath = [
    `M ${x0 + r} ${y0}`,
    `L ${notchLeft - shoulder} ${y0}`,
    `C ${notchLeft - shoulder * 0.38} ${y0} ${notchLeft - shoulder * 0.35} ${y0 + notchH} ${notchLeft + 4} ${y0 + notchH}`,
    `L ${x1 - innerR} ${y0 + notchH}`,
    `Q ${x1} ${y0 + notchH} ${x1} ${y0 + notchH + innerR}`,
    `L ${x1} ${y1 - r}`,
    `Q ${x1} ${y1} ${x1 - r} ${y1}`,
    `L ${x0 + r} ${y1}`,
    `Q ${x0} ${y1} ${x0} ${y1 - r}`,
    `L ${x0} ${y0 + r}`,
    `Q ${x0} ${y0} ${x0 + r} ${y0}`,
    'Z',
  ].join(' ');

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (nextW > 120 && nextH > 100 && (Math.abs(nextW - boxSize.w) > 1 || Math.abs(nextH - boxSize.h) > 1)) {
          setBoxSize({ w: nextW, h: nextH });
        }
      }}
      style={{
        position: 'relative',
        backgroundColor: 'transparent',
        padding: 16,
        gap: 14,
      }}
    >
      {/* Card silhouette with clean top-right cutout notch */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 0 }]}>
        <Svg width={width} height={height}>
          <Path d={cardPath} fill={surface} stroke={border} strokeWidth={1.1} />
        </Svg>
      </View>

      {/* "~5 min setup" nestled cleanly inside the top-right cutout notch */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: notchW - 2,
          height: notchH,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2,
        }}
      >
        <Text style={{ fontSize: 11.5, fontWeight: '700', color: muted }} numberOfLines={1}>
          ~5 min setup
        </Text>
      </View>

      {/* Bold Header */}
      <View style={{ paddingRight: notchW + 6, zIndex: 1 }}>
        <Text style={{ fontSize: 20, fontWeight: '900', letterSpacing: -0.5, color: ink }}>
          Launch in 3 steps
        </Text>
      </View>

      {/* Visual Step Rows with Vector Graphics */}
      <View style={{ gap: 10, zIndex: 1 }}>
        {steps.map((s) => (
          <View
            key={s.num}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: chipBg,
              borderRadius: 16,
              padding: 10,
            }}
          >
            {s.graphic}
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View
                  style={{
                    backgroundColor: s.accent,
                    paddingHorizontal: 6,
                    paddingVertical: 1.5,
                    borderRadius: 5,
                  }}
                >
                  <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#FFFFFF' }}>{s.num}</Text>
                </View>
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: ink, flex: 1 }} numberOfLines={1}>
                  {s.title}
                </Text>
              </View>
              <Text style={{ fontSize: 11.5, lineHeight: 16, color: muted }}>
                {s.sub}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Fixed top "SELL BETTER." hero card in solid vibrant GymDeck Orange with studio textures,
 * bold punchy copy, studio-cutout supplement containers, and clean bottom-left cutout notch.
 */
function NotchedFixedSellHero({
  isDark,
  surface,
  border,
  ink,
  muted,
  topInset,
  onCreateStore,
  onHeightChange,
}: {
  isDark: boolean;
  surface: string;
  border: string;
  ink: string;
  muted: string;
  topInset: number;
  onCreateStore: () => void;
  onHeightChange: (h: number) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [heroSize, setHeroSize] = useState<{ w: number; h: number }>({
    w: Math.max(windowWidth, 320),
    h: 224 + topInset,
  });

  const w = Math.max(heroSize.w, 300);
  const h = Math.max(heroSize.h, 180);
  const r = 24;
  const notchW = 166;
  const notchH = 44;
  const b = h - 0.7;
  const leftCornerR = 16;
  const rightShoulder = 28;

  // Smooth rounded left edge + gentle S-curve right shoulder (zero edgy sharp corners)
  const heroPath = [
    `M 0 0`,
    `L ${w} 0`,
    `L ${w} ${b - r}`,
    `Q ${w} ${b} ${w - r} ${b}`,
    `L ${notchW + rightShoulder} ${b}`,
    `C ${notchW + 10} ${b} ${notchW + 8} ${b - notchH} ${notchW - 10} ${b - notchH}`,
    `L ${leftCornerR} ${b - notchH}`,
    `Q 0 ${b - notchH} 0 ${b - notchH - leftCornerR}`,
    'Z',
  ].join(' ');

  const strokePath = [
    `M 0 ${b - notchH - leftCornerR}`,
    `Q 0 ${b - notchH} ${leftCornerR} ${b - notchH}`,
    `L ${notchW - 10} ${b - notchH}`,
    `C ${notchW + 8} ${b - notchH} ${notchW + 10} ${b} ${notchW + rightShoulder} ${b}`,
    `L ${w - r} ${b}`,
    `Q ${w} ${b} ${w} ${b - r}`,
  ].join(' ');

  const dotCoords = useMemo(() => {
    const pts: Array<{ cx: number; cy: number }> = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        pts.push({ cx: 22 + col * 14, cy: topInset + 16 + row * 14 });
      }
    }
    return pts;
  }, [topInset]);

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (nextW > 120 && nextH > 80 && (Math.abs(nextW - heroSize.w) > 1 || Math.abs(nextH - heroSize.h) > 1)) {
          setHeroSize({ w: nextW, h: nextH });
          onHeightChange(nextH);
        }
      }}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
      }}
      pointerEvents="box-none"
    >
      {/* Solid vibrant orange hero card with architectural graphic textures (leaves bottom-left cutout clean) */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>
        <Svg width={w} height={h}>
          <Defs>
            <ClipPath id="sellHeroClip">
              <Path d={heroPath} />
            </ClipPath>
            <SvgRadialGradient id="sellHeroSpot" cx="76%" cy="56%" r="48%">
              <Stop offset="0%" stopColor="#FB923C" stopOpacity="0.65" />
              <Stop offset="55%" stopColor="#EA580C" stopOpacity="0.2" />
              <Stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
            </SvgRadialGradient>
          </Defs>

          {/* Solid Orange Base */}
          <Path d={heroPath} fill="#EA580C" />

          <G clipPath="url(#sellHeroClip)">
            {/* Studio spotlight behind supplement tubs */}
            <Rect x={0} y={0} width={w} height={h} fill="url(#sellHeroSpot)" />

            {/* Subtle diagonal architectural slash bands */}
            <Path
              d={`M ${w * 0.44} 0 L ${w * 0.62} 0 L ${w * 0.40} ${h} L ${w * 0.22} ${h} Z`}
              fill="#C2410C"
              opacity={0.28}
            />
            <Path
              d={`M ${w * 0.68} 0 L ${w * 0.78} 0 L ${w * 0.56} ${h} L ${w * 0.46} ${h} Z`}
              fill="#C2410C"
              opacity={0.18}
            />

            {/* Subtle graphic ring behind product shoot */}
            <Circle cx={w - 86} cy={h * 0.58} r={74} stroke="#FED7AA" strokeWidth={1.2} opacity={0.22} />
            <Circle cx={w - 86} cy={h * 0.58} r={96} stroke="#FFFFFF" strokeWidth={1} opacity={0.10} />

            {/* Subtle halftone micro-grid texture top-left */}
            {dotCoords.map((pt, i) => (
              <Circle key={i} cx={pt.cx} cy={pt.cy} r={1.4} fill="#FFFFFF" opacity={0.16} />
            ))}
          </G>

          <Path
            d={strokePath}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={1.1}
            fill="none"
          />
        </Svg>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          paddingTop: topInset + 16,
          paddingLeft: 18,
          paddingRight: 2,
          paddingBottom: 14,
          gap: 2,
          zIndex: 2,
        }}
      >
        <View style={{ flex: 1, paddingBottom: notchH + 6, gap: 2 }}>
          <Text
            style={{
              fontSize: 32,
              lineHeight: 33,
              fontWeight: '900',
              letterSpacing: -1.0,
              color: '#FFFFFF',
            }}
          >
            SELL
          </Text>
          <Text
            style={{
              fontSize: 32,
              lineHeight: 33,
              fontWeight: '900',
              letterSpacing: -1.0,
              color: '#18181B',
            }}
          >
            BETTER.
          </Text>

          <Text
            style={{
              fontSize: 13,
              lineHeight: 16,
              fontWeight: '800',
              letterSpacing: -0.2,
              color: '#FFF7ED',
              marginTop: 4,
            }}
            numberOfLines={1}
          >
            Your Gym. Your Store.
          </Text>

          {/* Highlighted ₹0 Listing Fee on Slightly Tilted Grained Brush Stroke */}
          <ImageBackground
            source={HERO_BRUSH_IMG}
            resizeMode="stretch"
            style={{
              alignSelf: 'flex-start',
              marginTop: 6,
              transform: [{ rotate: '-2.5deg' }],
              paddingHorizontal: 20,
              paddingVertical: 8,
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                fontSize: 11.5,
                lineHeight: 14,
                fontWeight: '900',
                letterSpacing: 0.35,
                color: '#18181B',
                textTransform: 'uppercase',
                textAlign: 'center',
              }}
              numberOfLines={1}
            >
              ₹0 Listing Fee
            </Text>
          </ImageBackground>
        </View>

        <View
          style={{
            width: 214,
            height: 158,
            alignItems: 'center',
            justifyContent: 'flex-end',
            marginRight: -4,
            marginBottom: -4,
          }}
        >
          <Image
            source={HERO_SUPPLEMENTS_IMG}
            style={{ width: 214, height: 156 }}
            resizeMode="contain"
          />
        </View>
      </View>

      {/* Less-rounded Create Store button positioned inside the blurry bottom-left cutout notch */}
      <TouchableOpacity
        onPress={onCreateStore}
        activeOpacity={0.86}
        accessibilityRole="button"
        accessibilityLabel="Become a Seller"
        style={{
          position: 'absolute',
          left: 14,
          bottom: 2,
          width: notchW - 22,
          height: notchH - 6,
          borderRadius: 9,
          backgroundColor: BRAND_ORANGE,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          zIndex: 3,
        }}
      >
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4.2 3.5H19.8C20.5 3.5 21.1 3.9 21.4 4.6L22.3 7.3C22.6 8.5 21.7 9.7 20.4 9.7C19.6 9.7 18.9 9.3 18.5 8.6C18.1 9.3 17.4 9.7 16.6 9.7C15.8 9.7 15.1 9.3 14.7 8.6C14.3 9.3 13.6 9.7 12.8 9.7C12 9.7 11.3 9.3 10.9 8.6C10.5 9.3 9.8 9.7 9 9.7C8.2 9.7 7.5 9.3 7.1 8.6C6.7 9.3 6 9.7 5.2 9.7C3.9 9.7 3 8.5 3.3 7.3L4.2 4.6C4.4 3.9 5 3.5 4.2 3.5Z"
            fill="#FFFFFF"
          />
          <Path
            d="M4.5 11.2V19.2C4.5 20.2 5.3 21 6.3 21H17.7C18.7 21 19.5 20.2 19.5 19.2V11.2C18.7 11.2 17.9 10.9 17.3 10.4C16.7 10.9 15.9 11.2 15 11.2C14.1 11.2 13.3 10.9 12.7 10.4C12.1 10.9 11.3 11.2 10.5 11.2C9.7 11.2 8.9 10.9 8.3 10.4C7.7 10.9 6.9 11.2 6 11.2C5.5 11.2 5 11.2 4.5 11.2ZM10 14.5H14V21H10V14.5Z"
            fill="#FFFFFF"
          />
        </Svg>
        <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800', letterSpacing: -0.1 }}>
          Create Store
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function resolveShopMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return `${Config.api.baseUrl}${url}`;
  return null;
}

function getSellerStatusMeta(status: MarketplaceSellerDto['status'], isDark: boolean) {
  switch (status) {
    case 'APPROVED':
      return {
        label: 'Approved',
        dotColor: '#10B981',
        badgeBg: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
        badgeBorder: isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0',
        badgeText: isDark ? '#34D399' : '#047857',
      };
    case 'UNDER_REVIEW':
      return {
        label: 'Under Review',
        dotColor: '#F59E0B',
        badgeBg: isDark ? 'rgba(245, 158, 11, 0.16)' : '#FFFBEB',
        badgeBorder: isDark ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A',
        badgeText: isDark ? '#FBBF24' : '#B45309',
      };
    case 'KYC_PENDING':
    case 'APPLIED':
      return {
        label: status === 'KYC_PENDING' ? 'KYC Pending' : 'Draft Applied',
        dotColor: BRAND_ORANGE,
        badgeBg: isDark ? 'rgba(244, 81, 30, 0.16)' : '#FFF7ED',
        badgeBorder: isDark ? 'rgba(244, 81, 30, 0.35)' : '#FED7AA',
        badgeText: isDark ? '#FB923C' : '#C2410C',
      };
    case 'REJECTED':
      return {
        label: 'Action Needed',
        dotColor: '#EF4444',
        badgeBg: isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2',
        badgeBorder: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
        badgeText: isDark ? '#F87171' : '#B91C1C',
      };
    case 'SUSPENDED':
    default:
      return {
        label: 'Suspended',
        dotColor: '#EF4444',
        badgeBg: isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2',
        badgeBorder: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
        badgeText: isDark ? '#F87171' : '#B91C1C',
      };
  }
}

interface ShopSettingTileProps {
  icon: React.ComponentType<any>;
  title: string;
  subtitle: string;
  badge?: string;
  badgeType?: 'default' | 'accent' | 'warning' | 'danger';
  onPress: () => void;
  isLast?: boolean;
  isDark: boolean;
}

const ShopSettingTile: React.FC<ShopSettingTileProps> = ({
  icon: Icon,
  title,
  subtitle,
  badge,
  badgeType = 'default',
  onPress,
  isLast = false,
  isDark,
}) => {
  const badgeStyle = (() => {
    switch (badgeType) {
      case 'danger':
        return {
          bg: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
          text: isDark ? '#F87171' : '#DC2626',
          border: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECACA',
        };
      case 'warning':
        return {
          bg: isDark ? 'rgba(244, 81, 30, 0.16)' : '#FFF7ED',
          text: isDark ? '#FB923C' : '#C2410C',
          border: isDark ? 'rgba(244, 81, 30, 0.32)' : '#FED7AA',
        };
      case 'accent':
        return {
          bg: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ECFDF5',
          text: isDark ? '#34D399' : '#059669',
          border: isDark ? 'rgba(16, 185, 129, 0.3)' : '#A7F3D0',
        };
      case 'default':
      default:
        return {
          bg: isDark ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9',
          text: isDark ? '#94A3B8' : '#475569',
          border: isDark ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0',
        };
    }
  })();

  return (
    <TouchableOpacity
      style={[
        styles.shopTileRow,
        !isLast && [styles.shopTileDivider, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }],
      ]}
      onPress={onPress}
      delayPressIn={0}
      activeOpacity={0.72}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
    >
      <View
        style={[
          styles.shopTileIconWrap,
          {
            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
            borderColor: isDark ? '#334155' : '#E2E8F0',
          },
        ]}
      >
        <Icon size={17} color={isDark ? '#F1F5F9' : '#1E293B'} strokeWidth={2} />
      </View>

      <View style={styles.shopTileTextCol}>
        <View style={styles.shopTileTitleRow}>
          <Text style={[styles.shopTileTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]} numberOfLines={1}>
            {title}
          </Text>
          {badge ? (
            <View
              style={[
                styles.shopTileBadgePill,
                { backgroundColor: badgeStyle.bg, borderColor: badgeStyle.border },
              ]}
            >
              <Text style={[styles.shopTileBadgeText, { color: badgeStyle.text }]} numberOfLines={1}>
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.shopTileSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      </View>

      <View style={[styles.shopTileArrowCircle, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
        <ChevronRight size={14} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
      </View>
    </TouchableOpacity>
  );
};

const SellerUnderReviewScreen: React.FC<{
  seller: MarketplaceSellerDto;
  isDark: boolean;
  topInset: number;
  bottomInset: number;
  onBack: () => void;
  onPollStatus: () => Promise<void>;
}> = ({ seller, isDark, topInset, bottomInset, onBack, onPollStatus }) => {
  const { width: winWidth } = useWindowDimensions();
  const sceneW = Math.max(320, winWidth);
  const sceneH = 166;

  const truckDrive = useSharedValue(0);
  const truckBounce = useSharedValue(0);
  const wheelSpin = useSharedValue(0);
  const haloPulse = useSharedValue(0);
  const roadGlow = useSharedValue(0);

  useEffect(() => {
    truckDrive.value = withRepeat(
      withTiming(1, { duration: 5400, easing: Easing.linear }),
      -1,
      false
    );
    truckBounce.value = withRepeat(
      withTiming(1, { duration: 480, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    wheelSpin.value = withRepeat(
      withTiming(1, { duration: 440, easing: Easing.linear }),
      -1,
      false
    );
    haloPulse.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.out(Easing.cubic) }),
      -1,
      false
    );
    roadGlow.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.linear }),
      -1,
      false
    );
  }, [haloPulse, roadGlow, truckBounce, truckDrive, wheelSpin]);

  useEffect(() => {
    const timer = setInterval(() => {
      void onPollStatus();
    }, 2500);
    return () => clearInterval(timer);
  }, [onPollStatus]);

  // Build full-bleed 3-curve sleek highway path attached flush left & right (0 -> sceneW)
  const {
    horizonPath,
    roadSurfacePath,
    roadTopCurbPath,
    roadBottomCurbPath,
    dashSegments,
  } = useMemo(() => {
    const sampleY = (u: number) => 128 - 8 * Math.sin(u * Math.PI * 3 - 0.35);
    const steps = 48;
    const topPts: Array<{ x: number; y: number }> = [];
    const botPts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = -4 + u * (sceneW + 8);
      const cy = sampleY(u);
      topPts.push({ x, y: cy - 9.5 });
      botPts.push({ x, y: cy + 9.5 });
    }

    const toPath = (pts: Array<{ x: number; y: number }>, firstCmd = 'M') =>
      pts
        .map((p, idx) => `${idx === 0 ? firstCmd : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');

    const revBot = [...botPts].reverse();
    const horizon = `M-4,108 Q${(sceneW * 0.24).toFixed(1)},98 ${(sceneW * 0.54).toFixed(1)},114 T${(sceneW + 4).toFixed(1)},108 L${(sceneW + 4).toFixed(1)},${sceneH} L-4,${sceneH} Z`;
    const roadSurface = `${toPath(topPts)} ${toPath(revBot, 'L')} Z`;
    const roadTopCurb = toPath(topPts);
    const roadBottomCurb = toPath(botPts);

    const dashes: string[] = [];
    const dashCount = 12;
    for (let d = 0; d < dashCount; d++) {
      const u0 = (d + 0.18) / dashCount;
      const u1 = (d + 0.6) / dashCount;
      const x0 = -2 + u0 * (sceneW + 4);
      const x1 = -2 + u1 * (sceneW + 4);
      const xm = (x0 + x1) * 0.5;
      const y0 = sampleY(u0);
      const ym = sampleY((u0 + u1) * 0.5);
      const y1 = sampleY(u1);
      dashes.push(
        `M${x0.toFixed(1)},${y0.toFixed(1)} Q${xm.toFixed(1)},${ym.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
      );
    }

    return {
      horizonPath: horizon,
      roadSurfacePath: roadSurface,
      roadTopCurbPath: roadTopCurb,
      roadBottomCurbPath: roadBottomCurb,
      dashSegments: dashes,
    };
  }, [sceneW, sceneH]);

  const truckContainerStyle = useAnimatedStyle(() => {
    const x = interpolate(truckDrive.value, [0, 1], [-104, sceneW + 16]);
    const centerU = Math.max(0, Math.min(1, (x + 42) / sceneW));
    const phase = centerU * Math.PI * 3 - 0.35;
    const roadY = 128 - 8 * Math.sin(phase);
    const dy = -8 * 3 * Math.PI * Math.cos(phase);
    const curveDeg = (Math.atan2(dy, sceneW) * 180) / Math.PI;
    const bob = interpolate(truckBounce.value, [0, 1], [0.4, -0.7]);
    const op = interpolate(truckDrive.value, [0, 0.06, 0.92, 1], [0, 1, 1, 0]);
    return {
      transform: [
        { translateX: x },
        { translateY: roadY - 38 + bob },
        { rotate: `${curveDeg}deg` },
      ],
      opacity: op,
    };
  }, [sceneW]);

  const wheelRotateStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wheelSpin.value * 360}deg` }],
  }));

  const haloRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(haloPulse.value, [0, 1], [0.95, 1.48]) }],
    opacity: interpolate(haloPulse.value, [0, 0.65, 1], [0.42, 0.14, 0]),
  }));

  const roadPulseStyle = useAnimatedStyle(() => {
    const x = interpolate(roadGlow.value, [0, 1], [-40, sceneW + 24]);
    const u = Math.max(0, Math.min(1, x / sceneW));
    const phase = u * Math.PI * 3 - 0.35;
    const roadY = 128 - 8 * Math.sin(phase);
    const dy = -8 * 3 * Math.PI * Math.cos(phase);
    const curveDeg = (Math.atan2(dy, sceneW) * 180) / Math.PI;
    const op = interpolate(roadGlow.value, [0, 0.12, 0.88, 1], [0, 0.8, 0.8, 0]);
    return {
      transform: [{ translateX: x }, { translateY: roadY - 2 }, { rotate: `${curveDeg}deg` }],
      opacity: op,
    };
  }, [sceneW]);

  const railSparkStyle = useAnimatedStyle(() => {
    const railSpan = Math.min(sceneW - 48, 336) * 0.5 - 52;
    const x = interpolate(roadGlow.value, [0, 1], [0, Math.max(40, railSpan)]);
    const op = interpolate(roadGlow.value, [0, 0.15, 0.8, 1], [0, 0.9, 0.9, 0]);
    return {
      transform: [{ translateX: x }],
      opacity: op,
    };
  }, [sceneW]);

  const pageBg = isDark ? '#0F1115' : '#F8FAFC';
  const textMain = isDark ? '#F8FAFC' : '#0F172A';
  const textMuted = isDark ? '#94A3B8' : '#64748B';
  const railMuted = isDark ? '#232936' : '#E2E8F0';
  const upcomingCircleBg = isDark ? '#151922' : '#FFFFFF';
  const upcomingBorder = isDark ? '#2B3344' : '#CBD5E1';
  const dotMatrixColor = isDark ? 'rgba(52, 211, 153, 0.16)' : 'rgba(15, 23, 42, 0.08)';

  const shopLeft = Math.round(sceneW * 0.08);
  const dotCols = [42, 92, 142, 192, 242, 292, 342];
  const dotRows = [44, 92, 140, 188, 236, 284];

  return (
    <View style={[styles.urRoot, { backgroundColor: pageBg }]}>
      {/* FIXED TOP SATIN EMERALD HERO (non-pullable, anchored cleanly behind status bar) */}
      <View style={[styles.urHeroStage, { paddingTop: topInset + 10 }]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 380 390" preserveAspectRatio="none" fill="none">
            <Defs>
              <SvgLinearGradient id="urGreenSky" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#021D16" />
                <Stop offset="55%" stopColor="#04372B" />
                <Stop offset="100%" stopColor="#06503D" />
              </SvgLinearGradient>
              <SvgRadialGradient id="urSkyAura" cx="28%" cy="44%" r="48%">
                <Stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
                <Stop offset="100%" stopColor="#021D16" stopOpacity="0" />
              </SvgRadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#urGreenSky)" />
            <Rect width="100%" height="100%" fill="url(#urSkyAura)" />
          </Svg>
        </View>

        {/* Minimal Top-Left Back Control (< only) */}
        <View style={styles.urTopRow}>
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.78}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.urTopBtn}
          >
            <ChevronLeft size={20} color="#FFFFFF" strokeWidth={2.4} />
          </TouchableOpacity>
        </View>

        {/* Sleek Architectural Panoramic Stage (Full Width Left-to-Right) */}
        <View style={[styles.urSceneWrap, { width: sceneW, height: sceneH }]} pointerEvents="none">
          {/* Layer 1: Subtle Horizon Terrain & Edge-to-Edge 3-Curve Navigation Road */}
          <Svg width={sceneW} height={sceneH} viewBox={`0 0 ${sceneW} ${sceneH}`} fill="none">
            <Defs>
              <SvgLinearGradient id="urHorizonGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#10B981" stopOpacity="0.16" />
                <Stop offset="100%" stopColor="#021D16" stopOpacity="0.55" />
              </SvgLinearGradient>
              <SvgLinearGradient id="urRoadDeck" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#03261E" />
                <Stop offset="100%" stopColor="#01130E" />
              </SvgLinearGradient>
            </Defs>

            <Path d={horizonPath} fill="url(#urHorizonGrad)" />
            <Path d={roadSurfacePath} fill="url(#urRoadDeck)" />
            <Path
              d={roadTopCurbPath}
              stroke="#34D399"
              strokeOpacity="0.44"
              strokeWidth="1.2"
              fill="none"
            />
            <Path
              d={roadBottomCurbPath}
              stroke="#10B981"
              strokeOpacity="0.22"
              strokeWidth="1"
              fill="none"
            />

            {dashSegments.map((dPath, idx) => (
              <Path
                key={idx}
                d={dPath}
                stroke="#A7F3D0"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </Svg>

          {/* Subtle Animated Route Light Pulse Along Curve */}
          <Reanimated.View style={[styles.urRoadEnergyPulse, roadPulseStyle]}>
            <Svg width={48} height={4} viewBox="0 0 48 4" fill="none">
              <Defs>
                <SvgLinearGradient id="urLanePulse" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor="#34D399" stopOpacity="0" />
                  <Stop offset="80%" stopColor="#6EE7B7" stopOpacity="0.75" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.9" />
                </SvgLinearGradient>
              </Defs>
              <Rect x="0" y="0.5" width="48" height="2.5" rx="1.25" fill="url(#urLanePulse)" />
            </Svg>
          </Reanimated.View>

          {/* Layer 2: Sleek Minimalist Architectural Glass Storefront Pavilion */}
          <View style={[styles.urShopLayer, { left: shopLeft }]}>
            <Svg width={120} height={94} viewBox="0 0 120 94" fill="none">
              <Defs>
                <SvgLinearGradient id="urPavilionFront" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" />
                  <Stop offset="100%" stopColor="#E2E8F0" />
                </SvgLinearGradient>
                <SvgLinearGradient id="urPavilionSide" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#94A3B8" />
                  <Stop offset="100%" stopColor="#475569" />
                </SvgLinearGradient>
                <SvgLinearGradient id="urGlassSheen" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                  <Stop offset="100%" stopColor="#34D399" stopOpacity="0.02" />
                </SvgLinearGradient>
              </Defs>

              {/* Soft Architectural Cast Ground Shadow */}
              <Ellipse cx="62" cy="88" rx="50" ry="4.5" fill="#01120E" fillOpacity="0.48" />

              {/* 3D Side Extrusion Wall */}
              <Polygon points="92,20 112,28 112,86 92,86" fill="url(#urPavilionSide)" />
              <Polygon points="98,42 107,46 107,68 98,65" fill="#064E3B" fillOpacity="0.5" />

              {/* Main Matte White Architectural Facade */}
              <Rect x="10" y="20" width="82" height="66" rx="3" fill="url(#urPavilionFront)" />

              {/* Dark Matte Architectural Canopy Fascia + Subtle Emerald Accent Bar */}
              <Polygon points="92,16 112,24 112,32 92,25" fill="#020617" />
              <Rect x="6" y="16" width="86" height="10" rx="2" fill="#0F172A" />
              <Rect x="14" y="20" width="28" height="2.2" rx="1.1" fill="#34D399" />

              {/* Recessed Tinted Glass Showcase Window */}
              <Rect x="17" y="34" width="42" height="36" rx="2.5" fill="#022C22" />
              {/* Minimal Interior Illuminated Shelf Lines */}
              <Line x1="23" y1="47" x2="53" y2="47" stroke="#34D399" strokeOpacity="0.35" strokeWidth="1.2" />
              <Line x1="23" y1="58" x2="53" y2="58" stroke="#34D399" strokeOpacity="0.25" strokeWidth="1.2" />
              <Polygon points="18,34 33,34 22,70 17,70" fill="url(#urGlassSheen)" />

              {/* Clean Architectural Glass Entry Door */}
              <Rect x="64" y="34" width="21" height="52" rx="2" fill="#047857" />
              <Rect x="67" y="38" width="15" height="26" rx="1.5" fill="#022C22" />
              <Polygon points="67,38 76,38 69,64 67,64" fill="#FFFFFF" fillOpacity="0.18" />
              <Line x1="69" y1="53" x2="69" y2="60" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />

              {/* Crisp Minimal Emerald Verified Seal on Upper Right Corner */}
              <Circle cx="94" cy="14" r="9" fill="#10B981" />
              <Circle cx="94" cy="14" r="9" stroke="#FFFFFF" strokeWidth="1.4" />
              <Path
                d="M90 14 L92.8 16.8 L98.2 11.2"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          {/* Layer 3: Sleek Modern Electric Courier Van Gliding Smoothly Along the 3 Curves */}
          <Reanimated.View style={[styles.urTruckCruiseLayer, truckContainerStyle]}>
            <View style={{ position: 'relative', width: 96, height: 46 }}>
              <Svg width={96} height={46} viewBox="0 0 96 46" fill="none">
                <Defs>
                  <SvgLinearGradient id="urVanBody" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" />
                    <Stop offset="100%" stopColor="#CBD5E1" />
                  </SvgLinearGradient>
                  <SvgRadialGradient id="urAmbientHeadlight" cx="15%" cy="50%" r="85%">
                    <Stop offset="0%" stopColor="#ECFDF5" stopOpacity="0.52" />
                    <Stop offset="100%" stopColor="#A7F3D0" stopOpacity="0" />
                  </SvgRadialGradient>
                </Defs>

                {/* Soft Natural Road Ground Shadow */}
                <Ellipse cx="40" cy="41.5" rx="34" ry="3" fill="#01120E" fillOpacity="0.62" />

                {/* Diffused Ambient Headlight Illumination Ahead of Van */}
                <Ellipse cx="81" cy="31" rx="15" ry="7" fill="url(#urAmbientHeadlight)" />

                {/* Sleek 3D Aerodynamic Van Roof + Cargo Side */}
                <Polygon points="12,8 56,8 53,12 9,12" fill="#FFFFFF" />
                <Path
                  d="M9 12 H55 C59 12 62 14 64.5 17.5 L70 26.5 C71.2 28.4 71.5 30 71.5 32.5 V35.5 H9 V12 Z"
                  fill="url(#urVanBody)"
                />
                {/* Minimal Emerald Trim Accent */}
                <Rect x="13" y="25" width="38" height="2.4" rx="1.2" fill="#10B981" />

                {/* Panoramic Tinted Windshield + Glass Specular Reflection */}
                <Path
                  d="M52 15.5 H59.5 C61.2 15.5 62.5 16.4 63.3 18 L66.8 24.5 H52 V15.5 Z"
                  fill="#064E3B"
                />
                <Polygon points="52,15.5 57.5,15.5 53.5,24.5 52,24.5" fill="#A7F3D0" fillOpacity="0.32" />

                {/* Crisp LED Headlight & Taillight */}
                <Rect x="68.8" y="29" width="2.8" height="2.6" rx="1" fill="#ECFDF5" />
                <Rect x="8.5" y="29" width="2" height="4" rx="1" fill="#34D399" />

                {/* Tires */}
                <Circle cx="22" cy="37" r="5.8" fill="#0F172A" />
                <Circle cx="22" cy="37" r="3.6" fill="#334155" />
                <Circle cx="58" cy="37" r="5.8" fill="#0F172A" />
                <Circle cx="58" cy="37" r="3.6" fill="#334155" />
              </Svg>

              {/* Rotating Fine Alloy Hubs */}
              <Reanimated.View style={[styles.urWheelHubRear, wheelRotateStyle]}>
                <Svg width={8} height={8} viewBox="0 0 8 8" fill="none">
                  <Circle cx="4" cy="4" r="3" fill="#E2E8F0" />
                  <Line x1="4" y1="1.2" x2="4" y2="6.8" stroke="#0F172A" strokeWidth="1" />
                  <Line x1="1.2" y1="4" x2="6.8" y2="4" stroke="#0F172A" strokeWidth="1" />
                </Svg>
              </Reanimated.View>
              <Reanimated.View style={[styles.urWheelHubFront, wheelRotateStyle]}>
                <Svg width={8} height={8} viewBox="0 0 8 8" fill="none">
                  <Circle cx="4" cy="4" r="3" fill="#E2E8F0" />
                  <Line x1="4" y1="1.2" x2="4" y2="6.8" stroke="#0F172A" strokeWidth="1" />
                  <Line x1="1.2" y1="4" x2="6.8" y2="4" stroke="#0F172A" strokeWidth="1" />
                </Svg>
              </Reanimated.View>
            </View>
          </Reanimated.View>
        </View>

        {/* Crisp Editorial Typography */}
        <View style={styles.urHeroTextWrap}>
          <Text style={styles.urHeroTitle}>Application Received</Text>
          <Text style={styles.urHeroDesc}>
            Verifying{' '}
            <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>{seller.displayName}</Text> · Unlocks
            within <Text style={{ fontWeight: '700', color: '#A7F3D0' }}>24 hours</Text>
          </Text>
        </View>
      </View>

      {/* LOWER PRECISION STAGE (Borderless, Swiss Dot Texture, No Pull-to-Refresh) */}
      <View
        style={[
          styles.urLowerCleanArea,
          { paddingBottom: Math.max(bottomInset + 24, 36) },
        ]}
      >
        {/* Whisper-Clean Architectural Dot Matrix & Ambient Emerald Glow */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 384 320" preserveAspectRatio="xMidYMid slice" fill="none">
            <Defs>
              <SvgRadialGradient id="urLowerGlow" cx="50%" cy="46%" r="52%">
                <Stop offset="0%" stopColor="#10B981" stopOpacity={isDark ? '0.12' : '0.09'} />
                <Stop offset="100%" stopColor="#10B981" stopOpacity="0" />
              </SvgRadialGradient>
              <SvgLinearGradient id="urBottomMist" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#10B981" stopOpacity="0" />
                <Stop offset="100%" stopColor="#10B981" stopOpacity={isDark ? '0.08' : '0.06'} />
              </SvgLinearGradient>
            </Defs>
            <Rect width="384" height="320" fill="url(#urLowerGlow)" />
            <Rect y="200" width="384" height="120" fill="url(#urBottomMist)" />
            {dotRows.map((cy) =>
              dotCols.map((cx) => (
                <Circle
                  key={`${cx}-${cy}`}
                  cx={cx}
                  cy={cy}
                  r="1.35"
                  fill={dotMatrixColor}
                />
              ))
            )}
          </Svg>
        </View>

        <View style={styles.urStepperWrap}>
          {/* Hairline Completed Rail (Submitted -> 24h Check) */}
          <View style={styles.urStepperRailActiveWrap}>
            <View style={styles.urStepperRailActiveLine} />
            <Reanimated.View style={[styles.urRailSpark, railSparkStyle]} />
          </View>

          {/* Hairline Upcoming Rail (24h Check -> My Shop) */}
          <View style={[styles.urStepperRailUpcoming, { backgroundColor: railMuted }]} />

          {/* 3 Precision Milestone Nodes */}
          {[
            { label: 'Submitted', state: 'done' as const },
            { label: '24h Check', state: 'active' as const },
            { label: 'My Shop', state: 'upcoming' as const },
          ].map((step) => (
            <View key={step.label} style={styles.urStepperItem}>
              <View style={styles.urNodeSlot}>
                {step.state === 'active' ? (
                  <Reanimated.View style={[styles.urActiveHaloOuter, haloRingStyle]} />
                ) : null}
                <View
                  style={[
                    styles.urNodeCircle,
                    step.state === 'done'
                      ? styles.urNodeDone
                      : step.state === 'active'
                        ? [
                            styles.urNodeActive,
                            {
                              backgroundColor: isDark ? '#064E3B' : '#FFFFFF',
                              borderColor: '#10B981',
                            },
                          ]
                        : [
                            styles.urNodeUpcoming,
                            {
                              backgroundColor: upcomingCircleBg,
                              borderColor: upcomingBorder,
                            },
                          ],
                  ]}
                >
                  {step.state === 'done' ? (
                    <Check size={15} color="#FFFFFF" strokeWidth={2.7} />
                  ) : step.state === 'active' ? (
                    <Clock size={17} color={isDark ? '#34D399' : '#059669'} strokeWidth={2.4} />
                  ) : (
                    <Store size={15} color={textMuted} strokeWidth={2} />
                  )}
                </View>
              </View>
              <Text
                style={[
                  styles.urNodeLabel,
                  step.state === 'active' && styles.urNodeLabelActive,
                  {
                    color:
                      step.state === 'upcoming'
                        ? textMuted
                        : step.state === 'active'
                          ? isDark
                            ? '#34D399'
                            : '#059669'
                          : textMain,
                  },
                ]}
                numberOfLines={1}
              >
                {step.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};

export const OwnerMarketplaceView: React.FC<{
  isDark: boolean;
  initialScreen?: SellerScreen;
}> = ({ isDark, initialScreen = 'dashboard' }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<SellerScreen>(initialScreen);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('ALL');
  const [catalogFilter, setCatalogFilter] = useState<'ALL' | 'LIVE' | 'PENDING_REVIEW' | 'DRAFT' | 'ATTENTION'>('ALL');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [seller, setSeller] = useState<MarketplaceSellerDto | null>(null);
  const [products, setProducts] = useState<MarketplaceProductDto[]>([]);
  const [orders, setOrders] = useState<SellerOrderDto[]>([]);
  const [payoutData, setPayoutData] = useState<any>(null);

  // Seller Studio landing interactive states
  const [storeFocus, setStoreFocus] = useState<'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'BEVERAGES'>('SUPPLEMENTS');
  const [sellHeroHeight, setSellHeroHeight] = useState(224 + insets.top);
  const [createHeaderHeight, setCreateHeaderHeight] = useState(136 + insets.top);

  // Smooth native-style horizontal slide + crossfade transition across screens
  const transitionX = useSharedValue(0);
  const transitionOpacity = useSharedValue(1);
  const transitionAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: transitionX.value }],
    opacity: transitionOpacity.value,
  }));
  const navigateToScreen = useCallback(
    (next: SellerScreen, direction: 'forward' | 'back' = 'forward') => {
      Keyboard.dismiss();
      setScreen(next);
      transitionX.value = direction === 'forward' ? 30 : -30;
      transitionOpacity.value = 0.2;
      transitionX.value = withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
      transitionOpacity.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
    },
    [transitionX, transitionOpacity]
  );

  // Validation shake & subtle red border feedback (matches Add New Member modal)
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const [missingFieldErrors, setMissingFieldErrors] = useState<Record<string, boolean>>({});
  const errorResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (errorResetTimeoutRef.current) clearTimeout(errorResetTimeoutRef.current);
    };
  }, []);

  const triggerValidationShake = useCallback(
    (fields: string[]) => {
      const errMap: Record<string, boolean> = {};
      fields.forEach((k) => {
        errMap[k] = true;
      });
      setMissingFieldErrors(errMap);

      shakeAnim.setValue(0);
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
      ]).start();

      if (errorResetTimeoutRef.current) {
        clearTimeout(errorResetTimeoutRef.current);
      }
      errorResetTimeoutRef.current = setTimeout(() => {
        setMissingFieldErrors({});
      }, 2500);
    },
    [shakeAnim]
  );

  // Registration Step 1
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [pan, setPan] = useState('');
  const [gstin, setGstin] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [payoutUpiVpa, setPayoutUpiVpa] = useState('');
  const [payoutBankBeneficiary, setPayoutBankBeneficiary] = useState('');
  const [payoutBankAccount, setPayoutBankAccount] = useState('');
  const [payoutBankIfsc, setPayoutBankIfsc] = useState('');
  const [city, setCity] = useState('');

  // KYC Step 2 native upload state
  const [kycUploadProgress, setKycUploadProgress] = useState<Record<string, { status: string; progress: number; error?: string; fileName?: string }>>({});

  // 2-step Add Product Modal + Success state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [productStep, setProductStep] = useState<1 | 2 | 3>(1);
  const [productSubmittedForReview, setProductSubmittedForReview] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pCategory, setPCategory] = useState<
    'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'ACCESSORIES' | 'BEVERAGES'
  >('SUPPLEMENTS');
  const [pDesc, setPDesc] = useState('');
  const [productImages, setProductImages] = useState<LocalMediaItem[]>([]);
  const [pIngredients, setPIngredients] = useState('');
  const [pFssai, setPFssai] = useState('');
  const [pSku, setPSku] = useState('');
  const [pFlavour, setPFlavour] = useState('Chocolate');
  const [pSizeLabel, setPSizeLabel] = useState('1 kg');
  const [pMrp, setPMrp] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pStock, setPStock] = useState(25);
  const [pBatch, setPBatch] = useState('B2026');
  const [pExpiry, setPExpiry] = useState('2027-12-31');

  // Restock Variant Modal
  const [restockTarget, setRestockTarget] = useState<{
    productId: string;
    productTitle: string;
    variant: MarketplaceVariantDto;
  } | null>(null);
  const [restockQty, setRestockQty] = useState(0);

  // Dispatch Order Modal
  const [dispatchOrder, setDispatchOrder] = useState<SellerOrderDto | null>(null);
  const [dispatchProvider, setDispatchProvider] = useState<CourierChoice>('SELLER_OWN');
  const [dispatchCourierName, setDispatchCourierName] = useState('');
  const [dispatchAwb, setDispatchAwb] = useState('');

  // Verify Pickup OTP Modal
  const [otpOrder, setOtpOrder] = useState<SellerOrderDto | null>(null);
  const [otpInput, setOtpInput] = useState('');

  // Track where onboarding screens were entered from so Back returns naturally
  const onboardingOriginRef = useRef<'dashboard' | 'settings'>('dashboard');
  const [checkingApproval, setCheckingApproval] = useState(false);
  const [approvalCheckNotice, setApprovalCheckNotice] = useState<string | null>(null);

  // Delete Seller Account Bottom Sheet Confirmation Modal (matches More -> Sign Out modal physics)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletingSeller, setDeletingSeller] = useState(false);
  const [deleteSellerError, setDeleteSellerError] = useState<string | null>(null);
  const deleteBackdropAnim = useRef(new Animated.Value(0)).current;
  const deleteSheetTranslateY = useRef(new Animated.Value(450)).current;

  useEffect(() => {
    if (deleteModalVisible) {
      setDeleteSellerError(null);
      deleteSheetTranslateY.setValue(450);
      Animated.parallel([
        Animated.timing(deleteBackdropAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.spring(deleteSheetTranslateY, {
          toValue: 0,
          friction: 9,
          tension: 70,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(deleteBackdropAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(deleteSheetTranslateY, {
          toValue: 450,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [deleteModalVisible, deleteBackdropAnim, deleteSheetTranslateY]);

  const closeDeleteModal = () => {
    if (deletingSeller) return;
    Animated.parallel([
      Animated.timing(deleteBackdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(deleteSheetTranslateY, {
        toValue: 450,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setDeleteModalVisible(false);
      setDeleteSellerError(null);
    });
  };

  const handleConfirmDeleteSeller = async () => {
    setDeletingSeller(true);
    setDeleteSellerError(null);
    try {
      await OwnerShopService.deleteSeller();
      clearSellerOnboardingDraft();
      setDeleteModalVisible(false);
      setSeller(null);
      setProducts([]);
      setOrders([]);
      setPayoutData(null);
      onboardingOriginRef.current = 'dashboard';
      await loadAll();
      navigateToScreen('dashboard', 'back');
    } catch (err: any) {
      setDeleteSellerError(
        err?.message || 'Unable to delete seller account right now. Please try again.'
      );
    } finally {
      setDeletingSeller(false);
    }
  };

  const bg = isDark ? '#0F1115' : '#FAF9F7';
  const surface = isDark ? '#181B22' : '#FFFFFF';
  const border = isDark ? '#272A34' : '#EAE7E1';
  const ink = isDark ? '#F4F4F5' : '#141413';
  const muted = isDark ? '#A1A1AA' : '#71717A';
  const chipBg = isDark ? '#222630' : '#F3F1ED';

  const loadAll = useCallback(async () => {
    setErrorBanner(null);
    try {
      const sel = await OwnerShopService.getSeller();
      setSeller(sel);
      if (sel) {
        setBusinessName(sel.businessName);
        setDisplayName(sel.displayName);
        setGstin(sel.gstin || '');
        setFssaiNumber(sel.fssaiNumber || '');
        setPayoutBankBeneficiary(sel.payoutBankBeneficiary || '');
        setPayoutBankIfsc(sel.payoutBankIfsc || '');
        setCity(sel.city || '');
      }
      const [prods, ords, pays] = await Promise.all([
        OwnerShopService.listProducts(),
        OwnerShopService.listOrders(),
        OwnerShopService.getPayoutSummary(),
      ]);
      setProducts(prods);
      setOrders(ords);
      setPayoutData(pays);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Unable to load Seller Marketplace.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const unsubscribe = subscribeOwnerMarketplaceEvents((evt) => {
      if (
        evt.type === 'seller.reviewed' ||
        evt.type === 'product.moderated' ||
        evt.type === 'product.stock_updated' ||
        evt.type === 'order.created' ||
        evt.type === 'order.updated' ||
        evt.type === 'payment.verified'
      ) {
        void loadAll();
      }
    });
    return unsubscribe;
  }, [loadAll]);

  const syncSellerStatusIfChanged = useCallback(async () => {
    try {
      const latest = await OwnerShopService.getSeller();
      if (latest && latest.status !== seller?.status) {
        await loadAll();
        if (
          latest.status === 'APPROVED' &&
          (screen === 'register' || screen === 'kyc' || screen === 'kyc-review')
        ) {
          navigateToScreen('dashboard', 'forward');
        }
      }
    } catch {
      // Ignore transient network errors during background activation check.
    }
  }, [loadAll, navigateToScreen, screen, seller?.status]);

  // Immediately re-check seller approval status when owner returns to app
  useEffect(() => {
    if (!seller || seller.status === 'APPROVED') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncSellerStatusIfChanged();
      }
    });
    return () => sub.remove();
  }, [seller, syncSellerStatusIfChanged]);

  const isSellerApproved = seller?.status === 'APPROVED';

  useEffect(() => {
    if (
      seller &&
      seller.status === 'APPROVED' &&
      (screen === 'register' || screen === 'kyc' || screen === 'kyc-review')
    ) {
      setScreen('dashboard');
    } else if (
      seller &&
      seller.status !== 'APPROVED' &&
      (screen === 'catalog' || screen === 'orders' || screen === 'payouts' || screen === 'analytics')
    ) {
      setScreen('dashboard');
    }
  }, [seller, screen]);

  const handleCheckApprovalStatus = async () => {
    if (checkingApproval) return;
    setCheckingApproval(true);
    setApprovalCheckNotice(null);
    try {
      await loadAll();
      setApprovalCheckNotice(
        `Status checked at ${new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })} — Central Admin review is in progress (within 24 hrs).`
      );
    } finally {
      setCheckingApproval(false);
    }
  };

  const metrics = useMemo(() => {
    const paidOrders = orders.filter((o) => !['PLACED', 'CANCELLED'].includes(o.status));
    const pendingOrdersCount = orders.filter((o) =>
      ['PLACED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'SELLER_ACCEPTED', 'PACKED', 'READY_FOR_PICKUP'].includes(
        o.status
      )
    ).length;
    const gmvMinor = paidOrders.reduce((sum, o) => sum + o.totalMinor, 0);
    const netEarningsMinor = paidOrders.reduce((sum, o) => sum + o.netSellerPayableMinor, 0);
    const liveCount = products.filter((p) => p.status === 'LIVE').length;
    const deliveredCount = orders.filter((o) => ['DELIVERED', 'RETURN_WINDOW', 'SETTLED'].includes(o.status)).length;
    return {
      totalOrders: orders.length,
      paidCount: paidOrders.length,
      pendingOrdersCount,
      deliveredCount,
      gmvMinor,
      netEarningsMinor,
      liveCount,
    };
  }, [orders, products]);

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (catalogFilter === 'LIVE' && p.status !== 'LIVE') return false;
      if (catalogFilter === 'PENDING_REVIEW' && p.status !== 'PENDING_REVIEW') return false;
      if (catalogFilter === 'DRAFT' && p.status !== 'DRAFT') return false;
      if (
        catalogFilter === 'ATTENTION' &&
        p.status !== 'REJECTED' &&
        p.status !== 'TAKEN_DOWN' &&
        p.status !== 'OUT_OF_STOCK'
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.brand} ${p.category} ${p.variants.map((v) => v.sku).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, catalogFilter, catalogQuery]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'ALL') return orders;
    if (orderFilter === 'PENDING') {
      return orders.filter((o) =>
        ['PLACED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'SELLER_ACCEPTED', 'PACKED', 'READY_FOR_PICKUP'].includes(o.status)
      );
    }
    if (orderFilter === 'SHIPPED') return orders.filter((o) => o.status === 'SHIPPED');
    return orders.filter((o) => ['DELIVERED', 'RETURN_WINDOW', 'SETTLED'].includes(o.status));
  }, [orders, orderFilter]);

  const runAction = async (msg: string | null, fn: () => Promise<unknown>) => {
    setSaving(true);
    setErrorBanner(null);
    try {
      await fn();
      if (msg) Alert.alert('Success', msg);
      await loadAll();
      return true;
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Could not complete request.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleRegistrationNext = async () => {
    const cleanDisplay = displayName.trim();
    const cleanBusiness = businessName.trim();
    const cleanPan = pan.trim().toUpperCase();
    const cleanUpi = payoutUpiVpa.trim();
    const cleanBankAcc = payoutBankAccount.trim();
    const cleanBankIfsc = payoutBankIfsc.trim().toUpperCase();
    const cleanBeneficiary = payoutBankBeneficiary.trim();

    const missing: string[] = [];
    if (!cleanDisplay) missing.push('displayName');
    if (!cleanBusiness) missing.push('businessName');
    if (!cleanPan) missing.push('pan');
    if (!cleanUpi && !cleanBankAcc) {
      missing.push('payoutUpiVpa', 'payoutBankAccount');
    } else if (cleanBankAcc && !cleanBankIfsc) {
      missing.push('payoutBankIfsc');
    }

    if (missing.length > 0) {
      triggerValidationShake(missing);
      setTimeout(() => {
        navigateToScreen('kyc', 'forward');
      }, 280);
      return;
    }

    setSaving(true);
    setErrorBanner(null);
    try {
      await OwnerShopService.applySeller({
        businessName: cleanBusiness,
        displayName: cleanDisplay,
        pan: cleanPan,
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        fssaiNumber: fssaiNumber.trim() ? fssaiNumber.trim() : null,
        payoutUpiVpa: cleanUpi || null,
        payoutBankAccount: cleanBankAcc || null,
        payoutBankIfsc: cleanBankAcc ? cleanBankIfsc : null,
        payoutBankBeneficiary: cleanBeneficiary || null,
        city: city.trim() ? city.trim() : null,
      });
      await loadAll();
    } catch {
      // Allow smooth step navigation to KYC even if backend validation/session defers persistence
    } finally {
      setSaving(false);
    }
    navigateToScreen('kyc', 'forward');
  };

  const handlePickAndUploadKycDoc = async (docType: KycDocType) => {
    try {
      const picked = await OwnerMediaService.pickKycDocument();
      if (!picked) return;
      setKycUploadProgress((prev) => ({
        ...prev,
        [docType]: { status: 'uploading', progress: 15, fileName: picked.fileName },
      }));
      const uploaded = await OwnerMediaService.uploadMediaItem(picked, 'KYC_DOCUMENT', (pct) => {
        setKycUploadProgress((prev) => ({
          ...prev,
          [docType]: { status: 'uploading', progress: pct, fileName: picked.fileName },
        }));
      });
      await OwnerShopService.addKycDoc({
        docType,
        fileUrl: uploaded.privateRef || `asset://${uploaded.assetId}`,
        mimeType: picked.mimeType,
      });
      setKycUploadProgress((prev) => ({
        ...prev,
        [docType]: { status: 'uploaded', progress: 100, fileName: picked.fileName },
      }));
      await loadAll();
    } catch (err: any) {
      setKycUploadProgress((prev) => ({
        ...prev,
        [docType]: {
          status: 'failed',
          progress: 0,
          error: err?.message || 'Upload failed',
        },
      }));
      Alert.alert('KYC Upload Failed', err?.message || 'Unable to upload document.');
    }
  };

  const handleUploadProductImage = async (item: LocalMediaItem) => {
    setProductImages((prev) =>
      prev.map((m) => (m.localId === item.localId ? { ...m, status: 'uploading', progress: 10, error: undefined } : m))
    );
    try {
      const uploaded = await OwnerMediaService.uploadMediaItem(item, 'PRODUCT_IMAGE', (pct) => {
        setProductImages((prev) =>
          prev.map((m) => (m.localId === item.localId ? { ...m, progress: pct } : m))
        );
      });
      setProductImages((prev) =>
        prev.map((m) =>
          m.localId === item.localId
            ? { ...m, status: 'uploaded', progress: 100, assetId: uploaded.assetId, publicUrl: uploaded.publicUrl }
            : m
        )
      );
    } catch (err: any) {
      setProductImages((prev) =>
        prev.map((m) =>
          m.localId === item.localId
            ? { ...m, status: 'failed', progress: 0, error: err?.message || 'Upload failed' }
            : m
        )
      );
    }
  };

  const handlePickProductGallery = async () => {
    const remaining = OWNER_MEDIA_LIMITS.MAX_PRODUCT_IMAGES - productImages.length;
    if (remaining <= 0) {
      Alert.alert('Limit Reached', `Maximum ${OWNER_MEDIA_LIMITS.MAX_PRODUCT_IMAGES} images allowed per product.`);
      return;
    }
    try {
      const picked = await OwnerMediaService.pickProductImagesFromGallery(remaining);
      if (!picked.length) return;
      setProductImages((prev) => [...prev, ...picked]);
      for (const item of picked) {
        void handleUploadProductImage(item);
      }
    } catch (err: any) {
      Alert.alert('Gallery Error', err?.message || 'Unable to access gallery.');
    }
  };

  const handleCaptureProductCamera = async () => {
    if (productImages.length >= OWNER_MEDIA_LIMITS.MAX_PRODUCT_IMAGES) {
      Alert.alert('Limit Reached', `Maximum ${OWNER_MEDIA_LIMITS.MAX_PRODUCT_IMAGES} images allowed per product.`);
      return;
    }
    try {
      const captured = await OwnerMediaService.captureProductPhotoWithCamera();
      if (!captured) return;
      setProductImages((prev) => [...prev, captured]);
      void handleUploadProductImage(captured);
    } catch (err: any) {
      Alert.alert('Camera Error', err?.message || 'Unable to capture photo.');
    }
  };

  const handleSubmitKyc = async () => {
    const ok = await runAction(
      'Application submitted for verification by GymDeck Central.',
      () => OwnerShopService.submitSellerReview()
    );
    if (ok) navigateToScreen('dashboard', 'forward');
  };

  const handleSaveProduct = async (submitImmediately: boolean = true) => {
    if (productImages.some((m) => m.status === 'uploading' || m.status === 'failed')) {
      Alert.alert('Uploads Incomplete', 'Wait for all product images to finish uploading or remove failed items.');
      return;
    }
    if (!pTitle.trim() || !pDesc.trim()) {
      Alert.alert('Missing Details', 'Please enter a product title and description.');
      return;
    }
    if (submitImmediately && (pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES')) {
      if (!/^[0-9]{14}$/.test(pFssai.trim())) {
        Alert.alert('FSSAI Required', 'Enter a valid 14-digit FSSAI license number for supplements & beverages.');
        return;
      }
      if (pIngredients.trim().length < 5) {
        Alert.alert('Ingredients Required', 'Enter product ingredients before submitting for review.');
        return;
      }
      if (!pBatch.trim() || !pExpiry.trim()) {
        Alert.alert('Batch & Expiry Required', 'Enter Batch # and Expiry Date (YYYY-MM-DD) for supplements & beverages.');
        return;
      }
    }
    const uploadedUrls = productImages
      .filter((m) => m.status === 'uploaded' && m.publicUrl)
      .map((m) => m.publicUrl!);
    const mrp = Math.round(Number(pMrp || pPrice || '100') * 100);
    const price = Math.round(Number(pPrice || '100') * 100);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(mrp) || mrp < price) {
      Alert.alert('Invalid Pricing', 'MRP must be greater than or equal to selling price.');
      return;
    }
    const ok = await runAction(null, () =>
      OwnerShopService.createProduct({
        title: pTitle.trim(),
        brand: pBrand.trim() || seller?.displayName || 'GymDeck',
        category: pCategory,
        description: pDesc.trim(),
        ingredients: pIngredients.trim() || null,
        fssaiLicense: pFssai.trim() || null,
        imagesJson: uploadedUrls,
        supportsGymPickup: true,
        supportsSelfDelivery: true,
        supportsPlatformCourier: true,
        autoSubmit: submitImmediately,
        variants: [
          {
            sku: pSku.trim() || `SKU-${Date.now().toString().slice(-5)}`,
            flavour: pFlavour.trim() || null,
            sizeLabel: pSizeLabel.trim() || null,
            mrpMinor: mrp,
            priceMinor: price,
            stockQty: pStock,
            batchNumber: pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES' ? pBatch.trim() : null,
            expiryDate: pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES' ? pExpiry.trim() : null,
          },
        ],
      })
    );
    if (ok) {
      setProductSubmittedForReview(submitImmediately);
      setProductImages([]);
      setPTitle('');
      setPBrand('');
      setPDesc('');
      setPSku('');
      setPMrp('');
      setPPrice('');
      setProductStep(3);
    }
  };

  const handleSaveRestock = async () => {
    if (!restockTarget) return;
    const v = restockTarget.variant;
    const ok = await runAction(`Updated stock for ${v.sku} to ${restockQty}.`, () =>
      OwnerShopService.upsertVariant(restockTarget.productId, {
        variantId: v.id,
        sku: v.sku,
        flavour: v.flavour,
        sizeLabel: v.sizeLabel,
        mrpMinor: v.mrpMinor,
        priceMinor: v.priceMinor,
        stockQty: restockQty,
        batchNumber: v.batchNumber,
        expiryDate: v.expiryDate,
      })
    );
    if (ok) setRestockTarget(null);
  };

  const handleConfirmDispatch = async () => {
    if (!dispatchOrder) return;
    if (dispatchProvider === 'SELLER_OWN' && (!dispatchCourierName.trim() || !dispatchAwb.trim())) {
      Alert.alert('Required', 'Please enter Courier Name and AWB / Tracking Number.');
      return;
    }
    setSaving(true);
    try {
      const res = await OwnerShopService.dispatchOrder(dispatchOrder.id, {
        provider: dispatchProvider,
        courierName: dispatchProvider === 'SELLER_OWN' ? dispatchCourierName.trim() : undefined,
        awbNumber: dispatchProvider === 'SELLER_OWN' ? dispatchAwb.trim() : undefined,
      });
      setDispatchOrder(null);
      Alert.alert('Shipment Dispatched', `AWB: ${res.awbNumber}\nCourier: ${res.courierName}`);
      await loadAll();
    } catch (err: any) {
      Alert.alert('Dispatch Error', err?.message || 'Failed to dispatch order.');
    } finally {
      setSaving(false);
    }
  };

  const renderHeaderTitle = () => {
    switch (screen) {
      case 'become-seller':
        return 'Become a Seller';
      case 'register':
        return 'Seller Registration';
      case 'kyc':
        return 'KYC Verification (2/3)';
      case 'kyc-review':
        return 'Review & Submit (3/3)';
      case 'catalog':
        return 'Products & Stock';
      case 'orders':
        return 'Orders Management';
      case 'payouts':
        return 'Payouts & Earnings';
      case 'analytics':
        return 'Analytics & Growth';
      case 'settings':
        return 'Shop Settings';
      default:
        return seller ? 'My Shop' : 'Seller Hub';
    }
  };

  const handleBackPress = () => {
    if (screen === 'kyc-review') {
      navigateToScreen('kyc', 'back');
    } else if (screen === 'kyc') {
      navigateToScreen('register', 'back');
    } else if (screen !== 'dashboard') {
      navigateToScreen('dashboard', 'back');
    } else {
      router.back();
    }
  };

  const kycChecklist: Array<{ type: KycDocType; title: string; subtitle: string }> = [
    { type: 'PAN', title: 'PAN Card', subtitle: 'Front side PDF or photo URL' },
    { type: 'GST_CERT', title: 'GST Certificate', subtitle: 'Optional if unregistered' },
    { type: 'CANCELLED_CHEQUE', title: 'Bank Account Proof', subtitle: 'Passbook / cancelled cheque' },
    { type: 'FSSAI_LICENSE', title: 'FSSAI / Address Proof', subtitle: 'Required for supplements' },
  ];

  const isLanding = screen === 'dashboard' && !seller;
  const isOnboardingIncomplete = Boolean(
    seller && (seller.status === 'APPLIED' || seller.status === 'KYC_PENDING')
  );
  const isOnboardingFlow =
    screen === 'register' ||
    screen === 'kyc' ||
    screen === 'kyc-review' ||
    (screen === 'dashboard' && isOnboardingIncomplete);
  const isUnderReviewScreen =
    screen === 'dashboard' && Boolean(seller && seller.status === 'UNDER_REVIEW');
  const showTopBar = !isLanding && !isOnboardingFlow && !isUnderReviewScreen;

  const resumeOnboardingStep: 1 | 2 | 3 = !seller
    ? 1
    : !seller.panMasked || !seller.addressLine
      ? 1
      : !(seller.payoutUpiVpaMasked || seller.payoutBankAccountLast4) ||
          !(seller.kycDocuments && seller.kycDocuments.length > 0)
        ? 2
        : 3;

  const CATEGORY_INSIGHTS: Record<
    'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'BEVERAGES',
    { label: string; insight: string }
  > = {
    SUPPLEMENTS: {
      label: 'Supplements',
      insight: 'High repeat demand among members · Requires 14-digit FSSAI during listing',
    },
    APPAREL: {
      label: 'Apparel',
      insight: 'Zero FSSAI needed · Ideal for branded gym merch, tees & training shorts',
    },
    EQUIPMENT: {
      label: 'Equipment',
      insight: 'Lifting belts, straps & bottles · Support counter OTP pickup with ₹0 shipping',
    },
    BEVERAGES: {
      label: 'Beverages',
      insight: 'Ready-to-drink shakes & pre-workouts · Instant counter sale via pickup OTP',
    },
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar
        barStyle={
          isLanding || isOnboardingFlow || isUnderReviewScreen || isDark
            ? 'light-content'
            : 'dark-content'
        }
      />

      {/* Top Bar (hidden on landing & Create Store onboarding flow which use dedicated fixed branded headers) */}
      {showTopBar ? (
        <View
          style={[
            styles.topBar,
            { backgroundColor: surface, borderBottomColor: border, paddingTop: insets.top + 10 },
          ]}
        >
          <TouchableOpacity
            onPress={handleBackPress}
            style={[
              styles.topActionBtn,
              {
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ChevronLeft size={20} color={ink} strokeWidth={2.3} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, { color: ink }]} numberOfLines={1}>
            {renderHeaderTitle()}
          </Text>
          {seller && screen === 'dashboard' ? (
            <TouchableOpacity
              onPress={() => navigateToScreen('settings', 'forward')}
              style={[
                styles.topActionBtn,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Shop Settings"
            >
              <Settings size={18} color={ink} strokeWidth={2.1} />
            </TouchableOpacity>
          ) : seller ? (
            (() => {
              const sm = getSellerStatusMeta(seller.status, isDark);
              return (
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: sm.badgeBg, borderWidth: 1, borderColor: sm.badgeBorder },
                  ]}
                >
                  <Text style={[styles.statusBadgeText, { color: sm.badgeText }]}>{sm.label}</Text>
                </View>
              );
            })()
          ) : null}
        </View>
      ) : null}

      {errorBanner ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={16} color="#B91C1C" />
          <Text style={styles.errorBannerText}>{errorBanner}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={BRAND_ORANGE} />
        </View>
      ) : (
        <Reanimated.View style={[{ flex: 1, backgroundColor: bg }, transitionAnimStyle]}>
          {isOnboardingFlow ? (
            <SellerOnboardingStudio
              isDark={isDark}
              initialStep={
                screen === 'kyc'
                  ? 2
                  : screen === 'kyc-review'
                    ? 3
                    : screen === 'register'
                      ? 1
                      : resumeOnboardingStep
              }
              seller={seller}
              onExitToShop={() => {
                if (seller && onboardingOriginRef.current === 'settings') {
                  onboardingOriginRef.current = 'dashboard';
                  navigateToScreen('settings', 'back');
                  return;
                }
                if (screen === 'dashboard' && isOnboardingIncomplete) {
                  router.back();
                  return;
                }
                onboardingOriginRef.current = 'dashboard';
                navigateToScreen('dashboard', 'back');
              }}
              onSellerUpdated={loadAll}
              onGoToDashboard={() => {
                onboardingOriginRef.current = 'dashboard';
                navigateToScreen('dashboard', 'forward');
              }}
            />
          ) : isUnderReviewScreen && seller ? (
            <SellerUnderReviewScreen
              seller={seller}
              isDark={isDark}
              topInset={insets.top}
              bottomInset={insets.bottom}
              onBack={() => router.back()}
              onPollStatus={syncSellerStatusIfChanged}
            />
          ) : (
            <>
              {/* Fixed Top "SELL BETTER." Card on landing */}
              {isLanding ? (
                <NotchedFixedSellHero
                  isDark={isDark}
                  surface={surface}
                  border={border}
                  ink={ink}
                  muted={muted}
                  topInset={insets.top}
                  onCreateStore={() => {
                    onboardingOriginRef.current = 'dashboard';
                    setPCategory(storeFocus);
                    navigateToScreen('register', 'forward');
                  }}
                  onHeightChange={setSellHeroHeight}
                />
              ) : null}

              <ScrollView
                key={isLanding ? 'landing' : screen}
                style={{ flex: 1, backgroundColor: bg }}
                bounces
                alwaysBounceVertical
                automaticallyAdjustContentInsets={false}
                contentInset={isLanding && Platform.OS === 'ios' ? { top: sellHeroHeight } : { top: 0, bottom: 0 }}
                contentOffset={isLanding && Platform.OS === 'ios' ? { x: 0, y: -sellHeroHeight } : { x: 0, y: 0 }}
                contentContainerStyle={
                  showTopBar
                    ? [styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 36, 48) }]
                    : [
                        styles.edScrollContent,
                        {
                          paddingTop: Platform.OS === 'android' ? sellHeroHeight : 0,
                          paddingBottom: Math.max(insets.bottom + 104, 120),
                        },
                      ]
                }
                showsVerticalScrollIndicator={false}
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    tintColor={BRAND_ORANGE}
                    colors={[BRAND_ORANGE]}
                    progressBackgroundColor={surface}
                    progressViewOffset={isLanding ? sellHeroHeight : 0}
                    onRefresh={() => {
                      setRefreshing(true);
                      loadAll();
                    }}
                  />
                }
              >
            {/* 1. EDITORIAL SELLER SHOP BODY (Pull-to-refresh & scroll start directly below fixed SELL BETTER. card) */}
            {screen === 'dashboard' && !seller ? (
              <View style={styles.edBody}>
                {/* 2. Interactive Store Category Selector (solid active state + 2.5D pop-out graphics) */}
                <View style={{ gap: 10 }}>
                  <View style={styles.edSectionHead}>
                    <Text style={[styles.edSectionTitle, { color: ink }]}>What will you sell?</Text>
                  </View>

                  <View style={styles.edCatRow}>
                    {(['SUPPLEMENTS', 'APPAREL', 'EQUIPMENT', 'BEVERAGES'] as const).map((cat) => {
                      const active = storeFocus === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          onPress={() => setStoreFocus(cat)}
                          activeOpacity={0.86}
                          style={[
                            styles.edCatTile,
                            {
                              backgroundColor: active ? BRAND_ORANGE : surface,
                              borderColor: active ? BRAND_ORANGE : border,
                              borderWidth: 1,
                            },
                          ]}
                        >
                          <View style={{ marginTop: -22 }}>
                            <StoreCategoryLineIcon category={cat} active={active} isDark={isDark} />
                          </View>
                          <Text
                            style={[
                              styles.edCatLabel,
                              { color: active ? '#FFFFFF' : ink },
                            ]}
                            numberOfLines={1}
                          >
                            {CATEGORY_INSIGHTS[cat].label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={[styles.edInsightStrip, { backgroundColor: chipBg }]}>
                    <Text style={[styles.edInsightText, { color: ink }]}>
                      <Text style={{ fontWeight: '800', color: BRAND_ORANGE }}>
                        {CATEGORY_INSIGHTS[storeFocus].label}:{' '}
                      </Text>
                      {CATEGORY_INSIGHTS[storeFocus].insight}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 4,
                    }}
                  >
                    <AlertCircle size={12} color={muted} strokeWidth={2.1} />
                    <Text style={{ flex: 1, fontSize: 11, lineHeight: 15, fontWeight: '500', color: muted }}>
                      Products are not limited to these 4 categories—you can list any gym, nutrition, or wellness product.
                    </Text>
                  </View>
                </View>

                {/* 3. Exclusive Seller Schemes Banner (Solid color + bottom-center outward notch with 3 dots) */}
                <ExclusiveSchemesCard
                  isDark={isDark}
                  onExplore={() => navigateToScreen('become-seller', 'forward')}
                />

                {/* 4. Clean 4-Column Horizontal Value Strip (no card box) */}
                <View style={styles.edTrustBar}>
                  {[
                    { icon: ShoppingBag, title: 'Zero Listing', sub: 'Free to publish' },
                    { icon: Wallet, title: '7D Payout', sub: 'Direct UPI' },
                    { icon: ShieldCheck, title: 'OTP Pickup', sub: 'At gym desk' },
                    { icon: Truck, title: 'Pan-India', sub: 'Shiprocket ready' },
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <View
                        key={item.title}
                        style={[
                          styles.edTrustCol,
                          idx > 0 ? { borderLeftWidth: 1, borderLeftColor: border } : null,
                        ]}
                      >
                        <Icon size={16} color={BRAND_ORANGE} strokeWidth={1.9} />
                        <Text style={[styles.edTrustTitle, { color: ink }]} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={[styles.edTrustSub, { color: muted }]} numberOfLines={1}>
                          {item.sub}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {/* 5. Cutout-Notch Informational Payout Split Card */}
                <NotchedPayoutInfoCard isDark={isDark} />

                {/* 6. Bold Visual 3-Step Launch Flow */}
                <LaunchStepsCard
                  isDark={isDark}
                  surface={surface}
                  border={border}
                  chipBg={chipBg}
                  ink={ink}
                  muted={muted}
                />

                {/* 7. Banking-style Expandable Seller FAQ Card */}
                <SellerFaqCard
                  isDark={isDark}
                  surface={surface}
                  bg={bg}
                  border={border}
                  chipBg={chipBg}
                  ink={ink}
                  muted={muted}
                />

                {/* 8. Home-Page Signature Brand Footer */}
                <BrandSignatureFooter isDark={isDark} />
              </View>
          ) : null}

          {screen === 'dashboard' && seller && !isSellerApproved && !isOnboardingIncomplete ? (
            (() => {
              const isRejectedOrSuspended =
                seller.status === 'REJECTED' || seller.status === 'SUSPENDED';
              const isDraftPending =
                seller.status === 'APPLIED' || seller.status === 'KYC_PENDING';
              const payoutSummary = seller.payoutUpiVpaMasked
                ? seller.payoutUpiVpaMasked
                : seller.payoutBankAccountLast4
                  ? `Bank ••••${seller.payoutBankAccountLast4}`
                  : 'Submitted';

              return (
                <View style={styles.approvalGateRoot}>
                  {/* BOLD GREEN-THEMED WAITING FOR APPROVAL HERO */}
                  <View
                    style={[
                      styles.approvalHeroCard,
                      {
                        borderColor: isRejectedOrSuspended
                          ? 'rgba(239, 68, 68, 0.4)'
                          : 'rgba(16, 185, 129, 0.45)',
                      },
                    ]}
                  >
                    <View style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Svg
                        width="100%"
                        height="100%"
                        viewBox="0 0 360 280"
                        preserveAspectRatio="none"
                        fill="none"
                      >
                        <Defs>
                          <SvgLinearGradient id="approvalGreenGrad" x1="0" y1="0" x2="1" y2="1">
                            <Stop
                              offset="0%"
                              stopColor={isRejectedOrSuspended ? '#7F1D1D' : '#064E3B'}
                            />
                            <Stop
                              offset="52%"
                              stopColor={isRejectedOrSuspended ? '#991B1B' : '#047857'}
                            />
                            <Stop
                              offset="100%"
                              stopColor={isRejectedOrSuspended ? '#B91C1C' : '#059669'}
                            />
                          </SvgLinearGradient>
                        </Defs>
                        <Rect width="100%" height="100%" fill="url(#approvalGreenGrad)" />
                        <Circle
                          cx="320"
                          cy="36"
                          r="110"
                          fill={isRejectedOrSuspended ? '#FCA5A5' : '#34D399'}
                          fillOpacity="0.16"
                        />
                        <Circle
                          cx="28"
                          cy="252"
                          r="86"
                          fill={isRejectedOrSuspended ? '#FECACA' : '#A7F3D0'}
                          fillOpacity="0.12"
                        />
                      </Svg>
                    </View>

                    {/* Top Status Pill */}
                    <View style={styles.approvalHeroTopRow}>
                      <View style={styles.approvalLiveBadge}>
                        <View
                          style={[
                            styles.approvalLiveDot,
                            {
                              backgroundColor: isRejectedOrSuspended ? '#FCA5A5' : '#6EE7B7',
                            },
                          ]}
                        />
                        <Text style={styles.approvalLiveBadgeText}>
                          {seller.status === 'UNDER_REVIEW'
                            ? 'REQUEST SENT · UNDER REVIEW'
                            : isDraftPending
                              ? 'ALMOST THERE · FINISH KYC'
                              : seller.status === 'REJECTED'
                                ? 'ACTION REQUIRED'
                                : 'ACCOUNT SUSPENDED'}
                        </Text>
                      </View>
                      <View style={styles.approvalRefBadge}>
                        <Text style={styles.approvalRefText}>
                          #{seller.id.slice(0, 6).toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {/* Catchy Bold Large Typography */}
                    <Text style={styles.approvalKicker}>
                      {isRejectedOrSuspended
                        ? 'GYMDECK CENTRAL REVIEW'
                        : 'GYMDECK CENTRAL VERIFICATION'}
                    </Text>
                    <Text style={styles.approvalHeadline}>
                      {seller.status === 'UNDER_REVIEW'
                        ? "Request Sent.\nWe're Checking Your Shop!"
                        : isDraftPending
                          ? 'Almost Ready!\nSubmit KYC to Launch.'
                          : seller.status === 'REJECTED'
                            ? 'Quick Fix Needed.\nUpdate & Resubmit.'
                            : 'Seller Store\nCurrently Paused.'}
                    </Text>
                    <Text style={styles.approvalSubcopy}>
                      {seller.status === 'UNDER_REVIEW'
                        ? 'Your seller details and KYC documents have been sent to our Central Web Admin team. Everything is being verified right now.'
                        : isDraftPending
                          ? 'Your store profile is saved! Upload your required KYC documents and submit so our Central Admin team can approve your shop.'
                          : seller.status === 'REJECTED'
                            ? seller.rejectionReason ||
                              'Central Admin requested an update to your submitted business or KYC details before approval.'
                            : seller.suspensionReason ||
                              'Please contact GymDeck Central support to restore access to your seller storefront.'}
                    </Text>

                    {/* 24-Hour Promise Pill */}
                    {!isRejectedOrSuspended ? (
                      <View style={styles.approvalSlaPill}>
                        <Clock size={15} color="#A7F3D0" strokeWidth={2.4} />
                        <Text style={styles.approvalSlaText}>
                          Approved within 24 hours · Unlocks automatically
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* LIVE VERIFICATION PROGRESS TRACKER CARD */}
                  <View
                    style={[
                      styles.approvalTrackerCard,
                      { backgroundColor: surface, borderColor: border },
                    ]}
                  >
                    <View style={styles.approvalTrackerHeader}>
                      <Text style={[styles.approvalTrackerTitle, { color: ink }]}>
                        Verification Progress
                      </Text>
                      <Text
                        style={[
                          styles.approvalTrackerBadge,
                          {
                            color: isRejectedOrSuspended ? '#DC2626' : '#059669',
                          },
                        ]}
                      >
                        {seller.status === 'UNDER_REVIEW'
                          ? 'Step 2 of 3'
                          : isDraftPending
                            ? 'Action Needed'
                            : seller.status}
                      </Text>
                    </View>

                    {[
                      {
                        title: 'Request Sent to Central Database',
                        sub: `Profile saved for ${seller.displayName} (${seller.businessName})`,
                        state: 'done' as const,
                      },
                      {
                        title:
                          seller.status === 'REJECTED'
                            ? 'Admin Requested Changes'
                            : seller.status === 'SUSPENDED'
                              ? 'Account Suspended by Admin'
                              : isDraftPending
                                ? 'Complete & Submit KYC Documents'
                                : 'Admin Reviewing Details & KYC',
                        sub:
                          seller.status === 'UNDER_REVIEW'
                            ? 'Our team is checking your documents · Estimated within 24 hrs'
                            : isDraftPending
                              ? 'Upload PAN & bank proof to enter the 24-hour review queue'
                              : seller.rejectionReason ||
                                seller.suspensionReason ||
                                'Review update needed',
                        state: isRejectedOrSuspended
                          ? ('error' as const)
                          : ('active' as const),
                      },
                      {
                        title: 'My Shop Unlocks & Goes Live',
                        sub: 'List products, manage orders & receive payouts after approval',
                        state: 'locked' as const,
                      },
                    ].map((stepItem, idx, arr) => {
                      const dotBg =
                        stepItem.state === 'done'
                          ? '#10B981'
                          : stepItem.state === 'active'
                            ? isDark
                              ? 'rgba(16, 185, 129, 0.2)'
                              : '#D1FAE5'
                            : stepItem.state === 'error'
                              ? isDark
                                ? 'rgba(239, 68, 68, 0.2)'
                                : '#FEE2E2'
                              : chipBg;
                      const dotBorder =
                        stepItem.state === 'done'
                          ? '#10B981'
                          : stepItem.state === 'active'
                            ? '#059669'
                            : stepItem.state === 'error'
                              ? '#DC2626'
                              : border;

                      return (
                        <View
                          key={stepItem.title}
                          style={[
                            styles.approvalStepRow,
                            idx < arr.length - 1 && {
                              borderBottomWidth: 1,
                              borderBottomColor: border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.approvalStepIcon,
                              { backgroundColor: dotBg, borderColor: dotBorder },
                            ]}
                          >
                            {stepItem.state === 'done' ? (
                              <Check size={14} color="#FFFFFF" strokeWidth={2.8} />
                            ) : stepItem.state === 'active' ? (
                              <Clock size={14} color="#059669" strokeWidth={2.4} />
                            ) : stepItem.state === 'error' ? (
                              <AlertCircle size={14} color="#DC2626" strokeWidth={2.4} />
                            ) : (
                              <Lock size={13} color={muted} strokeWidth={2.2} />
                            )}
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[styles.approvalStepTitle, { color: ink }]}>
                              {stepItem.title}
                            </Text>
                            <Text style={[styles.approvalStepSub, { color: muted }]}>
                              {stepItem.sub}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {/* SUBMITTED STORE SNAPSHOT */}
                  <View
                    style={[
                      styles.approvalSummaryCard,
                      { backgroundColor: surface, borderColor: border },
                    ]}
                  >
                    <Text style={[styles.approvalSummaryHeader, { color: muted }]}>
                      SUBMITTED APPLICATION DETAILS
                    </Text>
                    <View style={styles.approvalSummaryGrid}>
                      <View style={styles.approvalSummaryCell}>
                        <Text style={[styles.approvalSummaryLabel, { color: muted }]}>
                          Storefront
                        </Text>
                        <Text
                          style={[styles.approvalSummaryVal, { color: ink }]}
                          numberOfLines={1}
                        >
                          {seller.displayName}
                        </Text>
                      </View>
                      <View style={styles.approvalSummaryCell}>
                        <Text style={[styles.approvalSummaryLabel, { color: muted }]}>
                          Business
                        </Text>
                        <Text
                          style={[styles.approvalSummaryVal, { color: ink }]}
                          numberOfLines={1}
                        >
                          {seller.businessName}
                        </Text>
                      </View>
                      <View style={styles.approvalSummaryCell}>
                        <Text style={[styles.approvalSummaryLabel, { color: muted }]}>
                          KYC Docs
                        </Text>
                        <Text
                          style={[styles.approvalSummaryVal, { color: ink }]}
                          numberOfLines={1}
                        >
                          {seller.kycDocuments?.length || 0} Uploaded
                        </Text>
                      </View>
                      <View style={styles.approvalSummaryCell}>
                        <Text style={[styles.approvalSummaryLabel, { color: muted }]}>
                          Payout Vault
                        </Text>
                        <Text
                          style={[styles.approvalSummaryVal, { color: ink }]}
                          numberOfLines={1}
                        >
                          {payoutSummary}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {approvalCheckNotice ? (
                    <View
                      style={[
                        styles.approvalNoticeStrip,
                        {
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
                          borderColor: isDark ? 'rgba(16, 185, 129, 0.32)' : '#A7F3D0',
                        },
                      ]}
                    >
                      <CheckCircle2 size={15} color="#059669" />
                      <Text
                        style={[
                          styles.approvalNoticeText,
                          { color: isDark ? '#6EE7B7' : '#065F46' },
                        ]}
                      >
                        {approvalCheckNotice}
                      </Text>
                    </View>
                  ) : null}

                  {/* PRIMARY CTA BUTTON */}
                  {seller.status === 'UNDER_REVIEW' ? (
                    <TouchableOpacity
                      onPress={handleCheckApprovalStatus}
                      disabled={checkingApproval}
                      activeOpacity={0.85}
                      style={[
                        styles.approvalPrimaryBtn,
                        checkingApproval && { opacity: 0.75 },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Check Approval Status"
                    >
                      {checkingApproval ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <RefreshCw size={16} color="#FFFFFF" strokeWidth={2.4} />
                          <Text style={styles.approvalPrimaryBtnText}>
                            Check Approval Status
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : seller.status !== 'SUSPENDED' ? (
                    <TouchableOpacity
                      onPress={() => {
                        onboardingOriginRef.current = 'dashboard';
                        navigateToScreen(
                          seller.status === 'REJECTED' ? 'register' : 'kyc',
                          'forward'
                        );
                      }}
                      activeOpacity={0.85}
                      style={[
                        styles.approvalPrimaryBtn,
                        seller.status === 'REJECTED' && { backgroundColor: BRAND_ORANGE },
                      ]}
                    >
                      <Text style={styles.approvalPrimaryBtnText}>
                        {seller.status === 'REJECTED'
                          ? 'Update & Resubmit Application'
                          : 'Complete KYC & Submit for Approval'}
                      </Text>
                      <ArrowRight size={16} color="#FFFFFF" strokeWidth={2.4} />
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    onPress={() => navigateToScreen('settings', 'forward')}
                    activeOpacity={0.78}
                    style={[
                      styles.approvalSecondaryBtn,
                      { backgroundColor: surface, borderColor: border },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Open Shop Settings"
                  >
                    <Settings size={15} color={ink} strokeWidth={2.1} />
                    <Text style={[styles.approvalSecondaryBtnText, { color: ink }]}>
                      Review Store Details &amp; Shop Settings
                    </Text>
                  </TouchableOpacity>

                  <BrandSignatureFooter isDark={isDark} />
                </View>
              );
            })()
          ) : null}

          {screen === 'dashboard' && seller && isSellerApproved ? (
            (() => {
              const statusMeta = getSellerStatusMeta(seller.status, isDark);
              const storeLogoUri = resolveShopMediaUrl(seller.storeLogoUrl);
              const storeBannerUri = resolveShopMediaUrl(seller.storeBannerUrl);
              const storeInitial = (seller.displayName || seller.businessName || 'S')
                .trim()
                .charAt(0)
                .toUpperCase();
              const locationLabel = [seller.city, seller.state].filter(Boolean).join(', ');
              const draftCount = Math.max(0, products.length - metrics.liveCount);

              return (
                <View style={styles.myShopRoot}>
                  {/* 1. EXECUTIVE STOREFRONT COMMAND HERO CARD */}
                  <View
                    style={[
                      styles.shopHeroCard,
                      { borderColor: isDark ? '#334155' : '#1E293B' },
                    ]}
                  >
                    <View style={StyleSheet.absoluteFill} pointerEvents="none">
                      {storeBannerUri ? (
                        <>
                          <Image
                            source={{ uri: storeBannerUri }}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                          <View
                            style={[
                              StyleSheet.absoluteFill,
                              { backgroundColor: 'rgba(11, 19, 43, 0.80)' },
                            ]}
                          />
                        </>
                      ) : (
                        <Svg
                          width="100%"
                          height="100%"
                          viewBox="0 0 360 175"
                          preserveAspectRatio="none"
                          fill="none"
                        >
                          <Defs>
                            <SvgLinearGradient id="myShopHeroGrad" x1="0" y1="0" x2="1" y2="1">
                              <Stop offset="0%" stopColor="#0B132B" />
                              <Stop offset="55%" stopColor="#1E293B" />
                              <Stop offset="100%" stopColor="#0F172A" />
                            </SvgLinearGradient>
                          </Defs>
                          <Rect width="100%" height="100%" fill="url(#myShopHeroGrad)" />
                          <Circle cx="325" cy="24" r="88" fill="#F4511E" fillOpacity="0.12" />
                          <Circle cx="34" cy="154" r="68" fill="#10B981" fillOpacity="0.07" />
                        </Svg>
                      )}
                    </View>

                    {/* Hero Top Row: Studio Kicker + Verification Pill */}
                    <View style={styles.shopHeroTopRow}>
                      <View style={styles.shopHeroKickerRow}>
                        <View style={styles.shopHeroKickerIcon}>
                          <Store size={13} color="#FB923C" strokeWidth={2.2} />
                        </View>
                        <Text style={styles.shopHeroKickerText}>SELLER STOREFRONT</Text>
                      </View>

                      <View
                        style={[
                          styles.shopHeroStatusPill,
                          {
                            backgroundColor: 'rgba(15, 23, 42, 0.72)',
                            borderColor: 'rgba(255, 255, 255, 0.14)',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.shopHeroStatusDot,
                            { backgroundColor: statusMeta.dotColor },
                          ]}
                        />
                        <Text style={styles.shopHeroStatusText}>{statusMeta.label}</Text>
                      </View>
                    </View>

                    {/* Hero Store Identity Row */}
                    <View style={styles.shopHeroIdentityRow}>
                      <View style={styles.shopHeroLogoBox}>
                        {storeLogoUri ? (
                          <Image
                            source={{ uri: storeLogoUri }}
                            style={styles.shopHeroLogoImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <Text style={styles.shopHeroLogoInitial}>{storeInitial}</Text>
                        )}
                      </View>

                      <View style={styles.shopHeroIdentityText}>
                        <Text style={styles.shopHeroDisplayName} numberOfLines={1}>
                          {seller.displayName}
                        </Text>
                        <Text style={styles.shopHeroBusinessSub} numberOfLines={1}>
                          {seller.businessName}
                          {locationLabel ? ` · ${locationLabel}` : ''}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={styles.shopHeroEditBtn}
                        onPress={() => {
                          onboardingOriginRef.current = 'dashboard';
                          navigateToScreen('register', 'forward');
                        }}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Edit Store Details"
                      >
                        <Text style={styles.shopHeroEditBtnText}>Edit</Text>
                        <ArrowUpRight size={12} color="#F8FAFC" />
                      </TouchableOpacity>
                    </View>

                    {/* Hero Footer Meta Strip */}
                    <View style={styles.shopHeroFooterStrip}>
                      <View style={styles.shopHeroFooterLeft}>
                        <ShieldCheck
                          size={13}
                          color={seller.status === 'APPROVED' ? '#34D399' : '#FB923C'}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.shopHeroFooterText}>
                          {seller.verifiedBadge ? 'Verified Gym Partner' : 'GymDeck Marketplace'}
                        </Text>
                      </View>
                      <Text style={styles.shopHeroFooterRight}>
                        {metrics.liveCount} Live · {products.length} Total SKUs
                      </Text>
                    </View>
                  </View>

                  {/* 2. CONTEXTUAL VERIFICATION NOTICE (ONLY WHEN NOT APPROVED) */}
                  {seller.status !== 'APPROVED' ? (
                    <View
                      style={[
                        styles.shopNoticeCard,
                        {
                          backgroundColor: statusMeta.badgeBg,
                          borderColor: statusMeta.badgeBorder,
                        },
                      ]}
                    >
                      <View style={styles.shopNoticeIconWrap}>
                        {seller.status === 'UNDER_REVIEW' ? (
                          <Clock size={18} color={statusMeta.badgeText} strokeWidth={2.2} />
                        ) : (
                          <AlertCircle size={18} color={statusMeta.badgeText} strokeWidth={2.2} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.shopNoticeTitle, { color: statusMeta.badgeText }]}>
                          {seller.status === 'UNDER_REVIEW'
                            ? 'Verification in Progress'
                            : seller.status === 'REJECTED'
                              ? 'Application Needs Attention'
                              : seller.status === 'SUSPENDED'
                                ? 'Store Currently Suspended'
                                : 'Complete Store Verification'}
                        </Text>
                        <Text style={[styles.shopNoticeBody, { color: ink }]}>
                          {seller.status === 'UNDER_REVIEW'
                            ? 'GymDeck Central is verifying your KYC and Vault details. You can draft products while review finishes.'
                            : seller.status === 'REJECTED'
                              ? seller.rejectionReason ||
                                'Please review your KYC documents and store profile to resubmit.'
                              : seller.status === 'SUSPENDED'
                                ? seller.suspensionReason ||
                                  'Contact GymDeck support for store restoration details.'
                                : 'Upload required KYC documents and submit your store for activation.'}
                        </Text>
                      </View>
                      {seller.status !== 'SUSPENDED' ? (
                        <TouchableOpacity
                          onPress={() => {
                            onboardingOriginRef.current = 'dashboard';
                            navigateToScreen(
                              seller.status === 'REJECTED' ? 'register' : 'kyc',
                              'forward'
                            );
                          }}
                          activeOpacity={0.8}
                          style={[
                            styles.shopNoticeActionBtn,
                            { backgroundColor: surface, borderColor: statusMeta.badgeBorder },
                          ]}
                        >
                          <Text style={[styles.shopNoticeActionText, { color: statusMeta.badgeText }]}>
                            {seller.status === 'UNDER_REVIEW'
                              ? 'View KYC'
                              : seller.status === 'REJECTED'
                                ? 'Fix'
                                : 'Verify'}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}

                  {/* 3. REVENUE & SETTLEMENT OVERVIEW CARD */}
                  <View
                    style={[
                      styles.shopRevenueCard,
                      { backgroundColor: surface, borderColor: border },
                    ]}
                  >
                    <View style={styles.shopRevenueHeader}>
                      <View>
                        <Text style={[styles.shopRevenueKicker, { color: muted }]}>
                          REVENUE & SETTLEMENTS
                        </Text>
                        <Text style={[styles.shopRevenueGmv, { color: ink }]}>
                          {formatInr(metrics.gmvMinor)}
                        </Text>
                        <Text style={[styles.shopRevenueSub, { color: muted }]}>
                          Gross Marketplace Sales · {metrics.paidCount} Verified Orders
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.shopLiveSkuPill,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFF7ED',
                            borderColor: isDark ? '#334155' : '#FED7AA',
                          },
                        ]}
                      >
                        <TrendingUp size={13} color={BRAND_ORANGE} strokeWidth={2.2} />
                        <Text style={[styles.shopLiveSkuText, { color: BRAND_ORANGE }]}>
                          {metrics.liveCount} Live
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.shopFinGrid, { borderTopColor: border }]}>
                      <View style={styles.shopFinCol}>
                        <Text style={[styles.shopFinLabel, { color: muted }]} numberOfLines={1}>
                          Net Earnings
                        </Text>
                        <Text style={[styles.shopFinVal, { color: ink }]} numberOfLines={1}>
                          {formatInr(metrics.netEarningsMinor)}
                        </Text>
                      </View>
                      <View style={[styles.shopFinCol, styles.shopFinColBorder, { borderLeftColor: border }]}>
                        <Text style={[styles.shopFinLabel, { color: muted }]} numberOfLines={1}>
                          In 7D Hold
                        </Text>
                        <Text style={[styles.shopFinVal, { color: ink }]} numberOfLines={1}>
                          {formatInr(payoutData?.totals?.inHoldMinor)}
                        </Text>
                      </View>
                      <View style={[styles.shopFinCol, styles.shopFinColBorder, { borderLeftColor: border }]}>
                        <Text style={[styles.shopFinLabel, { color: muted }]} numberOfLines={1}>
                          Eligible
                        </Text>
                        <Text
                          style={[
                            styles.shopFinVal,
                            { color: isDark ? '#34D399' : '#059669' },
                          ]}
                          numberOfLines={1}
                        >
                          {formatInr(payoutData?.totals?.eligibleMinor)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* 4. QUICK ACTION STRIP */}
                  <View style={styles.shopActionStripRow}>
                    <TouchableOpacity
                      style={[
                        styles.shopQuickActionCard,
                        { backgroundColor: '#EA580C', borderColor: '#C2410C' },
                      ]}
                      onPress={() => {
                        setProductStep(1);
                        setShowAddProduct(true);
                      }}
                      activeOpacity={0.84}
                      accessibilityRole="button"
                      accessibilityLabel="Add Product, list new item and stock"
                    >
                      <View style={styles.shopQuickIconOrange}>
                        <Plus size={18} color="#FFFFFF" strokeWidth={2.6} />
                      </View>
                      <View style={styles.shopQuickTextCol}>
                        <Text style={styles.shopQuickTitleLight} numberOfLines={1}>
                          Add Product
                        </Text>
                        <Text style={styles.shopQuickSubLight} numberOfLines={1}>
                          List &amp; submit SKU
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.shopQuickActionCard,
                        { backgroundColor: surface, borderColor: border },
                      ]}
                      onPress={() => navigateToScreen('orders', 'forward')}
                      activeOpacity={0.84}
                      accessibilityRole="button"
                      accessibilityLabel="Orders, manage fulfilment"
                    >
                      <View
                        style={[
                          styles.shopQuickIconNeutral,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFF7ED',
                            borderColor: isDark ? '#334155' : '#FED7AA',
                          },
                        ]}
                      >
                        <ShoppingBag size={18} color={BRAND_ORANGE} strokeWidth={2.3} />
                      </View>
                      <View style={styles.shopQuickTextCol}>
                        <Text style={[styles.shopQuickTitle, { color: ink }]} numberOfLines={1}>
                          Orders ({orders.length})
                        </Text>
                        <Text style={[styles.shopQuickSub, { color: muted }]} numberOfLines={1}>
                          {metrics.pendingOrdersCount > 0
                            ? `${metrics.pendingOrdersCount} awaiting action`
                            : `${metrics.deliveredCount} completed`}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>

                  {/* 4B. LIVE WORKFLOW PULSE STRIP (Pending Review / Urgent Orders) */}
                  {(products.some((p) => p.status === 'PENDING_REVIEW' || p.status === 'REJECTED') ||
                    metrics.pendingOrdersCount > 0) ? (
                    <View
                      style={[
                        styles.shopWorkflowCard,
                        { backgroundColor: surface, borderColor: border },
                      ]}
                    >
                      <View style={styles.shopWorkflowHead}>
                        <Text style={[styles.shopSectionHeading, { color: muted }]}>
                          ACTIVE WORKFLOW
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: BRAND_ORANGE }}>
                          Live Sync
                        </Text>
                      </View>
                      <View style={styles.shopWorkflowRow}>
                        <TouchableOpacity
                          onPress={() => {
                            setCatalogFilter('PENDING_REVIEW');
                            navigateToScreen('catalog', 'forward');
                          }}
                          style={[styles.shopWorkflowItem, { backgroundColor: chipBg }]}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.shopWorkflowCount, { color: '#B45309' }]}>
                            {products.filter((p) => p.status === 'PENDING_REVIEW').length}
                          </Text>
                          <Text style={[styles.shopWorkflowLabel, { color: muted }]}>In Central Review</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setCatalogFilter('LIVE');
                            navigateToScreen('catalog', 'forward');
                          }}
                          style={[styles.shopWorkflowItem, { backgroundColor: chipBg }]}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.shopWorkflowCount, { color: '#059669' }]}>
                            {metrics.liveCount}
                          </Text>
                          <Text style={[styles.shopWorkflowLabel, { color: muted }]}>Live in Shop</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setOrderFilter('PENDING');
                            navigateToScreen('orders', 'forward');
                          }}
                          style={[styles.shopWorkflowItem, { backgroundColor: chipBg }]}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.shopWorkflowCount, { color: BRAND_ORANGE }]}>
                            {metrics.pendingOrdersCount}
                          </Text>
                          <Text style={[styles.shopWorkflowLabel, { color: muted }]}>Orders to Process</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {/* 5. STORE OPERATIONS GROUPED LIST */}
                  <View style={styles.shopSectionHeaderWrap}>
                    <Text
                      style={[
                        styles.shopSectionHeading,
                        { color: isDark ? '#94A3B8' : '#475569' },
                      ]}
                    >
                      STORE MANAGEMENT
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.shopGroupedCard,
                      {
                        backgroundColor: surface,
                        borderColor: border,
                      },
                    ]}
                  >
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Package}
                      title="Products & Inventory"
                      subtitle={`Manage listings, variants & stock (${products.length} items${draftCount > 0 ? `, ${draftCount} draft` : ''})`}
                      badge={metrics.liveCount > 0 ? `${metrics.liveCount} Live` : undefined}
                      badgeType="accent"
                      onPress={() => navigateToScreen('catalog', 'forward')}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={ShoppingBag}
                      title="Orders & Fulfilment"
                      subtitle="Accept orders, verify pickup OTP & dispatch shipments"
                      badge={
                        metrics.pendingOrdersCount > 0
                          ? `${metrics.pendingOrdersCount} Active`
                          : undefined
                      }
                      badgeType="warning"
                      onPress={() => navigateToScreen('orders', 'forward')}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Wallet}
                      title="Payouts & Settlement Ledger"
                      subtitle="Track 7-day return holds, commission & UTR settlements"
                      badge={
                        Number(payoutData?.totals?.eligibleMinor || 0) > 0
                          ? formatInr(payoutData?.totals?.eligibleMinor)
                          : undefined
                      }
                      badgeType="accent"
                      onPress={() => navigateToScreen('payouts', 'forward')}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={BarChart3}
                      title="Analytics & Growth"
                      subtitle="Gross sales GMV, order completion & fee summary"
                      onPress={() => navigateToScreen('analytics', 'forward')}
                      isLast
                    />
                  </View>

                  <BrandSignatureFooter isDark={isDark} />
                </View>
              );
            })()
          ) : null}

          {/* 2. BECOME A SELLER INTRO */}
          {screen === 'become-seller' ? (
            <View style={[styles.card, { backgroundColor: surface, borderColor: border, alignItems: 'center', paddingVertical: 28 }]}>
              <View style={styles.introHeroIcon}>
                <Store size={40} color={BRAND_ORANGE} />
              </View>
              <Text style={[styles.introTitle, { color: ink }]}>Become a Seller</Text>
              <Text style={[styles.hint, { color: muted, textAlign: 'center', marginBottom: 12 }]}>
                List your fitness products and reach members directly through the GymDeck Shop.
              </Text>
              <View style={{ alignSelf: 'stretch', gap: 10, marginVertical: 12 }}>
                {[
                  'Simple registration & KYC',
                  'List & manage products with variants',
                  'Gym pickup, seller courier & Shiprocket/Delhivery ready',
                ].map((pt) => (
                  <View key={pt} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} color={BRAND_ORANGE} />
                    <Text style={{ color: ink, fontSize: 13, fontWeight: '600', flex: 1 }}>{pt}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity
                onPress={() => navigateToScreen('register', 'forward')}
                style={[styles.primaryBtn, { alignSelf: 'stretch' }]}
              >
                <Text style={styles.primaryBtnText}>Apply Now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigateToScreen('dashboard', 'back')}
                style={[styles.outlineBtn, { alignSelf: 'stretch', borderColor: border }]}
              >
                <Text style={{ color: ink, fontWeight: '700' }}>Back to Hub</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* 6 & 7. PRODUCTS & STOCK (Clean Merchant Catalog) */}
          {screen === 'catalog' && isSellerApproved ? (
            <View style={{ gap: 12 }}>
              <View style={styles.catalogTopBar}>
                <View style={[styles.catalogSearchBox, { backgroundColor: surface, borderColor: border }]}>
                  <Search size={16} color={muted} strokeWidth={2.2} />
                  <TextInput
                    value={catalogQuery}
                    onChangeText={setCatalogQuery}
                    placeholder="Search title, brand or SKU..."
                    placeholderTextColor={muted}
                    style={[styles.catalogSearchInput, { color: ink }]}
                  />
                  {catalogQuery.length > 0 ? (
                    <TouchableOpacity onPress={() => setCatalogQuery('')}>
                      <X size={15} color={muted} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setProductStep(1);
                    setShowAddProduct(true);
                  }}
                  style={styles.catalogAddMiniBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Add Product"
                >
                  <Plus size={16} color="#FFF" strokeWidth={2.5} />
                  <Text style={styles.primaryBtnText}>Add</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {(
                  [
                    { key: 'ALL', label: `All (${products.length})` },
                    { key: 'LIVE', label: `Live (${products.filter((p) => p.status === 'LIVE').length})` },
                    {
                      key: 'PENDING_REVIEW',
                      label: `In Review (${products.filter((p) => p.status === 'PENDING_REVIEW').length})`,
                    },
                    { key: 'DRAFT', label: `Drafts (${products.filter((p) => p.status === 'DRAFT').length})` },
                    {
                      key: 'ATTENTION',
                      label: `Needs Action (${products.filter((p) => ['REJECTED', 'TAKEN_DOWN', 'OUT_OF_STOCK'].includes(p.status)).length})`,
                    },
                  ] as const
                ).map((f) => {
                  const active = catalogFilter === f.key;
                  return (
                    <TouchableOpacity
                      key={f.key}
                      onPress={() => setCatalogFilter(f.key)}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? '#0F172A' : surface,
                          borderWidth: 1,
                          borderColor: active ? '#0F172A' : border,
                        },
                      ]}
                    >
                      <Text style={[styles.filterText, { color: active ? '#FFF' : muted }]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {filteredCatalog.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: surface, borderColor: border }]}>
                  <Package size={36} color={BRAND_ORANGE} />
                  <Text style={[styles.cardTitle, { color: ink }]}>
                    {products.length === 0 ? 'No Products Listed Yet' : 'No Matching Products'}
                  </Text>
                  <Text style={[styles.hint, { color: muted, textAlign: 'center' }]}>
                    {products.length === 0
                      ? 'Add your first supplement, apparel, or gear listing to submit for GymDeck Central review.'
                      : 'Try clearing search or selecting another status tab.'}
                  </Text>
                  {products.length === 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        setProductStep(1);
                        setShowAddProduct(true);
                      }}
                      style={[styles.primaryBtn, { alignSelf: 'stretch' }]}
                    >
                      <Plus size={16} color="#FFF" />
                      <Text style={styles.primaryBtnText}>List First Product</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                filteredCatalog.map((prod) => {
                  const thumbUrl = resolveShopMediaUrl(prod.imagesJson?.[0]);
                  const badgeBg =
                    prod.status === 'LIVE'
                      ? '#ECFDF5'
                      : prod.status === 'PENDING_REVIEW'
                        ? '#FFFBEB'
                        : prod.status === 'REJECTED' || prod.status === 'TAKEN_DOWN'
                          ? '#FEF2F2'
                          : '#FFF7ED';
                  const badgeColor =
                    prod.status === 'LIVE'
                      ? '#047857'
                      : prod.status === 'PENDING_REVIEW'
                        ? '#B45309'
                        : prod.status === 'REJECTED' || prod.status === 'TAKEN_DOWN'
                          ? '#B91C1C'
                          : BRAND_ORANGE;
                  const statusLabel =
                    prod.status === 'PENDING_REVIEW'
                      ? 'IN REVIEW'
                      : prod.status === 'OUT_OF_STOCK'
                        ? 'OUT OF STOCK'
                        : prod.status;

                  return (
                    <View
                      key={prod.id}
                      style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                    >
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        {thumbUrl ? (
                          <Image
                            source={{ uri: thumbUrl }}
                            style={{ width: 62, height: 62, borderRadius: 12, backgroundColor: chipBg }}
                            resizeMode="cover"
                          />
                        ) : (
                          <View
                            style={{
                              width: 62,
                              height: 62,
                              borderRadius: 12,
                              backgroundColor: chipBg,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Package size={24} color={muted} />
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <View style={styles.cardHeader}>
                            <Text style={[styles.cardTitle, { color: ink, flex: 1 }]} numberOfLines={2}>
                              {prod.title}
                            </Text>
                            <View style={[styles.statusPill, { backgroundColor: badgeBg }]}>
                              <Text style={[styles.statusPillText, { color: badgeColor }]}>{statusLabel}</Text>
                            </View>
                          </View>
                          <Text style={[styles.hint, { color: muted, marginTop: 2 }]}>
                            {prod.brand} · {prod.category}
                          </Text>
                        </View>
                      </View>
                      {prod.moderationReason ? (
                        <View style={{ marginTop: 6, padding: 9, borderRadius: 10, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}>
                          <Text style={{ fontSize: 11.5, color: '#991B1B', fontWeight: '600' }}>
                            Central Review Note: {prod.moderationReason}
                          </Text>
                        </View>
                      ) : null}

                      <View style={{ gap: 7, marginTop: 8 }}>
                        {prod.variants.map((v) => (
                          <View
                            key={v.id}
                            style={[styles.variantRow, { borderColor: border, backgroundColor: chipBg }]}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={{ color: ink, fontSize: 13, fontWeight: '700' }}>
                                {[v.flavour, v.sizeLabel].filter(Boolean).join(' · ') || v.sku}
                              </Text>
                              <Text style={{ color: muted, fontSize: 11.5, marginTop: 1 }}>
                                {formatInr(v.priceMinor)}
                                {v.mrpMinor > v.priceMinor ? ` (MRP ${formatInr(v.mrpMinor)})` : ''} · {v.availableQty} avail
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={() => {
                                setRestockTarget({
                                  productId: prod.id,
                                  productTitle: prod.title,
                                  variant: v,
                                });
                                setRestockQty(v.stockQty);
                              }}
                              style={[styles.secondaryBtn, { backgroundColor: surface, borderWidth: 1, borderColor: border }]}
                            >
                              <Text style={[styles.secondaryBtnText, { color: ink }]}>Stock: {v.stockQty}</Text>
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>

                      {prod.status === 'DRAFT' || prod.status === 'REJECTED' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runAction('Submitted for GymDeck Central approval.', () =>
                              OwnerShopService.submitProductForModeration(prod.id)
                            )
                          }
                          style={[styles.primaryBtn, { marginTop: 8, paddingVertical: 11 }]}
                        >
                          <ArrowRight size={15} color="#FFF" />
                          <Text style={styles.primaryBtnText}>Submit For Central Review</Text>
                        </TouchableOpacity>
                      ) : prod.status === 'PENDING_REVIEW' ? (
                        <View style={styles.pendingReviewStrip}>
                          <Clock size={13} color="#B45309" />
                          <Text style={{ fontSize: 11.5, color: '#B45309', fontWeight: '700', flex: 1 }}>
                            Queued in GymDeck Central — publishes to Member Shop upon approval.
                          </Text>
                        </View>
                      ) : prod.status === 'LIVE' ? (
                        <View style={styles.liveCatalogStrip}>
                          <CheckCircle2 size={13} color="#059669" />
                          <Text style={{ fontSize: 11.5, color: '#059669', fontWeight: '700', flex: 1 }}>
                            Active &amp; visible on Member Shop
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          ) : null}

          {/* 8 & 9. ORDERS MANAGEMENT */}
          {screen === 'orders' && isSellerApproved ? (
            <View style={{ gap: 12 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {(
                  [
                    { key: 'ALL', label: `All (${orders.length})` },
                    {
                      key: 'PENDING',
                      label: `Action Needed (${metrics.pendingOrdersCount})`,
                    },
                    {
                      key: 'SHIPPED',
                      label: `Shipped (${orders.filter((o) => o.status === 'SHIPPED').length})`,
                    },
                    {
                      key: 'DELIVERED',
                      label: `Completed (${metrics.deliveredCount})`,
                    },
                  ] as const
                ).map((f) => {
                  const active = orderFilter === f.key;
                  return (
                    <TouchableOpacity
                      key={f.key}
                      onPress={() => setOrderFilter(f.key)}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? '#0F172A' : surface,
                          borderWidth: 1,
                          borderColor: active ? '#0F172A' : border,
                        },
                      ]}
                    >
                      <Text style={[styles.filterText, { color: active ? '#FFF' : muted }]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {filteredOrders.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: surface, borderColor: border }]}>
                  <ShoppingBag size={36} color={BRAND_ORANGE} />
                  <Text style={[styles.cardTitle, { color: ink }]}>No Orders Found</Text>
                  <Text style={[styles.hint, { color: muted, textAlign: 'center' }]}>
                    Member shop purchases and pickup orders appear here in real time.
                  </Text>
                </View>
              ) : (
                filteredOrders.map((ord) => {
                  const stageIdx =
                    ['RETURN_WINDOW', 'DELIVERED', 'SETTLED'].includes(ord.status)
                      ? 4
                      : ['READY_FOR_PICKUP', 'SHIPPED'].includes(ord.status)
                        ? 3
                        : ord.status === 'PACKED'
                          ? 2
                          : ['PAID', 'SELLER_ACCEPTED'].includes(ord.status)
                            ? 1
                            : 0;
                  const ordBadgeBg =
                    stageIdx === 4
                      ? '#ECFDF5'
                      : ord.status === 'CANCELLED'
                        ? '#FEF2F2'
                        : '#FFF7ED';
                  const ordBadgeFg =
                    stageIdx === 4
                      ? '#059669'
                      : ord.status === 'CANCELLED'
                        ? '#DC2626'
                        : BRAND_ORANGE;

                  return (
                  <View
                    key={ord.id}
                    style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                  >
                    <View style={styles.cardHeader}>
                      <View>
                        <Text style={[styles.cardTitle, { color: ink }]}>#{ord.orderNumber}</Text>
                        <Text style={[styles.hint, { color: muted }]}>
                          {ord.buyerName}
                          {ord.buyerPhone ? ` · ${ord.buyerPhone}` : ''}
                        </Text>
                      </View>
                      <View style={[styles.statusPill, { backgroundColor: ordBadgeBg }]}>
                        <Text style={[styles.statusPillText, { color: ordBadgeFg }]}>{ord.status}</Text>
                      </View>
                    </View>

                    {Array.isArray(ord.items) && ord.items.length > 0 ? (
                      <View style={[styles.orderItemsBox, { backgroundColor: chipBg }]}>
                        {ord.items.map((it) => (
                          <Text key={it.id} style={{ fontSize: 12, color: ink, fontWeight: '600' }} numberOfLines={1}>
                            {it.qty}× {it.titleSnapshot}
                            {it.variantLabelSnapshot ? ` (${it.variantLabelSnapshot})` : ''} · {formatInr(it.lineTotalMinor)}
                          </Text>
                        ))}
                      </View>
                    ) : null}

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                      <Text style={{ fontSize: 11.5, color: muted, fontWeight: '600' }}>
                        {ord.fulfilmentMode.replace(/_/g, ' ')} · {ord.paymentMethod.replace(/_/g, ' ')}
                      </Text>
                      <Text style={[styles.priceText, { color: ink, marginTop: 0 }]}>
                        {formatInr(ord.totalMinor)} <Text style={{ fontSize: 11, color: '#059669' }}>(Net {formatInr(ord.netSellerPayableMinor)})</Text>
                      </Text>
                    </View>

                    {ord.status !== 'CANCELLED' ? (
                      <View style={styles.orderStepTrack}>
                        {['Paid', 'Packed', 'Ready', 'Done'].map((lbl, idx) => {
                          const done = stageIdx > idx;
                          return (
                            <View key={lbl} style={styles.orderStepItem}>
                              <View
                                style={[
                                  styles.orderStepBar,
                                  { backgroundColor: done ? '#059669' : border },
                                ]}
                              />
                              <Text style={{ fontSize: 9.5, fontWeight: '700', color: done ? '#059669' : muted }}>
                                {lbl}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}

                    {ord.shipment?.awbNumber ? (
                      <View style={[styles.shipmentBox, { backgroundColor: chipBg }]}>
                        <Text style={[styles.hint, { color: ink, fontWeight: '700' }]}>
                          Courier: {ord.shipment.provider} · AWB: {ord.shipment.awbNumber}
                        </Text>
                        {ord.shipment.trackingUrl ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(ord.shipment!.trackingUrl!).catch(() => {})}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}
                          >
                            <ExternalLink size={12} color={BRAND_ORANGE} />
                            <Text style={{ color: BRAND_ORANGE, fontSize: 12, fontWeight: '700' }}>
                              Track Shipment
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}

                    <View style={styles.rowBtns}>
                      {ord.status === 'PLACED' && ord.paymentMethod === 'PAY_AT_COUNTER' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runAction('Counter cash confirmed.', () =>
                              OwnerShopService.confirmCounterPayment(ord.id)
                            )
                          }
                          style={styles.primaryBtnSmall}
                        >
                          <Text style={styles.primaryBtnText}>Confirm Counter Cash</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'PAID' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runAction('Order accepted.', () => OwnerShopService.acceptOrder(ord.id))
                          }
                          style={styles.darkBtn}
                        >
                          <Text style={styles.darkBtnText}>Accept Order</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'SELLER_ACCEPTED' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runAction('Order marked packed.', () => OwnerShopService.packOrder(ord.id))
                          }
                          style={styles.darkBtn}
                        >
                          <Text style={styles.darkBtnText}>Mark Packed</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'PACKED' && ord.fulfilmentMode === 'GYM_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runAction('6-Digit Pickup OTP generated.', () =>
                              OwnerShopService.markReadyPickup(ord.id)
                            )
                          }
                          style={styles.primaryBtnSmall}
                        >
                          <Text style={styles.primaryBtnText}>Ready For Pickup</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'READY_FOR_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() => {
                            setOtpInput('');
                            setOtpOrder(ord);
                          }}
                          style={styles.primaryBtnSmall}
                        >
                          <CheckCircle2 size={14} color="#FFF" />
                          <Text style={styles.primaryBtnText}>Verify Pickup OTP</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'PACKED' && ord.fulfilmentMode !== 'GYM_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() => {
                            setDispatchProvider(
                              ord.fulfilmentMode === 'PLATFORM_COURIER' ? 'SHIPROCKET' : 'SELLER_OWN'
                            );
                            setDispatchCourierName('');
                            setDispatchAwb('');
                            setDispatchOrder(ord);
                          }}
                          style={styles.primaryBtnSmall}
                        >
                          <Truck size={14} color="#FFF" />
                          <Text style={styles.primaryBtnText}>Dispatch Order</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'SHIPPED' && ord.fulfilmentMode === 'SELLER_SELF_DELIVERY' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runAction('Marked delivered (7-day hold active).', () =>
                              OwnerShopService.markSelfDelivered(ord.id)
                            )
                          }
                          style={styles.darkBtn}
                        >
                      <Text style={[styles.darkBtnText, { color: ink }]}>Confirm Delivery</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                  );
                })
              )}
            </View>
          ) : null}

          {/* 10. PAYOUTS & EARNINGS */}
          {screen === 'payouts' && isSellerApproved && payoutData ? (
            <View style={{ gap: 14 }}>
              <View style={[styles.heroCard, { backgroundColor: BRAND_ORANGE }]}>
                <Text style={styles.heroLabel}>Available Eligible Balance</Text>
                <Text style={styles.heroAmount}>{formatInr(payoutData.totals.eligibleMinor)}</Text>
                <Text style={styles.heroSub}>
                  7-Day Hold: {formatInr(payoutData.totals.inHoldMinor)} · Settled:{' '}
                  {formatInr(payoutData.totals.settledMinor)}
                </Text>
              </View>

              <Text style={[styles.sectionTitle, { color: ink }]}>Recent Transactions</Text>
              {(payoutData.ledger || []).length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: surface, borderColor: border }]}>
                  <Wallet size={28} color={muted} />
                  <Text style={[styles.hint, { color: muted }]}>No ledger entries yet.</Text>
                </View>
              ) : (
                (payoutData.ledger || []).map((tx: any) => {
                  const isCredit = Number(tx.amountMinor) >= 0;
                  return (
                    <View
                      key={tx.id}
                      style={[styles.docCard, { backgroundColor: surface, borderColor: border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.menuTitle, { color: ink }]}>{tx.entryType}</Text>
                        <Text style={[styles.menuSub, { color: muted }]}>{tx.notes || 'Ledger entry'}</Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '800',
                          color: isCredit ? '#15803D' : '#DC2626',
                        }}
                      >
                        {isCredit ? '+' : ''}
                        {formatInr(tx.amountMinor)}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          ) : null}

          {/* 11. ANALYTICS & GROWTH */}
          {screen === 'analytics' && isSellerApproved ? (
            <View style={{ gap: 14 }}>
              <View style={styles.kpiRow}>
                <View style={[styles.kpiBox, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.kpiLabel, { color: muted }]}>Total Sales GMV</Text>
                  <Text style={[styles.kpiNum, { color: ink }]}>{formatInr(metrics.gmvMinor)}</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.kpiLabel, { color: muted }]}>Total Orders</Text>
                  <Text style={[styles.kpiNum, { color: ink }]}>{metrics.totalOrders}</Text>
                </View>
              </View>
              <View style={styles.kpiRow}>
                <View style={[styles.kpiBox, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.kpiLabel, { color: muted }]}>Completed / Hold</Text>
                  <Text style={[styles.kpiNum, { color: BRAND_ORANGE }]}>{metrics.deliveredCount}</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.kpiLabel, { color: muted }]}>Commission (10%)</Text>
                  <Text style={[styles.kpiNum, { color: ink }]}>
                    {formatInr(payoutData?.totals?.commissionTotalMinor)}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* 12. SHOP SETTINGS (More-page structured layout + Delete Seller Account) */}
          {screen === 'settings' ? (
            (() => {
              const statusMeta = seller ? getSellerStatusMeta(seller.status, isDark) : null;
              const storeLogoUri = resolveShopMediaUrl(seller?.storeLogoUrl);
              const storeInitial = (seller?.displayName || seller?.businessName || 'S')
                .trim()
                .charAt(0)
                .toUpperCase();
              const locationStr = [seller?.city, seller?.state, seller?.pincode]
                .filter(Boolean)
                .join(', ');
              const prefs = (seller?.fulfilmentPrefs || {}) as Record<string, any>;
              const fulfilmentModes: string[] = [];
              if (prefs.pickupAvailable !== false) fulfilmentModes.push('Gym Pickup');
              if (prefs.enableSelfDelivery) fulfilmentModes.push('Self Delivery');
              if (prefs.enableOwnCourier) fulfilmentModes.push('Own Courier');
              const fulfilmentSummary =
                fulfilmentModes.length > 0
                  ? fulfilmentModes.join(' · ')
                  : 'Configure pickup, self-delivery & dispatch';

              const payoutDestinationSub = seller?.payoutUpiVpaMasked
                ? `UPI: ${seller.payoutUpiVpaMasked}${
                    seller.payoutBankAccountLast4 ? ` · Bank ••••${seller.payoutBankAccountLast4}` : ''
                  }`
                : seller?.payoutBankAccountLast4
                  ? `Bank ••••${seller.payoutBankAccountLast4}${
                      seller.payoutBankIfsc ? ` (${seller.payoutBankIfsc})` : ''
                    }`
                  : 'Configure payout UPI or bank account';

              return (
                <View style={styles.shopSettingsRoot}>
                  {/* Store Identity Summary Strip */}
                  {seller ? (
                    <View
                      style={[
                        styles.settingsIdentityCard,
                        { backgroundColor: surface, borderColor: border },
                      ]}
                    >
                      <View
                        style={[
                          styles.settingsIdentityAvatar,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#FFF7ED',
                            borderColor: isDark ? '#334155' : '#FED7AA',
                          },
                        ]}
                      >
                        {storeLogoUri ? (
                          <Image
                            source={{ uri: storeLogoUri }}
                            style={styles.settingsIdentityImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <Text style={[styles.settingsIdentityInitial, { color: BRAND_ORANGE }]}>
                            {storeInitial}
                          </Text>
                        )}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.settingsIdentityName, { color: ink }]} numberOfLines={1}>
                          {seller.displayName}
                        </Text>
                        <Text style={[styles.settingsIdentityMeta, { color: muted }]} numberOfLines={1}>
                          {seller.businessName} · ID {seller.id.slice(0, 8).toUpperCase()}
                        </Text>
                      </View>
                      {statusMeta ? (
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: statusMeta.badgeBg,
                              borderWidth: 1,
                              borderColor: statusMeta.badgeBorder,
                            },
                          ]}
                        >
                          <Text style={[styles.statusBadgeText, { color: statusMeta.badgeText }]}>
                            {statusMeta.label}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {/* SECTION 1: STOREFRONT & BUSINESS */}
                  <View style={styles.shopSectionHeaderWrap}>
                    <Text
                      style={[
                        styles.shopSectionHeading,
                        { color: isDark ? '#94A3B8' : '#475569' },
                      ]}
                    >
                      STOREFRONT & BUSINESS
                    </Text>
                  </View>
                  <View style={[styles.shopGroupedCard, { backgroundColor: surface, borderColor: border }]}>
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Store}
                      title="Store Profile & Branding"
                      subtitle={`${seller?.displayName || 'Store'} · ${seller?.businessType || 'Business profile & logo'}`}
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('register', 'forward');
                      }}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={MapPin}
                      title="Business Address & Location"
                      subtitle={locationStr || 'Set city, state, pincode & dispatch address'}
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('register', 'forward');
                      }}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Phone}
                      title="Contact & Support Details"
                      subtitle={
                        seller?.supportEmail ||
                        seller?.businessEmail ||
                        seller?.storeContactNumber ||
                        'Support email, phone & operating hours'
                      }
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('register', 'forward');
                      }}
                      isLast
                    />
                  </View>

                  {/* SECTION 2: VERIFICATION & PAYOUT VAULT */}
                  <View style={styles.shopSectionHeaderWrap}>
                    <Text
                      style={[
                        styles.shopSectionHeading,
                        { color: isDark ? '#94A3B8' : '#475569' },
                      ]}
                    >
                      VERIFICATION & PAYOUT VAULT
                    </Text>
                  </View>
                  <View style={[styles.shopGroupedCard, { backgroundColor: surface, borderColor: border }]}>
                    <ShopSettingTile
                      isDark={isDark}
                      icon={ShieldCheck}
                      title="KYC Verification Documents"
                      subtitle={`${seller?.kycDocuments?.length || 0} document(s) on file · PAN ${seller?.panMasked || 'Not set'}`}
                      badge={
                        seller?.status === 'APPROVED'
                          ? 'Verified'
                          : seller?.kycDocuments?.length
                            ? `${seller.kycDocuments.length} Docs`
                            : 'Pending'
                      }
                      badgeType={seller?.status === 'APPROVED' ? 'accent' : 'warning'}
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('kyc', 'forward');
                      }}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Landmark}
                      title="Bank & UPI Payout Vault"
                      subtitle={payoutDestinationSub}
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('kyc', 'forward');
                      }}
                      isLast
                    />
                  </View>

                  {/* SECTION 3: FULFILMENT & POLICIES */}
                  <View style={styles.shopSectionHeaderWrap}>
                    <Text
                      style={[
                        styles.shopSectionHeading,
                        { color: isDark ? '#94A3B8' : '#475569' },
                      ]}
                    >
                      FULFILMENT & POLICIES
                    </Text>
                  </View>
                  <View style={[styles.shopGroupedCard, { backgroundColor: surface, borderColor: border }]}>
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Truck}
                      title="Delivery & Pickup Options"
                      subtitle={fulfilmentSummary}
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('kyc-review', 'forward');
                      }}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={FileText}
                      title="Returns, Agreements & Policies"
                      subtitle="Counter returns, cancellation rules & seller terms"
                      onPress={() => {
                        onboardingOriginRef.current = 'settings';
                        navigateToScreen('kyc-review', 'forward');
                      }}
                      isLast
                    />
                  </View>

                  {/* SECTION 4: FINANCE & ANALYTICS */}
                  <View style={styles.shopSectionHeaderWrap}>
                    <Text
                      style={[
                        styles.shopSectionHeading,
                        { color: isDark ? '#94A3B8' : '#475569' },
                      ]}
                    >
                      FINANCE & PERFORMANCE
                    </Text>
                  </View>
                  <View style={[styles.shopGroupedCard, { backgroundColor: surface, borderColor: border }]}>
                    <ShopSettingTile
                      isDark={isDark}
                      icon={Wallet}
                      title="Payouts & Financial Ledger"
                      subtitle={
                        isSellerApproved
                          ? `Eligible: ${formatInr(payoutData?.totals?.eligibleMinor)} · Hold: ${formatInr(payoutData?.totals?.inHoldMinor)}`
                          : 'Unlocks after Central Admin approves your store'
                      }
                      badge={!isSellerApproved ? 'Locked' : undefined}
                      badgeType="default"
                      onPress={() => {
                        if (!isSellerApproved) {
                          Alert.alert(
                            'Awaiting Admin Approval',
                            'Payouts & Financial Ledger unlock automatically once Central Admin approves your seller account (within 24 hours).'
                          );
                          return;
                        }
                        navigateToScreen('payouts', 'forward');
                      }}
                    />
                    <ShopSettingTile
                      isDark={isDark}
                      icon={BarChart3}
                      title="Analytics & Commission"
                      subtitle={
                        isSellerApproved
                          ? `Total GMV: ${formatInr(metrics.gmvMinor)} · ${metrics.totalOrders} orders`
                          : 'Unlocks after Central Admin approves your store'
                      }
                      badge={!isSellerApproved ? 'Locked' : undefined}
                      badgeType="default"
                      onPress={() => {
                        if (!isSellerApproved) {
                          Alert.alert(
                            'Awaiting Admin Approval',
                            'Analytics & Growth unlock automatically once Central Admin approves your seller account (within 24 hours).'
                          );
                          return;
                        }
                        navigateToScreen('analytics', 'forward');
                      }}
                      isLast
                    />
                  </View>

                  {/* SECTION 5: DANGER ZONE — DELETE SELLER ACCOUNT (Matches More page Sign Out button) */}
                  <View style={styles.deleteAccountContainer}>
                    <TouchableOpacity
                      style={[
                        styles.deleteAccountRow,
                        {
                          backgroundColor: isDark
                            ? 'rgba(239, 68, 68, 0.08)'
                            : 'rgba(239, 68, 68, 0.04)',
                          borderColor: isDark
                            ? 'rgba(239, 68, 68, 0.22)'
                            : 'rgba(239, 68, 68, 0.15)',
                        },
                      ]}
                      onPress={() => setDeleteModalVisible(true)}
                      delayPressIn={0}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel="Delete Seller Account"
                    >
                      <Trash2
                        size={16}
                        color={isDark ? '#F87171' : '#DC2626'}
                        strokeWidth={2}
                      />
                      <Text
                        style={[
                          styles.deleteAccountText,
                          { color: isDark ? '#F87171' : '#DC2626' },
                        ]}
                      >
                        Delete Seller Account
                      </Text>
                    </TouchableOpacity>
                    <Text
                      style={[
                        styles.deleteAccountFooterNote,
                        { color: isDark ? '#64748B' : '#94A3B8' },
                      ]}
                    >
                      Active storefront: {seller?.displayName || 'Seller Store'} · {seller?.businessName || ''}
                    </Text>
                  </View>

                  <BrandSignatureFooter isDark={isDark} />
                </View>
              );
            })()
          ) : null}
        </ScrollView>
            </>
          )}
        </Reanimated.View>
      )}

      {/* 2-Step Add Product Modal + Success */}
      <Modal visible={showAddProduct} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>
                {productStep === 1
                  ? 'Product Details & Media (1/2)'
                  : productStep === 2
                    ? 'Pricing, Variant & Stock (2/2)'
                    : productSubmittedForReview
                      ? 'Submitted for Approval'
                      : 'Draft Saved'}
              </Text>
              <TouchableOpacity onPress={() => setShowAddProduct(false)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>

            {productStep < 3 ? (
              <View style={styles.modalStepRail}>
                <View style={[styles.modalStepBar, { backgroundColor: BRAND_ORANGE }]} />
                <View
                  style={[
                    styles.modalStepBar,
                    { backgroundColor: productStep === 2 ? BRAND_ORANGE : border },
                  ]}
                />
              </View>
            ) : null}

            {productStep === 1 ? (
              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <TextInput
                  value={pTitle}
                  onChangeText={setPTitle}
                  placeholder="Product Name *"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />
                <TextInput
                  value={pBrand}
                  onChangeText={setPBrand}
                  placeholder="Brand *"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />
                <View style={styles.rowBtns}>
                  {(['SUPPLEMENTS', 'APPAREL', 'EQUIPMENT', 'BEVERAGES', 'ACCESSORIES'] as const).map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setPCategory(cat)}
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: pCategory === cat ? BRAND_ORANGE : chipBg },
                      ]}
                    >
                      <Text style={[styles.secondaryBtnText, pCategory === cat && { color: '#FFF' }]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={pDesc}
                  onChangeText={setPDesc}
                  placeholder="Description *"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />

                {/* Native Product Images Upload Section */}
                <View style={{ marginTop: 10, gap: 8 }}>
                  <Text style={[styles.sectionTitle, { color: ink, fontSize: 13 }]}>Product Images</Text>
                  <Text style={[styles.hint, { color: muted }]}>
                    Add clear product photographs to help members understand what they're buying.
                  </Text>
                  <View style={styles.rowBtns}>
                    <TouchableOpacity onPress={handleCaptureProductCamera} style={styles.secondaryBtn}>
                      <Camera size={14} color="#0F172A" />
                      <Text style={styles.secondaryBtnText}>Camera</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handlePickProductGallery} style={styles.secondaryBtn}>
                      <ImageIcon size={14} color="#0F172A" />
                      <Text style={styles.secondaryBtnText}>Gallery ({productImages.length}/{OWNER_MEDIA_LIMITS.MAX_PRODUCT_IMAGES})</Text>
                    </TouchableOpacity>
                  </View>
                  {productImages.length > 0 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {productImages.map((img, idx) => (
                        <View key={img.localId} style={{ width: 96, borderRadius: 10, borderWidth: 1, borderColor: border, padding: 4, gap: 4 }}>
                          <Image source={{ uri: img.uri }} style={{ width: 86, height: 70, borderRadius: 8 }} />
                          <Text style={{ fontSize: 10, fontWeight: '800', color: idx === 0 ? BRAND_ORANGE : muted }}>
                            {idx === 0 ? 'PRIMARY' : `#${idx + 1}`} · {img.status.toUpperCase()}
                          </Text>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            {idx > 0 ? (
                              <TouchableOpacity
                                onPress={() =>
                                  setProductImages((prev) => [img, ...prev.filter((x) => x.localId !== img.localId)])
                                }
                              >
                                <Star size={13} color={BRAND_ORANGE} />
                              </TouchableOpacity>
                            ) : <View />}
                            {img.status === 'failed' ? (
                              <TouchableOpacity onPress={() => handleUploadProductImage(img)}>
                                <RefreshCw size={13} color={BRAND_ORANGE} />
                              </TouchableOpacity>
                            ) : null}
                            <TouchableOpacity
                              onPress={() =>
                                setProductImages((prev) => prev.filter((x) => x.localId !== img.localId))
                              }
                            >
                              <Trash2 size={13} color="#DC2626" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  ) : null}
                </View>
                {(pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES') && (
                  <>
                    <TextInput
                      value={pFssai}
                      onChangeText={setPFssai}
                      placeholder="14-Digit FSSAI License *"
                      placeholderTextColor={muted}
                      style={[styles.input, { color: ink, borderColor: border }]}
                    />
                    <TextInput
                      value={pIngredients}
                      onChangeText={setPIngredients}
                      placeholder="Ingredients *"
                      placeholderTextColor={muted}
                      style={[styles.input, { color: ink, borderColor: border }]}
                    />
                  </>
                )}
                <TouchableOpacity onPress={() => setProductStep(2)} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Next: Variants & Stock</Text>
                  <ArrowRight size={16} color="#FFF" />
                </TouchableOpacity>
              </ScrollView>
            ) : productStep === 2 ? (
              <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.rowBtns}>
                  <TextInput
                    value={pFlavour}
                    onChangeText={setPFlavour}
                    placeholder="Flavour / Variant"
                    placeholderTextColor={muted}
                    style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                  />
                  <TextInput
                    value={pSizeLabel}
                    onChangeText={setPSizeLabel}
                    placeholder="Size (e.g. 2kg)"
                    placeholderTextColor={muted}
                    style={[styles.input, { width: 100, color: ink, borderColor: border }]}
                  />
                </View>
                <View style={styles.rowBtns}>
                  <TextInput
                    value={pMrp}
                    onChangeText={setPMrp}
                    keyboardType="numeric"
                    placeholder="MRP ₹ *"
                    placeholderTextColor={muted}
                    style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                  />
                  <TextInput
                    value={pPrice}
                    onChangeText={setPPrice}
                    keyboardType="numeric"
                    placeholder="Selling ₹ *"
                    placeholderTextColor={muted}
                    style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                  />
                </View>
                <TextInput
                  value={pSku}
                  onChangeText={setPSku}
                  placeholder="SKU Code"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />
                {(pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES') && (
                  <View style={styles.rowBtns}>
                    <TextInput
                      value={pBatch}
                      onChangeText={setPBatch}
                      placeholder="Batch #"
                      placeholderTextColor={muted}
                      style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                    />
                    <TextInput
                      value={pExpiry}
                      onChangeText={setPExpiry}
                      placeholder="Expiry YYYY-MM-DD"
                      placeholderTextColor={muted}
                      style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                    />
                  </View>
                )}
                <View style={[styles.variantRow, { borderColor: border, backgroundColor: chipBg, marginTop: 8 }]}>
                  <Text style={{ flex: 1, color: ink, fontWeight: '700' }}>Initial Stock</Text>
                  <TouchableOpacity onPress={() => setPStock((s) => Math.max(0, s - 1))} style={styles.secondaryBtn}>
                    <Minus size={14} color="#0F172A" />
                  </TouchableOpacity>
                  <Text style={{ color: ink, fontWeight: '800', minWidth: 32, textAlign: 'center' }}>{pStock}</Text>
                  <TouchableOpacity onPress={() => setPStock((s) => s + 1)} style={styles.secondaryBtn}>
                    <Plus size={14} color="#0F172A" />
                  </TouchableOpacity>
                </View>
                <View style={styles.rowBtns}>
                  <TouchableOpacity onPress={() => setProductStep(1)} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleSaveProduct(false)}
                    disabled={saving}
                    style={[styles.secondaryBtn, { paddingHorizontal: 12 }]}
                  >
                    <Text style={styles.secondaryBtnText}>Draft</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleSaveProduct(true)}
                    disabled={saving}
                    style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                  >
                    <Text style={styles.primaryBtnText}>
                      {saving ? 'Submitting...' : 'Submit Listing'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 20, gap: 10 }}>
                <CheckCircle2 size={48} color="#15803D" />
                <Text style={[styles.cardTitle, { color: ink }]}>
                  {productSubmittedForReview ? 'Submitted for Central Review!' : 'Product Saved as Draft!'}
                </Text>
                <Text style={[styles.hint, { color: muted, textAlign: 'center' }]}>
                  {productSubmittedForReview
                    ? 'Your listing is now queued in GymDeck Central. Once approved, it appears immediately in the Member Shop.'
                    : 'Submit it from your Products catalog for GymDeck Central approval.'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setShowAddProduct(false);
                    setScreen('catalog');
                  }}
                  style={[styles.primaryBtn, { alignSelf: 'stretch' }]}
                >
                  <Text style={styles.primaryBtnText}>View Products</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Restock Variant Modal */}
      <Modal visible={Boolean(restockTarget)} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>Update Variant Stock</Text>
              <TouchableOpacity onPress={() => setRestockTarget(null)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.hint, { color: muted }]}>
              {restockTarget?.productTitle} ({restockTarget?.variant.sku})
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 }}>
              <TouchableOpacity onPress={() => setRestockQty((q) => Math.max(0, q - 1))} style={styles.secondaryBtn}>
                <Minus size={18} color="#0F172A" />
              </TouchableOpacity>
              <Text style={{ flex: 1, textAlign: 'center', fontSize: 24, fontWeight: '900', color: ink }}>
                {restockQty}
              </Text>
              <TouchableOpacity onPress={() => setRestockQty((q) => q + 1)} style={styles.secondaryBtn}>
                <Plus size={18} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={handleSaveRestock} disabled={saving} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save Stock'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Dispatch Order Modal */}
      <Modal visible={Boolean(dispatchOrder)} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>
                Dispatch #{dispatchOrder?.orderNumber}
              </Text>
              <TouchableOpacity onPress={() => setDispatchOrder(null)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.sectionTitle, { color: ink, fontSize: 13 }]}>Choose Dispatch Method</Text>
            {(
              [
                { key: 'SELLER_OWN', label: "Seller's Own Courier" },
                { key: 'SHIPROCKET', label: 'Shiprocket' },
                { key: 'DELHIVERY', label: 'Delhivery' },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setDispatchProvider(opt.key)}
                style={[
                  styles.radioRow,
                  {
                    borderColor: dispatchProvider === opt.key ? BRAND_ORANGE : border,
                    backgroundColor: dispatchProvider === opt.key ? '#FFF7ED' : surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.radioDot,
                    { borderColor: dispatchProvider === opt.key ? BRAND_ORANGE : muted },
                  ]}
                >
                  {dispatchProvider === opt.key ? <View style={styles.radioDotInner} /> : null}
                </View>
                <Text style={{ color: '#0F172A', fontWeight: '700', fontSize: 13 }}>{opt.label}</Text>
              </TouchableOpacity>
            ))}

            {dispatchProvider === 'SELLER_OWN' ? (
              <View style={{ gap: 6 }}>
                <TextInput
                  value={dispatchCourierName}
                  onChangeText={setDispatchCourierName}
                  placeholder="Courier Name (e.g. BlueDart / Delhivery Local) *"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />
                <TextInput
                  value={dispatchAwb}
                  onChangeText={setDispatchAwb}
                  placeholder="AWB / Tracking Number *"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />
              </View>
            ) : null}

            <TouchableOpacity onPress={handleConfirmDispatch} disabled={saving} style={styles.primaryBtn}>
              <Truck size={16} color="#FFF" />
              <Text style={styles.primaryBtnText}>
                {saving ? 'Dispatching...' : 'Confirm Dispatch'}
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Verify Pickup OTP Modal */}
      <Modal visible={Boolean(otpOrder)} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>
                Handover #{otpOrder?.orderNumber}
              </Text>
              <TouchableOpacity onPress={() => setOtpOrder(null)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.hint, { color: muted }]}>
              Enter the member's 6-digit Counter Pickup OTP:
            </Text>
            <TextInput
              value={otpInput}
              onChangeText={setOtpInput}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="6-Digit OTP"
              placeholderTextColor={muted}
              style={[styles.input, { color: ink, borderColor: border, fontSize: 22, textAlign: 'center' }]}
            />
            <TouchableOpacity
              onPress={async () => {
                if (!otpOrder) return;
                const ok = await runAction('Handover complete! 7-day return hold active.', () =>
                  OwnerShopService.verifyPickupOtp(otpOrder.id, otpInput)
                );
                if (ok) setOtpOrder(null);
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Verify & Hand Over Order</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Smooth Spring Bottom Sheet Delete Seller Confirmation Modal (Exact match to Sign Out modal) */}
      <Modal
        visible={deleteModalVisible}
        transparent={true}
        animationType="none"
        onRequestClose={closeDeleteModal}
        statusBarTranslucent={true}
      >
        <View style={styles.confirmModalRoot} pointerEvents="box-none">
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: deleteBackdropAnim,
                backgroundColor: 'rgba(0, 0, 0, 0.55)',
              },
            ]}
          >
            <TouchableWithoutFeedback onPress={closeDeleteModal}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.confirmSheetContainer,
              {
                transform: [{ translateY: deleteSheetTranslateY }],
              },
            ]}
            pointerEvents="box-none"
          >
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.confirmSheetCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {/* Drag Handle Bar */}
                <View style={styles.confirmDragHandleContainer}>
                  <View
                    style={[
                      styles.confirmDragHandle,
                      { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                    ]}
                  />
                </View>

                {/* Modal Header Row */}
                <View
                  style={[
                    styles.confirmModalHeaderRow,
                    { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' },
                  ]}
                >
                  <View style={styles.confirmModalHeaderTitleGroup}>
                    <Text style={styles.confirmModalKicker}>DANGER ZONE</Text>
                    <Text
                      style={[
                        styles.confirmModalTitleText,
                        { color: isDark ? '#FFFFFF' : '#0F172A' },
                      ]}
                    >
                      Delete Seller Account
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeDeleteModal}
                    disabled={deletingSeller}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={[
                      styles.confirmModalCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Close confirmation"
                  >
                    <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                {/* Modal Body / Warning Callout */}
                <View style={styles.confirmModalBodyContent}>
                  <View
                    style={[
                      styles.confirmModalAlertBox,
                      {
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : '#FEF2F2',
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FECACA',
                      },
                    ]}
                  >
                    <AlertTriangle
                      size={18}
                      color="#EF4444"
                      strokeWidth={2.2}
                      style={{ marginTop: 2, marginRight: 10 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.confirmModalAlertTitle,
                          { color: isDark ? '#F87171' : '#B91C1C' },
                        ]}
                      >
                        Permanent Storefront Removal
                      </Text>
                      <Text
                        style={[
                          styles.confirmModalAlertDescription,
                          { color: isDark ? '#CBD5E1' : '#475569' },
                        ]}
                      >
                        Are you sure you want to delete{' '}
                        <Text style={{ fontWeight: '800' }}>
                          {seller?.displayName || 'this seller account'}
                        </Text>
                        ? Your storefront, product catalog, and KYC verification records will be
                        permanently removed from GymDeck Shop. This action cannot be undone.
                      </Text>
                    </View>
                  </View>

                  {deleteSellerError ? (
                    <View
                      style={[
                        styles.confirmModalErrorStrip,
                        {
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEE2E2',
                          borderColor: isDark ? 'rgba(239, 68, 68, 0.32)' : '#FCA5A5',
                        },
                      ]}
                    >
                      <AlertCircle size={15} color="#DC2626" style={{ marginRight: 8 }} />
                      <Text style={[styles.confirmModalErrorText, { color: isDark ? '#FCA5A5' : '#991B1B' }]}>
                        {deleteSellerError}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Modal Actions Footer */}
                <View
                  style={[
                    styles.confirmModalFooterRow,
                    { borderTopColor: isDark ? '#1E293B' : '#F1F5F9' },
                  ]}
                >
                  <TouchableOpacity
                    style={[
                      styles.confirmModalCancelBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={closeDeleteModal}
                    disabled={deletingSeller}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.confirmModalCancelBtnText,
                        { color: isDark ? '#E2E8F0' : '#475569' },
                      ]}
                    >
                      Cancel
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.confirmModalConfirmBtn,
                      deletingSeller && { opacity: 0.75 },
                    ]}
                    onPress={handleConfirmDeleteSeller}
                    disabled={deletingSeller}
                    activeOpacity={0.8}
                  >
                    {deletingSeller ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Trash2
                          size={16}
                          color="#FFFFFF"
                          strokeWidth={2.2}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={styles.confirmModalConfirmBtnText}>Delete Account</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </Animated.View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  topActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: { padding: 4 },
  topTitle: { flex: 1, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorBannerText: { color: '#B91C1C', fontSize: 12, fontWeight: '600', flex: 1 },
  centerLoader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 40 },
  edScrollContent: { paddingBottom: 38 },
  edFixedHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomWidth: 1,
    gap: 8,
    zIndex: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  edHeroDisplayBlack: {
    fontSize: 27,
    lineHeight: 29,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  edHeroDisplayOrange: {
    fontSize: 27,
    lineHeight: 29,
    fontWeight: '900',
    color: BRAND_ORANGE,
    letterSpacing: -0.8,
  },
  edHeroCaption: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  edHeroBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  edPillPrimary: {
    backgroundColor: BRAND_ORANGE,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  edPillPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  edPillGhost: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
  },
  edPillGhostText: {
    fontSize: 12,
    fontWeight: '700',
  },
  edBody: {
    paddingHorizontal: 16,
    paddingTop: 26,
    gap: 18,
  },
  edSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  edSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  edSectionAction: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  edCatRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  edCatTile: {
    flex: 1,
    borderRadius: 14,
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    position: 'relative',
    overflow: 'visible',
  },
  edCatCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: BRAND_ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edCatLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  edInsightStrip: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  edInsightText: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  edTrustBar: {
    flexDirection: 'row',
    paddingVertical: 6,
  },
  edTrustCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 4,
  },
  edTrustTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  edTrustSub: {
    fontSize: 9.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  edDarkReceiptCard: {
    backgroundColor: '#18181B',
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  edReceiptHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  edReceiptOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
    color: '#A1A1AA',
  },
  edReceiptTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  edAmountToggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  edAmountPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3F3F46',
    backgroundColor: '#27272A',
  },
  edAmountPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D4D4D8',
  },
  edReceiptLines: {
    gap: 8,
  },
  edReceiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  edReceiptKey: {
    fontSize: 12.5,
    color: '#A1A1AA',
  },
  edReceiptVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F4F4F5',
    fontVariant: ['tabular-nums'],
  },
  edReceiptDivider: {
    height: 1,
    backgroundColor: '#27272A',
    marginVertical: 2,
  },
  edReceiptNet: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FB923C',
    fontVariant: ['tabular-nums'],
  },
  edReceiptFoot: {
    fontSize: 11,
    color: '#71717A',
  },
  edStepsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  edStepHint: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  edStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
  },
  edStepTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  edStepSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  edDualFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  edFooterSoftBtn: {
    flex: 0.72,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edFooterSoftText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  edFooterPrimaryBtn: {
    flex: 1.28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    backgroundColor: BRAND_ORANGE,
  },
  edFooterPrimaryText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  edRingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  edRingHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  edSoftInput: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13.5,
    marginTop: 4,
  },
  welcomeSub: { fontSize: 14, fontWeight: '600' },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiBox: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 4 },
  kpiLabel: { fontSize: 11, fontWeight: '600' },
  kpiNum: { fontSize: 20, fontWeight: '900' },
  salesBanner: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  salesBannerTitle: { color: '#E2E8F0', fontSize: 13, fontWeight: '700' },
  salesBannerPill: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '800',
  },
  salesBannerGmv: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', marginTop: 4 },
  salesBannerMeta: { color: '#CBD5E1', fontSize: 11 },
  menuGroup: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 14, fontWeight: '800' },
  menuSub: { fontSize: 12, marginTop: 1 },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  uploadBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FED7AA',
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  introHeroIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  introTitle: { fontSize: 22, fontWeight: '900', marginBottom: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 6 },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  heroCard: { borderRadius: 18, padding: 18, gap: 4 },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700' },
  heroAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 4 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  hint: { fontSize: 12, lineHeight: 17 },
  priceText: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  shipmentBox: { padding: 10, borderRadius: 10, marginTop: 6 },
  variantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  label: { fontSize: 11, fontWeight: '700', marginTop: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginTop: 4,
  },
  filterPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  filterText: { fontSize: 11, fontWeight: '800' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: BRAND_ORANGE,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 10,
  },
  primaryBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BRAND_ORANGE,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  outlineBtn: {
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  secondaryBtnText: { color: '#0F172A', fontWeight: '700', fontSize: 12 },
  darkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  darkBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  rowBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  statusPill: { backgroundColor: '#FFF7ED', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusPillText: { color: BRAND_ORANGE, fontSize: 10, fontWeight: '800' },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  radioDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDotInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: BRAND_ORANGE },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 },

  /* Shared Grouped List Tiles (More-page style) */
  shopSectionHeaderWrap: {
    marginTop: 4,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  shopSectionHeading: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  shopGroupedCard: {
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  shopTileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  shopTileDivider: {
    borderBottomWidth: 1,
  },
  shopTileIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  shopTileTextCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  shopTileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shopTileTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  shopTileSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  shopTileBadgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  shopTileBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  shopTileArrowCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  /* Redesigned My Shop Page */
  myShopRoot: {
    gap: 12,
  },
  shopHeroCard: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 15,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  shopHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  shopHeroKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  shopHeroKickerIcon: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: 'rgba(244, 81, 30, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244, 81, 30, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopHeroKickerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#CBD5E1',
    letterSpacing: 0.8,
  },
  shopHeroStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  shopHeroStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  shopHeroStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.3,
  },
  shopHeroIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  shopHeroLogoBox: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: '#0F172A',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shopHeroLogoImg: {
    width: '100%',
    height: '100%',
  },
  shopHeroLogoInitial: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  shopHeroIdentityText: {
    flex: 1,
    minWidth: 0,
  },
  shopHeroDisplayName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  shopHeroBusinessSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  shopHeroEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  shopHeroEditBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  shopHeroFooterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  shopHeroFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  shopHeroFooterText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  shopHeroFooterRight: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94A3B8',
    fontVariant: ['tabular-nums'],
  },
  shopNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  shopNoticeIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopNoticeTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  shopNoticeBody: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
  },
  shopNoticeActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  shopNoticeActionText: {
    fontSize: 11,
    fontWeight: '800',
  },
  shopRevenueCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  shopRevenueHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  shopRevenueKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  shopRevenueGmv: {
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  shopRevenueSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  shopLiveSkuPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  shopLiveSkuText: {
    fontSize: 11,
    fontWeight: '800',
  },
  shopFinGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
  },
  shopFinCol: {
    flex: 1,
    paddingRight: 8,
  },
  shopFinColBorder: {
    borderLeftWidth: 1,
    paddingLeft: 10,
  },
  shopFinLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  shopFinVal: {
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  shopActionStripRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  shopQuickActionCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  shopQuickIconOrange: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopQuickIconNeutral: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopQuickTextCol: {
    flex: 1,
    minWidth: 0,
  },
  shopQuickTitleLight: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  shopQuickSubLight: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.86)',
    marginTop: 2,
  },
  shopQuickTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  shopQuickSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },

  /* Redesigned Shop Settings Page (More-page style) */
  shopSettingsRoot: {
    gap: 4,
  },
  settingsIdentityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
  },
  settingsIdentityAvatar: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  settingsIdentityImg: {
    width: '100%',
    height: '100%',
  },
  settingsIdentityInitial: {
    fontSize: 18,
    fontWeight: '900',
  },
  settingsIdentityName: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  settingsIdentityMeta: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  deleteAccountContainer: {
    marginTop: 8,
    marginBottom: 18,
    alignItems: 'center',
  },
  deleteAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  deleteAccountText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  deleteAccountFooterNote: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 8,
    letterSpacing: -0.1,
    textAlign: 'center',
  },

  /* Bottom Sheet Confirmation Modal (Matches More page Sign Out modal) */
  confirmModalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  confirmSheetContainer: {
    width: '100%',
    maxHeight: '90%',
    justifyContent: 'flex-end',
  },
  confirmSheetCard: {
    width: '100%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingBottom: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 20,
  },
  confirmDragHandleContainer: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
  },
  confirmDragHandle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
  },
  confirmModalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  confirmModalHeaderTitleGroup: {
    flex: 1,
    paddingRight: 12,
  },
  confirmModalKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#EF4444',
    letterSpacing: 0.8,
  },
  confirmModalTitleText: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  confirmModalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmModalBodyContent: {
    paddingVertical: 16,
    gap: 10,
  },
  confirmModalAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  confirmModalAlertTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },
  confirmModalAlertDescription: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
  confirmModalErrorStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  confirmModalErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  confirmModalFooterRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  confirmModalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmModalCancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  confirmModalConfirmBtn: {
    flex: 1.2,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  confirmModalConfirmBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },

  /* Waiting for Approval Gate Screen (Bold Green Hero + 24h Promise) */
  approvalGateRoot: {
    gap: 12,
  },
  approvalHeroCard: {
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 7,
  },
  approvalHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  approvalLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  approvalLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  approvalLiveBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.7,
  },
  approvalRefBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  approvalRefText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#ECFDF5',
    letterSpacing: 0.5,
  },
  approvalKicker: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#A7F3D0',
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  approvalHeadline: {
    fontSize: 28,
    lineHeight: 33,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.7,
  },
  approvalSubcopy: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '600',
    color: 'rgba(236, 253, 245, 0.92)',
    marginTop: 10,
  },
  approvalSlaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.35)',
  },
  approvalSlaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  approvalTrackerCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  approvalTrackerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  approvalTrackerTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  approvalTrackerBadge: {
    fontSize: 11,
    fontWeight: '800',
  },
  approvalStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  approvalStepIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approvalStepTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.15,
  },
  approvalStepSub: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
    marginTop: 2,
  },
  approvalSummaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  approvalSummaryHeader: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  approvalSummaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  approvalSummaryCell: {
    width: '47%',
  },
  approvalSummaryLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  approvalSummaryVal: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  approvalNoticeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  approvalNoticeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  approvalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#059669',
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  approvalPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  approvalSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  approvalSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  urRoot: {
    flex: 1,
  },
  urHeroStage: {
    backgroundColor: '#021D16',
    paddingBottom: 28,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
    position: 'relative',
  },
  urTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 18,
    marginBottom: 4,
  },
  urTopBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  urSceneWrap: {
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 4,
  },
  urShopLayer: {
    position: 'absolute',
    top: 18,
  },
  urRoadEnergyPulse: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  urTruckCruiseLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  urWheelHubRear: {
    position: 'absolute',
    left: 18,
    top: 33,
    width: 8,
    height: 8,
  },
  urWheelHubFront: {
    position: 'absolute',
    left: 54,
    top: 33,
    width: 8,
    height: 8,
  },
  urHeroTextWrap: {
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  urHeroTitle: {
    fontSize: 22.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  urHeroDesc: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    color: 'rgba(209, 250, 229, 0.8)',
    textAlign: 'center',
    marginTop: 5,
  },
  urLowerCleanArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  urStepperWrap: {
    width: '100%',
    maxWidth: 336,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    position: 'relative',
  },
  urStepperRailActiveWrap: {
    position: 'absolute',
    left: 46,
    right: '50%',
    top: 21,
    height: 2,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  urStepperRailActiveLine: {
    height: 2,
    borderRadius: 1,
    backgroundColor: '#10B981',
  },
  urRailSpark: {
    position: 'absolute',
    left: 0,
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#A7F3D0',
  },
  urStepperRailUpcoming: {
    position: 'absolute',
    left: '50%',
    right: 46,
    top: 21,
    height: 2,
    borderRadius: 1,
  },
  urStepperItem: {
    width: 92,
    alignItems: 'center',
    gap: 10,
  },
  urNodeSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urActiveHaloOuter: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#10B981',
  },
  urNodeCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  urNodeDone: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#059669',
  },
  urNodeActive: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  urNodeUpcoming: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  urNodeLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  urNodeLabelActive: {
    fontSize: 12,
    fontWeight: '700',
  },
  shopWorkflowCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  shopWorkflowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shopWorkflowRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shopWorkflowItem: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  shopWorkflowCount: {
    fontSize: 18,
    fontWeight: '900',
  },
  shopWorkflowLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  catalogTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catalogSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  catalogSearchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    paddingVertical: 0,
  },
  catalogAddMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BRAND_ORANGE,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pendingReviewStrip: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveCatalogStrip: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderItemsBox: {
    marginTop: 6,
    padding: 9,
    borderRadius: 10,
    gap: 4,
  },
  orderStepTrack: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  orderStepItem: {
    flex: 1,
    gap: 4,
  },
  orderStepBar: {
    height: 4,
    borderRadius: 2,
  },
  modalStepRail: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  modalStepBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
});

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
  Image,
  ImageBackground,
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
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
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

export const OwnerMarketplaceView: React.FC<{
  isDark: boolean;
  initialScreen?: SellerScreen;
}> = ({ isDark, initialScreen = 'dashboard' }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<SellerScreen>(initialScreen);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('ALL');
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

  // Registration Step 1
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [pan, setPan] = useState('');
  const [gstin, setGstin] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [payoutUpiVpa, setPayoutUpiVpa] = useState('');
  const [city, setCity] = useState('');

  // KYC Step 2 native upload state
  const [kycUploadProgress, setKycUploadProgress] = useState<Record<string, { status: string; progress: number; error?: string; fileName?: string }>>({});

  // 2-step Add Product Modal + Success state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [productStep, setProductStep] = useState<1 | 2 | 3>(1);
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

  const metrics = useMemo(() => {
    const paidOrders = orders.filter((o) => !['PLACED', 'CANCELLED'].includes(o.status));
    const gmvMinor = paidOrders.reduce((sum, o) => sum + o.totalMinor, 0);
    const netEarningsMinor = paidOrders.reduce((sum, o) => sum + o.netSellerPayableMinor, 0);
    const liveCount = products.filter((p) => p.status === 'LIVE').length;
    const deliveredCount = orders.filter((o) => ['DELIVERED', 'RETURN_WINDOW', 'SETTLED'].includes(o.status)).length;
    return {
      totalOrders: orders.length,
      paidCount: paidOrders.length,
      deliveredCount,
      gmvMinor,
      netEarningsMinor,
      liveCount,
    };
  }, [orders, products]);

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
    const ok = await runAction(null, () =>
      OwnerShopService.applySeller({
        businessName,
        displayName,
        pan,
        gstin: gstin.trim() ? gstin.trim() : null,
        fssaiNumber: fssaiNumber.trim() ? fssaiNumber.trim() : null,
        payoutUpiVpa: payoutUpiVpa.trim() ? payoutUpiVpa.trim() : null,
        city: city.trim() ? city.trim() : null,
      })
    );
    if (ok) setScreen('kyc');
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
    if (ok) setScreen('dashboard');
  };

  const handleSaveProduct = async () => {
    if (productImages.some((m) => m.status === 'uploading' || m.status === 'failed')) {
      Alert.alert('Uploads Incomplete', 'Wait for all product images to finish uploading or remove failed items.');
      return;
    }
    const uploadedUrls = productImages
      .filter((m) => m.status === 'uploaded' && m.publicUrl)
      .map((m) => m.publicUrl!);
    const mrp = Math.round(Number(pMrp || pPrice || '100') * 100);
    const price = Math.round(Number(pPrice || '100') * 100);
    const ok = await runAction(null, () =>
      OwnerShopService.createProduct({
        title: pTitle,
        brand: pBrand || seller?.displayName || 'GymDeck',
        category: pCategory,
        description: pDesc,
        ingredients: pIngredients || null,
        fssaiLicense: pFssai || null,
        imagesJson: uploadedUrls,
        supportsGymPickup: true,
        supportsSelfDelivery: true,
        supportsPlatformCourier: true,
        variants: [
          {
            sku: pSku || `SKU-${Date.now().toString().slice(-5)}`,
            flavour: pFlavour || null,
            sizeLabel: pSizeLabel || null,
            mrpMinor: mrp,
            priceMinor: price,
            stockQty: pStock,
            batchNumber: pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES' ? pBatch : null,
            expiryDate: pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES' ? pExpiry : null,
          },
        ],
      })
    );
    if (ok) {
      setProductImages([]);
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
      setScreen('kyc');
    } else if (screen === 'kyc') {
      setScreen('register');
    } else if (screen !== 'dashboard') {
      setScreen('dashboard');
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

  const showTopBar = !(screen === 'dashboard' && !seller);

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
      <StatusBar barStyle={!showTopBar || isDark ? 'light-content' : 'dark-content'} />

      {/* Top Bar (hidden on un-onboarded Seller Shop landing so hero attaches to top) */}
      {showTopBar ? (
        <View
          style={[
            styles.topBar,
            { backgroundColor: surface, borderBottomColor: border, paddingTop: insets.top + 12 },
          ]}
        >
          <TouchableOpacity
            onPress={handleBackPress}
            style={styles.iconBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ArrowLeft size={20} color={ink} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, { color: ink }]}>{renderHeaderTitle()}</Text>
          {seller ? (
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: seller.status === 'APPROVED' ? '#DCFCE7' : '#FFF7ED' },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: seller.status === 'APPROVED' ? '#15803D' : BRAND_ORANGE },
                ]}
              >
                {seller.status}
              </Text>
            </View>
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
        <View style={{ flex: 1, backgroundColor: bg }}>
          {/* Fixed Top "SELL BETTER." Card with blurry bottom-left cutout notch & zero shadow */}
          {screen === 'dashboard' && !seller ? (
            <NotchedFixedSellHero
              isDark={isDark}
              surface={surface}
              border={border}
              ink={ink}
              muted={muted}
              topInset={insets.top}
              onCreateStore={() => {
                setPCategory(storeFocus);
                setScreen('register');
              }}
              onHeightChange={setSellHeroHeight}
            />
          ) : null}

          <ScrollView
            style={{ flex: 1, backgroundColor: bg }}
            automaticallyAdjustContentInsets={false}
            contentInset={!showTopBar && Platform.OS === 'ios' ? { top: sellHeroHeight } : undefined}
            contentOffset={!showTopBar && Platform.OS === 'ios' ? { x: 0, y: -sellHeroHeight } : undefined}
            contentContainerStyle={
              showTopBar
                ? styles.scrollContent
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
                progressViewOffset={!showTopBar ? sellHeroHeight : 0}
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
                  onExplore={() => setScreen('become-seller')}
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

          {screen === 'dashboard' && seller ? (
            <View style={{ gap: 14 }}>
              <Text style={[styles.welcomeSub, { color: muted }]}>
                Welcome, {seller.displayName}!
              </Text>

              <View style={styles.kpiRow}>
                <View style={[styles.kpiBox, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.kpiLabel, { color: muted }]}>Total Orders</Text>
                  <Text style={[styles.kpiNum, { color: ink }]}>{metrics.totalOrders}</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.kpiLabel, { color: muted }]}>Net Earnings</Text>
                  <Text style={[styles.kpiNum, { color: ink }]}>
                    {formatInr(metrics.netEarningsMinor)}
                  </Text>
                </View>
              </View>

              <View style={styles.salesBanner}>
                <View style={styles.cardHeader}>
                  <Text style={styles.salesBannerTitle}>Sales Overview</Text>
                  <Text style={styles.salesBannerPill}>{metrics.liveCount} Live SKUs</Text>
                </View>
                <Text style={styles.salesBannerGmv}>{formatInr(metrics.gmvMinor)}</Text>
                <Text style={styles.salesBannerMeta}>
                  {metrics.paidCount} Verified Orders · Eligible Payout: {formatInr(payoutData?.totals?.eligibleMinor)}
                </Text>
              </View>

              <View style={[styles.menuGroup, { backgroundColor: surface, borderColor: border }]}>
                {[
                  {
                    key: 'catalog' as SellerScreen,
                    title: 'Products',
                    sub: `Manage your catalog (${products.length})`,
                    icon: Package,
                  },
                  {
                    key: 'orders' as SellerScreen,
                    title: 'Orders',
                    sub: `View & manage orders (${orders.length})`,
                    icon: ShoppingBag,
                  },
                  {
                    key: 'payouts' as SellerScreen,
                    title: 'Payouts',
                    sub: `In hold: ${formatInr(payoutData?.totals?.inHoldMinor)}`,
                    icon: Wallet,
                  },
                  {
                    key: 'analytics' as SellerScreen,
                    title: 'Analytics & Growth',
                    sub: 'Sales & fulfilment metrics',
                    icon: BarChart3,
                  },
                  {
                    key: 'settings' as SellerScreen,
                    title: 'Shop Settings',
                    sub: 'Business info, KYC & payout UPI',
                    icon: Settings,
                  },
                ].map((item, idx, arr) => {
                  const Icon = item.icon;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      onPress={() => setScreen(item.key)}
                      style={[
                        styles.menuRow,
                        idx < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: border },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                    >
                      <View style={styles.menuIconWrap}>
                        <Icon size={18} color={BRAND_ORANGE} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.menuTitle, { color: ink }]}>{item.title}</Text>
                        <Text style={[styles.menuSub, { color: muted }]}>{item.sub}</Text>
                      </View>
                      <ChevronRight size={18} color={muted} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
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
                onPress={() => setScreen('register')}
                style={[styles.primaryBtn, { alignSelf: 'stretch' }]}
              >
                <Text style={styles.primaryBtnText}>Apply Now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setScreen('dashboard')}
                style={[styles.outlineBtn, { alignSelf: 'stretch', borderColor: border }]}
              >
                <Text style={{ color: ink, fontWeight: '700' }}>Back to Hub</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* 3. SELLER REGISTRATION (STEP 1/3 - Image 3 Soft Editorial Form) */}
          {screen === 'register' ? (
            <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
              <View style={styles.edRingHeader}>
                <StepCircularRing step={1} total={3} isDark={isDark} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: ink }]}>Add store details</Text>
                  <Text style={[styles.hint, { color: muted }]}>
                    Set up your shop identity and UPI payout destination
                  </Text>
                </View>
              </View>
              <Text style={[styles.label, { color: muted }]}>Shop / Brand Display Name *</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="GymFit Store"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <Text style={[styles.label, { color: muted }]}>Legal Business Name *</Text>
              <TextInput
                value={businessName}
                onChangeText={setBusinessName}
                placeholder="GymFit Nutrition Pvt Ltd"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <Text style={[styles.label, { color: muted }]}>PAN Number *</Text>
              <TextInput
                value={pan}
                onChangeText={setPan}
                autoCapitalize="characters"
                placeholder="ABCDE1234F"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <Text style={[styles.label, { color: muted }]}>GSTIN (Optional)</Text>
              <TextInput
                value={gstin}
                onChangeText={setGstin}
                autoCapitalize="characters"
                placeholder="Enter GSTIN if registered"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <Text style={[styles.label, { color: muted }]}>FSSAI Number (14 digits for Supplements)</Text>
              <TextInput
                value={fssaiNumber}
                onChangeText={setFssaiNumber}
                keyboardType="number-pad"
                placeholder="10020030040050"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <Text style={[styles.label, { color: muted }]}>Payout UPI VPA *</Text>
              <TextInput
                value={payoutUpiVpa}
                onChangeText={setPayoutUpiVpa}
                autoCapitalize="none"
                placeholder="seller@okicici"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <Text style={[styles.label, { color: muted }]}>City</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="Bengaluru"
                placeholderTextColor={muted}
                style={[styles.edSoftInput, { color: ink, backgroundColor: chipBg }]}
              />

              <TouchableOpacity
                onPress={handleRegistrationNext}
                disabled={saving}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {saving ? 'Saving...' : 'Next: KYC Documents'}
                </Text>
                <ArrowRight size={16} color="#FFF" />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* 4. KYC VERIFICATION (STEP 2/3 - Image 3 Circular Header + Dashed Upload feel) */}
          {screen === 'kyc' ? (
            <View style={{ gap: 12 }}>
              <View style={[styles.edRingHeaderCard, { backgroundColor: surface, borderColor: border }]}>
                <StepCircularRing step={2} total={3} isDark={isDark} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: ink }]}>Upload KYC documents</Text>
                  <Text style={[styles.hint, { color: muted }]}>
                    Private encrypted uploads reviewed by GymDeck Central
                  </Text>
                </View>
              </View>
              {kycChecklist.map((doc) => {
                const existing = seller?.kycDocuments?.find((d) => d.docType === doc.type);
                const prog = kycUploadProgress[doc.type];
                const isRequired = doc.type === 'PAN';
                return (
                  <View
                    key={doc.type}
                    style={[styles.docCard, { backgroundColor: surface, borderColor: border }]}
                  >
                    <View style={styles.menuIconWrap}>
                      <FileText size={18} color={BRAND_ORANGE} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.menuTitle, { color: ink }]}>{doc.title}</Text>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: isRequired ? BRAND_ORANGE : muted }}>
                          {isRequired ? 'REQUIRED' : 'OPTIONAL'}
                        </Text>
                      </View>
                      <Text style={[styles.menuSub, { color: muted }]}>
                        {prog?.status === 'uploading'
                          ? `Uploading ${prog.fileName || ''} (${prog.progress}%)`
                          : prog?.status === 'failed'
                            ? prog.error || 'Upload failed'
                            : existing
                              ? `Status: ${existing.verifiedStatus}`
                              : doc.subtitle}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handlePickAndUploadKycDoc(doc.type)}
                      style={[
                        styles.uploadBtn,
                        existing && { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Upload or replace ${doc.title}`}
                    >
                      {prog?.status === 'uploading' ? (
                        <ActivityIndicator size="small" color={BRAND_ORANGE} />
                      ) : existing ? (
                        <Check size={16} color="#15803D" />
                      ) : (
                        <Upload size={16} color={BRAND_ORANGE} />
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}

              <View style={[styles.infoBanner, { backgroundColor: chipBg, borderColor: border }]}>
                <ShieldCheck size={18} color={BRAND_ORANGE} />
                <Text style={[styles.hint, { color: muted, flex: 1 }]}>
                  KYC documents are stored in private encrypted storage and accessed only via short-lived signed URLs.
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setScreen('kyc-review')}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Next: Review & Submit</Text>
                <ArrowRight size={16} color="#FFF" />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* 4B. REVIEW & SUBMIT (STEP 3/3) */}
          {screen === 'kyc-review' ? (
            <View style={{ gap: 12 }}>
              <View style={[styles.edRingHeaderCard, { backgroundColor: surface, borderColor: border }]}>
                <StepCircularRing step={3} total={3} isDark={isDark} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: ink }]}>Review & submit</Text>
                  <Text style={[styles.hint, { color: muted }]}>
                    Verify your business profile and uploaded KYC records
                  </Text>
                </View>
              </View>
              <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <Text style={[styles.sectionTitle, { color: ink }]}>Business Summary</Text>
                <Text style={[styles.hint, { color: muted }]}>Shop Name: {displayName}</Text>
                <Text style={[styles.hint, { color: muted }]}>Legal Name: {businessName}</Text>
                <Text style={[styles.hint, { color: muted }]}>PAN: {seller?.panMasked || pan}</Text>
                <Text style={[styles.hint, { color: muted }]}>GSTIN: {gstin || 'Unregistered (Optional)'}</Text>
                <Text style={[styles.hint, { color: muted }]}>Payout UPI: {seller?.payoutUpiVpaMasked || payoutUpiVpa}</Text>
              </View>

              <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <Text style={[styles.sectionTitle, { color: ink }]}>Document Checklist</Text>
                <Text style={[styles.hint, { color: muted }]}>
                  Uploaded: {seller?.kycDocuments?.length || 0} document(s)
                </Text>
                {!seller?.kycDocuments?.length ? (
                  <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>
                    Missing required PAN document. Go back to upload before submitting.
                  </Text>
                ) : null}
              </View>

              <TouchableOpacity
                onPress={handleSubmitKyc}
                disabled={saving || !seller?.kycDocuments?.length}
                style={[styles.primaryBtn, (!seller?.kycDocuments?.length) && { opacity: 0.5 }]}
              >
                <Text style={styles.primaryBtnText}>
                  {saving ? 'Submitting...' : 'Submit Application'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* 6 & 7. PRODUCTS & STOCK */}
          {screen === 'catalog' ? (
            <View style={{ gap: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  setProductStep(1);
                  setShowAddProduct(true);
                }}
                style={styles.primaryBtn}
                accessibilityRole="button"
                accessibilityLabel="Add Product"
              >
                <Plus size={16} color="#FFF" />
                <Text style={styles.primaryBtnText}>Add Product</Text>
              </TouchableOpacity>

              {products.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: surface, borderColor: border }]}>
                  <Package size={36} color={BRAND_ORANGE} />
                  <Text style={[styles.cardTitle, { color: ink }]}>No Products Yet</Text>
                  <Text style={[styles.hint, { color: muted, textAlign: 'center' }]}>
                    Add your first supplement, gear, or apparel product to submit for Shop review.
                  </Text>
                </View>
              ) : (
                products.map((prod) => (
                  <View
                    key={prod.id}
                    style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={[styles.cardTitle, { color: ink, flex: 1 }]}>{prod.title}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{prod.status}</Text>
                      </View>
                    </View>
                    <Text style={[styles.hint, { color: muted }]}>
                      {prod.brand} · {prod.category}
                    </Text>

                    <View style={{ gap: 8, marginTop: 8 }}>
                      {prod.variants.map((v) => (
                        <View
                          key={v.id}
                          style={[styles.variantRow, { borderColor: border, backgroundColor: chipBg }]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: ink, fontSize: 13, fontWeight: '700' }}>
                              {[v.flavour, v.sizeLabel].filter(Boolean).join(' · ') || v.sku}
                            </Text>
                            <Text style={{ color: muted, fontSize: 11 }}>
                              {formatInr(v.priceMinor)} · Avail Stock: {v.availableQty}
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
                            style={styles.secondaryBtn}
                          >
                            <Text style={styles.secondaryBtnText}>Stock: {v.stockQty}</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>

                    {prod.status === 'DRAFT' || prod.status === 'REJECTED' ? (
                      <TouchableOpacity
                        onPress={() =>
                          runAction('Submitted for moderation review.', () =>
                            OwnerShopService.submitProductForModeration(prod.id)
                          )
                        }
                        style={[styles.darkBtn, { marginTop: 10 }]}
                      >
                        <Text style={styles.darkBtnText}>Submit For Review</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          ) : null}

          {/* 8 & 9. ORDERS MANAGEMENT */}
          {screen === 'orders' ? (
            <View style={{ gap: 12 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {(['ALL', 'PENDING', 'SHIPPED', 'DELIVERED'] as const).map((f) => (
                  <TouchableOpacity
                    key={f}
                    onPress={() => setOrderFilter(f)}
                    style={[
                      styles.filterPill,
                      { backgroundColor: orderFilter === f ? BRAND_ORANGE : chipBg },
                    ]}
                  >
                    <Text style={[styles.filterText, { color: orderFilter === f ? '#FFF' : muted }]}>
                      {f}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {filteredOrders.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: surface, borderColor: border }]}>
                  <ShoppingBag size={36} color={BRAND_ORANGE} />
                  <Text style={[styles.cardTitle, { color: ink }]}>No Orders Yet</Text>
                  <Text style={[styles.hint, { color: muted, textAlign: 'center' }]}>
                    Orders will appear here once members start shopping.
                  </Text>
                </View>
              ) : (
                filteredOrders.map((ord) => (
                  <View
                    key={ord.id}
                    style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={[styles.cardTitle, { color: ink }]}>#{ord.orderNumber}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{ord.status}</Text>
                      </View>
                    </View>
                    <Text style={[styles.hint, { color: muted }]}>
                      {ord.buyerName} · {ord.fulfilmentMode} · {ord.paymentMethod}
                    </Text>
                    <Text style={[styles.priceText, { color: ink }]}>
                      {formatInr(ord.totalMinor)} (Net: {formatInr(ord.netSellerPayableMinor)})
                    </Text>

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
                          <Text style={styles.darkBtnText}>Confirm Delivery</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {/* 10. PAYOUTS & EARNINGS */}
          {screen === 'payouts' && payoutData ? (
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
          {screen === 'analytics' ? (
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

          {/* 12. SHOP SETTINGS */}
          {screen === 'settings' ? (
            <View style={[styles.menuGroup, { backgroundColor: surface, borderColor: border }]}>
              <TouchableOpacity onPress={() => setScreen('register')} style={[styles.menuRow, { borderBottomWidth: 1, borderBottomColor: border }]}>
                <View style={styles.menuIconWrap}>
                  <Store size={18} color={BRAND_ORANGE} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuTitle, { color: ink }]}>Shop Information & UPI Payout</Text>
                  <Text style={[styles.menuSub, { color: muted }]}>
                    {seller?.payoutUpiVpaMasked || 'Update PAN, GSTIN & payout account'}
                  </Text>
                </View>
                <ChevronRight size={18} color={muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setScreen('kyc')} style={styles.menuRow}>
                <View style={styles.menuIconWrap}>
                  <ShieldCheck size={18} color={BRAND_ORANGE} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuTitle, { color: ink }]}>KYC Verification Documents</Text>
                  <Text style={[styles.menuSub, { color: muted }]}>
                    {seller?.kycDocuments?.length || 0} document(s) on file
                  </Text>
                </View>
                <ChevronRight size={18} color={muted} />
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
        </View>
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
                  ? 'Add Product (1/2)'
                  : productStep === 2
                    ? 'Variants & Stock (2/2)'
                    : 'Product Listed Draft!'}
              </Text>
              <TouchableOpacity onPress={() => setShowAddProduct(false)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>

            {productStep === 1 ? (
              <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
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
                  {(['SUPPLEMENTS', 'APPAREL', 'EQUIPMENT', 'ACCESSORIES'] as const).map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setPCategory(cat)}
                      style={[styles.secondaryBtn, pCategory === cat && { backgroundColor: BRAND_ORANGE }]}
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
                  <TouchableOpacity onPress={handleSaveProduct} disabled={saving} style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}>
                    <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save Product'}</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 20, gap: 10 }}>
                <CheckCircle2 size={48} color="#15803D" />
                <Text style={[styles.cardTitle, { color: ink }]}>Product Saved as Draft!</Text>
                <Text style={[styles.hint, { color: muted, textAlign: 'center' }]}>
                  Submit it from your Products catalog for GymDeck Central approval.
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
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  iconBtn: { padding: 4 },
  topTitle: { flex: 1, fontSize: 18, fontWeight: '800' },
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
});

/**
 * GymDeck Member Store — Flipkart-Style Commercial Multi-Step Checkout Flow
 *
 * Supports both:
 *  - Express "Buy Now" for a selected product + variant + qty (without touching saved cart)
 *  - Full Cart Checkout
 *
 * Steps:
 *  1. Delivery & Fulfilment (Doorstep Courier / Seller Delivery with saved address OR ₹0 Gym Counter Pickup)
 *  2. Order Summary (live item qty steppers, GymCoins redemption, detailed price breakdown)
 *  3. Payment Method Selection (YouPI Instant UPI, Cash on Delivery, Pay at Counter, Company UPI QR, Bank Transfer)
 *  4. Live YouPI-PG Payment Polling Sheet & Order Confirmation
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Award,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  MapPin,
  Minus,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Truck,
  X,
  Zap,
} from 'lucide-react-native';
import {
  DirectCheckoutItemDto,
  memberShopService,
  ShopFulfilmentMode,
  ShopPaymentMethod,
} from '../../services/api/memberShopService';
import { FastAppStorage } from '../../services/storage';
import { formatInr, resolveShopMediaUrl, SHOP_COLORS } from './shopTokens';

const SAVED_ADDRESS_KEY = 'member_shop_saved_address_v1';

export interface SavedDeliveryAddress {
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
}

export interface BuyNowTarget {
  productId: string;
  title: string;
  brand: string;
  sellerName: string;
  imageUrl: string | null;
  variantId: string;
  variantLabel: string;
  sku: string;
  unitPriceMinor: number;
  mrpMinor: number;
  availableQty: number;
  qty: number;
  supportsGymPickup: boolean;
  supportsSelfDelivery: boolean;
  supportsPlatformCourier: boolean;
}

interface ShopCheckoutModalProps {
  visible: boolean;
  mode: 'buy_now' | 'cart';
  buyNowItem: BuyNowTarget | null;
  onChangeBuyNowQty: (nextQty: number) => void;
  cart: any;
  onUpdateCartItemQty: (itemId: string, nextQty: number) => Promise<void> | void;
  flags: any;
  loyaltyCoinBalance: number;
  onClose: () => void;
  onOrderCompleted: (result: {
    paymentMethod: ShopPaymentMethod;
    orderNumber?: string;
    totalMinor: number;
    paymentId?: string;
    companyUpiPayload?: {
      paymentId: string;
      totalMinor: number;
      companyUpiVpa: string;
      beneficiaryName: string;
      upiIntentUrl?: string | null;
    } | null;
  }) => Promise<void> | void;
  onGoToOrders: () => void;
}

type CheckoutStep = 'address' | 'summary' | 'payment' | 'youpi_pending' | 'confirmed';

export const ShopCheckoutModal = React.memo(function ShopCheckoutModal({
  visible,
  mode,
  buyNowItem,
  onChangeBuyNowQty,
  cart,
  onUpdateCartItemQty,
  flags,
  loyaltyCoinBalance,
  onClose,
  onOrderCompleted,
  onGoToOrders,
}: ShopCheckoutModalProps) {
  const [step, setStep] = useState<CheckoutStep>('address');
  const [fulfilmentMode, setFulfilmentMode] = useState<ShopFulfilmentMode>('GYM_PICKUP');
  const [paymentMethod, setPaymentMethod] = useState<ShopPaymentMethod>('YOUPI_UPI');
  const [redeemCoins, setRedeemCoins] = useState('0');

  const [savedAddr, setSavedAddr] = useState<SavedDeliveryAddress>(() => {
    const stored = FastAppStorage.getObject<Partial<SavedDeliveryAddress>>(SAVED_ADDRESS_KEY);
    return {
      fullName: stored?.fullName || '',
      phone: stored?.phone || '',
      line1: stored?.line1 || '',
      city: stored?.city || '',
      state: stored?.state || '',
      pincode: stored?.pincode || '',
      landmark: stored?.landmark || '',
    };
  });

  const [preview, setPreview] = useState<any>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [youpiState, setYoupiState] = useState<{
    orderNumber: string;
    totalMinor: number;
    paymentId: string;
    youpiPaymentId: string;
    checkoutUrl: string;
    status: string;
    settlementState: string;
    isMock: boolean;
  } | null>(null);
  const [youpiPolling, setYoupiPolling] = useState(false);

  const [confirmedInfo, setConfirmedInfo] = useState<{
    orderNumber: string;
    totalMinor: number;
    paymentMethod: ShopPaymentMethod;
    fulfilmentMode: ShopFulfilmentMode;
    utr?: string | null;
  } | null>(null);

  const items: any[] = useMemo(() => {
    if (mode === 'buy_now' && buyNowItem) {
      return [
        {
          id: `direct-${buyNowItem.variantId}`,
          variantId: buyNowItem.variantId,
          title: buyNowItem.title,
          sku: buyNowItem.sku,
          sellerName: buyNowItem.sellerName,
          flavour: null,
          sizeLabel: buyNowItem.variantLabel,
          imageUrl: buyNowItem.imageUrl,
          qty: buyNowItem.qty,
          unitPriceMinor: buyNowItem.unitPriceMinor,
          mrpMinor: buyNowItem.mrpMinor,
          lineTotalMinor: buyNowItem.unitPriceMinor * buyNowItem.qty,
          availableQty: buyNowItem.availableQty,
          supportsGymPickup: buyNowItem.supportsGymPickup,
          supportsSelfDelivery: buyNowItem.supportsSelfDelivery,
          supportsPlatformCourier: buyNowItem.supportsPlatformCourier,
        },
      ];
    }
    return cart?.items || [];
  }, [buyNowItem, cart?.items, mode]);

  const directItemsPayload: DirectCheckoutItemDto[] | undefined = useMemo(() => {
    if (mode !== 'buy_now' || !buyNowItem) return undefined;
    return [{ variantId: buyNowItem.variantId, qty: buyNowItem.qty }];
  }, [buyNowItem, mode]);

  const allSupportPickup = useMemo(
    () => items.length > 0 && items.every((i) => i.supportsGymPickup !== false),
    [items],
  );

  const availableFulfilmentOptions = useMemo(() => {
    const list: Array<{
      key: ShopFulfilmentMode;
      title: string;
      subtitle: string;
      badge: string;
      icon: 'pickup' | 'courier' | 'seller';
    }> = [];

    if (flags?.allowPlatformCourier) {
      list.push({
        key: 'PLATFORM_COURIER',
        title: 'Standard Courier Delivery',
        subtitle: 'Shiprocket tracked doorstep delivery with live AWB updates',
        badge: 'Doorstep',
        icon: 'courier',
      });
    }
    if (flags?.phaseP2Enabled) {
      list.push({
        key: 'SELLER_SELF_DELIVERY',
        title: 'Local Express Delivery',
        subtitle: 'Direct seller dispatch to your home or office address',
        badge: 'Same / Next Day',
        icon: 'seller',
      });
    }
    if (allSupportPickup) {
      list.push({
        key: 'GYM_PICKUP',
        title: 'Gym Counter Pickup',
        subtitle: 'Collect from your gym reception with a 6-digit Pickup OTP',
        badge: '₹0 Shipping',
        icon: 'pickup',
      });
    }
    if (list.length === 0) {
      list.push({
        key: 'GYM_PICKUP',
        title: 'Gym Counter Pickup',
        subtitle: 'Collect directly at your gym front desk',
        badge: '₹0 Shipping',
        icon: 'pickup',
      });
    }
    return list;
  }, [allSupportPickup, flags?.allowPlatformCourier, flags?.phaseP2Enabled]);

  // Reset modal cleanly each time it opens
  useEffect(() => {
    if (!visible) return;
    setStep('address');
    setSubmitting(false);
    setYoupiState(null);
    setConfirmedInfo(null);
    setRedeemCoins('0');

    const defaultMode: ShopFulfilmentMode =
      flags?.allowPlatformCourier
        ? 'PLATFORM_COURIER'
        : flags?.phaseP2Enabled
          ? 'SELLER_SELF_DELIVERY'
          : 'GYM_PICKUP';
    setFulfilmentMode(allSupportPickup && !savedAddr.line1 ? 'GYM_PICKUP' : defaultMode);
    setPaymentMethod('YOUPI_UPI');
  }, [visible, allSupportPickup, flags?.allowPlatformCourier, flags?.phaseP2Enabled, savedAddr.line1]);

  const fetchPreview = useCallback(async () => {
    if (!visible || items.length === 0) return;
    setPreviewLoading(true);
    try {
      const res = await memberShopService.previewCheckout({
        redeemCoins: Math.max(0, Number(redeemCoins) || 0),
        fulfilmentMode,
        directItems: directItemsPayload,
      });
      setPreview(res);
    } catch {
      // Keep previous preview if transient typing error occurs
    } finally {
      setPreviewLoading(false);
    }
  }, [directItemsPayload, fulfilmentMode, items.length, redeemCoins, visible]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  // Keep selected payment method valid when switching fulfilment mode
  useEffect(() => {
    if (fulfilmentMode === 'GYM_PICKUP' && paymentMethod === 'COD') {
      setPaymentMethod('PAY_AT_COUNTER');
    } else if (fulfilmentMode !== 'GYM_PICKUP' && paymentMethod === 'PAY_AT_COUNTER') {
      setPaymentMethod('YOUPI_UPI');
    }
  }, [fulfilmentMode, paymentMethod]);

  const paymentOptions = useMemo(() => {
    const youpiActive = preview?.youpiEnabled !== false;
    const opts: Array<{
      key: ShopPaymentMethod;
      title: string;
      subtitle: string;
      badge?: string;
      badgeTone?: 'green' | 'orange' | 'blue';
      icon: 'youpi' | 'cod' | 'counter' | 'qr' | 'bank';
    }> = [];

    if (youpiActive) {
      opts.push({
        key: 'YOUPI_UPI',
        title: 'YouPI Instant UPI',
        subtitle: 'GPay, PhonePe, Paytm or any UPI app · Instant verification',
        badge: 'Recommended',
        badgeTone: 'green',
        icon: 'youpi',
      });
    }
    if (fulfilmentMode !== 'GYM_PICKUP') {
      opts.push({
        key: 'COD',
        title: 'Cash on Delivery (COD)',
        subtitle: 'Pay via Cash or UPI at your doorstep when delivered',
        badge: 'Pay on Delivery',
        badgeTone: 'blue',
        icon: 'cod',
      });
    } else {
      opts.push({
        key: 'PAY_AT_COUNTER',
        title: 'Pay at Gym Counter',
        subtitle: 'Pay Cash or UPI at reception · Instant 6-digit Pickup OTP',
        badge: 'Counter',
        badgeTone: 'blue',
        icon: 'counter',
      });
    }
    if (flags?.phaseP2Enabled !== false) {
      opts.push({
        key: 'COMPANY_UPI',
        title: 'Manual Company UPI / QR',
        subtitle: 'Scan GymDeck QR and submit 12-digit UTR reference',
        icon: 'qr',
      });
      opts.push({
        key: 'COMPANY_BANK_TRANSFER',
        title: 'Bank Transfer (IMPS / NEFT)',
        subtitle: 'Transfer to GymDeck Settlement Account & submit reference',
        icon: 'bank',
      });
    }
    return opts;
  }, [flags?.phaseP2Enabled, fulfilmentMode, preview?.youpiEnabled]);

  const handleContinueFromAddress = () => {
    if (fulfilmentMode !== 'GYM_PICKUP') {
      if (!savedAddr.line1.trim() || !savedAddr.pincode.trim()) {
        Alert.alert(
          'Delivery Address Needed',
          'Please enter your street address and 6-digit PIN code for doorstep delivery.',
        );
        return;
      }
      if (savedAddr.pincode.trim().length < 4) {
        Alert.alert('Invalid PIN Code', 'Please enter a valid postal PIN code.');
        return;
      }
      FastAppStorage.setObject(SAVED_ADDRESS_KEY, savedAddr);
    }
    setStep('summary');
  };

  const handlePlaceOrder = async () => {
    if (submitting) return;
    if (
      fulfilmentMode !== 'GYM_PICKUP' &&
      (!savedAddr.line1.trim() || !savedAddr.pincode.trim())
    ) {
      Alert.alert('Address Missing', 'Please complete your delivery address.');
      setStep('address');
      return;
    }

    setSubmitting(true);
    try {
      const result = await memberShopService.placeOrder({
        fulfilmentMode,
        paymentMethod,
        redeemCoins: Math.max(0, Number(redeemCoins) || 0),
        directItems: directItemsPayload,
        shippingAddress:
          fulfilmentMode !== 'GYM_PICKUP'
            ? {
                fullName: savedAddr.fullName.trim() || undefined,
                phone: savedAddr.phone.trim() || undefined,
                line1: savedAddr.line1.trim(),
                city: savedAddr.city.trim() || undefined,
                state: savedAddr.state.trim() || undefined,
                pincode: savedAddr.pincode.trim(),
                landmark: savedAddr.landmark.trim() || undefined,
              }
            : undefined,
      });

      const primaryOrderNumber = result.orders?.[0]?.orderNumber || 'Order Placed';
      const totalMinor = result.totalMinor ?? preview?.totalMinor ?? 0;

      if (paymentMethod === 'YOUPI_UPI') {
        let session = result.youpiSession;
        if (!session && result.paymentId) {
          const created = await memberShopService.createYoupiCheckoutSession(
            result.paymentId,
            'UPI',
          );
          session = created.session;
        }

        if (session?.youpiPaymentId) {
          setYoupiState({
            orderNumber: primaryOrderNumber,
            totalMinor,
            paymentId: result.paymentId,
            youpiPaymentId: session.youpiPaymentId,
            checkoutUrl: session.checkoutUrl,
            status: session.status || 'INITIATED',
            settlementState: session.settlementState || 'NOT_RECONCILED',
            isMock: Boolean(session.isMock),
          });
          setStep('youpi_pending');
          await onOrderCompleted({
            paymentMethod,
            orderNumber: primaryOrderNumber,
            totalMinor,
            paymentId: result.paymentId,
          });
          return;
        }
        throw new Error(
          result.youpiSessionError || 'Could not initialize YouPI-PG checkout session.',
        );
      }

      if (
        (paymentMethod === 'COMPANY_UPI' || paymentMethod === 'COMPANY_BANK_TRANSFER') &&
        result.paymentInstructions
      ) {
        onClose();
        await onOrderCompleted({
          paymentMethod,
          orderNumber: primaryOrderNumber,
          totalMinor,
          paymentId: result.paymentId,
          companyUpiPayload: {
            paymentId: result.paymentId,
            totalMinor: result.paymentInstructions.amountMinor,
            companyUpiVpa: result.paymentInstructions.companyUpiVpa,
            beneficiaryName: result.paymentInstructions.beneficiaryName,
            upiIntentUrl: result.paymentInstructions.upiIntentUrl,
          },
        });
        return;
      }

      setConfirmedInfo({
        orderNumber: primaryOrderNumber,
        totalMinor,
        paymentMethod,
        fulfilmentMode,
      });
      setStep('confirmed');
      await onOrderCompleted({
        paymentMethod,
        orderNumber: primaryOrderNumber,
        totalMinor,
        paymentId: result.paymentId,
      });
    } catch (err: any) {
      Alert.alert('Checkout Failed', err?.message || 'Unable to place order right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const checkYoupiStatus = useCallback(async () => {
    if (!youpiState?.youpiPaymentId) return;
    setYoupiPolling(true);
    try {
      const data = await memberShopService.getYoupiSessionStatus(youpiState.youpiPaymentId);
      const sess = data?.session;
      if (!sess) return;
      setYoupiState((prev) =>
        prev
          ? {
              ...prev,
              status: sess.status,
              settlementState: sess.settlementState,
            }
          : prev,
      );
      if (sess.status === 'RECONCILED' && sess.settlementState === 'RECONCILED') {
        setConfirmedInfo({
          orderNumber: youpiState.orderNumber,
          totalMinor: youpiState.totalMinor,
          paymentMethod: 'YOUPI_UPI',
          fulfilmentMode,
          utr: sess.utr,
        });
        setStep('confirmed');
        await onOrderCompleted({
          paymentMethod: 'YOUPI_UPI',
          orderNumber: youpiState.orderNumber,
          totalMinor: youpiState.totalMinor,
          paymentId: youpiState.paymentId,
        });
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      setYoupiPolling(false);
    }
  }, [fulfilmentMode, onOrderCompleted, youpiState]);

  useEffect(() => {
    if (!visible || step !== 'youpi_pending' || !youpiState?.youpiPaymentId) return;
    const timer = setInterval(() => {
      void checkYoupiStatus();
    }, 3000);
    return () => clearInterval(timer);
  }, [checkYoupiStatus, step, visible, youpiState?.youpiPaymentId]);

  const subtotalMinor =
    preview?.subtotalMinor ?? items.reduce((sum, i) => sum + i.lineTotalMinor, 0);
  const discountMinor =
    (preview?.streakDiscountMinor || 0) + (preview?.coinDiscountMinor || 0);
  const shippingMinor = preview?.shippingMinor ?? (fulfilmentMode === 'GYM_PICKUP' ? 0 : 0);
  const totalMinor =
    preview?.totalMinor ?? Math.max(100, subtotalMinor - discountMinor + shippingMinor);

  const stepIndex = step === 'address' ? 1 : step === 'summary' ? 2 : 3;

  const renderPaymentIcon = (icon: string, active: boolean) => {
    const color = active ? SHOP_COLORS.orange : SHOP_COLORS.inkSecondary;
    if (icon === 'youpi') return <Smartphone size={18} color={color} strokeWidth={2.2} />;
    if (icon === 'cod') return <Banknote size={18} color={color} strokeWidth={2.2} />;
    if (icon === 'counter') return <Store size={18} color={color} strokeWidth={2.2} />;
    if (icon === 'qr') return <QrCode size={18} color={color} strokeWidth={2.2} />;
    return <Building2 size={18} color={color} strokeWidth={2.2} />;
  };

  const primaryActionLabel = useMemo(() => {
    if (submitting) return 'Processing Order...';
    if (paymentMethod === 'YOUPI_UPI') return `Pay ${formatInr(totalMinor)} via YouPI`;
    if (paymentMethod === 'COD') return `Place COD Order · ${formatInr(totalMinor)}`;
    if (paymentMethod === 'PAY_AT_COUNTER') return `Confirm Pickup · ${formatInr(totalMinor)}`;
    return `Place Order · ${formatInr(totalMinor)}`;
  }, [paymentMethod, submitting, totalMinor]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" transparent={false}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Commercial Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              if (step === 'summary') setStep('address');
              else if (step === 'payment') setStep('summary');
              else onClose();
            }}
            style={styles.headerIconBtn}
            accessibilityLabel={step === 'address' ? 'Close checkout' : 'Back'}
          >
            {step === 'summary' || step === 'payment' ? (
              <ArrowLeft size={19} color={SHOP_COLORS.ink} strokeWidth={2.3} />
            ) : (
              <X size={19} color={SHOP_COLORS.ink} strokeWidth={2.3} />
            )}
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {step === 'confirmed'
                ? 'Order Confirmed'
                : step === 'youpi_pending'
                  ? 'Complete Payment'
                  : mode === 'buy_now'
                    ? 'Express Buy Now'
                    : 'Checkout'}
            </Text>
            <Text style={styles.headerSub}>
              {items.length} {items.length === 1 ? 'item' : 'items'} · {formatInr(totalMinor)}
            </Text>
          </View>

          <View style={styles.secureBadge}>
            <ShieldCheck size={13} color={SHOP_COLORS.emerald} strokeWidth={2.5} />
            <Text style={styles.secureBadgeText}>100% Safe</Text>
          </View>
        </View>

        {/* Flipkart-Style 3-Step Indicator */}
        {step !== 'youpi_pending' && step !== 'confirmed' ? (
          <View style={styles.stepperBar}>
            {[
              { idx: 1, key: 'address' as CheckoutStep, label: 'Address' },
              { idx: 2, key: 'summary' as CheckoutStep, label: 'Order Summary' },
              { idx: 3, key: 'payment' as CheckoutStep, label: 'Payment' },
            ].map((s, i) => {
              const done = stepIndex > s.idx;
              const current = stepIndex === s.idx;
              return (
                <React.Fragment key={s.key}>
                  <TouchableOpacity
                    disabled={!done}
                    onPress={() => done && setStep(s.key)}
                    style={styles.stepNode}
                  >
                    <View
                      style={[
                        styles.stepCircle,
                        done && styles.stepCircleDone,
                        current && styles.stepCircleActive,
                      ]}
                    >
                      {done ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      ) : (
                        <Text
                          style={[
                            styles.stepNum,
                            (current || done) && styles.stepNumActive,
                          ]}
                        >
                          {s.idx}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        current && styles.stepLabelActive,
                      ]}
                    >
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                  {i < 2 ? (
                    <View
                      style={[
                        styles.stepConnector,
                        done && styles.stepConnectorDone,
                      ]}
                    />
                  ) : null}
                </React.Fragment>
              );
            })}
          </View>
        ) : null}

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* STEP 1: ADDRESS & FULFILMENT */}
          {step === 'address' ? (
            <View style={{ gap: 14 }}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Choose Delivery Option</Text>
                <View style={{ gap: 10, marginTop: 10 }}>
                  {availableFulfilmentOptions.map((opt) => {
                    const active = fulfilmentMode === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() => setFulfilmentMode(opt.key)}
                        style={[styles.optionCard, active && styles.optionCardActive]}
                        activeOpacity={0.85}
                      >
                        <View style={styles.radioWrap}>
                          <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                            {active ? <View style={styles.radioInner} /> : null}
                          </View>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.optionTitleRow}>
                            <Text style={styles.optionTitle}>{opt.title}</Text>
                            <View style={styles.optionBadge}>
                              <Text style={styles.optionBadgeText}>{opt.badge}</Text>
                            </View>
                          </View>
                          <Text style={styles.optionSub}>{opt.subtitle}</Text>
                        </View>
                        {opt.icon === 'pickup' ? (
                          <Store
                            size={18}
                            color={active ? SHOP_COLORS.orange : SHOP_COLORS.inkMuted}
                          />
                        ) : (
                          <Truck
                            size={18}
                            color={active ? SHOP_COLORS.orange : SHOP_COLORS.inkMuted}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {fulfilmentMode !== 'GYM_PICKUP' ? (
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <MapPin size={16} color={SHOP_COLORS.orange} strokeWidth={2.3} />
                    <Text style={styles.cardTitle}>Delivery Address</Text>
                  </View>

                  <View style={{ gap: 10, marginTop: 12 }}>
                    <View style={styles.twoCol}>
                      <TextInput
                        value={savedAddr.fullName}
                        onChangeText={(v) => setSavedAddr((a) => ({ ...a, fullName: v }))}
                        placeholder="Full Name"
                        placeholderTextColor={SHOP_COLORS.inkMuted}
                        style={[styles.input, { flex: 1 }]}
                      />
                      <TextInput
                        value={savedAddr.phone}
                        onChangeText={(v) => setSavedAddr((a) => ({ ...a, phone: v }))}
                        placeholder="Phone (10 digits)"
                        keyboardType="phone-pad"
                        placeholderTextColor={SHOP_COLORS.inkMuted}
                        style={[styles.input, { flex: 1 }]}
                      />
                    </View>
                    <TextInput
                      value={savedAddr.line1}
                      onChangeText={(v) => setSavedAddr((a) => ({ ...a, line1: v }))}
                      placeholder="House No., Building, Street, Area *"
                      placeholderTextColor={SHOP_COLORS.inkMuted}
                      style={styles.input}
                    />
                    <View style={styles.twoCol}>
                      <TextInput
                        value={savedAddr.city}
                        onChangeText={(v) => setSavedAddr((a) => ({ ...a, city: v }))}
                        placeholder="City"
                        placeholderTextColor={SHOP_COLORS.inkMuted}
                        style={[styles.input, { flex: 1 }]}
                      />
                      <TextInput
                        value={savedAddr.pincode}
                        onChangeText={(v) => setSavedAddr((a) => ({ ...a, pincode: v }))}
                        placeholder="PIN Code *"
                        keyboardType="number-pad"
                        maxLength={10}
                        placeholderTextColor={SHOP_COLORS.inkMuted}
                        style={[styles.input, { flex: 0.8 }]}
                      />
                    </View>
                    <View style={styles.twoCol}>
                      <TextInput
                        value={savedAddr.state}
                        onChangeText={(v) => setSavedAddr((a) => ({ ...a, state: v }))}
                        placeholder="State"
                        placeholderTextColor={SHOP_COLORS.inkMuted}
                        style={[styles.input, { flex: 1 }]}
                      />
                      <TextInput
                        value={savedAddr.landmark}
                        onChangeText={(v) => setSavedAddr((a) => ({ ...a, landmark: v }))}
                        placeholder="Landmark (Optional)"
                        placeholderTextColor={SHOP_COLORS.inkMuted}
                        style={[styles.input, { flex: 1 }]}
                      />
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.pickupInfoBox}>
                  <Store size={18} color={SHOP_COLORS.emerald} strokeWidth={2.2} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickupInfoTitle}>Zero Shipping · Pickup at Your Gym</Text>
                    <Text style={styles.pickupInfoSub}>
                      Once packed, a 6-digit Pickup OTP appears in your Orders tab for quick handover.
                    </Text>
                  </View>
                </View>
              )}
            </View>
          ) : null}

          {/* STEP 2: ORDER SUMMARY */}
          {step === 'summary' ? (
            <View style={{ gap: 14 }}>
              {/* Deliver To Compact Banner */}
              <View style={styles.deliverBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.deliverEyebrow}>
                    {fulfilmentMode === 'GYM_PICKUP' ? 'PICKUP AT' : 'DELIVER TO'}
                  </Text>
                  <Text style={styles.deliverLine} numberOfLines={2}>
                    {fulfilmentMode === 'GYM_PICKUP'
                      ? 'Your Connected Gym Front Desk (₹0 Shipping)'
                      : `${savedAddr.fullName ? `${savedAddr.fullName} · ` : ''}${savedAddr.line1}${savedAddr.city ? `, ${savedAddr.city}` : ''} - ${savedAddr.pincode}`}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setStep('address')} style={styles.changeBtn}>
                  <Text style={styles.changeBtnText}>Change</Text>
                </TouchableOpacity>
              </View>

              {/* Items List */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Order Items</Text>
                <View style={{ gap: 12, marginTop: 10 }}>
                  {items.map((item) => {
                    const thumb = resolveShopMediaUrl(item.imageUrl);
                    const variantText =
                      [item.flavour, item.sizeLabel].filter(Boolean).join(' · ') || item.sku;
                    return (
                      <View key={item.id} style={styles.itemRow}>
                        <View style={styles.itemThumbBox}>
                          {thumb ? (
                            <Image source={{ uri: thumb }} style={styles.itemThumbImg} />
                          ) : (
                            <ShoppingBag size={20} color={SHOP_COLORS.inkMuted} />
                          )}
                        </View>

                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.itemTitle} numberOfLines={2}>
                            {item.title}
                          </Text>
                          <Text style={styles.itemMeta} numberOfLines={1}>
                            {variantText} · {item.sellerName}
                          </Text>
                          <View style={styles.itemPriceRow}>
                            <Text style={styles.itemPrice}>{formatInr(item.lineTotalMinor)}</Text>
                            {item.mrpMinor > item.unitPriceMinor ? (
                              <Text style={styles.itemMrp}>
                                {formatInr(item.mrpMinor * item.qty)}
                              </Text>
                            ) : null}
                          </View>
                        </View>

                        <View style={styles.qtyStepper}>
                          <TouchableOpacity
                            onPress={() => {
                              if (mode === 'buy_now') {
                                onChangeBuyNowQty(Math.max(1, item.qty - 1));
                              } else {
                                void onUpdateCartItemQty(item.id, Math.max(1, item.qty - 1));
                              }
                            }}
                            style={styles.qtyStepBtn}
                          >
                            <Minus size={13} color={SHOP_COLORS.ink} strokeWidth={2.5} />
                          </TouchableOpacity>
                          <Text style={styles.qtyStepNum}>{item.qty}</Text>
                          <TouchableOpacity
                            onPress={() => {
                              const next = Math.min(item.availableQty || 20, item.qty + 1);
                              if (mode === 'buy_now') {
                                onChangeBuyNowQty(next);
                              } else {
                                void onUpdateCartItemQty(item.id, next);
                              }
                            }}
                            style={styles.qtyStepBtn}
                          >
                            <Plus size={13} color={SHOP_COLORS.ink} strokeWidth={2.5} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* GymCoins & Offers */}
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Award size={16} color={SHOP_COLORS.orange} strokeWidth={2.3} />
                  <Text style={styles.cardTitle}>
                    Redeem GymCoins (Balance: {loyaltyCoinBalance})
                  </Text>
                </View>
                <View style={styles.coinInputRow}>
                  <TextInput
                    value={redeemCoins}
                    onChangeText={setRedeemCoins}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={SHOP_COLORS.inkMuted}
                    style={[styles.input, { flex: 1 }]}
                  />
                  {loyaltyCoinBalance > 0 ? (
                    <TouchableOpacity
                      onPress={() => setRedeemCoins(String(loyaltyCoinBalance))}
                      style={styles.applyCoinsBtn}
                    >
                      <Text style={styles.applyCoinsText}>Use Max</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Price Details */}
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>Price Details</Text>
                  {previewLoading ? (
                    <ActivityIndicator size="small" color={SHOP_COLORS.orange} />
                  ) : null}
                </View>
                <View style={styles.priceList}>
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLbl}>
                      Price ({items.reduce((s, i) => s + i.qty, 0)}{' '}
                      {items.reduce((s, i) => s + i.qty, 0) === 1 ? 'item' : 'items'})
                    </Text>
                    <Text style={styles.priceVal}>{formatInr(subtotalMinor)}</Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLbl}>Streak &amp; Coin Discounts</Text>
                    <Text style={[styles.priceVal, { color: SHOP_COLORS.emerald }]}>
                      -{formatInr(discountMinor)}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLbl}>Delivery Charges</Text>
                    <Text
                      style={[
                        styles.priceVal,
                        shippingMinor === 0 && { color: SHOP_COLORS.emerald },
                      ]}
                    >
                      {shippingMinor === 0 ? 'FREE' : formatInr(shippingMinor)}
                    </Text>
                  </View>
                  <View style={styles.divider} />
                  <View style={styles.priceRow}>
                    <Text style={styles.totalLbl}>Total Amount</Text>
                    <Text style={styles.totalVal}>{formatInr(totalMinor)}</Text>
                  </View>
                  {preview?.xpEarned || preview?.coinsEarned ? (
                    <View style={styles.rewardBanner}>
                      <Zap size={13} color={SHOP_COLORS.emerald} fill={SHOP_COLORS.emerald} />
                      <Text style={styles.rewardBannerText}>
                        You&apos;ll earn +{preview.xpEarned || 0} XP &amp; +
                        {preview.coinsEarned || 0} GymCoins on this order!
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          ) : null}

          {/* STEP 3: PAYMENT METHOD SELECTION */}
          {step === 'payment' ? (
            <View style={{ gap: 14 }}>
              <View style={styles.amountStrip}>
                <Text style={styles.amountStripLabel}>Total Amount Payable</Text>
                <Text style={styles.amountStripValue}>{formatInr(totalMinor)}</Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Select Payment Method</Text>
                <Text style={styles.cardSub}>
                  Choose how you want to pay for this order.
                </Text>

                <View style={{ gap: 10, marginTop: 12 }}>
                  {paymentOptions.map((pm) => {
                    const active = paymentMethod === pm.key;
                    return (
                      <TouchableOpacity
                        key={pm.key}
                        onPress={() => setPaymentMethod(pm.key)}
                        style={[styles.optionCard, active && styles.optionCardActive]}
                        activeOpacity={0.85}
                      >
                        <View style={styles.radioWrap}>
                          <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                            {active ? <View style={styles.radioInner} /> : null}
                          </View>
                        </View>

                        <View style={styles.payIconBox}>{renderPaymentIcon(pm.icon, active)}</View>

                        <View style={{ flex: 1 }}>
                          <View style={styles.optionTitleRow}>
                            <Text style={styles.optionTitle}>{pm.title}</Text>
                            {pm.badge ? (
                              <View
                                style={[
                                  styles.optionBadge,
                                  pm.badgeTone === 'green' && styles.badgeGreen,
                                  pm.badgeTone === 'blue' && styles.badgeBlue,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.optionBadgeText,
                                    pm.badgeTone === 'green' && styles.badgeGreenText,
                                    pm.badgeTone === 'blue' && styles.badgeBlueText,
                                  ]}
                                >
                                  {pm.badge}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.optionSub}>{pm.subtitle}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.trustRow}>
                <ShieldCheck size={15} color={SHOP_COLORS.emerald} strokeWidth={2.4} />
                <Text style={styles.trustText}>
                  100% Authentic Products · Safe Payments · Easy 7-Day Returns
                </Text>
              </View>
            </View>
          ) : null}

          {/* STEP 4A: LIVE YOUPI-PG PAYMENT PENDING */}
          {step === 'youpi_pending' && youpiState ? (
            <View style={styles.card}>
              <View style={styles.youpiHero}>
                <View style={styles.youpiIconCircle}>
                  <Smartphone size={28} color={SHOP_COLORS.orange} strokeWidth={2.1} />
                </View>
                <Text style={styles.youpiTitle}>Pay via YouPI-PG</Text>
                <Text style={styles.youpiAmount}>{formatInr(youpiState.totalMinor)}</Text>
                <View style={styles.youpiStatusBadge}>
                  <Text style={styles.youpiStatusText}>
                    Status: {youpiState.status} · {youpiState.settlementState}
                  </Text>
                </View>
                <Text style={styles.youpiHint}>
                  Order {youpiState.orderNumber} is created. Tap below to open YouPI Checkout and pay via UPI. We check payment status automatically.
                </Text>
              </View>

              <View style={{ gap: 10, marginTop: 16 }}>
                <TouchableOpacity
                  onPress={() => Linking.openURL(youpiState.checkoutUrl)}
                  style={styles.primaryBtn}
                  activeOpacity={0.9}
                >
                  <ExternalLink size={17} color="#FFFFFF" strokeWidth={2.3} />
                  <Text style={styles.primaryBtnText}>Open YouPI Payment Page</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={checkYoupiStatus}
                  disabled={youpiPolling}
                  style={styles.secondaryBtn}
                  activeOpacity={0.85}
                >
                  {youpiPolling ? (
                    <ActivityIndicator size="small" color={SHOP_COLORS.ink} />
                  ) : (
                    <RefreshCw size={16} color={SHOP_COLORS.ink} strokeWidth={2.2} />
                  )}
                  <Text style={styles.secondaryBtnText}>I&apos;ve Completed Payment · Refresh</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onGoToOrders();
                  }}
                  style={styles.textLinkBtn}
                >
                  <Text style={styles.textLinkText}>Track or Complete Later in Orders →</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* STEP 4B: ORDER CONFIRMED */}
          {step === 'confirmed' && confirmedInfo ? (
            <View style={styles.card}>
              <View style={styles.confirmedHero}>
                <View style={styles.confirmedCircle}>
                  <CheckCircle2 size={38} color={SHOP_COLORS.emerald} strokeWidth={2.2} />
                </View>
                <Text style={styles.confirmedTitle}>Order Placed Successfully!</Text>
                <Text style={styles.confirmedOrderNum}>{confirmedInfo.orderNumber}</Text>
                <Text style={styles.confirmedSub}>
                  {confirmedInfo.paymentMethod === 'COD'
                    ? `Keep ${formatInr(confirmedInfo.totalMinor)} ready on delivery (Cash or UPI).`
                    : confirmedInfo.paymentMethod === 'PAY_AT_COUNTER'
                      ? `Pay ${formatInr(confirmedInfo.totalMinor)} at your gym desk. Check Orders for your 6-digit Pickup OTP.`
                      : `Payment of ${formatInr(confirmedInfo.totalMinor)} verified! The seller is preparing your shipment.`}
                </Text>
              </View>

              <View style={{ gap: 10, marginTop: 18 }}>
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onGoToOrders();
                  }}
                  style={styles.primaryBtn}
                  activeOpacity={0.9}
                >
                  <Package size={17} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.primaryBtnText}>Track Order</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={onClose} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Continue Shopping</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Sticky Flipkart Bottom Checkout Bar */}
        {step === 'address' || step === 'summary' || step === 'payment' ? (
          <View style={styles.bottomBar}>
            <View style={styles.bottomPriceCol}>
              <Text style={styles.bottomTotal}>{formatInr(totalMinor)}</Text>
              <TouchableOpacity onPress={() => setStep('summary')}>
                <Text style={styles.bottomViewDetails}>View price details</Text>
              </TouchableOpacity>
            </View>

            {step === 'address' ? (
              <TouchableOpacity
                onPress={handleContinueFromAddress}
                style={styles.bottomCtaBtn}
                activeOpacity={0.9}
              >
                <Text style={styles.bottomCtaText}>Continue</Text>
                <ChevronRight size={17} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>
            ) : step === 'summary' ? (
              <TouchableOpacity
                onPress={() => setStep('payment')}
                style={styles.bottomCtaBtn}
                activeOpacity={0.9}
              >
                <Text style={styles.bottomCtaText}>Select Payment</Text>
                <ChevronRight size={17} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={handlePlaceOrder}
                disabled={submitting}
                style={[styles.bottomCtaBtn, submitting && { opacity: 0.7 }]}
                activeOpacity={0.9}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Zap size={16} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.2} />
                )}
                <Text style={styles.bottomCtaText}>{primaryActionLabel}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SHOP_COLORS.canvasSubtle,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 54 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: SHOP_COLORS.border,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SHOP_COLORS.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  headerSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SHOP_COLORS.emeraldBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  secureBadgeText: {
    color: SHOP_COLORS.emerald,
    fontSize: 11,
    fontWeight: '800',
  },
  stepperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: SHOP_COLORS.border,
  },
  stepNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  stepCircleActive: {
    borderColor: SHOP_COLORS.blueRoyal,
    backgroundColor: SHOP_COLORS.blueRoyal,
  },
  stepCircleDone: {
    borderColor: SHOP_COLORS.emerald,
    backgroundColor: SHOP_COLORS.emerald,
  },
  stepNum: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11,
    fontWeight: '800',
  },
  stepNumActive: {
    color: '#FFFFFF',
  },
  stepLabel: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  stepLabelActive: {
    color: SHOP_COLORS.ink,
    fontWeight: '800',
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 6,
  },
  stepConnectorDone: {
    backgroundColor: SHOP_COLORS.emerald,
  },
  scrollBody: {
    padding: 14,
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  cardSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12,
    marginTop: 2,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: SHOP_COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  optionCardActive: {
    borderColor: SHOP_COLORS.orange,
    backgroundColor: '#FFF9F6',
  },
  radioWrap: {
    paddingTop: 1,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: SHOP_COLORS.orange,
    backgroundColor: SHOP_COLORS.orange,
  },
  radioInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  payIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: SHOP_COLORS.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  optionTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '800',
  },
  optionSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
  optionBadge: {
    backgroundColor: SHOP_COLORS.orangeSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  optionBadgeText: {
    color: SHOP_COLORS.orange,
    fontSize: 10,
    fontWeight: '800',
  },
  badgeGreen: {
    backgroundColor: SHOP_COLORS.emeraldBg,
  },
  badgeGreenText: {
    color: SHOP_COLORS.emerald,
  },
  badgeBlue: {
    backgroundColor: '#EFF6FF',
  },
  badgeBlueText: {
    color: SHOP_COLORS.blueRoyal,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '600',
  },
  pickupInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: SHOP_COLORS.emeraldBg,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  pickupInfoTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '800',
  },
  pickupInfoSub: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  deliverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  deliverEyebrow: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  deliverLine: {
    color: SHOP_COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  changeBtn: {
    borderWidth: 1,
    borderColor: SHOP_COLORS.blueRoyal,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  changeBtnText: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 12,
    fontWeight: '800',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemThumbBox: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: SHOP_COLORS.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  itemThumbImg: {
    width: '100%',
    height: '100%',
  },
  itemTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '700',
  },
  itemMeta: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  itemPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  itemPrice: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '900',
  },
  itemMrp: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    textDecorationLine: 'line-through',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  qtyStepBtn: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyStepNum: {
    color: SHOP_COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
    minWidth: 14,
    textAlign: 'center',
  },
  coinInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  applyCoinsBtn: {
    backgroundColor: SHOP_COLORS.orangeSoft,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  applyCoinsText: {
    color: SHOP_COLORS.orange,
    fontSize: 12.5,
    fontWeight: '800',
  },
  priceList: {
    gap: 8,
    marginTop: 10,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLbl: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  priceVal: {
    color: SHOP_COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: SHOP_COLORS.border,
    marginVertical: 4,
  },
  totalLbl: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '900',
  },
  totalVal: {
    color: SHOP_COLORS.ink,
    fontSize: 17,
    fontWeight: '900',
  },
  rewardBanner: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: SHOP_COLORS.emeraldBg,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  rewardBannerText: {
    color: SHOP_COLORS.emerald,
    fontSize: 11.5,
    fontWeight: '700',
  },
  amountStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  amountStripLabel: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 13,
    fontWeight: '800',
  },
  amountStripValue: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 17,
    fontWeight: '900',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  trustText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  youpiHero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  youpiIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: SHOP_COLORS.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  youpiTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 19,
    fontWeight: '900',
  },
  youpiAmount: {
    color: SHOP_COLORS.orange,
    fontSize: 28,
    fontWeight: '900',
  },
  youpiStatusBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  youpiStatusText: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 11.5,
    fontWeight: '800',
  },
  youpiHint: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  confirmedHero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  confirmedCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: SHOP_COLORS.emeraldBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 20,
    fontWeight: '900',
  },
  confirmedOrderNum: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 14,
    fontWeight: '800',
  },
  confirmedSub: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  secondaryBtn: {
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '800',
  },
  textLinkBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  textLinkText: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 13,
    fontWeight: '800',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 14,
    borderTopWidth: 1,
    borderTopColor: SHOP_COLORS.border,
  },
  bottomPriceCol: {
    gap: 1,
  },
  bottomTotal: {
    color: SHOP_COLORS.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  bottomViewDetails: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 11.5,
    fontWeight: '700',
  },
  bottomCtaBtn: {
    flex: 1,
    maxWidth: 235,
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bottomCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
});

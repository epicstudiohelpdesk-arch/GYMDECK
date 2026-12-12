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

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  Minus,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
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

export type SellerScreen =
  | 'dashboard'
  | 'become-seller'
  | 'register'
  | 'kyc'
  | 'catalog'
  | 'orders'
  | 'payouts'
  | 'analytics'
  | 'settings';

type OrderFilter = 'ALL' | 'PENDING' | 'SHIPPED' | 'DELIVERED';
type CourierChoice = 'SELLER_OWN' | 'SHIPROCKET' | 'DELHIVERY';
type KycDocType = 'PAN' | 'GST_CERT' | 'FSSAI_LICENSE' | 'CANCELLED_CHEQUE' | 'ADDRESS_PROOF';

const BRAND_ORANGE = '#F4511E';

function formatInr(minor: number | undefined | null): string {
  const n = Number(minor || 0) / 100;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const OwnerMarketplaceView: React.FC<{
  isDark: boolean;
  initialScreen?: SellerScreen;
}> = ({ isDark, initialScreen = 'dashboard' }) => {
  const router = useRouter();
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

  // Registration Step 1
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [pan, setPan] = useState('');
  const [gstin, setGstin] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [payoutUpiVpa, setPayoutUpiVpa] = useState('');
  const [city, setCity] = useState('');

  // KYC Step 2 modal/input
  const [activeDocType, setActiveDocType] = useState<KycDocType | null>(null);
  const [docUrlInput, setDocUrlInput] = useState('https://vault.gymdeck.local/kyc-document.pdf');

  // 2-step Add Product Modal + Success state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [productStep, setProductStep] = useState<1 | 2 | 3>(1);
  const [pTitle, setPTitle] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pCategory, setPCategory] = useState<
    'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'ACCESSORIES' | 'BEVERAGES'
  >('SUPPLEMENTS');
  const [pDesc, setPDesc] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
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

  const bg = isDark ? '#0B0F19' : '#F8FAFC';
  const surface = isDark ? '#111827' : '#FFFFFF';
  const border = isDark ? '#1E293B' : '#E2E8F0';
  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const chipBg = isDark ? '#1E293B' : '#F1F5F9';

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

  const handleUploadDoc = async () => {
    if (!activeDocType) return;
    const ok = await runAction(`${activeDocType} document attached.`, () =>
      OwnerShopService.addKycDoc({ docType: activeDocType, fileUrl: docUrlInput.trim() })
    );
    if (ok) setActiveDocType(null);
  };

  const handleSubmitKyc = async () => {
    const ok = await runAction(
      'Application submitted for verification by GymDeck Central.',
      () => OwnerShopService.submitSellerReview()
    );
    if (ok) setScreen('dashboard');
  };

  const handleSaveProduct = async () => {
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
        imagesJson: pImageUrl.trim() ? [pImageUrl.trim()] : [],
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
    if (ok) setProductStep(3);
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
        return 'KYC Verification';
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
    if (screen === 'kyc') {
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

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View style={[styles.topBar, { backgroundColor: surface, borderBottomColor: border }]}>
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
        ) : (
          <View style={[styles.statusBadge, { backgroundColor: '#FEE2E2' }]}>
            <Text style={[styles.statusBadgeText, { color: '#DC2626' }]}>Not Active</Text>
          </View>
        )}
      </View>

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
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={BRAND_ORANGE}
              onRefresh={() => {
                setRefreshing(true);
                loadAll();
              }}
            />
          }
        >
          {/* 1. SELLER HUB (un-onboarded) / 5. SELLER DASHBOARD */}
          {screen === 'dashboard' && !seller ? (
            <View style={{ gap: 16 }}>
              <View style={styles.heroPromoCard}>
                <View style={{ flex: 1, gap: 8 }}>
                  <Text style={styles.heroPromoTitle}>Grow your gym business further!</Text>
                  <Text style={styles.heroPromoSub}>
                    Become a seller and list supplements, gear & apparel in the GymDeck Shop.
                  </Text>
                  <TouchableOpacity
                    onPress={() => setScreen('become-seller')}
                    style={styles.heroCtaBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Become a Seller"
                  >
                    <Text style={styles.heroCtaText}>Become a Seller</Text>
                    <ArrowRight size={14} color="#FFF" />
                  </TouchableOpacity>
                </View>
                <View style={styles.heroIconWrap}>
                  <Store size={42} color={BRAND_ORANGE} />
                </View>
              </View>

              <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardTitle, { color: ink }]}>Your Shop</Text>
                  <View style={[styles.statusBadge, { backgroundColor: '#FEE2E2' }]}>
                    <Text style={[styles.statusBadgeText, { color: '#DC2626' }]}>Not Active</Text>
                  </View>
                </View>
                <Text style={[styles.hint, { color: muted }]}>
                  Complete seller KYC once to start selling directly to GymDeck members.
                </Text>
              </View>

              <Text style={[styles.sectionTitle, { color: ink }]}>Seller Benefits</Text>
              <View style={styles.benefitsRow}>
                {[
                  { icon: Users, label: 'Reach Members' },
                  { icon: TrendingUp, label: 'Grow Revenue' },
                  { icon: ShoppingBag, label: 'Manage Orders' },
                ].map((b) => {
                  const Icon = b.icon;
                  return (
                    <View
                      key={b.label}
                      style={[styles.benefitCard, { backgroundColor: surface, borderColor: border }]}
                    >
                      <View style={styles.benefitIconBox}>
                        <Icon size={20} color={BRAND_ORANGE} />
                      </View>
                      <Text style={[styles.benefitLabel, { color: ink }]}>{b.label}</Text>
                    </View>
                  );
                })}
              </View>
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

          {/* 3. SELLER REGISTRATION (STEP 1) */}
          {screen === 'register' ? (
            <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
              <Text style={[styles.sectionTitle, { color: ink }]}>Business Details</Text>
              <Text style={[styles.label, { color: muted }]}>Shop / Brand Display Name *</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="GymFit Store"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>Legal Business Name *</Text>
              <TextInput
                value={businessName}
                onChangeText={setBusinessName}
                placeholder="GymFit Nutrition Pvt Ltd"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>PAN Number *</Text>
              <TextInput
                value={pan}
                onChangeText={setPan}
                autoCapitalize="characters"
                placeholder="ABCDE1234F"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>GSTIN (Optional)</Text>
              <TextInput
                value={gstin}
                onChangeText={setGstin}
                autoCapitalize="characters"
                placeholder="Enter GSTIN if registered"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>FSSAI Number (14 digits for Supplements)</Text>
              <TextInput
                value={fssaiNumber}
                onChangeText={setFssaiNumber}
                keyboardType="number-pad"
                placeholder="10020030040050"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>Payout UPI VPA *</Text>
              <TextInput
                value={payoutUpiVpa}
                onChangeText={setPayoutUpiVpa}
                autoCapitalize="none"
                placeholder="seller@okicici"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>City</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="Bengaluru"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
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

          {/* 4. KYC VERIFICATION (STEP 2) */}
          {screen === 'kyc' ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: ink }]}>Upload Required Documents</Text>
              {kycChecklist.map((doc) => {
                const uploaded = seller?.kycDocuments?.some((d) => d.docType === doc.type);
                return (
                  <View
                    key={doc.type}
                    style={[styles.docCard, { backgroundColor: surface, borderColor: border }]}
                  >
                    <View style={styles.menuIconWrap}>
                      <FileText size={18} color={BRAND_ORANGE} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.menuTitle, { color: ink }]}>{doc.title}</Text>
                      <Text style={[styles.menuSub, { color: muted }]}>
                        {uploaded ? 'Uploaded & Ready' : doc.subtitle}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setActiveDocType(doc.type)}
                      style={[
                        styles.uploadBtn,
                        uploaded && { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Upload ${doc.title}`}
                    >
                      {uploaded ? (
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
                  Documents are encrypted at rest and verified by GymDeck Central.
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleSubmitKyc}
                disabled={saving}
                style={styles.primaryBtn}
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
      )}

      {/* Upload KYC Doc Modal */}
      <Modal visible={Boolean(activeDocType)} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>Upload {activeDocType}</Text>
              <TouchableOpacity onPress={() => setActiveDocType(null)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={docUrlInput}
              onChangeText={setDocUrlInput}
              placeholder="Document File URL (PDF / JPG / PNG)"
              placeholderTextColor={muted}
              style={[styles.input, { color: ink, borderColor: border }]}
            />
            <TouchableOpacity onPress={handleUploadDoc} disabled={saving} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{saving ? 'Uploading...' : 'Attach Document'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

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
              <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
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
                <TextInput
                  value={pImageUrl}
                  onChangeText={setPImageUrl}
                  placeholder="Product Image URL (Optional)"
                  placeholderTextColor={muted}
                  style={[styles.input, { color: ink, borderColor: border }]}
                />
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
              <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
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
  heroPromoCard: {
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroPromoTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  heroPromoSub: { color: '#CBD5E1', fontSize: 12, lineHeight: 17 },
  heroCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: BRAND_ORANGE,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    marginTop: 4,
  },
  heroCtaText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: 'rgba(244,81,30,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitsRow: { flexDirection: 'row', gap: 10 },
  benefitCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  benefitIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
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

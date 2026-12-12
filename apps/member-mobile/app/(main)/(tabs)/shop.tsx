/**
 * GymDeck Member Mobile — Marketplace Shop Tab
 *
 * Local-first member shopping:
 *  - Browse own-gym products (with Gym Verified badge) & P3 sponsored/cross-gym slots
 *  - Product detail w/ FSSAI, ingredients, batch/expiry & verified reviews
 *  - Cart & Loyalty preview (XP, Coins, Streak Discount, 20% coin cap)
 *  - Checkout: Pay at Counter (P1) OR Company UPI / Bank with UTR submission
 *  - Order tracking: 6-digit Pickup OTP, 7-day Returns, and Verified Reviews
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
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import {
  Award,
  CheckCircle2,
  Copy,
  ExternalLink,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  X,
} from 'lucide-react-native';
import qrcode from '../../../src/utils/qrLib';
import { memberShopService, ShopProductDto, ShopVariantDto } from '../../../src/services/api/memberShopService';

type ShopViewTab = 'browse' | 'cart' | 'orders';

function formatInr(minor: number | undefined | null): string {
  const n = Number(minor || 0) / 100;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function CompanyUpiQr({ value, size = 156 }: { value: string; size?: number }) {
  const matrix = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const rows: boolean[][] = [];
    for (let r = 0; r < count; r += 1) {
      const row: boolean[] = [];
      for (let c = 0; c < count; c += 1) {
        row.push(Boolean(qr.isDark(r, c)));
      }
      rows.push(row);
    }
    return rows;
  }, [value]);

  const total = matrix.length + 8;
  return (
    <View style={{ backgroundColor: '#FFFFFF', padding: 8, borderRadius: 12 }}>
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect width={total} height={total} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? <Rect key={`${r}-${c}`} x={c + 4} y={r + 4} width={1} height={1} fill="#000000" /> : null
          )
        )}
      </Svg>
    </View>
  );
}

export default function MemberShopScreen() {
  const [tab, setTab] = useState<ShopViewTab>('browse');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [products, setProducts] = useState<ShopProductDto[]>([]);
  const [sponsoredSlots, setSponsoredSlots] = useState<ShopProductDto[]>([]);
  const [loyalty, setLoyalty] = useState<{ coinBalance: number; xpTotal: number }>({
    coinBalance: 0,
    xpTotal: 0,
  });
  const [flags, setFlags] = useState<any>({});
  const [cart, setCart] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Detail modal
  const [detailProduct, setDetailProduct] = useState<any>(null);
  const [selectedVariant, setSelectedVariant] = useState<ShopVariantDto | null>(null);

  // Checkout state
  const [fulfilmentMode, setFulfilmentMode] = useState<
    'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER'
  >('GYM_PICKUP');
  const [paymentMethod, setPaymentMethod] = useState<
    'PAY_AT_COUNTER' | 'COMPANY_UPI' | 'COMPANY_BANK_TRANSFER'
  >('COMPANY_UPI');
  const [redeemCoins, setRedeemCoins] = useState('0');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPincode, setAddrPincode] = useState('');
  const [checkoutPreview, setCheckoutPreview] = useState<any>(null);

  // Company UPI UTR submission modal
  const [utrModalData, setUtrModalData] = useState<{
    paymentId: string;
    totalMinor: number;
    companyUpiVpa: string;
    beneficiaryName: string;
    upiIntentUrl?: string | null;
  } | null>(null);
  const [utrInput, setUtrInput] = useState('');

  // Return & Review modals
  const [returnOrder, setReturnOrder] = useState<any>(null);
  const [returnReason, setReturnReason] = useState('DAMAGED');
  const [returnDesc, setReturnDesc] = useState('');

  const [reviewTarget, setReviewTarget] = useState<{ orderId: string; productId: string; title: string } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [feed, c, ords] = await Promise.all([
        memberShopService.listStorefront({
          q: query.trim() || undefined,
          category: selectedCategory === 'ALL' ? undefined : selectedCategory,
        }),
        memberShopService.getCart(),
        memberShopService.listOrders(),
      ]);
      setProducts(feed.items || []);
      setSponsoredSlots(feed.sponsoredSlots || []);
      setLoyalty(feed.loyalty || { coinBalance: 0, xpTotal: 0 });
      setFlags(feed.flags || {});
      setCart(c);
      setOrders(ords || []);
    } catch (err: any) {
      Alert.alert('Shop', err?.message || 'Unable to load Shop.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, selectedCategory]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadPreview = useCallback(async () => {
    if (!cart?.items?.length) {
      setCheckoutPreview(null);
      return;
    }
    try {
      const prev = await memberShopService.previewCheckout({
        redeemCoins: Number(redeemCoins || '0'),
        fulfilmentMode,
      });
      setCheckoutPreview(prev);
    } catch {
      setCheckoutPreview(null);
    }
  }, [cart?.items?.length, redeemCoins, fulfilmentMode]);

  useEffect(() => {
    if (tab === 'cart') {
      loadPreview();
    }
  }, [tab, loadPreview]);

  const openProductDetail = async (p: ShopProductDto) => {
    if (p.isSponsored && p.campaignId) {
      memberShopService.trackAdEvent(p.campaignId, 'CLICK');
    }
    try {
      const full = await memberShopService.getProductDetail(p.id);
      setDetailProduct(full);
      setSelectedVariant(full.variants?.[0] || null);
    } catch (err: any) {
      Alert.alert('Product Error', err?.message || 'Unable to load product.');
    }
  };

  const handleAddToCart = async (variantId: string) => {
    try {
      const updatedCart = await memberShopService.addToCart(variantId, 1);
      setCart(updatedCart);
      setDetailProduct(null);
      setTab('cart');
    } catch (err: any) {
      Alert.alert('Stock Notice', err?.message || 'Unable to add item.');
    }
  };

  const handleCheckout = async () => {
    try {
      const res = await memberShopService.placeOrder({
        fulfilmentMode,
        paymentMethod,
        redeemCoins: Number(redeemCoins || '0'),
        shippingAddress:
          fulfilmentMode !== 'GYM_PICKUP'
            ? { line1: addrLine1, city: addrCity, pincode: addrPincode }
            : undefined,
      });

      if (paymentMethod === 'PAY_AT_COUNTER') {
        Alert.alert(
          'Pickup Order Placed!',
          `Pay ${formatInr(res.totalMinor)} at the gym counter. Check Orders for updates.`
        );
        setTab('orders');
        await loadAll();
        return;
      }

      setUtrModalData({
        paymentId: res.paymentId,
        totalMinor: res.totalMinor,
        companyUpiVpa: res.companyReceivingAccount?.upiVpa || 'gymdeck.marketplace@icici',
        beneficiaryName: res.companyReceivingAccount?.beneficiaryName || 'GymDeck Commerce',
        upiIntentUrl: res.companyReceivingAccount?.upiIntentUrl,
      });
      setUtrInput('');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Checkout Error', err?.message || 'Unable to place order.');
    }
  };

  const handleSubmitUtr = async () => {
    if (!utrModalData) return;
    try {
      await memberShopService.submitPaymentUtr(utrModalData.paymentId, {
        utrReference: utrInput,
      });
      Alert.alert(
        'UTR Submitted!',
        'GymDeck Central Admin will verify your payment shortly and notify the seller to pack your order.'
      );
      setUtrModalData(null);
      setTab('orders');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Invalid UTR', err?.message || 'Please check your UTR reference.');
    }
  };

  const categories = ['ALL', 'SUPPLEMENTS', 'APPAREL', 'EQUIPMENT', 'ACCESSORIES'];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>GymDeck Shop</Text>
          <Text style={styles.headerSub}>Verified Supplements & Gear</Text>
        </View>
        <View style={styles.loyaltyBadge}>
          <Award size={14} color="#C6F432" />
          <Text style={styles.loyaltyText}>
            {loyalty.coinBalance} Coins · {loyalty.xpTotal} XP
          </Text>
        </View>
      </View>

      {/* Sub-navigation Tabs */}
      <View style={styles.topTabs}>
        <TouchableOpacity
          onPress={() => setTab('browse')}
          style={[styles.topTabBtn, tab === 'browse' && styles.topTabActive]}
        >
          <ShoppingBag size={14} color={tab === 'browse' ? '#111318' : '#A1A1AA'} />
          <Text style={[styles.topTabText, tab === 'browse' && styles.topTabTextActive]}>Browse</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('cart')}
          style={[styles.topTabBtn, tab === 'cart' && styles.topTabActive]}
        >
          <ShoppingCart size={14} color={tab === 'cart' ? '#111318' : '#A1A1AA'} />
          <Text style={[styles.topTabText, tab === 'cart' && styles.topTabTextActive]}>
            Cart ({cart?.totalItems || 0})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('orders')}
          style={[styles.topTabBtn, tab === 'orders' && styles.topTabActive]}
        >
          <Package size={14} color={tab === 'orders' ? '#111318' : '#A1A1AA'} />
          <Text style={[styles.topTabText, tab === 'orders' && styles.topTabTextActive]}>
            Orders ({orders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#C6F432" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollBody}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor="#C6F432"
              onRefresh={() => {
                setRefreshing(true);
                loadAll();
              }}
            />
          }
        >
          {tab === 'browse' ? (
            <View style={{ gap: 14 }}>
              <View style={styles.searchRow}>
                <Search size={16} color="#71717A" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search whey, creatine, shaker..."
                  placeholderTextColor="#71717A"
                  style={styles.searchInput}
                />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.catPill,
                      selectedCategory === cat && { backgroundColor: '#C6F432' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catPillText,
                        selectedCategory === cat && { color: '#111318' },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Sponsored Slots (only when P3 sponsored ads active; mandatory "Sponsored" label) */}
              {sponsoredSlots.map((sp) => (
                <TouchableOpacity
                  key={`sp-${sp.id}`}
                  onPress={() => openProductDetail(sp)}
                  style={[styles.productCard, styles.sponsoredCard]}
                >
                  <View style={styles.cardTopRow}>
                    <Text style={styles.sponsoredBadge}>SPONSORED</Text>
                    <Text style={styles.sellerMeta}>{sp.sellerName}</Text>
                  </View>
                  <Text style={styles.productTitle}>{sp.title}</Text>
                  <Text style={styles.price}>{formatInr(sp.startingPriceMinor)}</Text>
                </TouchableOpacity>
              ))}

              {products.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No live products in your gym shop yet.</Text>
                </View>
              ) : (
                products.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => openProductDetail(p)}
                    style={styles.productCard}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${p.title}`}
                  >
                    {p.imagesJson?.[0] ? (
                      <Image
                        source={{ uri: p.imagesJson[0] }}
                        style={styles.productThumb}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.productThumbPlaceholder}>
                        <ShoppingBag size={24} color="#71717A" />
                      </View>
                    )}
                    <View style={styles.cardTopRow}>
                      <View style={styles.verifiedTag}>
                        <ShieldCheck size={12} color="#111318" />
                        <Text style={styles.verifiedTagText}>
                          {p.isOwnGym ? 'Gym Pickup Ready' : 'Verified Seller'}
                        </Text>
                      </View>
                      <View style={styles.ratingTag}>
                        <Star size={12} color="#C6F432" />
                        <Text style={styles.ratingText}>
                          {p.avgRating > 0 ? p.avgRating : 'New'} ({p.reviewCount})
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.productBrand}>{p.brand} · {p.category}</Text>
                    <Text style={styles.productTitle}>{p.title}</Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.price}>{formatInr(p.startingPriceMinor)}</Text>
                      {p.startingMrpMinor > p.startingPriceMinor ? (
                        <Text style={styles.mrp}>{formatInr(p.startingMrpMinor)}</Text>
                      ) : null}
                      {!p.inStock ? (
                        <Text style={styles.outStock}>Out of Stock</Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          ) : null}

          {tab === 'cart' ? (
            <View style={{ gap: 14 }}>
              {!cart?.items?.length ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>Your cart is empty. Browse items to add them.</Text>
                </View>
              ) : (
                <>
                  {cart.items.map((item: any) => (
                    <View key={item.id} style={styles.productCard}>
                      <Text style={styles.productTitle}>{item.title}</Text>
                      <Text style={styles.productBrand}>
                        SKU: {item.sku} · {item.sellerName}
                      </Text>
                      <View style={styles.cartRow}>
                        <Text style={styles.price}>{formatInr(item.lineTotalMinor)}</Text>
                        <View style={styles.qtyControl}>
                          <TouchableOpacity
                            onPress={() =>
                              memberShopService.updateCartItem(item.id, item.qty - 1).then(loadAll)
                            }
                            style={styles.qtyBtn}
                          >
                            <Minus size={14} color="#FFF" />
                          </TouchableOpacity>
                          <Text style={styles.qtyText}>{item.qty}</Text>
                          <TouchableOpacity
                            onPress={() =>
                              memberShopService.updateCartItem(item.id, item.qty + 1).then(loadAll)
                            }
                            style={styles.qtyBtn}
                          >
                            <Plus size={14} color="#FFF" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ))}

                  <View style={styles.productCard}>
                    <Text style={styles.sectionHeading}>Fulfilment Method</Text>
                    <View style={styles.chipGroup}>
                      {(
                        [
                          { k: 'GYM_PICKUP', label: 'Gym Counter Pickup' },
                          ...(flags.phaseP2Enabled
                            ? [{ k: 'SELLER_SELF_DELIVERY', label: 'Seller Delivery' }]
                            : []),
                          ...(flags.allowPlatformCourier
                            ? [{ k: 'PLATFORM_COURIER', label: 'Courier (Shiprocket/Delhivery)' }]
                            : []),
                        ] as const
                      ).map((m) => (
                        <TouchableOpacity
                          key={m.k}
                          onPress={() => {
                            setFulfilmentMode(m.k as any);
                            if (m.k !== 'GYM_PICKUP' && paymentMethod === 'PAY_AT_COUNTER') {
                              setPaymentMethod('COMPANY_UPI');
                            }
                          }}
                          style={[
                            styles.modeBtn,
                            fulfilmentMode === m.k && styles.modeBtnActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.modeBtnText,
                              fulfilmentMode === m.k && { color: '#111318' },
                            ]}
                          >
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    {fulfilmentMode !== 'GYM_PICKUP' ? (
                      <View style={{ gap: 8, marginTop: 10 }}>
                        <TextInput
                          value={addrLine1}
                          onChangeText={setAddrLine1}
                          placeholder="Delivery Address Line 1 *"
                          placeholderTextColor="#71717A"
                          style={styles.darkInput}
                        />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TextInput
                            value={addrCity}
                            onChangeText={setAddrCity}
                            placeholder="City"
                            placeholderTextColor="#71717A"
                            style={[styles.darkInput, { flex: 1 }]}
                          />
                          <TextInput
                            value={addrPincode}
                            onChangeText={setAddrPincode}
                            placeholder="Pincode *"
                            placeholderTextColor="#71717A"
                            keyboardType="number-pad"
                            style={[styles.darkInput, { width: 110 }]}
                          />
                        </View>
                      </View>
                    ) : null}

                    <Text style={[styles.sectionHeading, { marginTop: 12 }]}>Payment Option</Text>
                    <View style={styles.chipGroup}>
                      {fulfilmentMode === 'GYM_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() => setPaymentMethod('PAY_AT_COUNTER')}
                          style={[
                            styles.modeBtn,
                            paymentMethod === 'PAY_AT_COUNTER' && styles.modeBtnActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.modeBtnText,
                              paymentMethod === 'PAY_AT_COUNTER' && { color: '#111318' },
                            ]}
                          >
                            Pay at Counter
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        onPress={() => setPaymentMethod('COMPANY_UPI')}
                        style={[
                          styles.modeBtn,
                          paymentMethod === 'COMPANY_UPI' && styles.modeBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.modeBtnText,
                            paymentMethod === 'COMPANY_UPI' && { color: '#111318' },
                          ]}
                        >
                          Company UPI / QR
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.sectionHeading, { marginTop: 12 }]}>
                      Redeem Coins (Available: {loyalty.coinBalance})
                    </Text>
                    <TextInput
                      value={redeemCoins}
                      onChangeText={setRedeemCoins}
                      keyboardType="number-pad"
                      style={styles.darkInput}
                    />

                    {checkoutPreview ? (
                      <View style={styles.summaryBox}>
                        <Text style={styles.summaryLine}>
                          Subtotal: {formatInr(checkoutPreview.cart.subtotalMinor)}
                        </Text>
                        {checkoutPreview.streakDiscountMinor > 0 ? (
                          <Text style={styles.summaryHighlight}>
                            Streak Discount ({checkoutPreview.streakDays}d): -
                            {formatInr(checkoutPreview.streakDiscountMinor)}
                          </Text>
                        ) : null}
                        {checkoutPreview.coinDiscountMinor > 0 ? (
                          <Text style={styles.summaryHighlight}>
                            Coins Redeemed ({checkoutPreview.coinsRedeemed}): -
                            {formatInr(checkoutPreview.coinDiscountMinor)}
                          </Text>
                        ) : null}
                        <Text style={styles.summaryTotal}>
                          Total Payable: {formatInr(checkoutPreview.totalMinor)}
                        </Text>
                        <Text style={styles.summaryEarn}>
                          You earn +{checkoutPreview.xpEarned} XP & +{checkoutPreview.coinsEarned} Coins
                        </Text>
                      </View>
                    ) : null}

                    <TouchableOpacity onPress={handleCheckout} style={styles.voltBtn}>
                      <Text style={styles.voltBtnText}>
                        {paymentMethod === 'PAY_AT_COUNTER'
                          ? 'Place Pickup Order'
                          : 'Proceed to Company UPI Payment'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          ) : null}

          {tab === 'orders' ? (
            <View style={{ gap: 12 }}>
              {orders.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No orders yet.</Text>
                </View>
              ) : (
                orders.map((ord) => (
                  <View key={ord.id} style={styles.productCard}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.productTitle}>{ord.orderNumber}</Text>
                      <Text style={styles.orderStatusBadge}>{ord.status}</Text>
                    </View>
                    <Text style={styles.productBrand}>
                      {ord.sellerName} · {ord.fulfilmentMode} · {formatInr(ord.totalMinor)}
                    </Text>

                    {ord.payment?.status === 'REFUND_PENDING' ? (
                      <Text style={styles.refundPendingText}>
                        Refund Pending · Amount will be credited back to your UPI/Bank
                      </Text>
                    ) : null}

                    {ord.payment?.status === 'REJECTED' && ord.payment?.rejectionReason ? (
                      <Text style={styles.rejectedText}>
                        Payment Rejected: {ord.payment.rejectionReason}
                      </Text>
                    ) : null}

                    {ord.status === 'SHIPPED' && ord.shipment?.awbNumber ? (
                      <View style={styles.shipmentInfoBox}>
                        <Text style={styles.summaryLine}>
                          Courier: {ord.shipment.courierName || ord.shipment.provider} · AWB:{' '}
                          {ord.shipment.awbNumber}
                        </Text>
                        {ord.shipment.trackingUrl ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(ord.shipment.trackingUrl).catch(() => {})}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}
                            accessibilityRole="button"
                            accessibilityLabel="Track shipment"
                          >
                            <ExternalLink size={12} color="#C6F432" />
                            <Text style={{ color: '#C6F432', fontSize: 12, fontWeight: '800' }}>
                              Track Shipment
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}

                    {ord.status === 'READY_FOR_PICKUP' && ord.pickupOtp ? (
                      <View style={styles.otpBanner}>
                        <Text style={styles.otpLabel}>COUNTER PICKUP OTP</Text>
                        <Text style={styles.otpCode}>{ord.pickupOtp}</Text>
                        <Text style={styles.otpHint}>Show this 6-digit OTP to the gym desk</Text>
                      </View>
                    ) : null}

                    {ord.payment &&
                    ord.paymentMethod !== 'PAY_AT_COUNTER' &&
                    (ord.payment.status === 'AWAITING_UTR' || ord.payment.status === 'REJECTED') ? (
                      <TouchableOpacity
                        onPress={() => {
                          setUtrModalData({
                            paymentId: ord.payment.id,
                            totalMinor: ord.totalMinor,
                            companyUpiVpa: ord.payment.companyUpiVpa || 'gymdeck.marketplace@icici',
                            beneficiaryName: 'GymDeck Commerce Pvt Ltd',
                          });
                          setUtrInput('');
                        }}
                        style={styles.voltBtn}
                      >
                        <Text style={styles.voltBtnText}>
                          {ord.payment.status === 'REJECTED' ? 'Re-submit UTR' : 'Submit Company UPI UTR'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {['PLACED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'SELLER_ACCEPTED'].includes(ord.status) ? (
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Cancel Order', `Cancel ${ord.orderNumber}?`, [
                            { text: 'Keep Order', style: 'cancel' },
                            {
                              text: 'Cancel Order',
                              style: 'destructive',
                              onPress: async () => {
                                try {
                                  await memberShopService.cancelOrder(ord.id, 'Cancelled by member');
                                  await loadAll();
                                } catch (err: any) {
                                  Alert.alert('Error', err?.message || 'Unable to cancel order.');
                                }
                              },
                            },
                          ])
                        }
                        style={[styles.outlineBtn, { borderColor: '#EF4444', marginTop: 8 }]}
                        accessibilityRole="button"
                        accessibilityLabel={`Cancel order ${ord.orderNumber}`}
                      >
                        <Text style={[styles.outlineBtnText, { color: '#EF4444' }]}>
                          Cancel Order
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {['RETURN_WINDOW', 'DELIVERED', 'SETTLED'].includes(ord.status) ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                        {ord.status === 'RETURN_WINDOW' ? (
                          <TouchableOpacity
                            onPress={() => {
                              setReturnDesc('');
                              setReturnOrder(ord);
                            }}
                            style={styles.outlineBtn}
                          >
                            <Text style={styles.outlineBtnText}>Request 7d Return</Text>
                          </TouchableOpacity>
                        ) : null}
                        {ord.items?.[0] ? (
                          <TouchableOpacity
                            onPress={() =>
                              setReviewTarget({
                                orderId: ord.id,
                                productId: ord.items[0].productId,
                                title: ord.items[0].titleSnapshot,
                              })
                            }
                            style={styles.outlineBtn}
                          >
                            <Text style={styles.outlineBtnText}>Rate Product</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Product Detail Modal */}
      <Modal visible={Boolean(detailProduct)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.productBrand}>{detailProduct?.brand}</Text>
              <TouchableOpacity onPress={() => setDetailProduct(null)}>
                <X size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              <Text style={[styles.productTitle, { fontSize: 20 }]}>{detailProduct?.title}</Text>
              <Text style={styles.detailDesc}>{detailProduct?.description}</Text>

              {detailProduct?.fssaiLicense ? (
                <Text style={styles.metaText}>FSSAI License: {detailProduct.fssaiLicense}</Text>
              ) : null}
              {detailProduct?.ingredients ? (
                <Text style={styles.metaText}>Ingredients: {detailProduct.ingredients}</Text>
              ) : null}

              <Text style={[styles.sectionHeading, { marginTop: 12 }]}>Select Variant</Text>
              <View style={styles.chipGroup}>
                {(detailProduct?.variants || []).map((v: ShopVariantDto) => (
                  <TouchableOpacity
                    key={v.id}
                    onPress={() => setSelectedVariant(v)}
                    style={[
                      styles.modeBtn,
                      selectedVariant?.id === v.id && styles.modeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeBtnText,
                        selectedVariant?.id === v.id && { color: '#111318' },
                      ]}
                    >
                      {[v.flavour, v.sizeLabel].filter(Boolean).join(' ') || v.sku} ·{' '}
                      {formatInr(v.priceMinor)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {selectedVariant ? (
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryLine}>
                    Price: {formatInr(selectedVariant.priceMinor)} (Available: {selectedVariant.availableQty})
                  </Text>
                  {selectedVariant.batchNumber ? (
                    <Text style={styles.metaText}>
                      Batch: {selectedVariant.batchNumber} · Expiry: {selectedVariant.expiryDate}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              disabled={!selectedVariant || selectedVariant.availableQty <= 0}
              onPress={() => selectedVariant && handleAddToCart(selectedVariant.id)}
              style={styles.voltBtn}
            >
              <Text style={styles.voltBtnText}>
                {selectedVariant && selectedVariant.availableQty > 0
                  ? 'Add to Cart'
                  : 'Out of Stock'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Company UPI Payment & UTR Modal */}
      <Modal visible={Boolean(utrModalData)} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.productTitle}>Pay via Company UPI</Text>
              <TouchableOpacity
                onPress={() => setUtrModalData(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close payment modal"
              >
                <X size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 500 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.detailDesc}>
                Pay <Text style={{ color: '#C6F432', fontWeight: '800' }}>{formatInr(utrModalData?.totalMinor)}</Text> to:
              </Text>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLine}>Beneficiary: {utrModalData?.beneficiaryName}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <Text style={[styles.summaryHighlight, { fontSize: 15 }]}>
                    {utrModalData?.companyUpiVpa}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      Share.share({ message: utrModalData?.companyUpiVpa || '' }).catch(() => {})
                    }
                    style={styles.copyChip}
                    accessibilityRole="button"
                    accessibilityLabel="Copy or share Company UPI ID"
                  >
                    <Copy size={12} color="#111318" />
                    <Text style={{ color: '#111318', fontSize: 11, fontWeight: '800' }}>Copy UPI</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {utrModalData?.upiIntentUrl ? (
                <View style={{ alignItems: 'center', marginVertical: 10 }}>
                  <CompanyUpiQr value={utrModalData.upiIntentUrl} size={156} />
                </View>
              ) : null}

              {utrModalData?.upiIntentUrl ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(utrModalData.upiIntentUrl!).catch(() => {})}
                  style={styles.outlineBtn}
                >
                  <Text style={styles.outlineBtnText}>Open UPI Payment App</Text>
                </TouchableOpacity>
              ) : null}
              <Text style={[styles.sectionHeading, { marginTop: 10 }]}>Enter 12-Digit UPI UTR / Reference *</Text>
              <TextInput
                value={utrInput}
                onChangeText={setUtrInput}
                placeholder="e.g. 423198765432"
                placeholderTextColor="#71717A"
                autoCapitalize="characters"
                style={styles.darkInput}
              />
            </ScrollView>
            <TouchableOpacity onPress={handleSubmitUtr} style={styles.voltBtn}>
              <CheckCircle2 size={16} color="#111318" />
              <Text style={styles.voltBtnText}>Submit UTR for Verification</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 7-Day Return Request Modal */}
      <Modal visible={Boolean(returnOrder)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.productTitle}>Return {returnOrder?.orderNumber}</Text>
              <TouchableOpacity onPress={() => setReturnOrder(null)}>
                <X size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
            <TextInput
              value={returnReason}
              onChangeText={setReturnReason}
              placeholder="Reason Code (DAMAGED / EXPIRED / WRONG_ITEM)"
              placeholderTextColor="#71717A"
              style={styles.darkInput}
            />
            <TextInput
              value={returnDesc}
              onChangeText={setReturnDesc}
              placeholder="Describe issue for return desk"
              placeholderTextColor="#71717A"
              style={styles.darkInput}
            />
            <TouchableOpacity
              onPress={async () => {
                try {
                  await memberShopService.requestReturn(returnOrder.id, {
                    reasonCode: returnReason,
                    description: returnDesc,
                  });
                  Alert.alert('Return Requested', 'Our team will review your 7-day return request.');
                  setReturnOrder(null);
                  loadAll();
                } catch (err: any) {
                  Alert.alert('Error', err?.message || 'Unable to submit return.');
                }
              }}
              style={styles.voltBtn}
            >
              <Text style={styles.voltBtnText}>Submit Return Request</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Verified Review Modal */}
      <Modal visible={Boolean(reviewTarget)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.productTitle}>Rate {reviewTarget?.title}</Text>
              <TouchableOpacity onPress={() => setReviewTarget(null)}>
                <X size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setReviewRating(r)}
                  style={[
                    styles.qtyBtn,
                    { paddingHorizontal: 12 },
                    reviewRating === r && { backgroundColor: '#C6F432' },
                  ]}
                >
                  <Text style={{ color: reviewRating === r ? '#111318' : '#FFF', fontWeight: '800' }}>
                    {r}★
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Write your verified review..."
              placeholderTextColor="#71717A"
              style={styles.darkInput}
            />
            <TouchableOpacity
              onPress={async () => {
                if (!reviewTarget) return;
                try {
                  await memberShopService.submitReview({
                    orderId: reviewTarget.orderId,
                    productId: reviewTarget.productId,
                    rating: reviewRating,
                    comment: reviewComment,
                  });
                  Alert.alert('Thank you!', 'Your verified review has been published.');
                  setReviewTarget(null);
                  loadAll();
                } catch (err: any) {
                  Alert.alert('Error', err?.message || 'Unable to post review.');
                }
              }}
              style={styles.voltBtn}
            >
              <Text style={styles.voltBtnText}>Publish Review</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121315' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  headerSub: { color: '#9CA3AF', fontSize: 12 },
  loyaltyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E2024',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2E3138',
  },
  loyaltyText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  topTabs: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    gap: 8,
    marginBottom: 10,
  },
  topTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1E2024',
    paddingVertical: 9,
    borderRadius: 12,
  },
  topTabActive: { backgroundColor: '#C6F432' },
  topTabText: { color: '#A1A1AA', fontSize: 12, fontWeight: '800' },
  topTabTextActive: { color: '#111318' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollBody: { paddingHorizontal: 18, paddingBottom: 32 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E2024',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, color: '#FFF', fontSize: 13 },
  catPill: {
    backgroundColor: '#1E2024',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catPillText: { color: '#D4D4D8', fontSize: 11, fontWeight: '800' },
  productCard: {
    backgroundColor: '#1C1E22',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#2A2D34',
    gap: 6,
  },
  sponsoredCard: { borderColor: '#C6F432' },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#C6F432',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedTagText: { color: '#111318', fontSize: 10, fontWeight: '800' },
  sponsoredBadge: {
    backgroundColor: '#FDE047',
    color: '#111318',
    fontSize: 10,
    fontWeight: '900',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sellerMeta: { color: '#9CA3AF', fontSize: 11 },
  ratingTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { color: '#D4D4D8', fontSize: 11, fontWeight: '700' },
  productBrand: { color: '#9CA3AF', fontSize: 11, fontWeight: '600' },
  productTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  price: { color: '#C6F432', fontSize: 16, fontWeight: '900' },
  mrp: { color: '#71717A', fontSize: 13, textDecorationLine: 'line-through' },
  outStock: { color: '#EF4444', fontSize: 11, fontWeight: '800' },
  emptyCard: {
    backgroundColor: '#1C1E22',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
  },
  emptyText: { color: '#9CA3AF', fontSize: 13, textAlign: 'center' },
  cartRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qtyBtn: {
    backgroundColor: '#272A30',
    padding: 7,
    borderRadius: 8,
  },
  qtyText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  sectionHeading: { color: '#D4D4D8', fontSize: 12, fontWeight: '800' },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  modeBtn: {
    backgroundColor: '#272A30',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  modeBtnActive: { backgroundColor: '#C6F432' },
  modeBtnText: { color: '#E4E4E7', fontSize: 12, fontWeight: '700' },
  darkInput: {
    backgroundColor: '#121315',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFF',
    fontSize: 13,
    marginTop: 6,
  },
  summaryBox: {
    backgroundColor: '#121315',
    borderRadius: 12,
    padding: 12,
    gap: 4,
    marginTop: 10,
  },
  summaryLine: { color: '#D4D4D8', fontSize: 12 },
  summaryHighlight: { color: '#C6F432', fontSize: 12, fontWeight: '700' },
  summaryTotal: { color: '#FFF', fontSize: 16, fontWeight: '900', marginTop: 4 },
  summaryEarn: { color: '#A3E635', fontSize: 11, fontWeight: '700' },
  voltBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#C6F432',
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 12,
  },
  voltBtnText: { color: '#111318', fontSize: 14, fontWeight: '900' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#C6F432',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  outlineBtnText: { color: '#C6F432', fontSize: 12, fontWeight: '700' },
  orderStatusBadge: {
    backgroundColor: '#272A30',
    color: '#C6F432',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  otpBanner: {
    backgroundColor: '#C6F432',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  otpLabel: { color: '#111318', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  otpCode: { color: '#111318', fontSize: 28, fontWeight: '900', letterSpacing: 6, marginVertical: 2 },
  otpHint: { color: '#1F2937', fontSize: 11, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#1C1E22',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 10,
  },
  productThumb: { width: '100%', height: 140, borderRadius: 12, marginBottom: 6, backgroundColor: '#121315' },
  productThumbPlaceholder: {
    width: '100%',
    height: 96,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#121315',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shipmentInfoBox: { backgroundColor: '#121315', borderRadius: 10, padding: 10, marginTop: 4 },
  refundPendingText: { color: '#FACC15', fontSize: 11, fontWeight: '700', marginTop: 4 },
  rejectedText: { color: '#EF4444', fontSize: 11, fontWeight: '700', marginTop: 4 },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#C6F432',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  detailDesc: { color: '#D4D4D8', fontSize: 13, lineHeight: 19, marginTop: 6 },
  metaText: { color: '#9CA3AF', fontSize: 11, marginTop: 4 },
});

/**
 * GymDeck Member Mobile — Store Tab (Production E-Commerce UI)
 *
 * Clean, modern storefront connected to GymDeck Marketplace API:
 *  - Minimal branded header with Orders & Cart icons (no gym-name clutter, no 0 coin badge)
 *  - No Explore/Cart/Orders horizontal tab bar; switches cleanly via icons & floating View Cart pill
 *  - ShopBrowseView with category underline strip, cobalt Bento Mega-Deals, emerald banner,
 *    crimson "Still looking for these?" row, and "Suggested For You" grid with live ADD steppers
 *  - ProductDetailSheet, ShopCartView, ShopOrdersView, and Company UPI / Return / Review modals
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import {
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  Package,
  ShoppingBag,
  X,
} from 'lucide-react-native';
import qrcode from '../../../src/utils/qrLib';
import {
  memberShopService,
  ShopProductDto,
  ShopSuggestionProductDto,
  ShopSuggestionsResponseDto,
  ShopVariantDto,
  StorefrontSortMode,
} from '../../../src/services/api/memberShopService';
import { subscribeMemberMarketplaceEvents } from '../../../src/services/api/marketplaceSocket';
import { FastAppStorage } from '../../../src/services/storage';
import {
  CATEGORY_TILES,
  formatInr,
  resolveShopMediaUrl,
  SHOP_COLORS,
  ShopViewTab,
} from '../../../src/components/shop/shopTokens';
import { M_COLORS } from '../../../src/theme/memberTheme';
import { ShopBrowseView } from '../../../src/components/shop/ShopBrowseView';
import { ShopSearchBar } from '../../../src/components/shop/ShopSearchBar';
import { ShopSearchOverlay } from '../../../src/components/shop/ShopSearchOverlay';
import {
  buildAutocompletePhrases,
  CATEGORY_LABELS_MAP,
  CATEGORY_SYNONYMS_UI,
  matchCatalogSuggestions,
  toSuggestionItem,
} from '../../../src/components/shop/shopSearchUtils';
import { ShopCartView } from '../../../src/components/shop/ShopCartView';
import { ShopOrdersView } from '../../../src/components/shop/ShopOrdersView';
import { ProductDetailSheet } from '../../../src/components/shop/ProductDetailSheet';
import {
  BuyNowTarget,
  ShopCheckoutModal,
} from '../../../src/components/shop/ShopCheckoutModal';

const RECENT_SEARCHES_KEY = 'member_shop_recent_searches_v1';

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
    <View style={styles.qrWrap}>
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect width={total} height={total} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? (
              <Rect
                key={`${r}-${c}`}
                x={c + 4}
                y={r + 4}
                width={1}
                height={1}
                fill={SHOP_COLORS.ink}
              />
            ) : null,
          ),
        )}
      </Svg>
    </View>
  );
}

export default function MemberShopScreen() {
  const { width: winWidth } = useWindowDimensions();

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

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [draftQuery, setDraftQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sort, setSort] = useState<StorefrontSortMode>('RELEVANCE');
  const [ownGymOnly, setOwnGymOnly] = useState(false);
  const [totalProducts, setTotalProducts] = useState(0);
  const [allCatalogProducts, setAllCatalogProducts] = useState<ShopProductDto[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    const saved = FastAppStorage.getObject<string[]>(RECENT_SEARCHES_KEY);
    return Array.isArray(saved) ? saved.filter((s) => typeof s === 'string' && s.trim().length > 0).slice(0, 6) : [];
  });
  const [isFetching, setIsFetching] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const suggestionsReqRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const [suggestionsState, setSuggestionsState] = useState<{
    scope: 'OWN_GYM' | 'ALL';
    data: ShopSuggestionsResponseDto;
  }>({
    scope: 'ALL',
    data: {
      query: '',
      matchMode: 'EXACT',
      totalAvailableCount: 0,
      products: [],
      fallbackProducts: [],
      brands: [],
      categories: [],
      querySuggestions: [],
      trending: [],
    },
  });
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  // Detail sheet
  const [detailProduct, setDetailProduct] = useState<any>(null);
  const [selectedVariant, setSelectedVariant] = useState<ShopVariantDto | null>(null);
  const [detailQty, setDetailQty] = useState(1);

  // Checkout modal & preview state
  const [checkoutPreview, setCheckoutPreview] = useState<any>(null);
  const [checkoutModal, setCheckoutModal] = useState<{
    visible: boolean;
    mode: 'buy_now' | 'cart';
    buyNowItem: BuyNowTarget | null;
  }>({
    visible: false,
    mode: 'cart',
    buyNowItem: null,
  });
  const [trackingModal, setTrackingModal] = useState<{
    orderNumber: string;
    data: any;
  } | null>(null);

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

  const [reviewTarget, setReviewTarget] = useState<{
    orderId: string;
    productId: string;
    title: string;
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const saveRecentSearch = useCallback((rawTerm: string) => {
    const clean = rawTerm.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      FastAppStorage.setObject(RECENT_SEARCHES_KEY, next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((termToRemove: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((t) => t.toLowerCase() !== termToRemove.toLowerCase());
      FastAppStorage.setObject(RECENT_SEARCHES_KEY, next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    FastAppStorage.removeItem(RECENT_SEARCHES_KEY);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const subHide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  useEffect(() => {
    if (!isSearchOpen || tab !== 'browse') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      Keyboard.dismiss();
      setIsSearchOpen(false);
      setDraftQuery(appliedQuery);
      return true;
    });
    return () => sub.remove();
  }, [appliedQuery, isSearchOpen, tab]);

  const loadSuggestions = useCallback(
    async (rawTerm: string, scopeOwnGym: boolean) => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      const reqId = ++suggestionsReqRef.current;
      setSuggestionsLoading(true);
      try {
        const expectedScope = scopeOwnGym ? 'OWN_GYM' : 'ALL';
        const res = await memberShopService.getSuggestions(
          {
            q: rawTerm.trim() || undefined,
            scope: expectedScope,
            limit: 12,
          },
          { signal: controller.signal }
        );
        if (suggestionsReqRef.current === reqId && res) {
          setSuggestionsState({ scope: expectedScope, data: res });
        }
      } catch {
        // Keep cached client-side catalog fallback quietly on transient failure
      } finally {
        if (suggestionsReqRef.current === reqId) {
          setSuggestionsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (tab !== 'browse') return;
    const clean = draftQuery.trim();
    const delayMs = clean.length === 0 ? 0 : 120;
    const timer = setTimeout(() => {
      void loadSuggestions(clean, ownGymOnly);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [tab, draftQuery, ownGymOnly, isSearchOpen, loadSuggestions]);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  const loadCartAndOrders = useCallback(async () => {
    try {
      const [c, ords] = await Promise.all([
        memberShopService.getCart(),
        memberShopService.listOrders(),
      ]);
      setCart(c);
      setOrders(ords || []);
    } catch {
      // Quiet background sync error for cart/orders
    }
  }, []);

  const loadStorefrontFeed = useCallback(
    async (silent: boolean = false) => {
      try {
        setIsFetching(true);
        const feed = await memberShopService.listStorefront({
          q: appliedQuery || undefined,
          category: selectedCategory === 'ALL' ? undefined : selectedCategory,
          scope: ownGymOnly ? 'OWN_GYM' : 'ALL',
          sort,
          limit: 50,
        });
        if (!feed) return;
        const nextItems = feed.items || [];
        setProducts(nextItems);
        setTotalProducts(typeof feed.total === 'number' ? feed.total : nextItems.length);
        setSponsoredSlots(feed.sponsoredSlots || []);
        setLoyalty(feed.loyalty || { coinBalance: 0, xpTotal: 0 });
        setFlags(feed.flags || {});
        if (!appliedQuery && selectedCategory === 'ALL' && !ownGymOnly && sort === 'RELEVANCE') {
          setAllCatalogProducts(nextItems);
        }
      } catch (err: any) {
        if (!silent) {
          Alert.alert('Shop', err?.message || 'Unable to load Shop.');
        }
      } finally {
        setIsFetching(false);
        setLoading(false);
        setRefreshing(false);
      }
    },
    [appliedQuery, selectedCategory, ownGymOnly, sort],
  );

  const loadAll = useCallback(
    async (silent: boolean = false) => {
      await Promise.all([loadStorefrontFeed(silent), loadCartAndOrders()]);
    },
    [loadCartAndOrders, loadStorefrontFeed],
  );

  useEffect(() => {
    void loadStorefrontFeed(false);
  }, [loadStorefrontFeed]);

  useEffect(() => {
    void loadCartAndOrders();
  }, [loadCartAndOrders]);

  useFocusEffect(
    useCallback(() => {
      void loadAll(true);
    }, [loadAll]),
  );

  useEffect(() => {
    const unsubscribe = subscribeMemberMarketplaceEvents((evt) => {
      if (
        evt.type === 'product.moderated' ||
        evt.type === 'product.stock_updated' ||
        evt.type === 'flags.updated'
      ) {
        void loadStorefrontFeed(true);
        if (isSearchOpen) {
          void loadSuggestions(draftQuery, ownGymOnly);
        }
      } else if (evt.type === 'order.updated' || evt.type === 'payment.verified') {
        void loadCartAndOrders();
      }
    });
    return unsubscribe;
  }, [draftQuery, isSearchOpen, loadCartAndOrders, loadStorefrontFeed, loadSuggestions, ownGymOnly]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void loadAll(true);
      }
    });
    return () => sub.remove();
  }, [loadAll]);

  const loadPreview = useCallback(async () => {
    if (!cart?.items?.length) {
      setCheckoutPreview(null);
      return;
    }
    try {
      const prev = await memberShopService.previewCheckout({});
      setCheckoutPreview(prev);
    } catch {
      // Ignore transient preview errors while typing
    }
  }, [cart?.items?.length]);

  useEffect(() => {
    if (tab === 'cart') {
      loadPreview();
    }
  }, [tab, loadPreview]);

  const cartQtyByVariantId = useMemo(() => {
    const map: Record<string, { itemId: string; qty: number }> = {};
    for (const item of cart?.items || []) {
      if (item.variantId) {
        map[item.variantId] = { itemId: item.id, qty: item.qty };
      }
    }
    return map;
  }, [cart?.items]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const openProductById = useCallback(async (productId: string) => {
    try {
      const full = await memberShopService.getProductDetail(productId);
      setDetailProduct(full);
      setSelectedVariant(full.variants?.[0] || null);
      setDetailQty(1);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to load product details.');
    }
  }, []);

  const openProductDetail = useCallback(async (p: ShopProductDto) => {
    if (p.isSponsored && p.campaignId) {
      memberShopService.trackAdEvent(p.campaignId, 'CLICK');
    }
    await openProductById(p.id);
  }, [openProductById]);

  const handleQuickAddVariant = useCallback(
    async (variantId: string) => {
      try {
        await memberShopService.addToCart(variantId, 1);
        await loadCartAndOrders();
      } catch (err: any) {
        Alert.alert('Cart', err?.message || 'Could not add item.');
      }
    },
    [loadCartAndOrders],
  );

  const handleQuickAdd = useCallback(
    async (p: ShopProductDto) => {
      const firstVariant = p.variants?.[0];
      if (!firstVariant || !p.inStock) {
        await openProductDetail(p);
        return;
      }
      await handleQuickAddVariant(firstVariant.id);
    },
    [handleQuickAddVariant, openProductDetail],
  );

  const handleUpdateCartItem = useCallback(
    async (itemId: string, nextQty: number) => {
      try {
        await memberShopService.updateCartItem(itemId, nextQty);
        await loadCartAndOrders();
      } catch (err: any) {
        Alert.alert('Cart', err?.message || 'Could not update item.');
      }
    },
    [loadCartAndOrders],
  );

  const handleAddToCart = useCallback(async () => {
    if (!selectedVariant) return;
    try {
      await memberShopService.addToCart(selectedVariant.id, detailQty);
      setDetailProduct(null);
      await loadCartAndOrders();
    } catch (err: any) {
      Alert.alert('Cart', err?.message || 'Could not add item.');
    }
  }, [detailQty, loadCartAndOrders, selectedVariant]);

  const handleBuyNowFromProduct = useCallback(
    async (p: ShopProductDto) => {
      const targetVariant =
        p.variants?.find((v) => v.availableQty > 0) || p.variants?.[0];
      if (!targetVariant || !p.inStock) {
        await openProductDetail(p);
        return;
      }
      setIsSearchOpen(false);
      setCheckoutModal({
        visible: true,
        mode: 'buy_now',
        buyNowItem: {
          productId: p.id,
          title: p.title,
          brand: p.brand,
          sellerName: p.sellerName,
          imageUrl: p.imagesJson?.[0] || null,
          variantId: targetVariant.id,
          variantLabel:
            [targetVariant.flavour, targetVariant.sizeLabel].filter(Boolean).join(' · ') ||
            targetVariant.sku,
          sku: targetVariant.sku,
          unitPriceMinor: targetVariant.priceMinor,
          mrpMinor: targetVariant.mrpMinor,
          availableQty: targetVariant.availableQty,
          qty: 1,
          supportsGymPickup: p.supportsGymPickup,
          supportsSelfDelivery: p.supportsSelfDelivery,
          supportsPlatformCourier: p.supportsPlatformCourier,
        },
      });
    },
    [openProductDetail],
  );

  const handleBuyNowFromDetail = useCallback(() => {
    if (!detailProduct || !selectedVariant) return;
    if (selectedVariant.availableQty <= 0) return;
    const item: BuyNowTarget = {
      productId: detailProduct.id,
      title: detailProduct.title,
      brand: detailProduct.brand,
      sellerName: detailProduct.sellerName,
      imageUrl: detailProduct.imagesJson?.[0] || null,
      variantId: selectedVariant.id,
      variantLabel:
        [selectedVariant.flavour, selectedVariant.sizeLabel].filter(Boolean).join(' · ') ||
        selectedVariant.sku,
      sku: selectedVariant.sku,
      unitPriceMinor: selectedVariant.priceMinor,
      mrpMinor: selectedVariant.mrpMinor,
      availableQty: selectedVariant.availableQty,
      qty: detailQty,
      supportsGymPickup: Boolean(detailProduct.supportsGymPickup),
      supportsSelfDelivery: Boolean(detailProduct.supportsSelfDelivery),
      supportsPlatformCourier: Boolean(detailProduct.supportsPlatformCourier),
    };
    setDetailProduct(null);
    setCheckoutModal({
      visible: true,
      mode: 'buy_now',
      buyNowItem: item,
    });
  }, [detailProduct, detailQty, selectedVariant]);

  const handleOpenCartCheckout = useCallback(() => {
    if (!cart?.items?.length) return;
    setCheckoutModal({
      visible: true,
      mode: 'cart',
      buyNowItem: null,
    });
  }, [cart?.items?.length]);

  const handlePayWithYoupiOrder = useCallback(
    async (ord: any) => {
      if (!ord?.payment?.id) return;
      try {
        const res = await memberShopService.createYoupiCheckoutSession(ord.payment.id, 'UPI');
        const url = res?.session?.checkoutUrl;
        if (url) {
          await Linking.openURL(url);
        } else {
          Alert.alert('Payment Session', 'YouPI payment session created.');
        }
        await loadAll();
      } catch (err: any) {
        Alert.alert('Payment Error', err?.message || 'Could not start YouPI-PG checkout.');
      }
    },
    [loadAll],
  );

  const handleTrackOrder = useCallback(async (ord: any) => {
    try {
      const data = await memberShopService.getCheckoutTracking(ord.checkoutGroupId);
      setTrackingModal({ orderNumber: ord.orderNumber, data });
    } catch {
      setTrackingModal({
        orderNumber: ord.orderNumber,
        data: {
          parentStatus: ord.status,
          shipments: ord.shipment
            ? [
                {
                  shipment: ord.shipment,
                  events: [],
                },
              ]
            : [],
        },
      });
    }
  }, []);

  const handleSubmitUtr = useCallback(async () => {
    if (!utrModalData) return;
    try {
      await memberShopService.submitPaymentUtr(utrModalData.paymentId, {
        utrReference: utrInput,
      });
      Alert.alert(
        'UTR Submitted!',
        'GymDeck Central Admin will verify your payment shortly and notify the seller to pack your order.',
      );
      setUtrModalData(null);
      setTab('orders');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Invalid UTR', err?.message || 'Please check your UTR reference.');
    }
  }, [loadAll, utrInput, utrModalData]);

  const catalogPool = allCatalogProducts.length > 0 ? allCatalogProducts : products;

  const placeholderHints = useMemo(() => {
    const dynamic = catalogPool
      .slice(0, 6)
      .flatMap((p) => [p.title, p.brand])
      .filter((s) => s && s.trim().length > 1);
    const unique = Array.from(new Set(dynamic));
    if (unique.length > 0) {
      return unique.slice(0, 5);
    }
    return ['Supplements', 'Creatine', 'Protein', 'Gym Gear'];
  }, [catalogPool]);

  const localMatched = useMemo(
    () => matchCatalogSuggestions(catalogPool, draftQuery, ownGymOnly),
    [catalogPool, draftQuery, ownGymOnly]
  );

  const expectedScope = ownGymOnly ? 'OWN_GYM' : 'ALL';
  const suggestions = suggestionsState.data;
  const backendMatchesCurrent =
    suggestionsState.scope === expectedScope &&
    suggestions.query.trim().toLowerCase() === draftQuery.trim().toLowerCase();

  const suggestedProducts = useMemo<ShopSuggestionProductDto[]>(() => {
    if (backendMatchesCurrent) {
      return suggestions.products;
    }
    return localMatched.items;
  }, [backendMatchesCurrent, localMatched.items, suggestions.products]);

  const activeMatchMode: 'EXACT' | 'FUZZY' =
    backendMatchesCurrent && suggestions.matchMode
      ? suggestions.matchMode
      : localMatched.matchMode;

  const fallbackSuggestedProducts = useMemo<ShopSuggestionProductDto[]>(() => {
    if (backendMatchesCurrent && suggestions.fallbackProducts?.length) {
      return suggestions.fallbackProducts;
    }
    const scoped = ownGymOnly ? catalogPool.filter((p) => p.isOwnGym) : catalogPool;
    return scoped.slice(0, 6).map((p) => toSuggestionItem(p));
  }, [backendMatchesCurrent, catalogPool, ownGymOnly, suggestions.fallbackProducts]);

  const suggestedBrands = useMemo(() => {
    const q = draftQuery.trim().toLowerCase();
    if (!q) return [];
    const pool = backendMatchesCurrent ? suggestions.brands : [];
    const localBrands = localMatched.items
      .map((p) => p.brand)
      .filter((b) => b && b.toLowerCase().includes(q));
    return Array.from(new Set([...pool, ...localBrands])).slice(0, 5);
  }, [backendMatchesCurrent, draftQuery, localMatched.items, suggestions.brands]);

  const suggestedCategories = useMemo(() => {
    const q = draftQuery.trim().toLowerCase();
    if (!q) return [];
    const pool = backendMatchesCurrent ? suggestions.categories : [];
    const localCats = CATEGORY_TILES.filter(
      (c) =>
        c.key !== 'ALL' &&
        (c.label.toLowerCase().includes(q) ||
          c.key.toLowerCase().includes(q) ||
          (CATEGORY_SYNONYMS_UI[c.key] || []).some(
            (w) => w.startsWith(q) || (q.length >= 3 && w.includes(q))
          ))
    ).map((c) => c.key);
    const matchedProdCats = localMatched.items.map((p) => p.category);
    return Array.from(new Set([...pool, ...localCats, ...matchedProdCats])).slice(0, 4);
  }, [backendMatchesCurrent, draftQuery, localMatched.items, suggestions.categories]);

  const autocompletePhrases = useMemo(
    () =>
      buildAutocompletePhrases(
        draftQuery,
        suggestedProducts,
        backendMatchesCurrent ? suggestions.querySuggestions : undefined
      ),
    [backendMatchesCurrent, draftQuery, suggestedProducts, suggestions.querySuggestions]
  );

  const trendingTerms = useMemo(() => {
    if (backendMatchesCurrent && suggestions.trending.length > 0) {
      return suggestions.trending;
    }
    const scoped = ownGymOnly ? catalogPool.filter((p) => p.isOwnGym) : catalogPool;
    const set = new Set<string>();
    for (const p of scoped) {
      if (p.title) set.add(p.title.trim());
      if (p.brand) set.add(p.brand.trim());
      const catLabel = CATEGORY_LABELS_MAP[p.category];
      if (catLabel) set.add(catLabel);
    }
    return Array.from(set).slice(0, 6);
  }, [backendMatchesCurrent, catalogPool, ownGymOnly, suggestions.trending]);

  const totalAvailableCatalogCount =
    backendMatchesCurrent && typeof suggestions.totalAvailableCount === 'number'
      ? suggestions.totalAvailableCount
      : (ownGymOnly ? catalogPool.filter((p) => p.isOwnGym) : catalogPool).length;

  const handleOpenSearch = useCallback(() => {
    setDraftQuery(appliedQuery);
    setIsSearchOpen(true);
  }, [appliedQuery]);

  const handleCloseSearch = useCallback(() => {
    Keyboard.dismiss();
    setIsSearchOpen(false);
    setDraftQuery(appliedQuery);
  }, [appliedQuery]);

  const handleSubmitSearch = useCallback(
    (nextQ: string) => {
      const clean = nextQ.trim();
      Keyboard.dismiss();
      setDraftQuery(clean);
      setAppliedQuery(clean);
      if (clean) {
        setSelectedCategory('ALL');
        saveRecentSearch(clean);
      }
      setIsSearchOpen(false);
    },
    [saveRecentSearch]
  );

  const handleClearAllSearch = useCallback(() => {
    setDraftQuery('');
    setAppliedQuery('');
  }, []);

  const handleSelectSuggestedProduct = useCallback(
    (sp: ShopSuggestionProductDto) => {
      if (draftQuery.trim()) {
        saveRecentSearch(draftQuery.trim());
      }
      Keyboard.dismiss();
      void openProductById(sp.id);
    },
    [draftQuery, openProductById, saveRecentSearch]
  );

  const handleSelectCategoryFromSearch = useCallback((catKey: string) => {
    Keyboard.dismiss();
    setSelectedCategory(catKey);
    setDraftQuery('');
    setAppliedQuery('');
    setIsSearchOpen(false);
  }, []);

  const totalCartItems = cart?.totalItems || 0;
  const firstCartThumb = resolveShopMediaUrl(
    (allCatalogProducts.length > 0 ? allCatalogProducts : products).find((p) =>
      p.variants?.some((v) => v.id === cart?.items?.[0]?.variantId),
    )?.imagesJson?.[0],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* Clean Minimal Branded Top Header on Obsidian Shell */}
      {!(tab === 'browse' && isSearchOpen) ? (
        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              setIsSearchOpen(false);
              setTab('browse');
            }}
            style={styles.brandBlock}
          >
            <Text style={styles.brandEyebrow}>GYMDECK STORE</Text>
            <View style={styles.brandMainRow}>
              <Text style={styles.brandHeadline}>
                {tab === 'cart'
                  ? 'Your Cart'
                  : tab === 'orders'
                  ? 'Your Orders'
                  : 'Gym Counter & Delivery'}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => {
                setIsSearchOpen(false);
                setTab(tab === 'orders' ? 'browse' : 'orders');
              }}
              style={[styles.iconCircleBtn, tab === 'orders' && styles.iconCircleActive]}
              accessibilityRole="button"
              accessibilityLabel="Open Orders"
            >
              <Package
                size={18}
                color={tab === 'orders' ? M_COLORS.darkInk : M_COLORS.text}
                strokeWidth={2.1}
              />
              {orders.length > 0 && tab !== 'orders' ? (
                <View style={styles.ordersBadgeDot}>
                  <Text style={styles.ordersBadgeText}>{orders.length}</Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setIsSearchOpen(false);
                setTab(tab === 'cart' ? 'browse' : 'cart');
              }}
              style={[styles.iconCircleBtn, tab === 'cart' && styles.iconCircleActive]}
              accessibilityRole="button"
              accessibilityLabel="Open Cart"
            >
              <ShoppingBag
                size={18}
                color={tab === 'cart' ? M_COLORS.darkInk : M_COLORS.text}
                strokeWidth={2.1}
              />
              {totalCartItems > 0 && tab !== 'cart' ? (
                <View style={styles.cartBadgeDot}>
                  <Text style={styles.cartBadgeText}>{totalCartItems}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Sticky Professional Search Bar on Browse Tab */}
      {tab === 'browse' && !loading ? (
        <ShopSearchBar
          isSearchOpen={isSearchOpen}
          query={draftQuery}
          appliedQuery={appliedQuery}
          ownGymOnly={ownGymOnly}
          isFetching={isFetching}
          suggestionsLoading={suggestionsLoading}
          placeholderHints={placeholderHints}
          totalAvailableCount={totalAvailableCatalogCount}
          matchCount={suggestedProducts.length}
          onOpenSearch={handleOpenSearch}
          onCloseSearch={handleCloseSearch}
          onChangeQuery={setDraftQuery}
          onSubmitSearch={handleSubmitSearch}
          onClearAllSearch={handleClearAllSearch}
          onToggleOwnGymOnly={() => setOwnGymOnly((prev) => !prev)}
        />
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
          <Text style={styles.loadingText}>Loading storefront...</Text>
        </View>
      ) : tab === 'browse' && isSearchOpen ? (
        <KeyboardAvoidingView
          style={styles.searchOverlayWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ShopSearchOverlay
            query={draftQuery}
            matchMode={activeMatchMode}
            suggestedProducts={suggestedProducts}
            fallbackProducts={fallbackSuggestedProducts}
            autocompletePhrases={autocompletePhrases}
            suggestedBrands={suggestedBrands}
            suggestedCategories={suggestedCategories}
            trendingTerms={trendingTerms}
            recentSearches={recentSearches}
            suggestionsLoading={suggestionsLoading}
            totalCatalogCount={totalAvailableCatalogCount}
            ownGymOnly={ownGymOnly}
            hasFloatingCartPill={totalCartItems > 0 && !keyboardVisible}
            cartQtyByVariantId={cartQtyByVariantId}
            onSelectProduct={handleSelectSuggestedProduct}
            onFillQuery={setDraftQuery}
            onSubmitTerm={handleSubmitSearch}
            onSelectCategory={handleSelectCategoryFromSearch}
            onRemoveRecentSearch={removeRecentSearch}
            onClearRecentSearches={clearRecentSearches}
            onQuickAddVariant={handleQuickAddVariant}
            onUpdateCartItem={handleUpdateCartItem}
            onToggleOwnGymOnly={() => setOwnGymOnly((prev) => !prev)}
          />
        </KeyboardAvoidingView>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.storeSheet}
          contentContainerStyle={[
            styles.scrollBody,
            tab === 'browse' && totalCartItems > 0 && { paddingBottom: 92 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={M_COLORS.coral}
              colors={[M_COLORS.coral]}
              onRefresh={() => {
                setRefreshing(true);
                loadAll();
              }}
            />
          }
        >
          {tab === 'browse' ? (
            <ShopBrowseView
              winWidth={winWidth}
              appliedQuery={appliedQuery}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              sort={sort}
              onSelectSort={setSort}
              ownGymOnly={ownGymOnly}
              onToggleOwnGymOnly={() => setOwnGymOnly((prev) => !prev)}
              onClearFilters={() => {
                setDraftQuery('');
                setAppliedQuery('');
                setSelectedCategory('ALL');
                setSort('RELEVANCE');
                setOwnGymOnly(false);
              }}
              products={products}
              allCatalogProducts={allCatalogProducts}
              totalProducts={totalProducts}
              sponsoredSlots={sponsoredSlots}
              loyaltyCoinBalance={loyalty.coinBalance}
              cartItemCount={totalCartItems}
              cartQtyByVariantId={cartQtyByVariantId}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onOpenProduct={openProductDetail}
              onQuickAdd={handleQuickAdd}
              onBuyNow={handleBuyNowFromProduct}
              onUpdateCartItem={handleUpdateCartItem}
              onOpenCart={() => setTab('cart')}
            />
          ) : null}

          {tab === 'cart' ? (
            <View style={styles.subPagePad}>
              <ShopCartView
                cart={cart}
                checkoutPreview={checkoutPreview}
                onUpdateQty={handleUpdateCartItem}
                onProceedToCheckout={handleOpenCartCheckout}
                onBrowseStore={() => setTab('browse')}
              />
            </View>
          ) : null}

          {tab === 'orders' ? (
            <View style={styles.subPagePad}>
              <ShopOrdersView
                orders={orders}
                onOpenUtrModal={(ord) => {
                  setUtrModalData({
                    paymentId: ord.payment.id,
                    totalMinor: ord.totalMinor,
                    companyUpiVpa:
                      ord.payment.companyUpiVpa || 'gymdeck.marketplace@icici',
                    beneficiaryName: 'GymDeck Commerce Pvt Ltd',
                  });
                  setUtrInput('');
                }}
                onPayWithYoupi={handlePayWithYoupiOrder}
                onTrackOrder={handleTrackOrder}
                onCancelOrder={async (orderId) => {
                  try {
                    await memberShopService.cancelOrder(
                      orderId,
                      'Cancelled by member',
                    );
                    await loadAll();
                  } catch (err: any) {
                    Alert.alert('Error', err?.message || 'Unable to cancel order.');
                  }
                }}
                onOpenReturnModal={(ord) => {
                  setReturnDesc('');
                  setReturnOrder(ord);
                }}
                onOpenReviewModal={(ord) =>
                  setReviewTarget({
                    orderId: ord.id,
                    productId: ord.items[0].productId,
                    title: ord.items[0].titleSnapshot,
                  })
                }
                onBrowseStore={() => setTab('browse')}
              />
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Blinkit-Style Floating Green "View cart" Pill Bar */}
      {tab === 'browse' && totalCartItems > 0 && (!isSearchOpen || !keyboardVisible) ? (
        <TouchableOpacity
          style={styles.floatingCartPill}
          onPress={() => {
            setIsSearchOpen(false);
            setTab('cart');
          }}
          activeOpacity={0.92}
        >
          <View style={styles.floatingThumbCircle}>
            {firstCartThumb ? (
              <Image
                source={{ uri: firstCartThumb }}
                style={styles.floatingThumbImg}
                resizeMode="cover"
              />
            ) : (
              <ShoppingBag size={18} color={SHOP_COLORS.greenAction} strokeWidth={2.2} />
            )}
          </View>
          <View style={styles.floatingCartTextCol}>
            <Text style={styles.floatingCartTitle}>View cart</Text>
            <Text style={styles.floatingCartSub}>
              {totalCartItems} {totalCartItems === 1 ? 'Item' : 'Items'}
            </Text>
          </View>
          <View style={styles.floatingArrowCircle}>
            <ChevronRight size={17} color="#FFFFFF" strokeWidth={2.6} />
          </View>
        </TouchableOpacity>
      ) : null}

      {/* Editorial Product Detail Sheet */}
      <ProductDetailSheet
        product={detailProduct}
        selectedVariant={selectedVariant}
        qty={detailQty}
        isFavorite={Boolean(detailProduct && favorites[detailProduct.id])}
        onToggleFavorite={toggleFavorite}
        onSelectVariant={setSelectedVariant}
        onChangeQty={(delta) => setDetailQty((q) => Math.max(1, q + delta))}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNowFromDetail}
        onClose={() => setDetailProduct(null)}
      />

      {/* Flipkart-Style Multi-Step Checkout & Payment Modal */}
      <ShopCheckoutModal
        visible={checkoutModal.visible}
        mode={checkoutModal.mode}
        buyNowItem={checkoutModal.buyNowItem}
        onChangeBuyNowQty={(nextQty) =>
          setCheckoutModal((prev) =>
            prev.buyNowItem
              ? { ...prev, buyNowItem: { ...prev.buyNowItem, qty: nextQty } }
              : prev,
          )
        }
        cart={cart}
        onUpdateCartItemQty={handleUpdateCartItem}
        flags={flags}
        loyaltyCoinBalance={loyalty.coinBalance}
        onClose={() =>
          setCheckoutModal({ visible: false, mode: 'cart', buyNowItem: null })
        }
        onOrderCompleted={async (res) => {
          await loadAll();
          if (res.companyUpiPayload) {
            setUtrModalData(res.companyUpiPayload);
            setUtrInput('');
          }
        }}
        onGoToOrders={() => setTab('orders')}
      />

      {/* Multi-Shipment Logistics Tracking Timeline Modal */}
      <Modal visible={Boolean(trackingModal)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.modalTitle}>
                Track {trackingModal?.orderNumber}
              </Text>
              <TouchableOpacity onPress={() => setTrackingModal(null)}>
                <X size={20} color={SHOP_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 12 }}>
              {(trackingModal?.data?.shipments || []).length === 0 ? (
                <Text style={{ color: SHOP_COLORS.inkMuted, fontSize: 13 }}>
                  Shipment is being prepared by the seller. Tracking events will appear once courier pickup is scheduled.
                </Text>
              ) : (
                (trackingModal?.data?.shipments || []).map((entry: any, idx: number) => {
                  const shp = entry.shipment || entry;
                  const events = entry.events || [];
                  return (
                    <View
                      key={shp.id || idx}
                      style={{
                        backgroundColor: SHOP_COLORS.subtle,
                        borderRadius: 14,
                        padding: 12,
                        gap: 6,
                      }}
                    >
                      <Text style={{ color: SHOP_COLORS.ink, fontSize: 13.5, fontWeight: '800' }}>
                        {shp.courierName || shp.provider || 'Courier Partner'} · {shp.status}
                      </Text>
                      {shp.awbNumber ? (
                        <Text style={{ color: SHOP_COLORS.inkSecondary, fontSize: 12 }}>
                          AWB: {shp.awbNumber}
                        </Text>
                      ) : null}
                      {events.length > 0 ? (
                        <View style={{ gap: 6, marginTop: 4 }}>
                          {events.map((ev: any, eIdx: number) => (
                            <View key={ev.id || eIdx} style={{ flexDirection: 'row', gap: 8 }}>
                              <Text style={{ color: SHOP_COLORS.emerald, fontWeight: '900' }}>•</Text>
                              <View style={{ flex: 1 }}>
                                <Text style={{ color: SHOP_COLORS.ink, fontSize: 12, fontWeight: '700' }}>
                                  {ev.normalizedStatus || ev.rawStatus}
                                </Text>
                                {ev.location ? (
                                  <Text style={{ color: SHOP_COLORS.inkMuted, fontSize: 11 }}>
                                    {ev.location}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Company UPI Payment QR + UTR Modal */}
      <Modal visible={Boolean(utrModalData)} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.modalTitle}>Pay GymDeck Marketplace</Text>
              <TouchableOpacity onPress={() => setUtrModalData(null)}>
                <X size={20} color={SHOP_COLORS.ink} />
              </TouchableOpacity>
            </View>

            {utrModalData ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <Text style={styles.modalPrice}>
                  {formatInr(utrModalData.totalMinor)}
                </Text>
                <CompanyUpiQr
                  value={
                    utrModalData.upiIntentUrl ||
                    `upi://pay?pa=${utrModalData.companyUpiVpa}&pn=GymDeck&am=${(
                      utrModalData.totalMinor / 100
                    ).toFixed(2)}&cu=INR`
                  }
                />
                <TouchableOpacity
                  onPress={() => Share.share({ message: utrModalData.companyUpiVpa })}
                  style={styles.copyUpiBtn}
                >
                  <Copy size={14} color={SHOP_COLORS.orange} />
                  <Text style={styles.copyUpiText}>{utrModalData.companyUpiVpa}</Text>
                </TouchableOpacity>
                {utrModalData.upiIntentUrl ? (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(utrModalData.upiIntentUrl!)}
                    style={styles.outlinePill}
                  >
                    <ExternalLink size={14} color={SHOP_COLORS.ink} />
                    <Text style={styles.outlinePillText}>Open UPI App</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            <Text style={styles.smallLabel}>
              Enter 12-digit UTR / Transaction Reference
            </Text>
            <TextInput
              value={utrInput}
              onChangeText={setUtrInput}
              placeholder="e.g. 429812345678"
              placeholderTextColor={SHOP_COLORS.inkMuted}
              style={styles.lightInput}
            />
            <TouchableOpacity onPress={handleSubmitUtr} style={styles.primaryCta}>
              <CheckCircle2 size={16} color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>Submit UTR for Verification</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 7-Day Return Request Modal */}
      <Modal visible={Boolean(returnOrder)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.modalTitle}>Request Return</Text>
              <TouchableOpacity onPress={() => setReturnOrder(null)}>
                <X size={20} color={SHOP_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <View style={styles.chipGroup}>
              {['DAMAGED', 'WRONG_ITEM', 'EXPIRED', 'NOT_NEEDED'].map((rc) => (
                <TouchableOpacity
                  key={rc}
                  onPress={() => setReturnReason(rc)}
                  style={[styles.modeBtn, returnReason === rc && styles.modeBtnActive]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      returnReason === rc && styles.modeBtnTextActive,
                    ]}
                  >
                    {rc}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={returnDesc}
              onChangeText={setReturnDesc}
              placeholder="Describe issue for return desk"
              placeholderTextColor={SHOP_COLORS.inkMuted}
              style={styles.lightInput}
            />
            <TouchableOpacity
              onPress={async () => {
                try {
                  await memberShopService.requestReturn(returnOrder.id, {
                    reasonCode: returnReason,
                    description: returnDesc,
                  });
                  Alert.alert(
                    'Return Requested',
                    'Our team will review your 7-day return request.',
                  );
                  setReturnOrder(null);
                  loadAll();
                } catch (err: any) {
                  Alert.alert('Error', err?.message || 'Unable to submit return.');
                }
              }}
              style={styles.primaryCta}
            >
              <Text style={styles.primaryCtaText}>Submit Return Request</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Verified Review Modal */}
      <Modal visible={Boolean(reviewTarget)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.modalTitle}>Rate {reviewTarget?.title}</Text>
              <TouchableOpacity onPress={() => setReviewTarget(null)}>
                <X size={20} color={SHOP_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setReviewRating(r)}
                  style={[
                    styles.ratingSelectBtn,
                    reviewRating === r && {
                      backgroundColor: SHOP_COLORS.orange,
                      borderColor: SHOP_COLORS.orange,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: reviewRating === r ? '#FFFFFF' : SHOP_COLORS.ink,
                      fontWeight: '800',
                    }}
                  >
                    {r}★
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Write your verified review..."
              placeholderTextColor={SHOP_COLORS.inkMuted}
              style={styles.lightInput}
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
              style={styles.primaryCta}
            >
              <Text style={styles.primaryCtaText}>Publish Review</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  storeSheet: {
    flex: 1,
    backgroundColor: SHOP_COLORS.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
    backgroundColor: M_COLORS.bg,
  },
  brandBlock: {
    flex: 1,
  },
  brandEyebrow: {
    color: M_COLORS.lavenderInk,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  brandMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandHeadline: {
    color: M_COLORS.text,
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconCircleActive: {
    backgroundColor: M_COLORS.lime,
    borderColor: M_COLORS.lime,
  },
  ordersBadgeDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  ordersBadgeText: {
    color: M_COLORS.darkInk,
    fontSize: 9.5,
    fontWeight: '900',
  },
  cartBadgeDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: M_COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: M_COLORS.darkInk,
    fontSize: 9.5,
    fontWeight: '900',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: M_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  scrollBody: {
    paddingTop: 12,
    paddingBottom: 32,
  },
  searchOverlayWrap: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  subPagePad: {
    paddingHorizontal: 16,
  },
  floatingCartPill: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 14,
    backgroundColor: M_COLORS.lime,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: M_COLORS.darkInk,
    paddingLeft: 8,
    paddingRight: 8,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
      },
      android: { elevation: 8 },
    }),
  },
  floatingThumbCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingThumbImg: {
    width: '100%',
    height: '100%',
  },
  floatingCartTextCol: {
    paddingRight: 6,
  },
  floatingCartTitle: {
    color: M_COLORS.darkInk,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 16,
  },
  floatingCartSub: {
    color: 'rgba(18,19,21,0.72)',
    fontSize: 11.5,
    fontWeight: '700',
  },
  floatingArrowCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(18, 19, 21, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 24, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: SHOP_COLORS.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  modalPrice: {
    color: SHOP_COLORS.ink,
    fontSize: 22,
    fontWeight: '900',
  },
  qrWrap: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  copyUpiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: SHOP_COLORS.subtle,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  copyUpiText: {
    color: SHOP_COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  outlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    backgroundColor: SHOP_COLORS.card,
  },
  outlinePillText: {
    color: SHOP_COLORS.ink,
    fontSize: 12.5,
    fontWeight: '700',
  },
  smallLabel: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  lightInput: {
    backgroundColor: SHOP_COLORS.subtle,
    color: SHOP_COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    fontSize: 13.5,
  },
  primaryCta: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: SHOP_COLORS.subtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  modeBtnActive: {
    backgroundColor: SHOP_COLORS.orange,
    borderColor: SHOP_COLORS.orange,
  },
  modeBtnText: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  ratingSelectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: SHOP_COLORS.subtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
});

/**
 * GymDeck Owner Mobile - In-Place Inventory & Pro-Shop Command View
 *
 * Designed in alignment with GymDeck Desktop Inventory (frontend/Inventory.jsx):
 * - Notched Executive Hero Card with stock valuation & primary Add Product CTA
 * - 2x2 Executive KPI Grid (Catalogue Items, Valuation, Stock Health, Vendors) with crisp black icons
 * - 3-Tab Workspace Switcher (Catalogue, Stock Ledger, Suppliers) + Quick Stock Operations
 * - Search & Inline Category Filter Dropdown with dark-toned category icons
 * - Clean Borderless Product Cards with 3-column metrics, bottom-right cutout notch & centered View button
 * - Smooth bottom-to-top animated Modals (Add Product with shake validation, Product Details, Stock Operations)
 * - Pagination (10 items per page)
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
  RefreshControl,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Package,
  Search,
  Plus,
  Filter,
  Truck,
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  ShieldCheck,
  CheckCircle2,
  Tag,
  ShoppingBag,
  Phone,
  MapPin,
  IndianRupee,
  Layers,
  Eye,
  X,
  Trash2,
  History,
  Sliders,
  TrendingUp,
  Droplets,
  Dumbbell,
  Shirt,
  ArrowUpRight,
  ArrowDownRight,
  Camera,
  Image as ImageIcon,
  FolderOpen,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const inventoryStorage = new MMKV({ id: 'gymdeck_inventory_storage' });
const STORAGE_KEY = 'gymdeck_inventory_items';
const LEDGER_KEY = 'gymdeck_inventory_ledger';
const ORDERS_KEY = 'gymdeck_purchase_orders';

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  sku: string;
  costPrice: number;
  sellingPrice: number;
  stockCount: number;
  reorderLevel: number;
  unit: string;
  images?: string[];
}

export type InventoryWorkspaceTab = 'catalogue' | 'ledger' | 'suppliers' | 'inventory' | 'orders';

const normalizeWorkspaceTab = (tab: InventoryWorkspaceTab): 'catalogue' | 'ledger' | 'suppliers' => {
  if (tab === 'orders' || tab === 'ledger') return 'ledger';
  if (tab === 'suppliers') return 'suppliers';
  return 'catalogue';
};

export interface SupplierItem {
  id: string;
  name: string;
  category: string;
  contact: string;
  city: string;
  leadDays: string;
}

export interface PurchaseOrderItem {
  id: string;
  poNumber: string;
  supplierName: string;
  summary: string;
  amount: number;
  status: 'PENDING' | 'DELIVERED';
  date: string;
}

export interface StockMovementItem {
  id: string;
  productId: string;
  productName: string;
  type: 'RECEIVE' | 'ADJUST';
  delta: number;
  balanceAfter: number;
  reason: string;
  timestamp: string;
}

export interface InPlaceInventoryViewProps {
  isDark?: boolean;
  onClose?: () => void;
  initialTab?: InventoryWorkspaceTab;
  refreshing?: boolean;
  onRefresh?: () => void;
}

const CATEGORY_OPTIONS = [
  'All Categories',
  'Supplements & Protein',
  'Beverages & Hydration',
  'Apparel & Merch',
  'Gym Gear & Straps',
];

const getCategoryIcon = (category: string) => {
  const lower = category.toLowerCase();
  if (lower.includes('all')) return Layers;
  if (lower.includes('beverage') || lower.includes('hydration')) return Droplets;
  if (lower.includes('apparel') || lower.includes('merch')) return Shirt;
  if (lower.includes('gear') || lower.includes('strap')) return Dumbbell;
  return Package;
};

const DEFAULT_ITEMS: InventoryItem[] = [
  {
    id: 'inv-01',
    name: 'Whey Isolate Protein (2kg Tub)',
    category: 'Supplements & Protein',
    sku: 'WHEY-ISO-01',
    costPrice: 4200,
    sellingPrice: 5800,
    stockCount: 14,
    reorderLevel: 5,
    unit: 'Tubs',
  },
  {
    id: 'inv-02',
    name: 'Electrolyte Energy BCAA (Peach)',
    category: 'Beverages & Hydration',
    sku: 'BCAA-PCH-02',
    costPrice: 1200,
    sellingPrice: 1950,
    stockCount: 4,
    reorderLevel: 6,
    unit: 'Cans',
  },
  {
    id: 'inv-03',
    name: 'Heavy Duty Weightlifting Straps',
    category: 'Gym Gear & Straps',
    sku: 'STRAP-PRO-03',
    costPrice: 350,
    sellingPrice: 799,
    stockCount: 22,
    reorderLevel: 8,
    unit: 'Pairs',
  },
  {
    id: 'inv-04',
    name: 'GymDeck Signature Cotton Shaker',
    category: 'Apparel & Merch',
    sku: 'SHK-BLK-04',
    costPrice: 200,
    sellingPrice: 450,
    stockCount: 30,
    reorderLevel: 10,
    unit: 'Units',
  },
];

export const InPlaceInventoryView: React.FC<InPlaceInventoryViewProps> = ({
  isDark = false,
  initialTab = 'catalogue',
  refreshing = false,
  onRefresh,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<'catalogue' | 'ledger' | 'suppliers'>(() =>
    normalizeWorkspaceTab(initialTab),
  );

  useEffect(() => {
    setWorkspaceTab(normalizeWorkspaceTab(initialTab));
  }, [initialTab]);

  const [suppliers] = useState<SupplierItem[]>([
    {
      id: 'sup-01',
      name: 'NutraCore Wholesale India',
      category: 'Supplements & Protein',
      contact: '+91 98201 44120',
      city: 'Mumbai, MH',
      leadDays: '2–3 days',
    },
    {
      id: 'sup-02',
      name: 'HydroFuel Distributors',
      category: 'Beverages & Hydration',
      contact: '+91 98114 77890',
      city: 'Bengaluru, KA',
      leadDays: '1–2 days',
    },
    {
      id: 'sup-03',
      name: 'IronCraft Fitness Gear',
      category: 'Gym Gear & Straps',
      contact: '+91 98300 61250',
      city: 'Kolkata, WB',
      leadDays: '3–5 days',
    },
  ]);

  const [orders, setOrders] = useState<PurchaseOrderItem[]>(() => {
    try {
      const raw = inventoryStorage.getString(ORDERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'po-01',
        poNumber: 'PO-2026-084',
        supplierName: 'NutraCore Wholesale India',
        summary: '12× Whey Isolate Protein (2kg Tub)',
        amount: 50400,
        status: 'PENDING',
        date: 'Today',
      },
      {
        id: 'po-02',
        poNumber: 'PO-2026-079',
        supplierName: 'HydroFuel Distributors',
        summary: '24× Electrolyte Energy BCAA Cans',
        amount: 28800,
        status: 'DELIVERED',
        date: '2 days ago',
      },
    ];
  });

  useEffect(() => {
    try {
      inventoryStorage.set(ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  const [items, setItems] = useState<InventoryItem[]>(() => {
    try {
      const raw = inventoryStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_ITEMS;
  });

  useEffect(() => {
    try {
      inventoryStorage.set(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const [movements, setMovements] = useState<StockMovementItem[]>(() => {
    try {
      const raw = inventoryStorage.getString(LEDGER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'mov-01',
        productId: 'inv-01',
        productName: 'Whey Isolate Protein (2kg Tub)',
        type: 'RECEIVE',
        delta: 14,
        balanceAfter: 14,
        reason: 'Opening stock sync',
        timestamp: 'Today',
      },
      {
        id: 'mov-02',
        productId: 'inv-02',
        productName: 'Electrolyte Energy BCAA (Peach)',
        type: 'ADJUST',
        delta: -2,
        balanceAfter: 4,
        reason: 'Pro-shop counter sale',
        timestamp: 'Yesterday',
      },
    ];
  });

  useEffect(() => {
    try {
      inventoryStorage.set(LEDGER_KEY, JSON.stringify(movements));
    } catch {
      // ignore
    }
  }, [movements]);

  // Search, Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Modals
  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null);
  const [createdItem, setCreatedItem] = useState<InventoryItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [stockOpMode, setStockOpMode] = useState<'receive' | 'adjust' | null>(null);

  // Add Item Form
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Supplements & Protein');
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [isFormCategoryOpen, setIsFormCategoryOpen] = useState(false);
  const [isFormCategoryMounted, setIsFormCategoryMounted] = useState(false);
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formCost, setFormCost] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formStock, setFormStock] = useState('');
  const [formReorder, setFormReorder] = useState('');
  const [formUnit, setFormUnit] = useState('');
  const [formImages, setFormImages] = useState<string[]>([]);

  const MAX_PRODUCT_IMAGES = 5;

  const pickProductImages = async (source: 'camera' | 'gallery' | 'files') => {
    const remaining = MAX_PRODUCT_IMAGES - formImages.length;
    if (remaining <= 0) return;

    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (perm.status !== 'granted') return;
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        });
        if (!result.canceled && result.assets?.length) {
          setFormImages((prev) => [...prev, result.assets[0].uri].slice(0, MAX_PRODUCT_IMAGES));
        }
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.85,
        legacy: source === 'files',
      });
      if (!result.canceled && result.assets?.length) {
        const uris = result.assets.map((a) => a.uri);
        setFormImages((prev) => [...prev, ...uris].slice(0, MAX_PRODUCT_IMAGES));
      }
    } catch {
      // ignore picker errors gracefully
    }
  };

  const availableCategories = useMemo(() => {
    const base = CATEGORY_OPTIONS.filter((c) => c !== 'All Categories');
    const merged = [...base];
    customCategories.forEach((c) => {
      if (!merged.some((existing) => existing.toLowerCase() === c.toLowerCase())) {
        merged.push(c);
      }
    });
    return merged;
  }, [customCategories]);

  const handleAddCustomCategory = () => {
    const trimmed = customCategoryInput.trim();
    if (!trimmed) return;
    setCustomCategories((prev) =>
      prev.some((c) => c.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
    setFormCategory(trimmed);
    setCustomCategoryInput('');
    setIsAddingCustomCategory(false);
    setIsFormCategoryOpen(false);
  };

  // Stock Operations Form
  const [opItemId, setOpItemId] = useState('');
  const [opQuantity, setOpQuantity] = useState('');
  const [opReason, setOpReason] = useState('');

  // Animations (Smooth bottom-to-top sheets matching Add New Member modal)
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(750)).current;
  const detailBackdropAnim = useRef(new Animated.Value(0)).current;
  const detailTranslateY = useRef(new Animated.Value(750)).current;
  const createdBackdropAnim = useRef(new Animated.Value(0)).current;
  const createdTranslateY = useRef(new Animated.Value(750)).current;
  const stockOpBackdropAnim = useRef(new Animated.Value(0)).current;
  const stockOpTranslateY = useRef(new Animated.Value(750)).current;
  const formCategoryAnim = useRef(new Animated.Value(0)).current;

  // Shake & red border validation
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const [missingErrors, setMissingErrors] = useState<{
    name?: boolean;
    cost?: boolean;
    price?: boolean;
    stock?: boolean;
    opQty?: boolean;
  }>({});
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerValidationShake = (fields: Array<keyof typeof missingErrors>) => {
    const errMap: typeof missingErrors = {};
    fields.forEach((f) => {
      errMap[f] = true;
    });
    setMissingErrors(errMap);

    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();

    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      setMissingErrors({});
    }, 900);
  };

  // Add Modal Animation
  useEffect(() => {
    if (isAddModalOpen) {
      addModalBackdropAnim.setValue(0);
      addModalTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(addModalTranslateY, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]).start();
    }
  }, [isAddModalOpen]);

  const closeAddModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(addModalBackdropAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(addModalTranslateY, { toValue: 750, duration: 240, useNativeDriver: true }),
    ]).start(() => {
      setIsAddModalOpen(false);
      setIsFormCategoryOpen(false);
      if (onClosed) onClosed();
    });
  };

  // Detail Modal Animation
  useEffect(() => {
    if (detailItem) {
      detailBackdropAnim.setValue(0);
      detailTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(detailBackdropAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(detailTranslateY, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]).start();
    }
  }, [detailItem]);

  const closeDetailModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(detailBackdropAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(detailTranslateY, { toValue: 750, duration: 240, useNativeDriver: true }),
    ]).start(() => {
      setDetailItem(null);
      if (onClosed) onClosed();
    });
  };

  // Created Modal Animation
  useEffect(() => {
    if (createdItem) {
      createdBackdropAnim.setValue(0);
      createdTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(createdBackdropAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(createdTranslateY, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]).start();
    }
  }, [createdItem]);

  const closeCreatedModal = (onClosed?: () => void) => {
    Animated.parallel([
      Animated.timing(createdBackdropAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(createdTranslateY, { toValue: 750, duration: 240, useNativeDriver: true }),
    ]).start(() => {
      setCreatedItem(null);
      if (onClosed) onClosed();
    });
  };

  // Stock Op Modal Animation
  useEffect(() => {
    if (stockOpMode) {
      if (!opItemId && items.length > 0) {
        setOpItemId(items[0].id);
      }
      stockOpBackdropAnim.setValue(0);
      stockOpTranslateY.setValue(750);
      Animated.parallel([
        Animated.timing(stockOpBackdropAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(stockOpTranslateY, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]).start();
    }
  }, [stockOpMode]);

  const closeStockOpModal = () => {
    Animated.parallel([
      Animated.timing(stockOpBackdropAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(stockOpTranslateY, { toValue: 750, duration: 240, useNativeDriver: true }),
    ]).start(() => {
      setStockOpMode(null);
      setOpQuantity('');
      setOpReason('');
    });
  };

  // Form Category Dropdown Animation
  useEffect(() => {
    if (isFormCategoryOpen) {
      setIsFormCategoryMounted(true);
      Animated.timing(formCategoryAnim, { toValue: 1, duration: 220, useNativeDriver: false }).start();
    } else {
      Animated.timing(formCategoryAnim, { toValue: 0, duration: 180, useNativeDriver: false }).start(({ finished }) => {
        if (finished) setIsFormCategoryMounted(false);
      });
    }
  }, [isFormCategoryOpen]);

  // Filtered Items & Pagination
  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      if (selectedCategory !== 'All Categories' && i.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = i.name.toLowerCase().includes(q);
        const matchSku = i.sku.toLowerCase().includes(q);
        const matchCat = i.category.toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchCat) return false;
      }
      return true;
    });
  }, [items, selectedCategory, searchQuery]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (validCurrentPage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, validCurrentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory]);

  // KPIs (aligned with Desktop Inventory)
  const stats = useMemo(() => {
    const totalSkus = items.length;
    const outOfStock = items.filter((i) => i.stockCount <= 0).length;
    const lowStock = items.filter((i) => i.stockCount > 0 && i.stockCount <= i.reorderLevel).length;
    const totalValuation = items.reduce((acc, c) => acc + c.costPrice * c.stockCount, 0);
    const totalUnits = items.reduce((acc, c) => acc + c.stockCount, 0);
    return { totalSkus, outOfStock, lowStock, totalValuation, totalUnits };
  }, [items]);

  const appendMovement = (
    product: InventoryItem,
    type: 'RECEIVE' | 'ADJUST',
    delta: number,
    balanceAfter: number,
    reason: string,
  ) => {
    const entry: StockMovementItem = {
      id: `mov-${Date.now().toString(36)}`,
      productId: product.id,
      productName: product.name,
      type,
      delta,
      balanceAfter,
      reason,
      timestamp: 'Just now',
    };
    setMovements((prev) => [entry, ...prev]);
  };

  // Add Product
  const handleAddItem = () => {
    const missing: Array<'name' | 'cost' | 'price' | 'stock'> = [];
    if (!formName.trim()) missing.push('name');
    if (!formCost.trim() || Number(formCost) <= 0) missing.push('cost');
    if (!formPrice.trim() || Number(formPrice) <= 0) missing.push('price');
    if (!formStock.trim() || Number(formStock) < 0) missing.push('stock');

    if (missing.length > 0) {
      triggerValidationShake(missing);
      return;
    }

    const newItem: InventoryItem = {
      id: `inv-${Date.now().toString(36)}`,
      name: formName.trim(),
      category: formCategory,
      sku: formSku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      costPrice: Number(formCost),
      sellingPrice: Number(formPrice),
      stockCount: Number(formStock),
      reorderLevel: Math.max(1, Number(formReorder) || 5),
      unit: formUnit.trim() || 'Units',
      images: formImages,
    };

    setItems((prev) => [newItem, ...prev]);
    appendMovement(newItem, 'RECEIVE', newItem.stockCount, newItem.stockCount, 'Initial stock entry');
    closeAddModal(() => {
      setFormName('');
      setFormSku('');
      setFormCost('');
      setFormPrice('');
      setFormStock('');
      setFormReorder('');
      setFormUnit('');
      setFormImages([]);
      setCreatedItem(newItem);
    });
  };

  const handleAdjustItemStock = (item: InventoryItem, delta: number, reason: string) => {
    const nextBalance = Math.max(0, item.stockCount + delta);
    const updated = { ...item, stockCount: nextBalance };
    setItems((prev) => prev.map((p) => (p.id === item.id ? updated : p)));
    if (detailItem?.id === item.id) {
      setDetailItem(updated);
    }
    appendMovement(item, delta >= 0 ? 'RECEIVE' : 'ADJUST', delta, nextBalance, reason);
  };

  const handleSubmitStockOp = () => {
    const qty = Number(opQuantity);
    if (!opQuantity.trim() || Number.isNaN(qty) || qty <= 0) {
      triggerValidationShake(['opQty']);
      return;
    }
    const target = items.find((i) => i.id === opItemId);
    if (!target) return;
    const delta = stockOpMode === 'receive' ? qty : -qty;
    const defaultReason = stockOpMode === 'receive' ? 'Supplier batch received' : 'Manual stock adjustment';
    handleAdjustItemStock(target, delta, opReason.trim() || defaultReason);
    closeStockOpModal();
  };

  const pageBg = isDark ? '#0B0F19' : '#F8FAFC';

  return (
    <View style={[styles.container, { backgroundColor: pageBg }]}>
      {/* ── 1. Fixed Notched Executive Inventory Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={{ position: 'relative' }}>
          <View
            style={{
              position: 'absolute',
              top: -1,
              left: 0,
              right: 0,
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10,
              elevation: 10,
            }}
            pointerEvents="none"
          >
            <View
              style={{
                width: 190,
                height: 10,
                borderBottomLeftRadius: 12,
                borderBottomRightRadius: 12,
                backgroundColor: pageBg,
              }}
            />
          </View>

          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: '#042F2E',
                borderColor: '#134E4A',
                paddingTop: 22,
                paddingBottom: 18,
                paddingHorizontal: 18,
                borderRadius: 18,
              },
            ]}
          >
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="invHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#042F2E" stopOpacity={1} />
                    <Stop offset="55%" stopColor="#0F172A" stopOpacity={1} />
                    <Stop offset="100%" stopColor="#134E4A" stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#invHeroGrad)" rx={18} />
                <Circle cx="88%" cy="18%" r="72" fill="none" stroke="rgba(45, 212, 191, 0.14)" strokeWidth={1.5} />
                <Circle cx="88%" cy="18%" r="44" fill="none" stroke="rgba(45, 212, 191, 0.08)" strokeWidth={1} />
              </Svg>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  backgroundColor: 'rgba(45, 212, 191, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(45, 212, 191, 0.34)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Package size={14} color="#5EEAD4" strokeWidth={2.3} />
              </View>
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: '#5EEAD4' }}>
                PRO-SHOP &amp; INVENTORY
              </Text>
            </View>

            <Text style={{ fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.5 }}>
              Stock &amp; Catalogue
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: '#CBD5E1', marginTop: 4 }} numberOfLines={2}>
              Track pro-shop SKUs, asset valuation, stock ledger movements &amp; vendor restocks
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} color="#34D399" strokeWidth={2.2} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#F1F5F9' }}>
                  {stats.totalSkus} SKUs · {stats.totalUnits} Units
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsAddModalOpen(true)}
                delayPressIn={0}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                  borderRadius: 11,
                }}
              >
                <Plus size={14} color="#0F172A" strokeWidth={2.7} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }}>
                  Add Product
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="always"
        nestedScrollEnabled
        scrollEventThrottle={16}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#0D9488"
              colors={['#0D9488']}
            />
          ) : undefined
        }
        contentContainerStyle={{ paddingBottom: layout.bottomNavHeight + 48 }}
      >

      {/* ── 2. 2-Column Executive KPI Row (Catalogue Items & Valuation) ── */}
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        {[
          {
            label: 'CATALOGUE ITEMS',
            value: String(stats.totalSkus),
            sub: `${stats.totalUnits} units in stock`,
            Icon: Package,
          },
          {
            label: 'VALUATION',
            value: `₹${stats.totalValuation.toLocaleString('en-IN')}`,
            sub: 'Cost basis value',
            Icon: IndianRupee,
          },
        ].map((item) => {
          const IconComp = item.Icon;
          return (
            <View
              key={item.label}
              style={{
                flex: 1,
                borderRadius: 15,
                padding: 14,
                borderWidth: 1,
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1.5 },
                shadowOpacity: 0.04,
                shadowRadius: 4,
                elevation: 1,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    letterSpacing: 0.7,
                    color: isDark ? '#94A3B8' : '#64748B',
                  }}
                >
                  {item.label}
                </Text>
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconComp size={15} color={isDark ? '#F8FAFC' : '#000000'} strokeWidth={2.3} />
                </View>
              </View>

              <Text
                numberOfLines={1}
                style={{
                  fontSize: 21,
                  fontWeight: '900',
                  letterSpacing: -0.5,
                  color: isDark ? '#FFFFFF' : '#0F172A',
                  marginTop: 6,
                }}
              >
                {item.value}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: isDark ? '#64748B' : '#94A3B8',
                  marginTop: 2,
                }}
              >
                {item.sub}
              </Text>
            </View>
          );
        })}
      </View>

      {/* ── 3. Clean 2-Tab Workspace Switcher (Catalogue & Ledger) ── */}
      <View style={{ paddingHorizontal: 16, marginBottom: 14, flexDirection: 'row', gap: 8 }}>
        {(
          [
            { id: 'catalogue', label: `Catalogue (${items.length})`, Icon: Package },
            { id: 'ledger', label: `Ledger (${movements.length})`, Icon: History },
          ] as const
        ).map((tab) => {
          const active = workspaceTab === tab.id;
          const TabIcon = tab.Icon;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setWorkspaceTab(tab.id)}
              delayPressIn={0}
              activeOpacity={0.82}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                height: 40,
                borderRadius: 11,
                borderWidth: 1,
                backgroundColor: active
                  ? isDark
                    ? '#14B8A6'
                    : '#0F172A'
                  : isDark
                    ? '#0F172A'
                    : '#FFFFFF',
                borderColor: active
                  ? isDark
                    ? '#14B8A6'
                    : '#0F172A'
                  : isDark
                    ? '#1E293B'
                    : '#E2E8F0',
              }}
            >
              <TabIcon
                size={14}
                color={active ? '#FFFFFF' : isDark ? '#94A3B8' : '#0F172A'}
                strokeWidth={2.3}
              />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 12.5,
                  fontWeight: '800',
                  color: active ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A',
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── 4. Catalogue Tab ── */}
      {workspaceTab === 'catalogue' && (
        <>
          {/* Search & Black Inline Category Filter Row */}
          <View style={styles.searchFilterRow}>
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
              <TextInput
                style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                placeholder="Search product, SKU, category..."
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
                  backgroundColor: isDark ? '#1E293B' : '#0F172A',
                  borderColor: isDark ? '#334155' : '#0F172A',
                },
              ]}
              onPress={() => setIsFilterDropdownOpen((v) => !v)}
              delayPressIn={0}
              activeOpacity={0.82}
            >
              <View style={styles.filterTriggerInner}>
                <Filter size={13} color="#FFFFFF" strokeWidth={2.3} />
                <Text style={[styles.filterDropdownLabel, { color: '#FFFFFF' }]} numberOfLines={1}>
                  {selectedCategory === 'All Categories' ? 'All' : selectedCategory}
                </Text>
                <ChevronDown size={13} color="rgba(255,255,255,0.8)" strokeWidth={2.3} />
              </View>
            </TouchableOpacity>
          </View>

          {isFilterDropdownOpen && (
            <View
              style={{
                marginHorizontal: 16,
                marginBottom: 14,
                borderRadius: 12,
                borderWidth: 1,
                overflow: 'hidden',
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              }}
            >
              {['All Categories', ...availableCategories].map((cat, idx, arr) => {
                const selected = selectedCategory === cat;
                const CatIcon = getCategoryIcon(cat);
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => {
                      setSelectedCategory(cat);
                      setIsFilterDropdownOpen(false);
                    }}
                    delayPressIn={0}
                    activeOpacity={0.78}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: 14,
                      paddingVertical: 11,
                      backgroundColor: selected
                        ? isDark
                          ? '#1E293B'
                          : '#F8FAFC'
                        : 'transparent',
                      borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                      borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <CatIcon size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: selected ? '800' : '600',
                          color: isDark ? '#F8FAFC' : '#0F172A',
                        }}
                      >
                        {cat}
                      </Text>
                    </View>
                    {selected && <Check size={14} color={isDark ? '#5EEAD4' : '#0F172A'} strokeWidth={2.6} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Product Cards Stream */}
          <View style={styles.cardListContainer}>
            {paginatedItems.length === 0 ? (
              <View
                style={{
                  alignItems: 'center',
                  paddingVertical: 34,
                  paddingHorizontal: 20,
                  borderRadius: 18,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <Package size={32} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
                <Text style={{ fontSize: 15, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 10 }}>
                  {items.length === 0 ? 'No Products Stocked Yet' : 'No Matching Products'}
                </Text>
                <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 17 }}>
                  {items.length === 0
                    ? 'Add your first pro-shop SKU to begin tracking inventory & sales.'
                    : 'Try clearing your search or selecting another category.'}
                </Text>
              </View>
            ) : (
              paginatedItems.map((item) => {
                const isOut = item.stockCount <= 0;
                const isLow = item.stockCount > 0 && item.stockCount <= item.reorderLevel;
                const CatIcon = getCategoryIcon(item.category);

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.productCard,
                      {
                        position: 'relative',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#1E293B' : '#E2E8F0',
                        padding: 16,
                        paddingBottom: 18,
                      },
                    ]}
                  >
                    {/* Header: Category Icon + Category + Bold Name + Right Retail Price */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 13,
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderWidth: 1,
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <CatIcon size={20} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.2} />
                      </View>

                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            letterSpacing: 0.8,
                            color: isDark ? '#5EEAD4' : '#0D9488',
                          }}
                          numberOfLines={1}
                        >
                          {item.category.toUpperCase()}
                        </Text>
                        <Text
                          style={{
                            fontSize: 16.5,
                            fontWeight: '900',
                            letterSpacing: -0.35,
                            color: isDark ? '#FFFFFF' : '#0F172A',
                            marginTop: 2,
                          }}
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                      </View>

                      <View style={{ alignItems: 'flex-end' }}>
                        <Text
                          style={{
                            fontSize: 9.5,
                            fontWeight: '800',
                            letterSpacing: 0.6,
                            color: isDark ? '#64748B' : '#94A3B8',
                          }}
                        >
                          RETAIL
                        </Text>
                        <Text
                          style={{
                            fontSize: 17.5,
                            fontWeight: '900',
                            letterSpacing: -0.3,
                            color: isDark ? '#FFFFFF' : '#0F172A',
                            marginTop: 1,
                          }}
                        >
                          ₹{item.sellingPrice.toLocaleString('en-IN')}
                        </Text>
                      </View>
                    </View>

                    {/* Clean 2-Column Borderless Metrics Row */}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginTop: 14,
                        paddingTop: 12,
                        borderTopWidth: 1,
                        borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                      }}
                    >
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Package size={11.5} color={isDark ? '#94A3B8' : '#334155'} strokeWidth={2.3} />
                          <Text style={[styles.prodMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                            ON HAND
                          </Text>
                        </View>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 14.5,
                            fontWeight: '800',
                            color: isOut || isLow ? '#EF4444' : isDark ? '#F8FAFC' : '#0F172A',
                            marginTop: 3,
                          }}
                        >
                          {item.stockCount} {item.unit}
                        </Text>
                      </View>

                      <View style={[styles.prodMetricDivider, { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]} />

                      <View style={{ flex: 1, paddingLeft: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Tag size={11.5} color={isDark ? '#94A3B8' : '#334155'} strokeWidth={2.3} />
                          <Text style={[styles.prodMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                            COST BASIS
                          </Text>
                        </View>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 14.5,
                            fontWeight: '800',
                            color: isDark ? '#F8FAFC' : '#0F172A',
                            marginTop: 3,
                          }}
                        >
                          ₹{item.costPrice.toLocaleString('en-IN')}
                        </Text>
                      </View>
                    </View>

                    {/* Minimal Footer Row */}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginTop: 14,
                        paddingTop: 12,
                        paddingRight: 112,
                        borderTopWidth: 1,
                        borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: isOut || isLow ? '#EF4444' : isDark ? '#94A3B8' : '#64748B',
                        }}
                      >
                        {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                      </Text>
                    </View>

                    {/* Bottom-Right Cutout Notch with Centered View Button */}
                    <View
                      style={{
                        position: 'absolute',
                        right: 22,
                        bottom: -1,
                        width: 98,
                        height: 36,
                        borderTopLeftRadius: 15,
                        borderTopRightRadius: 15,
                        backgroundColor: pageBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingTop: 2,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => setDetailItem(item)}
                        delayPressIn={0}
                        activeOpacity={0.82}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                          backgroundColor: isDark ? '#1E293B' : '#0F172A',
                          width: 82,
                          height: 27,
                          borderRadius: 9,
                        }}
                      >
                        <Eye size={12.5} color="#FFFFFF" strokeWidth={2.3} />
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>View</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {/* Pagination Bar (10 items per page) */}
            {filteredItems.length > 0 && totalPages > 1 && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 14,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: isDark ? '#94A3B8' : '#64748B' }}>
                  Page {validCurrentPage} of {totalPages} · {filteredItems.length} total
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    disabled={validCurrentPage <= 1}
                    onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    delayPressIn={0}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      borderWidth: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: validCurrentPage <= 1 ? 0.4 : 1,
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    }}
                  >
                    <ChevronLeft size={15} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                  </TouchableOpacity>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                    const isActivePage = pageNum === validCurrentPage;
                    return (
                      <TouchableOpacity
                        key={pageNum}
                        onPress={() => setCurrentPage(pageNum)}
                        delayPressIn={0}
                        style={{
                          minWidth: 32,
                          height: 32,
                          paddingHorizontal: 8,
                          borderRadius: 9,
                          borderWidth: 1,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: isActivePage ? '#0D9488' : isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isActivePage ? '#0D9488' : isDark ? '#334155' : '#E2E8F0',
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '800',
                            color: isActivePage ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A',
                          }}
                        >
                          {pageNum}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  <TouchableOpacity
                    disabled={validCurrentPage >= totalPages}
                    onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    delayPressIn={0}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      borderWidth: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: validCurrentPage >= totalPages ? 0.4 : 1,
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    }}
                  >
                    <ChevronRight size={15} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </>
      )}

      {/* ── 5. Stock Ledger & Purchase Orders Tab (Desktop Parity) ── */}
      {workspaceTab === 'ledger' && (
        <View style={styles.cardListContainer}>
          <Text style={[styles.sectionSubHeader, { color: isDark ? '#94A3B8' : '#64748B' }]}>
            RECENT STOCK MOVEMENTS
          </Text>
          {movements.map((mov) => {
            const isPositive = mov.delta >= 0;
            return (
              <View
                key={mov.id}
                style={[
                  styles.productCard,
                  {
                    padding: 14,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        backgroundColor: isPositive
                          ? isDark
                            ? 'rgba(16,185,129,0.16)'
                            : '#ECFDF5'
                          : isDark
                            ? 'rgba(239,68,68,0.16)'
                            : '#FEF2F2',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {isPositive ? (
                        <ArrowUpRight size={16} color="#10B981" strokeWidth={2.4} />
                      ) : (
                        <ArrowDownRight size={16} color="#EF4444" strokeWidth={2.4} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        {mov.productName}
                      </Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 1 }}>
                        {mov.reason} · {mov.timestamp}
                      </Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        fontSize: 14.5,
                        fontWeight: '900',
                        color: isPositive ? '#10B981' : '#EF4444',
                      }}
                    >
                      {isPositive ? `+${mov.delta}` : mov.delta}
                    </Text>
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: isDark ? '#64748B' : '#94A3B8' }}>
                      Bal: {mov.balanceAfter}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}

          <Text style={[styles.sectionSubHeader, { color: isDark ? '#94A3B8' : '#64748B', marginTop: 8 }]}>
            PURCHASE ORDERS
          </Text>
          {orders.map((po) => {
            const isDelivered = po.status === 'DELIVERED';
            return (
              <View
                key={po.id}
                style={[
                  styles.productCard,
                  {
                    padding: 15,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                    {po.poNumber}
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 7,
                      backgroundColor: isDelivered
                        ? isDark
                          ? 'rgba(16,185,129,0.16)'
                          : '#ECFDF5'
                        : isDark
                          ? 'rgba(251,146,60,0.16)'
                          : '#FFF7ED',
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: isDelivered ? '#10B981' : '#EA580C' }}>
                      {po.status}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 3 }}>
                  {po.supplierName} · {po.date}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#E2E8F0' : '#334155', marginTop: 8 }}>
                  {po.summary}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 12,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                    ₹{po.amount.toLocaleString('en-IN')}
                  </Text>
                  {!isDelivered && (
                    <TouchableOpacity
                      onPress={() => {
                        setOrders((prev) => prev.map((o) => (o.id === po.id ? { ...o, status: 'DELIVERED' } : o)));
                      }}
                      delayPressIn={0}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 9,
                        backgroundColor: isDark ? '#1E293B' : '#0F172A',
                      }}
                    >
                      <Check size={12.5} color="#10B981" strokeWidth={2.6} />
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>Mark Delivered</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* ── 6. Suppliers Tab ── */}
      {workspaceTab === 'suppliers' && (
        <View style={styles.cardListContainer}>
          {suppliers.map((sup) => (
            <View
              key={sup.id}
              style={[
                styles.productCard,
                {
                  padding: 16,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderWidth: 1,
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Truck size={18} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.7, color: isDark ? '#5EEAD4' : '#0D9488' }}>
                    {sup.category.toUpperCase()}
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 2 }}>
                    {sup.name}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 12,
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                }}
              >
                <View style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Phone size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#CBD5E1' : '#334155' }}>
                      {sup.contact}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <MapPin size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#CBD5E1' : '#334155' }}>
                      {sup.city} · Lead {sup.leadDays}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    const poNum = `PO-2026-${Math.floor(100 + Math.random() * 900)}`;
                    const newPo: PurchaseOrderItem = {
                      id: `po-${Date.now().toString(36)}`,
                      poNumber: poNum,
                      supplierName: sup.name,
                      summary: `Standard Restock · ${sup.category}`,
                      amount: 12500,
                      status: 'PENDING',
                      date: 'Just now',
                    };
                    setOrders((prev) => [newPo, ...prev]);
                    setWorkspaceTab('ledger');
                  }}
                  delayPressIn={0}
                  activeOpacity={0.82}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: isDark ? '#1E293B' : '#0F172A',
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                  }}
                >
                  <ShoppingBag size={13} color="#FFFFFF" strokeWidth={2.3} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>Order PO</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Brand Signature Footer */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>
      </ScrollView>

      {/* ── 7. Add Product Modal (Bottom-to-Top + Shake Validation) ── */}
      {isAddModalOpen && (
        <Modal visible={isAddModalOpen} transparent animationType="none" onRequestClose={() => closeAddModal()}>
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.48)' }]}>
              <TouchableWithoutFeedback onPress={() => closeAddModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.sheetContainer,
                {
                  maxHeight: '90%',
                  padding: 20,
                  paddingBottom: 34,
                  transform: [{ translateY: addModalTranslateY }],
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Add Pro-Shop Product</Text>
                  <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    Enroll SKU, pricing &amp; initial stock balance
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => closeAddModal()}
                  delayPressIn={0}
                  style={[
                    styles.closeSquareBtn,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' },
                  ]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingHorizontal: 6, paddingBottom: 8 }}
                style={{ marginTop: 16 }}
              >
                <View style={{ gap: 14 }}>
                  <View>
                    <Text style={[styles.inputLabel, { color: missingErrors.name ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                      PRODUCT NAME *
                    </Text>
                    <Animated.View style={{ transform: [{ translateX: missingErrors.name ? shakeAnim : 0 }] }}>
                      <TextInput
                        style={[
                          styles.textInput,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                            borderColor: missingErrors.name ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          },
                        ]}
                        placeholder="e.g. Creatine Monohydrate 300g"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={formName}
                        onChangeText={(val) => {
                          setFormName(val);
                          if (missingErrors.name) setMissingErrors((p) => ({ ...p, name: false }));
                        }}
                      />
                    </Animated.View>
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CATEGORY</Text>
                    <TouchableOpacity
                      onPress={() => setIsFormCategoryOpen((p) => !p)}
                      delayPressIn={0}
                      activeOpacity={0.82}
                      style={[
                        styles.textInput,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isFormCategoryOpen ? '#0D9488' : isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '600', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        {formCategory}
                      </Text>
                      <Animated.View
                        style={{
                          transform: [
                            { rotate: formCategoryAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
                          ],
                        }}
                      >
                        <ChevronDown size={15} color={isFormCategoryOpen ? '#0D9488' : isDark ? '#94A3B8' : '#64748B'} />
                      </Animated.View>
                    </TouchableOpacity>
                  </View>

                  {isFormCategoryMounted && (
                    <Animated.View
                      style={{
                        opacity: formCategoryAnim,
                        maxHeight: formCategoryAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 290] }),
                        borderRadius: 12,
                        borderWidth: 1,
                        backgroundColor: isDark ? '#111827' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        overflow: 'hidden',
                      }}
                    >
                      {availableCategories.map((c) => {
                        const isSel = formCategory === c;
                        const CatIcon = getCategoryIcon(c);
                        return (
                          <TouchableOpacity
                            key={c}
                            onPress={() => {
                              setFormCategory(c);
                              setIsFormCategoryOpen(false);
                              setIsAddingCustomCategory(false);
                            }}
                            delayPressIn={0}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingHorizontal: 12,
                              paddingVertical: 11,
                              borderBottomWidth: 1,
                              borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                              backgroundColor: isSel ? (isDark ? 'rgba(13,148,136,0.16)' : '#F0FDFA') : 'transparent',
                            }}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                              <CatIcon size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
                              <Text style={{ fontSize: 13, fontWeight: isSel ? '800' : '600', color: isSel ? '#0D9488' : isDark ? '#F8FAFC' : '#0F172A' }}>
                                {c}
                              </Text>
                            </View>
                            {isSel && <Check size={14} color="#0D9488" strokeWidth={2.5} />}
                          </TouchableOpacity>
                        );
                      })}

                      {!isAddingCustomCategory ? (
                        <TouchableOpacity
                          onPress={() => setIsAddingCustomCategory(true)}
                          delayPressIn={0}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 12,
                            paddingVertical: 11,
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          }}
                        >
                          <Plus size={14} color="#0D9488" strokeWidth={2.5} />
                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0D9488' }}>
                            Custom Category
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                            padding: 10,
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          }}
                        >
                          <TextInput
                            style={[
                              styles.textInput,
                              {
                                flex: 1,
                                height: 38,
                                paddingVertical: 0,
                                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                                borderColor: isDark ? '#334155' : '#CBD5E1',
                                color: isDark ? '#FFFFFF' : '#0F172A',
                              },
                            ]}
                            placeholder="e.g. Recovery & Wellness"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            value={customCategoryInput}
                            onChangeText={setCustomCategoryInput}
                            autoFocus
                          />
                          <TouchableOpacity
                            onPress={handleAddCustomCategory}
                            delayPressIn={0}
                            style={{
                              height: 38,
                              paddingHorizontal: 14,
                              borderRadius: 10,
                              backgroundColor: '#0D9488',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>Add</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </Animated.View>
                  )}

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>SKU / BARCODE</Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                        placeholder="e.g. CR-MONO-300"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={formSku}
                        onChangeText={setFormSku}
                      />
                    </View>
                    <View style={{ flex: 0.85 }}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>UNIT TYPE</Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                        placeholder="e.g. Tubs"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={formUnit}
                        onChangeText={setFormUnit}
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: missingErrors.cost ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                        COST PRICE (₹) *
                      </Text>
                      <Animated.View style={{ transform: [{ translateX: missingErrors.cost ? shakeAnim : 0 }] }}>
                        <TextInput
                          style={[
                            styles.textInput,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: missingErrors.cost ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. 800"
                          keyboardType="numeric"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formCost}
                          onChangeText={(val) => {
                            setFormCost(val);
                            if (missingErrors.cost) setMissingErrors((p) => ({ ...p, cost: false }));
                          }}
                        />
                      </Animated.View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: missingErrors.price ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                        RETAIL PRICE (₹) *
                      </Text>
                      <Animated.View style={{ transform: [{ translateX: missingErrors.price ? shakeAnim : 0 }] }}>
                        <TextInput
                          style={[
                            styles.textInput,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: missingErrors.price ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. 1200"
                          keyboardType="numeric"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formPrice}
                          onChangeText={(val) => {
                            setFormPrice(val);
                            if (missingErrors.price) setMissingErrors((p) => ({ ...p, price: false }));
                          }}
                        />
                      </Animated.View>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: missingErrors.stock ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                        INITIAL STOCK *
                      </Text>
                      <Animated.View style={{ transform: [{ translateX: missingErrors.stock ? shakeAnim : 0 }] }}>
                        <TextInput
                          style={[
                            styles.textInput,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: missingErrors.stock ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. 15"
                          keyboardType="numeric"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formStock}
                          onChangeText={(val) => {
                            setFormStock(val);
                            if (missingErrors.stock) setMissingErrors((p) => ({ ...p, stock: false }));
                          }}
                        />
                      </Animated.View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>REORDER LEVEL</Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                        placeholder="e.g. 5"
                        keyboardType="numeric"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={formReorder}
                        onChangeText={setFormReorder}
                      />
                    </View>
                  </View>

                  {/* Product Images Upload (Max 5: Camera / Gallery / Files) */}
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569', marginBottom: 0 }]}>
                        PRODUCT IMAGES ({formImages.length}/5)
                      </Text>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: isDark ? '#64748B' : '#94A3B8' }}>
                        Max 5 images
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {[
                        { key: 'camera' as const, label: 'Camera', Icon: Camera },
                        { key: 'gallery' as const, label: 'Gallery', Icon: ImageIcon },
                        { key: 'files' as const, label: 'Files', Icon: FolderOpen },
                      ].map((src) => {
                        const disabled = formImages.length >= MAX_PRODUCT_IMAGES;
                        const SrcIcon = src.Icon;
                        return (
                          <TouchableOpacity
                            key={src.key}
                            disabled={disabled}
                            onPress={() => pickProductImages(src.key)}
                            delayPressIn={0}
                            activeOpacity={0.8}
                            style={{
                              flex: 1,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              height: 40,
                              borderRadius: 10,
                              borderWidth: 1,
                              opacity: disabled ? 0.45 : 1,
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            }}
                          >
                            <SrcIcon size={14} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.2} />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>
                              {src.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {formImages.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 10, paddingTop: 10 }}
                      >
                        {formImages.map((uri, idx) => (
                          <View
                            key={`${uri}-${idx}`}
                            style={{
                              position: 'relative',
                              width: 68,
                              height: 68,
                              borderRadius: 12,
                              overflow: 'hidden',
                              borderWidth: 1,
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            }}
                          >
                            <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                            {idx === 0 && (
                              <View
                                style={{
                                  position: 'absolute',
                                  bottom: 3,
                                  left: 3,
                                  paddingHorizontal: 5,
                                  paddingVertical: 1,
                                  borderRadius: 4,
                                  backgroundColor: 'rgba(15, 23, 42, 0.82)',
                                }}
                              >
                                <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#FFFFFF' }}>COVER</Text>
                              </View>
                            )}
                            <TouchableOpacity
                              onPress={() => setFormImages((prev) => prev.filter((_, i) => i !== idx))}
                              delayPressIn={0}
                              style={{
                                position: 'absolute',
                                top: 3,
                                right: 3,
                                width: 20,
                                height: 20,
                                borderRadius: 10,
                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <X size={11} color="#FFFFFF" strokeWidth={2.6} />
                            </TouchableOpacity>
                          </View>
                        ))}
                      </ScrollView>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.submitItemBtn, { backgroundColor: isDark ? '#14B8A6' : '#0D9488' }]}
                    onPress={handleAddItem}
                  >
                    <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.submitItemBtnText}>Enrol Item in Stock</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 8. Product Detail Modal (Bottom-to-Top Smooth Open & Close) ── */}
      {detailItem && (
        <Modal visible={Boolean(detailItem)} transparent animationType="none" onRequestClose={() => closeDetailModal()}>
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: detailBackdropAnim, backgroundColor: 'rgba(0,0,0,0.48)' }]}>
              <TouchableWithoutFeedback onPress={() => closeDetailModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.sheetContainer,
                {
                  padding: 20,
                  paddingBottom: 34,
                  transform: [{ translateY: detailTranslateY }],
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  paddingBottom: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                }}
              >
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.9, color: isDark ? '#5EEAD4' : '#0D9488' }}>
                    {detailItem.category.toUpperCase()} · {detailItem.sku}
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 3 }}>
                    {detailItem.name}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => closeDetailModal()}
                  delayPressIn={0}
                  style={[
                    styles.closeSquareBtn,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' },
                  ]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              {detailItem.images && detailItem.images.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingTop: 14 }}
                >
                  {detailItem.images.map((uri, idx) => (
                    <Image
                      key={`${uri}-${idx}`}
                      source={{ uri }}
                      style={{
                        width: 76,
                        height: 76,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      }}
                      resizeMode="cover"
                    />
                  ))}
                </ScrollView>
              )}

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
                {[
                  { label: 'RETAIL PRICE', value: `₹${detailItem.sellingPrice.toLocaleString('en-IN')}` },
                  { label: 'COST BASIS', value: `₹${detailItem.costPrice.toLocaleString('en-IN')}` },
                  { label: 'ON HAND', value: `${detailItem.stockCount} ${detailItem.unit}` },
                  { label: 'REORDER LIMIT', value: `${detailItem.reorderLevel} ${detailItem.unit}` },
                  {
                    label: 'PROFIT MARGIN',
                    value: `${detailItem.sellingPrice > 0 ? Math.round(((detailItem.sellingPrice - detailItem.costPrice) / detailItem.sellingPrice) * 100) : 0}%`,
                  },
                  {
                    label: 'STOCK VALUE',
                    value: `₹${(detailItem.costPrice * detailItem.stockCount).toLocaleString('en-IN')}`,
                  },
                ].map((m) => (
                  <View
                    key={m.label}
                    style={{
                      width: '48.2%',
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: 12,
                      borderWidth: 1,
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6, color: isDark ? '#94A3B8' : '#64748B' }}>
                      {m.label}
                    </Text>
                    <Text style={{ fontSize: 14.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 3 }}>
                      {m.value}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Quick Stock Adjustment */}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                {[
                  { label: '-1 Unit', delta: -1, reason: 'Manual deduction (-1)' },
                  { label: '+1 Unit', delta: 1, reason: 'Manual addition (+1)' },
                  { label: '+10 Restock', delta: 10, reason: 'Batch restock (+10)' },
                ].map((btn) => (
                  <TouchableOpacity
                    key={btn.label}
                    onPress={() => handleAdjustItemStock(detailItem, btn.delta, btn.reason)}
                    delayPressIn={0}
                    style={{
                      flex: 1,
                      height: 38,
                      borderRadius: 10,
                      borderWidth: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: btn.delta > 0 ? '#0D9488' : '#EF4444' }}>
                      {btn.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <TouchableOpacity
                  onPress={() => {
                    const targetId = detailItem.id;
                    closeDetailModal(() => {
                      setItems((prev) => prev.filter((p) => p.id !== targetId));
                    });
                  }}
                  delayPressIn={0}
                  style={{
                    flex: 0.85,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: '#DC2626',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Trash2 size={14} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF' }}>Delete</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => closeDetailModal()}
                  delayPressIn={0}
                  style={{
                    flex: 1.35,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: isDark ? '#1E293B' : '#0F172A',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>Close</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 9. Product Stocked Confirmation Modal ── */}
      {createdItem && (
        <Modal visible={Boolean(createdItem)} transparent animationType="none" onRequestClose={() => closeCreatedModal()}>
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: createdBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
              <TouchableWithoutFeedback onPress={() => closeCreatedModal()}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.sheetContainer,
                {
                  padding: 20,
                  paddingBottom: 34,
                  transform: [{ translateY: createdTranslateY }],
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CheckCircle2 size={22} color="#10B981" strokeWidth={2.4} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 1.1, color: '#10B981' }}>
                      INVENTORY UPDATED
                    </Text>
                    <Text style={{ fontSize: 19, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 2 }}>
                      Product Stocked
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => closeCreatedModal()}
                  delayPressIn={0}
                  style={[
                    styles.closeSquareBtn,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' },
                  ]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <View
                style={{
                  marginTop: 16,
                  padding: 15,
                  borderRadius: 16,
                  borderWidth: 1,
                  backgroundColor: isDark ? '#111827' : '#F8FAFC',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.7, color: '#0D9488' }}>
                  {createdItem.category.toUpperCase()} · {createdItem.sku}
                </Text>
                <Text style={{ fontSize: 16.5, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 4 }}>
                  {createdItem.name}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B', marginTop: 4 }}>
                  {createdItem.stockCount} {createdItem.unit} · Retail ₹{createdItem.sellingPrice.toLocaleString('en-IN')}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
                <TouchableOpacity
                  onPress={() => {
                    const target = createdItem;
                    closeCreatedModal(() => setDetailItem(target));
                  }}
                  delayPressIn={0}
                  style={{
                    flex: 1,
                    height: 46,
                    borderRadius: 12,
                    borderWidth: 1,
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Eye size={14} color={isDark ? '#E2E8F0' : '#0F172A'} strokeWidth={2.3} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#E2E8F0' : '#0F172A' }}>View SKU</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => closeCreatedModal()}
                  delayPressIn={0}
                  style={{
                    flex: 1.25,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: '#0D9488',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Check size={15} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>Done</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 10. Stock Operations Modal (Receive / Adjust Stock) ── */}
      {stockOpMode && (
        <Modal visible={Boolean(stockOpMode)} transparent animationType="none" onRequestClose={closeStockOpModal}>
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: stockOpBackdropAnim, backgroundColor: 'rgba(0,0,0,0.48)' }]}>
              <TouchableWithoutFeedback onPress={closeStockOpModal}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.sheetContainer,
                {
                  maxHeight: '85%',
                  padding: 20,
                  paddingBottom: 34,
                  transform: [{ translateY: stockOpTranslateY }],
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                    {stockOpMode === 'receive' ? 'Receive Stock Batch' : 'Adjust Stock Balance'}
                  </Text>
                  <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    {stockOpMode === 'receive'
                      ? 'Add incoming units and record in ledger'
                      : 'Deduct damaged, sold, or audited units'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={closeStockOpModal}
                  delayPressIn={0}
                  style={[
                    styles.closeSquareBtn,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' },
                  ]}
                >
                  <X size={16} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 6, paddingBottom: 8 }}
                style={{ marginTop: 14 }}
              >
                <View style={{ gap: 14 }}>
                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>SELECT PRODUCT</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                      {items.map((prod) => {
                        const sel = opItemId === prod.id;
                        return (
                          <TouchableOpacity
                            key={prod.id}
                            onPress={() => setOpItemId(prod.id)}
                            delayPressIn={0}
                            style={[
                              styles.catChip,
                              {
                                backgroundColor: sel ? '#0D9488' : isDark ? '#1E293B' : '#F1F5F9',
                                borderColor: sel ? '#0D9488' : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            <Text style={[styles.catChipText, { color: sel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#334155' }]}>
                              {prod.name} ({prod.stockCount})
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: missingErrors.opQty ? '#EF4444' : isDark ? '#94A3B8' : '#475569' }]}>
                      QUANTITY *
                    </Text>
                    <Animated.View style={{ transform: [{ translateX: missingErrors.opQty ? shakeAnim : 0 }] }}>
                      <TextInput
                        style={[
                          styles.textInput,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                            borderColor: missingErrors.opQty ? '#EF4444' : isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          },
                        ]}
                        placeholder="e.g. 10"
                        keyboardType="numeric"
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={opQuantity}
                        onChangeText={(val) => {
                          setOpQuantity(val);
                          if (missingErrors.opQty) setMissingErrors((p) => ({ ...p, opQty: false }));
                        }}
                      />
                    </Animated.View>
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>REASON / NOTE</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder={stockOpMode === 'receive' ? 'e.g. Supplier invoice #INV-204' : 'e.g. Pro-shop counter sale'}
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={opReason}
                      onChangeText={setOpReason}
                    />
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.submitItemBtn,
                      { backgroundColor: stockOpMode === 'receive' ? '#0D9488' : '#0F172A' },
                    ]}
                    onPress={handleSubmitStockOp}
                  >
                    <Check size={15} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.submitItemBtnText}>
                      {stockOpMode === 'receive' ? 'Confirm Stock Receipt' : 'Apply Stock Adjustment'}
                    </Text>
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
    flex: 1,
    paddingTop: 12,
  },
  heroOuterWrapper: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#042F2E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 3,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    gap: 7,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    height: '100%',
    paddingVertical: 0,
  },
  filterDropdownTrigger: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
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
    maxWidth: 86,
  },
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  sectionSubHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 2,
  },
  productCard: {
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  prodMetricDivider: {
    width: 1,
    height: 24,
  },
  prodMetricLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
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
    fontSize: 19,
    fontWeight: '900',
  },
  sheetSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeSquareBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 5,
  },
  textInput: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    marginRight: 7,
  },
  catChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  submitItemBtn: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
  submitItemBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default InPlaceInventoryView;

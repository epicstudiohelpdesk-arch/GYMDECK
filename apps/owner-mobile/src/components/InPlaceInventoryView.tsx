/**
 * GymDeck Owner Mobile - In-Place Inventory & Pro-Shop Catalog View
 *
 * Designed to seamlessly embed inside Home/Finance tabs when 'inventory' is active,
 * or as a standalone screen (/inventory).
 *
 * Features:
 * - Executive Hero Card with obsidian/teal aura styling & stock valuation metrics
 * - 4 Compact KPI Tiles (Total SKUs, In Stock, Low Threshold, Stock Value)
 * - Side-by-side search bar and dropdown filter button (All, Supplements, Drinks, Gear, Merch)
 * - BottomSheet Filter Modal with category options
 * - Product Cards with stock level indicators, batch unit prices, low inventory warnings, and restock actions
 * - Stock New Item Modal with SKU label, category picker, cost price, retail price, and initial stock count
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
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Package,
  Search,
  Plus,
  Filter,
  Boxes,
  Truck,
  TrendingDown,
  AlertTriangle,
  ChevronDown,
  Check,
  ShieldCheck,
  CheckCircle2,
  Tag,
  ShoppingBag,
  Phone,
  MapPin,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const inventoryStorage = new MMKV({ id: 'gymdeck_inventory_storage' });
const STORAGE_KEY = 'gymdeck_inventory_items';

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
}

const CATEGORY_OPTIONS = [
  'All Categories',
  'Supplements & Protein',
  'Beverages & Hydration',
  'Apparel & Merch',
  'Gym Gear & Straps',
];

export type InventoryWorkspaceTab = 'inventory' | 'orders' | 'suppliers';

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

export interface InPlaceInventoryViewProps {
  isDark?: boolean;
  onClose?: () => void;
  initialTab?: InventoryWorkspaceTab;
}

export const InPlaceInventoryView: React.FC<InPlaceInventoryViewProps> = ({
  isDark = false,
  initialTab = 'inventory',
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<InventoryWorkspaceTab>(initialTab);

  useEffect(() => {
    setWorkspaceTab(initialTab);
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
      category: 'Gym Gear & Apparel',
      contact: '+91 98300 61250',
      city: 'Kolkata, WB',
      leadDays: '3–5 days',
    },
  ]);

  const [orders, setOrders] = useState<PurchaseOrderItem[]>(() => {
    try {
      const raw = inventoryStorage.getString('gymdeck_purchase_orders');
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
      inventoryStorage.set('gymdeck_purchase_orders', JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);
  // Load inventory
  const [items, setItems] = useState<InventoryItem[]>(() => {
    try {
      const raw = inventoryStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [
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
  });

  useEffect(() => {
    try {
      inventoryStorage.set(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      // ignore
    }
  }, [items]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Add Item Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Supplements & Protein');
  const [formSku, setFormSku] = useState('');
  const [formCost, setFormCost] = useState('1000');
  const [formPrice, setFormPrice] = useState('1500');
  const [formStock, setFormStock] = useState('10');
  const [formUnit, setFormUnit] = useState('Units');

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

  // Filtered Items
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

  // KPIs
  const stats = useMemo(() => {
    const totalSkus = items.length;
    const lowStock = items.filter((i) => i.stockCount <= i.reorderLevel).length;
    const totalValuation = items.reduce((acc, c) => acc + c.costPrice * c.stockCount, 0);
    const totalUnits = items.reduce((acc, c) => acc + c.stockCount, 0);
    return { totalSkus, lowStock, totalValuation, totalUnits };
  }, [items]);

  // Add Product
  const handleAddItem = () => {
    if (!formName.trim()) {
      Alert.alert('Required', 'Please enter item name.');
      return;
    }

    const newItem: InventoryItem = {
      id: `inv-${Date.now().toString(36)}`,
      name: formName.trim(),
      category: formCategory,
      sku: formSku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      costPrice: Number(formCost) || 500,
      sellingPrice: Number(formPrice) || 800,
      stockCount: Number(formStock) || 10,
      reorderLevel: 5,
      unit: formUnit.trim() || 'Units',
    };

    setItems((prev) => [newItem, ...prev]);
    setIsAddModalOpen(false);
    setFormName('');
    setFormSku('');
    Alert.alert('Product Stocked', `${newItem.name} added to pro-shop inventory.`);
  };

  const handleRestock = (id: string) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id === id) {
          return { ...i, stockCount: i.stockCount + 10 };
        }
        return i;
      })
    );
    Alert.alert('Stock Updated', 'Added 10 units to inventory balance.');
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Action Button (No Cross Button) ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#042F2E' : '#CCFBF1', borderColor: isDark ? '#115E59' : '#99F6E4' }]}>
            <Package size={18} color={isDark ? '#2DD4BF' : '#0D9488'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#2DD4BF' : '#0D9488' }]}>
              PRO-SHOP & SUPPLIES
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Stock & Inventory
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#14B8A6' : '#0D9488' }]}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Stock Item</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#042F2E', borderColor: isDark ? '#1E293B' : '#134E4A' }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="invHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#042F2E" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#115E59" stopOpacity={0.85} />
                  <Stop offset="100%" stopColor="#0F172A" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#invHeroGrad)" rx={18} />
              <Circle cx="88%" cy="18%" r="70" fill="none" stroke="rgba(45, 212, 191, 0.12)" strokeWidth={1.5} />
              <Circle cx="88%" cy="18%" r="45" fill="none" stroke="rgba(45, 212, 191, 0.08)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#2DD4BF' }]} />
              <Text style={styles.heroStatusTag}>SUPPLY CHAIN LOGISTICS</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#2DD4BF" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>LOCAL SQLITE LEDGER</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>₹{stats.totalValuation.toLocaleString('en-IN')}</Text>
              <Text style={styles.heroSubLabel}>Total Asset Stock Valuation</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>LOW STOCK ALERTS</Text>
              <Text style={[styles.heroRevenueAmount, stats.lowStock > 0 ? { color: '#F87171' } : {}]}>
                {stats.lowStock} SKUs Low
              </Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>CATALOG SKUS</Text>
              <Text style={styles.heroStripValue}>{stats.totalSkus} Lines</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>ON-HAND UNITS</Text>
              <Text style={styles.heroStripValue}>{stats.totalUnits} Units</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>INVENTORY AUDIT</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>Synchronized</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>SKUS</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(45, 212, 191, 0.15)' : '#CCFBF1' }]}>
              <Boxes size={12} color="#0D9488" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.totalSkus}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Products</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>UNITS</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <Package size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.totalUnits}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>On shelf</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>LOW STOCK</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEE2E2' }]}>
              <AlertTriangle size={12} color="#DC2626" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: stats.lowStock > 0 ? '#EF4444' : isDark ? '#F8FAFC' : '#0F172A' }]}>
            {stats.lowStock}
          </Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Restock</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>VALUE</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#DBEAFE' }]}>
              <Tag size={12} color="#2563EB" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>₹{(stats.totalValuation / 1000).toFixed(0)}k</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Cost value</Text>
        </View>
      </View>

      {/* ── 3B. Workspace Switcher: Inventory · Orders · Suppliers ── */}
      <View style={styles.workspaceTabsRow}>
        {(
          [
            { id: 'inventory', label: 'Inventory', icon: Package },
            { id: 'orders', label: 'Orders', icon: ShoppingBag },
            { id: 'suppliers', label: 'Suppliers', icon: Truck },
          ] as const
        ).map((tab) => {
          const active = workspaceTab === tab.id;
          const IconComp = tab.icon;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setWorkspaceTab(tab.id)}
              activeOpacity={0.8}
              style={[
                styles.workspaceTabBtn,
                {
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
                },
              ]}
            >
              <IconComp
                size={13}
                color={active ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569'}
                strokeWidth={2.2}
              />
              <Text
                style={[
                  styles.workspaceTabText,
                  { color: active ? '#FFFFFF' : isDark ? '#CBD5E1' : '#334155' },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {workspaceTab === 'inventory' && (
      <>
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
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: selectedCategory !== 'All Categories' ? '#14B8A6' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={14} color={selectedCategory !== 'All Categories' ? '#14B8A6' : isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
            <Text
              style={[
                styles.filterDropdownLabel,
                { color: selectedCategory !== 'All Categories' ? '#14B8A6' : isDark ? '#CBD5E1' : '#334155' },
              ]}
              numberOfLines={1}
            >
              {selectedCategory}
            </Text>
            <ChevronDown size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Main Product Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredItems.map((item) => {
          const isLow = item.stockCount <= item.reorderLevel;

          return (
            <View
              key={item.id}
              style={[
                styles.productCard,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.prodHeader}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.prodName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                      {item.name}
                    </Text>
                    {isLow && (
                      <View style={[styles.lowStockTag, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2' }]}>
                        <Text style={styles.lowStockTagText}>LOW STOCK</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.prodCategory, { color: isDark ? '#2DD4BF' : '#0D9488' }]}>
                    {item.category} · SKU: {item.sku}
                  </Text>
                </View>
              </View>

              {/* Price & Quantity Strip */}
              <View style={[styles.prodMetricsStrip, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
                <View style={styles.prodMetricCol}>
                  <Text style={[styles.prodMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ON HAND</Text>
                  <Text style={[styles.prodMetricVal, { color: isLow ? '#EF4444' : isDark ? '#F8FAFC' : '#0F172A' }]}>
                    {item.stockCount} {item.unit}
                  </Text>
                </View>
                <View style={styles.prodMetricDivider} />
                <View style={styles.prodMetricCol}>
                  <Text style={[styles.prodMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>RETAIL PRICE</Text>
                  <Text style={[styles.prodMetricVal, { color: isDark ? '#2DD4BF' : '#0D9488' }]}>
                    ₹{item.sellingPrice.toLocaleString('en-IN')}
                  </Text>
                </View>
                <View style={styles.prodMetricDivider} />
                <View style={styles.prodMetricCol}>
                  <Text style={[styles.prodMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>COST BASIS</Text>
                  <Text style={[styles.prodMetricVal, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    ₹{item.costPrice.toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              {/* Restock Button */}
              <View style={styles.prodFooterRow}>
                <TouchableOpacity
                  style={[styles.restockBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                  onPress={() => handleRestock(item.id)}
                  activeOpacity={0.75}
                >
                  <Plus size={12} color={isDark ? '#2DD4BF' : '#0D9488'} strokeWidth={2.6} />
                  <Text style={[styles.restockBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                    Restock +10 {item.unit}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
      </>
      )}

      {workspaceTab === 'orders' && (
        <View style={styles.cardListContainer}>
          {orders.map((po) => {
            const isDelivered = po.status === 'DELIVERED';
            return (
              <View
                key={po.id}
                style={[
                  styles.productCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                <View style={styles.prodHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Text style={[styles.prodName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {po.poNumber}
                      </Text>
                      <View
                        style={[
                          styles.lowStockTag,
                          {
                            backgroundColor: isDelivered
                              ? isDark
                                ? 'rgba(16,185,129,0.16)'
                                : '#ECFDF5'
                              : isDark
                              ? 'rgba(251,146,60,0.16)'
                              : '#FFF7ED',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.lowStockTagText,
                            { color: isDelivered ? '#10B981' : '#EA580C' },
                          ]}
                        >
                          {po.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.prodCategory, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      {po.supplierName} · {po.date}
                    </Text>
                  </View>
                </View>

                <Text style={{ fontSize: 12.5, fontWeight: '600', color: isDark ? '#E2E8F0' : '#334155', marginBottom: 10 }}>
                  {po.summary}
                </Text>

                <View style={styles.prodFooterRow}>
                  <Text style={{ fontSize: 13.5, fontWeight: '900', color: isDark ? '#F8FAFC' : '#0F172A' }}>
                    ₹{po.amount.toLocaleString('en-IN')}
                  </Text>
                  {!isDelivered && (
                    <TouchableOpacity
                      style={[
                        styles.restockBtn,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                      onPress={() => {
                        setOrders((prev) =>
                          prev.map((o) => (o.id === po.id ? { ...o, status: 'DELIVERED' } : o))
                        );
                        Alert.alert('Order Received', `${po.poNumber} marked as delivered.`);
                      }}
                      activeOpacity={0.75}
                    >
                      <Check size={12} color="#10B981" strokeWidth={2.6} />
                      <Text style={[styles.restockBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                        Mark Delivered
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {workspaceTab === 'suppliers' && (
        <View style={styles.cardListContainer}>
          {suppliers.map((sup) => (
            <View
              key={sup.id}
              style={[
                styles.productCard,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={styles.prodHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.prodName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                    {sup.name}
                  </Text>
                  <Text style={[styles.prodCategory, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                    {sup.category} · Lead time {sup.leadDays}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Phone size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#CBD5E1' : '#334155' }}>
                    {sup.contact}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <MapPin size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: isDark ? '#CBD5E1' : '#334155' }}>
                    {sup.city}
                  </Text>
                </View>
              </View>

              <View style={styles.prodFooterRow}>
                <TouchableOpacity
                  style={[
                    styles.restockBtn,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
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
                    setWorkspaceTab('orders');
                    Alert.alert('Order Placed', `${poNum} created for ${sup.name}.`);
                  }}
                  activeOpacity={0.75}
                >
                  <Plus size={12} color={isDark ? '#2DD4BF' : '#0D9488'} strokeWidth={2.6} />
                  <Text style={[styles.restockBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                    Create Restock Order
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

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
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Filter by Category</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Select inventory classification</Text>

            <View style={{ marginTop: 14, gap: 8 }}>
              {CATEGORY_OPTIONS.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.sheetOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? '#042F2E' : '#CCFBF1'
                          : isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isSelected ? '#14B8A6' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => {
                      setSelectedCategory(cat);
                      setIsFilterDropdownOpen(false);
                    }}
                  >
                    <Text style={[styles.sheetOptLabel, { color: isSelected ? '#14B8A6' : isDark ? '#FFFFFF' : '#0F172A' }]}>
                      {cat}
                    </Text>
                    {isSelected && <Check size={16} color="#14B8A6" strokeWidth={2.8} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 7. Stock Item Modal ── */}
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
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Stock Pro-Shop Product</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Enroll product into inventory records</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>PRODUCT NAME *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. Creatine Monohydrate 300g"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formName}
                    onChangeText={setFormName}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CATEGORY</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', marginTop: 4 }}>
                    {CATEGORY_OPTIONS.filter((c) => c !== 'All Categories').map((c) => {
                      const isSel = formCategory === c;
                      return (
                        <TouchableOpacity
                          key={c}
                          style={[
                            styles.catChip,
                            {
                              backgroundColor: isSel ? '#0D9488' : isDark ? '#1E293B' : '#F1F5F9',
                              borderColor: isSel ? '#0D9488' : isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={() => setFormCategory(c)}
                        >
                          <Text style={[styles.catChipText, { color: isSel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                            {c}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>SKU CODE (BARCODE)</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. CR-MONO-300"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formSku}
                    onChangeText={setFormSku}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>COST PRICE (₹)</Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                      placeholder="800"
                      keyboardType="numeric"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formCost}
                      onChangeText={setFormCost}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>RETAIL PRICE (₹)</Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                      placeholder="1200"
                      keyboardType="numeric"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formPrice}
                      onChangeText={setFormPrice}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>INITIAL STOCK</Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                      placeholder="15"
                      keyboardType="numeric"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formStock}
                      onChangeText={setFormStock}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>UNIT TYPE</Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                      placeholder="Tubs / Bottles / Units"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formUnit}
                      onChangeText={setFormUnit}
                    />
                  </View>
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
    shadowColor: '#0D9488',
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
    shadowColor: '#042F2E',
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
    color: '#2DD4BF',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#2DD4BF',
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
  workspaceTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  workspaceTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  workspaceTabText: {
    fontSize: 11.5,
    fontWeight: '800',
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
    gap: 10,
  },
  productCard: {
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  prodHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  prodName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  lowStockTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  lowStockTagText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#DC2626',
    letterSpacing: 0.4,
  },
  prodCategory: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  prodMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    marginBottom: 8,
  },
  prodMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  prodMetricDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
  },
  prodMetricLabel: {
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  prodMetricVal: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
  },
  prodFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  restockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  restockBtnText: {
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
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  catChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitItemBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitItemBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

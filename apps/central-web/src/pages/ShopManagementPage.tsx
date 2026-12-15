import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Box,
  CheckCircle2,
  ChevronsDownUp,
  ChevronsUpDown,
  Edit3,
  Flame,
  IndianRupee,
  Layers,
  Minus,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';
import {
  Badge,
  Banner,
  Button,
  Card,
  DataTable,
  EmptyState,
  ExpandableCard,
  Modal,
  Select,
  Skeleton,
  StatCard,
  TableHead,
  Td,
  Th,
  Tr,
} from '../components/ui';

type ProductCategory = 'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'ACCESSORIES' | 'BEVERAGES';
type ProductStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'LIVE'
  | 'REJECTED'
  | 'TAKEN_DOWN'
  | 'OUT_OF_STOCK';

interface ShopVariant {
  id: string;
  sku: string;
  flavour: string | null;
  sizeLabel: string | null;
  mrpMinor: number;
  priceMinor: number;
  gstRateBps: number;
  hsnCode: string | null;
  weightGrams: number;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  batchNumber: string | null;
  expiryDate: string | null;
  isActive: boolean;
}

interface EnrichedShopProduct {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerBusinessName: string;
  sellerType: string;
  sellerVerifiedBadge: boolean;
  gymId: string | null;
  gymName: string | null;
  title: string;
  slug: string;
  brand: string;
  category: ProductCategory;
  description: string;
  ingredients: string | null;
  fssaiLicense: string | null;
  imagesJson: string[];
  status: ProductStatus;
  supportsGymPickup: boolean;
  supportsSelfDelivery: boolean;
  supportsPlatformCourier: boolean;
  avgRating: number;
  reviewCount: number;
  variants: ShopVariant[];
  totalStockQty: number;
  totalAvailableQty: number;
  lowStockCount: number;
  isLowStock: boolean;
  unitsSold: number;
  ordersCount: number;
  grossRevenueMinor: number;
  minPriceMinor: number;
  minMrpMinor: number;
  maxDiscountPct: number;
  createdAt: string;
  updatedAt: string;
}

interface SellerEarningsRow {
  sellerId: string;
  displayName: string;
  businessName: string;
  sellerType: string;
  status: string;
  verifiedBadge: boolean;
  productCount: number;
  liveProductCount: number;
  ordersCount: number;
  unitsSold: number;
  grossSalesMinor: number;
  commissionDeductedMinor: number;
  netEarningsMinor: number;
  holdMinor: number;
  eligibleMinor: number;
  settledMinor: number;
}

interface TopSellingRow {
  id: string;
  title: string;
  brand: string;
  category: string;
  sellerName: string;
  status: string;
  imageUrl: string | null;
  unitsSold: number;
  ordersCount: number;
  grossRevenueMinor: number;
  totalAvailableQty: number;
  minPriceMinor: number;
}

interface ShopAnalyticsPayload {
  summary: {
    totalProducts: number;
    liveProducts: number;
    outOfStockProducts: number;
    lowStockProducts: number;
    totalUnitsSold: number;
    totalOrders: number;
    grossShopRevenueMinor: number;
    totalCommissionMinor: number;
    totalSellerNetEarningsMinor: number;
  };
  topSellingProducts: TopSellingRow[];
  sellerEarnings: SellerEarningsRow[];
  products: EnrichedShopProduct[];
  sellers: Array<{
    id: string;
    displayName: string;
    businessName: string;
    sellerType: string;
    status: string;
    verifiedBadge: boolean;
  }>;
  gyms: Array<{ id: string; name: string; code?: string | null }>;
}

interface DraftVariantForm {
  id?: string;
  sku: string;
  flavour: string;
  sizeLabel: string;
  mrpInr: string;
  priceInr: string;
  stockQty: string;
  gstPct: string;
  batchNumber: string;
  expiryDate: string;
}

function formatInr(minor: number): string {
  return `₹${(minor / 100).toLocaleString('en-IN', {
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusBadgeTone(
  status: string,
): 'emerald' | 'amber' | 'red' | 'blue' | 'neutral' {
  switch (status) {
    case 'LIVE':
      return 'emerald';
    case 'PENDING_REVIEW':
    case 'OUT_OF_STOCK':
      return 'amber';
    case 'REJECTED':
    case 'TAKEN_DOWN':
      return 'red';
    default:
      return 'neutral';
  }
}

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'SUPPLEMENTS', label: 'Supplements & Whey' },
  { value: 'BEVERAGES', label: 'Hydration & Drinks' },
  { value: 'ACCESSORIES', label: 'Gym Gear & Accessories' },
  { value: 'APPAREL', label: 'Gym Apparel' },
  { value: 'EQUIPMENT', label: 'Training Equipment' },
];

const PRODUCT_CATEGORY_CREATE_OPTIONS = CATEGORY_OPTIONS.filter((c) => c.value !== 'ALL');

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'LIVE', label: 'Live in Shop' },
  { value: 'LOW_STOCK', label: 'Low Stock Alert' },
  { value: 'OUT_OF_STOCK', label: 'Out of Stock' },
  { value: 'PENDING_REVIEW', label: 'Pending Review' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'TAKEN_DOWN', label: 'Taken Down' },
];

const SORT_OPTIONS = [
  { value: 'unitsSold', label: 'Most Sold' },
  { value: 'revenue', label: 'Highest Revenue' },
  { value: 'stock', label: 'Inventory Stock' },
  { value: 'price', label: 'Selling Price' },
  { value: 'rating', label: 'Customer Rating' },
  { value: 'updatedAt', label: 'Recently Updated' },
  { value: 'title', label: 'Product Name' },
];

function createEmptyVariant(): DraftVariantForm {
  return {
    sku: '',
    flavour: '',
    sizeLabel: '',
    mrpInr: '',
    priceInr: '',
    stockQty: '25',
    gstPct: '18',
    batchNumber: '',
    expiryDate: '',
  };
}

export const ShopManagementPage: React.FC = () => {
  const { admin } = useCentralAuth();
  const perms = new Set(admin?.permissions ?? []);
  const canManageProducts = perms.has('central.marketplace.products.moderate');

  const [data, setData] = useState<ShopAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sellerFilter, setSellerFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('unitsSold');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Seller earnings search/sort
  const [sellerSearch, setSellerSearch] = useState('');
  const [sellerSortBy, setSellerSortBy] = useState<'gross' | 'units' | 'net'>('gross');

  // Card expansion state
  const [expandedProductIds, setExpandedProductIds] = useState<Record<string, boolean>>({});
  const [expandTopSelling, setExpandTopSelling] = useState(true);
  const [expandSellerEarnings, setExpandSellerEarnings] = useState(false);

  // Inline stock edits
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Product Upload / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('SUPPLEMENTS');
  const [formSellerId, setFormSellerId] = useState('OFFICIAL');
  const [formGymId, setFormGymId] = useState('GLOBAL');
  const [formDescription, setFormDescription] = useState('');
  const [formIngredients, setFormIngredients] = useState('');
  const [formFssai, setFormFssai] = useState('');
  const [formImages, setFormImages] = useState<string[]>([]);
  const [formImageUrlInput, setFormImageUrlInput] = useState('');
  const [formGymPickup, setFormGymPickup] = useState(true);
  const [formSelfDelivery, setFormSelfDelivery] = useState(true);
  const [formCourier, setFormCourier] = useState(true);
  const [formPublishNow, setFormPublishNow] = useState(true);
  const [formVariants, setFormVariants] = useState<DraftVariantForm[]>([createEmptyVariant()]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await centralApi.getShopAdminAnalytics({
        search: search.trim() || undefined,
        category: categoryFilter,
        status: statusFilter,
        sellerId: sellerFilter,
        sortBy,
        sortOrder,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof CentralApiError ? err.message : 'Unable to load Shop Studio analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, sellerFilter, sortBy, sortOrder]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAnalytics();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadAnalytics]);

  const sellerSelectOptions = useMemo(() => {
    const base = [{ value: 'ALL', label: 'All Sellers' }];
    if (!data?.sellers) return base;
    return [
      ...base,
      ...data.sellers.map((s) => ({
        value: s.id,
        label: s.displayName,
        hint: s.sellerType === 'PLATFORM_OFFICIAL' ? 'Platform Official' : s.businessName,
      })),
    ];
  }, [data?.sellers]);

  const modalSellerOptions = useMemo(() => {
    const base = [
      {
        value: 'OFFICIAL',
        label: 'GymDeck Official Store',
        hint: 'Platform-curated product visible across Member Shop',
        badge: 'OFFICIAL',
      },
    ];
    if (!data?.sellers) return base;
    const approvedOthers = data.sellers
      .filter((s) => s.status === 'APPROVED' && s.sellerType !== 'PLATFORM_OFFICIAL')
      .map((s) => ({
        value: s.id,
        label: s.displayName,
        hint: s.businessName,
        badge: 'SELLER',
      }));
    return [...base, ...approvedOthers];
  }, [data?.sellers]);

  const modalGymOptions = useMemo(() => {
    const base = [
      {
        value: 'GLOBAL',
        label: 'All Member Gyms (Global Shop)',
        hint: 'Displayed on every member app shop page',
        badge: 'GLOBAL',
      },
    ];
    if (!data?.gyms) return base;
    return [
      ...base,
      ...data.gyms.map((g) => ({
        value: g.id,
        label: g.name,
        hint: g.code ?? 'Targeted Gym Storefront',
      })),
    ];
  }, [data?.gyms]);

  const filteredSellerEarnings = useMemo(() => {
    const list = [...(data?.sellerEarnings ?? [])];
    const q = sellerSearch.trim().toLowerCase();
    const matched = q
      ? list.filter(
          (s) =>
            s.displayName.toLowerCase().includes(q) ||
            s.businessName.toLowerCase().includes(q) ||
            s.sellerType.toLowerCase().includes(q)
        )
      : list;
    matched.sort((a, b) => {
      if (sellerSortBy === 'units') return b.unitsSold - a.unitsSold;
      if (sellerSortBy === 'net') return b.netEarningsMinor - a.netEarningsMinor;
      return b.grossSalesMinor - a.grossSalesMinor;
    });
    return matched;
  }, [data?.sellerEarnings, sellerSearch, sellerSortBy]);

  const allExpanded = useMemo(() => {
    if (!data?.products.length) return false;
    return data.products.every((p) => expandedProductIds[p.id]);
  }, [data?.products, expandedProductIds]);

  const toggleAllProducts = () => {
    if (!data?.products.length) return;
    if (allExpanded) {
      setExpandedProductIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const p of data.products) next[p.id] = true;
      setExpandedProductIds(next);
    }
  };

  function openCreateModal() {
    setEditingProductId(null);
    setFormTitle('');
    setFormBrand('');
    setFormCategory('SUPPLEMENTS');
    setFormSellerId('OFFICIAL');
    setFormGymId('GLOBAL');
    setFormDescription('');
    setFormIngredients('');
    setFormFssai('');
    setFormImages([]);
    setFormImageUrlInput('');
    setFormGymPickup(true);
    setFormSelfDelivery(true);
    setFormCourier(true);
    setFormPublishNow(true);
    setFormVariants([createEmptyVariant()]);
    setModalOpen(true);
  }

  function openEditModal(product: EnrichedShopProduct) {
    setEditingProductId(product.id);
    setFormTitle(product.title);
    setFormBrand(product.brand);
    setFormCategory(product.category);
    setFormSellerId(product.sellerType === 'PLATFORM_OFFICIAL' ? 'OFFICIAL' : product.sellerId);
    setFormGymId(product.gymId ?? 'GLOBAL');
    setFormDescription(product.description);
    setFormIngredients(product.ingredients ?? '');
    setFormFssai(product.fssaiLicense ?? '');
    setFormImages(product.imagesJson ?? []);
    setFormImageUrlInput('');
    setFormGymPickup(product.supportsGymPickup);
    setFormSelfDelivery(product.supportsSelfDelivery);
    setFormCourier(product.supportsPlatformCourier);
    setFormPublishNow(product.status === 'LIVE');
    setFormVariants(
      product.variants.length > 0
        ? product.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            flavour: v.flavour ?? '',
            sizeLabel: v.sizeLabel ?? '',
            mrpInr: String(v.mrpMinor / 100),
            priceInr: String(v.priceMinor / 100),
            stockQty: String(v.stockQty),
            gstPct: String(Math.round(v.gstRateBps / 100)),
            batchNumber: v.batchNumber ?? '',
            expiryDate: v.expiryDate ?? '',
          }))
        : [createEmptyVariant()]
    );
    setModalOpen(true);
  }

  async function handleImageFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const uploaded = await centralApi.uploadShopAdminProductImage(file);
      setFormImages((prev) => [...prev, uploaded.publicUrl].slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);
    setBannerMsg(null);
    try {
      const variantsPayload = formVariants.map((v) => {
        const priceMinor = Math.round(Number(v.priceInr) * 100);
        const mrpMinor = Math.round(Number(v.mrpInr || v.priceInr) * 100);
        const stockQty = Math.max(0, Math.floor(Number(v.stockQty || 0)));
        const gstRateBps = Math.max(0, Math.min(2800, Math.round(Number(v.gstPct || 18) * 100)));
        return {
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku.trim(),
          flavour: v.flavour.trim() || null,
          sizeLabel: v.sizeLabel.trim() || null,
          mrpMinor,
          priceMinor,
          gstRateBps,
          stockQty,
          batchNumber: v.batchNumber.trim() || null,
          expiryDate: v.expiryDate.trim() || null,
        };
      });

      const payload: Record<string, unknown> = {
        title: formTitle.trim(),
        brand: formBrand.trim(),
        category: formCategory,
        description: formDescription.trim(),
        ingredients: formIngredients.trim() || null,
        fssaiLicense: formFssai.trim() || null,
        gymId: formGymId === 'GLOBAL' ? null : formGymId,
        imagesJson: formImages,
        supportsGymPickup: formGymPickup,
        supportsSelfDelivery: formSelfDelivery,
        supportsPlatformCourier: formCourier,
        variants: variantsPayload,
      };

      if (editingProductId) {
        const totalStock = variantsPayload.reduce((s, v) => s + v.stockQty, 0);
        payload.status = formPublishNow ? (totalStock > 0 ? 'LIVE' : 'OUT_OF_STOCK') : 'DRAFT';
        await centralApi.updateShopAdminProduct(editingProductId, payload);
        setBannerMsg(`Updated "${formTitle.trim()}" — changes are synced with Member Shop.`);
      } else {
        if (formSellerId !== 'OFFICIAL') {
          payload.sellerId = formSellerId;
        }
        payload.publishImmediately = formPublishNow;
        await centralApi.createShopAdminProduct(payload);
        setBannerMsg(
          formPublishNow
            ? `Published "${formTitle.trim()}" live to the Member App Shop page.`
            : `Saved "${formTitle.trim()}" as a Draft.`
        );
      }
      setModalOpen(false);
      await loadAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleStockAdjust(variantId: string, body: { delta?: number; stockQty?: number }) {
    setBusyKey(`stock:${variantId}`);
    setError(null);
    try {
      await centralApi.adjustShopAdminVariantStock(variantId, body);
      setBannerMsg('Variant inventory updated & Member Shop cache refreshed.');
      setStockDrafts((prev) => {
        const next = { ...prev };
        delete next[variantId];
        return next;
      });
      await loadAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleLive(product: EnrichedShopProduct) {
    setBusyKey(`status:${product.id}`);
    setError(null);
    try {
      const nextStatus: ProductStatus =
        product.status === 'LIVE'
          ? 'TAKEN_DOWN'
          : product.totalAvailableQty > 0
            ? 'LIVE'
            : 'OUT_OF_STOCK';
      await centralApi.updateShopAdminProduct(product.id, { status: nextStatus });
      setBannerMsg(`"${product.title}" marked ${nextStatus}.`);
      await loadAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update product status.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteOrTakeDown(product: EnrichedShopProduct) {
    setBusyKey(`del:${product.id}`);
    setError(null);
    try {
      const res = await centralApi.deleteShopAdminProduct(product.id);
      setBannerMsg(
        res.action === 'DELETED'
          ? `Deleted "${product.title}" permanently.`
          : `"${product.title}" has existing orders and was taken down from Member Shop.`
      );
      await loadAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove product.');
    } finally {
      setBusyKey(null);
    }
  }

  const maxTopUnits = Math.max(1, ...(data?.topSellingProducts.map((p) => p.unitsSold) ?? [1]));

  return (
    <div className="space-y-5">
      {/* Top Action Strip */}
      <Card padding="xs" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-central-muted">
          <Badge tone="obsidian" dot>
            Live Member Shop Sync
          </Badge>
          <span>
            Upload official products, manage variant stock, and track best-sellers & seller earnings.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => void loadAnalytics()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          {canManageProducts && (
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Upload Product
            </Button>
          )}
        </div>
      </Card>

      {error && (
        <Banner tone="error" title="Shop Studio Error" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      )}
      {bannerMsg && (
        <Banner tone="success" title="Synced" onDismiss={() => setBannerMsg(null)}>
          {bannerMsg}
        </Banner>
      )}

      {/* Compact KPI Row */}
      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            compact
            label="Shop Catalog"
            value={data.summary.totalProducts.toLocaleString()}
            hint={`${data.summary.liveProducts} live on Member App`}
            icon={<Package className="h-4 w-4" />}
            tone="obsidian"
          />
          <StatCard
            compact
            label="Units Sold"
            value={data.summary.totalUnitsSold.toLocaleString()}
            hint={`${data.summary.totalOrders} valid orders`}
            icon={<TrendingUp className="h-4 w-4" />}
            tone="accent"
          />
          <StatCard
            compact
            label="Shop Revenue"
            value={formatInr(data.summary.grossShopRevenueMinor)}
            hint={`Commission: ${formatInr(data.summary.totalCommissionMinor)}`}
            icon={<IndianRupee className="h-4 w-4" />}
            tone="emerald"
          />
          <StatCard
            compact
            label="Seller Earnings"
            value={formatInr(data.summary.totalSellerNetEarningsMinor)}
            hint={`${data.sellerEarnings.length} registered sellers`}
            icon={<Wallet className="h-4 w-4" />}
            tone="blue"
          />
          <StatCard
            compact
            label="Low Stock"
            value={data.summary.lowStockProducts.toLocaleString()}
            hint="<= 10 units available"
            icon={<AlertTriangle className="h-4 w-4" />}
            tone="amber"
            onClick={() => setStatusFilter('LOW_STOCK')}
          />
          <StatCard
            compact
            label="Out of Stock"
            value={data.summary.outOfStockProducts.toLocaleString()}
            hint="Needs urgent restock"
            icon={<Box className="h-4 w-4" />}
            tone="red"
            onClick={() => setStatusFilter('OUT_OF_STOCK')}
          />
        </div>
      ) : null}

      {/* Expandable Intelligence Cards (Most Sold + Seller Earnings) */}
      {data && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ExpandableCard
            compact
            expanded={expandTopSelling}
            onToggle={setExpandTopSelling}
            icon={<Flame className="h-4 w-4 text-central-accent" />}
            title="Most-Sold Products Leaderboard"
            subtitle="Ranked by total units sold and gross sales across Member Shop"
            badge={
              data.topSellingProducts[0] ? (
                <Badge tone="accent" mono>
                  #1 {data.topSellingProducts[0].title.slice(0, 22)} ({data.topSellingProducts[0].unitsSold} sold)
                </Badge>
              ) : undefined
            }
          >
            {data.topSellingProducts.length === 0 ? (
              <EmptyState
                title="No product sales recorded yet"
                description="Once members place orders on the Shop page, top-performing SKUs appear here."
              />
            ) : (
              <div className="space-y-2">
                {data.topSellingProducts.map((item, idx) => {
                  const pct = Math.max(6, Math.round((item.unitsSold / maxTopUnits) * 100));
                  const resolvedImg = centralApi.resolveAssetUrl(item.imageUrl);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSearch(item.title);
                        setExpandedProductIds((prev) => ({ ...prev, [item.id]: true }));
                      }}
                      className="group flex items-center gap-3 rounded-xl border border-central-border bg-central-surface-subtle/50 hover:bg-white hover:border-central-border-strong px-3 py-2 cursor-pointer transition"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-[11px] font-extrabold shrink-0 ${
                          idx === 0
                            ? 'bg-central-accent text-white'
                            : idx < 3
                              ? 'bg-central-obsidian text-white'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      {resolvedImg ? (
                        <img
                          src={resolvedImg}
                          alt={item.title}
                          className="w-9 h-9 rounded-lg object-cover border border-central-border shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-white border border-central-border flex items-center justify-center text-central-muted shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-central-ink truncate group-hover:text-central-accent">
                            {item.title}
                          </span>
                          <span className="font-mono text-xs font-extrabold text-central-ink tabular-nums shrink-0">
                            {item.unitsSold} sold · {formatInr(item.grossRevenueMinor)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-central-muted">
                          <span className="truncate">
                            {item.brand} · {item.sellerName} · {item.totalAvailableQty} in stock
                          </span>
                          <div className="w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden shrink-0">
                            <div
                              className="h-full rounded-full bg-central-accent"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ExpandableCard>

          <ExpandableCard
            compact
            expanded={expandSellerEarnings}
            onToggle={setExpandSellerEarnings}
            icon={<Store className="h-4 w-4 text-emerald-400" />}
            title="Seller Earnings & Payout Breakdown"
            subtitle="Gross sales, platform commission deducted, net payable, and hold/settled splits"
            badge={
              <Badge tone="emerald" mono>
                {data.sellerEarnings.length} sellers
              </Badge>
            }
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-central-muted absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={sellerSearch}
                    onChange={(e) => setSellerSearch(e.target.value)}
                    placeholder="Filter sellers by name…"
                    className="central-input h-8 pl-8 text-xs"
                  />
                </div>
                <Select
                  size="sm"
                  prefixLabel="Sort"
                  value={sellerSortBy}
                  onChange={(v) => setSellerSortBy(v as 'gross' | 'units' | 'net')}
                  options={[
                    { value: 'gross', label: 'Gross Sales' },
                    { value: 'net', label: 'Net Earnings' },
                    { value: 'units', label: 'Units Sold' },
                  ]}
                  align="right"
                />
              </div>

              {filteredSellerEarnings.length === 0 ? (
                <EmptyState title="No sellers found" description="No sellers match your filter." />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-central-border">
                  <DataTable>
                    <TableHead>
                      <tr>
                        <Th>Seller</Th>
                        <Th className="text-right">Units</Th>
                        <Th className="text-right">Gross</Th>
                        <Th className="text-right">Comm.</Th>
                        <Th className="text-right">Net Earnings</Th>
                        <Th className="text-right">Settled / Eligible</Th>
                      </tr>
                    </TableHead>
                    <tbody>
                      {filteredSellerEarnings.map((s) => (
                        <Tr
                          key={s.sellerId}
                          clickable
                          onClick={() => setSellerFilter(s.sellerId)}
                        >
                          <Td>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-central-ink">{s.displayName}</span>
                              {s.sellerType === 'PLATFORM_OFFICIAL' && (
                                <Badge tone="obsidian">OFFICIAL</Badge>
                              )}
                            </div>
                            <div className="text-[10px] text-central-muted">
                              {s.liveProductCount}/{s.productCount} live SKUs · {s.ordersCount} orders
                            </div>
                          </Td>
                          <Td className="text-right font-mono font-bold tabular-nums">
                            {s.unitsSold}
                          </Td>
                          <Td className="text-right font-mono tabular-nums">
                            {formatInr(s.grossSalesMinor)}
                          </Td>
                          <Td className="text-right font-mono text-central-muted tabular-nums">
                            {formatInr(s.commissionDeductedMinor)}
                          </Td>
                          <Td className="text-right font-mono font-extrabold text-emerald-700 tabular-nums">
                            {formatInr(s.netEarningsMinor)}
                          </Td>
                          <Td className="text-right font-mono text-[11px] tabular-nums">
                            <span className="text-emerald-700 font-semibold">
                              {formatInr(s.settledMinor)}
                            </span>
                            <span className="text-central-muted"> / {formatInr(s.eligibleMinor)}</span>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </DataTable>
                </div>
              )}
            </div>
          </ExpandableCard>
        </div>
      )}

      {/* Search, Filter & Custom Sort Bar */}
      <Card padding="xs" className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-central-muted" />
            <input
              type="text"
              aria-label="Search shop catalog"
              placeholder="Search product, brand, SKU, flavour, seller…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="central-input h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-2 text-central-muted hover:text-central-ink"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Select
            ariaLabel="Filter category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={CATEGORY_OPTIONS}
          />
          <Select
            ariaLabel="Filter status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTIONS}
          />
          <Select
            ariaLabel="Filter seller"
            searchable
            value={sellerFilter}
            onChange={setSellerFilter}
            options={sellerSelectOptions}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            ariaLabel="Sort products"
            prefixLabel="Sort"
            value={sortBy}
            onChange={setSortBy}
            options={SORT_OPTIONS}
            align="right"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            leftIcon={<ArrowDownUp className="h-3.5 w-3.5" />}
          >
            {sortOrder === 'desc' ? 'Desc' : 'Asc'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={toggleAllProducts}
            leftIcon={
              allExpanded ? (
                <ChevronsDownUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronsUpDown className="h-3.5 w-3.5" />
              )
            }
          >
            {allExpanded ? 'Collapse All' : 'Expand All'}
          </Button>
        </div>
      </Card>

      {/* Compact & Expandable Product Cards */}
      {loading && !data ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : !data || data.products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No products match your filters"
          description="Upload a new product for the Member App Shop or reset your search filters."
          action={
            canManageProducts ? (
              <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Upload First Product
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {data.products.map((product) => {
            const isExpanded = !!expandedProductIds[product.id];
            const thumb = centralApi.resolveAssetUrl(product.imagesJson?.[0]);
            return (
              <ExpandableCard
                key={product.id}
                compact
                expanded={isExpanded}
                onToggle={(next) =>
                  setExpandedProductIds((prev) => ({ ...prev, [product.id]: next }))
                }
                icon={
                  thumb ? (
                    <img
                      src={thumb}
                      alt={product.title}
                      className="w-8 h-8 rounded-lg object-cover"
                    />
                  ) : (
                    <Package className="w-4 h-4" />
                  )
                }
                title={product.title}
                subtitle={`${product.brand} · ${product.sellerName} · ${
                  product.gymName ? `Gym: ${product.gymName}` : 'Global Member Shop'
                }`}
                badge={
                  <>
                    <Badge tone={statusBadgeTone(product.status)} dot>
                      {product.status}
                    </Badge>
                    <Badge tone="neutral" mono>
                      {product.category}
                    </Badge>
                    {product.sellerType === 'PLATFORM_OFFICIAL' && (
                      <Badge tone="obsidian">OFFICIAL</Badge>
                    )}
                    {(product.isLowStock || product.lowStockCount > 0) && (
                      <Badge tone="amber" dot>
                        LOW STOCK
                      </Badge>
                    )}
                  </>
                }
                summaryRight={
                  <div className="hidden md:flex items-center gap-4 text-xs mr-2">
                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase text-central-muted">Price</div>
                      <div className="font-mono font-bold tabular-nums text-central-ink">
                        {formatInr(product.minPriceMinor)}
                        {product.maxDiscountPct > 0 && (
                          <span className="ml-1 text-[10px] text-emerald-600">
                            -{product.maxDiscountPct}%
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase text-central-muted">Stock</div>
                      <div
                        className={`font-mono font-bold tabular-nums ${
                          product.totalAvailableQty === 0
                            ? 'text-red-600'
                            : product.isLowStock
                              ? 'text-amber-700'
                              : 'text-central-ink'
                        }`}
                      >
                        {product.totalAvailableQty} avail
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase text-central-muted">Sold</div>
                      <div className="font-mono font-extrabold tabular-nums text-central-accent">
                        {product.unitsSold} ({formatInr(product.grossRevenueMinor)})
                      </div>
                    </div>
                  </div>
                }
                actions={
                  canManageProducts ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => openEditModal(product)}
                        leftIcon={<Edit3 className="w-3 h-3" />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant={product.status === 'LIVE' ? 'outline' : 'obsidian'}
                        size="xs"
                        loading={busyKey === `status:${product.id}`}
                        onClick={() => void handleToggleLive(product)}
                        leftIcon={
                          product.status === 'LIVE' ? (
                            <PauseCircle className="w-3 h-3" />
                          ) : (
                            <PlayCircle className="w-3 h-3" />
                          )
                        }
                      >
                        {product.status === 'LIVE' ? 'Pause' : 'Publish'}
                      </Button>
                    </div>
                  ) : undefined
                }
              >
                <div className="space-y-4">
                  {/* Product Description + Compact Metadata Strip */}
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                    <div className="lg:col-span-7 space-y-2">
                      <p className="text-xs text-central-ink leading-relaxed">
                        {product.description}
                      </p>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {product.supportsGymPickup && <Badge tone="blue">Gym Pickup</Badge>}
                        {product.supportsSelfDelivery && <Badge tone="neutral">Self Delivery</Badge>}
                        {product.supportsPlatformCourier && (
                          <Badge tone="emerald">Platform Courier</Badge>
                        )}
                        {product.fssaiLicense && (
                          <Badge tone="neutral" mono>
                            FSSAI: {product.fssaiLicense}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-5 grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-central-border bg-central-surface-subtle p-2.5">
                        <div className="text-[10px] font-bold uppercase text-central-muted">
                          Units Sold
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">
                          {product.unitsSold}
                        </div>
                        <div className="text-[10px] text-central-muted">
                          {product.ordersCount} orders
                        </div>
                      </div>
                      <div className="rounded-xl border border-central-border bg-central-surface-subtle p-2.5">
                        <div className="text-[10px] font-bold uppercase text-central-muted">
                          Revenue
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-extrabold text-emerald-700 tabular-nums">
                          {formatInr(product.grossRevenueMinor)}
                        </div>
                        <div className="text-[10px] text-central-muted">
                          Rating: {product.avgRating.toFixed(1)} ({product.reviewCount})
                        </div>
                      </div>
                      <div className="rounded-xl border border-central-border bg-central-surface-subtle p-2.5">
                        <div className="text-[10px] font-bold uppercase text-central-muted">
                          Inventory
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">
                          {product.totalAvailableQty}/{product.totalStockQty}
                        </div>
                        <div className="text-[10px] text-central-muted">
                          {product.variants.length} variant(s)
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Variant Inventory Table & Quick Restock */}
                  <div className="overflow-x-auto rounded-xl border border-central-border">
                    <DataTable>
                      <TableHead>
                        <tr>
                          <Th>SKU</Th>
                          <Th>Variant</Th>
                          <Th className="text-right">MRP</Th>
                          <Th className="text-right">Price</Th>
                          <Th className="text-right">Stock (Avail / Total)</Th>
                          {canManageProducts && <Th className="text-right">Quick Inventory Update</Th>}
                        </tr>
                      </TableHead>
                      <tbody>
                        {product.variants.map((v) => {
                          const draftVal = stockDrafts[v.id] ?? String(v.stockQty);
                          const isBusy = busyKey === `stock:${v.id}`;
                          return (
                            <Tr key={v.id}>
                              <Td className="font-mono text-[11px] font-bold">{v.sku}</Td>
                              <Td className="text-xs">
                                {[v.flavour, v.sizeLabel].filter(Boolean).join(' · ') || 'Standard'}
                                {v.expiryDate && (
                                  <span className="ml-2 text-[10px] text-central-muted font-mono">
                                    Exp: {v.expiryDate}
                                  </span>
                                )}
                              </Td>
                              <Td className="text-right font-mono text-central-muted line-through tabular-nums">
                                {formatInr(v.mrpMinor)}
                              </Td>
                              <Td className="text-right font-mono font-bold tabular-nums">
                                {formatInr(v.priceMinor)}
                              </Td>
                              <Td className="text-right font-mono tabular-nums">
                                <span
                                  className={`font-bold ${
                                    v.availableQty === 0
                                      ? 'text-red-600'
                                      : v.availableQty <= 10
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                  }`}
                                >
                                  {v.availableQty}
                                </span>
                                <span className="text-central-muted">
                                  {' '}
                                  / {v.stockQty} ({v.reservedQty} rsv)
                                </span>
                              </Td>
                              {canManageProducts && (
                                <Td className="text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      disabled={isBusy || v.stockQty <= 0}
                                      onClick={() => void handleStockAdjust(v.id, { delta: -1 })}
                                    >
                                      <Minus className="w-3 h-3" />
                                    </Button>
                                    <input
                                      type="number"
                                      min={0}
                                      value={draftVal}
                                      onChange={(e) =>
                                        setStockDrafts((prev) => ({
                                          ...prev,
                                          [v.id]: e.target.value,
                                        }))
                                      }
                                      className="w-16 h-7 rounded-lg border border-central-border px-2 text-center font-mono text-xs tabular-nums focus:outline-none focus:border-central-accent"
                                    />
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      disabled={isBusy}
                                      onClick={() => void handleStockAdjust(v.id, { delta: 10 })}
                                    >
                                      +10
                                    </Button>
                                    <Button
                                      variant="obsidian"
                                      size="xs"
                                      loading={isBusy}
                                      onClick={() =>
                                        void handleStockAdjust(v.id, {
                                          stockQty: Number(draftVal || 0),
                                        })
                                      }
                                    >
                                      Set
                                    </Button>
                                  </div>
                                </Td>
                              )}
                            </Tr>
                          );
                        })}
                      </tbody>
                    </DataTable>
                  </div>

                  {canManageProducts && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Button
                        variant="danger"
                        size="xs"
                        loading={busyKey === `del:${product.id}`}
                        onClick={() => void handleDeleteOrTakeDown(product)}
                        leftIcon={<Trash2 className="w-3 h-3" />}
                      >
                        Remove from Storefront
                      </Button>
                    </div>
                  )}
                </div>
              </ExpandableCard>
            );
          })}
        </div>
      )}

      {/* Upload / Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProductId ? 'Maintain Shop Product' : 'Upload Product to Member App Shop'}
        subtitle="Configure catalog metadata, product imagery, delivery eligibility, and variant pricing/inventory."
        maxWidthClass="max-w-3xl"
      >
        <form id="shop-product-form" onSubmit={handleSaveProduct} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block font-bold text-central-ink mb-1">Product Title *</label>
              <input
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., GymDeck ISO-90 Whey Isolate"
                className="central-input"
              />
            </div>
            <div>
              <label className="block font-bold text-central-ink mb-1">Brand *</label>
              <input
                required
                value={formBrand}
                onChange={(e) => setFormBrand(e.target.value)}
                placeholder="e.g., GymDeck Nutrition"
                className="central-input"
              />
            </div>

            <div>
              <label className="block font-bold text-central-ink mb-1">Category *</label>
              <Select
                size="md"
                className="w-full"
                value={formCategory}
                onChange={(v) => setFormCategory(v as ProductCategory)}
                options={PRODUCT_CATEGORY_CREATE_OPTIONS}
              />
            </div>

            <div>
              <label className="block font-bold text-central-ink mb-1">Target Member Visibility</label>
              <Select
                size="md"
                searchable
                className="w-full"
                value={formGymId}
                onChange={setFormGymId}
                options={modalGymOptions}
              />
            </div>

            {!editingProductId && (
              <div className="sm:col-span-2">
                <label className="block font-bold text-central-ink mb-1">Seller Account</label>
                <Select
                  size="md"
                  searchable
                  className="w-full"
                  value={formSellerId}
                  onChange={setFormSellerId}
                  options={modalSellerOptions}
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-central-ink mb-1">Description *</label>
            <textarea
              required
              rows={3}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Clean clinical highlights, servings per pack, and usage benefits shown on Member Shop..."
              className="central-input py-2"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block font-bold text-central-ink mb-1">
                Ingredients / Materials
              </label>
              <input
                value={formIngredients}
                onChange={(e) => setFormIngredients(e.target.value)}
                placeholder="Whey protein isolate, digestive enzymes..."
                className="central-input"
              />
            </div>
            <div>
              <label className="block font-bold text-central-ink mb-1">
                FSSAI / Compliance License (Optional)
              </label>
              <input
                value={formFssai}
                onChange={(e) => setFormFssai(e.target.value)}
                placeholder="14-digit FSSAI number if supplement"
                className="central-input font-mono"
              />
            </div>
          </div>

          {/* Product Images */}
          <div className="rounded-xl border border-central-border bg-central-surface-subtle/60 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-central-ink">Product Images</div>
                <div className="text-[11px] text-central-muted">
                  Upload image files directly (PNG/JPG/WebP) or paste image URLs.
                </div>
              </div>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-central-obsidian text-white px-3 py-1.5 text-xs font-bold hover:bg-central-obsidian-elevated transition">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingImage ? 'Uploading…' : 'Upload File'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageFileUpload}
                  disabled={uploadingImage}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="url"
                value={formImageUrlInput}
                onChange={(e) => setFormImageUrlInput(e.target.value)}
                placeholder="https://... or /v1/media/marketplace/public/..."
                className="central-input h-8 flex-1"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const trimmed = formImageUrlInput.trim();
                  if (!trimmed) return;
                  setFormImages((prev) => [...prev, trimmed].slice(0, 8));
                  setFormImageUrlInput('');
                }}
              >
                Add URL
              </Button>
            </div>

            {formImages.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {formImages.map((img, idx) => {
                  const src = centralApi.resolveAssetUrl(img) ?? img;
                  return (
                    <div key={`${img}-${idx}`} className="relative group">
                      <img
                        src={src}
                        alt={`Product ${idx + 1}`}
                        className="w-16 h-16 rounded-xl object-cover border border-central-border bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setFormImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
                        aria-label="Remove image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Variants & Inventory */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-central-ink">
                <Layers className="w-3.5 h-3.5 text-central-accent" />
                <span>Variants, Pricing (INR) & Stock *</span>
              </div>
              <Button
                variant="secondary"
                size="xs"
                onClick={() => setFormVariants((prev) => [...prev, createEmptyVariant()])}
                leftIcon={<Plus className="w-3 h-3" />}
              >
                Add Variant
              </Button>
            </div>

            <div className="space-y-2">
              {formVariants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 gap-2 rounded-xl border border-central-border bg-white p-3 sm:grid-cols-7 items-end"
                >
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-central-muted mb-1">
                      SKU *
                    </label>
                    <input
                      required
                      value={v.sku}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, sku: e.target.value } : row))
                        )
                      }
                      placeholder="GD-WHEY-1KG"
                      className="central-input h-8 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-central-muted mb-1">
                      Flavour
                    </label>
                    <input
                      value={v.flavour}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, flavour: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Double Choc"
                      className="central-input h-8"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-central-muted mb-1">
                      Size / Pack
                    </label>
                    <input
                      value={v.sizeLabel}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, sizeLabel: e.target.value } : row
                          )
                        )
                      }
                      placeholder="1 kg"
                      className="central-input h-8"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-central-muted mb-1">
                      MRP (₹) *
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="1"
                      value={v.mrpInr}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, mrpInr: e.target.value } : row
                          )
                        )
                      }
                      placeholder="2999"
                      className="central-input h-8 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-central-muted mb-1">
                      Sell ₹ *
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="1"
                      value={v.priceInr}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, priceInr: e.target.value } : row
                          )
                        )
                      }
                      placeholder="2499"
                      className="central-input h-8 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-central-muted mb-1">
                      Stock *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      value={v.stockQty}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, stockQty: e.target.value } : row
                          )
                        )
                      }
                      className="central-input h-8 font-mono"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    {formVariants.length > 1 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          setFormVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery & Publish Switches */}
          <div className="rounded-xl border border-central-border bg-central-surface-subtle p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={formGymPickup}
                  onChange={(e) => setFormGymPickup(e.target.checked)}
                  className="accent-central-accent"
                />
                Gym Pickup
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSelfDelivery}
                  onChange={(e) => setFormSelfDelivery(e.target.checked)}
                  className="accent-central-accent"
                />
                Self Delivery
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={formCourier}
                  onChange={(e) => setFormCourier(e.target.checked)}
                  className="accent-central-accent"
                />
                Platform Courier
              </label>
            </div>

            <label className="inline-flex items-center gap-2 font-bold text-central-ink cursor-pointer">
              <input
                type="checkbox"
                checked={formPublishNow}
                onChange={(e) => setFormPublishNow(e.target.checked)}
                className="accent-central-accent"
              />
              <Sparkles className="w-3.5 h-3.5 text-central-accent" />
              <span>Publish Live to Member Shop</span>
            </label>
          </div>
        </form>

        <div className="mt-5 pt-4 border-t border-central-border flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="shop-product-form"
            variant="primary"
            loading={savingProduct}
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            {editingProductId ? 'Save Changes' : 'Upload & Sync Product'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};

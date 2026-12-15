/**
 * Pure Data Builders for Shop Storefront Bento Deals & Swipable Promo Carousel
 *
 * Ensures every displayed price, discount percentage, item count, and reward
 * balance comes strictly from live backend data without fabricated numbers.
 */

import type { ShopProductDto } from '../../services/api/memberShopService';

export interface CategoryDealStat {
  key: 'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'BEVERAGES';
  label: string;
  count: number;
  maxDiscountPct: number;
  minPriceMinor: number | null;
}

export interface ProTrainingDealsModel {
  featuredProduct: ShopProductDto | null;
  featuredDiscountPct: number;
  categoryTiles: CategoryDealStat[];
  pickupReadyCount: number;
  verifiedSellerCount: number;
}

export type PromoSlideAction =
  | { type: 'CATEGORY'; category: string }
  | { type: 'OWN_GYM' }
  | { type: 'SORT'; sort: 'DISCOUNT' | 'RATING' | 'RELEVANCE' }
  | { type: 'CART' };

export interface PromoCarouselSlide {
  id: string;
  eyebrow: string;
  headline: string;
  subline: string;
  ctaLabel: string;
  theme: 'emerald' | 'obsidian' | 'cobalt' | 'crimson';
  imageUrl?: string | null;
  action: PromoSlideAction;
}

const DEAL_CATEGORIES: Array<{
  key: CategoryDealStat['key'];
  label: string;
}> = [
  { key: 'SUPPLEMENTS', label: 'Protein &\nSupplements' },
  { key: 'APPAREL', label: 'Gym\nApparel' },
  { key: 'EQUIPMENT', label: 'Training\nEquipment' },
  { key: 'BEVERAGES', label: 'Hydration\n& Drinks' },
];

export function computeProductDiscountPct(p: {
  startingPriceMinor: number;
  startingMrpMinor: number;
}): number {
  if (p.startingMrpMinor <= p.startingPriceMinor || p.startingMrpMinor <= 0) {
    return 0;
  }
  return Math.round(
    ((p.startingMrpMinor - p.startingPriceMinor) / p.startingMrpMinor) * 100
  );
}

export function buildProTrainingDealsData(
  catalog: ShopProductDto[],
  sponsoredSlots: ShopProductDto[]
): ProTrainingDealsModel {
  const sortedByDeal = [...catalog].sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    const discDiff = computeProductDiscountPct(b) - computeProductDiscountPct(a);
    if (discDiff !== 0) return discDiff;
    if (a.isOwnGym !== b.isOwnGym) return a.isOwnGym ? -1 : 1;
    return b.avgRating - a.avgRating;
  });

  const featuredProduct = sponsoredSlots[0] || sortedByDeal[0] || null;
  const featuredDiscountPct = featuredProduct
    ? computeProductDiscountPct(featuredProduct)
    : 0;

  const categoryTiles: CategoryDealStat[] = DEAL_CATEGORIES.map(({ key, label }) => {
    const items = catalog.filter((p) => p.category === key);
    const maxDiscountPct = items.reduce(
      (max, item) => Math.max(max, computeProductDiscountPct(item)),
      0
    );
    const prices = items
      .map((item) => item.startingPriceMinor)
      .filter((price) => price > 0);
    const minPriceMinor = prices.length > 0 ? Math.min(...prices) : null;

    return {
      key,
      label,
      count: items.length,
      maxDiscountPct,
      minPriceMinor,
    };
  });

  const pickupReadyCount = catalog.filter(
    (p) => p.supportsGymPickup && p.inStock
  ).length;
  const verifiedSellerIds = new Set(
    catalog.filter((p) => p.sellerVerifiedBadge).map((p) => p.sellerId)
  );

  return {
    featuredProduct,
    featuredDiscountPct,
    categoryTiles,
    pickupReadyCount,
    verifiedSellerCount: verifiedSellerIds.size,
  };
}

export function buildPromoCarouselSlides(params: {
  catalog: ShopProductDto[];
  loyaltyCoinBalance: number;
  cartItemCount: number;
}): PromoCarouselSlide[] {
  const { catalog, loyaltyCoinBalance, cartItemCount } = params;
  const supplements = catalog.filter((p) => p.category === 'SUPPLEMENTS');
  const maxSuppDiscount = supplements.reduce(
    (max, item) => Math.max(max, computeProductDiscountPct(item)),
    0
  );
  const suppThumb =
    supplements.find((p) => p.imagesJson?.[0])?.imagesJson?.[0] || null;

  const pickupCount = catalog.filter(
    (p) => p.supportsGymPickup && p.inStock
  ).length;

  const trainingGear = catalog.filter((p) =>
    ['EQUIPMENT', 'APPAREL', 'ACCESSORIES', 'BEVERAGES'].includes(p.category)
  );
  const firstGearCat = trainingGear[0]?.category || 'EQUIPMENT';
  const gearThumb =
    trainingGear.find((p) => p.imagesJson?.[0])?.imagesJson?.[0] || null;

  const nutritionSubline =
    maxSuppDiscount > 0
      ? `Save up to ${maxSuppDiscount}% on verified stock`
      : supplements.length > 0
      ? `${supplements.length} FSSAI & batch-checked ${supplements.length === 1 ? 'listing' : 'listings'}`
      : 'FSSAI & batch-verified supplements';

  const pickupSubline =
    pickupCount > 0
      ? `${pickupCount} ${pickupCount === 1 ? 'item' : 'items'} ready with Counter OTP`
      : 'Collect directly from your gym front desk';

  const coinsSubline =
    loyaltyCoinBalance > 0
      ? `${loyaltyCoinBalance} GymCoins ready · Redeem up to 20%`
      : 'Earn GymCoins & XP on every ₹100 spent';

  const gearSubline =
    trainingGear.length > 0
      ? `${trainingGear.length} training ${trainingGear.length === 1 ? 'essential' : 'essentials'} live in store`
      : 'Apparel, shakers, straps & hydration';

  return [
    {
      id: 'clean-nutrition',
      eyebrow: 'COUNTER & VERIFIED CATALOG',
      headline: 'Clean Nutrition\n& Essentials',
      subline: nutritionSubline,
      ctaLabel: 'Browse Protein',
      theme: 'emerald',
      imageUrl: suppThumb,
      action: { type: 'CATEGORY', category: 'SUPPLEMENTS' },
    },
    {
      id: 'gym-pickup',
      eyebrow: 'ZERO SHIPPING FEE',
      headline: 'Quick Counter\nGym Pickup',
      subline: pickupSubline,
      ctaLabel: 'Filter Pickup',
      theme: 'obsidian',
      action: { type: 'OWN_GYM' },
    },
    {
      id: 'gym-coins',
      eyebrow: 'MEMBER REWARDS',
      headline: 'GymCoins &\nStreak Perks',
      subline: coinsSubline,
      ctaLabel: cartItemCount > 0 ? 'Redeem in Cart' : 'Top Deals',
      theme: 'cobalt',
      action: cartItemCount > 0 ? { type: 'CART' } : { type: 'SORT', sort: 'DISCOUNT' },
    },
    {
      id: 'training-gear',
      eyebrow: 'TRAINING ESSENTIALS',
      headline: 'Gear, Apparel\n& Hydration',
      subline: gearSubline,
      ctaLabel: 'Explore Gear',
      theme: 'crimson',
      imageUrl: gearThumb,
      action: { type: 'CATEGORY', category: firstGearCat },
    },
  ];
}

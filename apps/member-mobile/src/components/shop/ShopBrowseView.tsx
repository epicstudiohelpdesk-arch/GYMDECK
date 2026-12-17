/**
 * GymDeck Member Store — Production E-Commerce Storefront (Browse)
 *
 * Wireframe & Visual Structure:
 *  - Iconic category underline tabs (All, Protein, Apparel, Equipment, Drinks, Gear)
 *  - Structured Cobalt "Pro Training Deals" Bento Card (real featured item + real category counts/deals + verified trust strip)
 *  - Swipable, auto-rotating 4-card Promo Carousel ("Clean Nutrition & Essentials" + 3 cards) with animated interactive dots
 *  - Spotlight horizontal product rail (only shown when 2+ products exist)
 *  - Clean 2-column "Suggested For You" catalog grid with truthful ratings, Gym Pickup tags, and ADD / "- qty +" steppers
 */

import React, { useCallback, useMemo } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  ChevronRight,
  Droplets,
  Dumbbell,
  Heart,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react-native';
import {
  ShopProductDto,
  StorefrontSortMode,
} from '../../services/api/memberShopService';
import {
  CATEGORY_TILES,
  formatInr,
  resolveShopMediaUrl,
  SHOP_COLORS,
} from './shopTokens';
import {
  buildPromoCarouselSlides,
  buildProTrainingDealsData,
  CategoryDealStat,
  computeProductDiscountPct,
  PromoSlideAction,
} from './shopPromoData';
import { ShopPromoCarousel } from './ShopPromoCarousel';

const SORT_OPTIONS: Array<{ key: StorefrontSortMode; label: string }> = [
  { key: 'RELEVANCE', label: 'Recommended' },
  { key: 'PRICE_ASC', label: 'Price: Low to High' },
  { key: 'PRICE_DESC', label: 'Price: High to Low' },
  { key: 'RATING', label: 'Top Rated' },
  { key: 'DISCOUNT', label: 'Best Deals' },
];

const CATEGORY_ICON_CONFIG: Record<
  CategoryDealStat['key'],
  {
    icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
    color: string;
    bg: string;
  }
> = {
  SUPPLEMENTS: { icon: Zap, color: '#121315', bg: '#D5EC60' },
  APPAREL: { icon: Shirt, color: '#121315', bg: '#DFCEFA' },
  EQUIPMENT: { icon: Dumbbell, color: '#15803D', bg: '#DCFCE7' },
  BEVERAGES: { icon: Droplets, color: '#F4511E', bg: '#FFEBE4' },
};

interface ShopBrowseViewProps {
  winWidth: number;
  appliedQuery: string;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  sort: StorefrontSortMode;
  onSelectSort: (sort: StorefrontSortMode) => void;
  ownGymOnly: boolean;
  onToggleOwnGymOnly: () => void;
  onClearFilters: () => void;
  products: ShopProductDto[];
  allCatalogProducts: ShopProductDto[];
  totalProducts: number;
  sponsoredSlots: ShopProductDto[];
  loyaltyCoinBalance: number;
  cartItemCount: number;
  cartQtyByVariantId: Record<string, { itemId: string; qty: number }>;
  favorites: Record<string, boolean>;
  onToggleFavorite: (id: string) => void;
  onOpenProduct: (p: ShopProductDto) => void;
  onQuickAdd: (p: ShopProductDto) => void;
  onBuyNow: (p: ShopProductDto) => void;
  onUpdateCartItem: (itemId: string, nextQty: number) => void;
  onOpenCart: () => void;
}

export const ShopBrowseView = React.memo(function ShopBrowseView({
  winWidth,
  appliedQuery,
  selectedCategory,
  onSelectCategory,
  sort,
  onSelectSort,
  ownGymOnly,
  onToggleOwnGymOnly,
  onClearFilters,
  products,
  allCatalogProducts,
  totalProducts,
  sponsoredSlots,
  loyaltyCoinBalance,
  cartItemCount,
  cartQtyByVariantId,
  favorites,
  onToggleFavorite,
  onOpenProduct,
  onQuickAdd,
  onBuyNow,
  onUpdateCartItem,
  onOpenCart,
}: ShopBrowseViewProps) {
  const safeWidth = Math.min(winWidth, 460);
  const sectionWidth = safeWidth - 28;
  const gridCardWidth = Math.floor((safeWidth - 40) / 2);

  const hasActiveQuery = appliedQuery.trim().length > 0;
  const isDefaultHome =
    selectedCategory === 'ALL' && !hasActiveQuery && sort === 'RELEVANCE' && !ownGymOnly;

  const activeCategoryLabel =
    CATEGORY_TILES.find((c) => c.key === selectedCategory)?.label || selectedCategory;

  const catalogPool = allCatalogProducts.length > 0 ? allCatalogProducts : products;

  const dealsModel = useMemo(
    () => buildProTrainingDealsData(catalogPool, sponsoredSlots),
    [catalogPool, sponsoredSlots]
  );

  const promoSlides = useMemo(
    () =>
      buildPromoCarouselSlides({
        catalog: catalogPool,
        loyaltyCoinBalance,
        cartItemCount,
      }),
    [cartItemCount, catalogPool, loyaltyCoinBalance]
  );

  const showcaseItems = useMemo(() => {
    const pool = [...sponsoredSlots, ...products];
    const seen = new Set<string>();
    return pool
      .filter((p) => {
        if (seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      })
      .slice(0, 6);
  }, [sponsoredSlots, products]);

  const handlePromoAction = useCallback(
    (action: PromoSlideAction) => {
      if (action.type === 'CATEGORY') {
        onSelectCategory(action.category);
      } else if (action.type === 'OWN_GYM') {
        if (!ownGymOnly) onToggleOwnGymOnly();
      } else if (action.type === 'SORT') {
        onSelectSort(action.sort);
      } else if (action.type === 'CART') {
        onOpenCart();
      }
    },
    [onOpenCart, onSelectCategory, onSelectSort, onToggleOwnGymOnly, ownGymOnly]
  );

  const renderVariantCartControl = (
    variantId: string | undefined,
    inStock: boolean,
    title: string,
    onAddPress: () => void,
    compact = false
  ) => {
    const cartEntry = variantId ? cartQtyByVariantId[variantId] : undefined;

    if (cartEntry && cartEntry.qty > 0) {
      return (
        <View style={[styles.stepperPill, compact && styles.stepperPillCompact]}>
          <TouchableOpacity
            onPress={() => onUpdateCartItem(cartEntry.itemId, cartEntry.qty - 1)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 6 }}
            style={styles.stepperBtn}
            accessibilityLabel={`Decrease quantity of ${title}`}
          >
            <Minus size={12} color="#FFFFFF" strokeWidth={3} />
          </TouchableOpacity>
          <Text style={styles.stepperQty}>{cartEntry.qty}</Text>
          <TouchableOpacity
            onPress={() => onUpdateCartItem(cartEntry.itemId, cartEntry.qty + 1)}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
            style={styles.stepperBtn}
            accessibilityLabel={`Increase quantity of ${title}`}
          >
            <Plus size={12} color="#FFFFFF" strokeWidth={3} />
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <TouchableOpacity
        onPress={onAddPress}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={[
          styles.addOutlineBtn,
          compact && styles.addOutlineBtnCompact,
          !inStock && styles.addDisabledBtn,
        ]}
        activeOpacity={0.8}
        accessibilityLabel={`Add ${title} to cart`}
      >
        <Text
          style={[
            styles.addOutlineText,
            !inStock && { color: SHOP_COLORS.inkMuted },
          ]}
        >
          {inStock ? 'ADD' : 'OUT'}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderInlineAddControl = (p: ShopProductDto, compact = false) =>
    renderVariantCartControl(
      p.variants?.[0]?.id,
      p.inStock,
      p.title,
      () => onQuickAdd(p),
      compact
    );

  const featuredDeal = dealsModel.featuredProduct;
  const featuredImgUri = resolveShopMediaUrl(featuredDeal?.imagesJson?.[0]);
  const featuredHasDisc =
    Boolean(featuredDeal) &&
    featuredDeal!.startingMrpMinor > featuredDeal!.startingPriceMinor;

  return (
    <View style={styles.wrap}>
      {/* Category Underline Strip */}
      <View style={styles.catStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.catStripContent}
        >
          {CATEGORY_TILES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                onPress={() => onSelectCategory(cat.key)}
                style={styles.catTab}
                activeOpacity={0.75}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Icon
                  size={19}
                  color={active ? SHOP_COLORS.ink : SHOP_COLORS.inkMuted}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                <Text style={[styles.catTabText, active && styles.catTabTextActive]}>
                  {cat.label}
                </Text>
                {active ? (
                  <View style={styles.catUnderline} />
                ) : (
                  <View style={styles.catUnderlineSpacer} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Promotional Showcase Bands only when browsing default All Storefront */}
      {isDefaultHome ? (
        <>
          {/* Section 1: Organized Cobalt Bento "Pro Training Deals" Card */}
          <View style={styles.sectionPad}>
            <View style={styles.bentoBlueCard}>
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Svg width="100%" height="100%" viewBox="0 0 360 320" preserveAspectRatio="none">
                  <Defs>
                    <SvgLinearGradient id="bentoCobalt" x1="0" y1="0" x2="0.4" y2="1">
                      <Stop offset="0%" stopColor="#1E64CA" />
                      <Stop offset="100%" stopColor="#103C85" />
                    </SvgLinearGradient>
                  </Defs>
                  <Rect width="360" height="320" fill="url(#bentoCobalt)" />
                  <Circle cx="36" cy="22" r="42" fill="#FFFFFF" fillOpacity="0.06" />
                  <Circle cx="326" cy="36" r="56" fill="#FFFFFF" fillOpacity="0.07" />
                </Svg>
              </View>

              {/* Header Bar */}
              <View style={styles.bentoHeaderRow}>
                <View style={styles.bentoHeaderLeft}>
                  <Text style={styles.bentoEyebrow}>CURATED FOR TRAINING</Text>
                  <Text style={styles.bentoBannerTitle}>Pro Training Deals</Text>
                </View>

                <TouchableOpacity
                  onPress={() => onSelectSort('DISCOUNT')}
                  style={styles.bentoHeaderAction}
                  activeOpacity={0.82}
                >
                  <Text style={styles.bentoHeaderActionText}>Top Deals</Text>
                  <ChevronRight size={14} color="#FFFFFF" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              {/* 2-Column Bento Body */}
              <View style={styles.bentoGridRow}>
                {featuredDeal ? (
                  <TouchableOpacity
                    style={styles.bentoSpotlightCard}
                    activeOpacity={0.9}
                    onPress={() => onOpenProduct(featuredDeal)}
                    accessibilityRole="button"
                    accessibilityLabel={`Featured deal: ${featuredDeal.title}`}
                  >
                    <View style={styles.bentoSpotlightTop}>
                      {dealsModel.featuredDiscountPct > 0 ? (
                        <View style={styles.bentoDiscPill}>
                          <Text style={styles.bentoDiscPillText}>
                            {dealsModel.featuredDiscountPct}% OFF
                          </Text>
                        </View>
                      ) : featuredDeal.supportsGymPickup && featuredDeal.inStock ? (
                        <View style={styles.bentoPickupPill}>
                          <Text style={styles.bentoPickupPillText}>GYM PICKUP</Text>
                        </View>
                      ) : (
                        <View style={styles.bentoFeaturedPill}>
                          <Text style={styles.bentoFeaturedPillText}>FEATURED</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.bentoSpotlightImgBox}>
                      {featuredImgUri ? (
                        <Image
                          source={{ uri: featuredImgUri }}
                          style={styles.bentoSpotlightImg}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={140}
                        />
                      ) : (
                        <ShoppingBag size={30} color={SHOP_COLORS.blueRoyal} strokeWidth={1.7} />
                      )}
                    </View>

                    <View style={styles.bentoSpotlightBody}>
                      <Text style={styles.bentoSpotlightBrand} numberOfLines={1}>
                        {featuredDeal.brand}
                      </Text>
                      <Text style={styles.bentoSpotlightTitle} numberOfLines={2}>
                        {featuredDeal.title}
                      </Text>

                      <View style={styles.bentoSpotlightFooter}>
                        <View style={styles.bentoPriceGroup}>
                          <Text style={styles.bentoSpotlightPrice}>
                            {formatInr(featuredDeal.startingPriceMinor)}
                          </Text>
                          {featuredHasDisc ? (
                            <Text style={styles.bentoSpotlightMrp}>
                              {formatInr(featuredDeal.startingMrpMinor)}
                            </Text>
                          ) : null}
                        </View>
                        {renderInlineAddControl(featuredDeal, true)}
                      </View>
                    </View>
                  </TouchableOpacity>
                ) : null}

                {/* 2x2 Category Quick Grid */}
                <View style={styles.bentoRightCol}>
                  {[0, 2].map((rowStart) => (
                    <View key={`row-${rowStart}`} style={styles.bentoSubRow}>
                      {dealsModel.categoryTiles.slice(rowStart, rowStart + 2).map((tile) => {
                        const iconCfg = CATEGORY_ICON_CONFIG[tile.key];
                        const Icon = iconCfg.icon;
                        return (
                          <TouchableOpacity
                            key={tile.key}
                            style={styles.bentoMiniTile}
                            activeOpacity={0.86}
                            onPress={() => onSelectCategory(tile.key)}
                            accessibilityRole="button"
                            accessibilityLabel={`Browse ${tile.label.replace('\n', ' ')}`}
                          >
                            <View style={styles.bentoMiniTopRow}>
                              <View
                                style={[
                                  styles.bentoMiniIconWrap,
                                  { backgroundColor: iconCfg.bg },
                                ]}
                              >
                                <Icon size={17} color={iconCfg.color} strokeWidth={2.2} />
                              </View>
                              {tile.maxDiscountPct > 0 ? (
                                <View style={styles.bentoMiniDealTag}>
                                  <Text style={styles.bentoMiniDealText}>
                                    -{tile.maxDiscountPct}%
                                  </Text>
                                </View>
                              ) : (
                                <ChevronRight size={14} color={SHOP_COLORS.inkMuted} />
                              )}
                            </View>

                            <View style={styles.bentoMiniBottom}>
                              <Text style={styles.bentoMiniLabel} numberOfLines={2}>
                                {tile.label}
                              </Text>
                              <Text style={styles.bentoMiniSub} numberOfLines={1}>
                                {tile.count > 0 && tile.minPriceMinor
                                  ? `${tile.count} ${tile.count === 1 ? 'item' : 'items'} · ${formatInr(tile.minPriceMinor)}`
                                  : tile.count > 0
                                  ? `${tile.count} ${tile.count === 1 ? 'item' : 'items'}`
                                  : 'No items yet'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>

              {/* Truthful Trust & Storefront Highlights Strip */}
              <View style={styles.bentoTrustRow}>
                <TouchableOpacity
                  style={styles.trustCard}
                  activeOpacity={0.85}
                  onPress={() => onSelectCategory('SUPPLEMENTS')}
                >
                  <View style={styles.trustIconBox}>
                    <ShieldCheck size={16} color={SHOP_COLORS.blueRoyal} strokeWidth={2.3} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trustTitle} numberOfLines={1}>
                      Verified Stock
                    </Text>
                    <Text style={styles.trustSub} numberOfLines={1}>
                      {dealsModel.verifiedSellerCount > 0
                        ? `${dealsModel.verifiedSellerCount} KYC-approved ${
                            dealsModel.verifiedSellerCount === 1 ? 'seller' : 'sellers'
                          }`
                        : 'FSSAI & batch checked'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.trustCard}
                  activeOpacity={0.85}
                  onPress={onToggleOwnGymOnly}
                >
                  <View style={[styles.trustIconBox, { backgroundColor: '#DCFCE7' }]}>
                    <MapPin size={16} color={SHOP_COLORS.greenAction} strokeWidth={2.3} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trustTitle} numberOfLines={1}>
                      Counter Pickup
                    </Text>
                    <Text style={styles.trustSub} numberOfLines={1}>
                      {dealsModel.pickupReadyCount > 0
                        ? `${dealsModel.pickupReadyCount} ready · ₹0 shipping`
                        : 'Collect with Pickup OTP'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Section 2: Swipable Auto-Rotating Promo Carousel with Animated Dots */}
          <View style={styles.sectionPad}>
            <ShopPromoCarousel
              slides={promoSlides}
              cardWidth={sectionWidth}
              onPressAction={handlePromoAction}
            />
          </View>

          {/* Section 3: Spotlight Strip (only shown when 2+ products are live so rail stays balanced) */}
          {showcaseItems.length >= 2 ? (
            <View style={styles.sectionPad}>
              <View style={styles.crimsonBand}>
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Svg width="100%" height="100%" viewBox="0 0 360 250" preserveAspectRatio="none">
                    <Defs>
                      <SvgLinearGradient id="crimsonBandGrad" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0%" stopColor="#D3222A" />
                        <Stop offset="100%" stopColor="#99151D" />
                      </SvgLinearGradient>
                    </Defs>
                    <Rect width="360" height="250" fill="url(#crimsonBandGrad)" />
                    <Line x1="305" y1="0" x2="210" y2="95" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="14" />
                    <Line x1="335" y1="0" x2="275" y2="120" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="12" />
                    <Line x1="360" y1="30" x2="295" y2="90" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="10" />
                  </Svg>
                </View>

                <Text style={styles.crimsonHeading}>In the Spotlight</Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.crimsonScroll}
                >
                  {showcaseItems.map((p) => {
                    const imgUri = resolveShopMediaUrl(p.imagesJson?.[0]);
                    const discPct = computeProductDiscountPct(p);

                    return (
                      <TouchableOpacity
                        key={`crimson-${p.id}`}
                        style={styles.crimsonItemCard}
                        activeOpacity={0.9}
                        onPress={() => onOpenProduct(p)}
                      >
                        <View style={styles.crimsonThumbWrap}>
                          {imgUri ? (
                            <Image
                              source={{ uri: imgUri }}
                              style={styles.crimsonThumb}
                              contentFit="cover"
                              cachePolicy="memory-disk"
                            />
                          ) : (
                            <View style={styles.thumbPlaceholder}>
                              <ShoppingBag size={24} color={SHOP_COLORS.inkMuted} strokeWidth={1.6} />
                            </View>
                          )}
                          {discPct > 0 ? (
                            <View style={styles.crimsonDiscRibbon}>
                              <Text style={styles.crimsonDiscText}>-{discPct}%</Text>
                            </View>
                          ) : null}
                        </View>

                        <Text style={styles.crimsonItemTitle} numberOfLines={1}>
                          {p.title}
                        </Text>

                        <View style={styles.crimsonBottomRow}>
                          <Text style={styles.crimsonItemPrice}>
                            {formatInr(p.startingPriceMinor)}
                          </Text>
                          {renderInlineAddControl(p, true)}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      {/* Section 4: Catalog Results / "Suggested For You" + Sort & Pickup Filter Strip */}
      <View style={styles.sectionPad}>
        <View style={styles.suggestedHeader}>
          <View style={styles.suggestedTitleGroup}>
            <Text style={styles.suggestedTitle}>
              {hasActiveQuery
                ? `Results for "${appliedQuery.trim()}"`
                : selectedCategory === 'ALL'
                ? sort !== 'RELEVANCE' || ownGymOnly
                  ? 'Filtered Products'
                  : 'Store Catalog'
                : activeCategoryLabel}
            </Text>
            <View style={styles.resultCountPill}>
              <Text style={styles.resultCountText}>
                {totalProducts} {totalProducts === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>

          {!isDefaultHome ? (
            <TouchableOpacity
              style={styles.clearFiltersBtn}
              onPress={onClearFilters}
              activeOpacity={0.8}
            >
              <RotateCcw size={12} color={SHOP_COLORS.ink} strokeWidth={2.2} />
              <Text style={styles.clearFiltersText}>Reset</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.suggestedArrowBtn}
              onPress={() => onSelectCategory('SUPPLEMENTS')}
              activeOpacity={0.8}
              accessibilityLabel="Browse Supplements"
            >
              <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.4} />
            </TouchableOpacity>
          )}
        </View>

        {/* Horizontal Sort & Gym Pickup Controls */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}
        >
          <TouchableOpacity
            onPress={onToggleOwnGymOnly}
            style={[styles.filterChip, ownGymOnly && styles.filterChipActive]}
            activeOpacity={0.8}
          >
            {ownGymOnly ? (
              <Check size={12} color="#FFFFFF" strokeWidth={2.5} />
            ) : (
              <MapPin size={12} color={SHOP_COLORS.greenAction} strokeWidth={2.2} />
            )}
            <Text style={[styles.filterChipText, ownGymOnly && styles.filterChipTextActive]}>
              My Gym Pickup
            </Text>
          </TouchableOpacity>

          {SORT_OPTIONS.map((opt) => {
            const active = sort === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => onSelectSort(opt.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                activeOpacity={0.8}
              >
                <ArrowUpDown
                  size={11}
                  color={active ? '#FFFFFF' : SHOP_COLORS.inkMuted}
                  strokeWidth={2.2}
                />
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {products.length === 0 ? (
          <View style={styles.emptyCard}>
            <ShoppingBag size={30} color={SHOP_COLORS.inkMuted} strokeWidth={1.7} />
            <Text style={styles.emptyTitle}>
              {hasActiveQuery
                ? `No matches for "${appliedQuery.trim()}"`
                : 'No products in this selection'}
            </Text>
            <Text style={styles.emptySub}>
              Try another keyword, switch category, or clear active filters.
            </Text>
            {!isDefaultHome ? (
              <TouchableOpacity style={styles.emptyResetBtn} onPress={onClearFilters}>
                <Text style={styles.emptyResetText}>View All Products</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={styles.grid}>
            {products.map((p) => {
              const imgUri = resolveShopMediaUrl(p.imagesJson?.[0]);
              const discPct = computeProductDiscountPct(p);
              const hasDisc = discPct > 0;
              const firstVar = p.variants?.[0];
              const packLabel =
                [firstVar?.sizeLabel, firstVar?.flavour].filter(Boolean).join(' · ') ||
                p.brand;
              const isFav = Boolean(favorites[p.id]);
              const hasReviews = p.avgRating > 0 && p.reviewCount > 0;

              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => onOpenProduct(p)}
                  style={[styles.prodCard, { width: gridCardWidth }]}
                  activeOpacity={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${p.title}`}
                >
                  <View style={styles.prodImgBox}>
                    {imgUri ? (
                      <Image
                        source={{ uri: imgUri }}
                        style={[styles.prodImg, !p.inStock && styles.prodImgOut]}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={140}
                      />
                    ) : (
                      <View style={styles.thumbPlaceholder}>
                        <ShoppingBag size={30} color={SHOP_COLORS.inkMuted} strokeWidth={1.5} />
                      </View>
                    )}

                    <TouchableOpacity
                      style={styles.heartFloat}
                      onPress={() => onToggleFavorite(p.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel={`Save ${p.title}`}
                    >
                      <Heart
                        size={14}
                        color={isFav ? SHOP_COLORS.crimson : SHOP_COLORS.inkMuted}
                        fill={isFav ? SHOP_COLORS.crimson : 'none'}
                        strokeWidth={2.1}
                      />
                    </TouchableOpacity>

                    <View style={styles.addFloatCorner}>
                      {renderInlineAddControl(p, false)}
                    </View>
                  </View>

                  <View style={styles.prodBody}>
                    <Text style={styles.prodPack} numberOfLines={1}>
                      {packLabel}
                    </Text>

                    <Text style={styles.prodTitle} numberOfLines={2}>
                      {p.title}
                    </Text>

                    <View style={styles.ratingLine}>
                      {hasReviews ? (
                        <>
                          <View style={styles.starPill}>
                            <Text style={styles.starNum}>{p.avgRating.toFixed(1)}</Text>
                            <Star size={9} color="#FFFFFF" fill="#FFFFFF" />
                          </View>
                          <Text style={styles.reviewCount}>({p.reviewCount})</Text>
                        </>
                      ) : (
                        <View style={styles.verifiedMiniTag}>
                          <Sparkles size={9.5} color={SHOP_COLORS.blueRoyal} strokeWidth={2.4} />
                          <Text style={styles.verifiedMiniText} numberOfLines={1}>
                            {p.brand}
                          </Text>
                        </View>
                      )}

                      {p.supportsGymPickup && p.inStock ? (
                        <View style={styles.pickupMiniPill}>
                          <Text style={styles.pickupMiniText}>Pickup</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.priceLine}>
                      <Text style={styles.priceText}>{formatInr(p.startingPriceMinor)}</Text>
                      {hasDisc ? (
                        <>
                          <Text style={styles.mrpText}>
                            {formatInr(p.startingMrpMinor)}
                          </Text>
                          <Text style={styles.pctOffText}>{discPct}% off</Text>
                        </>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation?.();
                        if (p.inStock) {
                          onBuyNow(p);
                        } else {
                          onOpenProduct(p);
                        }
                      }}
                      activeOpacity={0.86}
                      style={[
                        styles.cardBuyNowBtn,
                        !p.inStock && styles.cardBuyNowBtnDisabled,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Buy ${p.title} now`}
                    >
                      {p.inStock ? (
                        <Zap size={12} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.2} />
                      ) : null}
                      <Text
                        style={[
                          styles.cardBuyNowText,
                          !p.inStock && styles.cardBuyNowTextDisabled,
                        ]}
                      >
                        {p.inStock ? 'Buy Now' : 'Out of Stock'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  catStripWrap: {
    borderBottomWidth: 1,
    borderBottomColor: SHOP_COLORS.border,
  },
  catStripContent: {
    paddingHorizontal: 14,
    gap: 20,
  },
  catTab: {
    alignItems: 'center',
    gap: 5,
    paddingTop: 2,
  },
  catTabText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  catTabTextActive: {
    color: SHOP_COLORS.ink,
    fontWeight: '800',
  },
  catUnderline: {
    width: '100%',
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: SHOP_COLORS.ink,
    marginTop: 2,
  },
  catUnderlineSpacer: {
    height: 3,
    marginTop: 2,
  },
  sectionPad: {
    paddingHorizontal: 14,
  },
  bentoBlueCard: {
    borderRadius: 22,
    overflow: 'hidden',
    padding: 14,
    gap: 12,
    position: 'relative',
  },
  bentoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bentoHeaderLeft: {
    flex: 1,
    gap: 1,
  },
  bentoEyebrow: {
    color: '#D5EC60',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  bentoBannerTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  bentoHeaderAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  bentoHeaderActionText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  bentoGridRow: {
    flexDirection: 'row',
    gap: 9,
  },
  bentoSpotlightCard: {
    flex: 1.12,
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 10,
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 220,
    ...Platform.select({
      ios: {
        shadowColor: '#0B2353',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.14,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
  bentoSpotlightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoDiscPill: {
    backgroundColor: SHOP_COLORS.yellowDeal,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  bentoDiscPillText: {
    color: SHOP_COLORS.ink,
    fontSize: 10,
    fontWeight: '900',
  },
  bentoPickupPill: {
    backgroundColor: SHOP_COLORS.greenBg,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  bentoPickupPillText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 9.5,
    fontWeight: '800',
  },
  bentoFeaturedPill: {
    backgroundColor: '#DFCEFA',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  bentoFeaturedPillText: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 9.5,
    fontWeight: '800',
  },
  bentoSpotlightImgBox: {
    height: 94,
    borderRadius: 12,
    backgroundColor: '#F6F8FB',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoSpotlightImg: {
    width: '100%',
    height: '100%',
  },
  bentoSpotlightBody: {
    gap: 2,
  },
  bentoSpotlightBrand: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  bentoSpotlightTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16.5,
  },
  bentoSpotlightFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 5,
  },
  bentoPriceGroup: {
    flexShrink: 1,
    gap: 1,
  },
  bentoSpotlightPrice: {
    color: SHOP_COLORS.ink,
    fontSize: 14.5,
    fontWeight: '900',
  },
  bentoSpotlightMrp: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 10.5,
    textDecorationLine: 'line-through',
  },
  bentoRightCol: {
    flex: 1.55,
    gap: 8,
  },
  bentoSubRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  bentoMiniTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 9,
    justifyContent: 'space-between',
    gap: 6,
  },
  bentoMiniTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  bentoMiniIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoMiniDealTag: {
    backgroundColor: SHOP_COLORS.yellowDeal,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bentoMiniDealText: {
    color: SHOP_COLORS.ink,
    fontSize: 9.5,
    fontWeight: '900',
  },
  bentoMiniBottom: {
    gap: 2,
  },
  bentoMiniLabel: {
    color: SHOP_COLORS.ink,
    fontSize: 11.5,
    fontWeight: '800',
    lineHeight: 14,
  },
  bentoMiniSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  bentoTrustRow: {
    flexDirection: 'row',
    gap: 8,
  },
  trustCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trustIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#EFE7E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 11.5,
    fontWeight: '800',
  },
  trustSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  crimsonBand: {
    borderRadius: 22,
    overflow: 'hidden',
    paddingTop: 15,
    paddingBottom: 15,
    gap: 11,
    position: 'relative',
  },
  crimsonHeading: {
    color: '#FFFFFF',
    fontSize: 17.5,
    fontWeight: '900',
    letterSpacing: -0.3,
    paddingHorizontal: 15,
  },
  crimsonScroll: {
    paddingHorizontal: 14,
    gap: 10,
  },
  crimsonItemCard: {
    width: 136,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 8,
    gap: 6,
  },
  crimsonThumbWrap: {
    height: 104,
    borderRadius: 12,
    backgroundColor: SHOP_COLORS.canvasSubtle,
    overflow: 'hidden',
    position: 'relative',
  },
  crimsonThumb: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crimsonDiscRibbon: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: SHOP_COLORS.blueRoyal,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderBottomRightRadius: 10,
  },
  crimsonDiscText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  crimsonItemTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 12.5,
    fontWeight: '700',
  },
  crimsonBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  crimsonItemPrice: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '900',
  },
  suggestedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  suggestedTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 18.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  suggestedArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SHOP_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  prodCard: {
    backgroundColor: SHOP_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 5,
      },
      android: { elevation: 1 },
    }),
  },
  prodImgBox: {
    height: 146,
    backgroundColor: SHOP_COLORS.canvasSubtle,
    position: 'relative',
    padding: 8,
  },
  prodImg: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  heartFloat: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFloatCorner: {
    position: 'absolute',
    right: 8,
    bottom: 8,
  },
  addOutlineBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.4,
    borderColor: SHOP_COLORS.greenBright,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 5,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
    }),
  },
  addOutlineBtnCompact: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  addDisabledBtn: {
    borderColor: '#D4D4D8',
    backgroundColor: '#F4F4F5',
  },
  addOutlineText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 11.5,
    fontWeight: '900',
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SHOP_COLORS.greenBright,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 4,
    gap: 6,
  },
  stepperPillCompact: {
    paddingHorizontal: 4,
    paddingVertical: 2.5,
    gap: 4,
  },
  stepperBtn: {
    padding: 2,
  },
  stepperQty: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    minWidth: 12,
    textAlign: 'center',
  },
  prodBody: {
    padding: 10,
    gap: 4,
  },
  prodPack: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  prodTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 17.5,
    minHeight: 35,
  },
  ratingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  starPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: SHOP_COLORS.greenAction,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  starNum: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  reviewCount: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  verifiedMiniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F3EEFF',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 1,
  },
  verifiedMiniText: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 10,
    fontWeight: '700',
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    marginTop: 2,
  },
  priceText: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '900',
  },
  mrpText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
  pctOffText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 11,
    fontWeight: '800',
  },
  cardBuyNowBtn: {
    marginTop: 6,
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  cardBuyNowBtnDisabled: {
    backgroundColor: SHOP_COLORS.subtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  cardBuyNowText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.1,
  },
  cardBuyNowTextDisabled: {
    color: SHOP_COLORS.inkMuted,
  },
  emptyCard: {
    backgroundColor: SHOP_COLORS.canvasSubtle,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12.5,
    textAlign: 'center',
  },
  suggestedTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  resultCountPill: {
    backgroundColor: SHOP_COLORS.canvasSubtle,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  resultCountText: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  clearFiltersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SHOP_COLORS.canvasSubtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clearFiltersText: {
    color: SHOP_COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  filterPillsRow: {
    gap: 8,
    paddingBottom: 12,
    paddingTop: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: SHOP_COLORS.canvasSubtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: SHOP_COLORS.ink,
    borderColor: SHOP_COLORS.ink,
  },
  filterChipText: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  prodImgOut: {
    opacity: 0.48,
  },
  pickupMiniPill: {
    backgroundColor: SHOP_COLORS.greenBg,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    marginLeft: 'auto',
  },
  pickupMiniText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 9.5,
    fontWeight: '800',
  },
  emptyResetBtn: {
    marginTop: 6,
    backgroundColor: SHOP_COLORS.ink,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  emptyResetText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
});

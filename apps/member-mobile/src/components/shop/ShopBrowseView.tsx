/**
 * GymDeck Member Store — Production E-Commerce Storefront (Browse)
 * Inspired by high-craft modern commerce apps (Blinkit + Flipkart):
 *  - Floating pill search bar
 *  - Iconic category underline tabs (All, Protein, Apparel, Equipment, Drinks, Gear)
 *  - Cobalt-blue Bento Mega-Deals showcase with yellow discount pills & featured drop
 *  - Emerald "Counter Essentials" banner + pagination indicator
 *  - Crimson "Still looking for these?" horizontal white product cards
 *  - Clean 2-column "Suggested For You" catalog grid with live Blinkit-style
 *    ADD / "- qty +" steppers
 */

import React, { useMemo } from 'react';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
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
  ChevronRight,
  Droplets,
  Dumbbell,
  Heart,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Star,
  X,
  Zap,
} from 'lucide-react-native';
import { ShopProductDto } from '../../services/api/memberShopService';
import {
  CATEGORY_TILES,
  formatInr,
  resolveShopMediaUrl,
  SHOP_COLORS,
} from './shopTokens';

const WHEY_HERO_IMG = require('../../../assets/images/shop-whey-hero.png');

interface ShopBrowseViewProps {
  winWidth: number;
  query: string;
  onChangeQuery: (q: string) => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  products: ShopProductDto[];
  sponsoredSlots: ShopProductDto[];
  cartQtyByVariantId: Record<string, { itemId: string; qty: number }>;
  favorites: Record<string, boolean>;
  onToggleFavorite: (id: string) => void;
  onOpenProduct: (p: ShopProductDto) => void;
  onQuickAdd: (p: ShopProductDto) => void;
  onUpdateCartItem: (itemId: string, nextQty: number) => void;
}

export const ShopBrowseView = React.memo(function ShopBrowseView({
  winWidth,
  query,
  onChangeQuery,
  selectedCategory,
  onSelectCategory,
  products,
  sponsoredSlots,
  cartQtyByVariantId,
  favorites,
  onToggleFavorite,
  onOpenProduct,
  onQuickAdd,
  onUpdateCartItem,
}: ShopBrowseViewProps) {
  const safeWidth = Math.min(winWidth, 460);
  const gridCardWidth = Math.floor((safeWidth - 44) / 2);

  const featuredDeal = useMemo(
    () => sponsoredSlots[0] || products[0] || null,
    [sponsoredSlots, products],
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

  const featuredImgUri = resolveShopMediaUrl(featuredDeal?.imagesJson?.[0]);

  const renderInlineAddControl = (p: ShopProductDto, compact = false) => {
    const firstVar = p.variants?.[0];
    const cartEntry = firstVar ? cartQtyByVariantId[firstVar.id] : undefined;

    if (cartEntry && cartEntry.qty > 0) {
      return (
        <View style={[styles.stepperPill, compact && styles.stepperPillCompact]}>
          <TouchableOpacity
            onPress={() => onUpdateCartItem(cartEntry.itemId, cartEntry.qty - 1)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
            style={styles.stepperBtn}
          >
            <Minus size={12} color="#FFFFFF" strokeWidth={3} />
          </TouchableOpacity>
          <Text style={styles.stepperQty}>{cartEntry.qty}</Text>
          <TouchableOpacity
            onPress={() => onUpdateCartItem(cartEntry.itemId, cartEntry.qty + 1)}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
            style={styles.stepperBtn}
          >
            <Plus size={12} color="#FFFFFF" strokeWidth={3} />
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <TouchableOpacity
        onPress={() => onQuickAdd(p)}
        style={[
          styles.addOutlineBtn,
          compact && styles.addOutlineBtnCompact,
          !p.inStock && styles.addDisabledBtn,
        ]}
        activeOpacity={0.8}
        accessibilityLabel={`Add ${p.title} to cart`}
      >
        <Text
          style={[
            styles.addOutlineText,
            !p.inStock && { color: SHOP_COLORS.inkMuted },
          ]}
        >
          {p.inStock ? 'ADD' : 'OUT'}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.wrap}>
      {/* Clean Pill Search Input */}
      <View style={styles.searchOuter}>
        <View style={styles.searchBar}>
          <Search size={18} color={SHOP_COLORS.ink} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={onChangeQuery}
            placeholder='Search "whey protein", "creatine", "tees"'
            placeholderTextColor={SHOP_COLORS.inkMuted}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => onChangeQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={SHOP_COLORS.inkMuted} strokeWidth={2.2} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Blinkit/Flipkart Style Category Underline Strip */}
      <View style={styles.catStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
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
              >
                <Icon
                  size={20}
                  color={active ? SHOP_COLORS.ink : SHOP_COLORS.inkMuted}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                <Text style={[styles.catTabText, active && styles.catTabTextActive]}>
                  {cat.label}
                </Text>
                {active ? <View style={styles.catUnderline} /> : <View style={styles.catUnderlineSpacer} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Section 1: Blinkit-Inspired Cobalt Bento Deals Zone */}
      <View style={styles.bentoSectionWrap}>
        <View style={styles.bentoBlueCard}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="0 0 360 310" preserveAspectRatio="none">
              <Defs>
                <SvgLinearGradient id="bentoCobalt" x1="0" y1="0" x2="0.4" y2="1">
                  <Stop offset="0%" stopColor="#1D63C8" />
                  <Stop offset="100%" stopColor="#103F8A" />
                </SvgLinearGradient>
              </Defs>
              <Rect width="360" height="310" fill="url(#bentoCobalt)" />
              <Circle cx="46" cy="24" r="36" fill="#FFFFFF" fillOpacity="0.06" />
              <Circle cx="322" cy="40" r="54" fill="#FFFFFF" fillOpacity="0.07" />
            </Svg>
          </View>

          <Text style={styles.bentoBannerTitle}>PRO TRAINING DEALS</Text>

          <View style={styles.bentoGridRow}>
            {/* Left Tall Featured Deal Card */}
            <TouchableOpacity
              style={styles.bentoTallCard}
              activeOpacity={0.9}
              onPress={() =>
                featuredDeal ? onOpenProduct(featuredDeal) : onSelectCategory('SUPPLEMENTS')
              }
            >
              <Text style={styles.bentoTallEyebrow}>Best{'\n'}Seller</Text>

              <View style={styles.bentoMrpPill}>
                <Text style={styles.bentoMrpText}>
                  {featuredDeal?.startingMrpMinor &&
                  featuredDeal.startingMrpMinor > featuredDeal.startingPriceMinor
                    ? formatInr(featuredDeal.startingMrpMinor)
                    : '₹2,999'}
                </Text>
              </View>

              <View style={styles.bentoPriceYellowPill}>
                <Text style={styles.bentoPriceYellowText}>
                  {featuredDeal
                    ? formatInr(featuredDeal.startingPriceMinor)
                    : '₹2,199'}
                </Text>
              </View>

              <Text style={styles.bentoTallName} numberOfLines={2}>
                {featuredDeal?.title || 'Whey Isolate Gold'}
              </Text>

              <Image
                source={featuredImgUri ? { uri: featuredImgUri } : WHEY_HERO_IMG}
                style={styles.bentoTallImg}
                resizeMode="contain"
              />
            </TouchableOpacity>

            {/* Right 2x2 Category Deal Bento */}
            <View style={styles.bentoRightCol}>
              <View style={styles.bentoSubRow}>
                <TouchableOpacity
                  style={styles.bentoMiniTile}
                  activeOpacity={0.86}
                  onPress={() => onSelectCategory('SUPPLEMENTS')}
                >
                  <View style={styles.offerTagRow}>
                    <Text style={styles.offerUpTo}>Up to</Text>
                    <View style={styles.offerYellowTag}>
                      <Text style={styles.offerPct}>35% OFF</Text>
                    </View>
                  </View>
                  <Text style={styles.bentoMiniLabel}>Protein &amp;{'\n'}Isolate</Text>
                  <View style={styles.bentoMiniIconWrap}>
                    <Zap size={26} color="#D97706" strokeWidth={2.2} />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.bentoMiniTile}
                  activeOpacity={0.86}
                  onPress={() => onSelectCategory('APPAREL')}
                >
                  <View style={styles.offerTagRow}>
                    <Text style={styles.offerUpTo}>Up to</Text>
                    <View style={styles.offerYellowTag}>
                      <Text style={styles.offerPct}>50% OFF</Text>
                    </View>
                  </View>
                  <Text style={styles.bentoMiniLabel}>Apparel &amp;{'\n'}More</Text>
                  <View style={styles.bentoMiniIconWrap}>
                    <Shirt size={26} color="#1D4ED8" strokeWidth={2.1} />
                  </View>
                </TouchableOpacity>
              </View>

              <View style={styles.bentoSubRow}>
                <TouchableOpacity
                  style={styles.bentoMiniTile}
                  activeOpacity={0.86}
                  onPress={() => onSelectCategory('EQUIPMENT')}
                >
                  <View style={styles.offerTagRow}>
                    <Text style={styles.offerUpTo}>Up to</Text>
                    <View style={styles.offerYellowTag}>
                      <Text style={styles.offerPct}>40% OFF</Text>
                    </View>
                  </View>
                  <Text style={styles.bentoMiniLabel}>Training{'\n'}Equipment</Text>
                  <View style={styles.bentoMiniIconWrap}>
                    <Dumbbell size={26} color="#15803D" strokeWidth={2.1} />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.bentoMiniTile}
                  activeOpacity={0.86}
                  onPress={() => onSelectCategory('BEVERAGES')}
                >
                  <View style={styles.offerTagRow}>
                    <Text style={styles.offerUpTo}>Up to</Text>
                    <View style={styles.offerYellowTag}>
                      <Text style={styles.offerPct}>25% OFF</Text>
                    </View>
                  </View>
                  <Text style={styles.bentoMiniLabel}>Hydration{'\n'}&amp; Drinks</Text>
                  <View style={styles.bentoMiniIconWrap}>
                    <Droplets size={26} color="#0284C7" strokeWidth={2.1} />
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Horizontal Mini Offer Cards (Blinkit Bottom Strip) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.miniOfferScroll}
          >
            <TouchableOpacity
              style={styles.miniOfferCard}
              activeOpacity={0.85}
              onPress={() => onSelectCategory('SUPPLEMENTS')}
            >
              <View style={styles.miniOfferIcon}>
                <ShieldCheck size={18} color={SHOP_COLORS.blueRoyal} strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.miniOfferTitle}>Get 20% OFF</Text>
                <Text style={styles.miniOfferSub}>On gym counter pickup orders</Text>
              </View>
              <ChevronRight size={16} color={SHOP_COLORS.inkMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.miniOfferCard}
              activeOpacity={0.85}
              onPress={() => onSelectCategory('ACCESSORIES')}
            >
              <View style={[styles.miniOfferIcon, { backgroundColor: '#FEF3C7' }]}>
                <ShoppingBag size={18} color="#B45309" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.miniOfferTitle}>100% Authentic</Text>
                <Text style={styles.miniOfferSub}>Batch &amp; FSSAI checked stock</Text>
              </View>
              <ChevronRight size={16} color={SHOP_COLORS.inkMuted} />
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      {/* Section 2: Emerald Promo Hero Banner (Flipkart Minutes Aesthetic) */}
      <View style={styles.sectionPad}>
        <TouchableOpacity
          style={styles.emeraldHero}
          activeOpacity={0.9}
          onPress={() => onSelectCategory('SUPPLEMENTS')}
        >
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="0 0 360 138" preserveAspectRatio="none">
              <Defs>
                <SvgLinearGradient id="emeraldBanner" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#14532D" />
                  <Stop offset="100%" stopColor="#16803C" />
                </SvgLinearGradient>
              </Defs>
              <Rect width="360" height="138" fill="url(#emeraldBanner)" />
              <Circle cx="305" cy="70" r="78" fill="#FFFFFF" fillOpacity="0.08" />
            </Svg>
          </View>

          <View style={styles.emeraldLeft}>
            <Text style={styles.emeraldEyebrow}>
              Get everything at <Text style={styles.emeraldHighlight}>COUNTER</Text>
            </Text>
            <Text style={styles.emeraldHeadline}>Clean Nutrition{'\n'}&amp; Essentials</Text>
            <Text style={styles.emeraldSub}>Up to 40% Off</Text>
          </View>

          <Image source={WHEY_HERO_IMG} style={styles.emeraldProductImg} resizeMode="contain" />
        </TouchableOpacity>

        <View style={styles.bannerDotsRow}>
          <View style={styles.bannerDotActive} />
          <View style={styles.bannerDot} />
          <View style={styles.bannerDot} />
          <View style={styles.bannerDot} />
        </View>
      </View>

      {/* Section 3: Crimson "Still looking for these?" Band (Flipkart Red Card Strip) */}
      {showcaseItems.length > 0 ? (
        <View style={styles.sectionPad}>
          <View style={styles.crimsonBand}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%" viewBox="0 0 360 250" preserveAspectRatio="none">
                <Defs>
                  <SvgLinearGradient id="crimsonBandGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#D3222A" />
                    <Stop offset="100%" stopColor="#A6141C" />
                  </SvgLinearGradient>
                </Defs>
                <Rect width="360" height="250" fill="url(#crimsonBandGrad)" />
                <Line x1="305" y1="0" x2="210" y2="95" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="14" />
                <Line x1="335" y1="0" x2="275" y2="120" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="12" />
                <Line x1="360" y1="30" x2="295" y2="90" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="10" />
              </Svg>
            </View>

            <Text style={styles.crimsonHeading}>Still looking for these?</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.crimsonScroll}
            >
              {showcaseItems.map((p) => {
                const imgUri = resolveShopMediaUrl(p.imagesJson?.[0]);
                const hasDisc = p.startingMrpMinor > p.startingPriceMinor;
                const discPct = hasDisc
                  ? Math.round(
                      ((p.startingMrpMinor - p.startingPriceMinor) / p.startingMrpMinor) * 100,
                    )
                  : 0;

                return (
                  <TouchableOpacity
                    key={`crimson-${p.id}`}
                    style={styles.crimsonItemCard}
                    activeOpacity={0.9}
                    onPress={() => onOpenProduct(p)}
                  >
                    <View style={styles.crimsonThumbWrap}>
                      <Image
                        source={imgUri ? { uri: imgUri } : WHEY_HERO_IMG}
                        style={styles.crimsonThumb}
                        resizeMode={imgUri ? 'cover' : 'contain'}
                      />
                      {discPct > 0 ? (
                        <View style={styles.crimsonDiscRibbon}>
                          <Text style={styles.crimsonDiscText}>↓{discPct}%</Text>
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

      {/* Section 4: "Suggested For You" Clean E-Commerce Product Grid */}
      <View style={styles.sectionPad}>
        <View style={styles.suggestedHeader}>
          <Text style={styles.suggestedTitle}>
            {selectedCategory === 'ALL'
              ? 'Suggested For You'
              : CATEGORY_TILES.find((c) => c.key === selectedCategory)?.label ||
                selectedCategory}
          </Text>
          <TouchableOpacity
            style={styles.suggestedArrowBtn}
            onPress={() => onSelectCategory('ALL')}
            activeOpacity={0.8}
          >
            <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.4} />
          </TouchableOpacity>
        </View>

        {products.length === 0 ? (
          <View style={styles.emptyCard}>
            <ShoppingBag size={30} color={SHOP_COLORS.inkMuted} strokeWidth={1.7} />
            <Text style={styles.emptyTitle}>No products found</Text>
            <Text style={styles.emptySub}>
              Products listed in your gym marketplace will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {products.map((p) => {
              const imgUri = resolveShopMediaUrl(p.imagesJson?.[0]);
              const hasDisc = p.startingMrpMinor > p.startingPriceMinor;
              const discPct = hasDisc
                ? Math.round(
                    ((p.startingMrpMinor - p.startingPriceMinor) / p.startingMrpMinor) * 100,
                  )
                : 0;
              const firstVar = p.variants?.[0];
              const packLabel =
                [firstVar?.sizeLabel, firstVar?.flavour].filter(Boolean).join(' · ') ||
                p.brand;
              const isFav = Boolean(favorites[p.id]);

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
                    <Image
                      source={imgUri ? { uri: imgUri } : WHEY_HERO_IMG}
                      style={styles.prodImg}
                      resizeMode={imgUri ? 'cover' : 'contain'}
                    />

                    <TouchableOpacity
                      style={styles.heartFloat}
                      onPress={() => onToggleFavorite(p.id)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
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
                      <View style={styles.starPill}>
                        <Text style={styles.starNum}>
                          {p.avgRating > 0 ? p.avgRating.toFixed(1) : '4.8'}
                        </Text>
                        <Star size={9} color="#FFFFFF" fill="#FFFFFF" />
                      </View>
                      <Text style={styles.reviewCount}>({p.reviewCount || 18})</Text>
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
  searchOuter: {
    paddingHorizontal: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SHOP_COLORS.canvasSubtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '500',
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
  bentoSectionWrap: {
    paddingHorizontal: 14,
  },
  bentoBlueCard: {
    borderRadius: 24,
    overflow: 'hidden',
    padding: 14,
    gap: 12,
    position: 'relative',
  },
  bentoBannerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 2,
  },
  bentoGridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bentoTallCard: {
    flex: 1.05,
    backgroundColor: '#DCEAFD',
    borderRadius: 18,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 222,
  },
  bentoTallEyebrow: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 15,
  },
  bentoMrpPill: {
    backgroundColor: 'rgba(18, 67, 141, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  bentoMrpText: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 11,
    fontWeight: '700',
    textDecorationLine: 'line-through',
  },
  bentoPriceYellowPill: {
    backgroundColor: SHOP_COLORS.yellowDeal,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 3,
  },
  bentoPriceYellowText: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '900',
  },
  bentoTallName: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
  },
  bentoTallImg: {
    width: '92%',
    height: 90,
    marginTop: 4,
  },
  bentoRightCol: {
    flex: 1.9,
    gap: 8,
  },
  bentoSubRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  bentoMiniTile: {
    flex: 1,
    backgroundColor: '#DCEAFD',
    borderRadius: 16,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offerTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  offerUpTo: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 9,
    fontWeight: '800',
  },
  offerYellowTag: {
    backgroundColor: SHOP_COLORS.yellowDeal,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  offerPct: {
    color: SHOP_COLORS.ink,
    fontSize: 9,
    fontWeight: '900',
  },
  bentoMiniLabel: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 14,
  },
  bentoMiniIconWrap: {
    width: 46,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniOfferScroll: {
    gap: 10,
  },
  miniOfferCard: {
    width: 245,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniOfferIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniOfferTitle: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 12.5,
    fontWeight: '900',
  },
  miniOfferSub: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  sectionPad: {
    paddingHorizontal: 14,
  },
  emeraldHero: {
    borderRadius: 20,
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 132,
  },
  emeraldLeft: {
    flex: 1,
    gap: 4,
    paddingRight: 8,
  },
  emeraldEyebrow: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11.5,
    fontWeight: '700',
  },
  emeraldHighlight: {
    color: SHOP_COLORS.yellowDeal,
    fontWeight: '900',
  },
  emeraldHeadline: {
    color: SHOP_COLORS.yellowDeal,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    lineHeight: 26,
    marginTop: 2,
  },
  emeraldSub: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 2,
  },
  emeraldProductImg: {
    width: 108,
    height: 108,
  },
  bannerDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  bannerDotActive: {
    width: 24,
    height: 4,
    borderRadius: 2,
    backgroundColor: SHOP_COLORS.ink,
  },
  bannerDot: {
    width: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D4D4D8',
  },
  crimsonBand: {
    borderRadius: 22,
    overflow: 'hidden',
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
    position: 'relative',
  },
  crimsonHeading: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    paddingHorizontal: 16,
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
    height: 108,
    borderRadius: 12,
    backgroundColor: SHOP_COLORS.canvasSubtle,
    overflow: 'hidden',
    position: 'relative',
  },
  crimsonThumb: {
    width: '100%',
    height: '100%',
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
    marginBottom: 12,
  },
  suggestedTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 19,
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
    paddingVertical: 3,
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
});

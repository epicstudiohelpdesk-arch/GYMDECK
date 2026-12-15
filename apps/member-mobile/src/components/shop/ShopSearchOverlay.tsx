/**
 * GymDeck Member Store — Live Database Search & Suggestions Overlay
 *
 * High-performance FlatList workspace displaying real-time database product
 * suggestions while typing, multi-field token highlighting, inline ADD steppers,
 * fuzzy typo recovery, query completions with tap-to-fill, and DB-backed trending chips.
 */

import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import {
  ArrowRight,
  ArrowUpLeft,
  Clock,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { ShopSuggestionProductDto } from '../../services/api/memberShopService';
import {
  CATEGORY_TILES,
  formatInr,
  resolveShopMediaUrl,
  SHOP_COLORS,
} from './shopTokens';
import { splitHighlightSegments } from './shopSearchUtils';

interface HighlightTextProps {
  text: string;
  query: string;
  style: any;
  numberOfLines?: number;
}

const HighlightText = React.memo(function HighlightText({
  text,
  query,
  style,
  numberOfLines,
}: HighlightTextProps) {
  const segments = splitHighlightSegments(text, query);
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <Text key={`${idx}-${seg.text}`} style={styles.highlightMatch}>
            {seg.text}
          </Text>
        ) : (
          <React.Fragment key={`${idx}-${seg.text}`}>{seg.text}</React.Fragment>
        )
      )}
    </Text>
  );
});

interface SuggestionProductRowProps {
  item: ShopSuggestionProductDto;
  query: string;
  highlightQuery: boolean;
  cartEntry?: { itemId: string; qty: number };
  onSelectProduct: (item: ShopSuggestionProductDto) => void;
  onQuickAddVariant: (variantId: string) => void;
  onUpdateCartItem: (itemId: string, nextQty: number) => void;
}

const SuggestionProductRow = React.memo(function SuggestionProductRow({
  item,
  query,
  highlightQuery,
  cartEntry,
  onSelectProduct,
  onQuickAddVariant,
  onUpdateCartItem,
}: SuggestionProductRowProps) {
  const thumb = resolveShopMediaUrl(item.imageUrl);
  const catLabel =
    CATEGORY_TILES.find((c) => c.key === item.category)?.label || item.category;
  const subLabel = `${item.brand} · ${item.packLabel || catLabel}`;

  return (
    <TouchableOpacity
      style={styles.prodRowCard}
      activeOpacity={0.82}
      onPress={() => onSelectProduct(item)}
      accessibilityRole="button"
      accessibilityLabel={`View ${item.title} by ${item.brand}`}
    >
      <View style={styles.thumbBox}>
        {thumb ? (
          <Image
            source={{ uri: thumb }}
            style={[styles.thumbImg, !item.inStock && styles.thumbOut]}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={120}
          />
        ) : (
          <ShoppingBag size={22} color={SHOP_COLORS.inkMuted} strokeWidth={1.7} />
        )}
      </View>

      <View style={styles.prodMeta}>
        {highlightQuery ? (
          <HighlightText
            text={item.title}
            query={query}
            style={styles.prodTitle}
            numberOfLines={1}
          />
        ) : (
          <Text style={styles.prodTitle} numberOfLines={1}>
            {item.title}
          </Text>
        )}

        <View style={styles.metaLine}>
          {highlightQuery ? (
            <HighlightText
              text={subLabel}
              query={query}
              style={styles.prodSub}
              numberOfLines={1}
            />
          ) : (
            <Text style={styles.prodSub} numberOfLines={1}>
              {subLabel}
            </Text>
          )}
        </View>

        <View style={styles.bottomPriceLine}>
          <Text style={styles.priceText}>{formatInr(item.startingPriceMinor)}</Text>
          {item.startingMrpMinor > item.startingPriceMinor ? (
            <>
              <Text style={styles.mrpText}>{formatInr(item.startingMrpMinor)}</Text>
              <Text style={styles.discText}>{item.discountPct}% off</Text>
            </>
          ) : null}

          {item.avgRating > 0 ? (
            <View style={styles.miniRatingPill}>
              <Star size={9} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.miniRatingText}>{item.avgRating.toFixed(1)}</Text>
            </View>
          ) : null}

          {item.supportsGymPickup && item.inStock ? (
            <View style={styles.pickupPill}>
              <Text style={styles.pickupText}>Gym Pickup</Text>
            </View>
          ) : !item.inStock ? (
            <View style={styles.outPill}>
              <Text style={styles.outText}>Out of stock</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.actionCol}>
        {cartEntry && cartEntry.qty > 0 ? (
          <View style={styles.stepperPill}>
            <TouchableOpacity
              onPress={() => onUpdateCartItem(cartEntry.itemId, cartEntry.qty - 1)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
              style={styles.stepperBtn}
              accessibilityLabel={`Decrease quantity of ${item.title}`}
            >
              <Minus size={12} color="#FFFFFF" strokeWidth={3} />
            </TouchableOpacity>
            <Text style={styles.stepperQty}>{cartEntry.qty}</Text>
            <TouchableOpacity
              onPress={() => onUpdateCartItem(cartEntry.itemId, cartEntry.qty + 1)}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
              style={styles.stepperBtn}
              accessibilityLabel={`Increase quantity of ${item.title}`}
            >
              <Plus size={12} color="#FFFFFF" strokeWidth={3} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={() => {
              if (item.defaultVariantId && item.inStock) {
                onQuickAddVariant(item.defaultVariantId);
              } else {
                onSelectProduct(item);
              }
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.addBtn, !item.inStock && styles.addBtnOut]}
            activeOpacity={0.8}
            accessibilityLabel={
              item.inStock ? `Add ${item.title} to cart` : `${item.title} out of stock`
            }
          >
            <Text style={[styles.addBtnText, !item.inStock && styles.addBtnOutText]}>
              {item.inStock ? 'ADD' : 'VIEW'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
});

interface ShopSearchOverlayProps {
  query: string;
  matchMode: 'EXACT' | 'FUZZY';
  suggestedProducts: ShopSuggestionProductDto[];
  fallbackProducts: ShopSuggestionProductDto[];
  autocompletePhrases: string[];
  suggestedBrands: string[];
  suggestedCategories: string[];
  trendingTerms: string[];
  recentSearches: string[];
  suggestionsLoading: boolean;
  totalCatalogCount: number;
  ownGymOnly: boolean;
  hasFloatingCartPill?: boolean;
  cartQtyByVariantId: Record<string, { itemId: string; qty: number }>;
  onSelectProduct: (item: ShopSuggestionProductDto) => void;
  onFillQuery: (term: string) => void;
  onSubmitTerm: (term: string) => void;
  onSelectCategory: (catKey: string) => void;
  onRemoveRecentSearch: (term: string) => void;
  onClearRecentSearches: () => void;
  onQuickAddVariant: (variantId: string) => void;
  onUpdateCartItem: (itemId: string, nextQty: number) => void;
  onToggleOwnGymOnly: () => void;
}

export const ShopSearchOverlay = React.memo(function ShopSearchOverlay({
  query,
  matchMode,
  suggestedProducts,
  fallbackProducts,
  autocompletePhrases,
  suggestedBrands,
  suggestedCategories,
  trendingTerms,
  recentSearches,
  suggestionsLoading,
  totalCatalogCount,
  ownGymOnly,
  hasFloatingCartPill = false,
  cartQtyByVariantId,
  onSelectProduct,
  onFillQuery,
  onSubmitTerm,
  onSelectCategory,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onQuickAddVariant,
  onUpdateCartItem,
  onToggleOwnGymOnly,
}: ShopSearchOverlayProps) {
  const cleanQuery = query.trim();
  const hasQuery = cleanQuery.length > 0;

  const keyExtractor = useCallback((item: ShopSuggestionProductDto) => item.id, []);

  const renderProductItem = useCallback(
    ({ item }: { item: ShopSuggestionProductDto }) => {
      const cartEntry = item.defaultVariantId
        ? cartQtyByVariantId[item.defaultVariantId]
        : undefined;
      return (
        <SuggestionProductRow
          item={item}
          query={cleanQuery}
          highlightQuery={hasQuery}
          cartEntry={cartEntry}
          onSelectProduct={onSelectProduct}
          onQuickAddVariant={onQuickAddVariant}
          onUpdateCartItem={onUpdateCartItem}
        />
      );
    },
    [
      cartQtyByVariantId,
      cleanQuery,
      hasQuery,
      onQuickAddVariant,
      onSelectProduct,
      onUpdateCartItem,
    ]
  );

  const renderEmptyComponent = useCallback(() => {
    if (!hasQuery) {
      return (
        <View style={styles.emptyMatchCard}>
          <Text style={styles.emptyMatchTitle}>
            {ownGymOnly ? 'No products listed for My Gym Pickup yet' : 'Storefront is warming up'}
          </Text>
          <Text style={styles.emptyMatchSub}>
            {ownGymOnly
              ? 'Switch to All Store above to search across all approved GymDeck sellers.'
              : 'Approved products from gym sellers will appear here as soon as they go live.'}
          </Text>
          {ownGymOnly ? (
            <TouchableOpacity
              onPress={onToggleOwnGymOnly}
              style={styles.switchScopeBtn}
              activeOpacity={0.85}
            >
              <Text style={styles.switchScopeBtnText}>Search All Store</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }

    if (suggestionsLoading) {
      return (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={SHOP_COLORS.blueRoyal} />
          <Text style={styles.loadingText}>Searching store inventory...</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyMatchCard}>
        <Text style={styles.emptyMatchTitle}>
          No products matched &ldquo;{cleanQuery}&rdquo;
        </Text>
        <Text style={styles.emptyMatchSub}>
          {ownGymOnly
            ? 'Try searching All Store or check spelling.'
            : 'Try a different keyword, brand name, or browse available items below.'}
        </Text>
        {ownGymOnly ? (
          <TouchableOpacity
            onPress={onToggleOwnGymOnly}
            style={styles.switchScopeBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.switchScopeBtnText}>Expand to All Store</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }, [cleanQuery, hasQuery, onToggleOwnGymOnly, ownGymOnly, suggestionsLoading]);

  const listHeader = (
    <View style={styles.headerSections}>
      {!hasQuery ? (
        <>
          {recentSearches.length > 0 ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionLabel}>Recent Searches</Text>
                <TouchableOpacity
                  onPress={onClearRecentSearches}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.clearLink}>Clear all</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.chipsWrap}>
                {recentSearches.map((term) => (
                  <View key={`recent-${term}`} style={styles.recentPillWrap}>
                    <TouchableOpacity
                      onPress={() => onSubmitTerm(term)}
                      style={styles.recentPillMain}
                      activeOpacity={0.78}
                    >
                      <Clock size={12} color={SHOP_COLORS.inkMuted} strokeWidth={2.1} />
                      <Text style={styles.pillText}>{term}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => onRemoveRecentSearch(term)}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                      style={styles.recentRemoveBtn}
                      accessibilityLabel={`Remove recent search ${term}`}
                    >
                      <X size={11} color={SHOP_COLORS.inkMuted} strokeWidth={2.4} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {trendingTerms.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Popular in Store</Text>
              <View style={styles.chipsWrap}>
                {trendingTerms.map((term) => (
                  <TouchableOpacity
                    key={`trend-${term}`}
                    style={styles.chipPill}
                    onPress={() => onSubmitTerm(term)}
                    activeOpacity={0.8}
                  >
                    <TrendingUp size={12} color={SHOP_COLORS.blueRoyal} strokeWidth={2.2} />
                    <Text style={styles.pillText}>{term}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      {hasQuery && matchMode === 'FUZZY' && suggestedProducts.length > 0 ? (
        <View style={styles.fuzzyBanner}>
          <Sparkles size={13} color={SHOP_COLORS.blueDeep} strokeWidth={2.2} />
          <Text style={styles.fuzzyBannerText}>
            Showing closest store matches for &ldquo;{cleanQuery}&rdquo;
          </Text>
        </View>
      ) : null}

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionLabel}>
          {hasQuery ? 'Products in Store' : 'Available in Store'}
        </Text>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>
            {hasQuery
              ? `${suggestedProducts.length} ${suggestedProducts.length === 1 ? 'match' : 'matches'}`
              : `${totalCatalogCount || suggestedProducts.length} listed`}
          </Text>
        </View>
      </View>
    </View>
  );

  const listFooter = (
    <View style={styles.footerSections}>
      {hasQuery && autocompletePhrases.length > 0 ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>Suggested Searches</Text>
          <View style={styles.phraseCard}>
            {autocompletePhrases.map((phrase, index) => (
              <View
                key={`phrase-${phrase}`}
                style={[
                  styles.phraseRow,
                  index === autocompletePhrases.length - 1 && styles.phraseRowLast,
                ]}
              >
                <TouchableOpacity
                  style={styles.phraseMainTap}
                  onPress={() => onSubmitTerm(phrase)}
                  activeOpacity={0.75}
                >
                  <Search size={15} color={SHOP_COLORS.inkMuted} strokeWidth={2.1} />
                  <HighlightText
                    text={phrase}
                    query={cleanQuery}
                    style={styles.phraseText}
                    numberOfLines={1}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onFillQuery(phrase)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.phraseFillBtn}
                  accessibilityLabel={`Fill "${phrase}" into search box`}
                >
                  <ArrowUpLeft size={16} color={SHOP_COLORS.inkMuted} strokeWidth={2.1} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {hasQuery && (suggestedCategories.length > 0 || suggestedBrands.length > 0) ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>Categories &amp; Brands</Text>
          <View style={styles.chipsWrap}>
            {suggestedCategories.map((catKey) => {
              const tile = CATEGORY_TILES.find((c) => c.key === catKey);
              const label = tile ? tile.label : catKey;
              return (
                <TouchableOpacity
                  key={`cat-${catKey}`}
                  style={styles.catChipPill}
                  onPress={() => onSelectCategory(catKey)}
                  activeOpacity={0.8}
                >
                  <Tag size={12} color={SHOP_COLORS.blueRoyal} strokeWidth={2.2} />
                  <Text style={styles.catChipText}>{label}</Text>
                </TouchableOpacity>
              );
            })}
            {suggestedBrands.map((brand) => (
              <TouchableOpacity
                key={`brand-${brand}`}
                style={styles.chipPill}
                onPress={() => onSubmitTerm(brand)}
                activeOpacity={0.8}
              >
                <Sparkles size={12} color={SHOP_COLORS.inkSecondary} strokeWidth={2.1} />
                <Text style={styles.pillText}>{brand}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      {hasQuery &&
      suggestedProducts.length === 0 &&
      !suggestionsLoading &&
      fallbackProducts.length > 0 ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>Available in Store Right Now</Text>
          <View style={styles.fallbackList}>
            {fallbackProducts.map((sp) => (
              <SuggestionProductRow
                key={`fb-${sp.id}`}
                item={sp}
                query=""
                highlightQuery={false}
                cartEntry={sp.defaultVariantId ? cartQtyByVariantId[sp.defaultVariantId] : undefined}
                onSelectProduct={onSelectProduct}
                onQuickAddVariant={onQuickAddVariant}
                onUpdateCartItem={onUpdateCartItem}
              />
            ))}
          </View>
        </View>
      ) : null}

      {!hasQuery ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>Browse Categories</Text>
          <View style={styles.chipsWrap}>
            {CATEGORY_TILES.filter((c) => c.key !== 'ALL').map((cat) => {
              const Icon = cat.icon;
              return (
                <TouchableOpacity
                  key={`browse-cat-${cat.key}`}
                  style={styles.catTilePill}
                  onPress={() => onSelectCategory(cat.key)}
                  activeOpacity={0.8}
                >
                  <Icon size={14} color={SHOP_COLORS.ink} strokeWidth={2.1} />
                  <Text style={styles.catTileText}>{cat.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.viewAllCta}
          onPress={() => onSubmitTerm(cleanQuery)}
          activeOpacity={0.86}
        >
          <Search size={15} color="#FFFFFF" strokeWidth={2.3} />
          <Text style={styles.viewAllCtaText} numberOfLines={1}>
            See all results for &ldquo;{cleanQuery}&rdquo;
          </Text>
          <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.3} />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <FlatList
      data={suggestedProducts}
      renderItem={renderProductItem}
      keyExtractor={keyExtractor}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={renderEmptyComponent}
      ListFooterComponent={listFooter}
      ItemSeparatorComponent={() => <View style={styles.itemSep} />}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      onScrollBeginDrag={Keyboard.dismiss}
      contentContainerStyle={[
        styles.listContent,
        hasFloatingCartPill && styles.listContentWithCart,
      ]}
      style={styles.listRoot}
    />
  );
});

const styles = StyleSheet.create({
  listRoot: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
  },
  listContentWithCart: {
    paddingBottom: 96,
  },
  headerSections: {
    gap: 14,
    marginBottom: 10,
  },
  footerSections: {
    gap: 18,
    marginTop: 18,
  },
  sectionBlock: {
    gap: 9,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  clearLink: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 12,
    fontWeight: '700',
  },
  countBadge: {
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  countBadgeText: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 11,
    fontWeight: '800',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentPillWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    borderRadius: 999,
    paddingLeft: 11,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 4,
  },
  recentPillMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recentRemoveBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillText: {
    color: SHOP_COLORS.ink,
    fontSize: 12.5,
    fontWeight: '600',
  },
  catChipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catChipText: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 12.5,
    fontWeight: '700',
  },
  catTilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  catTileText: {
    color: SHOP_COLORS.ink,
    fontSize: 12.5,
    fontWeight: '700',
  },
  fuzzyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  fuzzyBannerText: {
    color: SHOP_COLORS.blueDeep,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  itemSep: {
    height: 8,
  },
  fallbackList: {
    gap: 8,
  },
  prodRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 10,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EAEE',
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
      },
      android: { elevation: 1 },
    }),
  },
  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F6F7F9',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbOut: {
    opacity: 0.48,
  },
  prodMeta: {
    flex: 1,
    gap: 3,
  },
  prodTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  highlightMatch: {
    color: SHOP_COLORS.blueRoyal,
    fontWeight: '900',
    backgroundColor: '#EFF6FF',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  prodSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  bottomPriceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  priceText: {
    color: SHOP_COLORS.ink,
    fontSize: 14.5,
    fontWeight: '900',
  },
  mrpText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
  discText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 11,
    fontWeight: '800',
  },
  miniRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    backgroundColor: SHOP_COLORS.greenAction,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  miniRatingText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  pickupPill: {
    backgroundColor: SHOP_COLORS.greenBg,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  pickupText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 10,
    fontWeight: '800',
  },
  outPill: {
    backgroundColor: '#FEF2F2',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  outText: {
    color: SHOP_COLORS.crimson,
    fontSize: 10,
    fontWeight: '700',
  },
  actionCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  addBtn: {
    minWidth: 54,
    height: 32,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: SHOP_COLORS.greenBright,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  addBtnOut: {
    borderColor: '#D4D4D8',
    backgroundColor: '#F4F4F5',
  },
  addBtnText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 11.5,
    fontWeight: '900',
  },
  addBtnOutText: {
    color: SHOP_COLORS.inkMuted,
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SHOP_COLORS.greenBright,
    borderRadius: 9,
    height: 32,
    paddingHorizontal: 5,
    gap: 6,
  },
  stepperBtn: {
    padding: 3,
  },
  stepperQty: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    minWidth: 13,
    textAlign: 'center',
  },
  phraseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E8EAEE',
    overflow: 'hidden',
  },
  phraseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    minHeight: 46,
  },
  phraseRowLast: {
    borderBottomWidth: 0,
  },
  phraseMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 13,
    paddingVertical: 12,
  },
  phraseText: {
    flex: 1,
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '600',
  },
  phraseFillBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 15,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8EAEE',
  },
  loadingText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  emptyMatchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E8EAEE',
  },
  emptyMatchTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  emptyMatchSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  switchScopeBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: SHOP_COLORS.ink,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  switchScopeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  viewAllCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: SHOP_COLORS.ink,
    paddingHorizontal: 16,
  },
  viewAllCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    flexShrink: 1,
  },
});

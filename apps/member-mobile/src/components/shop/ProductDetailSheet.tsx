/**
 * GymDeck Member Store — Editorial Product Detail Bottom Sheet
 * Matches the clean product detail sheet layout:
 *  - Close, Share, and Wishlist icons at top
 *  - Rounded photo hero with floating bottom-left price pill
 *  - Bold title + right-aligned rating/badge highlight
 *  - Delivery/pickup highlight line & bulleted ingredients/highlights
 *  - Warm rounded Variation card with radio picker & stock
 *  - Sticky orange pill CTA with integrated "- qty +" stepper
 */

import React, { useMemo } from 'react';
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Flame,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  X,
  Zap,
} from 'lucide-react-native';
import { ShopVariantDto } from '../../services/api/memberShopService';
import { formatInr, resolveShopMediaUrl, SHOP_COLORS } from './shopTokens';

interface ProductDetailSheetProps {
  product: any | null;
  selectedVariant: ShopVariantDto | null;
  qty: number;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onSelectVariant: (variant: ShopVariantDto) => void;
  onChangeQty: (delta: number) => void;
  onAddToCart: () => void;
  onBuyNow: () => void;
  onClose: () => void;
}

export const ProductDetailSheet = React.memo(function ProductDetailSheet({
  product,
  selectedVariant,
  qty,
  isFavorite,
  onToggleFavorite,
  onSelectVariant,
  onChangeQty,
  onAddToCart,
  onBuyNow,
  onClose,
}: ProductDetailSheetProps) {
  const ingredientBullets = useMemo(() => {
    if (!product?.ingredients) return [];
    return String(product.ingredients)
      .split(/[,;\n•]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
  }, [product?.ingredients]);

  const activePriceMinor = selectedVariant?.priceMinor ?? product?.startingPriceMinor ?? 0;
  const activeMrpMinor = selectedVariant?.mrpMinor ?? product?.startingMrpMinor ?? 0;
  const imgUri = resolveShopMediaUrl(product?.imagesJson?.[0]);
  const outOfStock = selectedVariant ? selectedVariant.availableQty <= 0 : !product?.inStock;

  return (
    <Modal visible={Boolean(product)} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {product ? (
            <>
              {/* Top Action Header */}
              <View style={styles.headerRow}>
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.circleBtn}
                  accessibilityLabel="Close product details"
                >
                  <X size={18} color={SHOP_COLORS.ink} strokeWidth={2.2} />
                </TouchableOpacity>

                <View style={styles.headerRight}>
                  <TouchableOpacity
                    onPress={() =>
                      Share.share({
                        message: `${product.title} on GymDeck Store — ${formatInr(activePriceMinor)}`,
                      })
                    }
                    style={styles.circleBtn}
                    accessibilityLabel="Share product"
                  >
                    <Share2 size={17} color={SHOP_COLORS.ink} strokeWidth={2} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => onToggleFavorite(product.id)}
                    style={styles.circleBtn}
                    accessibilityLabel="Save product"
                  >
                    <Heart
                      size={17}
                      color={isFavorite ? SHOP_COLORS.orange : SHOP_COLORS.ink}
                      fill={isFavorite ? SHOP_COLORS.orange : 'none'}
                      strokeWidth={2}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 18 }}
              >
                {/* Framed Hero Photo + Floating Price Pill */}
                <View style={styles.heroFrame}>
                  {imgUri ? (
                    <Image source={{ uri: imgUri }} style={styles.heroImg} resizeMode="cover" />
                  ) : (
                    <View style={styles.heroPlaceholder}>
                      <ShoppingBag size={46} color={SHOP_COLORS.inkMuted} strokeWidth={1.5} />
                    </View>
                  )}

                  <View style={styles.pricePill}>
                    <Text style={styles.pricePillText}>{formatInr(activePriceMinor)}</Text>
                    {activeMrpMinor > activePriceMinor ? (
                      <Text style={styles.pricePillMrp}>{formatInr(activeMrpMinor)}</Text>
                    ) : null}
                  </View>

                  {product.isOwnGym ? (
                    <View style={styles.verifiedTag}>
                      <ShieldCheck size={12} color={SHOP_COLORS.emerald} strokeWidth={2.5} />
                      <Text style={styles.verifiedTagText}>Gym Verified</Text>
                    </View>
                  ) : null}
                </View>

                {/* Title + Right Stat */}
                <View style={styles.titleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{product.title}</Text>
                    <Text style={styles.subOrange}>
                      {product.supportsGymPickup ? '₹0 Gym Counter Pickup' : 'Verified Seller'} ·{' '}
                      {product.brand}
                    </Text>
                  </View>

                  <View style={styles.statBadge}>
                    {product.avgRating > 0 ? (
                      <>
                        <Star size={14} color={SHOP_COLORS.gold} fill={SHOP_COLORS.gold} />
                        <Text style={styles.statBadgeText}>{product.avgRating.toFixed(1)}</Text>
                      </>
                    ) : (
                      <>
                        <Flame size={14} color={SHOP_COLORS.orange} fill={SHOP_COLORS.orange} />
                        <Text style={styles.statBadgeText}>Fresh Drop</Text>
                      </>
                    )}
                  </View>
                </View>

                <Text style={styles.sellerLine}>
                  Sold by {product.sellerName}
                  {product.reviewCount > 0 ? ` · ${product.reviewCount} verified reviews` : ''}
                </Text>

                {/* Description */}
                {product.description ? (
                  <Text style={styles.description}>{product.description}</Text>
                ) : null}

                {/* Bulleted Ingredients / Specifications */}
                {ingredientBullets.length > 0 ? (
                  <View style={styles.bulletsSection}>
                    <Text style={styles.sectionTitle}>Ingredients &amp; Specs</Text>
                    <View style={styles.bulletGrid}>
                      {ingredientBullets.map((item, idx) => (
                        <View key={idx} style={styles.bulletItem}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text style={styles.bulletText} numberOfLines={2}>
                            {item}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {/* Compliance & Verification Pill (strictly real product/variant fields) */}
                {(() => {
                  const complianceParts = [
                    product.fssaiLicense ? `FSSAI: ${product.fssaiLicense}` : null,
                    selectedVariant?.batchNumber ? `Batch: ${selectedVariant.batchNumber}` : null,
                    selectedVariant?.expiryDate ? `Exp: ${selectedVariant.expiryDate}` : null,
                  ].filter(Boolean);
                  const complianceLabel =
                    complianceParts.length > 0
                      ? complianceParts.join(' · ')
                      : product.sellerVerifiedBadge
                      ? 'Verified Seller · GymDeck Moderated Listing'
                      : null;

                  if (!complianceLabel) return null;
                  return (
                    <View style={styles.complianceBox}>
                      <ShieldCheck size={15} color={SHOP_COLORS.emerald} strokeWidth={2.3} />
                      <Text style={styles.complianceText}>{complianceLabel}</Text>
                    </View>
                  );
                })()}

                {/* Variation Picker Card */}
                <View style={styles.variationBox}>
                  <Text style={styles.sectionTitle}>Variation</Text>
                  <View style={{ gap: 10, marginTop: 10 }}>
                    {(product.variants || []).map((v: ShopVariantDto) => {
                      const active = selectedVariant?.id === v.id;
                      const label = [v.flavour, v.sizeLabel].filter(Boolean).join(' · ') || v.sku;
                      return (
                        <TouchableOpacity
                          key={v.id}
                          onPress={() => onSelectVariant(v)}
                          style={styles.variationRow}
                          activeOpacity={0.75}
                        >
                          <View style={styles.variationLeft}>
                            <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                              {active ? <View style={styles.radioInner} /> : null}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.variationLabel,
                                  active && styles.variationLabelActive,
                                ]}
                              >
                                {label}
                              </Text>
                              <Text style={styles.variationStock}>
                                {v.availableQty > 0 ? `${v.availableQty} available` : 'Out of stock'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.variationPrice}>{formatInr(v.priceMinor)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </ScrollView>

              {/* Flipkart-Style Sticky Dual CTA Footer: Qty + Add to Cart + Buy Now */}
              <View style={styles.footer}>
                {outOfStock ? (
                  <View style={[styles.addToCartPill, styles.addToCartDisabled]}>
                    <Text style={styles.addToCartText}>Out of Stock</Text>
                  </View>
                ) : (
                  <View style={styles.footerStack}>
                    <View style={styles.qtyRow}>
                      <Text style={styles.qtyLabel}>Quantity</Text>
                      <View style={styles.qtyControl}>
                        <TouchableOpacity
                          onPress={() => onChangeQty(-1)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.qtyCircle}
                        >
                          <Minus size={14} color={SHOP_COLORS.ink} strokeWidth={2.5} />
                        </TouchableOpacity>
                        <Text style={styles.qtyValue}>{qty}</Text>
                        <TouchableOpacity
                          onPress={() => onChangeQty(1)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.qtyCircle}
                        >
                          <Plus size={14} color={SHOP_COLORS.ink} strokeWidth={2.5} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.dualCtaRow}>
                      <TouchableOpacity
                        onPress={onAddToCart}
                        activeOpacity={0.86}
                        style={styles.addCartSecondaryBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Add to cart"
                      >
                        <ShoppingBag size={16} color={SHOP_COLORS.ink} strokeWidth={2.2} />
                        <Text style={styles.addCartSecondaryText}>Add to Cart</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={onBuyNow}
                        activeOpacity={0.9}
                        style={styles.buyNowPrimaryBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Buy now"
                      >
                        <Zap size={16} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.2} />
                        <Text style={styles.buyNowPrimaryText}>
                          Buy Now · {formatInr(activePriceMinor * qty)}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 24, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: SHOP_COLORS.card,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: '92%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SHOP_COLORS.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroFrame: {
    height: 224,
    borderRadius: 24,
    backgroundColor: SHOP_COLORS.subtle,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 16,
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  heroPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pricePill: {
    position: 'absolute',
    left: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    backgroundColor: SHOP_COLORS.orange,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  pricePillText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  pricePillMrp: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  verifiedTag: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  verifiedTagText: {
    color: SHOP_COLORS.ink,
    fontSize: 11,
    fontWeight: '800',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    color: SHOP_COLORS.ink,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subOrange: {
    color: SHOP_COLORS.orange,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 4,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SHOP_COLORS.subtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statBadgeText: {
    color: SHOP_COLORS.ink,
    fontSize: 12.5,
    fontWeight: '800',
  },
  sellerLine: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  description: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 10,
  },
  bulletsSection: {
    marginTop: 16,
  },
  sectionTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  bulletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  bulletItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletDot: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    lineHeight: 18,
  },
  bulletText: {
    flex: 1,
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  complianceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SHOP_COLORS.emeraldBg,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  complianceText: {
    flex: 1,
    color: '#065F46',
    fontSize: 11.5,
    fontWeight: '600',
  },
  variationBox: {
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 20,
    padding: 16,
    marginTop: 16,
  },
  variationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  variationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  radioOuter: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    borderWidth: 1.8,
    borderColor: SHOP_COLORS.inkMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: SHOP_COLORS.orange,
    backgroundColor: SHOP_COLORS.orange,
  },
  radioInner: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
  },
  variationLabel: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  variationLabelActive: {
    color: SHOP_COLORS.ink,
    fontWeight: '800',
  },
  variationStock: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11,
    marginTop: 1,
  },
  variationPrice: {
    color: SHOP_COLORS.ink,
    fontSize: 14.5,
    fontWeight: '800',
  },
  footer: {
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    borderTopWidth: 1,
    borderTopColor: SHOP_COLORS.border,
  },
  footerStack: {
    gap: 10,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  qtyLabel: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 999,
    padding: 3,
    gap: 10,
  },
  qtyCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  qtyValue: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  dualCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addCartSecondaryBtn: {
    flex: 0.9,
    minHeight: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: SHOP_COLORS.ink,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  addCartSecondaryText: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  buyNowPrimaryBtn: {
    flex: 1.25,
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: SHOP_COLORS.orange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  buyNowPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  addToCartPill: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 999,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addToCartDisabled: {
    backgroundColor: '#D4D4D8',
    justifyContent: 'center',
  },
  addToCartText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  embeddedStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 10,
  },
  stepperTouch: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperNum: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    minWidth: 16,
    textAlign: 'center',
  },
});

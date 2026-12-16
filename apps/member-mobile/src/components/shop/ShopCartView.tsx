/**
 * GymDeck Member Store — Clean Cart & Checkout View
 */

import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronRight, Minus, Plus, ShieldCheck, ShoppingBag, ShoppingCart } from 'lucide-react-native';
import { formatInr, resolveShopMediaUrl, SHOP_COLORS } from './shopTokens';

interface ShopCartViewProps {
  cart: any;
  checkoutPreview: any;
  onUpdateQty: (itemId: string, qty: number) => void;
  onProceedToCheckout: () => void;
  onBrowseStore: () => void;
}

export const ShopCartView = React.memo(function ShopCartView({
  cart,
  checkoutPreview,
  onUpdateQty,
  onProceedToCheckout,
  onBrowseStore,
}: ShopCartViewProps) {
  if (!cart?.items?.length) {
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <ShoppingCart size={28} color={SHOP_COLORS.orange} strokeWidth={1.9} />
        </View>
        <Text style={styles.emptyTitle}>Your cart is empty</Text>
        <Text style={styles.emptyText}>
          Explore supplements, apparel, and gym gear to build your order.
        </Text>
        <TouchableOpacity style={styles.browsePillBtn} onPress={onBrowseStore}>
          <Text style={styles.browsePillText}>Explore Store</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const subtotalMinor = checkoutPreview?.subtotalMinor ?? cart.subtotalMinor ?? 0;
  const discountMinor =
    (checkoutPreview?.streakDiscountMinor || 0) + (checkoutPreview?.coinDiscountMinor || 0);
  const shippingMinor = checkoutPreview?.shippingMinor ?? 0;
  const totalMinor = checkoutPreview?.totalMinor ?? Math.max(100, subtotalMinor - discountMinor);

  return (
    <View style={{ gap: 14 }}>
      {/* Back to Store bar */}
      <TouchableOpacity onPress={onBrowseStore} style={styles.backToStoreRow} activeOpacity={0.75}>
        <Text style={styles.backToStoreText}>← Back to Store</Text>
      </TouchableOpacity>

      {cart.items.map((item: any) => {
        const thumb = resolveShopMediaUrl(item.imageUrl);
        const variantLabel = [item.flavour, item.sizeLabel].filter(Boolean).join(' · ');
        return (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.thumbBox}>
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.thumbImg} resizeMode="cover" />
              ) : (
                <ShoppingBag size={20} color={SHOP_COLORS.inkMuted} />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.itemSub} numberOfLines={1}>
                {variantLabel ? `${variantLabel} · ` : ''}
                {item.sellerName}
              </Text>
              <Text style={styles.itemPrice}>{formatInr(item.lineTotalMinor)}</Text>
            </View>

            <View style={styles.qtyPill}>
              <TouchableOpacity
                onPress={() => onUpdateQty(item.id, item.qty - 1)}
                style={styles.qtyCircleBtn}
              >
                <Minus size={14} color={SHOP_COLORS.ink} strokeWidth={2.4} />
              </TouchableOpacity>
              <Text style={styles.qtyNum}>{item.qty}</Text>
              <TouchableOpacity
                onPress={() => onUpdateQty(item.id, item.qty + 1)}
                style={styles.qtyCircleBtn}
              >
                <Plus size={14} color={SHOP_COLORS.ink} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      <View style={styles.checkoutCard}>
        <Text style={styles.sectionTitle}>Price Details</Text>
        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLbl}>
              Price ({cart.totalItems} {cart.totalItems === 1 ? 'item' : 'items'})
            </Text>
            <Text style={styles.summaryVal}>{formatInr(subtotalMinor)}</Text>
          </View>
          {discountMinor > 0 ? (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLbl}>Streak / Loyalty Discount</Text>
              <Text style={[styles.summaryVal, { color: SHOP_COLORS.emerald }]}>
                -{formatInr(discountMinor)}
              </Text>
            </View>
          ) : null}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLbl}>Estimated Delivery</Text>
            <Text style={[styles.summaryVal, shippingMinor === 0 && { color: SHOP_COLORS.emerald }]}>
              {shippingMinor === 0 ? 'FREE' : formatInr(shippingMinor)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalLbl}>Total Payable</Text>
            <Text style={styles.totalVal}>{formatInr(totalMinor)}</Text>
          </View>
        </View>

        <View style={styles.trustRow}>
          <ShieldCheck size={14} color={SHOP_COLORS.emerald} strokeWidth={2.4} />
          <Text style={styles.trustText}>
            Select Delivery Address, YouPI UPI or COD on the next step
          </Text>
        </View>

        <TouchableOpacity
          onPress={onProceedToCheckout}
          style={styles.placeOrderPill}
          activeOpacity={0.9}
        >
          <Text style={styles.placeOrderText}>
            Proceed to Buy · {formatInr(totalMinor)}
          </Text>
          <ChevronRight size={18} color="#FFFFFF" strokeWidth={2.6} />
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  backToStoreRow: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backToStoreText: {
    color: SHOP_COLORS.ink,
    fontSize: 13.5,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: SHOP_COLORS.card,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    gap: 10,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: SHOP_COLORS.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  emptyText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  browsePillBtn: {
    marginTop: 6,
    backgroundColor: SHOP_COLORS.orange,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  browsePillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: SHOP_COLORS.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    gap: 12,
  },
  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: SHOP_COLORS.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  itemSub: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 3,
  },
  itemPrice: {
    color: SHOP_COLORS.ink,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 6,
  },
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 999,
    padding: 4,
    gap: 8,
  },
  qtyCircleBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: SHOP_COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyNum: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  checkoutCard: {
    backgroundColor: SHOP_COLORS.card,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  sectionTitle: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  modePill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: SHOP_COLORS.subtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  modePillActive: {
    backgroundColor: SHOP_COLORS.ink,
    borderColor: SHOP_COLORS.ink,
  },
  modeText: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  modeTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: SHOP_COLORS.subtle,
    color: SHOP_COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    fontSize: 13.5,
    fontWeight: '500',
  },
  coinsRow: {
    marginTop: 16,
    gap: 8,
  },
  coinsLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coinsLabel: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  summaryBox: {
    backgroundColor: SHOP_COLORS.subtle,
    borderRadius: 18,
    padding: 14,
    gap: 8,
    marginTop: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLbl: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 13,
  },
  summaryVal: {
    color: SHOP_COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: SHOP_COLORS.border,
    marginVertical: 2,
  },
  totalLbl: {
    color: SHOP_COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  totalVal: {
    color: SHOP_COLORS.orange,
    fontSize: 18,
    fontWeight: '900',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  trustText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  placeOrderPill: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  placeOrderText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});

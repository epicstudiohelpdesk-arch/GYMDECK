/**
 * GymDeck Member Store — Clean Cart & Checkout View
 */

import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Award, Minus, Plus, ShoppingCart } from 'lucide-react-native';
import { formatInr, SHOP_COLORS } from './shopTokens';

interface ShopCartViewProps {
  cart: any;
  flags: any;
  loyaltyCoinBalance: number;
  fulfilmentMode: 'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER';
  onChangeFulfilmentMode: (
    mode: 'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER',
  ) => void;
  paymentMethod: 'PAY_AT_COUNTER' | 'COMPANY_UPI' | 'COMPANY_BANK_TRANSFER';
  onChangePaymentMethod: (
    method: 'PAY_AT_COUNTER' | 'COMPANY_UPI' | 'COMPANY_BANK_TRANSFER',
  ) => void;
  redeemCoins: string;
  onChangeRedeemCoins: (v: string) => void;
  addrLine1: string;
  onChangeAddrLine1: (v: string) => void;
  addrCity: string;
  onChangeAddrCity: (v: string) => void;
  addrPincode: string;
  onChangeAddrPincode: (v: string) => void;
  checkoutPreview: any;
  onUpdateQty: (itemId: string, qty: number) => void;
  onPlaceOrder: () => void;
  onBrowseStore: () => void;
}

export const ShopCartView = React.memo(function ShopCartView({
  cart,
  flags,
  loyaltyCoinBalance,
  fulfilmentMode,
  onChangeFulfilmentMode,
  paymentMethod,
  onChangePaymentMethod,
  redeemCoins,
  onChangeRedeemCoins,
  addrLine1,
  onChangeAddrLine1,
  addrCity,
  onChangeAddrCity,
  addrPincode,
  onChangeAddrPincode,
  checkoutPreview,
  onUpdateQty,
  onPlaceOrder,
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

  const fulfilmentModes = [
    { k: 'GYM_PICKUP', label: 'Gym Counter Pickup' },
    ...(flags.phaseP2Enabled
      ? [{ k: 'SELLER_SELF_DELIVERY', label: 'Seller Delivery' }]
      : []),
    ...(flags.allowPlatformCourier
      ? [{ k: 'PLATFORM_COURIER', label: 'Courier' }]
      : []),
  ] as const;

  const paymentMethods = [
    ...(fulfilmentMode === 'GYM_PICKUP'
      ? [{ k: 'PAY_AT_COUNTER', label: 'Pay at Counter' }]
      : []),
    { k: 'COMPANY_UPI', label: 'Company UPI (QR)' },
    { k: 'COMPANY_BANK_TRANSFER', label: 'Bank Transfer' },
  ] as const;

  return (
    <View style={{ gap: 14 }}>
      {/* Back to Store bar */}
      <TouchableOpacity onPress={onBrowseStore} style={styles.backToStoreRow} activeOpacity={0.75}>
        <Text style={styles.backToStoreText}>← Back to Store</Text>
      </TouchableOpacity>

      {cart.items.map((item: any) => (
        <View key={item.id} style={styles.itemCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.itemSub}>
              SKU: {item.sku} · {item.sellerName}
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
      ))}

      <View style={styles.checkoutCard}>
        <Text style={styles.sectionTitle}>Fulfilment Method</Text>
        <View style={styles.chipGroup}>
          {fulfilmentModes.map((m) => {
            const active = fulfilmentMode === m.k;
            return (
              <TouchableOpacity
                key={m.k}
                onPress={() => onChangeFulfilmentMode(m.k as any)}
                style={[styles.modePill, active && styles.modePillActive]}
              >
                <Text style={[styles.modeText, active && styles.modeTextActive]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {fulfilmentMode !== 'GYM_PICKUP' ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            <TextInput
              value={addrLine1}
              onChangeText={onChangeAddrLine1}
              placeholder="Delivery street / flat / landmark"
              placeholderTextColor={SHOP_COLORS.inkMuted}
              style={styles.input}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={addrCity}
                onChangeText={onChangeAddrCity}
                placeholder="City"
                placeholderTextColor={SHOP_COLORS.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={addrPincode}
                onChangeText={onChangeAddrPincode}
                placeholder="PIN Code"
                keyboardType="number-pad"
                placeholderTextColor={SHOP_COLORS.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
          </View>
        ) : null}

        <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Payment Method</Text>
        <View style={styles.chipGroup}>
          {paymentMethods.map((pm) => {
            const active = paymentMethod === pm.k;
            return (
              <TouchableOpacity
                key={pm.k}
                onPress={() => onChangePaymentMethod(pm.k as any)}
                style={[styles.modePill, active && styles.modePillActive]}
              >
                <Text style={[styles.modeText, active && styles.modeTextActive]}>
                  {pm.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.coinsRow}>
          <View style={styles.coinsLabelRow}>
            <Award size={14} color={SHOP_COLORS.orange} strokeWidth={2.3} />
            <Text style={styles.coinsLabel}>
              Redeem GymCoins (Available: {loyaltyCoinBalance} · max 20%)
            </Text>
          </View>
          <TextInput
            value={redeemCoins}
            onChangeText={onChangeRedeemCoins}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={SHOP_COLORS.inkMuted}
            style={styles.input}
          />
        </View>

        {checkoutPreview ? (
          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLbl}>Subtotal</Text>
              <Text style={styles.summaryVal}>
                {formatInr(checkoutPreview.subtotalMinor)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLbl}>Streak / Loyalty Discount</Text>
              <Text style={[styles.summaryVal, { color: SHOP_COLORS.emerald }]}>
                -
                {formatInr(
                  (checkoutPreview.streakDiscountMinor || 0) +
                    (checkoutPreview.coinDiscountMinor || 0),
                )}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLbl}>Shipping</Text>
              <Text style={styles.summaryVal}>
                {checkoutPreview.shippingMinor === 0
                  ? 'FREE'
                  : formatInr(checkoutPreview.shippingMinor)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLbl}>Total Payable</Text>
              <Text style={styles.totalVal}>
                {formatInr(checkoutPreview.totalMinor)}
              </Text>
            </View>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={onPlaceOrder}
          style={styles.placeOrderPill}
          activeOpacity={0.88}
        >
          <Text style={styles.placeOrderText}>Place Order</Text>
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
  placeOrderPill: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  placeOrderText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});

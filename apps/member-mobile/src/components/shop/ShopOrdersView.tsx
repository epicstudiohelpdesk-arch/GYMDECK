/**
 * GymDeck Member Store — Orders, Counter Pickup OTP & Returns View
 */

import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Package, Smartphone, Truck } from 'lucide-react-native';
import { formatInr, SHOP_COLORS } from './shopTokens';

function formatPaymentMethodLabel(method?: string): string {
  switch (method) {
    case 'YOUPI_UPI':
      return 'YouPI Instant UPI';
    case 'COD':
      return 'Cash on Delivery';
    case 'PAY_AT_COUNTER':
      return 'Pay at Gym Counter';
    case 'COMPANY_UPI':
      return 'Company UPI (QR)';
    case 'COMPANY_BANK_TRANSFER':
      return 'Bank Transfer';
    default:
      return method || 'Online';
  }
}

function formatFulfilmentLabel(mode?: string): string {
  switch (mode) {
    case 'GYM_PICKUP':
      return 'Gym Pickup';
    case 'PLATFORM_COURIER':
      return 'Courier Delivery';
    case 'SELLER_SELF_DELIVERY':
      return 'Seller Delivery';
    default:
      return mode || 'Delivery';
  }
}

interface ShopOrdersViewProps {
  orders: any[];
  onOpenUtrModal: (ord: any) => void;
  onPayWithYoupi: (ord: any) => void;
  onTrackOrder: (ord: any) => void;
  onCancelOrder: (orderId: string) => void;
  onOpenReturnModal: (ord: any) => void;
  onOpenReviewModal: (ord: any) => void;
  onBrowseStore: () => void;
}

export const ShopOrdersView = React.memo(function ShopOrdersView({
  orders,
  onOpenUtrModal,
  onPayWithYoupi,
  onTrackOrder,
  onCancelOrder,
  onOpenReturnModal,
  onOpenReviewModal,
  onBrowseStore,
}: ShopOrdersViewProps) {
  if (!orders.length) {
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <Package size={28} color={SHOP_COLORS.orange} strokeWidth={1.9} />
        </View>
        <Text style={styles.emptyTitle}>No orders yet</Text>
        <Text style={styles.emptyText}>
          Your placed orders, 6-digit Pickup OTPs, and returns will appear here.
        </Text>
        <TouchableOpacity style={styles.browsePillBtn} onPress={onBrowseStore}>
          <Text style={styles.browsePillText}>Start Shopping</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      <TouchableOpacity onPress={onBrowseStore} style={styles.backToStoreRow} activeOpacity={0.75}>
        <Text style={styles.backToStoreText}>← Back to Store</Text>
      </TouchableOpacity>

      {orders.map((ord) => (
        <View key={ord.id} style={styles.orderCard}>
          <View style={styles.topRow}>
            <Text style={styles.orderNum}>{ord.orderNumber}</Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusText}>{ord.status}</Text>
            </View>
          </View>

          <Text style={styles.metaText}>
            {formatInr(ord.totalMinor)} · {formatFulfilmentLabel(ord.fulfilmentMode)} ·{' '}
            {formatPaymentMethodLabel(ord.paymentMethod)}
          </Text>

          {ord.items?.length ? (
            <Text style={styles.itemsLine} numberOfLines={2}>
              {ord.items.map((it: any) => `${it.titleSnapshot} × ${it.qty}`).join(', ')}
            </Text>
          ) : null}

          {ord.shipment && (ord.shipment.courierName || ord.shipment.awbNumber) ? (
            <View
              style={{
                marginTop: 8,
                padding: 10,
                borderRadius: 10,
                backgroundColor: '#F8FAFC',
                borderWidth: 1,
                borderColor: '#E2E8F0',
                gap: 3,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                Courier: {ord.shipment.courierName || ord.shipment.provider || 'Assigned Partner'}
              </Text>
              {ord.shipment.awbNumber ? (
                <Text style={{ fontSize: 11, color: '#475569' }}>
                  AWB: {ord.shipment.awbNumber} · Status: {ord.shipment.status}
                </Text>
              ) : null}
              {ord.shipment.estimatedDeliveryAt ? (
                <Text style={{ fontSize: 11, color: '#059669', fontWeight: '600' }}>
                  Est. Delivery: {new Date(ord.shipment.estimatedDeliveryAt).toLocaleDateString()}
                </Text>
              ) : null}
            </View>
          ) : null}

          {ord.pickupOtp && ord.fulfilmentMode === 'GYM_PICKUP' ? (
            <View style={styles.otpBox}>
              <Text style={styles.otpLabel}>COUNTER PICKUP OTP</Text>
              <Text style={styles.otpCode}>{ord.pickupOtp}</Text>
              <Text style={styles.otpHint}>Show this 6-digit OTP at your gym desk</Text>
            </View>
          ) : null}

          {ord.payment &&
          ord.paymentMethod === 'YOUPI_UPI' &&
          ord.status === 'PLACED' &&
          ord.payment.status !== 'APPROVED' ? (
            <TouchableOpacity
              onPress={() => onPayWithYoupi(ord)}
              style={styles.youpiPayBtn}
              activeOpacity={0.88}
            >
              <Smartphone size={15} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.primaryPillText}>Complete Payment via YouPI-PG</Text>
            </TouchableOpacity>
          ) : null}

          {ord.payment &&
          (ord.paymentMethod === 'COMPANY_UPI' || ord.paymentMethod === 'COMPANY_BANK_TRANSFER') &&
          (ord.payment.status === 'AWAITING_UTR' || ord.payment.status === 'REJECTED') ? (
            <TouchableOpacity
              onPress={() => onOpenUtrModal(ord)}
              style={styles.primaryPill}
            >
              <Text style={styles.primaryPillText}>
                {ord.payment.status === 'REJECTED'
                  ? 'Re-submit UTR'
                  : 'Submit Company UPI UTR'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {ord.fulfilmentMode !== 'GYM_PICKUP' || ord.shipment?.awbNumber ? (
            <TouchableOpacity
              onPress={() => onTrackOrder(ord)}
              style={styles.trackBtn}
              activeOpacity={0.85}
            >
              <Truck size={14} color={SHOP_COLORS.blueRoyal} strokeWidth={2.2} />
              <Text style={styles.trackBtnText}>Track Shipment Timeline</Text>
            </TouchableOpacity>
          ) : null}

          {['PLACED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'SELLER_ACCEPTED'].includes(ord.status) ? (
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Cancel Order', `Cancel ${ord.orderNumber}?`, [
                  { text: 'Keep Order', style: 'cancel' },
                  {
                    text: 'Cancel Order',
                    style: 'destructive',
                    onPress: () => onCancelOrder(ord.id),
                  },
                ])
              }
              style={styles.cancelBtn}
              accessibilityRole="button"
              accessibilityLabel={`Cancel order ${ord.orderNumber}`}
            >
              <Text style={styles.cancelBtnText}>Cancel Order</Text>
            </TouchableOpacity>
          ) : null}

          {['RETURN_WINDOW', 'DELIVERED', 'SETTLED'].includes(ord.status) ? (
            <View style={styles.actionRow}>
              {ord.status === 'RETURN_WINDOW' ? (
                <TouchableOpacity
                  onPress={() => onOpenReturnModal(ord)}
                  style={styles.outlineBtn}
                >
                  <Text style={styles.outlineText}>Request 7d Return</Text>
                </TouchableOpacity>
              ) : null}
              {ord.items?.[0] ? (
                <TouchableOpacity
                  onPress={() => onOpenReviewModal(ord)}
                  style={styles.outlineBtn}
                >
                  <Text style={styles.outlineText}>Rate Product</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      ))}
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
  orderCard: {
    backgroundColor: SHOP_COLORS.card,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderNum: {
    color: SHOP_COLORS.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  statusPill: {
    backgroundColor: SHOP_COLORS.emeraldBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    color: SHOP_COLORS.emerald,
    fontSize: 10.5,
    fontWeight: '800',
  },
  metaText: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  itemsLine: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  youpiPayBtn: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  trackBtn: {
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  trackBtnText: {
    color: SHOP_COLORS.blueRoyal,
    fontSize: 12.5,
    fontWeight: '800',
  },
  otpBox: {
    backgroundColor: SHOP_COLORS.emeraldBg,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  otpLabel: {
    color: SHOP_COLORS.emerald,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  otpCode: {
    color: SHOP_COLORS.ink,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 6,
    marginVertical: 4,
  },
  otpHint: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 11.5,
  },
  primaryPill: {
    backgroundColor: SHOP_COLORS.orange,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  cancelBtn: {
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  cancelBtnText: {
    color: '#DC2626',
    fontSize: 12.5,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  outlineBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
    backgroundColor: SHOP_COLORS.subtle,
  },
  outlineText: {
    color: SHOP_COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
});

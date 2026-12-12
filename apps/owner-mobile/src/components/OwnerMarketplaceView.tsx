/**
 * GymDeck Owner Mobile — Seller Marketplace Studio View
 *
 * Full-screen Owner Seller portal:
 *  - Seller Onboarding & KYC (PAN, Optional GSTIN, FSSAI, UPI/Bank Payouts)
 *  - Product Catalog & Supplement Compliance (SKUs, Batch/Expiry, Moderation Queue)
 *  - Marketplace Orders (Counter Cash Confirm, Accept, Pack, 6-Digit Pickup OTP Handover, Dispatch)
 *  - Payouts & 10% Commission Ledger (7-day return hold status)
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Wallet,
  X,
} from 'lucide-react-native';
import {
  MarketplaceProductDto,
  MarketplaceSellerDto,
  OwnerShopService,
  SellerOrderDto,
} from '../services/api/ownerShopService';

type SellerTab = 'orders' | 'catalog' | 'onboarding' | 'payouts';

function formatInr(minor: number | undefined | null): string {
  const n = Number(minor || 0) / 100;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const OwnerMarketplaceView: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const router = useRouter();
  const [tab, setTab] = useState<SellerTab>('orders');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [seller, setSeller] = useState<MarketplaceSellerDto | null>(null);
  const [products, setProducts] = useState<MarketplaceProductDto[]>([]);
  const [orders, setOrders] = useState<SellerOrderDto[]>([]);
  const [payoutData, setPayoutData] = useState<any>(null);

  // Onboarding form
  const [businessName, setBusinessName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [pan, setPan] = useState('');
  const [gstin, setGstin] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [payoutUpiVpa, setPayoutUpiVpa] = useState('');
  const [kycUrl, setKycUrl] = useState('https://vault.gymdeck.local/kyc-pan.pdf');

  // Product modal
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pCategory, setPCategory] = useState<
    'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'ACCESSORIES' | 'BEVERAGES'
  >('SUPPLEMENTS');
  const [pDesc, setPDesc] = useState('');
  const [pIngredients, setPIngredients] = useState('');
  const [pFssai, setPFssai] = useState('');
  const [pSku, setPSku] = useState('');
  const [pMrp, setPMrp] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pBatch, setPBatch] = useState('B2026');
  const [pExpiry, setPExpiry] = useState('2027-12-31');

  // Pickup OTP modal
  const [otpOrder, setOtpOrder] = useState<SellerOrderDto | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [saving, setSaving] = useState(false);

  const surface = isDark ? '#111827' : '#FFFFFF';
  const bg = isDark ? '#0B0F19' : '#F8FAFC';
  const border = isDark ? '#1E293B' : '#E2E8F0';
  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';

  const loadAll = useCallback(async () => {
    try {
      const sel = await OwnerShopService.getSeller();
      setSeller(sel);
      if (sel) {
        setBusinessName(sel.businessName);
        setDisplayName(sel.displayName);
        setGstin(sel.gstin || '');
        setFssaiNumber(sel.fssaiNumber || '');
      } else {
        setTab('onboarding');
      }
      const [prods, ords, pays] = await Promise.all([
        OwnerShopService.listProducts(),
        OwnerShopService.listOrders(),
        OwnerShopService.getPayoutSummary(),
      ]);
      setProducts(prods);
      setOrders(ords);
      setPayoutData(pays);
    } catch (err: any) {
      Alert.alert('Marketplace Error', err?.message || 'Unable to load Seller Marketplace data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSeller = async () => {
    setSaving(true);
    try {
      const saved = await OwnerShopService.applySeller({
        businessName,
        displayName,
        pan,
        gstin: gstin.trim() ? gstin.trim() : null,
        fssaiNumber: fssaiNumber.trim() ? fssaiNumber.trim() : null,
        payoutUpiVpa: payoutUpiVpa.trim() ? payoutUpiVpa.trim() : null,
      });
      setSeller(saved);
      Alert.alert('Saved', 'Seller business details saved securely.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Validation Error', err?.message || 'Could not save seller profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAttachKyc = async () => {
    if (!seller) return;
    setSaving(true);
    try {
      await OwnerShopService.addKycDoc({ docType: 'PAN', fileUrl: kycUrl });
      Alert.alert('KYC Attached', 'PAN document recorded.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to upload KYC document.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReview = async () => {
    setSaving(true);
    try {
      await OwnerShopService.submitSellerReview();
      Alert.alert('Submitted', 'Application sent to GymDeck Central Review Queue.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to submit for review.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProduct = async () => {
    setSaving(true);
    try {
      await OwnerShopService.createProduct({
        title: pTitle,
        brand: pBrand,
        category: pCategory,
        description: pDesc,
        ingredients: pIngredients || null,
        fssaiLicense: pFssai || null,
        supportsGymPickup: true,
        supportsSelfDelivery: true,
        variants: [
          {
            sku: pSku || `SKU-${Date.now().toString().slice(-5)}`,
            mrpMinor: Math.round(Number(pMrp || pPrice || '100') * 100),
            priceMinor: Math.round(Number(pPrice || '100') * 100),
            stockQty: Number(pStock || '10'),
            batchNumber: pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES' ? pBatch : null,
            expiryDate: pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES' ? pExpiry : null,
          },
        ],
      });
      setShowAddProduct(false);
      setPTitle('');
      setPBrand('');
      setPDesc('');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Listing Error', err?.message || 'Failed to create product.');
    } finally {
      setSaving(false);
    }
  };

  const runOrderAction = async (label: string, fn: () => Promise<unknown>) => {
    setSaving(true);
    try {
      await fn();
      Alert.alert('Updated', label);
      await loadAll();
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Could not update order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <View style={[styles.header, { backgroundColor: surface, borderBottomColor: border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={ink} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: ink }]}>Seller Marketplace Studio</Text>
          <Text style={[styles.subtitle, { color: muted }]}>
            {seller ? `${seller.displayName} · ${seller.status}` : 'Become a verified GymDeck seller'}
          </Text>
        </View>
      </View>

      <View style={[styles.tabBar, { backgroundColor: surface, borderBottomColor: border }]}>
        {(
          [
            { key: 'orders', label: 'Orders', icon: ShoppingBag },
            { key: 'catalog', label: 'Catalog', icon: Package },
            { key: 'onboarding', label: 'Seller KYC', icon: Store },
            { key: 'payouts', label: 'Payouts', icon: Wallet },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                styles.tabChip,
                active && { backgroundColor: '#EA580C' },
              ]}
            >
              <Icon size={14} color={active ? '#FFF' : muted} />
              <Text style={[styles.tabText, { color: active ? '#FFF' : muted }]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color="#EA580C" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAll();
              }}
            />
          }
        >
          {tab === 'onboarding' ? (
            <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
              <Text style={[styles.cardTitle, { color: ink }]}>Seller Registration & Payout Setup</Text>
              <Text style={[styles.hint, { color: muted }]}>
                GSTIN is optional. Add FSSAI if selling supplements. Buyers pay Company UPI/Bank or Counter, and GymDeck settles net 90% after the 7-day return hold.
              </Text>

              <Text style={[styles.label, { color: muted }]}>Business Legal Name *</Text>
              <TextInput
                value={businessName}
                onChangeText={setBusinessName}
                placeholder="e.g. Iron Core Nutrition Pvt Ltd"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>Shop Display Name *</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="e.g. Iron Core Pro Shop"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>PAN Number *</Text>
              <TextInput
                value={pan}
                onChangeText={setPan}
                autoCapitalize="characters"
                placeholder="ABCDE1234F"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>GSTIN (Optional)</Text>
              <TextInput
                value={gstin}
                onChangeText={setGstin}
                autoCapitalize="characters"
                placeholder="Leave blank if unregistered"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>FSSAI License (14 digits for Supplements)</Text>
              <TextInput
                value={fssaiNumber}
                onChangeText={setFssaiNumber}
                keyboardType="number-pad"
                placeholder="10020030040050"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <Text style={[styles.label, { color: muted }]}>Payout UPI VPA *</Text>
              <TextInput
                value={payoutUpiVpa}
                onChangeText={setPayoutUpiVpa}
                autoCapitalize="none"
                placeholder="seller@okicici"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />

              <TouchableOpacity
                onPress={handleSaveSeller}
                disabled={saving}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save Seller Details'}</Text>
              </TouchableOpacity>

              {seller ? (
                <View style={styles.kycSection}>
                  <Text style={[styles.label, { color: ink }]}>
                    KYC Documents ({seller.kycDocuments.length})
                  </Text>
                  <TextInput
                    value={kycUrl}
                    onChangeText={setKycUrl}
                    placeholder="Document URL"
                    placeholderTextColor={muted}
                    style={[styles.input, { color: ink, borderColor: border }]}
                  />
                  <View style={styles.rowBtns}>
                    <TouchableOpacity onPress={handleAttachKyc} style={styles.secondaryBtn}>
                      <FileText size={14} color="#0F172A" />
                      <Text style={styles.secondaryBtnText}>Attach PAN Doc</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleSubmitReview} style={styles.darkBtn}>
                      <ShieldCheck size={14} color="#FFF" />
                      <Text style={styles.darkBtnText}>Submit For Review</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {tab === 'catalog' ? (
            <View style={{ gap: 12 }}>
              <TouchableOpacity onPress={() => setShowAddProduct(true)} style={styles.primaryBtn}>
                <Plus size={16} color="#FFF" />
                <Text style={styles.primaryBtnText}>Add Marketplace Product</Text>
              </TouchableOpacity>

              {products.map((prod) => (
                <View
                  key={prod.id}
                  style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                >
                  <View style={styles.cardHeader}>
                    <Text style={[styles.cardTitle, { color: ink }]}>{prod.title}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{prod.status}</Text>
                    </View>
                  </View>
                  <Text style={[styles.hint, { color: muted }]}>
                    {prod.brand} · {prod.category} · {prod.variants.length} SKU(s)
                  </Text>
                  {prod.variants[0] ? (
                    <Text style={[styles.priceText, { color: ink }]}>
                      {formatInr(prod.variants[0].priceMinor)} (Stock: {prod.variants[0].availableQty})
                    </Text>
                  ) : null}
                  {prod.status === 'DRAFT' || prod.status === 'REJECTED' ? (
                    <TouchableOpacity
                      onPress={() =>
                        runOrderAction('Submitted for Central moderation', () =>
                          OwnerShopService.submitProductForModeration(prod.id)
                        )
                      }
                      style={[styles.darkBtn, { marginTop: 10 }]}
                    >
                      <Text style={styles.darkBtnText}>Submit For Approval</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {tab === 'orders' ? (
            <View style={{ gap: 12 }}>
              {orders.length === 0 ? (
                <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                  <Text style={[styles.hint, { color: muted }]}>No marketplace orders yet.</Text>
                </View>
              ) : (
                orders.map((ord) => (
                  <View
                    key={ord.id}
                    style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={[styles.cardTitle, { color: ink }]}>{ord.orderNumber}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{ord.status}</Text>
                      </View>
                    </View>
                    <Text style={[styles.hint, { color: muted }]}>
                      {ord.buyerName} · {ord.fulfilmentMode} · {ord.paymentMethod}
                    </Text>
                    <Text style={[styles.priceText, { color: ink }]}>
                      Total: {formatInr(ord.totalMinor)} (Net Payable: {formatInr(ord.netSellerPayableMinor)})
                    </Text>

                    <View style={styles.rowBtns}>
                      {ord.status === 'PLACED' && ord.paymentMethod === 'PAY_AT_COUNTER' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runOrderAction('Counter payment confirmed', () =>
                              OwnerShopService.confirmCounterPayment(ord.id)
                            )
                          }
                          style={styles.primaryBtnSmall}
                        >
                          <Text style={styles.primaryBtnText}>Confirm Counter Cash</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'PAID' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runOrderAction('Order accepted', () => OwnerShopService.acceptOrder(ord.id))
                          }
                          style={styles.darkBtn}
                        >
                          <Text style={styles.darkBtnText}>Accept Order</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'SELLER_ACCEPTED' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runOrderAction('Marked packed', () => OwnerShopService.packOrder(ord.id))
                          }
                          style={styles.darkBtn}
                        >
                          <Text style={styles.darkBtnText}>Mark Packed</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'PACKED' && ord.fulfilmentMode === 'GYM_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runOrderAction('Pickup OTP generated for member', () =>
                              OwnerShopService.markReadyPickup(ord.id)
                            )
                          }
                          style={styles.primaryBtnSmall}
                        >
                          <Text style={styles.primaryBtnText}>Ready For Pickup</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'READY_FOR_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() => {
                            setOtpInput('');
                            setOtpOrder(ord);
                          }}
                          style={styles.primaryBtnSmall}
                        >
                          <CheckCircle2 size={14} color="#FFF" />
                          <Text style={styles.primaryBtnText}>Verify 6-Digit OTP</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'PACKED' && ord.fulfilmentMode !== 'GYM_PICKUP' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runOrderAction('Order dispatched', () =>
                              OwnerShopService.dispatchOrder(ord.id, {
                                provider:
                                  ord.fulfilmentMode === 'PLATFORM_COURIER'
                                    ? 'SHIPROCKET'
                                    : 'SELLER_OWN',
                              })
                            )
                          }
                          style={styles.primaryBtnSmall}
                        >
                          <Truck size={14} color="#FFF" />
                          <Text style={styles.primaryBtnText}>Dispatch Shipment</Text>
                        </TouchableOpacity>
                      ) : null}

                      {ord.status === 'SHIPPED' && ord.fulfilmentMode === 'SELLER_SELF_DELIVERY' ? (
                        <TouchableOpacity
                          onPress={() =>
                            runOrderAction('Marked delivered (7-day return hold active)', () =>
                              OwnerShopService.markSelfDelivered(ord.id)
                            )
                          }
                          style={styles.darkBtn}
                        >
                          <Text style={styles.darkBtnText}>Confirm Self-Delivery</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {tab === 'payouts' && payoutData ? (
            <View style={{ gap: 12 }}>
              <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <Text style={[styles.cardTitle, { color: ink }]}>Seller Settlement Summary (10% Platform Fee)</Text>
                <Text style={[styles.hint, { color: muted }]}>
                  In 7-Day Hold: {formatInr(payoutData.totals.inHoldMinor)} · Eligible:{' '}
                  {formatInr(payoutData.totals.eligibleMinor)} · Settled:{' '}
                  {formatInr(payoutData.totals.settledMinor)}
                </Text>
              </View>
              {(payoutData.payouts || []).map((po: any) => (
                <View
                  key={po.id}
                  style={[styles.card, { backgroundColor: surface, borderColor: border }]}
                >
                  <Text style={[styles.cardTitle, { color: ink }]}>
                    {formatInr(po.netPayableMinor)} · {po.status}
                  </Text>
                  <Text style={[styles.hint, { color: muted }]}>
                    Gross: {formatInr(po.grossMinor)} · Commission: {formatInr(po.commissionMinor)}
                    {po.settlementUtr ? ` · UTR: ${po.settlementUtr}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Add Product Modal */}
      <Modal visible={showAddProduct} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>New Shop Product</Text>
              <TouchableOpacity onPress={() => setShowAddProduct(false)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              <TextInput
                value={pTitle}
                onChangeText={setPTitle}
                placeholder="Product Title (e.g. Whey Isolate 1kg)"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />
              <TextInput
                value={pBrand}
                onChangeText={setPBrand}
                placeholder="Brand"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />
              <View style={styles.rowBtns}>
                {(['SUPPLEMENTS', 'APPAREL', 'EQUIPMENT', 'ACCESSORIES'] as const).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setPCategory(cat)}
                    style={[
                      styles.secondaryBtn,
                      pCategory === cat && { backgroundColor: '#EA580C' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.secondaryBtnText,
                        pCategory === cat && { color: '#FFF' },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={pDesc}
                onChangeText={setPDesc}
                placeholder="Description"
                placeholderTextColor={muted}
                style={[styles.input, { color: ink, borderColor: border }]}
              />
              {(pCategory === 'SUPPLEMENTS' || pCategory === 'BEVERAGES') && (
                <>
                  <TextInput
                    value={pFssai}
                    onChangeText={setPFssai}
                    placeholder="14-Digit FSSAI License *"
                    placeholderTextColor={muted}
                    style={[styles.input, { color: ink, borderColor: border }]}
                  />
                  <TextInput
                    value={pIngredients}
                    onChangeText={setPIngredients}
                    placeholder="Ingredients *"
                    placeholderTextColor={muted}
                    style={[styles.input, { color: ink, borderColor: border }]}
                  />
                  <View style={styles.rowBtns}>
                    <TextInput
                      value={pBatch}
                      onChangeText={setPBatch}
                      placeholder="Batch #"
                      placeholderTextColor={muted}
                      style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                    />
                    <TextInput
                      value={pExpiry}
                      onChangeText={setPExpiry}
                      placeholder="Expiry YYYY-MM-DD"
                      placeholderTextColor={muted}
                      style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                    />
                  </View>
                </>
              )}
              <View style={styles.rowBtns}>
                <TextInput
                  value={pSku}
                  onChangeText={setPSku}
                  placeholder="SKU Code"
                  placeholderTextColor={muted}
                  style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                />
                <TextInput
                  value={pStock}
                  onChangeText={setPStock}
                  keyboardType="number-pad"
                  placeholder="Stock"
                  placeholderTextColor={muted}
                  style={[styles.input, { width: 80, color: ink, borderColor: border }]}
                />
              </View>
              <View style={styles.rowBtns}>
                <TextInput
                  value={pMrp}
                  onChangeText={setPMrp}
                  keyboardType="numeric"
                  placeholder="MRP ₹"
                  placeholderTextColor={muted}
                  style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                />
                <TextInput
                  value={pPrice}
                  onChangeText={setPPrice}
                  keyboardType="numeric"
                  placeholder="Selling Price ₹"
                  placeholderTextColor={muted}
                  style={[styles.input, { flex: 1, color: ink, borderColor: border }]}
                />
              </View>
            </ScrollView>
            <TouchableOpacity onPress={handleCreateProduct} disabled={saving} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{saving ? 'Creating...' : 'Save Product Draft'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Verify Pickup OTP Modal */}
      <Modal visible={Boolean(otpOrder)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: surface }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: ink }]}>
                Handover {otpOrder?.orderNumber}
              </Text>
              <TouchableOpacity onPress={() => setOtpOrder(null)}>
                <X size={20} color={ink} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.hint, { color: muted }]}>
              Ask the member for their 6-digit Pickup OTP shown on their Order Details screen.
            </Text>
            <TextInput
              value={otpInput}
              onChangeText={setOtpInput}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="6-Digit OTP"
              placeholderTextColor={muted}
              style={[styles.input, { color: ink, borderColor: border, fontSize: 20, textAlign: 'center' }]}
            />
            <TouchableOpacity
              onPress={() => {
                if (!otpOrder) return;
                runOrderAction('Handover complete! 7-day return window started.', () =>
                  OwnerShopService.verifyPickupOtp(otpOrder.id, otpInput)
                ).then(() => setOtpOrder(null));
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Verify & Hand Over Order</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  backBtn: { padding: 6 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 2 },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  centerLoader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  hint: { fontSize: 12, lineHeight: 17 },
  priceText: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  label: { fontSize: 11, fontWeight: '700', marginTop: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginTop: 4,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EA580C',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 10,
  },
  primaryBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EA580C',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  secondaryBtnText: { color: '#0F172A', fontWeight: '700', fontSize: 12 },
  darkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  darkBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  rowBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  kycSection: { marginTop: 14, gap: 6 },
  statusPill: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: { color: '#EA580C', fontSize: 10, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 10,
  },
});

/**
 * GymDeck Logistics Gateway (GLG) — Automated Unit & Adapter Integration Tests
 */

import assert from 'node:assert/strict';
import {
  MockShiprocketProvider,
  calculateShippingCostBreakdown,
  calculateVolumetricWeightGrams,
  canTransitionShipmentStatus,
  getLogisticsProvider,
  mapShiprocketStatusToNormalized,
  selectBestCourier,
} from '../services/logistics';

async function run(): Promise<void> {
  console.log('🧪 Running GymDeck Logistics Gateway Tests...');

  // 1. Volumetric weight
  assert.equal(calculateVolumetricWeightGrams(30, 20, 10, 5000), 1200);
  assert.equal(calculateVolumetricWeightGrams(0, 20, 10, 5000), 0);

  // 2. Courier selection strategies
  const options = [
    {
      courierId: 'C1',
      courierName: 'Slow Cheap',
      rateMinor: 4000,
      freightChargeMinor: 4000,
      codChargeMinor: 0,
      estimatedDays: 6,
      etd: null,
      rating: 3.8,
      isCodAvailable: true,
      isSurface: true,
      isAir: false,
    },
    {
      courierId: 'C2',
      courierName: 'Balanced Fast',
      rateMinor: 4400,
      freightChargeMinor: 4400,
      codChargeMinor: 0,
      estimatedDays: 2,
      etd: null,
      rating: 4.8,
      isCodAvailable: true,
      isSurface: false,
      isAir: true,
    },
    {
      courierId: 'C3',
      courierName: 'Express Premium',
      rateMinor: 9500,
      freightChargeMinor: 9500,
      codChargeMinor: 0,
      estimatedDays: 1,
      etd: null,
      rating: 4.9,
      isCodAvailable: true,
      isSurface: false,
      isAir: true,
    },
  ];
  assert.equal(selectBestCourier(options, 'LOWEST_COST')?.courierId, 'C1');
  assert.equal(selectBestCourier(options, 'FASTEST')?.courierId, 'C3');
  assert.equal(selectBestCourier(options, 'BALANCED')?.courierId, 'C2');
  assert.equal(selectBestCourier(options, 'MANUAL', 'C1')?.courierId, 'C1');

  // 3. Minor-unit shipping cost & subsidy breakdown
  const subsidized = calculateShippingCostBreakdown({
    actualCourierCostMinor: 5500,
    orderSubtotalMinor: 100000,
    isCod: true,
    policy: {
      model: 'SUBSIDIZED',
      flatRateMinor: 4000,
      freeShippingThresholdMinor: 149900,
      maxPlatformSubsidyMinor: 1500,
      sellerShareBps: 0,
      codFeeMinor: 2000,
    },
  });
  assert.equal(subsidized.customerShippingChargeMinor, 4000);
  assert.equal(subsidized.platformSubsidyMinor, 1500);
  assert.equal(subsidized.codFeeMinor, 2000);

  const freeAboveThreshold = calculateShippingCostBreakdown({
    actualCourierCostMinor: 6000,
    orderSubtotalMinor: 200000,
    isCod: false,
    policy: {
      model: 'CONDITIONAL_FREE',
      flatRateMinor: 4900,
      freeShippingThresholdMinor: 149900,
      maxPlatformSubsidyMinor: 0,
      sellerShareBps: 0,
      codFeeMinor: 2000,
    },
  });
  assert.equal(freeAboveThreshold.customerShippingChargeMinor, 0);
  assert.equal(freeAboveThreshold.platformSubsidyMinor, 6000);

  // 4. Status normalization & monotonic state-transition guard
  assert.equal(mapShiprocketStatusToNormalized('In Transit'), 'IN_TRANSIT');
  assert.equal(mapShiprocketStatusToNormalized('Delivered'), 'DELIVERED');
  assert.equal(mapShiprocketStatusToNormalized('RTO Initiated'), 'RTO_INITIATED');
  assert.equal(mapShiprocketStatusToNormalized('Undelivered'), 'NDR_PENDING');
  assert.equal(mapShiprocketStatusToNormalized('UNRECOGNIZED_STATUS_XYZ'), 'EXCEPTION');

  assert.equal(canTransitionShipmentStatus('IN_TRANSIT', 'DELIVERED'), true);
  assert.equal(canTransitionShipmentStatus('DELIVERED', 'IN_TRANSIT'), false);
  assert.equal(canTransitionShipmentStatus('CANCELLED', 'PICKED_UP'), false);
  assert.equal(canTransitionShipmentStatus('DELIVERED', 'RETURN_REQUESTED'), true);
  assert.equal(canTransitionShipmentStatus('NDR_PENDING', 'OUT_FOR_DELIVERY'), true);

  // 5. Provider registry & MockShiprocketProvider full lifecycle
  const srProvider = getLogisticsProvider('SHIPROCKET');
  assert.equal(srProvider.key, 'SHIPROCKET');

  const mock = new MockShiprocketProvider();
  const auth = await mock.authenticate();
  assert.equal(auth.authenticated, true);

  const pickups = await mock.listPickupLocations();
  assert.ok(pickups.length >= 1);

  const svc = await mock.checkServiceability({
    pickupPincode: '700001',
    deliveryPincode: '110001',
    weightGrams: 1000,
    isCod: true,
  });
  assert.equal(svc.serviceable, true);
  assert.ok(svc.couriers.length >= 2);

  const created = await mock.createShipment({
    shipmentNumber: 'GD-SHP-TEST-001',
    orderNumber: 'GD-ORD-TEST-001',
    orderDateIso: '2026-12-16',
    pickupLocationCode: 'Primary',
    pickupPincode: '700001',
    buyerName: 'Test Member',
    buyerPhone: '9876543210',
    shippingAddressLine1: '123 Park Street',
    shippingCity: 'Kolkata',
    shippingState: 'West Bengal',
    shippingPincode: '700016',
    paymentMode: 'COD',
    subtotalMinor: 150000,
    codAmountMinor: 150000,
    weightGrams: 1000,
    lengthCm: 20,
    breadthCm: 15,
    heightCm: 10,
    items: [{ name: 'Whey Isolate', sku: 'GD-WHEY-1', units: 1, sellingPriceMinor: 150000 }],
  });
  assert.equal(created.isMock, true);
  assert.ok(created.providerShipmentId.startsWith('MOCK-SHP-'));

  const assigned = await mock.assignCourier(created.providerShipmentId);
  assert.ok(assigned.awbNumber.startsWith('MOCKAWB'));

  const label = await mock.generateLabel(created.providerShipmentId);
  assert.ok(label.labelUrl.includes(created.providerShipmentId));

  const pickup = await mock.schedulePickup(created.providerShipmentId);
  assert.ok(pickup.pickupTokenNumber);

  const tracked = await mock.trackShipment(assigned.awbNumber);
  assert.equal(tracked.events.length, 2);

  // 6. Webhook payload normalization
  const normalizedHook = srProvider.normalizeWebhook({
    awb: assigned.awbNumber,
    current_status: 'Out For Delivery',
    current_status_id: 17,
    location: 'Kolkata South Hub',
    current_timestamp: '2026-12-16T10:00:00Z',
  });
  assert.equal(normalizedHook.normalizedStatus, 'OUT_FOR_DELIVERY');
  assert.equal(normalizedHook.awbNumber, assigned.awbNumber);

  console.log('✅ All GymDeck Logistics Gateway tests passed!');
}

run().catch((err) => {
  console.error('❌ Logistics Gateway test failed:', err);
  process.exit(1);
});

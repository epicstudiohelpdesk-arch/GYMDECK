import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPromoCarouselSlides,
  buildProTrainingDealsData,
  computeProductDiscountPct,
} from '../src/components/shop/shopPromoData.ts';

const SAMPLE_PRODUCTS = [
  {
    id: 'p1',
    title: 'Creatine',
    slug: 'creatine',
    brand: 'Wellcore',
    category: 'SUPPLEMENTS',
    description: 'Pure creatine monohydrate',
    ingredients: 'Creatine',
    fssaiLicense: '10020030040050',
    imagesJson: ['/v1/media/marketplace/public/img1'],
    sellerId: 's1',
    sellerName: 'Oxyzone Fitness',
    sellerVerifiedBadge: true,
    isOwnGym: true,
    supportsGymPickup: true,
    supportsSelfDelivery: false,
    supportsPlatformCourier: false,
    inStock: true,
    startingPriceMinor: 10000,
    startingMrpMinor: 10000,
    avgRating: 0,
    reviewCount: 0,
    variants: [],
    isSponsored: false,
    badgeLabel: null,
  },
  {
    id: 'p2',
    title: 'Training Grips',
    slug: 'training-grips',
    brand: 'IronGrip',
    category: 'EQUIPMENT',
    description: 'Padded lifting straps',
    ingredients: null,
    fssaiLicense: null,
    imagesJson: [],
    sellerId: 's2',
    sellerName: 'Gear Hub',
    sellerVerifiedBadge: true,
    isOwnGym: false,
    supportsGymPickup: false,
    supportsSelfDelivery: true,
    supportsPlatformCourier: true,
    inStock: true,
    startingPriceMinor: 49900,
    startingMrpMinor: 79900,
    avgRating: 4.6,
    reviewCount: 12,
    variants: [],
    isSponsored: false,
    badgeLabel: null,
  },
];

test('buildProTrainingDealsData uses strictly real prices, discounts, and counts with zero fake data', () => {
  const emptyDeals = buildProTrainingDealsData([], []);
  assert.equal(emptyDeals.featuredProduct, null);
  assert.equal(emptyDeals.featuredDiscountPct, 0);
  assert.equal(emptyDeals.pickupReadyCount, 0);
  assert.equal(emptyDeals.verifiedSellerCount, 0);
  for (const tile of emptyDeals.categoryTiles) {
    assert.equal(tile.count, 0);
    assert.equal(tile.maxDiscountPct, 0);
    assert.equal(tile.minPriceMinor, null);
  }

  const singleNoDiscountDeals = buildProTrainingDealsData([SAMPLE_PRODUCTS[0]], []);
  assert.equal(singleNoDiscountDeals.featuredProduct?.title, 'Creatine');
  assert.equal(singleNoDiscountDeals.featuredDiscountPct, 0);
  assert.equal(singleNoDiscountDeals.pickupReadyCount, 1);
  assert.equal(singleNoDiscountDeals.verifiedSellerCount, 1);
  const suppTile = singleNoDiscountDeals.categoryTiles.find((t) => t.key === 'SUPPLEMENTS');
  assert.equal(suppTile?.count, 1);
  assert.equal(suppTile?.maxDiscountPct, 0);
  assert.equal(suppTile?.minPriceMinor, 10000);

  const mixedDeals = buildProTrainingDealsData(SAMPLE_PRODUCTS, []);
  // Discounted item p2 ranks first as featured deal
  assert.equal(mixedDeals.featuredProduct?.id, 'p2');
  assert.equal(mixedDeals.featuredDiscountPct, computeProductDiscountPct(SAMPLE_PRODUCTS[1]));
  assert.equal(mixedDeals.verifiedSellerCount, 2);
});

test('buildPromoCarouselSlides produces 4 live-data slides starting with Clean Nutrition & Essentials', () => {
  const slides = buildPromoCarouselSlides({
    catalog: SAMPLE_PRODUCTS,
    loyaltyCoinBalance: 25,
    cartItemCount: 1,
  });
  assert.equal(slides.length, 4);
  assert.equal(slides[0].id, 'clean-nutrition');
  assert.match(slides[0].headline, /Clean Nutrition/);
  assert.match(slides[0].subline, /1 FSSAI & batch-checked listing/);
  assert.match(slides[1].subline, /1 item ready with Counter OTP/);
  assert.match(slides[2].subline, /25 GymCoins ready/);
  assert.equal(slides[2].action.type, 'CART');
  assert.match(slides[3].subline, /1 training essential live in store/);
});

test('ShopBrowseView contains zero fake hardcoded pricing, ratings, or promotional claims', () => {
  const src = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/components/shop/ShopBrowseView.tsx'),
    'utf8'
  );
  assert.doesNotMatch(src, /₹2,999/);
  assert.doesNotMatch(src, /₹2,199/);
  assert.doesNotMatch(src, /Whey Isolate Gold/);
  assert.doesNotMatch(src, /Get 20% OFF/);
  assert.doesNotMatch(src, /Up to 40% Off/);
  assert.doesNotMatch(src, /'4\.8'/);
  assert.doesNotMatch(src, /reviewCount \|\| 18/);
});

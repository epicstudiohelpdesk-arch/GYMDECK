import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutocompletePhrases,
  matchCatalogSuggestions,
  splitHighlightSegments,
  toSuggestionItem,
} from '../src/components/shop/shopSearchUtils.ts';

const SAMPLE_CATALOG = [
  {
    id: 'prod-creatine',
    title: 'Creatine Monohydrate',
    slug: 'creatine-monohydrate',
    brand: 'Wellcore',
    category: 'SUPPLEMENTS',
    description: 'Micronized creatine monohydrate for strength and power output.',
    ingredients: '100% Pure Creatine Monohydrate',
    fssaiLicense: '10020030040050',
    imagesJson: ['/v1/media/marketplace/public/creatine'],
    sellerId: 'seller-1',
    sellerName: 'Oxyzone Fitness',
    sellerVerifiedBadge: true,
    isOwnGym: true,
    supportsGymPickup: true,
    supportsSelfDelivery: false,
    supportsPlatformCourier: false,
    inStock: true,
    startingPriceMinor: 89900,
    startingMrpMinor: 119900,
    avgRating: 4.9,
    reviewCount: 42,
    variants: [
      {
        id: 'var-cre-unflav',
        sku: 'WC-CRE-250G',
        flavour: 'Unflavoured',
        sizeLabel: '250 g',
        mrpMinor: 119900,
        priceMinor: 89900,
        gstRateBps: 1800,
        availableQty: 15,
        batchNumber: 'B01',
        expiryDate: '2027-12-31',
      },
      {
        id: 'var-cre-fruit',
        sku: 'WC-CRE-500G-FP',
        flavour: 'Fruit Punch',
        sizeLabel: '500 g',
        mrpMinor: 199900,
        priceMinor: 149900,
        gstRateBps: 1800,
        availableQty: 8,
        batchNumber: 'B02',
        expiryDate: '2027-12-31',
      },
    ],
    isSponsored: false,
    badgeLabel: null,
  },
  {
    id: 'prod-whey',
    title: 'Gold Whey Isolate',
    slug: 'gold-whey-isolate',
    brand: 'Optimum',
    category: 'SUPPLEMENTS',
    description: 'Fast absorbing whey protein isolate.',
    ingredients: 'Whey Protein Isolate, Cocoa',
    fssaiLicense: '10020030040051',
    imagesJson: [],
    sellerId: 'seller-2',
    sellerName: 'Apex Nutrition',
    sellerVerifiedBadge: true,
    isOwnGym: false,
    supportsGymPickup: false,
    supportsSelfDelivery: true,
    supportsPlatformCourier: true,
    inStock: true,
    startingPriceMinor: 249900,
    startingMrpMinor: 299900,
    avgRating: 4.7,
    reviewCount: 19,
    variants: [
      {
        id: 'var-whey-choc',
        sku: 'ON-WHEY-1KG',
        flavour: 'Chocolate',
        sizeLabel: '1 kg',
        mrpMinor: 299900,
        priceMinor: 249900,
        gstRateBps: 1800,
        availableQty: 10,
        batchNumber: 'W10',
        expiryDate: '2027-10-15',
      },
    ],
    isSponsored: false,
    badgeLabel: null,
  },
];

test('matchCatalogSuggestions surfaces live DB products on empty and typed queries', () => {
  const emptyAll = matchCatalogSuggestions(SAMPLE_CATALOG, '', false);
  assert.equal(emptyAll.items.length, 2);
  assert.equal(emptyAll.matchMode, 'EXACT');

  const emptyOwnGym = matchCatalogSuggestions(SAMPLE_CATALOG, '', true);
  assert.equal(emptyOwnGym.items.length, 1);
  assert.equal(emptyOwnGym.items[0].id, 'prod-creatine');

  const byPrefix = matchCatalogSuggestions(SAMPLE_CATALOG, 'cre', false);
  assert.equal(byPrefix.matchMode, 'EXACT');
  assert.equal(byPrefix.items[0].title, 'Creatine Monohydrate');

  const byCompactSize = matchCatalogSuggestions(SAMPLE_CATALOG, '1kg', false);
  assert.equal(byCompactSize.items.length, 1);
  assert.equal(byCompactSize.items[0].id, 'prod-whey');

  const bySku = matchCatalogSuggestions(SAMPLE_CATALOG, 'wc-cre-500g-fp', false);
  assert.equal(bySku.items.length, 1);
  assert.equal(bySku.items[0].defaultVariantId, 'var-cre-fruit');
  assert.equal(bySku.items[0].startingPriceMinor, 149900);
});

test('matchCatalogSuggestions picks query-matched variant and handles typos via fuzzy fallback', () => {
  const byFlavour = matchCatalogSuggestions(SAMPLE_CATALOG, 'fruit punch', false);
  assert.equal(byFlavour.matchMode, 'EXACT');
  assert.equal(byFlavour.items[0].defaultVariantId, 'var-cre-fruit');
  assert.equal(byFlavour.items[0].packLabel, '500 g · Fruit Punch');

  const fuzzyTypo = matchCatalogSuggestions(SAMPLE_CATALOG, 'creten', false);
  assert.equal(fuzzyTypo.matchMode, 'FUZZY');
  assert.equal(fuzzyTypo.items[0].id, 'prod-creatine');

  const unrelated = matchCatalogSuggestions(SAMPLE_CATALOG, 'laptop', false);
  assert.equal(unrelated.items.length, 0);
});

test('splitHighlightSegments marks matching tokens without losing original casing', () => {
  const segments = splitHighlightSegments('Wellcore Creatine Monohydrate', 'cre well');
  const highlighted = segments.filter((s) => s.highlighted).map((s) => s.text);
  assert.deepEqual(highlighted, ['Well', 'Cre']);
  assert.equal(segments.map((s) => s.text).join(''), 'Wellcore Creatine Monohydrate');
});

test('buildAutocompletePhrases deduplicates and excludes identical active query', () => {
  const items = SAMPLE_CATALOG.map((p) => toSuggestionItem(p));
  const phrases = buildAutocompletePhrases('Wellcore', items, ['wellcore', 'Creatine Monohydrate']);
  assert.ok(!phrases.some((p) => p.toLowerCase() === 'wellcore'));
  assert.ok(phrases.includes('Creatine Monohydrate'));
  assert.ok(phrases.includes('Wellcore Creatine Monohydrate'));
});

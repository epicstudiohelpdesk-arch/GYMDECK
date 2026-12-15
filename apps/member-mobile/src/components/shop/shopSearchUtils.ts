/**
 * Pure Search, Fuzzy Ranking & Token-Highlight Utilities for Member Storefront
 *
 * Intentionally free of React Native runtime imports so the logic can be
 * shared cleanly across UI components and Node unit tests.
 */

import type {
  ShopProductDto,
  ShopSuggestionProductDto,
} from '../../services/api/memberShopService';

export const CATEGORY_LABELS_MAP: Record<string, string> = {
  ALL: 'All',
  SUPPLEMENTS: 'Protein',
  APPAREL: 'Apparel',
  EQUIPMENT: 'Equipment',
  BEVERAGES: 'Drinks',
  ACCESSORIES: 'Gear',
};

export const CATEGORY_SYNONYMS_UI: Record<string, string[]> = {
  SUPPLEMENTS: [
    'protein',
    'whey',
    'creatine',
    'supplement',
    'supplements',
    'nutrition',
    'preworkout',
    'bcaa',
    'amino',
    'isolate',
  ],
  BEVERAGES: [
    'drinks',
    'drink',
    'beverage',
    'beverages',
    'hydration',
    'shake',
    'shakes',
    'electrolyte',
    'water',
    'energy',
  ],
  ACCESSORIES: [
    'gear',
    'accessory',
    'accessories',
    'shaker',
    'bottle',
    'belt',
    'straps',
    'gloves',
    'bag',
    'towel',
  ],
  APPAREL: [
    'apparel',
    'clothing',
    'shirt',
    'tshirt',
    't-shirt',
    'tee',
    'tees',
    'shorts',
    'hoodie',
    'jogger',
    'wear',
  ],
  EQUIPMENT: [
    'equipment',
    'dumbbell',
    'barbell',
    'kettlebell',
    'mat',
    'band',
    'bands',
    'weights',
  ],
};

export function normalizeCompactText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1]! + 1, prev[j]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        curr[j] = Math.min(curr[j]!, (prev[j - 2] ?? m + n) + 1);
      }
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n]!;
}

function consonantSkeleton(word: string): string {
  if (!word) return '';
  const first = word[0]!;
  const rest = word.slice(1).replace(/[aeiouy]/g, '');
  return (first + rest).replace(/(.)\1+/g, '$1');
}

function tokenSimilarity(token: string, candidateWord: string): number {
  const t = normalizeCompactText(token);
  const w = normalizeCompactText(candidateWord);
  if (!t || !w) return 0;
  if (w === t) return 1;
  if (w.startsWith(t)) return 0.92;
  if (w.includes(t) && t.length >= 2) return 0.82;
  if (t.length < 3 || w.length < 3) return 0;

  const maxLen = Math.max(t.length, w.length);
  const dist = editDistance(t, w);
  const maxAllowedDist = t.length <= 5 ? 1 : 2;
  const editSim = dist <= maxAllowedDist ? 1 - dist / maxLen : 0;

  let skeletonSim = 0;
  if (t.length >= 4 && w.length >= 4 && t[0] === w[0] && dist <= Math.ceil(maxLen * 0.45)) {
    const skT = consonantSkeleton(t);
    const skW = consonantSkeleton(w);
    if (skT.length >= 3 && skT === skW) {
      skeletonSim = 0.74;
    } else if (skT.length >= 3 && skW.length >= 3 && editDistance(skT, skW) <= 1 && dist <= 3) {
      skeletonSim = 0.64;
    }
  }

  const best = Math.max(editSim, skeletonSim);
  return best >= 0.56 ? best : 0;
}

export function toSuggestionItem(
  p: ShopProductDto,
  rawQuery?: string
): ShopSuggestionProductDto {
  const variants = p.variants || [];
  const tokens = (rawQuery || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  let pickedVar = variants.find((v) => v.availableQty > 0) || variants[0];
  let variantMatched = false;

  if (tokens.length > 0 && variants.length > 1) {
    let bestVarScore = 0;
    for (const v of variants) {
      const vText = `${v.flavour || ''} ${v.sizeLabel || ''} ${v.sku || ''}`.toLowerCase();
      const vCompact = normalizeCompactText(vText);
      let s = 0;
      for (const tok of tokens) {
        const cTok = normalizeCompactText(tok);
        if (vText.includes(tok) || (cTok.length >= 2 && vCompact.includes(cTok))) {
          s += 30;
        }
      }
      if (s > 0) {
        const total = s + (v.availableQty > 0 ? 5 : 0);
        if (total > bestVarScore) {
          bestVarScore = total;
          pickedVar = v;
          variantMatched = true;
        }
      }
    }
  }

  const priceMinor = variantMatched && pickedVar ? pickedVar.priceMinor : p.startingPriceMinor;
  const mrpMinor = variantMatched && pickedVar ? pickedVar.mrpMinor : p.startingMrpMinor;
  const discPct =
    mrpMinor > priceMinor && mrpMinor > 0
      ? Math.round(((mrpMinor - priceMinor) / mrpMinor) * 100)
      : 0;

  const packLabel =
    [pickedVar?.sizeLabel, pickedVar?.flavour].filter(Boolean).join(' · ') || p.brand;

  return {
    id: p.id,
    title: p.title,
    brand: p.brand,
    category: p.category,
    imageUrl: p.imagesJson?.[0] || null,
    startingPriceMinor: priceMinor,
    startingMrpMinor: mrpMinor,
    discountPct: discPct,
    inStock: variantMatched && pickedVar ? pickedVar.availableQty > 0 : p.inStock,
    isOwnGym: p.isOwnGym,
    supportsGymPickup: p.supportsGymPickup,
    avgRating: p.avgRating,
    reviewCount: p.reviewCount,
    defaultVariantId: pickedVar?.id,
    packLabel,
    sellerName: p.sellerName,
  };
}

export function matchCatalogSuggestions(
  catalogPool: ShopProductDto[],
  rawQuery: string,
  ownGymOnly: boolean
): { items: ShopSuggestionProductDto[]; matchMode: 'EXACT' | 'FUZZY' } {
  const scoped = ownGymOnly ? catalogPool.filter((p) => p.isOwnGym) : catalogPool;
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return {
      items: scoped.slice(0, 8).map((p) => toSuggestionItem(p)),
      matchMode: 'EXACT',
    };
  }

  const tokens = q.split(/\s+/).filter(Boolean).slice(0, 4);
  const compactQ = normalizeCompactText(q);

  const exactScored = scoped
    .map((p) => {
      const uiCat = (CATEGORY_LABELS_MAP[p.category] || '').toLowerCase();
      const synWords = (CATEGORY_SYNONYMS_UI[p.category] || []).join(' ');
      const variantStr = (p.variants || [])
        .map((v) => `${v.flavour || ''} ${v.sizeLabel || ''} ${v.sku || ''}`.toLowerCase())
        .join(' ');
      const haystack = [
        p.title,
        p.brand,
        p.category,
        uiCat,
        synWords,
        p.description,
        p.ingredients,
        p.sellerName,
        variantStr,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const compactHaystack = normalizeCompactText(haystack);

      const matchesAllTokens = tokens.every((t) => {
        const cTok = normalizeCompactText(t);
        return haystack.includes(t) || (cTok.length >= 2 && compactHaystack.includes(cTok));
      });
      if (!matchesAllTokens) return null;

      let score = 0;
      const tLower = p.title.toLowerCase();
      const bLower = p.brand.toLowerCase();
      if (tLower === q) score += 140;
      else if (tLower.startsWith(q)) score += 105;
      else if (tLower.includes(q)) score += 65;
      if (bLower === q) score += 75;
      else if (bLower.startsWith(q)) score += 50;
      else if (bLower.includes(q)) score += 32;
      if (compactQ.length >= 2 && compactHaystack.includes(compactQ)) score += 18;
      if (p.inStock) score += 8;
      if (p.isOwnGym) score += 4;
      return { score, item: toSuggestionItem(p, q) };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => b.score - a.score);

  if (exactScored.length > 0) {
    return {
      items: exactScored.slice(0, 10).map((entry) => entry.item),
      matchMode: 'EXACT',
    };
  }

  // Fuzzy fallback when strict token matching returns 0 items
  const validTokens = tokens.filter((t) => normalizeCompactText(t).length >= 2);
  if (validTokens.length === 0) {
    return { items: [], matchMode: 'EXACT' };
  }

  const fuzzyScored = scoped
    .map((p) => {
      const words = [
        ...p.title.split(/[^a-zA-Z0-9]+/),
        ...p.brand.split(/[^a-zA-Z0-9]+/),
        ...(p.sellerName || '').split(/[^a-zA-Z0-9]+/),
        ...(CATEGORY_SYNONYMS_UI[p.category] || []),
        p.category,
        ...(p.variants || []).flatMap((v) =>
          `${v.flavour || ''} ${v.sizeLabel || ''} ${v.sku || ''}`.split(/[^a-zA-Z0-9]+/)
        ),
      ].filter(Boolean);

      let matched = 0;
      let score = 0;
      for (const tok of validTokens) {
        let bestSim = 0;
        for (const w of words) {
          const sim = tokenSimilarity(tok, w);
          if (sim > bestSim) bestSim = sim;
        }
        if (bestSim >= 0.56) {
          matched += 1;
          score += bestSim * 50;
        }
      }

      const required = validTokens.length <= 2 ? validTokens.length : Math.ceil(validTokens.length * 0.65);
      if (matched < required) return null;
      if (p.inStock) score += 5;
      if (p.isOwnGym) score += 3;
      return { score, item: toSuggestionItem(p, q) };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => b.score - a.score);

  return {
    items: fuzzyScored.slice(0, 8).map((entry) => entry.item),
    matchMode: fuzzyScored.length > 0 ? 'FUZZY' : 'EXACT',
  };
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export function splitHighlightSegments(text: string, rawQuery: string): HighlightSegment[] {
  const clean = rawQuery.trim();
  if (!clean || !text) {
    return [{ text, highlighted: false }];
  }

  const tokens = Array.from(
    new Set(
      [
        clean,
        ...clean
          .split(/\s+/)
          .map((t) => t.trim())
          .filter((t) => t.length >= (clean.includes(' ') ? 2 : 1)),
      ].filter(Boolean)
    )
  ).sort((a, b) => b.length - a.length);

  if (tokens.length === 0) {
    return [{ text, highlighted: false }];
  }

  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];

  for (const tok of tokens) {
    const needle = tok.toLowerCase();
    let from = 0;
    while (from < lower.length) {
      const idx = lower.indexOf(needle, from);
      if (idx === -1) break;
      ranges.push([idx, idx + needle.length]);
      from = idx + needle.length;
    }
  }

  if (ranges.length === 0) {
    return [{ text, highlighted: false }];
  }

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (!last || start > last[1]) {
      merged.push([start, end]);
    } else if (end > last[1]) {
      last[1] = end;
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), highlighted: false });
    }
    segments.push({ text: text.slice(start, end), highlighted: true });
    cursor = end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }
  return segments;
}

export function buildAutocompletePhrases(
  query: string,
  suggestedProducts: ShopSuggestionProductDto[],
  backendPhrases?: string[]
): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const dedup = new Map<string, string>();
  const add = (raw?: string | null) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    if (lower === q) return;
    if (!dedup.has(lower)) dedup.set(lower, clean);
  };

  for (const p of backendPhrases || []) {
    add(p);
  }
  for (const sp of suggestedProducts) {
    add(sp.title);
    if (sp.brand) {
      add(sp.brand);
      if (!sp.title.toLowerCase().includes(sp.brand.toLowerCase())) {
        add(`${sp.brand} ${sp.title}`);
      }
    }
  }

  return Array.from(dedup.values()).slice(0, 5);
}

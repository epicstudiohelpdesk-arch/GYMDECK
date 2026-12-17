import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import { ShoppingBag, ChevronRight, BadgeCheck } from 'lucide-react-native';
import type { ShopProductDto } from '../../services/api/memberShopService';
import { M_COLORS, M_FONT, M_RADII } from '../../theme/memberTheme';

interface ShopPreviewSectionProps {
  products: ShopProductDto[];
  isLoading: boolean;
  isOffline: boolean;
  onOpenShop: () => void;
}

function formatPrice(minor: number): string {
  const major = Math.round(minor / 100);
  return `₹${major.toLocaleString('en-IN')}`;
}

export const ShopPreviewSection = React.memo(function ShopPreviewSection({
  products,
  isLoading,
  isOffline,
  onOpenShop,
}: ShopPreviewSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={styles.eyebrow}>MARKETPLACE</Text>
          <Text style={styles.heading}>Explore GymDeck Shop</Text>
          <Text style={styles.subheading}>
            Discover fitness essentials from verified marketplace sellers.
          </Text>
        </View>
        <TouchableOpacity
          style={styles.shopBtn}
          onPress={onOpenShop}
          activeOpacity={0.8}
        >
          <Text style={styles.shopBtnText}>Open Shop</Text>
          <ChevronRight size={14} color={M_COLORS.darkInk} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>

      {isLoading && products.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateText}>Loading verified marketplace products...</Text>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.stateCard}>
          <ShoppingBag size={18} color={M_COLORS.textSecondary} strokeWidth={2} />
          <Text style={styles.stateText}>
            {isOffline
              ? 'Marketplace products require an active internet connection.'
              : 'No marketplace items available right now. Browse Shop for updates.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.productsScroll}
        >
          {products.slice(0, 6).map((item) => {
            const thumb = item.imagesJson?.[0];
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.productCard}
                onPress={onOpenShop}
                activeOpacity={0.85}
              >
                {/* Crisp white image cutout container so real product shots pop */}
                <View style={styles.imgWrap}>
                  {thumb ? (
                    <Image
                      source={{ uri: thumb }}
                      style={styles.productImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <ShoppingBag size={24} color="#71717A" />
                  )}
                </View>

                <Text style={styles.categoryText} numberOfLines={1}>
                  {item.category}
                </Text>
                <Text style={styles.titleText} numberOfLines={2}>
                  {item.title}
                </Text>

                <View style={styles.sellerRow}>
                  <Text style={styles.sellerText} numberOfLines={1}>
                    {item.sellerName}
                  </Text>
                  {item.sellerVerifiedBadge && (
                    <BadgeCheck size={12} color={M_COLORS.mint} />
                  )}
                </View>

                <Text style={[styles.priceText, M_FONT.tabular]}>
                  {formatPrice(item.startingPriceMinor)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: M_COLORS.coral,
    marginBottom: 3,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  shopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: M_RADII.pill,
    marginTop: 4,
  },
  shopBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  stateCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stateText: {
    flex: 1,
    fontSize: 13,
    color: M_COLORS.textSecondary,
    lineHeight: 18,
  },
  productsScroll: {
    gap: 10,
  },
  productCard: {
    width: 164,
    backgroundColor: M_COLORS.surface,
    borderRadius: 20,
    padding: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  imgWrap: {
    height: 112,
    borderRadius: 14,
    backgroundColor: M_COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
  },
  productImg: {
    width: '100%',
    height: '100%',
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '800',
    color: M_COLORS.lavenderInk,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  titleText: {
    fontSize: 13,
    fontWeight: '800',
    color: M_COLORS.text,
    marginTop: 2,
    lineHeight: 17,
    minHeight: 34,
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  sellerText: {
    fontSize: 11,
    color: M_COLORS.textMuted,
    flex: 1,
  },
  priceText: {
    fontSize: 15,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    marginTop: 6,
  },
});

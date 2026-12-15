/**
 * GymDeck Member Store — Swipable Auto-Rotating Promo Hero Carousel
 *
 * Features:
 *  - 4 curated, truthful storefront slides driven by live database counts/loyalty
 *  - Smooth horizontal paging with gesture pause + auto-rotation (4.5s interval)
 *  - Live-interpolated animated pill dots (plus tap-to-jump per dot)
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  ArrowRight,
  Award,
  Dumbbell,
  MapPin,
  Sparkles,
} from 'lucide-react-native';
import { resolveShopMediaUrl, SHOP_COLORS } from './shopTokens';
import { PromoCarouselSlide, PromoSlideAction } from './shopPromoData';

const WHEY_HERO_IMG = require('../../../assets/images/shop-whey-hero.png');

const THEME_PALETTES: Record<
  PromoCarouselSlide['theme'],
  {
    gradStart: string;
    gradEnd: string;
    eyebrowBg: string;
    eyebrowText: string;
    headlineColor: string;
    subColor: string;
    ctaBg: string;
    ctaText: string;
  }
> = {
  emerald: {
    gradStart: '#14532D',
    gradEnd: '#15803D',
    eyebrowBg: 'rgba(255, 255, 255, 0.16)',
    eyebrowText: '#ECFDF5',
    headlineColor: '#FACC15',
    subColor: 'rgba(255, 255, 255, 0.92)',
    ctaBg: '#FFFFFF',
    ctaText: '#14532D',
  },
  obsidian: {
    gradStart: '#111318',
    gradEnd: '#272A34',
    eyebrowBg: 'rgba(212, 247, 78, 0.18)',
    eyebrowText: '#D4F74E',
    headlineColor: '#FFFFFF',
    subColor: '#D4D4D8',
    ctaBg: '#D4F74E',
    ctaText: '#111318',
  },
  cobalt: {
    gradStart: '#1B5EBA',
    gradEnd: '#103F8A',
    eyebrowBg: 'rgba(255, 255, 255, 0.16)',
    eyebrowText: '#EFF6FF',
    headlineColor: '#FFFFFF',
    subColor: 'rgba(239, 246, 255, 0.9)',
    ctaBg: '#FACC15',
    ctaText: '#111318',
  },
  crimson: {
    gradStart: '#B91C1C',
    gradEnd: '#7F1D1D',
    eyebrowBg: 'rgba(255, 255, 255, 0.16)',
    eyebrowText: '#FEF2F2',
    headlineColor: '#FFFFFF',
    subColor: 'rgba(254, 242, 242, 0.9)',
    ctaBg: '#FFFFFF',
    ctaText: '#991B1B',
  },
};

interface ShopPromoCarouselProps {
  slides: PromoCarouselSlide[];
  cardWidth: number;
  onPressAction: (action: PromoSlideAction) => void;
}

const PromoSlideCard = React.memo(function PromoSlideCard({
  slide,
  cardWidth,
  onPressAction,
}: {
  slide: PromoCarouselSlide;
  cardWidth: number;
  onPressAction: (action: PromoSlideAction) => void;
}) {
  const palette = THEME_PALETTES[slide.theme];
  const imgUri = resolveShopMediaUrl(slide.imageUrl);

  const renderArtwork = () => {
    if (slide.id === 'clean-nutrition') {
      return (
        <View style={styles.artFrame}>
          <Image
            source={imgUri ? { uri: imgUri } : WHEY_HERO_IMG}
            style={styles.artProductImg}
            resizeMode="contain"
          />
        </View>
      );
    }

    if (slide.id === 'training-gear' && imgUri) {
      return (
        <View style={styles.artFrame}>
          <Image
            source={{ uri: imgUri }}
            style={styles.artProductImg}
            resizeMode="cover"
          />
        </View>
      );
    }

    const IconComponent =
      slide.id === 'gym-pickup'
        ? MapPin
        : slide.id === 'gym-coins'
        ? Award
        : Dumbbell;
    const iconTint =
      slide.theme === 'obsidian'
        ? '#D4F74E'
        : slide.theme === 'cobalt'
        ? '#FACC15'
        : '#FFFFFF';

    return (
      <View style={styles.artBadgeCircle}>
        <IconComponent size={36} color={iconTint} strokeWidth={2} />
      </View>
    );
  };

  return (
    <TouchableOpacity
      style={[styles.slideCard, { width: cardWidth }]}
      activeOpacity={0.92}
      onPress={() => onPressAction(slide.action)}
      accessibilityRole="button"
      accessibilityLabel={`${slide.headline.replace('\n', ' ')}. ${slide.subline}`}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 360 156" preserveAspectRatio="none">
          <Defs>
            <SvgLinearGradient id={`promoGrad-${slide.id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={palette.gradStart} />
              <Stop offset="100%" stopColor={palette.gradEnd} />
            </SvgLinearGradient>
          </Defs>
          <Rect width="360" height="156" fill={`url(#promoGrad-${slide.id})`} />
          <Circle cx="308" cy="78" r="76" fill="#FFFFFF" fillOpacity="0.07" />
          <Circle cx="332" cy="24" r="34" fill="#FFFFFF" fillOpacity="0.06" />
        </Svg>
      </View>

      <View style={styles.slideLeft}>
        <View style={[styles.eyebrowBadge, { backgroundColor: palette.eyebrowBg }]}>
          <Sparkles size={10} color={palette.eyebrowText} strokeWidth={2.4} />
          <Text style={[styles.eyebrowText, { color: palette.eyebrowText }]} numberOfLines={1}>
            {slide.eyebrow}
          </Text>
        </View>

        <Text style={[styles.headline, { color: palette.headlineColor }]} numberOfLines={2}>
          {slide.headline}
        </Text>

        <Text style={[styles.subline, { color: palette.subColor }]} numberOfLines={1}>
          {slide.subline}
        </Text>

        <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
          <Text style={[styles.ctaText, { color: palette.ctaText }]}>{slide.ctaLabel}</Text>
          <ArrowRight size={12} color={palette.ctaText} strokeWidth={2.6} />
        </View>
      </View>

      <View style={styles.slideRight}>{renderArtwork()}</View>
    </TouchableOpacity>
  );
});

export const ShopPromoCarousel = React.memo(function ShopPromoCarousel({
  slides,
  cardWidth,
  onPressAction,
}: ShopPromoCarouselProps) {
  const listRef = useRef<FlatList<PromoCarouselSlide>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const activeIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const scrollToSlide = useCallback(
    (index: number) => {
      if (!slides.length) return;
      const clamped = ((index % slides.length) + slides.length) % slides.length;
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
      if (reduceMotion) {
        scrollX.setValue(clamped * cardWidth);
      }
      listRef.current?.scrollToOffset({
        offset: clamped * cardWidth,
        animated: !reduceMotion,
      });
    },
    [cardWidth, reduceMotion, slides.length]
  );

  useEffect(() => {
    if (slides.length <= 1 || isPaused || reduceMotion) return;
    const timer = setInterval(() => {
      const next = (activeIndexRef.current + 1) % slides.length;
      scrollToSlide(next);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused, reduceMotion, scrollToSlide, slides.length]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollX.setValue(e.nativeEvent.contentOffset.x);
    },
    [scrollX]
  );

  const handleMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (cardWidth <= 0) return;
      const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
      const bounded = Math.max(0, Math.min(slides.length - 1, idx));
      activeIndexRef.current = bounded;
      setActiveIndex(bounded);
      setIsPaused(false);
    },
    [cardWidth, slides.length]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<PromoCarouselSlide> | null | undefined, index: number) => ({
      length: cardWidth,
      offset: cardWidth * index,
      index,
    }),
    [cardWidth]
  );

  const renderItem = useCallback(
    ({ item }: { item: PromoCarouselSlide }) => (
      <PromoSlideCard
        slide={item}
        cardWidth={cardWidth}
        onPressAction={onPressAction}
      />
    ),
    [cardWidth, onPressAction]
  );

  const keyExtractor = useCallback((item: PromoCarouselSlide) => item.id, []);

  return (
    <View style={styles.carouselSection}>
      <View style={[styles.viewportFrame, { width: cardWidth }]}>
        <FlatList
          ref={listRef}
          data={slides}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={cardWidth}
          snapToAlignment="start"
          scrollEventThrottle={16}
          onScroll={handleScroll}
          onScrollBeginDrag={() => setIsPaused(true)}
          onScrollEndDrag={() => setIsPaused(false)}
          onMomentumScrollEnd={handleMomentumEnd}
          getItemLayout={getItemLayout}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
        />
      </View>

      {/* Interactive Animated Pagination Dots */}
      <View style={styles.dotsRow} accessibilityRole="tablist">
        {slides.map((slide, idx) => {
          const inputRange = [
            (idx - 1) * cardWidth,
            idx * cardWidth,
            (idx + 1) * cardWidth,
          ];
          const dotWidth = scrollX.interpolate({
            inputRange,
            outputRange: [8, 24, 8],
            extrapolate: 'clamp',
          });
          const dotOpacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.32, 1, 0.32],
            extrapolate: 'clamp',
          });
          const isActive = idx === activeIndex;

          return (
            <TouchableOpacity
              key={slide.id}
              onPress={() => {
                setIsPaused(false);
                scrollToSlide(idx);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Slide ${idx + 1} of ${slides.length}: ${slide.headline.replace('\n', ' ')}`}
              style={styles.dotTouch}
            >
              <Animated.View
                style={[
                  styles.dotPill,
                  {
                    width: dotWidth,
                    opacity: dotOpacity,
                    backgroundColor: SHOP_COLORS.ink,
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  carouselSection: {
    alignItems: 'center',
  },
  viewportFrame: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  slideCard: {
    minHeight: 154,
    paddingHorizontal: 18,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    position: 'relative',
  },
  slideLeft: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 6,
  },
  eyebrowBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  eyebrowText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  headline: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
    lineHeight: 24.5,
  },
  subline: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  ctaPill: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  ctaText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  slideRight: {
    width: 98,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artFrame: {
    width: 96,
    height: 104,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  artProductImg: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  artBadgeCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dotTouch: {
    paddingVertical: 3,
  },
  dotPill: {
    height: 5,
    borderRadius: 2.5,
  },
});

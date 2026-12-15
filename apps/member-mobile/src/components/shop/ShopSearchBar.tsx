/**
 * GymDeck Member Store — Sticky Professional Search Bar
 *
 * Supports two crisp visual modes:
 *  - Storefront Dock Mode: Elevated tactile pill with native-driver animated placeholder
 *    cycling through real database products, active query chip/clear button, and scope pill.
 *  - Focused Search Mode: Clean header search bar with >=44pt Back & Clear hit targets,
 *    zero-jitter inline loading state, and 1-tap All Store / My Gym Pickup scope switch.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputInstance,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowLeft, MapPin, Search, Sparkles, X } from 'lucide-react-native';
import { SHOP_COLORS } from './shopTokens';

interface ShopSearchBarProps {
  isSearchOpen: boolean;
  query: string;
  appliedQuery: string;
  ownGymOnly: boolean;
  isFetching: boolean;
  suggestionsLoading: boolean;
  placeholderHints: string[];
  totalAvailableCount: number;
  matchCount: number;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  onChangeQuery: (text: string) => void;
  onSubmitSearch: (text: string) => void;
  onClearAllSearch: () => void;
  onToggleOwnGymOnly: () => void;
}

export const ShopSearchBar = React.memo(function ShopSearchBar({
  isSearchOpen,
  query,
  appliedQuery,
  ownGymOnly,
  isFetching,
  suggestionsLoading,
  placeholderHints,
  totalAvailableCount,
  matchCount,
  onOpenSearch,
  onCloseSearch,
  onChangeQuery,
  onSubmitSearch,
  onClearAllSearch,
  onToggleOwnGymOnly,
}: ShopSearchBarProps) {
  const inputRef = useRef<TextInputInstance | null>(null);
  const [hintIdx, setHintIdx] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const hintAnim = useRef(new Animated.Value(1)).current;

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

  useEffect(() => {
    if (isSearchOpen) {
      const id = setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => clearTimeout(id);
    } else {
      inputRef.current?.blur();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    if (isSearchOpen || appliedQuery.trim().length > 0 || placeholderHints.length <= 1) {
      return;
    }
    const interval = setInterval(() => {
      if (reduceMotion) {
        setHintIdx((prev) => (prev + 1) % placeholderHints.length);
        return;
      }
      Animated.timing(hintAnim, {
        toValue: 0,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(() => {
        setHintIdx((prev) => (prev + 1) % placeholderHints.length);
        hintAnim.setValue(0);
        Animated.timing(hintAnim, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    }, 3200);
    return () => clearInterval(interval);
  }, [appliedQuery, hintAnim, isSearchOpen, placeholderHints.length, reduceMotion]);

  const safeHint = placeholderHints[hintIdx % Math.max(1, placeholderHints.length)] || 'Supplements';
  const hasDraft = query.trim().length > 0;
  const hasApplied = appliedQuery.trim().length > 0;

  if (!isSearchOpen) {
    return (
      <View style={styles.dockWrapper}>
        <Pressable
          onPress={onOpenSearch}
          style={({ pressed }) => [
            styles.dockBar,
            hasApplied && styles.dockBarActiveFilter,
            pressed && styles.dockBarPressed,
          ]}
          accessibilityRole="search"
          accessibilityLabel={
            hasApplied
              ? `Active search ${appliedQuery}. Tap to edit search.`
              : 'Search supplements, brands, gear'
          }
        >
          <View style={[styles.dockIconWrap, hasApplied && styles.dockIconWrapActive]}>
            <Search
              size={17}
              color={hasApplied ? '#FFFFFF' : SHOP_COLORS.ink}
              strokeWidth={2.3}
            />
          </View>

          <View style={styles.dockTextRegion}>
            {hasApplied ? (
              <Text style={styles.dockAppliedText} numberOfLines={1}>
                {appliedQuery.trim()}
              </Text>
            ) : (
              <View style={styles.tickerRow}>
                <Text style={styles.tickerPrefix}>Search </Text>
                <Animated.Text
                  numberOfLines={1}
                  style={[
                    styles.tickerHint,
                    {
                      opacity: hintAnim,
                      transform: [
                        {
                          translateY: hintAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [6, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  &ldquo;{safeHint}&rdquo;
                </Animated.Text>
              </View>
            )}
          </View>

          {isFetching && hasApplied ? (
            <ActivityIndicator size="small" color={SHOP_COLORS.blueRoyal} />
          ) : null}

          {hasApplied ? (
            <TouchableOpacity
              onPress={onClearAllSearch}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Clear active search"
              style={styles.clearPillBtn}
            >
              <X size={13} color={SHOP_COLORS.ink} strokeWidth={2.6} />
            </TouchableOpacity>
          ) : ownGymOnly ? (
            <View style={styles.scopeBadgeMini}>
              <MapPin size={10} color={SHOP_COLORS.greenAction} strokeWidth={2.5} />
              <Text style={styles.scopeBadgeMiniText}>My Gym</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.activeHeader}>
      <View style={styles.activeInputRow}>
        <TouchableOpacity
          onPress={onCloseSearch}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 6 }}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Exit search"
        >
          <ArrowLeft size={21} color={SHOP_COLORS.ink} strokeWidth={2.3} />
        </TouchableOpacity>

        <View style={styles.activeInputShell}>
          <Search size={17} color={SHOP_COLORS.inkSecondary} strokeWidth={2.2} />

          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={onChangeQuery}
            onSubmitEditing={() => onSubmitSearch(query)}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="never"
            placeholder="Search products, brands, flavours..."
            placeholderTextColor={SHOP_COLORS.inkMuted}
            style={styles.textInput}
            accessibilityLabel="Search store products"
          />

          <View style={styles.trailingSlot}>
            {suggestionsLoading && hasDraft ? (
              <ActivityIndicator size="small" color={SHOP_COLORS.blueRoyal} />
            ) : null}

            {query.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  onChangeQuery('');
                  inputRef.current?.focus();
                }}
                hitSlop={{ top: 11, bottom: 11, left: 11, right: 11 }}
                style={styles.clearCircle}
                accessibilityRole="button"
                accessibilityLabel="Clear search text"
              >
                <X size={13} color={SHOP_COLORS.inkSecondary} strokeWidth={2.6} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>

      {/* Scope Switcher & Live DB Inventory Counter */}
      <View style={styles.scopeStrip}>
        <View style={styles.scopeToggleGroup}>
          <TouchableOpacity
            onPress={() => {
              if (ownGymOnly) onToggleOwnGymOnly();
            }}
            style={[styles.scopeChip, !ownGymOnly && styles.scopeChipActive]}
            activeOpacity={0.8}
          >
            <Sparkles
              size={11}
              color={!ownGymOnly ? '#FFFFFF' : SHOP_COLORS.inkSecondary}
              strokeWidth={2.2}
            />
            <Text style={[styles.scopeChipText, !ownGymOnly && styles.scopeChipTextActive]}>
              All Store
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (!ownGymOnly) onToggleOwnGymOnly();
            }}
            style={[styles.scopeChip, ownGymOnly && styles.scopeChipGymActive]}
            activeOpacity={0.8}
          >
            <MapPin
              size={11}
              color={ownGymOnly ? '#FFFFFF' : SHOP_COLORS.greenAction}
              strokeWidth={2.3}
            />
            <Text style={[styles.scopeChipText, ownGymOnly && styles.scopeChipTextActive]}>
              My Gym Pickup
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.dbCountPill}>
          <View style={styles.dbLiveDot} />
          <Text style={styles.dbCountText}>
            {hasDraft
              ? `${matchCount} ${matchCount === 1 ? 'match' : 'matches'}`
              : `${totalAvailableCount} in catalog`}
          </Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  dockWrapper: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 10,
    backgroundColor: SHOP_COLORS.bg,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F2F4',
  },
  dockBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4F5F8',
    borderRadius: 15,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dockBarActiveFilter: {
    backgroundColor: '#FFFFFF',
    borderColor: SHOP_COLORS.ink,
    borderWidth: 1.5,
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
  dockBarPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.992 }],
  },
  dockIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E8EAEE',
  },
  dockIconWrapActive: {
    backgroundColor: SHOP_COLORS.ink,
    borderColor: SHOP_COLORS.ink,
  },
  dockTextRegion: {
    flex: 1,
    justifyContent: 'center',
  },
  dockAppliedText: {
    color: SHOP_COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  tickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  tickerPrefix: {
    color: SHOP_COLORS.inkMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  tickerHint: {
    flexShrink: 1,
    color: SHOP_COLORS.inkSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  clearPillBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EEF0F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeBadgeMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SHOP_COLORS.greenBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  scopeBadgeMiniText: {
    color: SHOP_COLORS.greenAction,
    fontSize: 10.5,
    fontWeight: '800',
  },
  activeHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: SHOP_COLORS.border,
    gap: 10,
  },
  activeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  activeInputShell: {
    flex: 1,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: SHOP_COLORS.ink,
    paddingLeft: 13,
    paddingRight: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.07,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
  textInput: {
    flex: 1,
    color: SHOP_COLORS.ink,
    fontSize: 14.5,
    fontWeight: '600',
    paddingVertical: 0,
    textAlignVertical: 'center',
    ...Platform.select({
      android: { includeFontPadding: false },
    }),
  },
  trailingSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EEF0F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  scopeToggleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scopeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: SHOP_COLORS.canvasSubtle,
    borderWidth: 1,
    borderColor: SHOP_COLORS.border,
  },
  scopeChipActive: {
    backgroundColor: SHOP_COLORS.ink,
    borderColor: SHOP_COLORS.ink,
  },
  scopeChipGymActive: {
    backgroundColor: SHOP_COLORS.greenAction,
    borderColor: SHOP_COLORS.greenAction,
  },
  scopeChipText: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  scopeChipTextActive: {
    color: '#FFFFFF',
  },
  dbCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dbLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: SHOP_COLORS.greenBright,
  },
  dbCountText: {
    color: SHOP_COLORS.inkSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
});

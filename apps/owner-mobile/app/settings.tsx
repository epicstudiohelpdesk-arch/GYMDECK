/**
 * GymDeck Owner Mobile - Gym Profile Screen
 *
 * Route (/settings) launched from More -> Gym Profile.
 * Fixed non-pullable top Commercial Gym hero card + 4-tab bar,
 * with smooth pull-to-refreshable tab content below.
 */

import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View,
  StyleSheet,
  RefreshControl,
  Animated,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/theme';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';
import { GymProfileView, GymProfileTabId } from '../src/components/GymProfileView';
import { BrandSignatureFooter } from '../src/components/BrandSignatureFooter';

export default function GymProfileScreen() {
  const { colors, layout, isDark } = useTheme();
  const { refreshing, onRefresh } = usePullToRefresh();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab: GymProfileTabId =
    tab === 'Banking' || tab === 'Contact' || tab === 'General' ? tab : 'General';
  const [activeTab, setActiveTab] = useState<GymProfileTabId>(initialTab);

  useEffect(() => {
    if (tab === 'Banking' || tab === 'Contact' || tab === 'General') {
      setActiveTab(tab);
    }
  }, [tab]);
  const [headerHeight, setHeaderHeight] = useState(320);
  const [heroPreview, setHeroPreview] = useState<{ name?: string; tagline?: string } | null>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const handleScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: true }
      ),
    [scrollY]
  );

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isDark ? '#090D16' : '#F4F7FB' },
      ]}
    >
      {/* Pull-to-refreshable body with paddingTop clearing the sticky header */}
      <Animated.ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="always"
        scrollEventThrottle={16}
        onScroll={handleScroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressViewOffset={headerHeight}
          />
        }
        contentContainerStyle={{
          paddingTop: headerHeight + 4,
          paddingBottom: layout.bottomNavHeight + 160,
        }}
      >
        <GymProfileView
          isDark={isDark}
          section="body"
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onHeroPreviewChange={(name, tagline) => setHeroPreview({ name, tagline })}
        />

        <View style={{ marginTop: 28, marginBottom: 16 }}>
          <BrandSignatureFooter isDark={isDark} />
        </View>
      </Animated.ScrollView>

      {/* Sticky 1:1 scroll-driven collapsible header + 3-tab row */}
      <View
        style={styles.stickyHeaderOverlay}
        pointerEvents="box-none"
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && Math.abs(h - headerHeight) > 1) {
            setHeaderHeight(h);
          }
        }}
      >
        <GymProfileView
          isDark={isDark}
          section="header"
          activeTab={activeTab}
          onTabChange={setActiveTab}
          scrollY={scrollY}
          liveHeroName={heroPreview?.name}
          liveHeroTagline={heroPreview?.tagline}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  stickyHeaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
});

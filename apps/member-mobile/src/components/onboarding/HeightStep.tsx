import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';

const FEMALE_ATHLETE_IMAGE = require('../../../assets/onboarding-athlete.png');
const MALE_ATHLETE_IMAGE = require('../../../assets/onboarding-athlete-male.png');

const TICK_GAP = 10; // 10px per 1 cm -> spacious & crisp tick labels
const CYCLE_MIN_CM = 100;
const CYCLE_MAX_CM = 249; // 150 steps per cycle (multiple of 10 so labels flow seamlessly across cycles)
const CYCLE_LEN = CYCLE_MAX_CM - CYCLE_MIN_CM + 1; // 150
const CYCLES = 7;
const MIDDLE_CYCLE = 3;
const TOTAL_ITEMS = CYCLE_LEN * CYCLES;
const POINTER_Y = 72;

// Descending order: 249 down to 100 repeated seamlessly for unlimited scrolling
const RULER_ITEMS = Array.from({ length: TOTAL_ITEMS }, (_, i) => {
  const offsetInCycle = i % CYCLE_LEN;
  return CYCLE_MAX_CM - offsetInCycle;
});

function formatCmToFeetInches(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

interface HeightStepProps {
  gender: 'male' | 'female';
  heightCm: number;
  unit: 'cm' | 'ft';
  onChangeUnit: (unit: 'cm' | 'ft') => void;
  onChangeHeightCm: (cm: number) => void;
}

const RulerTick = React.memo(({ cm, unit }: { cm: number; unit: 'cm' | 'ft' }) => {
  const isMajor = cm % 10 === 0;
  const isMid = cm % 5 === 0 && !isMajor;

  return (
    <View style={styles.tickRow}>
      {isMajor && (
        <View style={styles.labelFloatingSlot} pointerEvents="none">
          <Text style={styles.tickLabel} numberOfLines={1}>
            {unit === 'cm' ? String(cm) : formatCmToFeetInches(cm)}
          </Text>
        </View>
      )}
      <View
        style={[
          styles.tickBar,
          isMajor ? styles.tickMajor : isMid ? styles.tickMid : styles.tickMinor,
        ]}
      />
    </View>
  );
});

export const HeightStep: React.FC<HeightStepProps> = ({
  gender,
  heightCm,
  unit,
  onChangeUnit,
  onChangeHeightCm,
}) => {
  const listRef = useRef<FlatList<number>>(null);
  const [canvasHeight, setCanvasHeight] = useState(380);
  const didInitialScrollRef = useRef(false);

  const clampedCm = Math.max(CYCLE_MIN_CM, Math.min(CYCLE_MAX_CM, Math.round(heightCm)));
  const middleIndexForCm = (cm: number) =>
    MIDDLE_CYCLE * CYCLE_LEN + (CYCLE_MAX_CM - cm);

  const initialIndex = middleIndexForCm(clampedCm);

  useEffect(() => {
    if (didInitialScrollRef.current) return;
    didInitialScrollRef.current = true;
    const timer = setTimeout(() => {
      listRef.current?.scrollToOffset({
        offset: initialIndex * TICK_GAP,
        animated: false,
      });
    }, 30);
    return () => clearTimeout(timer);
  }, [initialIndex]);

  const recenterIfNeeded = useCallback((rawIndex: number) => {
    // Keep scroll silently inside the middle cycle so scrolling feels unlimited
    if (rawIndex < CYCLE_LEN * 1.5 || rawIndex > CYCLE_LEN * 5.5) {
      const offsetInCycle = ((rawIndex % CYCLE_LEN) + CYCLE_LEN) % CYCLE_LEN;
      const recenteredIdx = MIDDLE_CYCLE * CYCLE_LEN + offsetInCycle;
      listRef.current?.scrollToOffset({
        offset: recenteredIdx * TICK_GAP,
        animated: false,
      });
    }
  }, []);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const rawIdx = Math.max(0, Math.min(TOTAL_ITEMS - 1, Math.round(y / TICK_GAP)));
      const nextCm = RULER_ITEMS[rawIdx] ?? 175;
      if (nextCm !== clampedCm) {
        onChangeHeightCm(nextCm);
      }
    },
    [clampedCm, onChangeHeightCm]
  );

  const handleMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const rawIdx = Math.max(0, Math.min(TOTAL_ITEMS - 1, Math.round(y / TICK_GAP)));
      recenterIfNeeded(rawIdx);
    },
    [recenterIfNeeded]
  );

  const handleScrollEndDrag = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) {
        const y = e.nativeEvent.contentOffset.y;
        const rawIdx = Math.max(0, Math.min(TOTAL_ITEMS - 1, Math.round(y / TICK_GAP)));
        recenterIfNeeded(rawIdx);
      }
    },
    [recenterIfNeeded]
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: TICK_GAP,
      offset: TICK_GAP * index,
      index,
    }),
    []
  );

  const renderItem = useCallback(
    ({ item }: { item: number }) => <RulerTick cm={item} unit={unit} />,
    [unit]
  );

  // Figure head top ALWAYS aligns precisely at POINTER_Y (touching the purple measurement line)
  const availableBelowLine = Math.max(190, canvasHeight - POINTER_Y - 18);
  const scaleFraction = useMemo(() => {
    const t = Math.max(0, Math.min(1, (clampedCm - 130) / 80));
    return 0.78 + t * 0.22;
  }, [clampedCm]);

  const figureHeight = Math.round(availableBelowLine * scaleFraction);
  const isMale = gender === 'male';
  const figureSource = isMale ? MALE_ATHLETE_IMAGE : FEMALE_ATHLETE_IMAGE;
  const figureAspect = isMale ? 185 / 600 : 164 / 600;
  const figureWidth = Math.round(figureHeight * figureAspect);

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Your Height</Text>
        <Text style={styles.subtitle}>
          We use your height to personalize your fitness and nutrition plan
        </Text>

        {/* Segmented Pill Toggle [ cm | ft ] */}
        <View style={styles.unitToggle}>
          {(['cm', 'ft'] as const).map((u) => {
            const active = unit === u;
            return (
              <TouchableOpacity
                key={u}
                style={[styles.unitOption, active && styles.unitOptionActive]}
                onPress={() => onChangeUnit(u)}
                activeOpacity={0.8}
              >
                <Text style={[styles.unitText, active && styles.unitTextActive]}>{u}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Body Silhouette + Unlimited Interactive Vertical Ruler */}
      <View
        style={styles.canvas}
        onLayout={(e) => setCanvasHeight(e.nativeEvent.layout.height)}
      >
        {/* Live Readout directly above measurement line */}
        <View style={[styles.readoutContainer, { top: POINTER_Y - 42 }]}>
          <Text style={styles.readoutNumber}>
            {unit === 'cm' ? clampedCm : formatCmToFeetInches(clampedCm)}
          </Text>
          {unit === 'cm' && <Text style={styles.readoutUnit}> cm</Text>}
        </View>

        {/* Soft Floor Shadow right beneath sneakers */}
        <View
          style={[
            styles.floorShadow,
            { top: POINTER_Y + figureHeight - 6 },
          ]}
          pointerEvents="none"
        />

        {/* Athlete Silhouette anchored with crown touching POINTER_Y purple line */}
        <View style={[styles.figureSlot, { top: POINTER_Y, height: figureHeight }]} pointerEvents="none">
          <Image
            source={figureSource}
            style={{
              width: figureWidth,
              height: figureHeight,
            }}
            resizeMode="contain"
          />
        </View>

        {/* Horizontal Measurement Line aligned directly at head top & active ruler tick */}
        <View style={[styles.measureLineRow, { top: POINTER_Y - 4 }]} pointerEvents="none">
          <View style={styles.measureDot} />
          <View style={styles.measureLine} />
        </View>

        {/* Interactive Unlimited Vertical Ruler on Right */}
        <View style={styles.rulerColumn}>
          <FlatList
            ref={listRef}
            data={RULER_ITEMS}
            keyExtractor={(_, idx) => String(idx)}
            renderItem={renderItem}
            getItemLayout={getItemLayout}
            initialScrollIndex={initialIndex}
            showsVerticalScrollIndicator={false}
            snapToInterval={TICK_GAP}
            decelerationRate="fast"
            bounces={false}
            onScroll={handleScroll}
            onMomentumScrollEnd={handleMomentumEnd}
            onScrollEndDrag={handleScrollEndDrag}
            scrollEventThrottle={16}
            initialNumToRender={60}
            maxToRenderPerBatch={40}
            windowSize={7}
            removeClippedSubviews={false}
            contentContainerStyle={{
              paddingTop: Math.max(0, POINTER_Y - TICK_GAP / 2),
              paddingBottom: Math.max(0, canvasHeight - POINTER_Y - TICK_GAP / 2),
            }}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 18,
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 28,
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111318',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14.5,
    color: '#7A818E',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 20,
  },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: '#EEF0F4',
    borderRadius: 999,
    padding: 4,
    width: 148,
  },
  unitOption: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  unitOptionActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  unitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7A818E',
  },
  unitTextActive: {
    color: '#111318',
    fontWeight: '700',
  },

  canvas: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  readoutContainer: {
    position: 'absolute',
    left: 24,
    flexDirection: 'row',
    alignItems: 'baseline',
    zIndex: 6,
  },
  readoutNumber: {
    fontSize: 32,
    fontWeight: '700',
    color: '#111318',
    letterSpacing: -0.6,
  },
  readoutUnit: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4B5563',
  },
  floorShadow: {
    position: 'absolute',
    left: 24,
    right: 112,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  figureSlot: {
    position: 'absolute',
    left: 24,
    right: 112,
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  measureLineRow: {
    position: 'absolute',
    left: 24,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 5,
  },
  measureDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#9D8DF2',
  },
  measureLine: {
    flex: 1,
    height: 1.8,
    backgroundColor: '#B5A8F7',
  },
  rulerColumn: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 112,
    zIndex: 6,
  },
  tickRow: {
    height: TICK_GAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'visible',
  },
  labelFloatingSlot: {
    position: 'absolute',
    right: 44,
    top: (TICK_GAP - 22) / 2,
    width: 62,
    height: 22,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  tickLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  tickBar: {
    height: 1.3,
    backgroundColor: '#D0D5DD',
  },
  tickMinor: {
    width: 18,
    backgroundColor: '#D8DDE5',
  },
  tickMid: {
    width: 28,
    backgroundColor: '#BDC4CF',
  },
  tickMajor: {
    width: 38,
    height: 1.8,
    backgroundColor: '#8E96A4',
  },
});

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  SharedValue,
  cancelAnimation,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
} from 'react-native-reanimated';

const SCREEN_WIDTH = Dimensions.get('window').width;
const TICK_GAP = 10; // 10px per 0.1 unit -> 100px per 1.0 kg/lb
const ARC_RADIUS = 500; // Matches <Circle r={500} /> backdrop identically
const RIM_TOP = 16;
const DIAL_HEIGHT = 176;

const MIN_KG_TENTHS = 350; // 35.0 kg
const MAX_KG_TENTHS = 1800; // 180.0 kg
const MIN_LB_TENTHS = 750; // 75.0 lbs
const MAX_LB_TENTHS = 4000; // 400.0 lbs

const TICK_SLOTS = Array.from({ length: 49 }, (_, i) => i - 24); // -24..+24 around center
const LABEL_SLOTS = [-2, -1, 0, 1, 2] as const;

interface WeightStepProps {
  weightKg: number;
  heightCm: number;
  unit: 'kg' | 'lbs';
  onChangeUnit: (unit: 'kg' | 'lbs') => void;
  onChangeWeightKg: (kg: number) => void;
}

interface RotaryTickProps {
  slotOffset: number;
  scrollTenths: SharedValue<number>;
  minTenths: number;
  maxTenths: number;
}

const RotaryTick: React.FC<RotaryTickProps> = React.memo(
  ({ slotOffset, scrollTenths, minTenths, maxTenths }) => {
    const tickStyle = useAnimatedStyle(() => {
      const current = scrollTenths.value;
      const baseFloor = Math.floor(current);
      const frac = current - baseFloor;
      const tickVal = baseFloor + slotOffset;

      if (tickVal < minTenths || tickVal > maxTenths) {
        return { opacity: 0, height: 18 };
      }

      const dx = (slotOffset - frac) * TICK_GAP;
      const maxDx = SCREEN_WIDTH * 0.56;
      const clampedDx = Math.max(-maxDx, Math.min(maxDx, dx));
      const dropY =
        ARC_RADIUS -
        Math.sqrt(Math.max(1, ARC_RADIUS * ARC_RADIUS - clampedDx * clampedDx));
      const rotateDeg = (clampedDx / ARC_RADIUS) * (180 / Math.PI);
      const opacity = Math.max(
        0.18,
        1 - Math.abs(clampedDx) / (SCREEN_WIDTH * 0.56)
      );

      const mod10 = ((tickVal % 10) + 10) % 10;
      const isMajor = mod10 === 0;
      const isMid = mod10 === 5;

      return {
        opacity,
        height: isMajor ? 42 : isMid ? 30 : 20,
        width: isMajor ? 2 : isMid ? 1.5 : 1.2,
        backgroundColor: isMajor ? '#7E8796' : isMid ? '#B2BAC7' : '#D5DAE2',
        transform: [
          { translateX: dx },
          { translateY: dropY },
          { rotate: `${rotateDeg}deg` },
        ],
      };
    });

    return <Animated.View style={[styles.tickBase, tickStyle]} pointerEvents="none" />;
  }
);

interface RotaryLabelProps {
  labelSlot: number;
  baseTen: number;
  scrollTenths: SharedValue<number>;
  minTenths: number;
  maxTenths: number;
}

const RotaryLabel: React.FC<RotaryLabelProps> = React.memo(
  ({ labelSlot, baseTen, scrollTenths, minTenths, maxTenths }) => {
    const labelVal = baseTen + labelSlot * 10;
    const inRange = labelVal >= minTenths && labelVal <= maxTenths;

    const labelStyle = useAnimatedStyle(() => {
      const dx = (labelSlot * 10 + (baseTen - scrollTenths.value)) * TICK_GAP;
      const maxDx = SCREEN_WIDTH * 0.58;
      const clampedDx = Math.max(-maxDx, Math.min(maxDx, dx));
      const dropY =
        ARC_RADIUS -
        Math.sqrt(Math.max(1, ARC_RADIUS * ARC_RADIUS - clampedDx * clampedDx));
      const rotateDeg = (clampedDx / ARC_RADIUS) * (180 / Math.PI);
      const opacity = inRange
        ? Math.max(0.15, 1 - Math.abs(clampedDx) / (SCREEN_WIDTH * 0.54))
        : 0;

      return {
        opacity,
        transform: [
          { translateX: dx },
          { translateY: dropY },
          { rotate: `${rotateDeg}deg` },
        ],
      };
    });

    return (
      <Animated.View style={[styles.dialLabelBox, labelStyle]} pointerEvents="none">
        <Text style={styles.tickLabel} numberOfLines={1}>
          {inRange ? String(Math.round(labelVal / 10)) : ''}
        </Text>
      </Animated.View>
    );
  }
);

export const WeightStep: React.FC<WeightStepProps> = ({
  weightKg,
  heightCm,
  unit,
  onChangeUnit,
  onChangeWeightKg,
}) => {
  const [barWidth, setBarWidth] = useState(SCREEN_WIDTH - 48);

  const minTenths = unit === 'kg' ? MIN_KG_TENTHS : MIN_LB_TENTHS;
  const maxTenths = unit === 'kg' ? MAX_KG_TENTHS : MAX_LB_TENTHS;

  const initialTenths = useMemo(() => {
    const raw =
      unit === 'kg'
        ? Math.round(weightKg * 10)
        : Math.round(weightKg * 2.20462 * 10);
    return Math.max(minTenths, Math.min(maxTenths, raw));
  }, [unit, minTenths, maxTenths]); // only recompute initial value when unit toggles

  const [displayTenths, setDisplayTenths] = useState<number>(initialTenths);
  const [baseTen, setBaseTen] = useState<number>(Math.round(initialTenths / 10) * 10);

  const scrollTenths = useSharedValue<number>(initialTenths);
  const startTenths = useSharedValue<number>(initialTenths);

  useEffect(() => {
    cancelAnimation(scrollTenths);
    scrollTenths.value = initialTenths;
    setDisplayTenths(initialTenths);
    setBaseTen(Math.round(initialTenths / 10) * 10);
  }, [unit, initialTenths, scrollTenths]);

  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitTenths = useCallback(
    (tenthsInt: number) => {
      const clamped = Math.max(minTenths, Math.min(maxTenths, tenthsInt));
      setDisplayTenths(clamped);
      const nextKg =
        unit === 'kg'
          ? clamped / 10
          : Math.round((clamped / 10 / 2.20462) * 10) / 10;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        onChangeWeightKg(nextKg);
      }, 90);
    },
    [minTenths, maxTenths, unit, onChangeWeightKg]
  );

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const handleUnitPress = useCallback(
    (nextUnit: 'lbs' | 'kg') => {
      if (nextUnit === unit) return;
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      const syncedKg =
        unit === 'kg'
          ? displayTenths / 10
          : Math.round((displayTenths / 10 / 2.20462) * 10) / 10;
      onChangeWeightKg(syncedKg);
      onChangeUnit(nextUnit);
    },
    [unit, displayTenths, onChangeWeightKg, onChangeUnit]
  );

  // Sync numeric readout only when integer tenth changes, and whole-kg labels every 10 tenths
  useAnimatedReaction(
    () => Math.round(scrollTenths.value),
    (curr, prev) => {
      if (curr !== prev) {
        runOnJS(commitTenths)(curr);
        const nextBase = Math.round(curr / 10) * 10;
        const prevBase = prev !== null ? Math.round(prev / 10) * 10 : null;
        if (nextBase !== prevBase) {
          runOnJS(setBaseTen)(nextBase);
        }
      }
    },
    [commitTenths]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-3, 3])
        .onBegin(() => {
          cancelAnimation(scrollTenths);
          startTenths.value = scrollTenths.value;
        })
        .onUpdate((e) => {
          const next = startTenths.value - e.translationX / TICK_GAP;
          scrollTenths.value = Math.max(minTenths, Math.min(maxTenths, next));
        })
        .onEnd((e) => {
          const velocityTenthsPerSec = -e.velocityX / TICK_GAP;
          if (Math.abs(velocityTenthsPerSec) > 3) {
            scrollTenths.value = withDecay(
              {
                velocity: velocityTenthsPerSec,
                deceleration: 0.994,
                clamp: [minTenths, maxTenths],
              },
              (finished) => {
                if (finished) {
                  scrollTenths.value = withSpring(Math.round(scrollTenths.value), {
                    damping: 22,
                    stiffness: 280,
                  });
                }
              }
            );
          } else {
            scrollTenths.value = withSpring(Math.round(scrollTenths.value), {
              damping: 22,
              stiffness: 280,
            });
          }
        }),
    [minTenths, maxTenths, scrollTenths, startTenths]
  );

  // UI-thread smooth BMI calculation & spring marker
  const liveKg = useMemo(
    () => (unit === 'kg' ? displayTenths / 10 : displayTenths / 10 / 2.20462),
    [displayTenths, unit]
  );

  const bmi = useMemo(() => {
    const hM = Math.max(1.0, heightCm / 100);
    return liveKg / (hM * hM);
  }, [liveKg, heightCm]);

  const bmiCategory = useMemo(() => {
    if (bmi < 18.5) return { label: 'Underweight', color: '#7C3AED' };
    if (bmi < 25) return { label: 'Normal', color: '#10B981' };
    if (bmi < 30) return { label: 'Overweight', color: '#D97706' };
    return { label: 'Obese', color: '#EA580C' };
  }, [bmi]);

  const markerStyle = useAnimatedStyle(() => {
    const valKg =
      unit === 'kg'
        ? scrollTenths.value / 10
        : scrollTenths.value / 10 / 2.20462;
    const hM = Math.max(1.0, heightCm / 100);
    const b = valKg / (hM * hM);
    let frac = 0.5;
    if (b <= 18.5) {
      frac = Math.max(0, (b - 12.5) / 6) * 0.25;
    } else if (b <= 25) {
      frac = 0.25 + ((b - 18.5) / 6.5) * 0.25;
    } else if (b <= 30) {
      frac = 0.5 + ((b - 25) / 5) * 0.25;
    } else {
      frac = 0.75 + Math.min(1, (b - 30) / 6) * 0.25;
    }
    const leftPx = Math.max(4, Math.min(barWidth - 14, frac * barWidth - 5));
    return { left: leftPx };
  });

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Your Current Weight</Text>
        <Text style={styles.subtitle}>
          We use your weight to tailor your fitness and nutrition plan
        </Text>

        {/* Segmented Pill Toggle [ lbs | kg ] */}
        <View style={styles.unitToggle}>
          {(['lbs', 'kg'] as const).map((u) => {
            const active = unit === u;
            return (
              <TouchableOpacity
                key={u}
                style={[styles.unitOption, active && styles.unitOptionActive]}
                onPress={() => handleUnitPress(u)}
                activeOpacity={0.8}
              >
                <Text style={[styles.unitText, active && styles.unitTextActive]}>{u}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Live BMI Status + Gauge */}
      <View style={styles.bmiSection}>
        <Text style={styles.bmiPrompt}>
          Your BMI ({bmi.toFixed(1)}) shows that you are{' '}
          <Text style={[styles.bmiStatusBold, { color: bmiCategory.color }]}>
            {bmiCategory.label}
          </Text>
        </Text>

        <View
          style={styles.bmiGaugeWrap}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        >
          <View style={styles.bmiNumbersRow}>
            {['15', '20', '25', '30'].map((n) => (
              <Text key={n} style={styles.bmiTickNum}>
                {n}
              </Text>
            ))}
          </View>

          <View style={styles.bmiBarContainer}>
            <View style={styles.bmiBarTrack}>
              <View
                style={[
                  styles.bmiSeg,
                  {
                    backgroundColor: '#C4B5FD',
                    borderTopLeftRadius: 4,
                    borderBottomLeftRadius: 4,
                  },
                ]}
              />
              <View style={[styles.bmiSeg, { backgroundColor: '#6EE7B7' }]} />
              <View style={[styles.bmiSeg, { backgroundColor: '#FDE047' }]} />
              <View
                style={[
                  styles.bmiSeg,
                  {
                    backgroundColor: '#FDBA74',
                    borderTopRightRadius: 4,
                    borderBottomRightRadius: 4,
                  },
                ]}
              />
            </View>
            <Animated.View style={[styles.bmiDot, markerStyle]} />
          </View>

          <View style={styles.bmiLabelsRow}>
            <Text style={styles.bmiLabelItem}>Underweight</Text>
            <Text style={styles.bmiLabelItem}>Normal</Text>
            <Text style={styles.bmiLabelItem}>Overweight</Text>
            <Text style={styles.bmiLabelItem}>Obese</Text>
          </View>
        </View>
      </View>

      {/* Large Centered Weight Readout + 120fps Rotary Curved Dial */}
      <View style={styles.rulerSection}>
        <View style={styles.readoutRow}>
          <Text style={styles.readoutValue}>{(displayTenths / 10).toFixed(1)}</Text>
          <Text style={styles.readoutUnit}>{unit}</Text>
        </View>

        <GestureDetector gesture={panGesture}>
          <View style={styles.dialContainer}>
            {/* Exact Circular Rim SVG Backdrop */}
            <Svg
              width={SCREEN_WIDTH}
              height={DIAL_HEIGHT}
              style={styles.dialBackdropSvg}
              pointerEvents="none"
            >
              <Circle
                cx={SCREEN_WIDTH / 2}
                cy={RIM_TOP + ARC_RADIUS}
                r={ARC_RADIUS}
                fill="#FFFFFF"
                stroke="#E2E6EE"
                strokeWidth={1.6}
              />
            </Svg>

            {/* Centered Purple Needle */}
            <View style={styles.centerNeedleWrap} pointerEvents="none">
              <View style={styles.needleDot} />
              <View style={styles.needleStem} />
            </View>

            {/* Fixed-Slot UI-Thread Circular Ticks */}
            <View style={styles.ticksLayer} pointerEvents="none">
              {TICK_SLOTS.map((slotOffset) => (
                <RotaryTick
                  key={slotOffset}
                  slotOffset={slotOffset}
                  scrollTenths={scrollTenths}
                  minTenths={minTenths}
                  maxTenths={maxTenths}
                />
              ))}

              {LABEL_SLOTS.map((labelSlot) => (
                <RotaryLabel
                  key={labelSlot}
                  labelSlot={labelSlot}
                  baseTen={baseTen}
                  scrollTenths={scrollTenths}
                  minTenths={minTenths}
                  maxTenths={maxTenths}
                />
              ))}
            </View>
          </View>
        </GestureDetector>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 18,
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 28,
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
    marginBottom: 18,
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

  // BMI Section
  bmiSection: {
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
  },
  bmiPrompt: {
    fontSize: 13.5,
    color: '#4B5563',
    fontWeight: '500',
    textAlign: 'center',
  },
  bmiStatusBold: {
    fontWeight: '700',
  },
  bmiGaugeWrap: {
    width: '100%',
    gap: 6,
  },
  bmiNumbersRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 14,
  },
  bmiTickNum: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  bmiBarContainer: {
    height: 16,
    justifyContent: 'center',
    position: 'relative',
  },
  bmiBarTrack: {
    height: 7,
    flexDirection: 'row',
    gap: 2,
  },
  bmiSeg: {
    flex: 1,
    height: '100%',
  },
  bmiDot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#111318',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    top: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  bmiLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bmiLabelItem: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '500',
    color: '#7A818E',
  },

  // Circular Rotary Dial Section
  rulerSection: {
    alignItems: 'center',
  },
  readoutRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginBottom: 4,
  },
  readoutValue: {
    fontSize: 34,
    fontWeight: '700',
    color: '#111318',
    letterSpacing: -0.6,
  },
  readoutUnit: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  dialContainer: {
    width: SCREEN_WIDTH,
    height: DIAL_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  dialBackdropSvg: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  centerNeedleWrap: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 4,
    top: 0,
    height: 78,
    width: 8,
    alignItems: 'center',
    zIndex: 10,
  },
  needleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#9D8DF2',
  },
  needleStem: {
    width: 2,
    flex: 1,
    backgroundColor: '#9D8DF2',
  },
  ticksLayer: {
    ...StyleSheet.absoluteFill,
  },
  tickBase: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 1,
    top: RIM_TOP + 12,
    borderRadius: 1,
  },
  dialLabelBox: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 22,
    top: RIM_TOP + 64,
    width: 44,
    alignItems: 'center',
  },
  tickLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
});

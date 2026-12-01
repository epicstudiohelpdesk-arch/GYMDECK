import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

const FLUTE_WIDTH = 12;
const EDGE_BEAM_HEIGHT = 44;
const EDGE_BEAM_TRAVEL_MS = 2800;
const EDGE_BEAM_PAUSE_MS = 650;
const EDGE_BEAM_INITIAL_DELAY_MS = 400;
const EDGE_SEQUENCE_RATIOS = [0.24, 0.78, 0.44, 0.88, 0.16, 0.62, 0.34, 0.71, 0.52];

interface LightBlobConfig {
  id: string;
  sizeW: number;
  sizeH: number;
  baseLeft?: number;
  baseRight?: number;
  baseTop?: number;
  baseBottom?: number;
  coreColor: string;
  midColor: string;
  coreOpacity: number;
  midOpacity: number;
  rangeX: [number, number];
  rangeY: [number, number];
  scaleRange: [number, number];
  durationX: number;
  durationY: number;
  initialDelay: number;
}

const AnimatedLightBlob: React.FC<{
  cfg: LightBlobConfig;
  gradId: string;
}> = ({ cfg, gradId }) => {
  const oscX = useRef(new Animated.Value(0)).current;
  const oscY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const sine = Easing.inOut(Easing.sin);

    const loopX = Animated.loop(
      Animated.sequence([
        Animated.timing(oscX, {
          toValue: 1,
          duration: cfg.durationX,
          easing: sine,
          useNativeDriver: true,
        }),
        Animated.timing(oscX, {
          toValue: 0,
          duration: cfg.durationX,
          easing: sine,
          useNativeDriver: true,
        }),
      ]),
    );

    const loopY = Animated.loop(
      Animated.sequence([
        Animated.timing(oscY, {
          toValue: 1,
          duration: cfg.durationY,
          easing: sine,
          useNativeDriver: true,
        }),
        Animated.timing(oscY, {
          toValue: 0,
          duration: cfg.durationY,
          easing: sine,
          useNativeDriver: true,
        }),
      ]),
    );

    const timer = setTimeout(() => {
      loopX.start();
      loopY.start();
    }, cfg.initialDelay);

    return () => {
      clearTimeout(timer);
      loopX.stop();
      loopY.stop();
    };
  }, [cfg.durationX, cfg.durationY, cfg.initialDelay, oscX, oscY]);

  const translateX = oscX.interpolate({
    inputRange: [0, 1],
    outputRange: cfg.rangeX,
  });

  const translateY = oscY.interpolate({
    inputRange: [0, 1],
    outputRange: cfg.rangeY,
  });

  const scale = oscX.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [cfg.scaleRange[0], cfg.scaleRange[1], cfg.scaleRange[0]],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: cfg.sizeW,
          height: cfg.sizeH,
          left: cfg.baseLeft,
          right: cfg.baseRight,
          top: cfg.baseTop,
          bottom: cfg.baseBottom,
          transform: [{ translateX }, { translateY }, { scale }],
        },
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={gradId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={cfg.coreColor} stopOpacity={cfg.coreOpacity} />
            <Stop offset="42%" stopColor={cfg.midColor} stopOpacity={cfg.midOpacity} />
            <Stop offset="76%" stopColor="#5C2810" stopOpacity={cfg.midOpacity * 0.35} />
            <Stop offset="100%" stopColor="#5C2810" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradId})`} />
      </Svg>
    </Animated.View>
  );
};

interface SingleEdgeBeamProps {
  fluteCount: number;
  headerHeight: number;
  uid: string;
}

/**
 * Single thin bright specular beam that travels top-to-bottom along one
 * flute edge at a time, pauses for a few seconds, then appears on another flute.
 */
const SingleFluteEdgeBeam: React.FC<SingleEdgeBeamProps> = ({
  fluteCount,
  headerHeight,
  uid,
}) => {
  const stepRef = useRef(0);
  const [activeFluteIdx, setActiveFluteIdx] = useState(() =>
    Math.max(2, Math.min(Math.max(fluteCount - 3, 2), Math.round(EDGE_SEQUENCE_RATIOS[0] * fluteCount))),
  );

  const translateY = useRef(new Animated.Value(-EDGE_BEAM_HEIGHT)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerHeightRef = useRef(headerHeight);
  const fluteCountRef = useRef(fluteCount);

  headerHeightRef.current = headerHeight;
  fluteCountRef.current = fluteCount;

  useEffect(() => {
    let cancelled = false;

    const runBeamPass = () => {
      if (cancelled) return;
      const targetBotY = headerHeightRef.current + 12;

      translateY.setValue(-EDGE_BEAM_HEIGHT);
      opacity.setValue(0);

      const anim = Animated.parallel([
        Animated.timing(translateY, {
          toValue: targetBotY,
          duration: EDGE_BEAM_TRAVEL_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.delay(EDGE_BEAM_TRAVEL_MS - 740),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 420,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]);

      activeAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (!finished || cancelled) return;

        stepRef.current = (stepRef.current + 1) % EDGE_SEQUENCE_RATIOS.length;
        const count = Math.max(fluteCountRef.current, 6);
        const ratio = EDGE_SEQUENCE_RATIOS[stepRef.current];
        const nextIdx = Math.max(2, Math.min(count - 3, Math.round(ratio * count)));
        setActiveFluteIdx(nextIdx);

        timerRef.current = setTimeout(() => {
          runBeamPass();
        }, EDGE_BEAM_PAUSE_MS);
      });
    };

    timerRef.current = setTimeout(() => {
      runBeamPass();
    }, EDGE_BEAM_INITIAL_DELAY_MS);

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      activeAnimRef.current?.stop();
    };
  }, [translateY, opacity]);

  const glowGradId = `fluteEdgeGlow_${uid}`;
  const coreGradId = `fluteEdgeCore_${uid}`;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: activeFluteIdx * FLUTE_WIDTH - 4.5,
        top: 0,
        bottom: 0,
        width: 9,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          width: 9,
          height: EDGE_BEAM_HEIGHT,
          opacity,
          transform: [{ translateY }],
        }}
      >
        <Svg width={9} height={EDGE_BEAM_HEIGHT} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={glowGradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FB923C" stopOpacity="0" />
              <Stop offset="52%" stopColor="#FB923C" stopOpacity="0.28" />
              <Stop offset="82%" stopColor="#FDBA74" stopOpacity="0.46" />
              <Stop offset="95%" stopColor="#FFEDD5" stopOpacity="0.24" />
              <Stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id={coreGradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FDBA74" stopOpacity="0" />
              <Stop offset="48%" stopColor="#FDBA74" stopOpacity="0.45" />
              <Stop offset="80%" stopColor="#FFF7ED" stopOpacity="0.95" />
              <Stop offset="92%" stopColor="#FFFFFF" stopOpacity="0.88" />
              <Stop offset="100%" stopColor="#FDBA74" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="2" y="0" width="5" height={EDGE_BEAM_HEIGHT} rx="2.5" fill={`url(#${glowGradId})`} />
          <Rect x="3.75" y="0" width="1.5" height={EDGE_BEAM_HEIGHT} rx="0.75" fill={`url(#${coreGradId})`} />
        </Svg>
      </Animated.View>
    </View>
  );
};

/**
 * Architectural vertical fluted charcoal background with animated, GPU-driven
 * burnt-amber light blobs and a single thin specular beam traveling down one
 * flute edge at a time.
 */
export const FlutedHeaderBackground: React.FC = () => {
  const { width } = useWindowDimensions();
  const safeWidth = Math.max(width, 320);
  const [headerHeight, setHeaderHeight] = useState(240);
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const handleLayout = (e: LayoutChangeEvent) => {
    const nextH = Math.ceil(e.nativeEvent.layout.height);
    if (nextH > 40 && Math.abs(nextH - headerHeight) > 4) {
      setHeaderHeight(nextH);
    }
  };

  const fluteIndices = useMemo(() => {
    const count = Math.ceil(safeWidth / FLUTE_WIDTH) + 1;
    return Array.from({ length: count }, (_, i) => i);
  }, [safeWidth]);

  const blobs = useMemo<LightBlobConfig[]>(
    () => [
      {
        id: 'topRight',
        sizeW: 280,
        sizeH: 210,
        baseRight: -70,
        baseTop: -65,
        coreColor: '#E87735',
        midColor: '#A64B1F',
        coreOpacity: 0.56,
        midOpacity: 0.32,
        rangeX: [12, -Math.round(safeWidth * 0.34)],
        rangeY: [-8, 52],
        scaleRange: [0.96, 1.15],
        durationX: 5400,
        durationY: 4100,
        initialDelay: 0,
      },
      {
        id: 'botLeft',
        sizeW: 300,
        sizeH: 220,
        baseLeft: -75,
        baseBottom: -75,
        coreColor: '#DF6D2D',
        midColor: '#99431A',
        coreOpacity: 0.54,
        midOpacity: 0.30,
        rangeX: [-10, Math.round(safeWidth * 0.36)],
        rangeY: [10, -58],
        scaleRange: [0.95, 1.16],
        durationX: 6200,
        durationY: 4700,
        initialDelay: 150,
      },
      {
        id: 'centerFlow',
        sizeW: 250,
        sizeH: 185,
        baseLeft: Math.round(safeWidth * 0.14),
        baseTop: -38,
        coreColor: '#F28540',
        midColor: '#AC4E20',
        coreOpacity: 0.38,
        midOpacity: 0.20,
        rangeX: [-45, Math.round(safeWidth * 0.32)],
        rangeY: [-10, 48],
        scaleRange: [0.9, 1.14],
        durationX: 7100,
        durationY: 5300,
        initialDelay: 300,
      },
      {
        id: 'botRight',
        sizeW: 230,
        sizeH: 180,
        baseRight: -55,
        baseBottom: -55,
        coreColor: '#C95E26',
        midColor: '#7F3615',
        coreOpacity: 0.42,
        midOpacity: 0.22,
        rangeX: [15, -Math.round(safeWidth * 0.28)],
        rangeY: [8, -46],
        scaleRange: [0.92, 1.12],
        durationX: 5800,
        durationY: 4400,
        initialDelay: 220,
      },
    ],
    [safeWidth],
  );

  const ids = {
    vignette: `fluteVignette_${uid}`,
    rib: `fluteRibShade_${uid}`,
  };

  return (
    <View
      onLayout={handleLayout}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#191614' }]}
      pointerEvents="none"
    >
      {/* Layer 1: GPU-Animated Flowing Warm Amber Light Blobs */}
      {blobs.map((blob) => (
        <AnimatedLightBlob
          key={blob.id}
          cfg={blob}
          gradId={`fluteBlob_${blob.id}_${uid}`}
        />
      ))}

      {/* Layer 2: Crisp Vertical Architectural Fluted Ribs Refracting the Light */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={ids.rib} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#080605" stopOpacity="0.40" />
            <Stop offset="16%" stopColor="#120E0B" stopOpacity="0.18" />
            <Stop offset="36%" stopColor="#FFE4CC" stopOpacity="0.05" />
            <Stop offset="52%" stopColor="#FFEBDC" stopOpacity="0.09" />
            <Stop offset="68%" stopColor="#FFE0C6" stopOpacity="0.045" />
            <Stop offset="84%" stopColor="#0E0A08" stopOpacity="0.24" />
            <Stop offset="100%" stopColor="#080605" stopOpacity="0.40" />
          </LinearGradient>

          <LinearGradient id={ids.vignette} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity="0.16" />
            <Stop offset="26%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="86%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.10" />
          </LinearGradient>
        </Defs>

        {fluteIndices.map((idx) => (
          <Rect
            key={idx}
            x={idx * FLUTE_WIDTH}
            y="0"
            width={FLUTE_WIDTH}
            height="100%"
            fill={`url(#${ids.rib})`}
          />
        ))}

        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${ids.vignette})`} />
      </Svg>

      {/* Layer 3: Single Thin Bright Specular Beam Traveling One Flute Edge at a Time */}
      <SingleFluteEdgeBeam
        fluteCount={fluteIndices.length}
        headerHeight={headerHeight}
        uid={uid}
      />
    </View>
  );
};

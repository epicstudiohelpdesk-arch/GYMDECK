import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

const FLUTE_WIDTH = 12;
const EDGE_BEAM_HEIGHT = 44;

interface BeamTrackProfile {
  initialDelayMs: number;
  sectionTravelMs: number;
  headerTravelMs: number;
  ratios: readonly number[];
  pauseGapsMs: readonly number[];
}

const BEAM_TRACK_PROFILES: readonly BeamTrackProfile[] = [
  {
    initialDelayMs: 120,
    sectionTravelMs: 4200,
    headerTravelMs: 2500,
    ratios: [0.22, 0.74, 0.42, 0.86, 0.16, 0.60, 0.34, 0.78],
    pauseGapsMs: [280, 620, 410, 880, 340, 740],
  },
  {
    initialDelayMs: 460,
    sectionTravelMs: 4700,
    headerTravelMs: 2850,
    ratios: [0.68, 0.18, 0.82, 0.38, 0.56, 0.26, 0.90, 0.48],
    pauseGapsMs: [450, 920, 320, 1150, 540, 380],
  },
  {
    initialDelayMs: 940,
    sectionTravelMs: 4450,
    headerTravelMs: 2680,
    ratios: [0.46, 0.84, 0.28, 0.64, 0.14, 0.72, 0.50, 0.32],
    pauseGapsMs: [780, 360, 1280, 490, 860, 420],
  },
];

const pickOpenFluteIdx = (
  ratio: number,
  fluteCount: number,
  occupied: number[],
): number => {
  const count = Math.max(fluteCount, 8);
  const minIdx = 2;
  const maxIdx = Math.max(minIdx, count - 3);
  const base = Math.max(minIdx, Math.min(maxIdx, Math.round(ratio * count)));

  for (let offset = 0; offset <= maxIdx - minIdx; offset++) {
    const candidates =
      offset === 0
        ? [base]
        : [
            Math.min(maxIdx, base + offset * 3),
            Math.max(minIdx, base - offset * 3),
          ];
    for (const candidate of candidates) {
      if (occupied.every((o) => Math.abs(candidate - o) >= 3)) {
        return candidate;
      }
    }
  }
  return base;
};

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
  /** Optional shared oscillators so bridge blobs stay locked across header/section boundary */
  sharedOsc?: { x: Animated.Value; y: Animated.Value };
}

export interface FluteBeamSlot {
  y: Animated.Value;
  opacity: Animated.Value;
  fluteIdx: number;
}

export interface FlutedBackdropSync {
  headerHeight: number;
  setHeaderHeight: (h: number) => void;
  sectionHeight: number;
  setSectionHeight: (h: number) => void;
  beamTracks: FluteBeamSlot[];
  bridgeLeftOsc: { x: Animated.Value; y: Animated.Value };
  bridgeRightOsc: { x: Animated.Value; y: Animated.Value };
}

const useOscillatorPair = (durationX: number, durationY: number, initialDelay: number) => {
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const sine = Easing.inOut(Easing.sin);

    const loopX = Animated.loop(
      Animated.sequence([
        Animated.timing(x, {
          toValue: 1,
          duration: durationX,
          easing: sine,
          useNativeDriver: true,
        }),
        Animated.timing(x, {
          toValue: 0,
          duration: durationX,
          easing: sine,
          useNativeDriver: true,
        }),
      ]),
    );

    const loopY = Animated.loop(
      Animated.sequence([
        Animated.timing(y, {
          toValue: 1,
          duration: durationY,
          easing: sine,
          useNativeDriver: true,
        }),
        Animated.timing(y, {
          toValue: 0,
          duration: durationY,
          easing: sine,
          useNativeDriver: true,
        }),
      ]),
    );

    const timer = setTimeout(() => {
      loopX.start();
      loopY.start();
    }, initialDelay);

    return () => {
      clearTimeout(timer);
      loopX.stop();
      loopY.stop();
    };
  }, [durationX, durationY, initialDelay, x, y]);

  return useMemo(() => ({ x, y }), [x, y]);
};

/**
 * Shared synchronization controller so the header and the TODAY'S OPERATIONS
 * section beneath it share continuous bridging orange blobs and 1-3 staggered
 * simultaneous vertical edge beams crossing seamlessly from header to section.
 */
export function useFlutedBackdropSync(
  hasSection: boolean,
  enabled = true,
): FlutedBackdropSync {
  const { width } = useWindowDimensions();
  const fluteCount = Math.ceil(Math.max(width, 320) / FLUTE_WIDTH) + 1;

  const [headerHeight, setHeaderHeight] = useState(236);
  const [sectionHeight, setSectionHeight] = useState(275);
  const [trackFlutes, setTrackFlutes] = useState<[number, number, number]>(() => {
    const f0 = pickOpenFluteIdx(BEAM_TRACK_PROFILES[0].ratios[0], fluteCount, []);
    const f1 = pickOpenFluteIdx(BEAM_TRACK_PROFILES[1].ratios[0], fluteCount, [f0]);
    const f2 = pickOpenFluteIdx(BEAM_TRACK_PROFILES[2].ratios[0], fluteCount, [f0, f1]);
    return [f0, f1, f2];
  });

  const beamY0 = useRef(new Animated.Value(-EDGE_BEAM_HEIGHT)).current;
  const beamY1 = useRef(new Animated.Value(-EDGE_BEAM_HEIGHT)).current;
  const beamY2 = useRef(new Animated.Value(-EDGE_BEAM_HEIGHT)).current;

  const beamOp0 = useRef(new Animated.Value(0)).current;
  const beamOp1 = useRef(new Animated.Value(0)).current;
  const beamOp2 = useRef(new Animated.Value(0)).current;

  const trackFlutesRef = useRef(trackFlutes);
  trackFlutesRef.current = trackFlutes;

  const headerHeightRef = useRef(headerHeight);
  const sectionHeightRef = useRef(sectionHeight);
  const hasSectionRef = useRef(hasSection);
  const fluteCountRef = useRef(fluteCount);

  headerHeightRef.current = headerHeight;
  sectionHeightRef.current = sectionHeight;
  hasSectionRef.current = hasSection;
  fluteCountRef.current = fluteCount;

  const bridgeLeftOsc = useOscillatorPair(6000, 4600, 100);
  const bridgeRightOsc = useOscillatorPair(5600, 4300, 220);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const ys = [beamY0, beamY1, beamY2];
    const ops = [beamOp0, beamOp1, beamOp2];
    const anims: (Animated.CompositeAnimation | null)[] = [null, null, null];
    const timers: (ReturnType<typeof setTimeout> | null)[] = [null, null, null];
    const steps = [0, 0, 0];
    const pauseSteps = [0, 0, 0];

    const runTrackPass = (trackIdx: number) => {
      if (cancelled) return;
      const profile = BEAM_TRACK_PROFILES[trackIdx];
      const yVal = ys[trackIdx];
      const opVal = ops[trackIdx];

      const includeSection = hasSectionRef.current;
      const targetBotY = includeSection
        ? headerHeightRef.current + sectionHeightRef.current + 12
        : headerHeightRef.current + 12;
      const travelMs = includeSection ? profile.sectionTravelMs : profile.headerTravelMs;

      yVal.setValue(-EDGE_BEAM_HEIGHT);
      opVal.setValue(0);

      const anim = Animated.parallel([
        Animated.timing(yVal, {
          toValue: targetBotY,
          duration: travelMs,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(opVal, {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.delay(Math.max(200, travelMs - 700)),
          Animated.timing(opVal, {
            toValue: 0,
            duration: 400,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]);

      anims[trackIdx] = anim;
      anim.start(({ finished }) => {
        if (!finished || cancelled) return;

        steps[trackIdx] = (steps[trackIdx] + 1) % profile.ratios.length;
        const ratio = profile.ratios[steps[trackIdx]];
        const occupied = trackFlutesRef.current.filter((_, idx) => idx !== trackIdx);
        const nextFlute = pickOpenFluteIdx(ratio, fluteCountRef.current, occupied);

        setTrackFlutes((prev) => {
          const next: [number, number, number] = [...prev];
          next[trackIdx] = nextFlute;
          return next;
        });

        const gapMs = profile.pauseGapsMs[pauseSteps[trackIdx] % profile.pauseGapsMs.length];
        pauseSteps[trackIdx] += 1;

        timers[trackIdx] = setTimeout(() => {
          runTrackPass(trackIdx);
        }, gapMs);
      });
    };

    BEAM_TRACK_PROFILES.forEach((profile, idx) => {
      timers[idx] = setTimeout(() => {
        runTrackPass(idx);
      }, profile.initialDelayMs);
    });

    return () => {
      cancelled = true;
      timers.forEach((t) => {
        if (t) clearTimeout(t);
      });
      anims.forEach((a) => a?.stop());
    };
  }, [enabled, beamY0, beamY1, beamY2, beamOp0, beamOp1, beamOp2]);

  const beamTracks = useMemo<FluteBeamSlot[]>(
    () => [
      { y: beamY0, opacity: beamOp0, fluteIdx: trackFlutes[0] },
      { y: beamY1, opacity: beamOp1, fluteIdx: trackFlutes[1] },
      { y: beamY2, opacity: beamOp2, fluteIdx: trackFlutes[2] },
    ],
    [beamY0, beamY1, beamY2, beamOp0, beamOp1, beamOp2, trackFlutes],
  );

  return useMemo(
    () => ({
      headerHeight,
      setHeaderHeight,
      sectionHeight,
      setSectionHeight,
      beamTracks,
      bridgeLeftOsc,
      bridgeRightOsc,
    }),
    [headerHeight, sectionHeight, beamTracks, bridgeLeftOsc, bridgeRightOsc],
  );
}

const AnimatedLightBlob: React.FC<{
  cfg: LightBlobConfig;
  gradId: string;
}> = ({ cfg, gradId }) => {
  const localOscX = useRef(new Animated.Value(0)).current;
  const localOscY = useRef(new Animated.Value(0)).current;

  const oscX = cfg.sharedOsc ? cfg.sharedOsc.x : localOscX;
  const oscY = cfg.sharedOsc ? cfg.sharedOsc.y : localOscY;

  useEffect(() => {
    if (cfg.sharedOsc) return;
    const sine = Easing.inOut(Easing.sin);

    const loopX = Animated.loop(
      Animated.sequence([
        Animated.timing(localOscX, {
          toValue: 1,
          duration: cfg.durationX,
          easing: sine,
          useNativeDriver: true,
        }),
        Animated.timing(localOscX, {
          toValue: 0,
          duration: cfg.durationX,
          easing: sine,
          useNativeDriver: true,
        }),
      ]),
    );

    const loopY = Animated.loop(
      Animated.sequence([
        Animated.timing(localOscY, {
          toValue: 1,
          duration: cfg.durationY,
          easing: sine,
          useNativeDriver: true,
        }),
        Animated.timing(localOscY, {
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
  }, [cfg.sharedOsc, cfg.durationX, cfg.durationY, cfg.initialDelay, localOscX, localOscY]);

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
  activeFluteIdx: number;
  translateY: Animated.AnimatedInterpolation<number> | Animated.Value;
  opacity: Animated.Value;
  uid: string;
}

const SingleFluteEdgeBeam: React.FC<SingleEdgeBeamProps> = ({
  activeFluteIdx,
  translateY,
  opacity,
  uid,
}) => {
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
              <Stop offset="52%" stopColor="#FB923C" stopOpacity="0.30" />
              <Stop offset="82%" stopColor="#FDBA74" stopOpacity="0.48" />
              <Stop offset="95%" stopColor="#FFEDD5" stopOpacity="0.26" />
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

export interface FlutedHeaderBackgroundProps {
  /** 'header' renders the upper portion; 'section' extends below; 'fill' fills the pull-to-refresh gap seamlessly. */
  variant?: 'header' | 'section' | 'fill';
  /** Optional shared sync controller from useFlutedBackdropSync() to bridge header + section seamlessly. */
  sync?: FlutedBackdropSync;
}

/**
 * Architectural vertical fluted charcoal background with animated, GPU-driven
 * bright amber light blobs and a single thin specular beam traveling down one
 * flute edge at a time across both the header and connected operations section.
 */
export const FlutedHeaderBackground: React.FC<FlutedHeaderBackgroundProps> = React.memo(({
  variant = 'header',
  sync,
}) => {
  const isHeader = variant === 'header';
  const isFill = variant === 'fill';
  const { width } = useWindowDimensions();
  const safeWidth = Math.max(width, 320);
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  // Fallback standalone sync for screens like finance.tsx that only render a header
  const [localHeaderH, setLocalHeaderH] = useState(236);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({
    w: safeWidth,
    h: isFill ? 840 : isHeader ? 236 : 320,
  });
  const standaloneSync = useFlutedBackdropSync(false, !sync && !isFill);
  const activeSync = sync ?? standaloneSync;

  useEffect(() => {
    if (!sync && !isFill) {
      standaloneSync.setHeaderHeight(localHeaderH);
    }
  }, [sync, isFill, standaloneSync, localHeaderH]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const nextW = Math.ceil(e.nativeEvent.layout.width);
    const nextH = Math.ceil(e.nativeEvent.layout.height);
    if (nextW > 0 && nextH > 40 && (Math.abs(nextW - canvasSize.w) > 1 || Math.abs(nextH - canvasSize.h) > 1)) {
      setCanvasSize({ w: nextW, h: nextH });
    }
    if (isFill || nextH <= 40) return;
    if (isHeader) {
      if (sync) {
        if (Math.abs(nextH - sync.headerHeight) > 2) sync.setHeaderHeight(nextH);
      } else if (Math.abs(nextH - localHeaderH) > 2) {
        setLocalHeaderH(nextH);
      }
    } else if (sync && Math.abs(nextH - sync.sectionHeight) > 2) {
      sync.setSectionHeight(nextH);
    }
  };

  const fluteIndices = useMemo(() => {
    const count = Math.ceil(safeWidth / FLUTE_WIDTH) + 1;
    return Array.from({ length: count }, (_, i) => i);
  }, [safeWidth]);

  const blobs = useMemo<LightBlobConfig[]>(() => {
    if (isFill) {
      const h = activeSync.headerHeight;
      const secH = activeSync.sectionHeight;
      return [
        {
          id: 'fillBridgeLeft',
          sizeW: 320,
          sizeH: 250,
          baseLeft: -60,
          baseTop: h - 125,
          coreColor: '#E87735',
          midColor: '#A64B1F',
          coreOpacity: 0.58,
          midOpacity: 0.34,
          rangeX: [-12, Math.round(safeWidth * 0.36)],
          rangeY: [-18, 28],
          scaleRange: [0.96, 1.14],
          durationX: 6000,
          durationY: 4600,
          initialDelay: 100,
          sharedOsc: activeSync.bridgeLeftOsc,
        },
        {
          id: 'fillBridgeRight',
          sizeW: 280,
          sizeH: 230,
          baseRight: -50,
          baseTop: h - 115,
          coreColor: '#DF6D2D',
          midColor: '#98431C',
          coreOpacity: 0.52,
          midOpacity: 0.28,
          rangeX: [12, -Math.round(safeWidth * 0.32)],
          rangeY: [-16, 26],
          scaleRange: [0.94, 1.12],
          durationX: 5600,
          durationY: 4300,
          initialDelay: 220,
          sharedOsc: activeSync.bridgeRightOsc,
        },
        {
          id: 'fillMidGlow',
          sizeW: 300,
          sizeH: 210,
          baseLeft: Math.round(safeWidth * 0.16),
          baseTop: h + 45,
          coreColor: '#F28540',
          midColor: '#B55424',
          coreOpacity: 0.46,
          midOpacity: 0.24,
          rangeX: [-40, Math.round(safeWidth * 0.28)],
          rangeY: [-20, 32],
          scaleRange: [0.94, 1.15],
          durationX: 6400,
          durationY: 4900,
          initialDelay: 180,
        },
        {
          id: 'fillBotRight',
          sizeW: 280,
          sizeH: 200,
          baseRight: -55,
          baseTop: h + secH - 160,
          coreColor: '#EB7836',
          midColor: '#A1481E',
          coreOpacity: 0.38,
          midOpacity: 0.20,
          rangeX: [10, -Math.round(safeWidth * 0.38)],
          rangeY: [8, -42],
          scaleRange: [0.94, 1.14],
          durationX: 5900,
          durationY: 4500,
          initialDelay: 260,
        },
        {
          id: 'fillBotLeft',
          sizeW: 260,
          sizeH: 185,
          baseLeft: -55,
          baseTop: h + secH - 145,
          coreColor: '#D96B2D',
          midColor: '#8E3E19',
          coreOpacity: 0.34,
          midOpacity: 0.17,
          rangeX: [-8, Math.round(safeWidth * 0.30)],
          rangeY: [8, -36],
          scaleRange: [0.95, 1.12],
          durationX: 6700,
          durationY: 5100,
          initialDelay: 80,
        },
      ];
    }

    if (isHeader) {
      return [
        {
          id: 'topRight',
          sizeW: 290,
          sizeH: 220,
          baseRight: -70,
          baseTop: -65,
          coreColor: '#EC7D3A',
          midColor: '#AE4E21',
          coreOpacity: 0.58,
          midOpacity: 0.34,
          rangeX: [12, -Math.round(safeWidth * 0.34)],
          rangeY: [-8, 52],
          scaleRange: [0.96, 1.15],
          durationX: 5400,
          durationY: 4100,
          initialDelay: 0,
        },
        {
          id: 'centerFlow',
          sizeW: 260,
          sizeH: 190,
          baseLeft: Math.round(safeWidth * 0.14),
          baseTop: -38,
          coreColor: '#F28540',
          midColor: '#B45222',
          coreOpacity: 0.42,
          midOpacity: 0.22,
          rangeX: [-45, Math.round(safeWidth * 0.32)],
          rangeY: [-10, 48],
          scaleRange: [0.9, 1.14],
          durationX: 7100,
          durationY: 5300,
          initialDelay: 300,
        },
        {
          id: 'bridgeLeft',
          sizeW: 320,
          sizeH: 250,
          baseLeft: -60,
          baseBottom: -125,
          coreColor: '#E87735',
          midColor: '#A64B1F',
          coreOpacity: 0.58,
          midOpacity: 0.34,
          rangeX: [-12, Math.round(safeWidth * 0.36)],
          rangeY: [-18, 28],
          scaleRange: [0.96, 1.14],
          durationX: 6000,
          durationY: 4600,
          initialDelay: 100,
          sharedOsc: activeSync.bridgeLeftOsc,
        },
        {
          id: 'bridgeRight',
          sizeW: 280,
          sizeH: 230,
          baseRight: -50,
          baseBottom: -115,
          coreColor: '#DF6D2D',
          midColor: '#98431C',
          coreOpacity: 0.52,
          midOpacity: 0.28,
          rangeX: [12, -Math.round(safeWidth * 0.32)],
          rangeY: [-16, 26],
          scaleRange: [0.94, 1.12],
          durationX: 5600,
          durationY: 4300,
          initialDelay: 220,
          sharedOsc: activeSync.bridgeRightOsc,
        },
      ];
    }

    // Section blobs: exact bridging blobs at top + bright lower warm amber flows
    return [
      {
        id: 'bridgeLeftSec',
        sizeW: 320,
        sizeH: 250,
        baseLeft: -60,
        baseTop: -125,
        coreColor: '#E87735',
        midColor: '#A64B1F',
        coreOpacity: 0.58,
        midOpacity: 0.34,
        rangeX: [-12, Math.round(safeWidth * 0.36)],
        rangeY: [-18, 28],
        scaleRange: [0.96, 1.14],
        durationX: 6000,
        durationY: 4600,
        initialDelay: 100,
        sharedOsc: activeSync.bridgeLeftOsc,
      },
      {
        id: 'bridgeRightSec',
        sizeW: 280,
        sizeH: 230,
        baseRight: -50,
        baseTop: -115,
        coreColor: '#DF6D2D',
        midColor: '#98431C',
        coreOpacity: 0.52,
        midOpacity: 0.28,
        rangeX: [12, -Math.round(safeWidth * 0.32)],
        rangeY: [-16, 26],
        scaleRange: [0.94, 1.12],
        durationX: 5600,
        durationY: 4300,
        initialDelay: 220,
        sharedOsc: activeSync.bridgeRightOsc,
      },
      {
        id: 'secMidGlow',
        sizeW: 300,
        sizeH: 210,
        baseLeft: Math.round(safeWidth * 0.16),
        baseTop: 45,
        coreColor: '#F28540',
        midColor: '#B55424',
        coreOpacity: 0.46,
        midOpacity: 0.24,
        rangeX: [-40, Math.round(safeWidth * 0.28)],
        rangeY: [-20, 32],
        scaleRange: [0.94, 1.15],
        durationX: 6400,
        durationY: 4900,
        initialDelay: 180,
      },
      {
        id: 'secBotRight',
        sizeW: 280,
        sizeH: 210,
        baseRight: -55,
        baseBottom: -65,
        coreColor: '#EB7836',
        midColor: '#A1481E',
        coreOpacity: 0.54,
        midOpacity: 0.30,
        rangeX: [10, -Math.round(safeWidth * 0.38)],
        rangeY: [10, -45],
        scaleRange: [0.94, 1.16],
        durationX: 5900,
        durationY: 4500,
        initialDelay: 260,
      },
      {
        id: 'secBotLeft',
        sizeW: 260,
        sizeH: 195,
        baseLeft: -55,
        baseBottom: -65,
        coreColor: '#D96B2D',
        midColor: '#8E3E19',
        coreOpacity: 0.48,
        midOpacity: 0.26,
        rangeX: [-8, Math.round(safeWidth * 0.30)],
        rangeY: [12, -38],
        scaleRange: [0.95, 1.14],
        durationX: 6700,
        durationY: 5100,
        initialDelay: 80,
      },
    ];
  }, [
    isHeader,
    isFill,
    safeWidth,
    activeSync.headerHeight,
    activeSync.sectionHeight,
    activeSync.bridgeLeftOsc,
    activeSync.bridgeRightOsc,
  ]);

  const sectionBeamYs = useMemo(
    () => activeSync.beamTracks.map((t) => Animated.subtract(t.y, activeSync.headerHeight)),
    [activeSync.beamTracks, activeSync.headerHeight],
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
      {/* Layer 1: GPU-Animated Flowing Bright Amber Light Blobs */}
      {blobs.map((blob) => (
        <AnimatedLightBlob
          key={blob.id}
          cfg={blob}
          gradId={`fluteBlob_${blob.id}_${uid}`}
        />
      ))}

      {/* Layer 2: Crisp Vertical Architectural Fluted Ribs Refracting the Light */}
      <Svg style={StyleSheet.absoluteFill} width={canvasSize.w} height={canvasSize.h}>
        <Defs>
          <LinearGradient id={ids.rib} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#080605" stopOpacity="0.44" />
            <Stop offset="16%" stopColor="#120E0B" stopOpacity="0.18" />
            <Stop offset="36%" stopColor="#FFE4CC" stopOpacity="0.06" />
            <Stop offset="52%" stopColor="#FFEBDC" stopOpacity="0.11" />
            <Stop offset="68%" stopColor="#FFE0C6" stopOpacity="0.05" />
            <Stop offset="84%" stopColor="#0E0A08" stopOpacity="0.25" />
            <Stop offset="100%" stopColor="#080605" stopOpacity="0.44" />
          </LinearGradient>

          <LinearGradient id={ids.vignette} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity={isHeader ? '0.16' : '0'} />
            <Stop offset="26%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {fluteIndices.map((idx) => (
          <Rect
            key={idx}
            x={idx * FLUTE_WIDTH}
            y="0"
            width={FLUTE_WIDTH}
            height={canvasSize.h}
            fill={`url(#${ids.rib})`}
          />
        ))}

        <Rect x="0" y="0" width={canvasSize.w} height={canvasSize.h} fill={`url(#${ids.vignette})`} />
      </Svg>

      {/* Layer 3: 1-3 Staggered Simultaneous Specular Beams Crossing Header -> Pull-to-Refresh -> Section */}
      {activeSync.beamTracks.map((track, idx) => (
        <SingleFluteEdgeBeam
          key={idx}
          activeFluteIdx={track.fluteIdx}
          translateY={isHeader || isFill ? track.y : sectionBeamYs[idx]}
          opacity={track.opacity}
          uid={`${uid}_${variant}_b${idx}`}
        />
      ))}
    </View>
  );
});

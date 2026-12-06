/**
 * GymDeck Member Mobile - Ultra-Smooth 60fps Reanimated Studio Exercise Player
 * Renders high-resolution transparent PNG keyframes on an illuminated studio stage
 * with GPU-composited Reanimated cross-dissolve + motion continuity and fullscreen HD viewer.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  StatusBar,
  ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  Easing,
  SharedValue,
} from 'react-native-reanimated';
import { Play, Pause, Maximize2, X, Gauge } from 'lucide-react-native';
import { getTutorialFrames } from '../../services/ai/tutorialFrames';

const PHASE_LABELS = ['Start', 'Descent', 'Peak', 'Return'];

interface StageLayerProps {
  source: ImageSourcePropType;
  index: number;
  progress: SharedValue<number>;
  manualFrame: number | null;
}

function StageFrameLayer({ source, index, progress, manualFrame }: StageLayerProps) {
  const animStyle = useAnimatedStyle(() => {
    'worklet';
    let opacity = 0;
    let scale = 1;

    if (manualFrame !== null) {
      opacity = manualFrame === index ? 1 : 0;
    } else {
      const t = progress.value % 4;
      const diff = Math.abs(t - index);
      const d = Math.min(diff, 4 - diff);

      if (d <= 0.28) {
        opacity = 1;
      } else if (d < 0.78) {
        const u = (d - 0.28) / 0.5;
        opacity = 1 - u * u * (3 - 2 * u);
      } else {
        opacity = 0;
      }

      // Subtle continuous 60fps biomechanical momentum
      scale = 1 + 0.014 * Math.sin((t * Math.PI) / 2);
    }

    return {
      opacity,
      transform: [{ scale }],
    };
  }, [index, manualFrame]);

  return (
    <Animated.View style={[styles.layerWrap, animStyle]} pointerEvents="none">
      <Image source={source} style={styles.frameImg} resizeMode="contain" />
    </Animated.View>
  );
}

interface StudioCanvasProps {
  frames: [ImageSourcePropType, ImageSourcePropType, ImageSourcePropType, ImageSourcePropType];
  height: number;
  label: string;
  speed: 0.6 | 1 | 1.5;
  isPlaying: boolean;
  manualFrame: number | null;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onSelectPhase: (idx: number) => void;
  onOpenFullscreen?: () => void;
}

function StudioCanvas({
  frames,
  height,
  label,
  speed,
  isPlaying,
  manualFrame,
  onTogglePlay,
  onCycleSpeed,
  onSelectPhase,
  onOpenFullscreen,
}: StudioCanvasProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(progress);
    if (isPlaying && manualFrame === null) {
      progress.value = 0;
      const cycleDuration = Math.round(2400 / speed);
      progress.value = withRepeat(
        withTiming(4, {
          duration: cycleDuration,
          easing: Easing.linear,
        }),
        -1,
        false
      );
    }
    return () => {
      cancelAnimation(progress);
    };
  }, [isPlaying, speed, manualFrame, frames]);

  const scrubberStyle = useAnimatedStyle(() => {
    'worklet';
    const pct =
      manualFrame !== null
        ? (manualFrame + 1) / 4
        : ((progress.value % 4) / 4) * 0.94 + 0.06;
    return {
      transform: [{ scaleX: Math.max(0.05, Math.min(1, pct)) }],
    };
  }, [manualFrame]);

  return (
    <View style={[styles.stageCard, { height }]}>
      {/* Studio Cyclorama Backdrop + Soft Floor Shadow */}
      <View style={styles.studioGlow} />
      <View style={styles.floorShadow} />

      {/* 4 Pre-mounted GPU Keyframe Layers */}
      <View style={styles.canvasArea}>
        {frames.map((src, idx) => (
          <StageFrameLayer
            key={idx}
            source={src}
            index={idx}
            progress={progress}
            manualFrame={manualFrame}
          />
        ))}
      </View>

      {/* Top HUD Bar */}
      <View style={styles.topHud}>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>{label}</Text>
        </View>

        <View style={styles.hudRight}>
          <TouchableOpacity
            style={styles.hudBtn}
            onPress={onCycleSpeed}
            activeOpacity={0.8}
          >
            <Gauge size={12} color="#121315" />
            <Text style={styles.speedText}>{speed}x</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.hudBtn, { backgroundColor: '#121315' }]}
            onPress={onTogglePlay}
            activeOpacity={0.8}
          >
            {isPlaying && manualFrame === null ? (
              <Pause size={13} color="#D4F74E" />
            ) : (
              <Play size={13} color="#D4F74E" />
            )}
          </TouchableOpacity>

          {onOpenFullscreen && (
            <TouchableOpacity
              style={[styles.hudBtn, { backgroundColor: '#121315' }]}
              onPress={onOpenFullscreen}
              activeOpacity={0.8}
            >
              <Maximize2 size={12} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Bottom Interactive Phase Pills + 60fps Progress Line */}
      <View style={styles.bottomHud}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, scrubberStyle]} />
        </View>
        <View style={styles.phaseStrip}>
          {PHASE_LABELS.map((pLabel, fIdx) => {
            const active = manualFrame === fIdx;
            return (
              <TouchableOpacity
                key={pLabel}
                style={[styles.phasePill, active && styles.phasePillActive]}
                onPress={() => onSelectPhase(fIdx)}
              >
                <Text
                  style={[styles.phaseText, active && styles.phaseTextActive]}
                >
                  {pLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

interface ExerciseTutorialPlayerProps {
  itemId: string;
  height?: number;
  autoPlay?: boolean;
  label?: string;
}

export function ExerciseTutorialPlayer({
  itemId,
  height = 220,
  autoPlay = true,
  label = '60 FPS Studio Guide',
}: ExerciseTutorialPlayerProps) {
  const insets = useSafeAreaInsets();
  const frames = getTutorialFrames(itemId);

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState<0.6 | 1 | 1.5>(1);
  const [manualFrame, setManualFrame] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setManualFrame(null);
    setIsPlaying(autoPlay);
  }, [itemId, autoPlay]);

  if (!frames) return null;

  const handleTogglePlay = () => {
    if (manualFrame !== null) {
      setManualFrame(null);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleCycleSpeed = () => {
    setManualFrame(null);
    setIsPlaying(true);
    setSpeed((s) => (s === 1 ? 0.6 : s === 0.6 ? 1.5 : 1));
  };

  const handleSelectPhase = (idx: number) => {
    if (manualFrame === idx) {
      setManualFrame(null);
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
      setManualFrame(idx);
    }
  };

  return (
    <>
      <StudioCanvas
        frames={frames}
        height={height}
        label={label}
        speed={speed}
        isPlaying={isPlaying}
        manualFrame={manualFrame}
        onTogglePlay={handleTogglePlay}
        onCycleSpeed={handleCycleSpeed}
        onSelectPhase={handleSelectPhase}
        onOpenFullscreen={() => setIsFullscreen(true)}
      />

      <Modal
        visible={isFullscreen}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setIsFullscreen(false)}
      >
        <View
          style={[
            styles.modalRoot,
            { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16 },
          ]}
        >
          <StatusBar barStyle="light-content" />
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>HD Studio Form Player</Text>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setIsFullscreen(false)}
            >
              <X size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 14 }}>
            <StudioCanvas
              frames={frames}
              height={460}
              label={`${label} • ${speed}x`}
              speed={speed}
              isPlaying={isPlaying}
              manualFrame={manualFrame}
              onTogglePlay={handleTogglePlay}
              onCycleSpeed={handleCycleSpeed}
              onSelectPhase={handleSelectPhase}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  stageCard: {
    width: '100%',
    borderRadius: 20,
    backgroundColor: '#F4F5F7',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
  },
  studioGlow: {
    position: 'absolute',
    top: '8%',
    alignSelf: 'center',
    width: '78%',
    height: '66%',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
  floorShadow: {
    position: 'absolute',
    bottom: 44,
    alignSelf: 'center',
    width: '52%',
    height: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 19, 21, 0.1)',
  },
  canvasArea: {
    position: 'absolute',
    top: 34,
    left: 12,
    right: 12,
    bottom: 42,
  },
  layerWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameImg: {
    width: '100%',
    height: '100%',
  },
  topHud: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 10,
    zIndex: 10,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#121315',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D4F74E',
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  hudRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hudBtn: {
    height: 28,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: '#D4F74E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  speedText: {
    color: '#121315',
    fontSize: 10.5,
    fontWeight: '800',
  },
  bottomHud: {
    paddingHorizontal: 10,
    paddingBottom: 8,
    gap: 6,
    zIndex: 10,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(18, 19, 21, 0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
    backgroundColor: '#121315',
    transformOrigin: 'left',
  },
  phaseStrip: {
    flexDirection: 'row',
    gap: 6,
  },
  phasePill: {
    flex: 1,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(18, 19, 21, 0.08)',
    alignItems: 'center',
  },
  phasePillActive: {
    backgroundColor: '#121315',
  },
  phaseText: {
    color: '#272A30',
    fontSize: 10,
    fontWeight: '700',
  },
  phaseTextActive: {
    color: '#D4F74E',
  },
  modalRoot: {
    flex: 1,
    backgroundColor: '#121315',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  modalClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1D1F22',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

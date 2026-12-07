/**
 * GymDeck Member Mobile - Interactive 3D & HD Studio Exercise Tutorial Player + Multilingual Voice Coach
 * - Renders interactive 3D WebGL anatomy movements (powered by movement-lab-main)
 * - Supports hardware-accelerated MP4 loops via expo-video when video URLs are configured
 * - Falls back seamlessly to a clean, unclipped 60fps Reanimated studio keyframe stage
 * - Provides on-device step-by-step TTS voice guidance with top language dropdown (EN / HI / BN)
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  StatusBar,
  ImageSourcePropType,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView as RNWebView } from 'react-native-webview';
const WebView = RNWebView as unknown as React.ComponentType<any>;
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  Easing,
  SharedValue,
} from 'react-native-reanimated';
import {
  Play,
  Pause,
  Maximize2,
  X,
  Volume2,
  VolumeX,
  Box,
  ChevronDown,
  Check,
} from 'lucide-react-native';
import { getTutorialFrames, TutorialSequence } from '../../services/ai/tutorialFrames';
import { getTutorialVideoUrl } from '../../services/ai/tutorialVideos';
import { getMovementLab3dUrl } from '../../services/ai/movementLab3d';
import {
  EXERCISE_TRANSLATIONS,
  TUTORIAL_LANGUAGE_META,
  TutorialLanguage,
} from '../../services/ai/exerciseTranslations';
import { VoiceCoachService } from '../../services/ai/voiceCoachService';

const LANGUAGES: TutorialLanguage[] = ['en', 'hi', 'bn'];

const EMBED_3D_CLEANUP_JS = `
(function() {
  function applyClean3D() {
    try {
      var id = 'gymdeck-3d-clean-style';
      if (!document.getElementById(id)) {
        var style = document.createElement('style');
        style.id = id;
        style.textContent =
          'html, body { background: #090f18 !important; overflow: hidden !important; }' +
          '.bench-back, .bench-heading, .bench-readout, .press-legend, .bench-toolbar, .bench-hint, .press-role-row, .bench-status, .press-meter, .exercise-guide, .guide-panel, .bench-guide, #guide, [class*="guide"], [id*="guide"], .lang-pick, .lang-seg, .language-picker, .atlas-language-note, [class*="locale"], [class*="lang-"], [id*="locale"], [id*="lang"], #boot, .boot-inner, #loading, .loading, #labels, #doctor-canvas, #bubble, #chat-panel, .dock, footer, .credits, .fx-scanlines, .fx-vignette, #tooltip, #tour-bar, header, nav { display: none !important; visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }';
        (document.head || document.documentElement).appendChild(style);
      }
      // Hide any dynamically injected Exercise Guide or Language Switcher buttons/cards outside #scene
      var els = document.querySelectorAll('button, a, select, details, aside, [role="dialog"]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.id === 'press-play' || el.id === 'common-play') continue;
        if (el.closest && el.closest('.bench-toolbar')) continue;
        el.style.setProperty('display', 'none', 'important');
      }
      var toolbar = document.querySelector('.bench-toolbar, .bench-readout');
      if (toolbar && !window.__gymdeck3dReadySent) {
        var speedSelect = document.querySelector('.bench-toolbar select');
        if (speedSelect && speedSelect.options && speedSelect.options.length > 0) {
          var slowOpt = Array.from(speedSelect.options).find(function(o) {
            var v = parseFloat(o.value);
            return v > 0 && v < 1;
          });
          if (slowOpt && speedSelect.value !== slowOpt.value) {
            speedSelect.value = slowOpt.value;
            speedSelect.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        var playBtn = document.getElementById('press-play') || document.getElementById('common-play');
        if (playBtn) {
          var txt = (playBtn.textContent || '').toLowerCase();
          if (txt.indexOf('play') !== -1 || txt.indexOf('播放') !== -1 || txt.indexOf('resume') !== -1) {
            playBtn.click();
          }
        }
        window.__gymdeck3dReadySent = true;
        setTimeout(function() {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage('ready');
          }
        }, 150);
      }
    } catch (e) {}
  }
  applyClean3D();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyClean3D);
  }
  var pollCount = 0;
  var pollId = setInterval(function() {
    applyClean3D();
    pollCount++;
    if (window.__gymdeck3dReadySent || pollCount > 60) {
      clearInterval(pollId);
    }
  }, 120);
  true;
})();
`;

interface StageLayerProps {
  source: ImageSourcePropType;
  index: number;
  progress: SharedValue<number>;
}

function StageFrameLayer({ source, index, progress }: StageLayerProps) {
  const animStyle = useAnimatedStyle(() => {
    'worklet';
    const t = progress.value % 4;
    const diff = Math.abs(t - index);
    const d = Math.min(diff, 4 - diff);

    let opacity = 0;
    if (d <= 0.35) {
      opacity = 1;
    } else if (d < 0.65) {
      const u = (d - 0.35) / 0.3;
      opacity = 1 - u * u * (3 - 2 * u);
    }

    return { opacity };
  }, [index]);

  return (
    <Animated.View style={[styles.layerWrap, animStyle]} pointerEvents="none">
      <Image source={source} style={styles.frameImg} resizeMode="contain" />
    </Animated.View>
  );
}

interface Mp4StageProps {
  videoUrl: string;
  isPlaying: boolean;
  onErrorFallback: () => void;
}

function Mp4VideoStage({
  videoUrl,
  isPlaying,
  onErrorFallback,
}: Mp4StageProps) {
  const player = useVideoPlayer(videoUrl, (p) => {
    p.loop = true;
    p.muted = true;
    p.playbackRate = 0.7;
    if (isPlaying) {
      p.play();
    }
  });

  useEffect(() => {
    try {
      if (isPlaying) {
        player.play();
      } else {
        player.pause();
      }
    } catch {
      onErrorFallback();
    }
  }, [player, isPlaying, onErrorFallback]);

  useEffect(() => {
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') {
        onErrorFallback();
      }
    });
    return () => sub.remove();
  }, [player, onErrorFallback]);

  return (
    <VideoView
      player={player}
      style={styles.videoView}
      contentFit="contain"
      nativeControls={false}
    />
  );
}

interface ThreeDStageProps {
  url: string;
  compact: boolean;
  isPlaying: boolean;
  onErrorFallback: () => void;
}

function ThreeDMovementStage({
  url,
  isPlaying,
  onErrorFallback,
}: ThreeDStageProps) {
  const webRef = useRef<any>(null);
  const [loading, setLoading] = useState(true);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevIsPlayingRef = useRef(isPlaying);

  useEffect(() => {
    setLoading(true);
    return () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, [url]);

  useEffect(() => {
    if (prevIsPlayingRef.current === isPlaying) return;
    prevIsPlayingRef.current = isPlaying;

    const syncScript = `
      (function() {
        try {
          var playBtn = document.getElementById('press-play') || document.getElementById('common-play');
          if (playBtn) {
            var txt = (playBtn.textContent || '').toLowerCase();
            var isCurrentlyPaused = txt.indexOf('play') !== -1 || txt.indexOf('播放') !== -1 || txt.indexOf('resume') !== -1;
            if (${isPlaying} && isCurrentlyPaused) {
              playBtn.click();
            } else if (!${isPlaying} && !isCurrentlyPaused) {
              playBtn.click();
            }
          }
        } catch(e) {}
      })();
      true;
    `;
    webRef.current?.injectJavaScript(syncScript);
  }, [isPlaying]);

  return (
    <View style={styles.threeDWrap}>
      <WebView
        ref={webRef}
        source={{ uri: url }}
        style={styles.threeDWebView}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        cacheMode="LOAD_CACHE_ELSE_NETWORK"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={true}
        injectedJavaScriptBeforeContentLoaded={EMBED_3D_CLEANUP_JS}
        injectedJavaScript={EMBED_3D_CLEANUP_JS}
        onMessage={(e: any) => {
          if (e?.nativeEvent?.data === 'ready') {
            if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
            setLoading(false);
          }
        }}
        onLoadEnd={() => {
          if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
          revealTimerRef.current = setTimeout(() => setLoading(false), 7000);
        }}
        onError={onErrorFallback}
        onHttpError={onErrorFallback}
        scrollEnabled={false}
        bounces={false}
      />
      {loading && (
        <View style={styles.threeDLoading}>
          <ActivityIndicator size="small" color="#D4F74E" />
        </View>
      )}
    </View>
  );
}

interface StudioCanvasProps {
  frames: TutorialSequence | null;
  videoUrl: string | null;
  threeDUrl: string | null;
  use3d: boolean;
  compact: boolean;
  height: number;
  isPlaying: boolean;
  language: TutorialLanguage;
  isSpeaking: boolean;
  hasVoiceScript: boolean;
  onToggle3d?: () => void;
  onSelectLanguage: (lang: TutorialLanguage) => void;
  onToggleVoice: () => void;
  onTogglePlay: () => void;
  onOpenFullscreen?: () => void;
  onVideoError: () => void;
  on3dError: () => void;
}

function StudioCanvas({
  frames,
  videoUrl,
  threeDUrl,
  use3d,
  compact,
  height,
  isPlaying,
  language,
  isSpeaking,
  hasVoiceScript,
  onToggle3d,
  onSelectLanguage,
  onToggleVoice,
  onTogglePlay,
  onOpenFullscreen,
  onVideoError,
  on3dError,
}: StudioCanvasProps) {
  const progress = useSharedValue(0);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const showing3d = Boolean(use3d && threeDUrl);
  const [hasLoaded3d, setHasLoaded3d] = useState(showing3d);

  useEffect(() => {
    if (showing3d && !hasLoaded3d) {
      setHasLoaded3d(true);
    }
  }, [showing3d, hasLoaded3d]);

  useEffect(() => {
    cancelAnimation(progress);
    if (!showing3d && !videoUrl && isPlaying) {
      progress.value = 0;
      progress.value = withRepeat(
        withTiming(4, {
          duration: 6400,
          easing: Easing.linear,
        }),
        -1,
        false
      );
    }
    return () => {
      cancelAnimation(progress);
    };
  }, [showing3d, videoUrl, isPlaying, frames]);

  return (
    <View style={[styles.stageCard, showing3d && styles.stageCardDark, { height }]}>
      {!showing3d && (
        <>
          <View style={styles.studioGlow} />
          <View style={styles.floorShadow} />
        </>
      )}

      {/* 3D WebGL (mounted once user toggles 3D, then kept warm for instant 2D/3D toggle) */}
      {threeDUrl && hasLoaded3d && (
        <View
          style={[
            styles.canvasArea,
            styles.canvasAreaFull,
            !showing3d && styles.hiddenStage,
          ]}
          pointerEvents={showing3d ? 'auto' : 'none'}
        >
          <ThreeDMovementStage
            url={threeDUrl}
            compact={compact}
            isPlaying={isPlaying && showing3d}
            onErrorFallback={on3dError}
          />
        </View>
      )}

      {!showing3d && (
        <View style={styles.canvasArea}>
          {videoUrl ? (
            <Mp4VideoStage
              videoUrl={videoUrl}
              isPlaying={isPlaying}
              onErrorFallback={onErrorFallbackHandler(onVideoError)}
            />
          ) : (
            frames?.map((src, idx) => (
              <StageFrameLayer
                key={idx}
                source={src}
                index={idx}
                progress={progress}
              />
            ))
          )}
        </View>
      )}

      {/* Top HUD Bar: Language Dropdown on Left + Mode / Sound / Play / Fullscreen on Right */}
      <View style={styles.topHud}>
        <View style={styles.langDropdownAnchor}>
          {hasVoiceScript && (
            <TouchableOpacity
              style={styles.langDropdownBtn}
              onPress={() => setLangMenuOpen((open) => !open)}
              activeOpacity={0.85}
            >
              <Text style={styles.langDropdownText}>
                {TUTORIAL_LANGUAGE_META[language].shortLabel}
              </Text>
              <ChevronDown size={12} color="#D4F74E" />
            </TouchableOpacity>
          )}

          {hasVoiceScript && langMenuOpen && (
            <View style={styles.langDropdownMenu}>
              {LANGUAGES.map((langCode) => {
                const active = language === langCode;
                return (
                  <TouchableOpacity
                    key={langCode}
                    style={[
                      styles.langMenuItem,
                      active && styles.langMenuItemActive,
                    ]}
                    onPress={() => {
                      onSelectLanguage(langCode);
                      setLangMenuOpen(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.langMenuLabel,
                        active && styles.langMenuLabelActive,
                      ]}
                    >
                      {TUTORIAL_LANGUAGE_META[langCode].label}
                    </Text>
                    {active && <Check size={12} color="#D4F74E" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.hudRight}>
          {threeDUrl && onToggle3d && (
            <TouchableOpacity
              style={[
                styles.hudBtn,
                { backgroundColor: showing3d ? '#D4F74E' : '#121315' },
              ]}
              onPress={onToggle3d}
              activeOpacity={0.8}
            >
              <Box size={11} color={showing3d ? '#121315' : '#D4F74E'} />
              <Text
                style={[
                  styles.modeText,
                  { color: showing3d ? '#121315' : '#FFFFFF' },
                ]}
              >
                {showing3d ? '3D' : '2D'}
              </Text>
            </TouchableOpacity>
          )}

          {hasVoiceScript && (
            <TouchableOpacity
              style={[
                styles.hudIconBtn,
                { backgroundColor: isSpeaking ? '#D4F74E' : '#121315' },
              ]}
              onPress={onToggleVoice}
              activeOpacity={0.8}
              accessibilityLabel={isSpeaking ? 'Stop voice guide' : 'Play voice guide'}
            >
              {isSpeaking ? (
                <VolumeX size={14} color="#121315" />
              ) : (
                <Volume2 size={14} color="#D4F74E" />
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.hudIconBtn, { backgroundColor: '#121315' }]}
            onPress={onTogglePlay}
            activeOpacity={0.8}
          >
            {isPlaying ? (
              <Pause size={13} color="#D4F74E" />
            ) : (
              <Play size={13} color="#D4F74E" />
            )}
          </TouchableOpacity>

          {onOpenFullscreen && (
            <TouchableOpacity
              style={[styles.hudIconBtn, { backgroundColor: '#121315' }]}
              onPress={onOpenFullscreen}
              activeOpacity={0.8}
            >
              <Maximize2 size={12} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

function onErrorFallbackHandler(fn: () => void) {
  return fn;
}

interface ExerciseTutorialPlayerProps {
  itemId: string;
  height?: number;
  autoPlay?: boolean;
  label?: string;
  videoUrl?: string | null;
  instructions?: string[];
  tips?: string[];
  language?: TutorialLanguage;
  onLanguageChange?: (lang: TutorialLanguage) => void;
  onActiveStepChange?: (stepIndex: number | null) => void;
}

export function ExerciseTutorialPlayer({
  itemId,
  height = 230,
  autoPlay = true,
  videoUrl: explicitVideoUrl,
  instructions,
  tips,
  language: controlledLanguage,
  onLanguageChange,
  onActiveStepChange,
}: ExerciseTutorialPlayerProps) {
  const insets = useSafeAreaInsets();
  const frames = getTutorialFrames(itemId) ?? null;
  const resolvedVideoUrl = explicitVideoUrl ?? getTutorialVideoUrl(itemId);
  const threeDUrl = getMovementLab3dUrl(itemId);

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [threeDFailed, setThreeDFailed] = useState(false);
  const [prefer3d, setPrefer3d] = useState(false);

  const [internalLanguage, setInternalLanguage] = useState<TutorialLanguage>(
    () => VoiceCoachService.getPreferredLanguage()
  );
  const language = controlledLanguage ?? internalLanguage;
  const [isSpeaking, setIsSpeaking] = useState(false);

  const activeVideoUrl = !videoFailed ? resolvedVideoUrl : null;
  const active3dUrl = !threeDFailed ? threeDUrl : null;

  useEffect(() => {
    setIsPlaying(autoPlay);
    setVideoFailed(false);
    setThreeDFailed(false);
    VoiceCoachService.stop();
    onActiveStepChange?.(null);

    const translated = EXERCISE_TRANSLATIONS[itemId];
    const steps =
      language !== 'en' && translated?.[language]
        ? translated[language].instructions
        : instructions ?? [];
    const cues =
      language !== 'en' && translated?.[language]
        ? translated[language].tips
        : tips ?? [];

    if (autoPlay && steps.length > 0) {
      setIsSpeaking(true);
      VoiceCoachService.speakSteps(steps, cues, language, {
        itemId,
        onStepChange: (idx) => onActiveStepChange?.(idx),
        onComplete: () => {
          setIsSpeaking(false);
          onActiveStepChange?.(null);
        },
      });
    } else {
      setIsSpeaking(false);
    }
  }, [itemId, autoPlay]);

  useEffect(() => {
    return () => {
      VoiceCoachService.stop();
    };
  }, []);

  const getLocalizedScript = useCallback(
    (targetLang: TutorialLanguage) => {
      const translated = EXERCISE_TRANSLATIONS[itemId];
      if (targetLang !== 'en' && translated?.[targetLang]) {
        return {
          steps: translated[targetLang].instructions,
          cues: translated[targetLang].tips,
        };
      }
      return {
        steps: instructions ?? [],
        cues: tips ?? [],
      };
    },
    [itemId, instructions, tips]
  );

  const hasVoiceScript =
    (instructions && instructions.length > 0) ||
    Boolean(EXERCISE_TRANSLATIONS[itemId]);

  if (!frames && !activeVideoUrl && !active3dUrl) return null;

  const startSpeaking = (targetLang: TutorialLanguage) => {
    const { steps, cues } = getLocalizedScript(targetLang);
    if (!steps.length) return;
    setIsSpeaking(true);
    VoiceCoachService.speakSteps(steps, cues, targetLang, {
      itemId,
      onStepChange: (idx) => onActiveStepChange?.(idx),
      onComplete: () => {
        setIsSpeaking(false);
        onActiveStepChange?.(null);
      },
    });
  };

  const handleToggleVoice = () => {
    if (isSpeaking) {
      VoiceCoachService.stop();
      setIsSpeaking(false);
      onActiveStepChange?.(null);
    } else {
      startSpeaking(language);
    }
  };

  const handleSelectLanguage = (nextLang: TutorialLanguage) => {
    VoiceCoachService.setPreferredLanguage(nextLang);
    setInternalLanguage(nextLang);
    onLanguageChange?.(nextLang);
    if (isSpeaking) {
      startSpeaking(nextLang);
    }
  };

  const handleTogglePlay = () => {
    setIsPlaying((p) => !p);
  };

  return (
    <>
      <StudioCanvas
        frames={frames}
        videoUrl={activeVideoUrl}
        threeDUrl={active3dUrl}
        use3d={prefer3d}
        compact
        height={height}
        isPlaying={isPlaying}
        language={language}
        isSpeaking={isSpeaking}
        hasVoiceScript={hasVoiceScript}
        onToggle3d={() => setPrefer3d((v) => !v)}
        onSelectLanguage={handleSelectLanguage}
        onToggleVoice={handleToggleVoice}
        onTogglePlay={handleTogglePlay}
        onOpenFullscreen={() => setIsFullscreen(true)}
        onVideoError={() => setVideoFailed(true)}
        on3dError={() => setThreeDFailed(true)}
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
            <Text style={styles.modalTitle}>3D Studio Form Player</Text>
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
              videoUrl={activeVideoUrl}
              threeDUrl={active3dUrl}
              use3d={prefer3d}
              compact={false}
              height={500}
              isPlaying={isPlaying}
              language={language}
              isSpeaking={isSpeaking}
              hasVoiceScript={hasVoiceScript}
              onToggle3d={() => setPrefer3d((v) => !v)}
              onSelectLanguage={handleSelectLanguage}
              onToggleVoice={handleToggleVoice}
              onTogglePlay={handleTogglePlay}
              onVideoError={() => setVideoFailed(true)}
              on3dError={() => setThreeDFailed(true)}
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
  },
  stageCardDark: {
    backgroundColor: '#090F18',
  },
  studioGlow: {
    position: 'absolute',
    top: '12%',
    alignSelf: 'center',
    width: '74%',
    height: '74%',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
  floorShadow: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    width: '48%',
    height: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 19, 21, 0.08)',
  },
  canvasArea: {
    position: 'absolute',
    top: 46,
    left: 20,
    right: 20,
    bottom: 18,
  },
  canvasAreaFull: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  hiddenStage: {
    opacity: 0,
    zIndex: -1,
  },
  threeDWrap: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#090F18',
  },
  threeDWebView: {
    flex: 1,
    backgroundColor: '#090F18',
  },
  threeDLoading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#090F18',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  threeDLoadingText: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  layerWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 6,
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
    alignItems: 'flex-start',
    paddingHorizontal: 10,
    paddingTop: 10,
    zIndex: 20,
  },
  langDropdownAnchor: {
    position: 'relative',
    zIndex: 30,
  },
  langDropdownBtn: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#121315',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  langDropdownText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  langDropdownMenu: {
    position: 'absolute',
    top: 34,
    left: 0,
    minWidth: 118,
    backgroundColor: '#121315',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2B2F36',
    padding: 4,
    gap: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  langMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  langMenuItemActive: {
    backgroundColor: '#1D1F22',
  },
  langMenuLabel: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '600',
  },
  langMenuLabelActive: {
    color: '#D4F74E',
    fontWeight: '800',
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
  hudIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: '#121315',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeText: {
    color: '#121315',
    fontSize: 10.5,
    fontWeight: '800',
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

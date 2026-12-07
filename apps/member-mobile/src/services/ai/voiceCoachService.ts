/**
 * GymDeck Member Mobile - Multilingual Voice Coach
 * - Plays human-like Gemini Studio .m4a voiceovers via expo-video when available
 * - Falls back seamlessly to on-device expo-speech TTS for any remaining tracks
 * - Supports English (en-US), Hindi (hi-IN), and Bengali (bn-IN) with MMKV persistence
 */

import * as Speech from 'expo-speech';
import { createVideoPlayer, VideoPlayer } from 'expo-video';
import { MMKV } from 'react-native-mmkv';
import {
  TUTORIAL_LANGUAGE_META,
  TutorialLanguage,
} from './exerciseTranslations';
import { getStudioVoiceoverAsset } from './voiceoverAssets';

const storage = new MMKV({ id: 'gymdeck_voice_coach_v1' });
const LANG_PREF_KEY = 'preferred_tutorial_language';

let activeSessionId = 0;
let activeAudioPlayer: VideoPlayer | null = null;
let activeSubscriptions: Array<{ remove: () => void }> = [];

function releaseStudioPlayer(): void {
  for (const sub of activeSubscriptions) {
    try {
      sub.remove();
    } catch {
      // ignore
    }
  }
  activeSubscriptions = [];
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.pause();
      activeAudioPlayer.release();
    } catch {
      // ignore
    }
    activeAudioPlayer = null;
  }
}

async function stopIfSpeaking(): Promise<void> {
  releaseStudioPlayer();
  try {
    const speaking = await Speech.isSpeakingAsync();
    if (speaking) {
      await Speech.stop();
      await new Promise((r) => setTimeout(r, 80));
    }
  } catch {
    try {
      await Speech.stop();
    } catch {
      // ignore
    }
  }
}

export const VoiceCoachService = {
  getPreferredLanguage(): TutorialLanguage {
    const saved = storage.getString(LANG_PREF_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'bn') {
      return saved;
    }
    return 'en';
  },

  setPreferredLanguage(lang: TutorialLanguage): void {
    storage.set(LANG_PREF_KEY, lang);
  },

  stop(): void {
    activeSessionId += 1;
    releaseStudioPlayer();
    Speech.stop();
  },

  async findBestVoice(locale: string): Promise<string | undefined> {
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      const langPrefix = locale.split('-')[0].toLowerCase();
      const exact = voices.find(
        (v) => v.language?.toLowerCase() === locale.toLowerCase()
      );
      if (exact) return exact.identifier;
      const prefixMatch = voices.find((v) =>
        v.language?.toLowerCase().startsWith(langPrefix)
      );
      return prefixMatch?.identifier;
    } catch {
      return undefined;
    }
  },

  async speakSingle(text: string, language: TutorialLanguage): Promise<void> {
    const sessionId = ++activeSessionId;
    await stopIfSpeaking();
    if (sessionId !== activeSessionId) return;

    const meta = TUTORIAL_LANGUAGE_META[language];
    Speech.speak(text, {
      language: meta.speechLocale,
      rate: language === 'en' ? 0.95 : 0.9,
      pitch: 1.0,
      volume: 1.0,
      useApplicationAudioSession: false,
    });
  },

  async speakSteps(
    steps: string[],
    tips: string[],
    language: TutorialLanguage,
    callbacks?: {
      itemId?: string;
      onStepChange?: (stepIndex: number | null) => void;
      onComplete?: () => void;
    }
  ): Promise<void> {
    const sessionId = ++activeSessionId;
    await stopIfSpeaking();
    if (sessionId !== activeSessionId) return;

    if (!steps.length) {
      callbacks?.onStepChange?.(null);
      callbacks?.onComplete?.();
      return;
    }

    // 1. Prefer pre-rendered human-like Gemini Studio .m4a voiceover if available
    const studioAsset = callbacks?.itemId
      ? getStudioVoiceoverAsset(callbacks.itemId, language)
      : null;

    if (studioAsset != null) {
      try {
        const player = createVideoPlayer(studioAsset);
        player.loop = false;
        player.muted = false;
        player.volume = 1.0;
        player.timeUpdateEventInterval = 0.4;
        activeAudioPlayer = player;

        const subTime = player.addListener('timeUpdate', ({ currentTime }) => {
          if (sessionId !== activeSessionId) return;
          const dur = player.duration;
          if (dur > 0) {
            const pct = Math.min(0.999, Math.max(0, currentTime / dur));
            const idx = Math.min(
              steps.length - 1,
              Math.floor(pct * steps.length)
            );
            callbacks?.onStepChange?.(idx);
          }
        });

        const subEnd = player.addListener('playToEnd', () => {
          if (sessionId !== activeSessionId) return;
          releaseStudioPlayer();
          callbacks?.onStepChange?.(null);
          callbacks?.onComplete?.();
        });

        const subErr = player.addListener('statusChange', ({ status }) => {
          if (status === 'error' && sessionId === activeSessionId) {
            releaseStudioPlayer();
            callbacks?.onStepChange?.(null);
            callbacks?.onComplete?.();
          }
        });

        activeSubscriptions = [subTime, subEnd, subErr];
        callbacks?.onStepChange?.(0);
        player.play();
        return;
      } catch {
        releaseStudioPlayer();
        // Fall through to expo-speech fallback
      }
    }

    // 2. On-device expo-speech fallback
    const meta = TUTORIAL_LANGUAGE_META[language];
    let targetLocale = meta.speechLocale;
    let selectedVoiceId: string | undefined;
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      const langPrefix = targetLocale.split('-')[0].toLowerCase();
      const matching = voices.filter((v) =>
        v.language?.toLowerCase().startsWith(langPrefix)
      );
      const enhanced =
        matching.find(
          (v) =>
            v.quality === 'Enhanced' &&
            v.language?.toLowerCase() === targetLocale.toLowerCase()
        ) ??
        matching.find((v) => v.quality === 'Enhanced') ??
        matching.find(
          (v) => v.language?.toLowerCase() === targetLocale.toLowerCase()
        ) ??
        matching[0];
      if (enhanced) {
        selectedVoiceId = enhanced.identifier;
        targetLocale = enhanced.language || targetLocale;
      } else {
        targetLocale = 'en-US';
      }
    } catch {
      // fallback to default locale
    }

    const queue: { text: string; stepIndex: number | null }[] = steps.map(
      (step, idx) => ({
        text:
          language === 'en'
            ? `Step ${idx + 1}. ${step}`
            : language === 'hi'
              ? `चरण ${idx + 1}. ${step}`
              : `ধাপ ${idx + 1}. ${step}`,
        stepIndex: idx,
      })
    );

    if (tips.length > 0) {
      const tipText = tips.join(' ');
      queue.push({
        text:
          language === 'en'
            ? `Pro tip: ${tipText}`
            : language === 'hi'
              ? `प्रो टिप: ${tipText}`
              : `প্রো টিপ: ${tipText}`,
        stepIndex: null,
      });
    }

    const speakNext = (qIdx: number) => {
      if (sessionId !== activeSessionId) return;
      if (qIdx >= queue.length) {
        callbacks?.onStepChange?.(null);
        callbacks?.onComplete?.();
        return;
      }

      const item = queue[qIdx];
      callbacks?.onStepChange?.(item.stepIndex);

      Speech.speak(item.text, {
        language: targetLocale,
        voice: selectedVoiceId,
        rate: language === 'en' ? 0.95 : 0.9,
        pitch: 1.0,
        volume: 1.0,
        useApplicationAudioSession: false,
        onDone: () => {
          if (sessionId === activeSessionId) {
            speakNext(qIdx + 1);
          }
        },
        onStopped: () => {
          // Session cancelled
        },
        onError: () => {
          if (sessionId === activeSessionId) {
            speakNext(qIdx + 1);
          }
        },
      });
    };

    speakNext(0);
  },
};

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionOptions,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

type SpeechRecognitionNativeModule = typeof ExpoSpeechRecognitionModule;

interface WebSpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { isFinal?: boolean; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type WebSpeechRecognitionCtor = new () => WebSpeechRecognitionInstance;

export interface UseVoiceSearchOptions {
  onTranscript: (text: string) => void;
  onUnavailable?: () => void;
  lang?: string;
}

export interface UseVoiceSearchResult {
  isListening: boolean;
  isSupported: boolean;
  toggleListening: () => Promise<void>;
  stopListening: () => void;
}

const SILENCE_AUTO_STOP_MS = 1500;

function getSpeechModule(): SpeechRecognitionNativeModule | null {
  if (Platform.OS === 'web') {
    return null;
  }
  return requireOptionalNativeModule<SpeechRecognitionNativeModule>('ExpoSpeechRecognition');
}

function getWebSpeechRecognition(): WebSpeechRecognitionCtor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: WebSpeechRecognitionCtor;
    webkitSpeechRecognition?: WebSpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function deactivateIOSAudioSession(
  speechModule: SpeechRecognitionNativeModule,
  notifyOthers: boolean,
): void {
  if (Platform.OS !== 'ios') return;
  try {
    speechModule.setAudioSessionActiveIOS(false, {
      notifyOthersOnDeactivation: notifyOthers,
    });
  } catch {
    // Ignore if session is already inactive or owned elsewhere
  }
}

/**
 * Provides cross-platform voice-to-text search using native iOS/Android speech recognition
 * (`expo-speech-recognition`) or the browser Web Speech API, automatically deactivating
 * once speech completes or search is finalized.
 */
export function useVoiceSearch({
  onTranscript,
  onUnavailable,
  lang = 'en-US',
}: UseVoiceSearchOptions): UseVoiceSearchResult {
  const [isListening, setIsListening] = useState(false);
  const isListeningRef = useRef(false);
  const isRetryingRef = useRef(false);
  const retryAttemptedRef = useRef(false);
  const onTranscriptRef = useRef(onTranscript);
  const webRecognitionRef = useRef<WebSpeechRecognitionInstance | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  onTranscriptRef.current = onTranscript;

  const speechModule = getSpeechModule();
  const webSpeechCtor = getWebSpeechRecognition();
  const isSupported = Boolean(speechModule || webSpeechCtor);

  const clearTimers = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const setListeningState = useCallback((next: boolean) => {
    isListeningRef.current = next;
    setIsListening(next);
  }, []);

  const finishNativeRecognition = useCallback(() => {
    if (!speechModule) return;
    clearTimers();
    isRetryingRef.current = false;
    setListeningState(false);
    try {
      speechModule.stop();
    } catch {
      // Ignore stop errors
    }
    setTimeout(() => {
      if (!isListeningRef.current && !isRetryingRef.current) {
        deactivateIOSAudioSession(speechModule, true);
      }
    }, 140);
  }, [clearTimers, setListeningState, speechModule]);

  const buildStartOptions = useCallback(
    (useFallbackCategory: boolean): ExpoSpeechRecognitionOptions => ({
      lang,
      interimResults: true,
      continuous: false,
      iosTaskHint: 'search',
      ...(Platform.OS === 'ios'
        ? {
            iosCategory: useFallbackCategory
              ? {
                  category: 'playAndRecord',
                  categoryOptions: ['defaultToSpeaker', 'allowBluetooth'],
                  mode: 'default',
                }
              : {
                  category: 'record',
                  categoryOptions: [],
                  mode: 'default',
                },
          }
        : {}),
    }),
    [lang],
  );

  useEffect(() => {
    if (!speechModule) {
      return;
    }

    const resultSub = speechModule.addListener(
      'result',
      (event: ExpoSpeechRecognitionResultEvent) => {
        if (!isListeningRef.current) return;
        const transcript = event.results?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscriptRef.current(transcript);
        }

        if (event.isFinal) {
          finishNativeRecognition();
          return;
        }

        // Auto-stop shortly after the user stops speaking so search completes crisply
        if (transcript) {
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }
          silenceTimerRef.current = setTimeout(() => {
            if (isListeningRef.current) {
              finishNativeRecognition();
            }
          }, SILENCE_AUTO_STOP_MS);
        }
      },
    );

    const endSub = speechModule.addListener('end', () => {
      if (!isListeningRef.current || isRetryingRef.current) return;
      clearTimers();
      setListeningState(false);
      setTimeout(() => {
        if (!isListeningRef.current && !isRetryingRef.current) {
          deactivateIOSAudioSession(speechModule, true);
        }
      }, 120);
    });

    const errorSub = speechModule.addListener(
      'error',
      (event: ExpoSpeechRecognitionErrorEvent) => {
        if (!isListeningRef.current) return;

        const isSessionActivationError =
          Platform.OS === 'ios' &&
          (event.error === 'audio-capture' ||
            /session activation failed|audio session/i.test(event.message || ''));

        if (isSessionActivationError && !retryAttemptedRef.current) {
          retryAttemptedRef.current = true;
          isRetryingRef.current = true;
          clearTimers();

          try {
            speechModule.abort();
          } catch {
            // Ignore abort errors
          }
          deactivateIOSAudioSession(speechModule, false);

          retryTimerRef.current = setTimeout(() => {
            isRetryingRef.current = false;
            if (!isListeningRef.current) return;
            try {
              speechModule.start(buildStartOptions(true));
            } catch {
              setListeningState(false);
              deactivateIOSAudioSession(speechModule, true);
            }
          }, 260);
          return;
        }

        clearTimers();
        isRetryingRef.current = false;
        setListeningState(false);
        deactivateIOSAudioSession(speechModule, true);

        if (event.error === 'aborted' || event.error === 'no-speech') {
          return;
        }
        if (event.error === 'not-allowed') {
          Alert.alert(
            'Voice Search Permission',
            'Enable Microphone and Speech Recognition permissions in Settings to search by voice.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ],
          );
          return;
        }
        Alert.alert(
          'Voice Search Error',
          isSessionActivationError
            ? 'Microphone audio session is busy. Please try again in a moment.'
            : event.message || 'Could not recognize speech. Please try again.',
        );
      },
    );

    return () => {
      resultSub.remove();
      endSub.remove();
      errorSub.remove();
      clearTimers();
      if (isListeningRef.current) {
        try {
          speechModule.abort();
        } catch {
          // Ignore cleanup errors
        }
        deactivateIOSAudioSession(speechModule, true);
      }
    };
  }, [buildStartOptions, clearTimers, finishNativeRecognition, setListeningState, speechModule]);

  useEffect(() => {
    return () => {
      if (webRecognitionRef.current) {
        try {
          webRecognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        webRecognitionRef.current = null;
      }
    };
  }, []);

  const stopListening = useCallback(() => {
    clearTimers();
    isRetryingRef.current = false;
    if (!isListeningRef.current) return;
    setListeningState(false);
    if (speechModule) {
      try {
        speechModule.stop();
      } catch {
        // Ignore stop errors
      }
      setTimeout(() => {
        if (!isListeningRef.current) {
          deactivateIOSAudioSession(speechModule, true);
        }
      }, 150);
    } else if (webRecognitionRef.current) {
      try {
        webRecognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }, [clearTimers, setListeningState, speechModule]);

  const toggleListening = useCallback(async () => {
    if (isListeningRef.current) {
      stopListening();
      return;
    }

    if (Platform.OS === 'web') {
      if (!webSpeechCtor) {
        onUnavailable?.();
        Alert.alert('Voice Search Unavailable', 'Speech recognition is not supported in this browser.');
        return;
      }

      try {
        const recognition = new webSpeechCtor();
        recognition.lang = lang;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.continuous = false;

        recognition.onstart = () => setListeningState(true);
        recognition.onresult = (event) => {
          const lastIdx = event.results.length - 1;
          const resultItem = event.results[lastIdx];
          const transcript = resultItem?.[0]?.transcript?.trim();
          if (transcript) {
            onTranscriptRef.current(transcript);
          }
          if (resultItem?.isFinal) {
            setListeningState(false);
            try {
              recognition.stop();
            } catch {
              // Ignore
            }
          }
        };
        recognition.onerror = () => setListeningState(false);
        recognition.onend = () => setListeningState(false);

        webRecognitionRef.current = recognition;
        recognition.start();
      } catch {
        setListeningState(false);
      }
      return;
    }

    if (!speechModule) {
      onUnavailable?.();
      Alert.alert(
        'Voice Search Setup',
        'Voice search needs a native iOS rebuild to enable on-device speech recognition. You can also tap the keyboard microphone to dictate right now.',
      );
      return;
    }

    try {
      const permission = await speechModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Please allow Microphone and Speech Recognition access in Settings to search by voice.',
          permission.canAskAgain
            ? [{ text: 'OK' }]
            : [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings() },
              ],
        );
        return;
      }

      if (!speechModule.isRecognitionAvailable()) {
        Alert.alert(
          'Voice Search Unavailable',
          'Speech recognition is currently unavailable on this device.',
        );
        return;
      }

      // Ensure any previous recognition engine/session has settled cleanly on iOS
      const currentState = await speechModule.getStateAsync();
      if (currentState !== 'inactive') {
        try {
          speechModule.abort();
        } catch {
          // Ignore abort errors
        }
        deactivateIOSAudioSession(speechModule, false);
        await sleep(180);
      }

      clearTimers();
      retryAttemptedRef.current = false;
      isRetryingRef.current = false;
      setListeningState(true);
      speechModule.start(buildStartOptions(false));
    } catch (error) {
      clearTimers();
      setListeningState(false);
      deactivateIOSAudioSession(speechModule, true);
      const message = error instanceof Error ? error.message : 'Unable to start voice search.';
      Alert.alert('Voice Search Error', message);
    }
  }, [
    buildStartOptions,
    clearTimers,
    lang,
    onUnavailable,
    setListeningState,
    speechModule,
    stopListening,
    webSpeechCtor,
  ]);

  return {
    isListening,
    isSupported,
    toggleListening,
    stopListening,
  };
}

/**
 * GymDeck Owner Mobile - Standardized Search Bar
 *
 * Prominent, thumb-friendly search input inspired by high-efficiency mobile UX.
 * Features instant clear button and optional QR scan / filter accessory.
 */

import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { Search, X, QrCode, Mic } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useVoiceSearch } from '../../hooks/useVoiceSearch';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
  onScanPress?: () => void;
  onMicPress?: () => void;
  autoFocus?: boolean;
  forceLight?: boolean;
  style?: ViewStyle;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search name, phone, ID...',
  onClear,
  onScanPress,
  onMicPress,
  autoFocus = false,
  forceLight = false,
  style,
}) => {
  const { colors, typography } = useTheme();
  const surfaceBg = forceLight ? '#FFFFFF' : colors.surface;
  const borderCol = forceLight ? 'rgba(255, 255, 255, 0.22)' : colors.border;
  const primaryTextCol = forceLight ? '#1C1917' : colors.textPrimary;
  const secondaryTextCol = forceLight ? '#78716C' : colors.textSecondary;
  const mutedTextCol = forceLight ? '#8A8480' : colors.textMuted;
  const subtleBg = forceLight ? '#F5F5F4' : colors.surfaceSubtle;
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const prevValueRef = useRef(value);

  const ringScale = useRef(new Animated.Value(0.9)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const bar1 = useRef(new Animated.Value(0.45)).current;
  const bar2 = useRef(new Animated.Value(0.85)).current;
  const bar3 = useRef(new Animated.Value(0.55)).current;

  const { isListening, toggleListening, stopListening } = useVoiceSearch({
    onTranscript: onChangeText,
    onUnavailable: () => inputRef.current?.focus(),
  });

  // Deactivate voice listening automatically if the search is cleared/completed externally
  useEffect(() => {
    if (prevValueRef.current.length > 0 && value.length === 0 && isListening) {
      stopListening();
    }
    prevValueRef.current = value;
  }, [value, isListening, stopListening]);

  useEffect(() => {
    if (!isListening) {
      ringScale.setValue(0.9);
      ringOpacity.setValue(0);
      bar1.setValue(0.45);
      bar2.setValue(0.85);
      bar3.setValue(0.55);
      return;
    }

    const createBarLoop = (anim: Animated.Value, min: number, max: number, duration: number, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: max,
            duration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: min,
            duration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );

    const ringLoop = Animated.loop(
      Animated.parallel([
        Animated.timing(ringScale, {
          toValue: 1.45,
          duration: 1150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0.42,
            duration: 180,
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0,
            duration: 970,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );

    const bars = [
      createBarLoop(bar1, 0.35, 0.95, 280, 0),
      createBarLoop(bar2, 0.45, 1.0, 240, 90),
      createBarLoop(bar3, 0.35, 0.9, 300, 160),
    ];

    ringLoop.start();
    bars.forEach((b) => b.start());

    return () => {
      ringLoop.stop();
      bars.forEach((b) => b.stop());
    };
  }, [isListening, ringScale, ringOpacity, bar1, bar2, bar3]);

  const handleClear = () => {
    if (isListening) {
      stopListening();
    }
    onChangeText('');
    onClear?.();
  };

  const handleMicPress = () => {
    if (onMicPress) {
      onMicPress();
      return;
    }
    void toggleListening();
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: surfaceBg,
          borderColor: borderCol,
          borderRadius: 12,
        },
        style,
      ]}
    >
      <Search size={18} color={secondaryTextCol} style={styles.searchIcon} />

      <TextInput
        ref={inputRef}
        style={[
          styles.input,
          typography.inputText,
          {
            color: primaryTextCol,
          },
        ]}
        placeholder={isListening ? 'Listening...' : placeholder}
        placeholderTextColor={mutedTextCol}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
        onSubmitEditing={() => {
          if (isListening) {
            stopListening();
          }
        }}
      />

      {value.length > 0 && (
        <TouchableOpacity
          style={styles.clearBtn}
          onPress={handleClear}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <View style={[styles.clearCircle, { backgroundColor: subtleBg }]}>
            <X size={12} color={secondaryTextCol} />
          </View>
        </TouchableOpacity>
      )}

      {/* Voice Search Microphone Button */}
      <TouchableOpacity
        style={styles.micBtn}
        onPress={handleMicPress}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={isListening ? 'Stop voice search' : 'Start voice search'}
        accessibilityState={{ busy: isListening }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        {isListening ? (
          <View style={styles.voiceActiveWrap}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.voicePulseRing,
                {
                  borderColor: colors.primary,
                  opacity: ringOpacity,
                  transform: [{ scale: ringScale }],
                },
              ]}
            />
            <View style={[styles.voiceActiveBadge, { backgroundColor: colors.primary }]}>
              <View style={styles.equalizerRow}>
                <Animated.View style={[styles.eqBar, { transform: [{ scaleY: bar1 }] }]} />
                <Animated.View style={[styles.eqBar, { transform: [{ scaleY: bar2 }] }]} />
                <Animated.View style={[styles.eqBar, { transform: [{ scaleY: bar3 }] }]} />
              </View>
            </View>
          </View>
        ) : (
          <Mic size={18} color={primaryTextCol} strokeWidth={2} />
        )}
      </TouchableOpacity>

      {onScanPress && (
        <TouchableOpacity
          style={[styles.scanBtn, { borderLeftColor: borderCol }]}
          onPress={onScanPress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Scan QR pass"
        >
          <QrCode size={18} color={colors.primary} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontSize: 14,
  },
  clearBtn: {
    padding: 4,
    marginLeft: 2,
  },
  clearCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtn: {
    width: 32,
    height: 32,
    marginLeft: 4,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceActiveWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voicePulseRing: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  voiceActiveBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equalizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
    height: 14,
  },
  eqBar: {
    width: 2.5,
    height: 12,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
  },
  scanBtn: {
    paddingLeft: 10,
    marginLeft: 8,
    borderLeftWidth: 1,
    height: 22,
    justifyContent: 'center',
  },
});

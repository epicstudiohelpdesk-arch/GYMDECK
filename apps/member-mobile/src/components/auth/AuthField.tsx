/**
 * GymDeck Member Mobile - Dark Athletic Form Field with Volt-Lime Focus
 */

import React, { useState, useRef, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';

export interface AuthFieldRef {
  shake: () => void;
}

export interface AuthFieldProps extends TextInputProps {
  label: string;
  icon?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  isPassword?: boolean;
  errorText?: string;
}

export const AuthField = forwardRef<AuthFieldRef, AuthFieldProps>(
  ({ label, icon, rightAccessory, isPassword = false, errorText, ...inputProps }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const shakeAnim = useRef(new Animated.Value(0)).current;
    const highlightOpacity = useRef(new Animated.Value(0)).current;
    const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const triggerShake = () => {
      if (fadeTimer.current) {
        clearTimeout(fadeTimer.current);
      }

      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: -4, duration: 35, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 4, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -3, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 3, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 30, useNativeDriver: true }),
      ]).start();

      Animated.timing(highlightOpacity, {
        toValue: 1,
        duration: 80,
        useNativeDriver: true,
      }).start();

      fadeTimer.current = setTimeout(() => {
        Animated.timing(highlightOpacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }).start();
      }, 650);
    };

    useImperativeHandle(ref, () => ({
      shake: triggerShake,
    }));

    return (
      <View style={styles.container}>
        <Text style={styles.label}>{label}</Text>

        <Animated.View
          style={[
            styles.inputWrapper,
            isFocused && styles.inputWrapperFocused,
            Boolean(errorText) && styles.inputWrapperError,
            { transform: [{ translateX: shakeAnim }] },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[styles.alertHighlightOverlay, { opacity: highlightOpacity }]}
          />

          {icon && <View style={styles.leftIcon}>{icon}</View>}

          <TextInput
            style={styles.input}
            placeholderTextColor="#71717A"
            secureTextEntry={isPassword && !showPassword}
            onFocus={(e) => {
              setIsFocused(true);
              inputProps.onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              inputProps.onBlur?.(e);
            }}
            {...inputProps}
          />

          {rightAccessory}

          {isPassword && (
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
              activeOpacity={0.6}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff size={18} color="#71717A" />
              ) : (
                <Eye size={18} color="#71717A" />
              )}
            </TouchableOpacity>
          )}
        </Animated.View>

        {Boolean(errorText) && <Text style={styles.errorText}>{errorText}</Text>}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E4E4E7',
    marginBottom: 7,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1C20',
    borderWidth: 1.5,
    borderColor: '#272A30',
    borderRadius: 14,
    height: 52,
    paddingHorizontal: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  inputWrapperFocused: {
    borderColor: '#D4F74E',
    backgroundColor: '#1F2227',
  },
  inputWrapperError: {
    borderColor: '#EF4444',
  },
  alertHighlightOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(212, 247, 78, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(212, 247, 78, 0.5)',
    borderRadius: 13,
  },
  leftIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#FFFFFF',
    height: '100%',
    fontWeight: '500',
  },
  eyeButton: {
    padding: 6,
    marginLeft: 6,
  },
  errorText: {
    fontSize: 12,
    color: '#F87171',
    marginTop: 5,
    fontWeight: '500',
  },
});

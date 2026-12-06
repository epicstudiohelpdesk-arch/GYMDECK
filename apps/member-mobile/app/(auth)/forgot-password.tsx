/**
 * GymDeck Member Mobile - Forgot Password Screen
 * Matte Charcoal (#121315) + Volt-Lime (#D4F74E) athletic theme.
 */

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Mail, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react-native';
import { useAuthStore } from '../../src/store';
import { authService } from '../../src/services/api';
import { ForgotPasswordSchema } from '../../src/validation';
import { useNetworkStatus } from '../../src/hooks';
import {
  CurvedAuthHeader,
  AuthField,
  AuthFieldRef,
  MemberPrimaryButton,
} from '../../src/components/auth';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const setPendingVerificationEmail = useAuthStore(
    (state) => state.setPendingVerificationEmail
  );
  const { isConnected } = useNetworkStatus();

  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const emailRef = useRef<AuthFieldRef>(null);

  const handleRequestReset = async () => {
    if (loading) return;
    setFieldError(undefined);
    setLocalError(null);

    const trimmed = email.trim();
    if (!trimmed) {
      emailRef.current?.shake();
      setLocalError('Please enter your email address.');
      return;
    }

    if (!isConnected) {
      setLocalError('Internet connection is required to reset your password.');
      return;
    }

    const validation = ForgotPasswordSchema.safeParse({ email: trimmed });
    if (!validation.success) {
      setFieldError(validation.error.errors[0]?.message || 'Please enter a valid email');
      emailRef.current?.shake();
      return;
    }

    setLoading(true);
    try {
      await authService.forgotPassword({ email: validation.data.email });
    } catch {
      // Safe generic response
    } finally {
      setPendingVerificationEmail(validation.data.email);
      setSubmitted(true);
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <CurvedAuthHeader
        title="Reset Password"
        subtitle="Enter your member email to receive a 6-digit recovery code"
        showBack
        onBack={() => router.back()}
      />

      <View style={styles.formSheet}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          {localError && (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color="#F87171" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.errorBannerText}>{localError}</Text>
            </View>
          )}

          {submitted ? (
            <View style={styles.confirmationCard}>
              <View style={styles.iconCircle}>
                <CheckCircle2 size={32} color="#D4F74E" />
              </View>

              <Text style={styles.confirmTitle}>Check Your Inbox</Text>
              <Text style={styles.confirmBody}>
                If an account exists for <Text style={styles.confirmEmail}>{email.trim()}</Text>, we sent a 6-digit verification code.
              </Text>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.push('/(auth)/reset-password')}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Enter Recovery Code</Text>
                <ArrowRight size={18} color="#111318" strokeWidth={2.2} style={{ marginLeft: 8 }} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryLinkBtn}
                onPress={() => router.replace('/(auth)/login')}
              >
                <Text style={styles.secondaryLinkText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <AuthField
                ref={emailRef}
                label="Email Address"
                placeholder="member@gymdeck.com"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (fieldError) setFieldError(undefined);
                  if (localError) setLocalError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                errorText={fieldError}
                icon={<Mail size={18} color="#71717A" />}
              />

              <MemberPrimaryButton
                label="Send Recovery Code"
                onPress={handleRequestReset}
                isSubmitting={loading}
              />

              <TouchableOpacity
                style={styles.secondaryLinkBtn}
                onPress={() => router.replace('/(auth)/login')}
              >
                <Text style={styles.secondaryLinkText}>Remembered your password? Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#D4F74E',
  },
  flex: {
    flex: 1,
  },
  formSheet: {
    flex: 1,
    backgroundColor: '#121315',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 42,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#FCA5A5',
    fontWeight: '500',
    lineHeight: 18,
  },
  confirmationCard: {
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 18,
    alignItems: 'center',
    padding: 24,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(212, 247, 78, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  confirmBody: {
    fontSize: 14,
    color: '#A1A1AA',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  confirmEmail: {
    color: '#D4F74E',
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4F74E',
    borderRadius: 14,
    height: 54,
    width: '100%',
  },
  primaryBtnText: {
    color: '#111318',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryLinkBtn: {
    alignItems: 'center',
    marginTop: 20,
    paddingVertical: 8,
  },
  secondaryLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D4F74E',
  },
});
